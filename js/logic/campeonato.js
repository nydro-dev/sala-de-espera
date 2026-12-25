/* Sala de Espera — Bólide, o campeonato contra o computador: que corridas são, de onde parte cada um, os pontos, a classificação e o que falta para o título.
   De um campeonato guarda-se só { nivel, voltas, r }: r tem uma linha por corrida, com a ordem de chegada, um algarismo por carro. O 0 é quem joga; de 1 a 9 são os
   adversários, pela ordem de RIVAIS (js/logic/corrida.js), que por isso não pode mudar. A classificação e tudo o resto faz-se de novo a partir daí. */
(function (raiz) {
  "use strict";
  const LG = raiz.SalaLogica, { NIVEIS, RIVAIS } = LG.corrida;
  /* Seis corridas, três em cada circuito, à vez, e cada uma à sua hora do dia. */
  const ETAPAS = [["barlavento", "dia"], ["linha", "dia"], ["barlavento", "fim"], ["linha", "fim"], ["barlavento", "dia"], ["linha", "fim"]].map(([pista, luz]) => ({ pista, luz }));
  const QUEM = ["eu"].concat(RIVAIS.map(q => q.id)), N = QUEM.length, PONTOS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], MEIO = N / 2; /* os mesmos pontos das corridas com amigos (corridas/sala.js) */

  /* O que está guardado pode vir de uma importação: ou faz sentido todo, ou não há campeonato. */
  const deuCerto = s => typeof s === "string" && s.length === N && [...s].sort().join("") === "0123456789";
  const le = x => x && typeof x === "object" && NIVEIS.some(n => n.id === x.nivel) && Number.isInteger(x.voltas) && x.voltas >= 1 && x.voltas <= 10 && Array.isArray(x.r) && x.r.length > 0 && x.r.length <= ETAPAS.length && x.r.every(deuCerto) ? { nivel: x.nivel, voltas: x.voltas, r: x.r.slice() } : null;
  const escreve = ids => ids.map(id => QUEM.indexOf(id)).join(""), ordem = s => [...s].map(q => QUEM[+q]);
  /* Na primeira corrida parte-se a meio; nas outras, quem ficou atrás parte à frente, como com os amigos. */
  const partida = r => r.length ? { grelha: ordem(r[r.length - 1]).reverse() } : { lugar: MEIO };

  /* A classificação depois das corridas r: [{ id, p: pontos, l: o lugar em cada corrida, pos }]. Com os mesmos pontos, fica à frente quem ganhou mais corridas; depois,
     quem fez mais segundos lugares, e assim por diante; se nem isso chegar, quem ficou melhor na última. */
  const vezes = (l, n) => { let k = 0; for (const q of l) if (q === n) k++; return k; };
  function antes(a, b) { if (a.p !== b.p) return b.p - a.p; for (let n = 1; n <= N; n++) { const d = vezes(b.l, n) - vezes(a.l, n); if (d) return d; } return a.l[a.l.length - 1] - b.l[b.l.length - 1] || 0; }
  function tabela(r) {
    const o = r.map(ordem), t = QUEM.map(id => { const l = o.map(q => q.indexOf(id) + 1); return { id, l, p: l.reduce((s, n) => s + PONTOS[n - 1], 0) }; }).sort(antes);
    t.forEach((q, j) => { q.pos = j + 1; }); return t;
  }

  /* O que falta para o título, por contas certas e não por palpites.
     dono: quem já o tem, aconteça o que acontecer. E, quando só falta uma corrida: basta: o pior lugar que lá chega a quem joga para o ganhar (0 se nem ganhar chega);
     trava: se nem ganhar chega, os que têm de ficar para trás, e o melhor lugar que cada um pode fazer; melhor: o melhor lugar a que ainda se pode acabar o campeonato. */
  function falta(r) {
    const t = tabela(r), eu = t.find(q => q.id === "eu"), outros = t.filter(q => q !== eu), resto = ETAPAS.length - r.length, mais = (q, n, k) => ({ l: q.l.concat(Array(k).fill(n)), p: q.p + PONTOS[n - 1] * k });
    const f = { dono: t.every(q => q === t[0] || antes(mais(t[0], N, resto), mais(q, 1, resto)) < 0) ? t[0].id : "", basta: 0, trava: [], melhor: 1 }; if (resto !== 1) return f;
    for (let p = N; p && !f.basta; p--) if (outros.every(q => antes(mais(eu, p, 1), mais(q, p === 1 ? 2 : 1, 1)) < 0)) f.basta = p;
    /* se ganhar: até onde pode ir cada um dos outros sem lhe ficar à frente (11: nem em último) */
    const ate = q => { let n = 2; while (n <= N && antes(mais(eu, 1, 1), mais(q, n, 1)) > 0) n++; return n; }; f.trava = outros.map(q => ({ id: q.id, pos: ate(q) })).filter(q => q.pos > 2);
    /* os lugares que sobram repartem-se da melhor maneira: a cada um, por ordem, o de quem menos precisa que ele fique para trás */
    const l = outros.map(ate).sort((a, b) => a - b); let atras = 0; for (let n = 2; n <= N; n++) if (n >= l[atras]) atras++; f.melhor = N - atras; return f;
  }

  LG.campeonato = { ETAPAS, PONTOS, QUEM, le, escreve, ordem, partida, tabela, falta };
  if (typeof module !== "undefined" && module.exports) module.exports = LG.campeonato;
})(typeof globalThis !== "undefined" ? globalThis : this);
