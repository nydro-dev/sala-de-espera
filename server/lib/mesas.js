/* Mesas de Sueca, Bisca e Dominó com amigos: guardar, alterar sem atropelos e mostrar a cada um só o que pode ver.
   Tabelas "mesas" e "mesa_gente" (em comum.js, que as cria sozinho e as limpa). A partida em si está em js/logic/mesa.js. */
import "../../js/logic/base.js";
import "../../js/logic/sueca.js";
import "../../js/logic/bisca.js";
import "../../js/logic/domino.js";
import "../../js/logic/mesa.js";
import { falha, OCULTA, agora as dataHora } from "./comum.js";

export const M = globalThis.SalaLogica.mesa;
export const HORAS = 12, MESAS_DIA = 60, MAX_ABERTAS = 5; /* uma mesa parada há 12 horas fecha; mesas novas por conta em 24 horas; mesas ao mesmo tempo */
export const FRASES = 8; /* frases feitas, escritas em js/mesas.js: aqui só vai o número */
export const FECHOU = "Esta mesa já fechou.";
/* Baralhar com acaso a sério: ninguém pode adivinhar as cartas pelo que já viu. */
export const acaso = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const CROCK = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const novoCodigoMesa = () => [...crypto.getRandomValues(new Uint8Array(7))].map(b => CROCK[b & 31]).join("");
/* Código da mesa: 7 caracteres, com ou sem "MESA-" à frente. */
export function normMesa(c) {
  const s = String(c || "").toUpperCase().replace(/^\s*MESA[\s-]*/, "").replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
  return /^[0-9A-HJKMNP-TV-Z]{7}$/.test(s) ? s : null;
}
const viva = () => Date.now() - HORAS * 36e5;
const abre = r => { if (!r) return null; r.d = JSON.parse(r.dados); r.R = M.REGRAS[r.jogo]; return r; };
export const mesaPorId = async (env, id) => abre(await env.DB.prepare("SELECT * FROM mesas WHERE id = ?1 AND mexida > ?2").bind(id, viva()).first());
export const mesaPorCodigo = async (env, cod) => abre(await env.DB.prepare("SELECT * FROM mesas WHERE codigo = ?1 AND mexida > ?2").bind(cod, viva()).first());

/* Altera uma mesa. "f(m, agora)" mexe em m.d e devolve o prazo novo (ms, 0 = sem prazo), ou { erro } para desistir ({ erro: null }: não há nada a mudar).
   A versão garante que duas alterações ao mesmo tempo não se perdem: quem chega tarde volta a ler e repete. */
export async function altera(env, id, f) {
  for (let k = 0; k < 5; k++) {
    const m = await mesaPorId(env, id); if (!m) return { erro: falha(404, FECHOU) };
    const antes = M.acabou(m.R, m.d);
    const agora = Date.now(), p = await f(m, agora); if (p && typeof p === "object") return p;
    const r = await env.DB.prepare("UPDATE mesas SET dados = ?1, prazo = ?2, mexida = ?3, dono = ?4, fase = ?5, versao = versao + 1 WHERE id = ?6 AND versao = ?7")
      .bind(JSON.stringify(m.d), p || 0, agora, m.dono, m.d.d ? 1 : 0, id, m.versao).run();
    if (r.meta.changes) { m.versao++; m.prazo = p || 0; if (!antes && M.acabou(m.R, m.d)) try { await regista(env, m); } catch (e) { /* a jogada já está feita: a mesa segue sem estes pontos */ } return { m }; }
  }
  return { erro: falha(409, "A mesa está muito mexida. Tenta outra vez.") };
}
/* O fim de uma partida conta para a época do mês (server/lib/epoca.js) a quem ficou até ao fim, se houver pelo menos duas pessoas à mesa. */
async function regista(env, m) {
  const gente = M.presentes(m.d); if (gente.length < 2) return;
  const g = m.d.placar[0] > m.d.placar[1] ? 0 : 1;
  await env.DB.batch(gente.map(s => env.DB.prepare("INSERT INTO partidas (conta, mesa, mao, quando, ganhou) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO NOTHING").bind(s.c, m.id, m.d.mao, dataHora(), M.lugarDe(m.d, s.c) % 2 === g ? 1 : 0)));
}
export const senta = (env, mesa, conta) => env.DB.prepare("INSERT INTO mesa_gente (mesa, conta, estado) VALUES (?1, ?2, 'lugar') ON CONFLICT (mesa, conta) DO UPDATE SET estado = 'lugar'").bind(mesa, conta).run();
export const levanta = (env, mesa, conta) => env.DB.prepare("DELETE FROM mesa_gente WHERE mesa = ?1 AND conta = ?2").bind(mesa, conta).run();
export const fecha = (env, id) => env.DB.batch([env.DB.prepare("DELETE FROM mesa_gente WHERE mesa = ?1").bind(id), env.DB.prepare("DELETE FROM mesas WHERE id = ?1").bind(id)]);

/* A mesa vista por uma das contas sentadas: ela é sempre o lugar 0. */
export async function paraMim(env, m, conta) {
  const d = m.d, n = d.l.length, p = M.lugarDe(d, conta); if (p < 0) return null;
  const ids = d.l.filter(s => s && s.c).map(s => s.c), nomes = {};
  const q = await env.DB.prepare("SELECT c.id, CASE WHEN m.nome IS NULL THEN c.alcunha ELSE '" + OCULTA + "' END AS alcunha FROM contas c LEFT JOIN moderacao m ON m.nome = c.nome WHERE c.id IN (" + ids.map((_, i) => "?" + (i + 1)).join(",") + ")").bind(...ids).all();
  q.results.forEach(r => { nomes[r.id] = r.alcunha; });
  const meu = q => (q - p + n) % n, lado = a => p % 2 ? [a[1], a[0]] : a.slice(), lugar = s => !s ? null : s.b ? { b: s.b } : { id: s.c, n: nomes[s.c] || "Jogador", a: s.a ? 1 : 0, dono: s.c === m.dono ? 1 : 0, pronto: d.prontos && d.prontos.includes(s.c) ? 1 : 0 };
  return {
    id: m.id, v: m.versao, jogo: m.jogo, n, codigo: "MESA-" + m.codigo, dono: m.dono === conta, lugares: d.l.map((_, k) => lugar(d.l[(k + p) % n])),
    mao: d.mao || 0, jogada: d.d ? { ini: M.vista(m.R, d.d.ini, d.d.saidas, p), saidas: d.d.saidas } : null, placar: lado(d.placar || [0, 0]), antes: lado(d.antes || [0, 0]), fim: !!d.fim,
    prazo: m.prazo ? Math.max(0, m.prazo - Date.now()) : null, fala: d.fala ? { p: meu(d.fala.p), f: d.fala.f, k: d.fala.k } : null
  };
}
