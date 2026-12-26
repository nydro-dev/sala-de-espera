/* Validação dos resultados enviados para o ranking online (Fase 8).
   O servidor não confia nos pontos que o aparelho diz: repete as jogadas no mesmo tabuleiro, com o mesmo
   código da app (js/logic/), e calcula os pontos ele próprio. O tempo vem do aparelho (o jogo pára quando
   a app vai para segundo plano, por isso o servidor não o pode medir); só se recusam tempos impossíveis.
   O que isto não impede: alguém que escreva um programa para resolver os tabuleiros. Ver PLANO.md. */
import "./janela.js";
import "../../js/logic/base.js";
import "../../js/logic/sudoku.js";
import "../../js/logic/minas.js";
import "../../js/logic/dobra.js";
import "../../js/logic/solitario.js";
import "../../js/logic/palavras.js";
import "../../js/logic/concelho.js";
import "../../js/data/circuito-barlavento.js";
import "../../js/data/circuito-linha.js";
import "../../js/data/circuito-tropico.js";
import "../../js/logic/bolide.js";
import "../../js/data/rali.js";
import "../../js/logic/rali.js";
import "../../js/data/onda.js";
import "../../js/logic/onda.js";
import "../../js/logic/fuga.js";
import "../../js/logic/fuga-dia.js";
import "../../js/data/fuga-dias.js";
import "../../js/data/validas.js";
import "../../js/data/solucoes.js";
import "../../js/data/validas-4.js";
import "../../js/data/solucoes-4.js";
import "../../js/data/validas-6.js";
import "../../js/data/solucoes-6.js";
import "../../js/data/validas-7.js";
import "../../js/data/solucoes-7.js";

const L = globalThis.SalaLogica, W = globalThis;
const LISTAS = L.palavras.listas({
  sol: { 4: W.SALA_SOLUCOES_4, 5: W.SALA_SOLUCOES, 6: W.SALA_SOLUCOES_6, 7: W.SALA_SOLUCOES_7 },
  val: { 4: W.SALA_VALIDAS_4, 5: W.SALA_VALIDAS, 6: W.SALA_VALIDAS_6, 7: W.SALA_VALIDAS_7 }
});

/* Jogos e modos com ranking online. "dia" é o desafio do dia. */
export const JOGOS = {
  sudoku: ["beginner", "easy", "medium", "hard", "evil", "dia"],
  minas: ["beginner", "easy", "medium", "hard", "extreme", "dia"],
  soli: ["d3", "dia"],
  dobra: ["s3", "s4", "s5"],
  palavras: ["dia"],
  concelho: ["dia"],
  bolide: ["barlavento", "linha", "tropico"],
  rali: ["xisto", "lua", "planalto", "montado", "costa", "vinhas"],
  onda: ["enseada", "laje", "cabo", "farol", "canhao"],
  fuga: ["dia"]
};
/* No Bólide o ranking conta ao contrário: 600 000 menos os milésimos da volta (o mesmo que js/games/bolide.js). */
const BOLIDE_LOTE = 600000, BOLIDE_MAX = 28800; /* o máximo são quatro minutos de comandos (60 por segundo, dois caracteres cada) */
/* No Rali é igual, com o tempo de uma passagem (js/games/rali.js); o máximo de comandos está em js/logic/rali.js. */
const RALI_LOTE = 600000;
JOGOS.bolide.forEach(L.bolide.usa); JOGOS.rali.forEach(t => { L.rali.usa(t); L.rali.troco(); }); JOGOS.onda.forEach(L.onda.usa);
/* As contas dos circuitos e dos troços ficam feitas quando o servidor arranca, fora dos pedidos. No Rali falta de propósito a linha ideal:
   só serve aos pilotos da casa, repetir uma passagem não a usa, e levava 200 ms a cada arranque. */
/* Impressão digital de uma volta, para a mesma não contar duas vezes. */
function marca(txt) { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < txt.length; i++) { const q = txt.charCodeAt(i); a = Math.imul(a ^ q, 16777619); b = Math.imul(b + q, 0x85ebca6b) ^ (b >>> 13); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
/* Tempos mínimos plausíveis (segundos), à volta dos recordes humanos conhecidos. */
const MIN_T = {
  sudoku: { beginner: 20, easy: 30, medium: 45, hard: 60, evil: 75 },
  minas: { beginner: 1, easy: 2, medium: 5, hard: 15, extreme: 25, dia: 3 },
  soli: 40
};
/* Dobra: não há recorde de tempo que sirva, porque o jogo dura o que durar. Limita-se o ritmo médio, com folga
   (a animação da app só deixa fazer umas 9 jogadas por segundo; sem animações, o limite é o dos dedos). */
const DOBRA_POR_S = 20;
const MAX_T = 86400;

const DIA_RE = /^\d{4}-\d{2}-\d{2}$/;
const somaDias = (ds, n) => new Date(Date.parse(ds + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const erro = e => ({ erro: e });

/* b: o corpo do pedido. hoje: data UTC do servidor. Devolve { erro } ou
   { jogo, modo, dia (só no desafio do dia), pontos, tempo, ganhou, tab (tabuleiro, só fora do desafio do dia) }. */
export function validar(b, hoje) {
  if (!b || typeof b !== "object") return erro("pedido");
  const { jogo, modo } = b;
  if (typeof jogo !== "string" || !Object.hasOwn(JOGOS, jogo) || !JOGOS[jogo].includes(modo)) return erro("jogo");
  const tempo = b.tempo;
  if (!Number.isInteger(tempo) || tempo < 0 || tempo > MAX_T) return erro("tempo");
  const diario = modo === "dia";
  let dia = null;
  if (diario) {
    dia = b.dia;
    /* A data é a do aparelho (meia-noite local); aceita-se o dia de ontem, hoje e amanhã em UTC. */
    if (!DIA_RE.test(dia || "") || (dia !== hoje && dia !== somaDias(hoje, -1) && dia !== somaDias(hoje, 1))) return erro("dia");
  }
  const semente = () => L.seedNum(b.seed) >= 0 ? b.seed : null;
  const out = (pontos, ganhou, tab) => ({ jogo, modo, dia, pontos: Math.max(0, Math.round(pontos)), tempo, ganhou: !!ganhou, tab: diario ? null : tab });

  if (jogo === "sudoku") {
    const diff = diario ? "medium" : modo, seed = semente();
    if (!diario && !seed) return erro("semente");
    const rnd = diario ? L.diario("sudoku", dia) : L.rng("sudoku:" + seed);
    const r = L.sudoku.repetir({ diff, rnd, k: b.k, puzzle: b.puzzle, log: b.log });
    if (r.erro) return erro(r.erro);
    if (tempo < MIN_T.sudoku[diff]) return erro("tempo");
    return out(L.sudoku.score({ diff, time: tempo, errors: r.errors, hints: r.hints }).total, true, diff + ":" + seed);
  }

  if (jogo === "minas") {
    if (diario) {
      const D = L.minas.diario(dia);
      const r = L.minas.repetir({ diff: D.diff, mine: D.mine, open: D.open, log: b.log });
      if (r.erro) return erro(r.erro);
      if (r.lost) return out(0, false);
      if (!r.won) return erro("por acabar");
      if (tempo < MIN_T.minas.dia) return erro("tempo");
      return out(L.minas.pontos(D.diff, tempo).total, true);
    }
    const seed = semente(), c = L.minas.CFG[modo];
    if (!seed) return erro("semente");
    if (!Number.isInteger(b.first) || b.first < 0 || b.first >= c.w * c.h) return erro("primeira casa");
    const r = L.minas.repetir({ diff: modo, mine: L.minas.plantar(modo, seed, b.first), first: b.first, log: b.log });
    if (r.erro) return erro(r.erro);
    if (!r.won) return erro("por acabar");
    if (tempo < MIN_T.minas[modo]) return erro("tempo");
    return out(L.minas.pontos(modo, tempo).total, true, modo + ":" + seed + "." + b.first);
  }

  if (jogo === "soli") {
    const seed = semente();
    if (!diario && !seed) return erro("semente");
    const r = L.solitario.repetir({ rnd: diario ? L.diario("soli", dia) : L.rng("soli:" + seed), log: b.log });
    if (r.erro) return erro(r.erro);
    if (r.won) {
      if (tempo < MIN_T.soli) return erro("tempo");
      return out(r.score + L.solitario.bonus(tempo), true, "d3:" + seed);
    }
    /* No desafio do dia dá para terminar sem arrumar tudo e ficar com os pontos; no jogo normal só contam vitórias. */
    if (!diario || !r.moves) return erro("por acabar");
    return out(r.score, false);
  }

  if (jogo === "dobra") {
    const seed = semente(); if (!seed) return erro("semente");
    const r = L.dobra.repetir({ diff: modo, seed, log: b.log });
    if (r.erro) return erro(r.erro);
    if (!r.over) return erro("por acabar");
    if (tempo < Math.floor(b.log.length / DOBRA_POR_S)) return erro("tempo");
    return out(r.score, true, modo + ":" + seed);
  }

  if (jogo === "palavras") {
    const r = L.palavras.repetir({ ds: dia, guesses: b.guesses, lst: LISTAS });
    if (r.erro) return erro(r.erro);
    /* Online contam só os pontos da tentativa, sem o bónus de sequência (que depende do histórico do aparelho). */
    return out(r.won ? L.palavras.POINTS[r.tries - 1] : 0, r.won);
  }
  if (jogo === "concelho") {
    const r = L.concelho.repetir({ ds: dia, guesses: b.guesses });
    if (r.erro) return erro(r.erro);
    return out(r.won ? L.concelho.POINTS[r.tries - 1] : 0, r.won);
  }
  if (jogo === "bolide") {
    /* O carro parte do estado em que cruzou a meta e leva os mesmos comandos, passo a passo: o tempo é o que daqui sair. */
    if (typeof b.log !== "string" || b.log.length > BOLIDE_MAX) return erro("volta");
    L.bolide.usa(modo); const r = L.bolide.repetir({ e: b.e, log: b.log });
    if (r.erro) return erro("volta");
    if (r.ms !== b.ms) return erro("versão");
    return Object.assign(out(BOLIDE_LOTE - r.ms, true, modo + ":" + marca(b.log)), { tempo: Math.round(r.ms / 1000) });
  }
  if (jogo === "rali") {
    /* Parte-se sempre parado, no mesmo sítio: bastam os comandos. */
    L.rali.usa(modo); const r = L.rali.repetir({ log: b.log });
    if (r.erro) return erro("passagem");
    if (r.ms !== b.ms) return erro("versão");
    return Object.assign(out(RALI_LOTE - r.ms, true, modo + ":" + marca(b.log)), { tempo: Math.round(r.ms / 1000) });
  }
  if (jogo === "onda") {
    /* Também se parte sempre do mesmo sítio: os comandos bastam para somar os pontos outra vez. */
    L.onda.usa(modo); const r = L.onda.repetir({ log: b.log });
    if (r.erro || !(r.pts > 0)) return erro("onda");
    if (r.pts !== b.pts) return erro("versão");
    return Object.assign(out(r.pts, true, modo + ":" + marca(b.log)), { tempo: Math.round(r.ms / 1000) });
  }
  if (jogo === "fuga") {
    /* A Fuga do dia repete-se as vezes que se quiser, e fica a melhor: por isso vai com a marca dos comandos, para a mesma não contar duas vezes. */
    const r = L.fugaDia.repetir({ dia, log: b.log });
    if (r.erro) return erro("fuga");
    if (r.total !== b.ms) return erro("versão");
    return Object.assign(out(L.fugaDia.LOTE - r.total, true), { tempo: Math.round(r.ms / 1000), tab: "dia:" + dia + ":" + marca(b.log), repete: true });
  }
  return erro("jogo");
}
