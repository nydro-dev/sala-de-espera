/* Avisos no telemóvel (Web Push): "a Ana desafiou-te", com a app fechada. Sem bibliotecas, só WebCrypto.
   Cada aparelho que liga os avisos dá um destino (um endereço do serviço de avisos do próprio browser) e duas chaves; a mensagem
   vai cifrada para esse aparelho (RFC 8291, aes128gcm) e assinada por este servidor (VAPID, RFC 8292). Quem a entrega não a consegue ler.
   Tabelas "avisos" e "avisos_chaves" em comum.js. Um aviso está preso à sessão: acabada a sessão, a base de dados apaga-o.
   A chave que assina faz-se sozinha da primeira vez. Não a apagar: os aparelhos só aceitam avisos da chave com que se inscreveram. */
import { agora } from "./comum.js";

const SITE = "https://saladeespera.pages.dev", DURA = 3 * 86400, POR_CONTA = 4;
/* Só os serviços de avisos dos browsers: sem isto, qualquer pessoa punha o servidor a fazer pedidos a onde quisesse. */
const SERVICOS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;

const te = new TextEncoder();
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const junta = (...l) => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
const CURVA = n => ({ name: n, namedCurve: "P-256" });

/* ---------- O destino que o aparelho manda ---------- */
/* AVISOS_TESTE só existe nos testes: o endereço do serviço a fingir. */
function destinoCerto(env, d) {
  if (typeof d !== "string" || d.length > 1000) return false;
  if (env.AVISOS_TESTE && d.startsWith(env.AVISOS_TESTE)) return true;
  try { const u = new URL(d); return u.protocol === "https:" && !u.port && !u.username && !u.password && SERVICOS.test(u.hostname); } catch (e) { return false; }
}
/* { destino, chave, segredo } confirmado, ou null. */
export async function lerDestino(env, x) {
  if (!x || typeof x !== "object" || !destinoCerto(env, x.destino) || !/^[A-Za-z0-9_-]{87}$/.test(x.chave) || !/^[A-Za-z0-9_-]{22}$/.test(x.segredo)) return null;
  try { await crypto.subtle.importKey("raw", unb64(x.chave), CURVA("ECDH"), false, []); } catch (e) { return null; } /* não é um ponto da curva */
  return { destino: x.destino, chave: x.chave, segredo: x.segredo };
}

/* ---------- A chave do servidor ---------- */
let chave = null;
async function chaves(env) {
  if (chave) return chave;
  const le = () => env.DB.prepare("SELECT valor FROM avisos_chaves WHERE id = 'servidor'").first("valor");
  let v = await le();
  if (!v) {
    const p = await crypto.subtle.generateKey(CURVA("ECDSA"), true, ["sign", "verify"]);
    /* Dois pedidos ao mesmo tempo: fica a primeira, e os dois leem essa. */
    await env.DB.prepare("INSERT OR IGNORE INTO avisos_chaves (id, valor, ate) VALUES ('servidor', ?1, 0)").bind(JSON.stringify(await crypto.subtle.exportKey("jwk", p.privateKey))).run();
    v = await le();
  }
  const { kty, crv, x, y, d } = JSON.parse(v);
  return chave = { publica: b64(junta([4], unb64(x), unb64(y))), privada: await crypto.subtle.importKey("jwk", { kty, crv, x, y, d }, CURVA("ECDSA"), false, ["sign"]) };
}
export const chavePublica = async env => (await chaves(env)).publica;

/* A assinatura vale 12 horas em cada serviço. Guarda-se, porque a Apple não quer uma nova a cada aviso. */
const assinaturas = new Map();
async function assinatura(env, destino) {
  const aud = new URL(destino).origin, s = Math.floor(Date.now() / 1000), serve = a => a && a.ate > s + 3600;
  if (serve(assinaturas.get(aud))) return assinaturas.get(aud).valor;
  let a = await env.DB.prepare("SELECT valor, ate FROM avisos_chaves WHERE id = ?1").bind(aud).first();
  if (!serve(a)) {
    const k = await chaves(env), ate = s + 12 * 3600, t = [{ typ: "JWT", alg: "ES256" }, { aud, exp: ate, sub: SITE }].map(o => b64(te.encode(JSON.stringify(o)))).join(".");
    a = { valor: "vapid t=" + t + "." + b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k.privada, te.encode(t))) + ", k=" + k.publica, ate };
    await env.DB.prepare("INSERT OR REPLACE INTO avisos_chaves (id, valor, ate) VALUES (?1, ?2, ?3)").bind(aud, a.valor, ate).run();
  }
  assinaturas.set(aud, a); return a.valor;
}

/* ---------- Cifrar (RFC 8291) ---------- */
async function hkdf(sal, segredo, info, n) {
  const k = await crypto.subtle.importKey("raw", segredo, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sal, info }, k, n * 8));
}
export async function cifra(x, texto) {
  const dele = unb64(x.chave), par = await crypto.subtle.generateKey(CURVA("ECDH"), true, ["deriveBits"]), minha = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", dele, CURVA("ECDH"), false, []) }, par.privateKey, 256));
  const sal = crypto.getRandomValues(new Uint8Array(16)), ikm = await hkdf(unb64(x.segredo), comum, junta(te.encode("WebPush: info\0"), dele, minha), 32);
  const [k, nonce] = await Promise.all([hkdf(sal, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), hkdf(sal, ikm, te.encode("Content-Encoding: nonce\0"), 12)]);
  const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", k, "AES-GCM", false, ["encrypt"]), junta(te.encode(texto), [2]));
  return junta(sal, [0, 0, 16, 0], [65], minha, new Uint8Array(c)); /* cabeçalho: sal, tamanho do registo (4096) e a chave */
}

/* ---------- Mandar ---------- */
/* Manda um aviso a um aparelho. Se o destino já não existe (a app foi apagada, os avisos desligados), sai da base. Devolve se foi aceite. */
export async function manda(env, x, aviso) {
  try {
    const r = await fetch(x.destino, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(8000), body: await cifra(x, JSON.stringify(aviso)),
      headers: { Authorization: await assinatura(env, x.destino), "Content-Type": "application/octet-stream", "Content-Encoding": "aes128gcm", TTL: String(DURA), Urgency: "high" } });
    if (r.body) await r.body.cancel();
    if (r.status === 404 || r.status === 410) await env.DB.prepare("DELETE FROM avisos WHERE destino = ?1").bind(x.destino).run();
    if (!r.ok) console.error("aviso recusado", new URL(x.destino).hostname, r.status);
    return r.ok;
  } catch (e) { console.error("aviso por mandar", e && e.message); return false; }
}
/* Avisa todas estas contas, nos aparelhos onde ligaram os avisos (os quatro mais recentes de cada uma). Nunca falha: um aviso perdido não estraga o duelo. */
export async function avisa(env, contas, aviso) {
  try {
    const { results } = await env.DB.prepare("SELECT s.conta, a.destino, a.chave, a.segredo FROM avisos a JOIN sessoes s ON s.chave = a.sessao WHERE s.conta IN (SELECT value FROM json_each(?1)) ORDER BY a.quando DESC").bind(JSON.stringify(contas)).all();
    const n = {}; await Promise.all(results.filter(x => (n[x.conta] = (n[x.conta] || 0) + 1) <= POR_CONTA).map(x => manda(env, x, aviso)));
  } catch (e) { console.error("avisos", e && e.message); }
}

/* Liga os avisos nesta sessão (um destino por sessão, e uma sessão por destino). Devolve true se o destino é novo. */
export async function liga(env, sessao, x) {
  const antes = await env.DB.prepare("SELECT 1 AS x FROM avisos WHERE sessao = ?1 AND destino = ?2").bind(sessao, x.destino).first();
  await env.DB.prepare("INSERT OR REPLACE INTO avisos (sessao, destino, chave, segredo, quando) VALUES (?1, ?2, ?3, ?4, ?5)").bind(sessao, x.destino, x.chave, x.segredo, agora()).run();
  return !antes;
}
export const desliga = (env, sessao) => env.DB.prepare("DELETE FROM avisos WHERE sessao = ?1").bind(sessao).run();
