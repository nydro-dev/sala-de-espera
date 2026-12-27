/* Depois da primeira visita, a app abre sem rede: menu, imagem da sala, cena 3D e jogos. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { arranca, pagina } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());

test("todos os ficheiros de CORE existem", () => {
  const core = fs.readFileSync("sw.js", "utf8").match(/const CORE = \[([\s\S]*?)\];/)[1].match(/"[^"]+"/g).map(s => s.slice(1, -1));
  for (const f of core) assert.ok(f === "./" || fs.existsSync(f), f);
  const html = fs.readFileSync("index.html", "utf8"); for (const m of html.matchAll(/(?:src|href)="((?:js|css|fonts)\/[^"]+)"/g)) assert.ok(core.includes(m[1]), m[1] + " não está em CORE");
});

test("os ícones do manifesto e das páginas existem, com o tamanho certo, e ficam guardados", () => {
  const sw = fs.readFileSync("sw.js", "utf8"), lado = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  for (const i of JSON.parse(fs.readFileSync("manifest.webmanifest", "utf8")).icons) { assert.deepEqual(lado(i.src), i.sizes.split("x").map(Number), i.src); assert.ok(sw.includes(`"${i.src}"`), i.src); }
  for (const f of ["index.html", "privacidade.html", "moderar.html"]) for (const m of fs.readFileSync(f, "utf8").matchAll(/(?:src|href)="([^"/]+\.png)"/g)) { assert.ok(fs.existsSync(m[1]), f + ": " + m[1]); assert.ok(sw.includes(`"${m[1]}"`), m[1]); }
  assert.deepEqual(lado("icone-senha-apple.png"), [180, 180]);
});

const guardada = p => p.waitForFunction(async () => { await navigator.serviceWorker.ready; const k = await caches.keys(); return k.length && !!navigator.serviceWorker.controller; }, null, { timeout: 60000 });

test("com a rede parada, abre a cópia guardada ao fim de poucos segundos", async () => {
  const { p, c } = await pagina(A.b, A.url, { sw: true }); await guardada(p);
  A.rede.demora = 60000; const t = Date.now();
  try { await p.reload(); await p.waitForFunction(() => window.Sala && document.querySelector(".mn-tile")); } finally { A.rede.demora = 0; }
  assert.ok(Date.now() - t < 12000); await c.close();
});

test("abre sem rede", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { sw: true });
  await guardada(p);
  await c.setOffline(true); await p.reload(); await p.waitForFunction(() => window.Sala && Sala.sala && document.querySelector(".mn-tile"));
  /* É Natal, mas as fotografias da época ainda não se guardaram: fica a sala do costume. */
  await p.waitForFunction(() => { const i = document.querySelector("#m-sala img"); return i.complete && i.naturalWidth > 0; }); assert.equal(await p.locator("#m-sala.natal").count(), 0);
  assert.equal(await p.evaluate(async () => typeof (await import(new URL("js/sala3d.js", document.baseURI).href)).criar), "function");
  await p.evaluate(() => { location.hash = "#/sudoku"; }); await p.locator("#g-board > *").first().waitFor();
  /* O Bólide só se carrega ao abrir, e o segundo circuito só quando se escolhe, mas os ficheiros deles também já cá estão. */
  await p.evaluate(() => { localStorage.setItem("sde:seenHelp:bolide", "true"); location.hash = "#/bolide"; }); await p.locator('.bo[data-modo="menu"]').waitFor({ timeout: 90000 });
  await p.evaluate(() => Sala.modal.close(true)); await p.locator('[data-pista="linha"]').click(); await p.locator('.bo[data-modo="menu"] [data-pista="linha"][aria-checked="true"]').waitFor({ timeout: 90000 });
  /* E a Onda gigante. */
  await p.evaluate(() => { localStorage.setItem("sde:seenHelp:onda", "true"); location.hash = "#/onda"; }); await p.locator('.og[data-modo="menu"]').waitFor({ timeout: 90000 });
  /* O Rali também, com a voz do navegador e o som do chão. */
  await p.evaluate(() => { localStorage.setItem("sde:seenHelp:rali", "true"); location.hash = "#/rali"; }); await p.locator('.ra[data-modo="menu"]').waitFor({ timeout: 90000 }); for (const f of ["navegador", "chao"]) assert.ok(await p.evaluate(async f => (await (await fetch("sons/rali-" + f + ".mp3")).arrayBuffer()).byteLength, f) > 2e5, f);
  /* o motor corre à parte da página e é carregado de outra maneira: tem de vir da cópia guardada na mesma */
  assert.equal(await p.evaluate(async () => { const a = new OfflineAudioContext(2, 4800, 48000); await a.audioWorklet.addModule(new URL("js/bolide/motor.js", document.baseURI)); await a.audioWorklet.addModule(new URL("js/rali/motor.js", document.baseURI)); return ["bolide-motor", "rali-motor"].map(n => new AudioWorkletNode(a, n, { numberOfInputs: 0, outputChannelCount: [2] }).numberOfOutputs).join(); }), "1,1");
  await p.evaluate(() => { localStorage.setItem("sde:seenHelp:fuga", "true"); location.hash = "#/fuga"; }); await p.locator('.fu[data-modo="menu"]').waitFor({ timeout: 90000 });
  assert.deepEqual(erros.filter(e => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)), []);
  await p.goto(A.url + "privacidade.html"); assert.match(await p.locator("h1").first().textContent(), /Privacidade/); await c.close();
});

test("depois de vista com rede, a sala de Natal abre sem ela", async () => {
  const { p, c } = await pagina(A.b, A.url, { sw: true }), pronta = () => p.waitForFunction(() => { const l = [...document.querySelectorAll("#m-sala.natal img")]; return l.length === 2 && l.every(i => i.complete && i.naturalWidth > 0); });
  await guardada(p); await p.reload(); await pronta(); await p.waitForFunction(async () => !!(await caches.match(document.querySelector("#m-sala .sl3-n img").currentSrc)));
  await c.setOffline(true); await p.reload(); await pronta(); await c.close();
});
