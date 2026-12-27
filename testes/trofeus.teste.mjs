/* A vitrina: conta o que já estava guardado, não perde peças, avisa das novas e cabe no ecrã.   node --test testes/trofeus.teste.mjs */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina, HOJE } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const niveis = p => p.evaluate(() => { const T = Sala.trofeus.guardado(); return Object.fromEntries(Sala.trofeus.PECAS.map(q => [q.id, Sala.trofeus.nivel(T, q.id)]).filter(q => q[1])); });
const volta = p => p.evaluate(() => { location.hash = "#/dobra"; }).then(() => p.locator("#v-game").waitFor()).then(() => p.evaluate(() => { location.hash = ""; })).then(() => p.locator("#v-menu").waitFor());
const visto = { "seenHelp:dobra": true };

test("todos os jogos do menu têm peça, e a Taça pede-os a todos menos ao casino", async () => {
  const { p, c, erros } = await pagina(A.b, A.url);
  const [jogos, pecas, contam, pede, desenhos] = await p.evaluate(() => { const T = Sala.trofeus.PECAS; return [Sala.games.filter(g => g.ready && g.rankAs !== "casino").map(g => g.id), T.map(q => q.id), T.filter(q => q.conta).map(q => q.id), T.find(q => q.id === "casa").metas.map(m => m[1]), Sala.pecas.ids]; });
  assert.deepEqual([...contam].sort(), jogos.sort()); assert.deepEqual(pede, Array(4).fill(jogos.length)); assert.deepEqual([...pecas].sort(), [...desenhos].sort());
  assert.deepEqual(await niveis(p), {}); assert.match(await p.locator("#m-vitrina").getAttribute("aria-label"), /0 de 22 peças$/); assert.deepEqual(erros, []); await c.close();
});

test("conta o que já estava guardado neste aparelho", async () => {
  const guardado = {
    stats: { sudoku: { "*": { won: 4 }, evil: { won: 1 } }, sueca: { "*": { won: 6 } }, soli: { "*": { won: 20 } }, palavras: { "*": { won: 9 } } },
    rank: { "minas:hard": [{ score: 900 }], "dobra:s4": [{ score: 9, extra: { big: 512 } }, { score: 8, extra: { big: 2048 } }], "cobra:normal-livre": [{ score: 90, extra: { len: 26 } }], "casino:banca": [{ score: 1000 }] },
    bolide: { medalha: "Bronze", pistas: { linha: { medalha: "Ouro" } }, tacas: { facil: 1, medio: 1, dificil: 2 } }, rali: { trocos: { lua: { medalha: "Azulejo" } } }, onda: { ondas: { cabo: { medalha: "Prata" }, laje: { medalha: "Bronze" } } }, fuga: { n: { um: { ms: 9, e: [1, 1, 0] } } }, nata: { all: 2e6 }, divida: { aberto: 3, euros: 4000, ruas: { a: 1, b: 1 } },
    passaporte: Object.fromEntries([...Array(30)].map((_, i) => [i, ["2026-12-20", 2, 0]])), duelos: { nk: 2, mine: {}, seen: {}, recent: [], rivals: { ana: { name: "Ana", w: 4, l: 0, e: 0 } } },
    amigos: { duelos: [{ id: 7, r: 1 }, { id: 8, r: -1 }] }, painel: { "2026-12-01": { minas: 1, sudoku: 2, soli: 1, palavras: 2 }, "2026-12-02": { minas: 2 } }
  };
  const { p, c, erros } = await pagina(A.b, A.url, { guardado });
  assert.deepEqual(await niveis(p), { dia: 1, duelos: 2, divida: 2, bolide: 3, campeonato: 2, rali: 4, onda: 2, fuga: 1, sudoku: 3, concelho: 2, palavras: 1, sueca: 2, minas: 2, soli: 3, dobra: 3, cobra: 2, nata: 2, casino: 1 });
  await p.locator("#m-vitrina").click(); await p.locator('.vt-b[data-p="sudoku"]').click();
  assert.match(await p.locator(".vt-nota").textContent(), /SudokuOuro.*1 de 10.*Feito/); assert.equal(await p.locator("#modal-foot .primary").textContent(), "Jogar");
  assert.match(await p.locator('.vt-b[data-p="casino"]').textContent(), /peça única/); await p.evaluate(() => Sala.modal.close());
  assert.equal(await p.locator("#m-vitrina .chip").count(), 0, "depois de vistas deixam de ser novas");
  /* O resultado sai do ranking e das estatísticas, e o duelo da lista: as peças ficam. */
  await p.evaluate(() => { for (const k of ["rank", "stats", "amigos", "bolide"]) localStorage.removeItem("sde:" + k); }); await p.reload(); await p.locator("#m-vitrina svg").first().waitFor();
  const n = await niveis(p); assert.equal(n.dobra, 3); assert.equal(n.sudoku, 3); assert.equal(n.bolide, 3); assert.equal(n.campeonato, 2); assert.equal(n.duelos, 2); assert.deepEqual(erros, []); await c.close();
});

test("uma peça nova aparece no resultado do jogo, no menu e com a data", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: visto });
  await p.evaluate(() => Sala.finish({ game: "sudoku", diff: "hard", diffLabel: "Difícil", score: 500, time: 90 }));
  assert.match(await p.locator(".vt-fim").textContent(), /Sudoku em prata/); await p.evaluate(() => Sala.modal.close());
  await p.evaluate(() => Sala.finish({ game: "sudoku", diff: "hard", diffLabel: "Difícil", score: 400, time: 99 })); assert.equal(await p.locator(".vt-fim").count(), 0, "só se anuncia uma vez"); await p.evaluate(() => Sala.modal.close());
  await volta(p); assert.match(await p.locator("#m-vitrina").textContent(), /1 nova.*1 de 22/); assert.equal(await p.locator(".vt-p.cai").count(), 1);
  /* O que não passa pelo fim comum (cartas, Bólide, Fuga) anuncia-se no menu. */
  await p.evaluate(() => Sala.stats.record("sueca", "partida", { won: true, time: 60 })); await volta(p); assert.match(await p.locator("#toast").textContent(), /Na vitrina: Sueca em bronze/);
  assert.deepEqual(await p.evaluate(() => Sala.trofeus.guardado().v), { sudoku: [HOJE, HOJE], sueca: [HOJE] });
  await p.locator("#m-vitrina").click(); await p.locator('.vt-b[data-p="sudoku"]').click(); await p.getByRole("button", { name: "Jogar", exact: true }).click(); await p.waitForFunction(() => location.hash === "#/sudoku"); assert.deepEqual(erros, []); await c.close();
});

test("a Taça da Sala chega com a última peça que faltava", async () => {
  const { p, c } = await pagina(A.b, A.url, { guardado: { trofeus: { v: Object.fromEntries("divida rali onda fuga sudoku concelho palavras sueca bisca domino minas soli dobra cobra nata".split(" ").map(k => [k, ["2026-12-20", "2026-12-21"]])), visto: {}, du: [] } } });
  assert.equal((await niveis(p)).casa, undefined); await p.evaluate(() => Sala.store.set("bolide", { medalha: "Bronze" })); const l = await p.evaluate(() => Sala.trofeus.recolhe().map(x => [x.p.id, x.n]));
  assert.deepEqual(l, [["bolide", 1], ["casa", 1]]); await c.close();
});

test("a taça do campeonato do Bólide ganha-se com o título, e o botão leva ao campeonato", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { "seenHelp:bolide": true, bolide: { tacas: { facil: 2 }, tipo: "tempo", corrida: { nivel: "medio", voltas: 5 } } }, parado: true });
  assert.equal((await niveis(p)).campeonato, undefined, "um segundo lugar tem taça no jogo, mas não é o título"); const poe = t => p.evaluate(t => { Sala.store.set("bolide", Object.assign(Sala.store.get("bolide", {}), { tacas: t })); return Sala.trofeus.recolhe().map(x => [x.p.id, x.n]); }, t);
  assert.deepEqual(await poe({ facil: 2, dificil: 1 }), [["campeonato", 3]]); assert.deepEqual(await poe({ facil: 1, dificil: 1 }), []); assert.deepEqual(await poe({ extremo: 1 }), [["campeonato", 4]]);
  await p.locator("#m-vitrina").click(); await p.locator('.vt-b[data-p="campeonato"]').click(); await p.evaluate(() => { Sala.go = id => { window.foi = id; }; }); await p.locator("#modal-foot .primary").click(); await p.waitForFunction(() => window.foi);
  assert.deepEqual(await p.evaluate(() => { const b = Sala.store.get("bolide"); return [window.foi, b.tipo, b.corrida, b.tacas]; }), ["bolide", "corrida", { nivel: "medio", voltas: 5, camp: true }, { extremo: 1 }]); assert.deepEqual(erros, []); await c.close();
});

test("as prateleiras chegam para todas as peças: a última fica ao centro, na janela e na imagem para partilhar, e nada tapa a morada", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: visto }); await p.locator("#m-vitrina").click();
  /* na janela, três a três; uma peça sozinha fica no meio, e a tábua vai de ponta a ponta */
  assert.deepEqual(await p.evaluate(() => { const f = document.querySelector(".vt-prateleira:last-child"), l = [...f.children], m = f.getBoundingClientRect(), a = l[0].getBoundingClientRect(), b = l.at(-1).getBoundingClientRect(); return l.length === 2 || Math.abs(a.left - m.left) < 1 && Math.abs(b.right - m.right) < 1; }), true, "a última prateleira da janela");
  const d = await p.evaluate(() => new Promise(ok => {
    const o = {}, C = CanvasRenderingContext2D.prototype, { drawImage, fillText } = C; C.drawImage = function (i, x, y, w, h) { o.fundo = y + h; o.alto = y; o.svg = decodeURIComponent(i.src); return drawImage.apply(this, arguments); }; C.fillText = function (t, x, y) { if (/pages\.dev/.test(t)) o.morada = y; else o.titulo = y; return fillText.apply(this, arguments); };
    Sala.share = () => ok(o); [...document.querySelectorAll("#modal-foot button")].find(b => b.textContent === "Partilhar").click();
  })), [larg, alt] = d.svg.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).map(Number), l = [...d.svg.matchAll(/<svg x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map(m => m.slice(1).map(Number)), filas = [...new Set(l.map(q => q[1]))].map(y => l.filter(q => q[1] === y));
  assert.equal(l.length, await p.evaluate(() => Sala.trofeus.PECAS.length)); assert.ok(d.titulo < d.alto && d.fundo < d.morada - 34, "o móvel tapa a morada: acaba a " + d.fundo + " e ela está a " + d.morada);
  for (const f of filas) { const a = f[0][0], b = f.at(-1)[0] + f.at(-1)[2]; assert.ok(a >= 16 && b <= larg - 16 && f[0][1] + f[0][3] < alt && Math.abs(a - (larg - b)) < 2, "uma prateleira descentrada: " + a + " e " + (larg - b)); for (let j = 1; j < f.length; j++) assert.ok(f[j][0] >= f[j - 1][0] + f[j - 1][2] * .99); }
  assert.ok(filas.at(-1).length * 2 >= filas[0].length, "a última prateleira quase vazia"); assert.deepEqual(erros, []); await c.close();
});

test("dados estragados não param o menu", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { trofeus: { v: { sudoku: ["<b>", 5, "2026-12-20", "", "", ""], minas: "x", nada: [1] }, visto: { sudoku: "a" }, du: "x" }, rank: { "dobra:s4": "x", "cobra:normal": [null, { extra: 3 }] }, stats: { sudoku: 3, sueca: { "*": { won: "Infinity" } } }, bolide: { tacas: 3, pistas: [null] }, rali: { trocos: [null] }, onda: { ondas: [3, null] }, fuga: { n: { a: null, b: { e: 3 } } }, nata: "x", painel: { x: null } } });
  assert.deepEqual(await niveis(p), { sudoku: 4 }); await p.locator("#m-vitrina").click(); await p.locator('.vt-b[data-p="sudoku"]').click(); assert.match(await p.locator(".vt-nota").textContent(), /20\/12\/2026/); assert.deepEqual(erros, []); await c.close();
});

for (const [largura, altura] of [[320, 568], [375, 667], [812, 375], [1280, 800]]) test(`a janela cabe em ${largura}×${altura}`, async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { largura, parado: true }); await p.setViewportSize({ width: largura, height: altura }); await p.locator("#m-vitrina").click();
  for (const id of ["dia", "casa", "casino"]) {
    const b = p.locator(`.vt-b[data-p="${id}"]`); await b.click();
    const r = await p.evaluate(id => { const q = s => document.querySelector(s).getBoundingClientRect(), n = q(".vt-nota"), m = q("#modal-body"), b = q(`.vt-b[data-p="${id}"]`), s = q("#modal .modal-card"), B = document.getElementById("modal-body"); return { nota: n.bottom <= m.bottom + 1 && n.top >= m.top - 1, peca: b.bottom > m.top && b.top < m.bottom, cartao: s.left >= 0 && s.right <= innerWidth && s.bottom <= innerHeight, lado: B.scrollWidth <= B.clientWidth }; }, id);
    assert.deepEqual(r, { nota: true, peca: true, cartao: true, lado: true }, id);
  }
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(erros, []); await c.close();
});
