/* Bólide, as corridas com amigos por dentro: a sala verdadeira e telemóveis a fingir, com atrasos, engasgos, gente que esconde a app, fica sem rede, sai e volta.
   Aqui não há rede nem ecrã. A sala na Cloudflare está em corrida-amigos.teste.mjs, e os ecrãs em bolide-amigos.teste.mjs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mundo, parte } from "./ajuda-corrida.mjs";
import { Sala, CORES, OPCOES, MAX } from "../corridas/sala.js";
import { EQUIPAS } from "../js/bolide/rivais.js";
const { bolide: B, corrida: C, rede: N } = globalThis.SalaLogica;
const nomes = ["Rui", "Ana", "Zé", "Marta", "Tó", "Inês", "João", "Sofia", "Nuno", "Rita"], artes = [.86, .84, .87, .83, .85];
const cheia = (m, n, redes) => nomes.slice(0, n).map((q, j) => m.entra(q, { rede: redes[j % redes.length], arte: artes[j % artes.length] }));
const igual = m => { const t = m.sala.d.ultima, fim = JSON.parse(t); assert.equal(fim.fim, 1); for (const p of m.gente) if (p.L) assert.equal(JSON.stringify(p.tabela), t, p.nome + " vê outra classificação"); return fim.l; };

test("quatro telemóveis e seis carros do computador: todos veem a mesma corrida, os mesmos tempos e os outros carros no sítio", () => {
  for (const [opc, n, redes, desvio] of [[{ carros: 10, nivel: "medio" }, 4, ["movel", "casa"], 1.2], [{ carros: 6, pista: "linha" }, 3, ["casa", "ma", "movel"], 3.5], [{}, 10, ["casa", "movel"], 2]]) {
    const m = mundo(opc), g = cheia(m, n, redes); m.anda(1500); const antes = m.t, conta = g.map(p => [p.sobem, p.bytes]); m.corrida(); const l = igual(m), s = (m.t - antes) / 1000, que = JSON.stringify(opc) + ", " + n + " pessoas: ";
    assert.equal(l.length, Math.max(n, opc.carros || 0)); assert.ok(l.every(([, , , , fim], j) => !j || !fim || fim >= l[j - 1][4]), "por ordem de chegada"); const meus = g.map(p => p.a.eu.fim * 1000); g.forEach((p, j) => assert.ok(Math.abs(l.find(q => q[0] === p.a.eu.n)[4] - meus[j]) < 1.5, que + "o tempo de " + p.nome + " é o que o aparelho mediu"));
    g.forEach((p, j) => { const d = m.desvios(p), a = parte(d.gente, .95), b = parte(d.computador, .95); assert.ok(d.gente.length > 500 || n < 3, que + "andaram perto uns dos outros"); assert.ok(a < desvio && b < desvio, `${que}${p.nome} vê os outros a ${a.toFixed(2)} m e ${b.toFixed(2)} m do sítio`); const [sobem, bytes] = [(p.sobem - conta[j][0]) / s, (p.bytes - conta[j][1]) / s / 1024]; assert.ok(sobem < 8 && bytes < 2.5, `${que}${p.nome} manda ${sobem.toFixed(1)} mensagens e recebe ${bytes.toFixed(1)} KB por segundo`); });
  }
});

test("os pontos somam-se, na corrida seguinte quem ficou atrás parte à frente, e quem chega a meio entra nela", () => {
  const m = mundo({ carros: 4 }), [rui, ana] = cheia(m, 2, ["casa"]); m.anda(1500); m.comeca(); m.segundos(20); const ze = m.entra("Zé", { arte: .8 }); m.anda(1500); assert.equal(ze.sala.fase, "corre"); assert.equal(ze.a.eu, null, "o Zé só vê"); assert.ok(ze.a.R.k > 1000 && Math.hypot(...["x", "z"].map(q => ze.a.R.gente[0].c[q] - rui.a.R.gente[0].c[q])) < 5, "e vê os carros onde vão");
  m.ate(() => m.sala.fase === "sala", "fim da 1.ª"); m.anda(1000); const l = igual(m), lugar = p => 1 + l.findIndex(q => q[0] === p.a.eu.n), p1 = lugar(rui), p2 = lugar(ana), P = [25, 18, 15, 12]; assert.deepEqual(rui.sala.gente.map(g => g.p), [P[p1 - 1], P[p2 - 1], 0]);
  m.comeca(); const g = m.sala.cfg.gente.map(q => q.n); assert.equal(g.length, 3); assert.deepEqual(g.filter(q => q !== "Zé"), p1 < p2 ? ["Ana", "Rui"] : ["Rui", "Ana"]); m.anda(3000); assert.equal(ze.a.eu.nome || ze.a.eu.quem.nome, "Zé"); m.ate(() => m.sala.fase === "sala", "fim da 2.ª"); m.anda(1000); igual(m); assert.equal(rui.sala.gente.reduce((s, q) => s + q.p, 0) > 25 + 12, true);
});

test("quem esconde a app não perde a corrida: o computador fica com o carro e devolve-o onde ele vai", () => {
  const m = mundo({ carros: 6 }), [, ana] = cheia(m, 3, ["casa", "movel"]); m.anda(1500); m.comeca(); m.segundos(30); assert.equal(m.carro(ana).auto, false); ana.esconde(true); m.anda(800); const k = m.carro(ana), de = k.prog; assert.equal(k.auto, true); assert.equal(m.gente[0].sala.gente[1].f, 1, "os outros sabem que está ausente");
  m.anda(9000); assert.ok(k.prog - de > 250, "o carro não parou: andou " + Math.round(k.prog - de) + " m"); ana.esconde(false); m.anda(700); assert.equal(k.auto, false); assert.equal(ana.toma, 1); assert.ok(Math.abs(ana.a.eu.prog - k.prog) < 25, "volta para onde o carro ia"); assert.equal(m.gente[0].sala.gente[1].f, 0); m.ate(() => m.sala.fase === "sala", "fim"); m.anda(1000); igual(m);
});

test("quem volta recebe o carro onde ele vai: o tempo que esteve fora não conta a dobrar", () => {
  for (const [como, fora, rede, voltas] of [["esconde", 4, "casa", 3], ["esconde", 40, "movel", 1], ["esconde", 60, "ma", 3], ["fecha", 20, "casa", 3], ["fecha", 60, "movel", 3], ["esconde", 570, "casa", 10]]) {
    const m = mundo({ voltas }), que = `${como} ${fora} s, ${rede}, ${voltas} voltas: `; m.entra("Rui", { arte: .9 }); const ana = m.entra("Ana", { rede, abre: 0 }); m.anda(1500); m.comeca(); m.segundos(20); if (como === "fecha") ana.corta(); else ana.esconde(true); m.anda(fora * 1000);
    const k = m.carro(ana), de = k.prog; if (como === "fecha") ana.reabre(); else ana.esconde(false); m.anda(2000); assert.equal(k.auto, false, que + "é outra vez ela que conduz"); assert.ok(k.prog > de && k.prog - de < 200, que + "o carro andou " + Math.round(k.prog - de) + " m em dois segundos"); assert.ok(Math.abs(ana.a.eu.prog - k.prog) < 25, que + "e ela vê-o onde ele está");
    assert.deepEqual([ana.a.eu.feitas, ana.a.eu.fim], [k.feitas, 0], que + "com as voltas que ele deu"); m.ate(() => m.sala.fase === "sala", que + "fim", 1000); m.anda(1000); igual(m);
  }
});

test("quem faz uma pausa não sai da pista: o carro guia-se logo sozinho", () => {
  for (const [pista, s] of [["barlavento", 22.5], ["barlavento", 45], ["barlavento", 60], ["linha", 20], ["tropico", 70]]) { /* em curvas e travagens */
    const m = mundo({ pista }, 7), rui = m.entra("Rui", { conduz: c => rui.a.R.t > s ? undefined : B.piloto(c, .86) }); m.entra("Ana", { arte: .7, certo: true }); m.anda(1500); m.comeca(); m.ate(() => rui.a.R && rui.a.R.t > s, "a pausa");
    for (let j = 0; j < 60; j++) { m.anda(50); assert.ok(rui.a.eu.c.piso < 2, `${pista}, ${s} s: foi para a relva`); }
  }
});

test("quem reabre a app na última volta não vê voltas nem chegadas que não houve", () => {
  for (const abre of [0, 120, 400]) {
    const m = mundo({ voltas: 3 }); m.entra("Rui", { arte: .75 }); const ana = m.entra("Ana", { arte: .7, abre }), k = () => m.carro(ana); m.anda(1500); m.comeca(); m.ate(() => k().prog > m.sala.R.P.L * 2.4, "a última volta da Ana"); assert.equal(m.sala.R.vencedor, null); ana.reabre();
    for (let j = 0; j < 3000; j++) { m.anda(1); const { R } = ana.a; if (!R) continue; assert.deepEqual([R.eu.fim, R.vencedor], [0, null], `ninguém acabou (abre ${abre}, ${j} ms)`); assert.ok(R.eu.feitas <= 2 && R.k < m.sala.R.k + 5, `${R.eu.feitas} voltas, passo ${R.k} (abre ${abre}, ${j} ms)`); }
    assert.equal(k().auto, false); assert.ok(Math.abs(ana.a.eu.prog - k().prog) < 25); m.ate(() => m.sala.fase === "sala", "fim"); m.anda(1000); igual(m);
  }
});

test("quem fica sem rede volta ao seu carro, com a ligação cortada, muda ou a app fechada", () => {
  for (const como of ["corta", "muda", "fecha"]) {
    const m = mundo({ carros: 4 }), [rui, , ze] = cheia(m, 3, ["casa", "movel"]); m.anda(1500); m.comeca(); m.segundos(30); const k = m.carro(ze);
    if (como === "muda") { const { L } = ze; ze.L = { id: 0, envia() {}, fecha() {} }; m.anda(4000); assert.ok(L.id, "a ligação não chegou a cair"); } else { ze.corta(); m.anda(4000); } assert.equal(k.auto, true, como + ": sem notícias, vai o computador"); if (como !== "muda") assert.equal(rui.sala.gente[2].l, 0);
    m.anda(4000); if (como === "fecha") ze.reabre(); else ze.liga(); m.anda(1500); assert.equal(k.auto, false, como); assert.ok(Math.abs(ze.a.eu.prog - k.prog) < 25, como + ": no sítio onde o carro vai"); assert.equal(rui.sala.gente[2].l, 1); m.ate(() => m.sala.fase === "sala", "fim"); m.anda(1000); igual(m);
  }
});

test("quem acaba a corrida sem rede não a acabou: volta a receber o carro onde ele vai, e corre o que falta", () => {
  const m = mundo({ voltas: 10 }), rui = m.entra("Rui", { arte: .7 }), ana = m.entra("Ana", { arte: .97, certo: true }); m.anda(1500); m.comeca(); m.segundos(30); ana.corta(); m.ate(() => ana.a.eu.fim, "a chegada da Ana, só no telemóvel dela", 1000);
  const k = m.carro(ana), n = k.feitas; assert.ok(n < 9 && !m.carro(rui).fim, `o computador ainda vai na volta ${n + 1}`); ana.liga(); m.anda(1500); assert.equal(k.auto, false); assert.deepEqual([ana.a.eu.fim, ana.a.eu.feitas, ana.a.R.vencedor], [0, n, null]);
  m.ate(() => k.feitas > n, "mais uma volta"); m.anda(300); assert.deepEqual([k.fim, ana.a.eu.fim, ana.a.eu.feitas], [0, 0, n + 1]); m.ate(() => m.sala.fase === "sala", "fim", 1000); m.anda(1000); igual(m);
});

test("quem perde a ligação em cima da meta não perde a volta, quer volte logo quer só daí a um bocado", () => {
  for (const [voltas, como, fora, falta] of [[1, "corta", 900, 1.5], [1, "corta", 900, .3], [1, "corta", 5000, 1.5], [1, "corta", 5000, .3], [1, "muda", 5000, .3], [1, "esconde", 5000, .3], [3, "corta", 900, .3], [3, "corta", 5000, .3]]) {
    const m = mundo({ carros: 4, voltas }), que = `${como} a ${falta} s da meta, ${fora} ms, ${voltas} voltas: `; m.entra("Rui", { arte: .94, certo: true }); const ze = m.entra("Zé", { arte: .9, certo: true, rede: "movel" }); m.anda(1500); m.comeca(); m.segundos(20);
    const { R } = m.sala, k = m.carro(ze); m.ate(() => k.c.voltas === 1 && (R.P.L - k.c.dist) / Math.hypot(k.c.vx, k.c.vz) < falta, "a meta"); const hora = R.t + falta; if (como === "corta") ze.corta(); else if (como === "muda") ze.L = { id: 0, envia() {}, fecha() {} }; else ze.esconde(true);
    m.anda(fora); if (como === "esconde") ze.esconde(false); else ze.liga(); m.anda(1500); assert.equal(k.feitas, 1, que + "a volta conta"); assert.ok(Math.abs(k.tVolta - hora) < .4, que + `à hora a que lá passou (${k.tVolta.toFixed(2)}, e não ${hora.toFixed(2)})`); if (fora < 2000) assert.ok(Math.abs(k.tVolta - ze.a.eu.tVolta) < .002, que + "com o tempo que o telemóvel mediu");
    assert.equal(ze.a.eu.feitas, 1, que + "e o telemóvel sabe-o"); m.ate(() => m.sala.fase === "sala", que + "fim", 400); m.anda(1000); const l = igual(m).find(q => q[0] === ze.a.eu.n); assert.ok(l[1] === voltas && l[4] > 0, que + "chega ao fim com as voltas todas");
  }
});

test("quem manda sai: a sala passa para outra pessoa, a corrida acaba e, com a mesma conta, volta a mandar", () => {
  const m = mundo(), rui = m.entra("Rui", { conta: 7 }), ana = m.entra("Ana", { arte: .8 }), ze = m.entra("Zé", { arte: .82 }); m.anda(1500); m.comeca(); m.segundos(20); rui.diz({ t: "sai" }); m.anda(500); assert.equal(rui.fechou, 4000); assert.equal(ana.sala.dono, ana.id); assert.deepEqual(ana.sala.gente.map(g => g.n), ["Ana", "Zé"]);
  m.anda(3000); assert.equal(m.sala.R.gente.length, 3, "o carro continua na pista"); assert.equal(m.sala.R.gente.find(k => k.quem.nome === "Rui").auto, true); m.ate(() => m.sala.fase === "sala", "fim"); m.anda(1000); igual(m); const volta = m.entra("Rui", { conta: 7 }); m.anda(500); assert.equal(volta.sala.dono, volta.id);
  /* quem só perde a ligação tem um minuto para voltar antes de passar a vez */
  volta.corta(); m.anda(50e3); assert.equal(ana.sala.dono, volta.id); m.anda(12e3); assert.equal(ana.sala.dono, ana.id); volta.liga(); m.anda(500); assert.equal(volta.sala.dono, volta.id); assert.ok(ze.L);
});

test("ninguém espera por quem se foi embora nem por quem deixou a app escondida", () => {
  /* na partida: conta só quem está a olhar para o ecrã, e quem nunca mais abre o circuito não prende os outros mais de vinte segundos */
  const m = mundo({ voltas: 1 }), [rui, ana, ze] = cheia(m, 3, ["casa"]); m.anda(1500); ana.esconde(true); ze.abre = 1e9; m.anda(300); rui.diz({ t: "comeca" }); m.anda(5000); assert.equal(m.sala.fase, "prepara"); m.anda(16e3); assert.equal(m.sala.fase, "corre"); assert.deepEqual([rui, ana, ze].map(p => m.carro(p).auto), [false, true, true]);
  /* na chegada: enquanto alguém conduz, espera-se; pelos carros do computador e de quem se ausentou, não */
  const w = mundo({ carros: 4 }), a = w.entra("Rui", { arte: .94, certo: true }), b = w.entra("Ana"); w.anda(1500); w.comeca(); w.segundos(20); a.diz({ t: "comeca" }); w.anda(300); assert.equal(w.sala.d.r, 1, "a corrida não se interrompe"); b.esconde(true); w.ate(() => w.carro(a).fim, "chegada do Rui"); w.anda(300); assert.equal(w.sala.fase, "corre"); assert.ok(!w.carro(b).fim);
  a.diz({ t: "comeca" }); w.anda(300); assert.equal(w.sala.d.r, 2, "parte-se logo para outra"); assert.deepEqual(a.sala.gente.map(g => g.p), [25, 0], "quem não chegou ao fim não leva pontos");
});

test("se saírem todos, a corrida acaba; dez minutos depois, apaga-se a sala inteira", () => {
  const m = mundo({ carros: 4 }), g = cheia(m, 2, ["casa"]); m.anda(1500); m.comeca(); m.segundos(10); for (const p of g) p.corta(); m.anda(15e3); assert.equal(m.sala.fase, "corre", "há de poder ser só um túnel"); m.anda(8e3); assert.equal(m.sala.fase, "sala"); assert.equal(m.disco.anda, false, "o relógio do servidor para"); m.anda(9 * 60e3); assert.equal(m.disco.apagada, false); m.anda(2 * 60e3); assert.equal(m.disco.apagada, true);
});

test("a sala parada adormece e acorda sem ninguém dar por isso", () => {
  const m = mundo({ carros: 4 }), [rui, ana] = cheia(m, 2, ["casa"]); m.anda(1500); m.corrida(); const antes = JSON.stringify(m.sala.estado()); m.adormece(); assert.equal(JSON.stringify(m.sala.estado()), antes); ana.diz({ t: "cor", c: "oscar" }); m.anda(300); assert.equal(rui.sala.gente[1].c, "oscar"); m.corrida(); igual(m); assert.equal(m.sala.d.r, 2);
});

test("se o servidor recomeçar a meio de uma corrida, essa perde-se e a sala fica: sabem-no todos, e podem começar outra", () => {
  const m = mundo({ carros: 4 }), [rui, ana, ze] = cheia(m, 3, ["casa"]), pontos = () => m.sala.estado().gente.map(p => [p.n, p.p, p.l]); m.anda(1500); m.corrida(); const antes = pontos(); m.comeca(); m.segundos(20); m.recomeca(); assert.equal(m.sala.fase, "sala"); rui.liga(); ana.liga(); m.anda(1000);
  assert.deepEqual([rui.perdida, ana.perdida], [2, 2], "a segunda corrida já não acaba"); assert.deepEqual(pontos(), antes.map(([n, p]) => [n, p, n === "Zé" ? 0 : 1]), "ficam os pontos da primeira");
  /* quem não volta perde o lugar, como quem sai; e a sala segue como se nada fosse */
  m.anda(6 * 60e3); assert.deepEqual(pontos().map(q => q[0]), ["Rui", "Ana"]); m.corrida(); igual(m); rui.corta(); m.anda(500); rui.liga(); m.anda(500); assert.equal(rui.perdida, 2, "esta acabou"); assert.equal(ze.L, null);
  /* o mesmo se recomeçar enquanto se abre a pista; e se ninguém voltar, apaga-se tudo */
  const n = mundo(), [zita] = cheia(n, 2, ["casa"]); n.anda(1500); zita.abre = 5000; zita.diz({ t: "comeca" }); n.anda(1000); assert.equal(n.sala.fase, "prepara"); n.recomeca(); zita.liga(); n.anda(1000); assert.deepEqual([n.sala.fase, zita.perdida], ["sala", 1]); n.recomeca(); n.anda(11 * 60e3); assert.equal(n.disco.apagada, true);
});

test("uma ligação só passa de uma versão do servidor para a outra se a app puder correr com ela", () => {
  const m = mundo(), [rui] = cheia(m, 2, ["casa"]); m.anda(1500); const { L, id } = rui, retoma = a => new Sala({ agora: () => m.t, guarda() {}, acorda() {} }, JSON.parse(m.disco.d)).retoma(L, a);
  assert.deepEqual([{ id, v: N.VERSAO }, { id, v: N.VERSAO - 1 }, { id }, { id: 99, v: N.VERSAO }, null].map(retoma), [0, 4006, 4006, 4004, 4004]);
});

test("cabem dez: numa sala cheia, quem chega fica com o lugar de quem saiu há mais tempo, mas nunca a meio de uma corrida", () => {
  const m = mundo(), g = cheia(m, 10, ["casa"]); assert.equal(MAX, 10); assert.equal(CORES.length, 10); assert.deepEqual(Object.keys(EQUIPAS).sort(), [...CORES].sort()); m.anda(1500); assert.equal(new Set(m.sala.estado().gente.map(p => p.c)).size, 10, "cada um com a sua pintura"); assert.deepEqual(m.entra("Vera"), { erro: "cheia" }); assert.equal(m.sala.resumo().cheia, true);
  g[4].corta(); m.anda(1000); g[2].corta(); m.anda(1000); m.comeca(); assert.deepEqual(m.entra("Vera"), { erro: "cheia" }); m.ate(() => m.sala.fase === "sala", "fim"); m.anda(500); const vera = m.entra("Vera"); m.anda(500); assert.deepEqual(vera.sala.gente.map(p => p.n), ["Rui", "Ana", "Zé", "Marta", "Inês", "João", "Sofia", "Nuno", "Rita", "Vera"]);
  /* quem saiu tem cinco minutos para voltar ao seu lugar, com os seus pontos */
  m.anda(100e3); assert.equal(m.sala.estado().gente.length, 10); m.anda(200e3); assert.ok(!m.sala.estado().gente.some(p => p.n === "Zé"));
});

test("o que não pode ser não conta: carros que aparecem noutro sítio, voltas depressa demais, opções inventadas e ordens de quem não manda", () => {
  const m = mundo({ carros: 4 }), [rui, ana] = cheia(m, 2, ["casa"]); m.anda(1500); ana.diz({ t: "comeca" }); ana.diz({ t: "opc", voltas: 10 }); ana.diz({ t: "tira", id: rui.id }); m.anda(300); assert.deepEqual([m.sala.fase, m.sala.d.opc.voltas, m.gente.every(p => p.L)], ["sala", 1, true]);
  for (const o of [{ voltas: 7 }, { voltas: "1" }, { pista: "x" }, { pista: "__proto__" }, { carros: -1 }, { nivel: 3 }, { partida: null }, {}, { mais: 1 }]) rui.diz({ t: "opc", ...o }); m.anda(300); assert.deepEqual(m.sala.d.opc, { pista: "barlavento", voltas: 1, nivel: "facil", carros: 4, partida: "frente" }); for (const k in OPCOES) assert.ok(OPCOES[k].includes(m.sala.d.opc[k]));
  m.comeca(); m.segundos(15); const k = m.carro(rui), de = k.prog, falso = new Uint8Array(2 + N.TAM), c = B.usa("barlavento") && B.novo(2000, 0, 60); N.escreve(new DataView(falso.buffer), 2, k.n, c, m.sala.R.k, 0, N.SALTO); falso[0] = N.CARRO; falso[1] = m.sala.on.get(rui.id).vez;
  rui.ve = false; m.anda(100); m.sala.bytes(rui.L, falso); m.anda(150); assert.ok(k.prog - de < 60, "ninguém salta um quilómetro: " + Math.round(k.prog - de)); N.escreve(new DataView(falso.buffer), 2, k.n, Object.assign(B.novo(k.prog, 0, 60), { vx: 400 }), m.sala.R.k, 0, N.SALTO); m.sala.bytes(rui.L, falso); m.anda(100); assert.ok(Math.hypot(k.c.vx, k.c.vz) < 100, "nem anda a mil à hora"); rui.ve = true;
  m.sala.texto(rui.L, { t: "volta", r: 1, n: 1, s: m.sala.R.t }); assert.equal(k.feitas, 0, "ninguém dá uma volta em quinze segundos"); for (const lixo of [new Uint8Array(0), new Uint8Array([9]), new Uint8Array([N.CARRO]), new Uint8Array(200).fill(255), new Uint8Array(2 + N.TAM).fill(255)]) m.sala.bytes(rui.L, lixo);
  /* e quem deixou o carro ao computador recebe-o onde ele vai, não onde lhe apetecer: se disser que vai noutro sítio, ouve outra vez onde é */
  const q = m.carro(ana), onde = q.prog, mente = () => { N.escreve(new DataView(falso.buffer), 2, q.n, B.novo(onde + 1500, 0, 60), m.sala.R.k, 0, N.SALTO); falso[1] = m.sala.on.get(ana.id).vez; m.sala.bytes(ana.L, falso); m.anda(100); return q.prog - onde; }; ana.ve = false; m.sala.texto(ana.L, { t: "fora" }); m.anda(3000); m.sala.texto(ana.L, { t: "aqui" });
  assert.ok(mente() < 500, "ninguém volta um quilómetro mais à frente"); m.anda(400); const { toma } = ana; assert.ok(mente() < 600); assert.equal(ana.toma, toma + 1); ana.ve = true; m.anda(500); assert.equal(q.auto, false); assert.ok(Math.abs(ana.a.eu.prog - q.prog) < 25);
  for (const o of [{ t: "volta" }, { t: "volta", r: 1, n: 1, s: NaN }, { t: "cor", c: "__proto__" }, { t: "tira" }, { t: "pronto" }, { t: "nada" }, { t: "opc", voltas: { a: 1 } }]) m.sala.texto(rui.L, o); m.ate(() => m.sala.fase === "sala", "fim"); m.anda(1000); igual(m);
});

test("uma volta só conta se o carro a tiver dado: quem fica parado na grelha e diz que acabou não acaba", () => {
  const parado = { conduz: () => B.comando(0, 0, 1) }; for (const pista of OPCOES.pista) {
    const m = mundo({ pista }), rui = m.entra("Rui", parado); m.entra("Ana", parado); m.anda(1500); m.comeca(); const { P } = m.sala.R, s = Math.ceil(P.melhor * .85) + 1; m.segundos(s); rui.diz({ t: "volta", r: 1, n: 1, s }); m.anda(500); assert.deepEqual([m.carro(rui).feitas, m.carro(rui).fim, m.sala.fase], [0, 0, "corre"], pista);
  }
  /* nem quem nunca diz por onde anda e, à hora certa, aparece de repente depois da meta: tanto faz se entretanto falou de outra coisa ou se se foi ligando outra vez */
  for (const [como, disfarca] of [["a falar", p => p.diz({ t: "nada" })], ["a ligar-se", p => { p.corta(); p.liga(); }]]) {
    const m = mundo(), rui = m.entra("Rui"); m.entra("Ana", { certo: true }); m.anda(1500); m.comeca(); rui.ve = false; const k = m.carro(rui), s = Math.ceil(m.sala.R.P.melhor * .85) + 1; while (m.sala.R.t < s) { disfarca(rui); m.anda(1000); }
    m.sala.bytes(rui.L, noticia(m, rui, Object.assign(B.novo(60, 0, 60), { voltas: 2 }))); m.anda(50); m.sala.texto(rui.L, { t: "volta", r: 1, n: 1, s: m.sala.R.t }); m.anda(500); assert.deepEqual([k.feitas, k.fim], [0, 0], como);
  }
});

test("quem não dá notícias do carro fica sem ele, por muito que fale; e quem só diz o que não pode ser recebe-o onde ele vai", () => {
  const m = mundo(), rui = m.entra("Rui"), ana = m.entra("Ana"); m.anda(1500); m.comeca(); m.segundos(20); const k = m.carro(rui), q = m.carro(ana); rui.ve = ana.ve = false; let mais = 0;
  for (let j = 0; j < 40; j++) { rui.diz({ t: "nada" }); if (!q.auto) { m.sala.bytes(ana.L, noticia(m, ana, B.novo((q.prog + 1500) % m.sala.R.P.L, 0, 60))); mais++; } m.anda(100); } assert.ok(mais > 20); assert.deepEqual([k.auto, q.auto], [true, true], "ao fim de uns segundos, conduz o computador");
  const { toma } = ana; rui.ve = ana.ve = true; m.anda(1200); assert.deepEqual([k.auto, q.auto], [false, false], "e devolve-os a quem voltar a conduzir"); assert.ok(ana.toma > toma); for (const p of [rui, ana]) assert.ok(Math.abs(p.a.eu.prog - m.carro(p).prog) < 25); m.ate(() => m.sala.fase === "sala", "fim"); m.anda(1000); igual(m);
});

test("quem recarrega a página a meio recebe logo o carro, no sítio onde ele vai", () => {
  for (const demora of [0, 20e3]) { /* 0: antes de o servidor dar pela falta */
    const m = mundo({ carros: 4, voltas: 3 }), [, ana] = cheia(m, 2, ["casa", "movel"]); m.anda(1500); m.comeca(); m.segundos(60); const k = m.carro(ana), de = k.prog; if (demora) { ana.corta(); m.anda(demora); } ana.reabre(); m.anda(1200);
    const onde = demora / 1000 + " s: "; assert.equal(ana.toma, 1, onde + "o servidor devolve-o"); assert.equal(k.auto, false, onde); assert.ok(k.prog > de && Math.abs(ana.a.eu.prog - k.prog) < 25, onde + Math.round(ana.a.eu.prog - k.prog) + " m ao lado"); assert.equal(ana.a.eu.feitas, k.feitas); m.ate(() => m.sala.fase === "sala", "fim", 500); m.anda(1000); igual(m);
  }
});

test("o que chega da corrida não mexe no circuito em que se anda a treinar", () => {
  const m = mundo({ carros: 4 }), [, ana] = cheia(m, 2, ["casa"]); m.anda(1500); m.comeca(); m.segundos(8); const ouve = ana.a.bytes; let n = 0; ana.a.bytes = b => { B.usa("linha"); ouve(b); assert.equal(B.pista().id, "linha"); n++; }; m.anda(2000); assert.ok(n > 10);
});

/* Uma notícia do carro de p, como se viesse do aparelho dele: vai em c. */
function noticia(m, p, c) { const b = new Uint8Array(2 + N.TAM); N.escreve(new DataView(b.buffer), 2, m.carro(p).n, c, m.sala.R.k, 0, N.SALTO); b[0] = N.CARRO; b[1] = m.sala.on.get(p.id).vez; return b; }

/* A época do mês (server/lib/epoca.js): a sala guarda quem acabou cada corrida até o site o escrever. Cada linha: [conta, ficou à frente das outras pessoas?]. */
const porEscrever = m => m.sala.porContar(0).map(q => [q.r, [...q.l].sort((a, b) => a[0] - b[0])]), certinho = (arte, conta) => ({ arte, conta, certo: true });
test("para a época do mês conta quem leva o carro até à meta, e ganha quem ficar à frente das outras pessoas", () => {
  /* a Ana, sem conta, é a primeira das pessoas; a Marta deixou o carro ao computador a meio; a Inês só ficou sem rede nos últimos segundos */
  let m = mundo({ carros: 8 }), ze = m.entra("Zé", certinho(.9, 702)), rui = m.entra("Rui", certinho(.84, 701)), marta = m.entra("Marta", certinho(.92, 703)), ines = m.entra("Inês", certinho(.87, 704)); m.entra("Ana", certinho(.94)); m.anda(1500); m.comeca(); m.segundos(20); marta.esconde(true);
  const { P } = m.sala.R, k = m.carro(ines); m.ate(() => k.c.voltas === 1 && P.L - k.c.dist < 300, "a meta da Inês"); ines.corta(); m.ate(() => m.sala.fase === "sala", "fim"); m.anda(1000); assert.ok(igual(m).find(q => q[0] === m.sala.cfg.gente.findIndex(g => g.n === "Marta") + m.sala.cfg.lugar - 1)[4] > 0, "o carro da Marta chegou, sem ela"); assert.deepEqual(porEscrever(m), [[1, [[701, 0], [702, 0], [704, 0]]]]);
  /* quem ganha e sai logo não perde os pontos; quem desiste não os tem */
  m = mundo(); rui = m.entra("Rui", certinho(.94, 701)); ze = m.entra("Zé", certinho(.88, 702)); marta = m.entra("Marta", certinho(.9, 703)); m.anda(1500); m.comeca(); m.segundos(20); marta.diz({ t: "sai" }); m.ate(() => m.carro(rui).fim, "a chegada do Rui"); rui.diz({ t: "sai" }); m.ate(() => m.sala.fase === "sala", "fim"); assert.deepEqual(porEscrever(m), [[1, [[701, 1], [702, 0]]]]);
  /* sozinho não conta; e, na corrida a seguir, sim */
  m = mundo({ carros: 4 }); rui = m.entra("Rui", certinho(.94, 701)); ze = m.entra("Zé", certinho(.88, 702)); m.anda(1500); m.comeca(); m.segundos(20); ze.esconde(true); m.ate(() => m.sala.fase === "sala", "fim"); m.anda(1000); assert.deepEqual([porEscrever(m), rui.sala.epoca], [[], 0]); ze.esconde(false); m.anda(500); m.corrida(); assert.deepEqual(porEscrever(m), [[2, [[701, 1], [702, 0]]]]);
  /* se o outro se for embora depois de meia volta, quem chega ao fim não fica sem os pontos; o que o computador andar por ele não conta */
  const sai = (de, ate) => { m = mundo({ voltas: 3 }); rui = m.entra("Rui", certinho(.94, 701)); ze = m.entra("Zé", certinho(.88, 702)); m.anda(1500); m.comeca(); const { L } = m.sala.R.P, k = m.carro(ze); if (de) { m.ate(() => k.prog > L * de, "a pausa do Zé"); ze.esconde(true); m.ate(() => k.prog > L * (ate - .1), "o fim da pausa"); ze.esconde(false); } m.ate(() => k.prog > L * ate, "a saída do Zé"); ze.diz({ t: "sai" }); m.ate(() => m.sala.fase === "sala", "fim", 500); return porEscrever(m); };
  assert.deepEqual(sai(0, .6), [[1, [[701, 1]]]]); assert.deepEqual(sai(0, .4), []); assert.deepEqual(sai(.1, 1.3), [], "conduziu dois décimos de volta"); assert.deepEqual(sai(.5, .8), [[1, [[701, 1]]]], "conduziu mais de meia volta, em duas vezes");
  /* e quem ainda lá anda quando a corrida acaba também correu */
  m = mundo(); rui = m.entra("Rui", certinho(.94, 701)); m.entra("Zé", { conta: 702, conduz: c => c.dist < 3000 ? B.piloto(c, .8) : B.comando(0, 0, 1) }); m.anda(1500); m.comeca(); m.ate(() => m.sala.fase === "sala", "fim"); assert.deepEqual(porEscrever(m), [[1, [[701, 1]]]]);
  /* não se ganha a dormir: com o computador ao volante quase até à meta, não conta */
  m = mundo(); rui = m.entra("Rui", certinho(.94, 701)); ze = m.entra("Zé", certinho(.88, 702)); m.anda(1500); m.comeca(); m.segundos(5); rui.esconde(true); m.ate(() => m.carro(rui).prog > m.sala.R.P.L * .9, "a última reta"); rui.esconde(false); m.ate(() => m.sala.fase === "sala", "fim"); assert.ok(JSON.parse(m.sala.d.ultima).l.every(q => q[4] > 0 && !q[5]), "acabaram os dois, ao volante"); assert.deepEqual(porEscrever(m), []);
  /* nem em pausa, que aí conduz o telemóvel; mas quem só faz uma pausa a meio não perde nada */
  const pausa = (de, ate) => { m = mundo(); for (const [nome, arte, conta] of [["Rui", .94, 701], ["Zé", .88, 702]]) m.entra(nome, { conta, conduz: c => c.dist > de && c.dist < ate ? undefined : B.piloto(c, arte) }); m.anda(1500); m.corrida(); assert.ok(JSON.parse(m.sala.d.ultima).l.every(q => q[4] > 0 && !q[5]), "acabaram os dois"); return porEscrever(m); };
  assert.deepEqual(pausa(-1e3, 1e5), []); assert.deepEqual(pausa(1000, 2000), [[1, [[701, 1], [702, 0]]]]); assert.deepEqual(pausa(3000, 1e5), [], "nem quem só conduz meia volta e deixa o resto ao telemóvel");
  /* só com gente sem conta não há nada que escrever */
  m = mundo(); m.entra("Rui", certinho(.94)); m.entra("Zé", certinho(.88)); m.anda(1500); m.corrida(); assert.deepEqual(porEscrever(m), []);
});

test("ninguém ganha pontos para a época por tirar da sala quem lhe fazia frente; quem já tinha ganho, ganhou", () => {
  /* o Rui manda na sala; o Zé anda mais do que toda a gente ou, se for o Rui a andar depressa, menos */
  const tira = (quando, { marta = false, rui = .88 } = {}) => { const m = mundo(), r = m.entra("Rui", certinho(rui, 701)), z = m.entra("Zé", certinho(rui > .9 ? .7 : .94, 702)); if (marta) m.entra("Marta", certinho(.84, 703)); m.anda(1500); m.comeca(); const { L } = m.sala.R.P; m.ate(() => quando(m.carro(z).prog / L, m.carro(r), L), "a saída do Zé"); r.diz({ t: "tira", id: z.id }); m.ate(() => m.sala.fase === "sala", "fim"); assert.equal(z.fechou, 4003); return porEscrever(m); };
  assert.deepEqual(tira(p => p > .6), [[1, [[701, 0]]]], "acabou, mas não ganhou a ninguém"); assert.deepEqual(tira(p => p > .6, { marta: true }), [[1, [[701, 0], [703, 0]]]], "nem fica à frente dos outros por isso");
  assert.deepEqual(tira((p, r) => r.fim, { rui: .94 }), [[1, [[701, 1]]]], "já tinha passado a meta"); assert.equal(tira(p => p > .4, { marta: true })[0][1].filter(q => q[1]).length, 1, "quem é tirado antes de correr meia volta não faz falta a quem ganha");
  assert.deepEqual(tira((p, r, L) => 1 - p < 200 / L), [[1, [[701, 0], [702, 1]]]], "e quem é tirado em cima da meta ganha na mesma");
});

test("o resultado espera na sala até estar escrito na época, mesmo que ela adormeça, e os telemóveis só sabem que falta escrevê-lo", () => {
  const m = mundo(), rui = m.entra("Rui", certinho(.94, 70123)), ze = m.entra("Zé", certinho(.88, 70456)), ouviu = []; for (const p of [rui, ze]) { const { L } = p, { envia } = L; L.envia = d => { ouviu.push(typeof d === "string" ? d : d instanceof Uint8Array ? "" : JSON.stringify(d)); envia(d); }; } m.anda(1500); m.corrida(); const fim = m.t;
  const [q] = m.sala.porContar(0); assert.ok(q.em <= fim && q.em > fim - 5000, "a hora é a do fim da corrida"); assert.deepEqual([rui.sala.epoca, ze.sala.epoca], [1, 1]); assert.ok(ouviu.length > 20 && !ouviu.some(d => /70123|70456/.test(d)), "as contas não saem do servidor"); m.adormece(); assert.equal(m.sala.porContar(0).length, 1);
  m.corrida(); assert.deepEqual(m.sala.porContar(0).map(q => q.r), [1, 2]); assert.deepEqual(m.sala.porContar(1).map(q => q.r), [2], "o que já está escrito esquece-se"); assert.equal(m.sala.porContar(2).length, 0); m.anda(300); assert.deepEqual([rui.sala.epoca, ze.sala.epoca, JSON.parse(m.disco.d).epoca], [0, 0, []]);
  /* se nunca ninguém vier escrever, a lista não cresce sem fim */
  for (let j = 0; j < 40; j++) m.sala.d.epoca.push({ r: 3 + j, em: m.t, l: [[1, 1]] }); m.sala.d.r = 50; m.corrida(); const l = m.sala.porContar(0); assert.ok(l.length <= 20 && l[l.length - 1].r === 51, "ficam as últimas: " + l.length);
});

/* As contas da corrida têm de ser as mesmas em todos os aparelhos. Quem tem uma versão antiga da app não pode correr com quem tem a nova: a sala recusa-a (código 4006) e a app pede para ser atualizada. Um circuito novo também conta, porque a app antiga não o tem. */
test("se as contas da corrida ou o que vai pela rede mudarem, a VERSAO de js/logic/rede.js tem de subir", () => {
  const h = createHash("sha256"); for (const pista of OPCOES.pista) for (const nivel of ["facil", "extremo"]) {
    const cfg = { pista, nivel, voltas: 1, semente: 4321, lugar: 3, rivais: ["maximo", "luis", "oscar", "valter"], gente: [{ id: 1, n: "Rui", c: "casa" }, { id: 2, n: "Ana", c: "jorge" }] }, R = Sala.monta(cfg), V = Sala.monta(cfg), b = new DataView(new ArrayBuffer(N.TAM)), ana = R.gente[1], vista = V.gente[1], s = N.sombra(ana.n); vista.longe = N.longe(vista, true); /* V: a mesma corrida noutro aparelho, que da Ana só sabe o que ela manda */
    for (let k = 1; k <= 3000; k++) {
      C.passo(R, null); if (s.passo(R, ana, ana.cod, N.acompanhado(R, ana), ana.salto)) { const m = s.bytes.buffer.slice(0); h.update(new Uint8Array(m)); vista.longe.chega(N.le(new DataView(m), 0, V.k)); } C.passo(V, null);
      if (k % 30 === 0) for (const q of [...R.carros, vista]) { N.escreve(b, 0, q.n, q.c, R.k, q.cod || 0, 0); h.update(new Uint8Array(b.buffer)); h.update(new Uint8Array(Float64Array.of(q.c.x, q.c.z, q.c.h, q.prog).buffer)); }
    }
    assert.ok(Math.hypot(vista.c.x - ana.c.x, vista.c.z - ana.c.z) < 3, "a Ana vê-se onde vai");
    /* e as mensagens: de que é feita cada uma */
    for (const u of [N.doCarro(3, b), N.deCarros(R.k + 7e4, [b, b]), N.toma(R.k + 7e4, 3, b), N.pergunta(12.5), N.resposta(12.5, 1e6)]) h.update(new Uint8Array(u)); h.update(Sala.prototype.tabela.call({ R, cfg: { r: 1 } }));
  }
  assert.equal(h.digest("hex").slice(0, 16), { 1: "8d32ca25a843e618" }[N.VERSAO], "As contas mudaram: sobe a VERSAO em js/logic/rede.js e escreve aqui a impressão digital nova, com esse número.");
});
