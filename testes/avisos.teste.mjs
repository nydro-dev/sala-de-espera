/* Avisos no telemóvel: o servidor a sério, um serviço de avisos a fingir (que decifra e confere tudo como um browser) e o sw.js a sério. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { lerDestino } from "../server/lib/avisos.js";
import { DUELOS } from "../server/lib/amigos.js";
import { arranca, pagina } from "./ajuda.mjs";
const PORTA = 8805, URL0 = "http://127.0.0.1:" + PORTA + "/", dir = fs.mkdtempSync(path.join(os.tmpdir(), "sala-avisos-")), estado = path.join(dir, "estado"), site = path.join(dir, "site");
const W = path.resolve("node_modules/wrangler/bin/wrangler.js"), env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, S = crypto.subtle;
const b64 = u => Buffer.from(u).toString("base64url"), un = s => new Uint8Array(Buffer.from(s, "base64url"));
let proc, A, servico, BASE, chegou = [], resposta = 201;
before(async () => {
  servico = http.createServer(async (q, r) => { const l = []; for await (const c of q) l.push(c); chegou.push({ url: BASE + q.url, h: q.headers, corpo: new Uint8Array(Buffer.concat(l)) }); r.writeHead(resposta); r.end(); });
  await new Promise(ok => servico.listen(0, "127.0.0.1", ok)); BASE = "http://127.0.0.1:" + servico.address().port;
  fs.mkdirSync(site); for (const f of ["_headers", "index.html", "privacidade.html", "sw.js", "manifest.webmanifest", "css", "js", "img", "fonts", "sons", ...fs.readdirSync(".").filter(f => f.endsWith(".png"))]) fs.cpSync(f, path.join(site, f), { recursive: true });
  for (const f of ["wrangler.toml", "functions", "server", "js"]) fs.cpSync(f, path.join(dir, f), { recursive: true });
  for (const f of ["server/visitas.sql", "server/online.sql", "server/moderacao.sql"]) execFileSync(process.execPath, [W, "d1", "execute", "sala-de-espera", "--local", "--persist-to", estado, "--file", f, "--yes"], { env, cwd: dir, stdio: "pipe" });
  proc = spawn(process.execPath, [W, "pages", "dev", site, "--port", String(PORTA), "--ip", "127.0.0.1", "--inspector-port", String(PORTA + 1000), "--persist-to", estado, "--binding", "AVISOS_TESTE=" + BASE + "/"], { env, cwd: dir, stdio: "pipe" }); let log = ""; proc.stdout.on("data", d => log += d); proc.stderr.on("data", d => log += d);
  for (let i = 0; ; i++) { try { if ((await fetch(URL0 + "api/ranking?jogo=sudoku&modo=easy")).ok) break; } catch (e) {} if (i > 90) throw new Error("O servidor não arrancou:\n" + log.slice(-1500)); await new Promise(r => setTimeout(r, 1000)); }
  A = await arranca();
}, { timeout: 180000 });
after(async () => { await A?.fim(); servico?.close(); servico?.closeAllConnections(); if (proc?.pid) { if (process.platform === "win32") try { execFileSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" }); } catch (e) {} else proc.kill("SIGTERM"); } await new Promise(r => setTimeout(r, 1500)); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch (e) {} });

const pede = async (m, c, corpo, sessao) => { const r = await fetch(URL0 + "api/" + c, { method: m, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao ? { Authorization: "Bearer " + sessao } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined }), t = await r.text(); return { s: r.status, d: t && r.headers.get("content-type")?.includes("json") ? JSON.parse(t) : null }; };
const conta = async alcunha => { const senha = crypto.randomUUID(), { s, d } = await pede("POST", "conta", { alcunha, senha, idade: true }); assert.equal(s, 201, JSON.stringify(d)); return { alcunha, senha, sessao: d.sessao }; };
const du = async (x, corpo) => { const r = await pede("POST", "duelos", corpo, x.sessao); assert.equal(r.s, 200, JSON.stringify(r.d)); return r.d; };
const junta = async (a, b) => { const { codigo } = (await pede("POST", "convite", {}, b.sessao)).d, va = (await pede("POST", "amigos", { acao: "convite", codigo }, a.sessao)).d; return [va.amigos.find(x => x.alcunha === b.alcunha).id, va.eu.id]; };
/* Um aparelho a fingir: as chaves e o destino que o browser daria. */
const aparelho = async nome => { const p = await S.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), segredo = crypto.getRandomValues(new Uint8Array(16)), pub = new Uint8Array(await S.exportKey("raw", p.publicKey)); return { p, pub, segredo, dados: { destino: BASE + "/" + nome, chave: b64(pub), segredo: b64(segredo) } }; };
const espera = async (n, ms = 5000) => { for (const t = Date.now(); chegou.length < n && Date.now() - t < ms;) await new Promise(r => setTimeout(r, 25)); assert.equal(chegou.length, n, "avisos que chegaram"); const l = chegou; chegou = []; return l; };
const nenhum = async () => { await new Promise(r => setTimeout(r, 500)); assert.deepEqual(chegou.map(x => x.url), []); };
/* O que o browser faz a um aviso (RFC 8291), escrito à parte do servidor: confere a assinatura e decifra. */
async function abre(m, x, chave) {
  assert.deepEqual([m.h.ttl, m.h.urgency, m.h["content-encoding"]], ["259200", "high", "aes128gcm"]);
  const [, t, k] = /^vapid t=([\w.-]+), k=([\w-]+)$/.exec(m.h.authorization), [h, c, a] = t.split("."), j = JSON.parse(Buffer.from(c, "base64url")), s = Date.now() / 1000; assert.equal(k, chave);
  assert.ok(await S.verify({ name: "ECDSA", hash: "SHA-256" }, await S.importKey("raw", un(k), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]), un(a), Buffer.from(h + "." + c)), "assinatura");
  assert.equal(j.aud, BASE); assert.ok(j.exp > s && j.exp < s + 86400); assert.match(j.sub, /^https:/); assert.deepEqual(JSON.parse(Buffer.from(h, "base64url")), { typ: "JWT", alg: "ES256" });
  const d = m.corpo, sal = d.slice(0, 16), dela = d.slice(21, 86); assert.equal(new DataView(d.buffer, d.byteOffset).getUint32(16), 4096); assert.equal(d[20], 65);
  const hkdf = async (sal, ikm, info, n) => new Uint8Array(await S.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sal, info }, await S.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
  const comum = await S.deriveBits({ name: "ECDH", public: await S.importKey("raw", dela, { name: "ECDH", namedCurve: "P-256" }, false, []) }, x.p.privateKey, 256);
  const ikm = await hkdf(x.segredo, comum, Buffer.concat([Buffer.from("WebPush: info\0"), x.pub, dela]), 32), key = await hkdf(sal, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16), iv = await hkdf(sal, ikm, Buffer.from("Content-Encoding: nonce\0"), 12);
  const claro = new Uint8Array(await S.decrypt({ name: "AES-GCM", iv }, await S.importKey("raw", key, "AES-GCM", false, ["decrypt"]), d.slice(86))); assert.equal(claro.at(-1), 2);
  return JSON.parse(Buffer.from(claro.slice(0, -1)));
}

test("só se aceitam serviços de avisos de browsers", async () => {
  const x = (await aparelho("x")).dados, le = (destino, mais) => lerDestino({}, { ...x, destino, ...mais });
  for (const d of ["https://fcm.googleapis.com/fcm/send/a:b", "https://web.push.apple.com/QN-a_b", "https://updates.push.services.mozilla.com/wpush/v2/a", "https://db5p.notify.windows.com/w/?token=a"]) assert.ok(await le(d), d);
  for (const d of [null, 7, "", BASE + "/x", "http://fcm.googleapis.com/a", "https://fcm.googleapis.com:8443/a", "https://a:b@fcm.googleapis.com/a", "https://fcm.googleapis.com.mau.pt/a", "https://mau.pt/fcm.googleapis.com", "https://maupush.apple.com/a", "https://169.254.169.254/", "https://web.push.apple.com/" + "a".repeat(1000)]) assert.equal(await le(d), null, String(d));
  const bom = "https://web.push.apple.com/a"; for (const mais of [{ chave: "A".repeat(87) }, { chave: "B" + "A".repeat(86) }, { chave: 1 }, { segredo: "curto" }]) assert.equal(await le(bom, mais), null, JSON.stringify(mais));
});

test("os nomes dos jogos nos avisos são os da app", () => {
  const app = {}; for (const f of fs.readdirSync("js/games")) { const m = /id: (?:"(\w+)"|ID),\s*name: "([^"]+)"/.exec(fs.readFileSync("js/games/" + f, "utf8")); if (m) app[m[1] || f.slice(0, -3)] = m[2]; }
  for (const j in DUELOS) assert.equal(DUELOS[j].nome, app[j], j);
});

test("ligar, ser avisado e desligar", async () => {
  const a = await conta("Ana Av"), b = await conta("Bento Av"), [idb, ida] = await junta(a, b), xa = await aparelho("ana"), xb = await aparelho("bento");
  assert.equal((await pede("GET", "avisos")).s, 401); assert.equal((await pede("POST", "avisos", xa.dados)).s, 401); assert.equal((await pede("DELETE", "avisos")).s, 401);
  const chave = (await pede("GET", "avisos", null, a.sessao)).d.chave; assert.equal(un(chave).length, 65); assert.equal((await pede("GET", "avisos", null, b.sessao)).d.chave, chave);
  assert.equal((await pede("POST", "avisos", { ...xa.dados, destino: "https://mau.pt/x" }, a.sessao)).s, 400);
  /* A prova chega uma vez; confirmar o mesmo destino não volta a incomodar. */
  const liga = (c, x, prova) => pede("POST", "avisos", { ...x.dados, prova }, c.sessao).then(r => assert.equal(r.s, 200, JSON.stringify(r.d)));
  await liga(a, xa, true); let [m] = await espera(1); assert.equal((await abre(m, xa, chave)).t, "Avisos ligados"); await liga(a, xa, true); await liga(b, xb, false); await nenhum();
  /* Desafio: só o desafiado sabe. Quem foi desafiado joga primeiro: é a vez do outro. O outro acaba: vê-se quem ganhou. */
  const res = s => ({ s, t: 60, p: 0, w: true }), base = { acao: "criar", para: [idb], jogo: "sudoku", modo: "easy", tab: "0001" };
  let id = (await du(a, base)).criados[0]; [m] = await espera(1); assert.equal(m.url, xb.dados.destino); assert.deepEqual(await abre(m, xb, chave), { t: "Ana Av desafiou-te", c: "Duelo de Sudoku. Joga quando puderes.", g: "duelo-" + ida });
  const assinado = m.h.authorization;
  await du(b, { acao: "jogar", id, res: res(5) }); [m] = await espera(1); assert.equal(m.url, xa.dados.destino); assert.deepEqual(await abre(m, xa, chave), { t: "Bento Av já jogou", c: "Duelo de Sudoku: agora é a tua vez.", g: "duelo-" + idb });
  assert.equal(m.h.authorization, assinado, "a assinatura aproveita-se");
  await du(b, { acao: "jogar", id, res: res(5) }); await nenhum(); /* repetir a entrega não repete o aviso */
  await du(a, { acao: "jogar", id, res: res(9) }); [m] = await espera(1); assert.deepEqual(await abre(m, xb, chave), { t: "Ana Av acabou o duelo", c: "Sudoku: vê quem ganhou.", g: "duelo-" + ida });
  /* Já com o resultado de quem desafia: um aviso ao desafiado; quando ele joga, um a quem desafiou. */
  id = (await du(a, { ...base, tab: "0002", res: res(4) })).criados[0]; assert.equal((await espera(1))[0].url, xb.dados.destino);
  await Promise.all([1, 2, 3].map(() => du(b, { acao: "jogar", id, res: res(5) }))); assert.equal((await abre((await espera(1))[0], xa, chave)).t, "Bento Av acabou o duelo"); await nenhum();
  /* Quem desafia e joga logo a seguir não manda dois. */
  id = (await du(a, { ...base, tab: "0003" })).criados[0]; await espera(1); await du(a, { acao: "jogar", id, res: res(1) }); await nenhum();
  /* Desligar, e um serviço que diz que o aparelho já não existe. */
  assert.equal((await pede("DELETE", "avisos", null, b.sessao)).s, 204); await du(a, { ...base, tab: "0004" }); await nenhum();
  await liga(b, xb, false); resposta = 410; await du(a, { ...base, tab: "0005" }); await espera(1); resposta = 201; await new Promise(r => setTimeout(r, 300)); await du(a, { ...base, tab: "0006" }); await nenhum();
  /* Se a prova não passa, não fica ligado. Um erro passageiro num duelo não desliga nada. */
  resposta = 403; assert.equal((await pede("POST", "avisos", { ...xb.dados, prova: true }, b.sessao)).s, 502); resposta = 201; chegou = []; await du(a, { ...base, tab: "0007" }); await nenhum();
  await liga(b, xb, false); resposta = 500; await du(a, { ...base, tab: "0008" }); await espera(1); resposta = 201; await du(a, { ...base, tab: "0009" }); await espera(1);
});

test("o aviso acaba com a sessão, e um aparelho só fala por uma conta", async () => {
  const a = await conta("Ana Se"), b = await conta("Bento Se"), c = await conta("Carla Se"), [idb] = await junta(a, b); let n = 0;
  const entra = async x => ({ ...x, sessao: (await pede("POST", "sessao", { alcunha: x.alcunha, senha: x.senha })).d.sessao }), liga = async (x, nome) => assert.equal((await pede("POST", "avisos", (await aparelho(nome)).dados, x.sessao)).s, 200);
  const desafia = async () => du(a, { acao: "anular", id: (await du(a, { acao: "criar", para: [idb], jogo: "dobra", modo: "s4", tab: "00" + (10 + n++) })).criados[0] });
  await liga(b, "b1"); const b2 = await entra(b); await liga(b2, "b2"); await desafia(); assert.deepEqual((await espera(2)).map(x => x.url.slice(-2)).sort(), ["b1", "b2"], "os dois aparelhos");
  await pede("DELETE", "sessao", null, b2.sessao); await desafia(); assert.equal((await espera(1))[0].url.slice(-2), "b1");
  /* Mudar a palavra-passe cala os outros aparelhos e deixa este. */
  const b3 = await entra(b), nova = crypto.randomUUID(); await liga(b3, "b3"); assert.equal((await pede("POST", "senha", { atual: b.senha, nova }, b3.sessao)).s, 200); await desafia(); assert.equal((await espera(1))[0].url.slice(-2), "b3");
  /* O mesmo aparelho, agora com outra conta. */
  await liga(c, "b3"); await desafia(); await nenhum();
  await liga(b3, "b4"); assert.equal((await pede("DELETE", "sessao?todas=1", null, b3.sessao)).s, 204); await desafia(); await nenhum();
  /* Cinco aparelhos: só os quatro mais recentes. */
  b.senha = nova; for (let i = 0; i < 5; i++) await liga(await entra(b), "m" + i); await desafia(); await espera(4); await nenhum();
  assert.equal((await pede("DELETE", "conta", { senha: a.senha }, a.sessao)).s, 204);
});

const semAjuda = { "duelPass:off": true, "seenHelp:dobra": true };
/* O browser dos testes não tem serviço de avisos: a inscrição é a fingir, o resto (autorização, service worker, avisos) é a sério. */
const inscricao = (x, IOS) => async p => {
  if (IOS) await p.addInitScript(() => Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1" }));
  await p.addInitScript(x => {
    const un = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)).buffer, tem = v => v === undefined ? localStorage.getItem("teste:sub") : v ? localStorage.setItem("teste:sub", v) : localStorage.removeItem("teste:sub");
    const i = () => { const k = tem(); return k ? { endpoint: x.destino, options: { applicationServerKey: un(k) }, getKey: n => un(n === "auth" ? x.segredo : x.chave), unsubscribe: async () => { tem(null); return true; } } : null; };
    PushManager.prototype.getSubscription = async () => i(); PushManager.prototype.subscribe = async o => { if (!o.userVisibleOnly) throw new Error(); tem(btoa(String.fromCharCode(...o.applicationServerKey)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")); return i(); };
  }, x.dados);
};
/* O Chrome 161 sem janela (o do GitHub) recusa sempre os avisos, mesmo autorizados. Nele, e só nele, guardam-se numa lista em vez de se mostrarem. */
const autoriza = async p => { await p.context().grantPermissions(["notifications"], { origin: URL0.slice(0, -1) }); await p.addInitScript(() => { if (Notification.permission === "denied") Object.defineProperty(Notification, "permission", { value: "granted" }); }); };
const semJanela = sw => sw.evaluate(() => {
  if (Notification.permission !== "denied") return; const R = ServiceWorkerRegistration.prototype, l = new Map();
  R.showNotification = async (title, o) => { l.delete(o.tag); l.set(o.tag, { title, body: o.body, tag: o.tag, close: () => l.delete(o.tag) }); }; R.getNotifications = async () => [...l.values()];
  self.NotificationEvent = class extends ExtendableEvent { constructor(t, o) { super(t); this.notification = o.notification; } };
});
const entra = c => ({ online: { alcunha: c.alcunha, sessao: c.sessao } });

test("na app: liga-se em Amigos, chega o aviso, tocar abre Amigos, e sair desliga", async () => {
  const a = await conta("Ana Ap"), b = await conta("Bento Ap"), [idb] = await junta(a, b), x = await aparelho("app");
  const { p, c, erros } = await pagina(A.b, URL0, { sw: true, semRelogio: true, guardado: { ...entra(b), ...semAjuda }, antes: async p => { await autoriza(p); await inscricao(x)(p); } });
  const sw = c.serviceWorkers()[0] || await c.waitForEvent("serviceworker"); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
  await semJanela(sw); await p.locator("#m-amigos").click(); const s = p.getByRole("switch", { name: "Avisos dos duelos" }); assert.equal(await s.getAttribute("aria-checked"), "false"); await s.click();
  await p.getByText("Avisos ligados neste aparelho").waitFor(); const chave = (await pede("GET", "avisos", null, b.sessao)).d.chave; assert.equal((await abre((await espera(1))[0], x, chave)).t, "Avisos ligados");
  /* O que o servidor manda, entregue ao service worker como o browser o entrega. */
  await p.evaluate(() => Sala.modal.close(true)); await du(a, { acao: "criar", para: [idb], jogo: "dobra", modo: "s4", tab: "0abc" }); const texto = JSON.stringify(await abre((await espera(1))[0], x, chave));
  const cdp = await c.newCDPSession(p), reg = new Promise(ok => cdp.on("ServiceWorker.workerRegistrationUpdated", e => e.registrations[0] && ok(e.registrations[0].registrationId))); await cdp.send("ServiceWorker.enable");
  const entrega = async data => cdp.send("ServiceWorker.deliverPushMessage", { origin: URL0.slice(0, -1), registrationId: await reg, data }), vistos = () => sw.evaluate(async () => (await self.registration.getNotifications()).map(n => [n.title, n.body, n.tag]));
  const ate = async f => { for (let i = 0; i < 100; i++) { const v = await vistos(); if (f(v)) return v; await new Promise(r => setTimeout(r, 50)); } assert.fail(JSON.stringify(await vistos())); };
  await entrega(texto); assert.deepEqual((await ate(v => v.length)).map(v => v.slice(0, 2)), [["Ana Ap desafiou-te", "Duelo de Dobra. Joga quando puderes."]]);
  await p.locator("#m-amigos small", { hasText: "1 duelo à tua espera" }).waitFor(); /* a app aberta atualiza-se logo */
  await entrega(texto); await entrega("isto não é um aviso"); assert.equal((await ate(v => v.length === 2)).length, 2, "o mesmo amigo não enche o ecrã, e um aviso estragado mostra-se na mesma");
  /* Tocar no aviso a meio de um jogo: a janela abre por cima e o jogo fica. */
  await p.evaluate(() => { location.hash = "#/dobra"; }); await p.locator("#v-game").waitFor();
  await sw.evaluate(async () => { const [n] = await self.registration.getNotifications(); self.dispatchEvent(new NotificationEvent("notificationclick", { notification: n })); });
  await p.getByRole("button", { name: "Jogar o duelo de Dobra com Ana Ap" }).waitFor(); assert.equal(await p.locator("#v-game").isVisible(), true); assert.equal((await vistos()).length, 1);
  assert.equal(await p.getByRole("switch").count(), 0, "ligados, a linha sai de Amigos");
  /* Desligar e voltar a ligar nas Definições. */
  await p.evaluate(() => { Sala.modal.close(true); Sala.showSettings(); }); assert.equal(await s.getAttribute("aria-checked"), "true"); await s.click(); await p.getByText("Avisos desligados neste aparelho").waitFor();
  await du(a, { acao: "criar", para: [idb], jogo: "dobra", modo: "s4", tab: "0abd" }); await nenhum(); await s.click(); await espera(1); await p.waitForFunction(() => localStorage.getItem("sde:avisos"));
  /* O browser trocou a inscrição: ao abrir a app, o servidor fica a saber, sem outra prova. */
  await p.evaluate(() => { const g = JSON.parse(localStorage.getItem("sde:avisos")); g.em = 0; localStorage.setItem("sde:avisos", JSON.stringify(g)); }); await p.evaluate(() => Sala.avisos.acerta()); assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem("sde:avisos")).em > 0)); await nenhum();
  /* Sair da conta. */
  await p.evaluate(() => { Sala.modal.close(true); Sala.showSettings(); }); await p.getByRole("button", { name: "Terminar sessão" }).click(); await p.getByRole("button", { name: "Só neste" }).click(); await p.getByText("Sessão terminada neste aparelho").waitFor();
  await p.waitForFunction(() => !localStorage.getItem("sde:avisos") && !localStorage.getItem("teste:sub")); await du(a, { acao: "criar", para: [idb], jogo: "dobra", modo: "s4", tab: "0abe" }); await nenhum();
  assert.deepEqual(erros, []); await c.close();
});

test("na app: no iPhone sem a app instalada explica-se como, e um não fica por não", async () => {
  const a = await conta("Ana Ip"), b = await conta("Bento Ip"); await junta(a, b); const x = await aparelho("ip"), g = { ...entra(a), ...semAjuda };
  let { p, c, erros } = await pagina(A.b, URL0, { largura: 320, guardado: g, antes: inscricao(x, true) }); await p.locator("#m-amigos").click(); await p.getByText("só com a app instalada").waitFor(); assert.equal(await p.getByRole("switch").count(), 0);
  assert.ok(await p.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll("#modal-body")].map(b => b.scrollWidth - b.clientWidth))) <= 0); assert.deepEqual(erros, []); await c.close();
  ({ p, c, erros } = await pagina(A.b, URL0, { guardado: g, antes: async p => { await inscricao(x)(p); await p.addInitScript(() => { let v = "default"; Object.defineProperty(Notification, "permission", { get: () => v }); Notification.requestPermission = async () => v = "denied"; }); } }));
  await p.locator("#m-amigos").click(); const s = p.getByRole("switch", { name: "Avisos dos duelos" }); await s.click(); await p.getByText("Os avisos estão bloqueados").waitFor(); assert.equal(await s.getAttribute("aria-checked"), "false");
  await p.evaluate(() => { Sala.modal.close(true); Sala.showSettings(); }); await p.locator("#modal-body small", { hasText: "Estão bloqueados" }).waitFor(); await nenhum(); assert.deepEqual(erros, []); await c.close();
});
