/* Sala de Espera — mesas com amigos, sem ecrã nem rede: o que cada lugar pode ver e o andamento da partida.
   O servidor (server/lib/mesas.js) guarda a mão como foi dada e a lista de cartas jogadas; tudo o resto se refaz daí.
   A cada jogador chega uma cópia com as cartas que não pode conhecer trocadas por "?", já rodada para ele ser o lugar 0. */
(function (G) {
  "use strict";
  const L = G.SalaLogica, REGRAS = { sueca: L.sueca, bisca: L.bisca }, LUGARES = { sueca: [4], bisca: [2, 4] }, ATE = 4;
  const copia = x => JSON.parse(JSON.stringify(x));
  const refaz = (R, ini, saidas) => { const j = copia(ini); saidas.forEach(c => R.joga(j, c)); return j; };
  function vista(R, ini, saidas, p) {
    const n = ini.maos.length, j = copia(ini), v = copia(ini), roda = a => a.map((_, k) => a[(k + p) % n]);
    v.maos = v.maos.map((m, q) => q === p ? m : m.map(c => c === ini.carta ? c : "?"));
    if (v.monte) { v.monte = v.monte.map(c => c === ini.carta ? c : "?"); let k = 0; for (const c of saidas) { const r = R.joga(j, c); if (r) for (const t of r.tiradas) { if (t.q === p) v.monte[k] = t.c; k++; } } }
    v.maos = roda(v.maos); v.quemDa = (ini.quemDa - p + n) % n; v.abre = (ini.abre - p + n) % n;
    return v;
  }
  /* Carta escolhida pelo computador. O número de simulações desce com o tamanho da escolha, para o servidor gastar
     cerca de 1 ms por jogada (o plano gratuito dá 10 ms por pedido, e num pedido podem jogar vários seguidos). */
  function computador(R, j, r) { const l = R.legais(j.maos[R.vez(j)], j.vaza).length, falta = 40 - j.saidas.length; return R.pensa(j, Math.max(4, Math.min(40, 2000 / (l * falta) | 0)), r); }

  /* ---------- Partida ----------
     d: { l: lugares, d: { ini, saidas } ou null (à espera de começar), mao: número da mão, quemDa, placar, antes: placar no início da mão,
          fim: a mão acabou, prontos: [contas que já pediram outra mão], fala: { p, f, k } }
     Um lugar: null (livre) | { c: conta, a: 1 se está ausente e o computador joga por ela } | { b: 1 a 3 (personagem), ex: conta que saiu }. */
  const VEZ = 45, OUTRA = 25; /* segundos para jogar uma carta, e para pedir a mão seguinte */
  const presentes = d => d.l.filter(s => s && s.c && !s.a), lugarDe = (d, conta) => d.l.findIndex(s => s && s.c === conta);
  const acabou = d => !!d.d && d.fim && Math.max(...d.placar) >= ATE;
  const vezDe = (R, d) => { const j = refaz(R, d.d.ini, d.d.saidas); return j.saidas.length < 40 ? R.vez(j) : -1; };
  /* Joga pelo computador até ser a vez de alguém presente. Devolve o prazo (ms) dessa pessoa, ou 0. */
  function avanca(R, d, agora, r) {
    if (!d.d || d.fim) return prazoFim(d, agora);
    const j = refaz(R, d.d.ini, d.d.saidas), n = d.l.length; let k = 0;
    while (j.saidas.length < 40) {
      const s = d.l[R.vez(j)]; if (s.c && !s.a || !presentes(d).length) break;
      const c = computador(R, j, r); R.joga(j, c); d.d.saidas.push(c); k++;
    }
    if (j.saidas.length < 40) return presentes(d).length ? agora + (VEZ + k) * 1000 : 0;
    const g = j.pontos[0] > j.pontos[1] ? 0 : 1; d.placar = d.antes.slice(); d.placar[g] += R.valor(j.pontos[g], j.vazas[g], n); d.fim = true; d.prontos = [];
    return prazoFim(d, agora, k);
  }
  const prazoFim = (d, agora, k) => d.d && d.fim && !acabou(d) && presentes(d).length ? agora + (OUTRA + (k || 0)) * 1000 : 0;
  function daMao(R, d, agora, r) {
    const n = d.l.length; if (!d.d || acabou(d)) d.placar = [0, 0];
    d.antes = d.placar.slice(); d.quemDa = d.d ? (d.quemDa + 1) % n : r() * n | 0; d.mao = (d.mao || 0) + 1; d.fim = false; d.prontos = [];
    d.d = { ini: R.dar(d.quemDa, r, n), saidas: [] }; const t = avanca(R, d, agora, r); return t ? t + 4000 : 0;
  }
  /* Os lugares livres ficam para as personagens: cada uma só se senta uma vez. */
  function bot(d, ex) { const b = [2, 1, 3].find(k => !d.l.some(s => s && s.b === k)); return ex ? { b, ex } : { b }; }
  const preenche = d => { d.l.forEach((s, i) => { if (!s) d.l[i] = bot(d); }); };
  /* O prazo passou: quem tinha a vez fica ausente, ou dá-se a mão seguinte. */
  function prazoPassou(R, d, agora, r) {
    if (d.fim) return daMao(R, d, agora, r);
    const s = d.l[vezDe(R, d)]; if (s && s.c) s.a = 1; return avanca(R, d, agora, r);
  }
  L.mesa = { REGRAS, LUGARES, ATE, VEZ, vista, refaz, computador, presentes, lugarDe, acabou, vezDe, avanca, daMao, bot, preenche, prazoPassou };
})(typeof globalThis !== "undefined" ? globalThis : self);
