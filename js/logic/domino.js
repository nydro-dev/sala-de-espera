/* Sala de Espera — Dominó sem ecrã: pedras, regras, contas e quem joga pelo computador.
   A quatro, a pares: sete pedras a cada um e nenhuma de fora. A dois: sete a cada um, e as outras fazem o monte.
   Lugares como em js/logic/sueca.js: a vez passa para a direita, e 0 e 2 são parceiros.
   Pedra: os dois números, o menor primeiro ("36"). Jogada: a pedra e a ponta onde entra ("36E" à esquerda, "36D" à
   direita), "+" para tirar uma do monte ou "-" para passar. O estado é só dados simples, para se poder guardar a meio. */
(function (G) {
  "use strict";
  const L = G.SalaLogica, { baralha, tira } = L.sueca, ATE = 100;
  const pedras = () => { const l = []; for (let a = 0; a < 7; a++) for (let b = a; b < 7; b++) l.push("" + a + b); return l; };
  const pts = p => +p[0] + +p[1] || 0, soma = l => l.reduce((s, p) => s + pts(p), 0), dupla = p => p[0] === p[1], equipa = p => p % 2;
  /* A primeira mão é de quem tiver o duplo mais alto (a quatro, sempre o duplo seis), e tem de sair com ele.
     Nas seguintes sai quem ganhou a anterior ("sai"), com a pedra que quiser. */
  function dar(sai, r, n) {
    n = n || 4; const b = baralha(pedras(), r || Math.random), maos = [...Array(n)].map((_, i) => b.slice(i * 7, i * 7 + 7)), monte = b.slice(n * 7); let saida = "";
    if (!(sai >= 0)) { const t = maos.flat(), d = t.filter(dupla); saida = (d.length ? d : t).reduce((x, p) => pts(p) > pts(x) || pts(p) === pts(x) && p > x ? p : x); sai = maos.findIndex(m => m.includes(saida)); }
    return { maos, monte, linha: [], meio: 0, saida, quemDa: sai, abre: sai, saidas: [], falta: maos.map(() => ""), pontos: [0, 0], vazas: [0, 0], fim: null };
  }
  const vez = j => j.abre, acabou = j => !!j.fim;
  const pontas = j => j.linha.length ? [j.linha[0][0], j.linha[j.linha.length - 1][1]] : null;
  const jogaveis = (mao, e, d) => mao.flatMap(p => [...(p.includes(e) ? [p + "E"] : []), ...(p.includes(d) ? [p + "D"] : [])]);
  /* Tudo o que quem tem a vez pode fazer. Só se passa (ou se vai ao monte) sem nenhuma pedra que sirva. */
  function jogadas(j) {
    if (j.fim) return []; const mao = j.maos[j.abre], e = pontas(j);
    if (!e) return j.saida ? [j.saida + "D"] : mao.map(p => p + "D");
    const l = jogaveis(mao, e[0], e[1]); return l.length ? l : [j.monte.length ? "+" : "-"];
  }
  /* A jogada que não tem escolha: ir ao monte ou passar. */
  const forcada = j => { const l = jogadas(j); return l.length === 1 && l[0].length === 1 ? l[0] : ""; };
  /* Está fechado quando as sete pedras de cada número das pontas já saíram: nem quem passa nem o monte o abrem. */
  function fechado(j) { const [e, d] = pontas(j), saiu = x => j.linha.filter(p => p.includes(x)).length === 7; return saiu(e) && (e === d || saiu(d)); }
  /* Aplica a jogada de quem tem a vez. Devolve { tiradas } quando se foi ao monte e { fim } quando a mão acabou. */
  function joga(j, c) {
    const p = j.abre, n = j.maos.length, e = pontas(j); j.saidas.push(c);
    if (c === "+") { const x = j.monte.shift(); j.maos[p].push(x); j.falta[p] = e[0] + e[1]; return { tiradas: [{ q: p, c: x }] }; }
    if (c === "-") { for (const x of e) if (!j.falta[p].includes(x)) j.falta[p] += x; j.abre = (p + 1) % n; return null; }
    const x = c.slice(0, 2), esq = c[2] === "E"; tira(j.maos[p], x); j.saida = "";
    if (!e) j.linha.push(x); else if (esq) { j.linha.unshift(x[1] === e[0] ? x : x[1] + x[0]); j.meio++; } else j.linha.push(x[0] === e[1] ? x : x[1] + x[0]);
    j.abre = (p + 1) % n; const bateu = !j.maos[p].length; if (!bateu && !fechado(j)) return null;
    /* Contas: ganha quem bateu; fechado, quem tiver menos pintas (a quatro, as do par juntas). Marca as do adversário. */
    const somas = j.maos.map(soma), lado = [0, 0]; somas.forEach((s, q) => { lado[equipa(q)] += s; });
    const g = bateu ? equipa(p) : lado[0] === lado[1] ? -1 : lado[0] < lado[1] ? 0 : 1; if (g >= 0) { j.pontos[g] = lado[1 - g]; j.vazas[g] = 1; }
    /* Sai a seguir quem bateu; fechado, o do par vencedor com menos pintas; empatado, o mesmo de antes. */
    let sai = bateu ? p : j.quemDa; if (!bateu && g >= 0) sai = somas.map((s, q) => q).filter(q => equipa(q) === g).reduce((a, q) => somas[q] < somas[a] ? q : a);
    j.fim = { bateu, quem: p, ganha: g, somas, sai }; return { fim: j.fim };
  }
  const seguinte = j => j.fim ? j.fim.sai : j.quemDa, valor = pontos => pontos;

  /* ---------- Os outros jogadores ---------- */
  /* Jogada rápida e sensata, para as simulações: livra-se das duplas e das pesadas, deixa pontas de que tem mais
     pedras e que os adversários já mostraram não ter. */
  function simples(j, r) {
    const l = jogadas(j); if (l.length === 1) return l[0];
    const p = j.abre, mao = j.maos[p], e = pontas(j), n = j.maos.length, seg = j.falta[(p + 1) % n]; let m = l[0], melhor = -1e9;
    for (const c of l) {
      const x = c.slice(0, 2), a = c[2] === "E", nova = !e ? x[1] : a ? x[1] === e[0] ? x[0] : x[1] : x[0] === e[1] ? x[1] : x[0], outra = !e ? x[0] : a ? e[1] : e[0];
      let v = pts(x) * .5 + (x[0] === x[1] ? 4 : 0) + r() * 2.5; for (const y of mao) if (y !== x) { if (y.includes(nova)) v += 1.6; if (y.includes(outra)) v += .8; }
      if (seg.includes(nova)) v += 2.5; if (seg.includes(outra)) v += 1.5; if (v > melhor) { melhor = v; m = c; }
    }
    return m;
  }
  /* Uma distribuição possível das pedras por ver. Só usa o que o jogador sabe: a sua mão, a mesa, quantas tem cada um
     e os números que alguém mostrou não ter quando passou ou foi ao monte. */
  function imagina(j, p, r) {
    const n = j.maos.length, sei = new Set([...j.maos[p], ...j.linha.map(x => x[0] <= x[1] ? x : x[1] + x[0])]), fora = pedras().filter(x => !sei.has(x)), outros = [...Array(n).keys()].filter(q => q !== p);
    const serve = (q, x) => !j.falta[q].includes(x[0]) && !j.falta[q].includes(x[1]), cabe = x => outros.filter(q => serve(q, x)).length;
    for (let k = 0; ; k++) {
      const m = j.maos.map((l, q) => q === p ? l.slice() : []), monte = []; let livre = j.monte.length, ok = true;
      for (const x of baralha(fora.slice(), r).sort((a, b) => cabe(a) - cabe(b))) {
        const s = outros.filter(q => m[q].length < j.maos[q].length && (k > 20 || serve(q, x))); let t = livre; for (const q of s) t += j.maos[q].length - m[q].length;
        if (!t) { ok = false; break; }
        let y = r() * t, q = -1; for (const z of s) { y -= j.maos[z].length - m[z].length; if (y < 0) { q = z; break; } }
        if (q < 0 && livre) { monte.push(x); livre--; } else m[q < 0 ? s[s.length - 1] : q].push(x);
      }
      if (ok) return { maos: m, monte: baralha(monte, r) };
    }
  }
  /* Experimenta cada jogada em muitas distribuições possíveis e escolhe a que, em média, rende mais. */
  function pensa(j, vezes, rnd) {
    const r = rnd || Math.random, p = j.abre, e = pontas(j); let l = jogadas(j); if (e && e[0] === e[1]) l = l.filter(c => c[2] !== "E"); if (l.length === 1) return l[0];
    const total = l.map(() => 0), eu = equipa(p);
    for (let k = 0; k < (vezes || 110); k++) {
      const m = imagina(j, p, r);
      l.forEach((c, i) => {
        const s = { maos: m.maos.map(x => x.slice()), monte: m.monte.slice(), linha: j.linha.slice(), meio: 0, saida: j.saida, quemDa: j.quemDa, abre: p, saidas: [], falta: j.falta.slice(), pontos: [0, 0], vazas: [0, 0], fim: null };
        joga(s, c); while (!s.fim) joga(s, simples(s, r));
        const g = s.fim.ganha; if (g >= 0) total[i] += (g === eu ? 1 : -1) * (s.pontos[g] + 12);
      });
    }
    return l[total.indexOf(Math.max(...total))];
  }
  /* Um estado guardado só serve se as 28 pedras lá estiverem, uma vez cada, e a linha bater certo. */
  function valida(j) {
    if (!j || !Array.isArray(j.maos) || ![2, 4].includes(j.maos.length) || !j.maos.every(Array.isArray) || ![j.monte, j.linha, j.saidas, j.falta, j.pontos].every(Array.isArray) || !(j.abre >= 0 && j.abre < j.maos.length)) return false;
    const t = [...j.maos.flat(), ...j.monte, ...j.linha]; if (t.length !== 28 || !t.every(x => /^[0-6]{2}$/.test(x))) return false;
    return new Set(t.map(x => x[0] <= x[1] ? x : x[1] + x[0])).size === 28 && j.linha.every((x, i) => !i || j.linha[i - 1][1] === x[0]) && j.meio >= 0 && (!j.linha.length || j.meio < j.linha.length);
  }
  L.domino = { ATE, pedras, pts, soma, dupla, equipa, dar, vez, acabou, pontas, jogadas, forcada, joga, seguinte, valor, simples, imagina, pensa, valida };
})(typeof globalThis !== "undefined" ? globalThis : self);
