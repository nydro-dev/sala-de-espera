/* Sala de Espera — fantasmas dos duelos, sem ecrã: a forma do registo de um jogo e como se volta a ler.
   Corre no browser (js/fantasma.js, js/games/cobra.js) e no servidor (server/lib/amigos.js), que recusa o resto.
   Há três formas, em texto, as duas primeiras com os números em base 36:
     "1:" e pontos "segundos desde o anterior . valor ;" (Sudoku, Minas, Solitário, Dobra e Palavras);
     "2:" e troços "direção (U, D, L, R) casas", com "+" se no fim entrou um passageiro e "*" se foi o fadista (Elétrico);
     no Rali, os comandos da passagem, dois caracteres por passo (js/logic/rali.js): quem os lê repete-a;
     na Onda gigante também, com um carácter por passo (js/logic/onda.js).
   Um registo vem de outro aparelho: nada aqui pode falhar, nem demorar, com um registo estragado. */
(function (G) {
  "use strict";
  const L = G.SalaLogica;
  const MAX = 8000, MAX_RALI = 36000, PONTOS = 600, PASSOS = 60000;
  const F1 = /^1:(?:[0-9a-z]{1,4}\.[0-9a-z]{1,5};)+$/, F2 = /^2:(?:[UDLR][0-9a-z]{1,3}[+*]?)+$/, F3 = /^(?:[\w-]{2})+$/, F4 = /^[\w-]+$/;
  const DIR = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };

  /* O registo serve para este jogo? */
  const valido = (jogo, t) => typeof t === "string" && t.length <= (jogo === "rali" ? MAX_RALI : MAX) && (jogo === "rali" ? F3 : jogo === "onda" ? F4 : jogo === "cobra" ? F2 : F1).test(t);

  /* Pontos [segundo, valor], por ordem -> texto. Com demasiados pontos, tira um em cada dois (o último fica sempre). */
  function escreve(p) {
    while (p.length > PONTOS) p = p.filter((x, i) => i % 2 || i === p.length - 1);
    let a = 0, s = "1:"; for (const [t, v] of p) { s += (t - a).toString(36) + "." + v.toString(36) + ";"; a = t; }
    return s;
  }
  function le(t) {
    let a = 0; return t.slice(2).split(";").filter(Boolean).map(x => { const [d, v] = x.split("."); a += parseInt(d, 36); return [a, parseInt(v, 36)]; });
  }
  /* O valor que o outro tinha a este segundo. */
  function valorEm(p, t) { let v = 0; for (const x of p) { if (x[0] > t) break; v = x[1]; } return v; }

  /* O elétrico do outro, casa a casa: anda com o tempo de jogo de quem está a jogar.
     o: { n (casas de lado), corpo, mult, ritmo(passageiros) em ms }. As contas são as de step() em js/games/cobra.js. */
  function eletrico(t, o) {
    const dir = [], come = [], m = o.n;
    for (const [, d, n, c] of t.slice(2).matchAll(/([UDLR])([0-9a-z]+)([+*]?)/g)) {
      const k = Math.min(parseInt(n, 36), PASSOS - dir.length);
      for (let i = 0; i < k; i++) { dir.push(d); come.push(i === k - 1 ? c : ""); }
    }
    const e = { corpo: o.corpo.map(p => p.slice()), antes: null, pontos: 0, passageiros: 0, cresce: 0, k: 0, falta: 0, fim: !dir.length };
    function passo() {
      const d = DIR[dir[e.k]], h = e.corpo[0], c = come[e.k]; e.k++;
      e.corpo.unshift([(h[0] + d[0] + m) % m, (h[1] + d[1] + m) % m]);
      if (c === "+") { e.pontos += 10 * o.mult; e.passageiros++; e.cresce++; } else if (c) { e.pontos += 50 * o.mult; e.cresce += 2; }
      if (e.cresce) { e.cresce--; e.antes = null; } else e.antes = e.corpo.pop();
      if (e.k >= dir.length) e.fim = true;
    }
    e.falta = o.ritmo(0); /* parte logo, como o de quem joga */
    e.anda = ms => { e.falta += ms; for (let r; !e.fim && e.falta >= (r = o.ritmo(e.passageiros));) { e.falta -= r; passo(); } };
    /* Que parte do caminho para a casa da frente já fez. */
    e.parte = () => Math.min(1, e.falta / o.ritmo(e.passageiros));
    return e;
  }

  L.fantasma = { valido, escreve, le, valorEm, eletrico };
})(typeof globalThis !== "undefined" ? globalThis : self);
