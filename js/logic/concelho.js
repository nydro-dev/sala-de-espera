/* Sala de Espera — Concelhos sem ecrã: o concelho de cada dia, os pontos e a verificação das tentativas.
   Um concelho é a sua posição na lista de js/data/concelhos.js, que o servidor não precisa de conhecer.
   Corre no browser (js/games/concelho.js) e no servidor (server/lib/validar.js). */
(function (G) {
  "use strict";
  const L = G.SalaLogica;
  const N = 308, TRIES = 6;
  const POINTS = [1000, 800, 600, 400, 250, 150];   /* por número de tentativas */
  const INICIO = "2026-12-23";                      /* concelho n.º 1 */
  const DIA_RE = /^\d{4}-\d{2}-\d{2}$/;
  const dayNumber = ds => Math.round((Date.parse(ds + "T00:00:00Z") - Date.parse(INICIO + "T00:00:00Z")) / 864e5) + 1;

  /* Uma volta ao país são 308 dias sem repetir nenhum; cada volta tem a sua ordem. */
  const voltas = {};
  const volta = v => voltas[v] || (voltas[v] = L.shuffle([...Array(N).keys()], L.rng("sala-de-espera:concelho:volta:" + v)));
  function dailyIndex(ds) { const k = dayNumber(ds) - 1, v = Math.floor(k / N); return volta(v)[k - v * N]; }

  /* Confirma as tentativas do concelho do dia ds. Devolve { ok, won, tries } ou { erro }. */
  function repetir(o) {
    const { ds, guesses } = o;
    if (!DIA_RE.test(ds || "") || !(dayNumber(ds) >= 1)) return { erro: "dia" };
    if (!Array.isArray(guesses) || !guesses.length || guesses.length > TRIES) return { erro: "concelhos" };
    if (!guesses.every(g => Number.isInteger(g) && g >= 0 && g < N) || new Set(guesses).size !== guesses.length) return { erro: "concelhos" };
    const onde = guesses.indexOf(dailyIndex(ds)), won = onde === guesses.length - 1;
    if (onde >= 0 && !won) return { erro: "concelhos" };
    if (!won && guesses.length !== TRIES) return { erro: "por acabar" };
    return { ok: true, won, tries: guesses.length };
  }

  L.concelho = { N, TRIES, POINTS, INICIO, dayNumber, dailyIndex, repetir };
})(typeof globalThis !== "undefined" ? globalThis : self);
