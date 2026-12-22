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
  assert.ok(await p.evaluate(async () => { const i = document.querySelector("#m-sala img"); await i.decode(); return i.naturalWidth > 0; }));
  assert.equal(await p.evaluate(async () => typeof (await import(new URL("js/sala3d.js", document.baseURI).href)).criar), "function");
  await p.evaluate(() => { location.hash = "#/sudoku"; }); await p.locator("#g-board > *").first().waitFor();
  assert.deepEqual(erros.filter(e => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)), []);
  await p.goto(A.url + "privacidade.html"); assert.match(await p.locator("h1").first().textContent(), /Privacidade/); await c.close();
});
