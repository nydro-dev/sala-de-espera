/* Sala de Espera — Bólide, o campeonato contra o computador: que corridas são, de onde parte cada um, os pontos, a classificação e o que falta para o título.
   De um campeonato guarda-se só { nivel, voltas, r }: r tem uma linha por corrida, com a ordem de chegada, um algarismo por carro. O 0 é quem joga; de 1 a 9 são os
   adversários, pela ordem de RIVAIS (js/logic/corrida.js), que por isso não pode mudar. A classificação e tudo o resto faz-se de novo a partir daí. */
(function (raiz) {
  "use strict";
  const LG = raiz.SalaLogica, { NIVEIS, RIVAIS } = LG.corrida;
  /* Seis corridas, duas em cada circuito: a primeira volta aos três é de dia, a segunda ao fim da tarde. */
  const ETAPAS = [["barlavento", "dia"], ["linha", "dia"], ["planalto", "dia"], ["barlavento", "fim"], ["linha", "fim"], ["planalto", "fim"]].map(([pista, luz]) => ({ pista, luz })), FIM = ETAPAS.length;
  const QUEM = ["eu"].concat(RIVAIS.map(q => q.id)), N = QUEM.length, PONTOS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]; /* os mesmos pontos das corridas com amigos (corridas/sala.js) */
  const MEIO = 5, TROCAM = 6;

  /* O que está guardado pode vir de uma importação: ou faz sentido todo, ou não há campeonato. */
  const inteira = s => typeof s === "string" && s.length === N && [...s].sort().join("") === "0123456789";
  const le = x => x && typeof x === "object" && NIVEIS.some(n => n.id === x.nivel) && Number.isInteger(x.voltas) && x.voltas >= 1 && x.voltas <= 10 && Array.isArray(x.r) && x.r.length > 0 && x.r.length <= FIM && x.r.every(inteira) ? { nivel: x.nivel, voltas: x.voltas, r: x.r.slice() } : null;
  const escreve = ids => ids.map(id => QUEM.indexOf(id)).join(""), ordem = s => [...s].map(q => QUEM[+q]);

  /* De onde se parte: na primeira corrida, a meio; nas outras, os seis primeiros da anterior partem pela ordem contrária e os últimos ficam onde estavam. Quem ganha tem sempre de
     passar cinco carros para voltar a ganhar. Se se virasse a grelha toda, a mesma pessoa ora ganhava ora ficava em último; se não se virasse nada, ganhava sempre a mesma. */
  function partida(r) { if (!r.length) return { lugar: MEIO }; const o = ordem(r[r.length - 1]); return { grelha: o.slice(0, TROCAM).reverse().concat(o.slice(TROCAM)) }; }
  const lugar = r => r.length ? partida(r).grelha.indexOf("eu") + 1 : MEIO;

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
    const t = tabela(r), eu = t.find(q => q.id === "eu"), outros = t.filter(q => q !== eu), resto = FIM - r.length, mais = (q, n, k) => ({ l: q.l.concat(Array(k).fill(n)), p: q.p + PONTOS[n - 1] * k });
    const f = { dono: t.every(q => q === t[0] || antes(mais(t[0], N, resto), mais(q, 1, resto)) < 0) ? t[0].id : "", basta: 0, trava: [], melhor: 1 }; if (resto !== 1) return f;
    for (let p = N; p && !f.basta; p--) if (outros.every(q => antes(mais(eu, p, 1), mais(q, p === 1 ? 2 : 1, 1)) < 0)) f.basta = p;
    /* ate: ganhando quem joga, o melhor lugar que cada um dos outros pode fazer sem lhe ficar à frente (11: nem em último) */
    const ate = q => { let n = 2; while (n <= N && antes(mais(eu, 1, 1), mais(q, n, 1)) > 0) n++; return n; }; f.trava = outros.map(q => ({ id: q.id, pos: ate(q) })).filter(q => q.pos > 2);
    /* os lugares são um para cada um: dão-se do 2.º para baixo, e a cada um fica o adversário menos exigente a que ele já serve. Quem sobra fica mesmo à frente. */
    const l = outros.map(ate).sort((a, b) => a - b); let atras = 0; for (let n = 2; n <= N; n++) if (n >= l[atras]) atras++; f.melhor = N - atras; return f;
  }

  /* ---------- O mesmo, por palavras ----------
     De quem joga não se sabe se é campeão ou campeã: por isso o título é que é de quem joga. */
  const ord = n => n + ".º", conta = n => n === 1 ? "1 ponto" : n + " pontos", NUMEROS = ["", "uma", "duas", "três", "quatro", "cinco"], rol = l => l.length > 1 ? l.slice(0, -1).join(", ") + " e " + l[l.length - 1] : l[0];
  const nome = id => { const q = RIVAIS.find(x => x.id === id); return /^d[ao] /.test(q.curto) ? q.nome : q.curto; };
  /* A situação, no painel do campeonato: é a primeira coisa que se quer saber. */
  function situacao(r) {
    const t = tabela(r), eu = t.find(q => q.id === "eu"), f = falta(r), resto = FIM - r.length, ainda = f.melhor < eu.pos ? "ainda podes acabar em " + ord(f.melhor) : "podes segurar o " + ord(eu.pos) + " lugar";
    if (f.dono === "eu") return "O título já é teu, e ainda " + (resto === 1 ? "falta uma corrida." : "faltam " + NUMEROS[resto] + " corridas.");
    if (f.dono) return "O título já é do " + nome(f.dono) + (resto === 1 ? ", mas " + ainda + "." : ".");
    if (resto === 1) return f.basta > 1 ? "O título é teu se acabares a última em " + ord(f.basta) + " ou melhor." : f.basta ? "Se ganhares a última corrida, o título é teu." : f.melhor > 1 ? "O título já não dá, mas " + ainda + "."
      : f.trava.length === 1 ? "Para o título, ganha a última e espera que o " + nome(f.trava[0].id) + " não passe do " + ord(f.trava[0].pos) + "." : "Para o título, ganha a última e espera que corra mal " + rol(f.trava.map(q => "ao " + nome(q.id))) + ".";
    if (eu.pos === 1) { const d = eu.p - t[1].p, n = nome(t[1].id); return "Vais à frente, " + (d ? "com " + conta(d) + " de avanço sobre o " + n : "com os mesmos pontos do " + n) + "."; }
    const d = t[0].p - eu.p, n = nome(t[0].id); return "Vais em " + ord(eu.pos) + ", " + (d ? "a " + conta(d) + " do " + n : "com os mesmos pontos do " + n) + ".";
  }
  /* O que se lembra na grelha, por baixo do lugar de onde se parte; na primeira corrida, nada. */
  function naGrelha(r) {
    if (!r.length) return ""; if (r.length < FIM - 1) return "Corrida " + (r.length + 1) + " de " + FIM; const f = falta(r);
    return f.dono === "eu" ? "O título já é teu" : f.dono || f.melhor > 1 ? "Última corrida" : f.basta > 1 ? "O título é teu com um " + ord(f.basta) + " lugar" : f.basta ? "Se ganhares, o título é teu" : "Para o título, tens de ganhar";
  }

  LG.campeonato = { ETAPAS, FIM, PONTOS, QUEM, le, escreve, ordem, partida, lugar, tabela, falta, nome, situacao, naGrelha };
  if (typeof module !== "undefined" && module.exports) module.exports = LG.campeonato;
})(typeof globalThis !== "undefined" ? globalThis : this);
