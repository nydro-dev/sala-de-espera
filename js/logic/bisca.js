/* Sala de Espera — Bisca sem ecrã (a "bisca de três"): regras, contas e quem joga pelo computador.
   Dois jogadores, ou quatro a pares. Três cartas na mão; a carta do trunfo fica à vista, por baixo do monte. Não é
   obrigatório assistir. Depois de cada vaza todos tiram uma carta, a começar por quem a levou; a do trunfo é a última.
   Mesmas cartas, lugares e formato de estado de js/logic/sueca.js, mais o monte. */
(function (G) {
  "use strict";
  const L = G.SalaLogica, { baralho, baralha, pts, forca, equipa, soma, ganha, tira } = L.sueca, NA_MAO = 3;
  function dar(quemDa, r, n) {
    n = n || 2; const b = baralha(baralho(), r || Math.random), maos = [...Array(n)].map(() => []);
    for (let i = 0; i < n * NA_MAO; i++) maos[(quemDa + 1 + (i / NA_MAO | 0)) % n].push(b[i]);
    const carta = b[n * NA_MAO], monte = b.slice(n * NA_MAO + 1); monte.push(carta);
    return { maos, monte, carta, trunfo: carta[0], quemDa, vaza: [], abre: (quemDa + 1) % n, pontos: [0, 0], vazas: [0, 0], saidas: [], falta: maos.map(() => "") };
  }
  const vez = j => (j.abre + j.vaza.length) % j.maos.length;
  const legais = mao => mao.slice();
  /* Joga a carta de quem tem a vez. Ao fechar a vaza devolve quem a levou, os pontos e as cartas tiradas do monte. */
  function joga(j, c) {
    const n = j.maos.length; tira(j.maos[vez(j)], c); j.vaza.push(c); j.saidas.push(c);
    if (j.vaza.length < n) return null;
    const quem = (j.abre + ganha(j.vaza, j.trunfo)) % n, pontos = soma(j.vaza), tiradas = [];
    j.pontos[equipa(quem)] += pontos; j.vazas[equipa(quem)]++; j.abre = quem; j.vaza = [];
    for (let k = 0; k < n && j.monte.length; k++) { const q = (quem + k) % n, x = j.monte.shift(); j.maos[q].push(x); tiradas.push({ q, c: x }); }
    return { quem, pontos, tiradas };
  }
  /* Como na Sueca: mais de 60, um jogo; mais de 90, dois; as vazas todas, quatro. */
  const valor = (pontos, vazas, n) => vazas === 40 / (n || 2) ? 4 : pontos > 90 ? 2 : pontos > 60 ? 1 : 0;

  /* Jogada rápida e sensata, para as simulações. */
  function simples(j, r) {
    const p = vez(j), l = j.maos[p], tr = j.trunfo; if (l.length === 1) return l[0];
    const custo = c => pts(c) * 10 + forca(c) + (c[0] === tr ? 38 : 0), barata = a => a.reduce((x, c) => custo(c) < custo(x) ? c : x), gorda = a => a.reduce((x, c) => pts(c) > pts(x) ? c : x);
    if (!j.vaza.length) return barata(l);
    const m = ganha(j.vaza, tr), nosso = equipa((j.abre + m) % j.maos.length) === equipa(p), ultimo = j.vaza.length === j.maos.length - 1, mesa = soma(j.vaza);
    if (nosso) { const s = l.filter(c => c[0] !== tr); return s.length && (ultimo || j.vaza[m][0] === tr && r() < .7) ? gorda(s) : barata(l); }
    const faz = l.filter(c => ganha([...j.vaza, c], tr) === j.vaza.length), limpas = faz.filter(c => c[0] !== tr);
    if (limpas.length && (ultimo || mesa > 0)) return gorda(limpas);
    if (faz.length && (mesa >= 10 || mesa >= 4 && pts(barata(faz)) < 10 || !j.monte.length && mesa > 0)) return barata(faz);
    return barata(l);
  }
  /* Uma distribuição possível das cartas por ver. Só usa o que o jogador sabe: a sua mão, o que saiu e a carta do
     trunfo, que está à vista no monte ou na mão de quem se viu tirá-la. */
  function imagina(j, p, r) {
    const minha = j.maos[p], vistas = new Set([...minha, ...j.saidas, j.carta]), fora = baralha(baralho().filter(c => !vistas.has(c)), r), saiu = j.saidas.includes(j.carta);
    const maos = j.maos.map((m, q) => q === p ? m.slice() : !saiu && m.includes(j.carta) ? [j.carta] : []);
    j.maos.forEach((m, q) => { while (maos[q].length < m.length) maos[q].push(fora.pop()); });
    if (j.monte.length) fora.push(j.carta);
    return { maos, monte: fora };
  }
  function pensa(j, vezes, rnd) {
    const r = rnd || Math.random, p = vez(j), l = j.maos[p]; if (l.length === 1) return l[0];
    const total = l.map(() => 0);
    for (let k = 0; k < (vezes || 120); k++) {
      const m = imagina(j, p, r);
      l.forEach((c, i) => {
        const s = { maos: m.maos.map(x => x.slice()), monte: m.monte.slice(), trunfo: j.trunfo, vaza: j.vaza.slice(), abre: j.abre, pontos: j.pontos.slice(), vazas: [0, 0], saidas: [] };
        joga(s, c); while (s.maos.some(x => x.length)) joga(s, simples(s, r));
        const x = s.pontos[equipa(p)]; total[i] += x + (x > 60 ? 25 : 0) - (c[0] === j.trunfo ? 1 : 0);
      });
    }
    return l[total.indexOf(Math.max(...total))];
  }
  function valida(j) {
    if (!j || !Array.isArray(j.maos) || ![2, 4].includes(j.maos.length) || !Array.isArray(j.monte) || !Array.isArray(j.saidas) || !Array.isArray(j.vaza)) return false;
    const todas = [...j.maos.flat(), ...j.monte, ...j.saidas], t = new Set(todas);
    return todas.length === 40 && t.size === 40 && baralho().every(c => t.has(c)) && j.trunfo === j.carta[0] && j.pontos[0] + j.pontos[1] + soma(j.vaza) === soma(j.saidas);
  }
  L.bisca = { NA_MAO, baralho, pts, forca, equipa, ganha, soma, dar, vez, legais, joga, valor, simples, pensa, valida };
})(typeof globalThis !== "undefined" ? globalThis : self);
