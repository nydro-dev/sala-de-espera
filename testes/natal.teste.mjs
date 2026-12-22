/* O Natal na sala: datas, frases, figuras de cada dia, azulejos especiais e a sala enfeitada em 3D. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina, HOJE } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const guardado = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem("sde:" + k)), k);
/* As figuras que a fotografia mostra, já carregadas. */
const folhas = async p => { await p.waitForFunction(() => [...document.querySelectorAll("#m-sala img")].every(i => i.complete && i.naturalWidth)); return p.evaluate(() => [...document.querySelectorAll("#m-sala .sl3-n img")].map(i => i.currentSrc.replace(/^.*\/sala-(larga-)?(dia|fim|noite)-|\.webp.*$/g, "")).sort()); };

test("a época vai de 8 de dezembro ao Dia de Reis e o presépio muda com os dias", async () => {
  const { p, c } = await pagina(A.b, A.url);
  const dia = d => p.evaluate(d => { const t = new Date(d), n = Sala.natal, e = n.estado(t); return n.epoca(t) ? [e.menino, e.posto, +e.reis.toFixed(2), n.frase(t)] : null; }, d);
  for (const d of ["2026-12-07T23:59:59", "2027-01-07T00:00:00", "2026-07-15T12:00:00", "2026-11-30T12:00:00"]) assert.equal(await dia(d), null, d);
  assert.deepEqual(await dia("2026-12-08T00:00:00"), [false, "caminho", 0, "Faltam 17 dias para o Natal. Os Reis já vêm a caminho."]);
  assert.deepEqual(await dia("2026-12-23T12:00:00"), [false, "caminho", .52, "Faltam 2 dias para o Natal. Os Reis já vêm a caminho."]);
  assert.deepEqual(await dia("2026-12-24T23:59:59"), [false, "caminho", .55, "O Menino chega à meia-noite. Boa Consoada."]);
  assert.deepEqual(await dia("2026-12-25T00:00:00"), [true, "perto", .59, "O Menino já nasceu. Feliz Natal."]);
  assert.deepEqual(await dia("2026-12-26T12:00:00"), [true, "perto", .62, "Faltam 11 dias para chegarem os Reis."]);
  assert.deepEqual(await dia("2027-01-01T12:00:00"), [true, "perto", .83, "Bom ano. Faltam 5 dias para chegarem os Reis."]);
  assert.deepEqual(await dia("2027-01-05T12:00:00"), [true, "perto", .97, "Os Reis chegam amanhã."]);
  assert.deepEqual(await dia("2027-01-06T23:59:59"), [true, "chegada", 1, "Os Reis chegaram ao presépio."]);
  await c.close();
});

test("fora da época a sala é a do costume", async () => {
  for (const hora of ["2026-12-07T10:30:00", "2027-01-07T10:30:00", "2027-07-15T10:30:00"]) {
    const { p, c, erros, pedidos } = await pagina(A.b, A.url, { hora });
    assert.equal(await p.locator("#m-sala.natal").count(), 0); assert.equal(await p.locator(".sl3-b-presepio").isVisible(), false);
    assert.deepEqual(await folhas(p), []); assert.ok(pedidos.some(u => /js\/natal\.js/.test(u))); assert.deepEqual(pedidos.filter(u => /natal\/|natal3d|presepio3d/.test(u)), []);
    assert.deepEqual(erros, []); await c.close();
  }
});

for (const largura of [375, 1280]) test(`a fotografia mostra as figuras de cada dia a ${largura} px`, async () => {
  for (const [hora, figuras] of [["2026-12-22T10:30:00", ["reis-caminho"]], ["2026-12-25T00:05:00", ["menino", "reis-perto"]], ["2027-01-06T17:00:00", ["menino", "reis-chegada"]]]) {
    const { p, c, erros } = await pagina(A.b, A.url, { largura, hora });
    assert.deepEqual(await folhas(p), figuras, hora); assert.equal(await p.locator("#m-sala.natal").count(), 1);
    assert.match(await p.locator("#m-sala picture:not(.sl3-n) img").evaluate(i => i.currentSrc), largura < 700 ? /img\/natal\/sala-(dia|fim|noite)\.webp/ : /img\/natal\/sala-larga-(dia|fim|noite)\.webp/);
    /* Só conta como visto o que se viu em 3D: senão, o Menino já lá estava quando a sala em 3D abrisse. */
    assert.equal(await guardado(p, "natal"), null);
    assert.deepEqual(erros, []); await c.close();
  }
});

test("tocar no presépio diz quanto falta", async () => {
  const { p, c, erros } = await pagina(A.b, A.url);
  await p.getByRole("button", { name: "Ver o presépio. Faltam 3 dias para o Natal. Os Reis já vêm a caminho." }).click();
  assert.equal(await p.locator(".sl3-leg.ve").textContent(), "Faltam 3 dias para o Natal. Os Reis já vêm a caminho.");
  await p.clock.runFor(8000); assert.equal(await p.locator(".sl3-leg.ve").count(), 0);
  assert.deepEqual(erros, []); await c.close();
});

test("com a app aberta à meia-noite de 24, o Menino chega e o desafio passa para o dia 25", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { hora: "2026-12-24T23:59:40", guardado: { senha: "2026-12-24" } });
  assert.deepEqual(await folhas(p), ["reis-caminho"]); await p.locator(".daily .dn").waitFor();
  await p.clock.runFor(25000); await p.waitForFunction(() => document.querySelectorAll("#m-sala .sl3-n").length === 2);
  assert.deepEqual(await folhas(p), ["menino", "reis-perto"]); assert.equal(await p.locator(".daily .dn").count(), 0);
  await p.getByRole("button", { name: "Tirar a senha de hoje" }).click(); await p.locator(".daily .dn").waitFor(); assert.equal(await guardado(p, "senha"), "2026-12-25");
  assert.deepEqual(erros, []); await c.close();
});

test("as datas especiais têm azulejo próprio, com uma parte por jogo", async () => {
  const { p, c, erros } = await pagina(A.b, A.url);
  const r = await p.evaluate(() => ["2026-12-24", "2026-12-25", "2026-12-31", "2027-01-01", "2027-01-06"].map(ds => {
    const pinta = (ds, st) => { const c = document.createElement("canvas"); c.width = c.height = 100; const x = c.getContext("2d", { willReadFrequently: true }); Sala.painel.azulejo(x, 0, 0, 100, ds, st); return x.getImageData(0, 0, 100, 100).data; };
    const dif = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n; };
    const cheio = { minas: 2, sudoku: 2, soli: 2, palavras: 2 }, tudo = pinta(ds, cheio), guarda = Sala.natal.especial, sem = (Sala.natal.especial = () => null, pinta(ds, cheio)); Sala.natal.especial = guarda;
    return { nome: guarda(ds).nome, proprio: dif(tudo, sem), partes: Sala.painel.PARTES.map(k => { const f = { ...cheio }; delete f[k]; return dif(tudo, pinta(ds, f)); }) };
  }));
  assert.deepEqual(r.map(q => q.nome), ["a vela da Consoada", "a estrela de Belém", "o fogo de artifício", "o primeiro sol do ano", "a coroa dos Reis"]);
  for (const q of r) { assert.ok(q.proprio > 1500, q.nome + " igual aos outros"); for (const n of q.partes) assert.ok(n > 80, q.nome + ": falta uma parte " + q.partes); }
  assert.equal(await p.evaluate(() => Sala.natal.especial("2026-12-26")), null);
  /* No painel, tocar no dia 24 diz o que lá vai nascer. */
  await p.getByRole("button", { name: /O teu painel do mês/ }).click(); const q = await p.locator(".pn-cv").boundingBox();
  await p.locator(".pn-cv").click({ position: { x: q.width * 3.5 / 7, y: q.height * 3.5 / 6 } });
  assert.equal(await p.locator(".pn-info").textContent(), "Quinta-feira, 24 de dezembro: ainda por chegar. Azulejo especial: a vela da Consoada.");
  assert.deepEqual(erros, []); await c.close();
});

test("um aparelho que só não aguenta a sala enfeitada volta a ter 3D depois dos Reis", async () => {
  for (const [hora, tenta] of [["2026-12-28T10:30:00", false], ["2027-01-07T10:30:00", true]]) {
    const { c, pedidos } = await pagina(A.b, A.url, { hora, sala3d: "auto", guardado: { sala3dLenta: "natal" } }), pediu = () => pedidos.some(u => /js\/sala3d\.js/.test(u));
    for (let k = 0; k < (tenta ? 100 : 25) && !pediu(); k++) await new Promise(r => setTimeout(r, 100));
    assert.equal(pediu(), tenta, hora); await c.close();
  }
});

test("um toque com a câmara ainda a entrar fica guardado, e as novidades do dia passam à frente", async () => {
  /* Sala a fingir, sem placa gráfica: só regista o que o menu lhe pede. */
  const falsa = `export function criar() { const q = window.falsa = { ocupada: true, pedidos: [] }, faz = (n, fim) => { q.pedidos.push(n); q.ocupada = true; q.acaba = () => { q.ocupada = false; fim(); }; return true; };
    return new Proxy({ prova: () => true, ocupada: () => q.ocupada, presepio: (nasce, fim) => faz(nasce ? "nasce" : "aproxima", fim), caminham: (a, b, fim) => faz("andam", fim) }, { get: (o, k) => o[k] || (() => {}) }); }`;
  for (const [hora, n, espera] of [["2026-12-22T10:30:00", 22, ["aproxima"]], ["2026-12-22T10:30:00", 20, ["andam", "aproxima"]], ["2026-12-25T00:05:00", 24, ["nasce", "andam"]]]) {
    const { p, c, erros } = await pagina(A.b, A.url, { hora, guardado: { natal: { epoca: 2026, n, menino: false } } }), pedidos = () => p.evaluate(() => falsa.pedidos), chega = k => p.waitForFunction(k => falsa.pedidos.length >= k, k, { timeout: 15000 });
    await c.route(/js\/sala3d\.js/, r => r.fulfill({ contentType: "text/javascript", body: falsa })); await p.evaluate(() => Sala.setSetting("sala3d", "sim")); await p.reload(); await p.waitForFunction(() => window.falsa && document.querySelector("#m-sala.tem3d"));
    await p.locator(".sl3-b-presepio").click(); await new Promise(r => setTimeout(r, 500)); assert.deepEqual(await pedidos(), []);
    await p.evaluate(() => { falsa.ocupada = false; });
    for (let k = 1; k <= espera.length; k++) { await chega(k); if (k < espera.length) { await new Promise(r => setTimeout(r, 400)); await p.evaluate(() => falsa.acaba()); } }
    assert.deepEqual(await pedidos(), espera, hora + " depois do dia " + n); assert.equal(await p.locator("#m-sala.perto").count(), espera.at(-1) === "aproxima" ? 1 : 0); assert.deepEqual(erros, []); await c.close();
  }
});

test("em 3D, a sala enfeita-se e guarda o dia já visto", async () => {
  const { p, c, erros, pedidos } = await pagina(A.b, A.url, { largura: 320, sala3d: "sim", parado: true, guardado: { natal: { epoca: 2026, n: 20, menino: false } } });
  await p.waitForFunction(() => Sala.sala.em3d && document.getElementById("m-sala").classList.contains("tem3d"), null, { timeout: 120000 });
  await p.waitForFunction(() => JSON.parse(localStorage.getItem("sde:natal")).n === 22, null, { timeout: 30000 }); assert.ok(pedidos.some(u => /js\/natal3d\.js/.test(u)));
  /* Com movimento reduzido a câmara não sai do sítio: fica só a legenda. */
  await p.getByRole("button", { name: /^Ver o presépio/ }).click({ timeout: 60000 }); assert.match(await p.locator(".sl3-leg.ve").textContent(), /^Faltam 3 dias/);
  assert.equal(await p.locator("#m-sala.perto").count(), 0); assert.deepEqual(erros, []); await c.close();
});

test("em 3D, a câmara vai ao presépio e volta, o Menino fica na manjedoura e os Reis andam", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { largura: 320 });
  const r = await p.evaluate(async () => {
    const M = await import(new URL("js/sala3d.js", document.baseURI).href), N = await import(new URL("js/natal3d.js", document.baseURI).href), S = Sala.sala, cv = document.createElement("canvas"); cv.style.cssText = "position:fixed;inset:0;width:320px;height:390px"; document.body.appendChild(cv);
    const cena = M.criar(cv, S.G, { forcar: true, manual: true, razao: .4, natal: N, movimento: () => true, desenhaSenha() {}, desenhaPainel() {}, vidrados: () => Array(42).fill(null), lento() {} }), fig = n => cena.cena.getObjectByName(n), t = document.createElement("canvas"), x = t.getContext("2d", { willReadFrequently: true }); t.width = cv.width; t.height = cv.height;
    const brancos = () => { x.drawImage(cv, 0, 0); const q = x.getImageData(0, 0, t.width, t.height).data; let n = 0; for (let i = 0; i < q.length; i += 4) if (Math.min(q[i], q[i + 1], q[i + 2]) > 235) n++; return n / (q.length / 4); };
    const corre = (passo, max) => { let n = 0, fora = 0; while (cena.ocupada() && n < max) { cena.passo(passo); fora = Math.max(fora, casa.distanceTo(cena.cam.position)); n += passo; } return { t: n, fora, volta: casa.distanceTo(cena.cam.position) }; };
    const dia = (d, e) => { cena.luz(S.luzDe(new Date(d))); cena.estadoNatal(e || Sala.natal.estado(new Date(d))); }, saem = {};
    dia("2026-12-24T21:00:00"); cena.passo(.1); const casa = cena.cam.position.clone(); saem.antes = fig("menino").visible;
    cena.entrar(); saem.brancos = [.9, .6, .6, .7, 1.2, 1.6].map(d => { cena.passo(d); return brancos(); }); cena.passo(3);
    let fins = 0; saem.vai = cena.presepio(false, () => fins++); saem.outra = cena.presepio(false); saem.passeio = corre(.7, 30);
    dia("2026-12-25T00:01:00", { menino: false, reis: .55 }); cena.presepio(true, () => fins++); saem.nasce = corre(.7, 30); saem.depois = [fig("menino").visible, +fig("menino").scale.x.toFixed(2)];
    /* Quem volta antes de tempo também encontra o Menino na manjedoura. */
    cena.estadoNatal({ menino: false, reis: .55 }); cena.presepio(true, () => fins++); cena.passo(.5); cena.saiDoPresepio(); saem.cedo = corre(.4, 30); saem.cedoFica = [fig("menino").visible, +fig("menino").scale.x.toFixed(2)];
    const x0 = fig("belchior").position.x; cena.caminham(.55, .59, () => fins++); corre(.4, 10); saem.andou = +(x0 - fig("belchior").position.x).toFixed(3); saem.fins = fins; cena.fechar(); return saem;
  });
  assert.equal(r.antes, false); assert.ok(Math.max(...r.brancos) < .012, "brancos: " + r.brancos.map(n => (n * 100).toFixed(2) + " %").join(", "));
  assert.equal(r.vai, true); assert.equal(r.outra, false); assert.ok(r.passeio.fora > 1 && r.passeio.volta < .08 && r.passeio.t < 14, JSON.stringify(r.passeio));
  assert.ok(r.nasce.fora > 1 && r.nasce.volta < .08, JSON.stringify(r.nasce)); assert.deepEqual(r.depois, [true, 1.42]);
  assert.ok(r.cedo.t < 3, JSON.stringify(r.cedo)); assert.deepEqual(r.cedoFica, [true, 1.42]);
  assert.ok(r.andou > .02, "os Reis andaram " + r.andou); assert.equal(r.fins, 4); assert.deepEqual(erros, []); await c.close();
});
