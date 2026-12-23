/* As regras de segurança das páginas (_headers) e a importação de progresso vindo de fora. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { arranca, pagina } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());

test("_headers conhece todos os scripts escritos nas páginas", () => {
  const regras = fs.readFileSync("_headers", "utf8");
  for (const f of ["index.html", "privacidade.html", "moderar.html"]) for (const [, s] of fs.readFileSync(f, "utf8").matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    const h = "'sha256-" + createHash("sha256").update(s).digest("base64") + "'"; assert.ok(regras.includes(h), f + ": falta " + h);
  }
});

test("as páginas abrem sem nada bloqueado e não correm código escrito no HTML", async () => {
  const { p, c, erros } = await pagina(A.b, A.url); assert.deepEqual(erros, []);
  await p.evaluate(() => { const d = document.createElement("div"); d.innerHTML = '<img src="nada" onerror="window.correu=1">'; document.body.append(d); });
  await p.waitForTimeout(400); assert.equal(await p.evaluate(() => window.correu), undefined); await c.close();
  for (const f of ["privacidade", "moderar"]) { const c = await A.b.newContext(), p = await c.newPage(), e = []; p.on("console", m => { if (m.type() === "error") e.push(m.text()); }); await p.goto(A.url + f); await p.waitForTimeout(300); assert.deepEqual(e, [], f); await c.close(); }
});

test("importar: o progresso passa inteiro e o HTML não", async () => {
  const mau = '<img src=x onerror="window.correu=1">', bom = { rivals: { ana: { name: "Ana D'Arc & Zé", w: 2, l: 1, e: 0 } }, mine: {}, seen: {}, recent: [], nk: 2 };
  const { p, c } = await pagina(A.b, A.url, { guardado: { duelos: bom, rl: { history: [7, 0], last: 7 } } });
  const ida = await p.evaluate(async () => { const a = Sala.backup.snapshot(), r = await Sala.backup.decode(await Sala.backup.encode()); return [a, r.data.d]; }); assert.deepEqual(ida[1], ida[0], "um código da própria app fica igual");
  const d = await p.evaluate(async mau => {
    localStorage.setItem("sde:duelos", JSON.stringify({ rivals: { [mau]: { name: mau, w: mau, l: 0, e: 0 } }, mine: {}, seen: {}, recent: [], nk: 2 })); localStorage.setItem("sde:solto", mau);
    return (await Sala.backup.decode(await Sala.backup.encode())).data.d;
  }, mau);
  assert.ok(!/[<>]/.test(JSON.stringify(d))); assert.equal(d["sde:solto"], undefined);
  await p.evaluate(() => Sala.showRanking(null, null, null, "rivals")); await p.locator(".rivals").waitFor(); assert.equal(await p.locator(".rivals img").count(), 0, "a tabela dos rivais mostra texto"); await c.close();
});
