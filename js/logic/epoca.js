/* Sala de Espera — a época com amigos, sem ecrã: quanto vale cada coisa numa tabela que recomeça todos os meses.
   O servidor (server/lib/epoca.js) faz as contas com estes números, e a app (js/epoca.js) explica-os. Os pontos de cada pessoa são os mesmos
   seja quem for a ver a tabela: só muda com quem ela se compara. O casino fica de fora, de propósito.
     Desafio do dia e Fuga do dia: 5 a 10 por jogo ganho, conforme o resultado, e 2 por acabar sem ganhar.
     Duelos com amigos, partidas de cartas ou Dominó à mesa com alguém e corridas de Bólide com amigos: de cada um, contam as três melhores de cada dia.
     Outros jogos do ranking online: 3 por cada jogo diferente, uma vez por dia. */
(function (G) {
  "use strict";
  const L = G.SalaLogica, INICIO = "2026-12", PERDEU = 2, POR_DIA = 3, DUELO = { v: 6, e: 3, d: 2 }, MESA = { v: 6, d: 2 }, CORRIDA = { v: 6, d: 2 }, OUTRO = 3; /* CORRIDA: v a quem ficar à frente das outras pessoas, d a quem acabar atrás */
  /* Resultado mínimo (o que o servidor calculou) para 10, 9, 8, 7 e 6 pontos; uma vitória abaixo disso vale 5.
     Sudoku: até 6, 10, 16, 22 e 28 minutos sem erros. Minas: até 2:24, 3:12, 4:00, 6:09 e 8:53. Ganhar o Solitário já é difícil: vale sempre 10. */
  const DIA = {
    concelho: [1000, 800, 600, 400, 250], palavras: [1000, 800, 600, 400, 250],
    sudoku: [1700, 1500, 1200, 900, 600], minas: [2800, 2400, 2000, 1300, 900], soli: [0, 0, 0, 0, 0], fuga: null
  };
  const FUGA = [1, 1.25, 1.5, 2, 3]; /* na Fuga do dia, quantas vezes o tempo a bater dessa noite */
  const OUTROS = ["sudoku", "minas", "soli", "dobra", "bolide", "rali", "onda"];

  /* ---------- Meses ("AAAA-MM") ---------- */
  const MES = /^20\d\d-(0[1-9]|1[0-2])$/;
  const soma = (m, n) => { const k = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + n; return Math.floor(k / 12) + "-" + String(k % 12 + 1).padStart(2, "0"); };
  const dias = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
  /* O desafio de ontem ainda se aceita no dia seguinte, em UTC: só ao dia 2 é que já nada muda. */
  const fechada = (m, hoje) => hoje >= soma(m, 1) + "-02";

  /* Lugares: mais pontos primeiro; com os mesmos, ficam no mesmo lugar. */
  function lugares(l) {
    l.sort((a, b) => b.pontos - a.pontos);
    l.forEach((x, i) => { x.pos = i && l[i - 1].pontos === x.pontos ? l[i - 1].pos : i + 1; });
    return l;
  }
  L.epoca = { INICIO, PERDEU, POR_DIA, DUELO, MESA, CORRIDA, OUTRO, DIA, FUGA, OUTROS, MES, soma, dias, fechada, lugares };
})(typeof globalThis !== "undefined" ? globalThis : self);
