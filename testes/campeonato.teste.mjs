/* Bólide, o campeonato contra o computador: as regras (sem ecrã) e os ecrãs, da escolha à taça. As corridas em si estão em corrida.teste.mjs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import "../js/data/circuito-barlavento.js";
import "../js/data/circuito-linha.js";
import "../js/logic/bolide.js";
import "../js/logic/corrida.js";
import "../js/logic/campeonato.js";
const B = globalThis.SalaLogica.bolide, LC = globalThis.SalaLogica.corrida, CP = globalThis.SalaLogica.campeonato, N = CP.QUEM.length;

/* ---------- Sem ecrã ---------- */
/* A sorte dos testes, sempre a mesma; e ordens de chegada tiradas dela. */
let sem = 7; const sorte = n => { sem = sem * 16807 % 2147483647; return Math.floor(sem / 2147483647 * n); }, baralha = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = sorte(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const TODOS = "0123456789", qualquer = () => baralha([...TODOS]).join(""), eu = (r, t = CP.tabela(r)) => t.find(q => q.id === "eu");
/* Uma ordem de chegada com quem se quiser em certos lugares ({ 0: 3 }: quem joga em 3.º) e os outros à sorte nos que sobram. */
function com(o) { const l = Array(N).fill(null), resto = baralha([...TODOS].filter(d => !(d in o))); for (const d in o) l[o[d] - 1] = d; return l.map(d => d === null ? resto.pop() : d).join(""); }

test("são seis corridas, à vez nos dois circuitos, e o que está guardado conta com os adversários por esta ordem", () => {
  assert.deepEqual(CP.ETAPAS.map(e => e.pista), ["barlavento", "linha", "barlavento", "linha", "barlavento", "linha"]); assert.ok(CP.ETAPAS.every(e => ["dia", "fim"].includes(e.luz))); assert.equal(new Set(CP.ETAPAS.slice(0, 4).map(e => e.pista + e.luz)).size, 4, "cada circuito vê-se às duas horas");
  assert.deepEqual(CP.QUEM, ["eu", "maximo", "valter", "luis", "lanca", "carlos", "fernando", "jorge", "oscar", "felix"], "se RIVAIS mudar de ordem, os campeonatos guardados passam a ser de outros");
});

test("na primeira corrida parte-se a meio; nas outras, quem acabou atrás parte à frente", () => {
  for (const id of ["barlavento", "linha"]) {
    B.usa(id); const a = LC.nova({ nivel: "medio", voltas: 1, carros: 10, semente: 5, ...CP.partida([]) }); assert.equal(a.eu.grelha, 5);
    for (const r of ["1234567890", "0987654321", qualquer()]) { const R = LC.nova({ nivel: "medio", voltas: 1, carros: 10, semente: 5, ...CP.partida([qualquer(), r]) }); assert.deepEqual(R.carros.map(k => k.quem.id), CP.ordem(r).reverse()); assert.equal(R.carros.length, 10); assert.equal(R.eu.grelha, 10 - r.indexOf("0")); }
  }
});

test("a classificação soma os pontos de cada corrida e desempata por vitórias, depois por segundos lugares, e por fim pela última corrida", () => {
  assert.deepEqual(CP.tabela(["1023456789"]).map(q => q.p), [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]); const t = CP.tabela(["1023456789", "0213456789"]); assert.deepEqual(t.slice(0, 3).map(q => [q.id, q.p, q.pos]), [["eu", 43, 1], ["maximo", 40, 2], ["valter", 33, 3]]); assert.deepEqual(eu(["1023456789", "0213456789"]).l, [2, 1]);
  /* 25 + 1 e 18 + 8: com os mesmos 26 pontos, vale mais uma vitória, mesmo que a última corrida tenha corrido pior */
  assert.deepEqual(CP.tabela(["0123456789", "2345617890"]).filter(q => q.p === 26).map(q => q.id), ["eu", "maximo"]);
  /* com as mesmas vitórias e os mesmos lugares, à frente quem ficou melhor na última */
  assert.deepEqual(CP.tabela(["0123456789", "1023456789"]).slice(0, 2).map(q => q.id), ["maximo", "eu"]); assert.deepEqual(CP.tabela(["1023456789", "0123456789"]).slice(0, 2).map(q => q.id), ["eu", "maximo"]);
  for (let k = 0; k < 300; k++) { /* em qualquer campeonato: os pontos dão sempre a mesma soma, e a ordem é a deles */
    const r = Array.from({ length: 1 + sorte(6) }, qualquer), t = CP.tabela(r); assert.equal(t.reduce((s, q) => s + q.p, 0), 101 * r.length); assert.deepEqual(t.map(q => q.pos), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (let j = 1; j < N; j++) { const [a, b] = [t[j - 1], t[j]]; assert.ok(a.p >= b.p); if (a.p === b.p) { const c = q => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => String(q.l.filter(x => x === n).length)).join(""), [x, y] = [c(a), c(b)]; assert.ok(x > y || x === y && a.l.at(-1) < b.l.at(-1), JSON.stringify([a, b])); } }
  }
});

test("antes da última corrida, diz ao certo com que lugar se ganha o título, quem tem de ficar para trás e até onde ainda se pode chegar", () => {
  let basta = 0, trava = 0, longe = 0; for (let k = 0; k < 1500; k++) {
    const r = Array.from({ length: 5 }, () => sorte(3) ? com({ 0: 1 + sorte(4), [1 + sorte(3)]: 1 + sorte(4) + 4 }) : qualquer()), f = CP.falta(r), acaba = o => eu(r.concat(com(o))).pos, d = id => CP.QUEM.indexOf(id);
    if (f.basta) { /* com esse lugar ou melhor ganha-se sempre; com o seguinte, há quem o possa tirar */
      basta++; for (let j = 0; j < 12; j++) assert.equal(acaba({ 0: 1 + sorte(f.basta) }), 1, JSON.stringify([r, f])); if (f.basta < N) assert.ok([1, 2, 3, 4, 5, 6, 7, 8, 9].some(q => acaba({ 0: f.basta + 1, [q]: 1 }) > 1), JSON.stringify([r, f])); else assert.equal(f.dono, "eu"); assert.deepEqual([f.trava, f.melhor], [[], 1]);
    } else {
      assert.notEqual(f.dono, "eu"); for (let j = 0; j < 12; j++) assert.ok(acaba({ 0: 1 }) >= f.melhor && acaba({}) >= f.melhor, JSON.stringify([r, f])); assert.ok(f.trava.length); if (f.melhor === 1) trava++; else longe++;
      for (const q of f.trava) { if (q.pos > 2) assert.ok(acaba({ 0: 1, [d(q.id)]: q.pos - 1 }) > 1); if (q.pos <= N && f.trava.length === 1) assert.equal(acaba({ 0: 1, [d(q.id)]: q.pos }), 1, JSON.stringify([r, f])); if (q.pos > N) assert.ok(f.melhor > 1); }
      /* e chega-se mesmo a esse lugar: cada adversário no pior lugar que ainda lhe sobra, a começar por quem mais precisa de ficar para trás */
      const pos = q => (f.trava.find(z => z.id === q) || { pos: 2 }).pos, l = CP.QUEM.slice(1).sort((a, b) => pos(b) - pos(a)), o = { 0: 1 }, livres = [10, 9, 8, 7, 6, 5, 4, 3, 2], perdidos = []; for (const id of l) if (pos(id) <= livres[0]) o[d(id)] = livres.shift(); else perdidos.push(id); for (const id of perdidos) o[d(id)] = livres.shift(); assert.equal(acaba(o), f.melhor, JSON.stringify([r, f, o]));
    }
    if (f.dono) for (let j = 0; j < 12; j++) assert.equal(CP.tabela(r.concat(qualquer()))[0].id, f.dono);
  } assert.ok(basta > 100 && trava > 100 && longe > 30, JSON.stringify([basta, trava, longe]));
});

test("o título pode ficar decidido antes do fim, e no fim é de quem vai à frente", () => {
  const ganha = "0123456789", perde = "1234567890"; assert.equal(CP.falta([ganha]).dono, ""); assert.equal(CP.falta(Array(3).fill(ganha)).dono, "", "75 a 54 e três por correr"); assert.equal(CP.falta(Array(5).fill(ganha)).dono, "eu"); assert.equal(CP.falta(Array(5).fill(perde)).dono, "maximo"); assert.equal(CP.falta(Array(5).fill(perde)).melhor, 8, "5 pontos e uma vitória são 30: passa os que têm 10 e 20, mas não o que tem 30 e soma sempre mais um");
  for (let k = 0; k < 400; k++) { const r = Array.from({ length: 6 }, qualquer); assert.equal(CP.falta(r).dono, CP.tabela(r)[0].id); const c = r.slice(0, 2 + sorte(4)), dono = CP.falta(c).dono; if (dono) assert.equal(CP.tabela(c.concat(Array.from({ length: 6 - c.length }, qualquer)))[0].id, dono); }
});

test("um campeonato guardado que não faça sentido não se abre", () => {
  const bom = { nivel: "medio", voltas: 3, r: ["1023456789", "0213456789"] }; assert.deepEqual(CP.le({ ...bom, mais: 1 }), bom); assert.deepEqual(CP.le(JSON.parse(JSON.stringify(bom))), bom); assert.notEqual(CP.le(bom).r, bom.r); assert.equal(CP.escreve(CP.ordem("4017235896")), "4017235896");
  for (const mau of [null, undefined, "", 3, [], {}, { ...bom, nivel: "impossivel" }, { ...bom, nivel: "constructor" }, { ...bom, voltas: "3" }, { ...bom, voltas: 0 }, { ...bom, voltas: 1.5 }, { ...bom, voltas: 1e9 }, { ...bom, r: [] }, { ...bom, r: "1023456789" }, { ...bom, r: Array(7).fill("1023456789") }, { ...bom, r: ["1023456788"] }, { ...bom, r: ["102345678"] }, { ...bom, r: ["1023456789", 1023456789] }, { ...bom, r: ["1023456789", null] }, { ...bom, r: [["1", "0"]] }, { ...bom, r: { length: 1, 0: "1023456789" } }]) assert.equal(CP.le(mau), null, JSON.stringify(mau));
});
