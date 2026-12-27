/* Sala de Espera — Bólide, o lado do aparelho numa corrida com amigos: a mesma corrida de corrida.js, acertada com as horas do servidor e com as notícias dos outros.
   Aqui não há ecrã nem rede: quem usa isto (js/bolide/amigos.js ou os testes) diz que horas são (ms, por um relógio que nunca anda para trás), entrega o que chega e manda o que sai.
   O outro lado é corridas/sala.js; o que vai pela rede explica-se em rede.js. */
(function (raiz) {
  "use strict";
  const LG = raiz.SalaLogica, B = LG.bolide, C = LG.corrida, N = LG.rede, SEG = 1000, PERDIDO = 240; /* passos de atraso a partir dos quais já não se refaz o caminho: a essa hora o servidor já entregou o carro ao computador (CALADO, em corridas/sala.js) */

  /* x: { agora(), envia(texto ou bytes), novas(tipo, dados) } */
  function aparelho(x) {
    const horas = N.horas(); let cfg = null, R = null, eu = null, t0 = 0, segura = 0, vez = 1, so = null, forca = false, confirmado = false, final = false, dados = null, metas = []; /* metas: a que horas de corrida acabou cada volta */
    const la = () => x.agora() + horas.dif, alvo = () => t0 ? (la() - t0) * 60 / SEG : -1e9; /* alvo: em que passo a corrida deve ir agora */

    /* Quantos passos faltam para a hora a que a corrida vai. Quem esteve fora não corre o que perdeu, que o seu carro foi com o computador e o dos outros vem nas notícias: salta para agora. Se o corresse,
       via voltas que ninguém deu e até uma chegada antes do tempo. */
    const salta = k => { R.t += (k - R.k) * B.DT; R.k = k; };
    function falta() { const n = alvo() - R.k; if (n < PERDIDO) return n; salta(R.k + Math.floor(n)); return n % 1; }

    /* A corrida que o servidor mandou preparar: a mesma grelha em todos os aparelhos, porque sai da mesma semente. meu: o id de quem joga aqui (se não entra nesta corrida, só vê).
       novo: já ia a meio quando se abriu a página, e o que este aparelho disser do seu carro não conta até o servidor lho entregar. */
    function monta(c, meu, novo) {
      if (cfg && cfg.r === c.r) return R; cfg = c; t0 = 0; vez = novo ? 0 : 1; forca = false; confirmado = final = false; dados = null; metas = []; B.usa(c.pista);
      R = C.nova({ nivel: c.nivel, voltas: c.voltas, semente: c.semente, lugar: c.lugar, rivais: c.rivais, gente: c.gente.map(g => ({ id: g.id, nome: g.n, curto: g.n, c: g.c })), meu }); eu = R.eu; so = eu ? N.sombra(eu.n) : null;
      for (const k of R.carros) if (k !== eu) k.longe = N.longe(k, true); return R;
    }
    function larga() { if (R && R.fase === "grelha") C.larga(R); }

    /* Diz ao servidor que se acabou a volta n. */
    const conta = n => x.envia(JSON.stringify({ t: "volta", r: cfg.r, n, s: metas[n] }));
    /* Um passo, com o comando de quem joga (sem ele, o carro guia-se sozinho). Manda o que os outros precisam de saber, até a corrida acabar para todos. */
    function passo(m) {
      const n = eu ? eu.feitas : 0; C.passo(R, m); if (!eu || final) return; eu.solto = !m; if (eu.feitas > n) { metas[eu.feitas] = Math.round(eu.tVolta * SEG) / SEG; conta(eu.feitas); }
      if (so.passo(R, eu, eu.cod, N.acompanhado(R, eu), eu.salto || forca)) { forca = false; x.envia(N.doCarro(vez, so.bytes)); }
    }

    /* ---------- O que chega ----------
       O circuito é um só para o jogo todo, e quem espera pela próxima corrida pode andar a treinar no outro: feitas as contas, fica o que estava. */
    function bytes(b) { const v = new DataView(b), t = v.byteLength ? v.getUint8(0) : 0, antes = B.pista().id; if (t === N.HORA && v.byteLength === 17) horas.acerta(v.getFloat64(1), v.getFloat64(9), x.agora()); else if (R) { B.usa(cfg.pista); try { doServidor(t, v); } finally { B.usa(antes); } } }
    function doServidor(t, v) {
      if (t === N.CARROS) { for (const e of N.leCarros(v)) { const k = R.carros[e.n]; if (k && k.longe) k.longe.chega(e); } }
      else if (t === N.TOMA && eu) { /* o computador conduziu por quem joga; agora o carro volta para aqui, no sítio onde vai. Quem ainda não chegou a essa hora salta para ela, ou o carro voltava a andar o que já andou */
        const e = N.leToma(v); if (!e) return; if (R.k < e.q) salta(e.q); const passos = Math.min(R.k - e.q, 240); N.poe(eu.c, e); for (let j = 0; j < passos; j++) B.passo(eu.c, B.decifra(e.m)); if (dados) aplica(dados, true); vez = v.getUint8(1); forca = true; eu.imune = Math.max(eu.imune, 1.5); eu.preso = 0; x.novas("toma", eu);
      }
    }
    function partida(m) { if (!cfg || m.r !== cfg.r) return; t0 = m.t0; segura = m.segura; }
    /* A classificação do servidor. Do carro daqui, só conta o que cá ainda não se sabe: a última volta pode ainda ir a caminho, ou ter-se perdido porque a ligação caiu em cima da meta. Por isso diz-se outra vez; repetida, não faz nada. */
    function aplica(m, tudo) {
      if (!R || m.r !== cfg.r) return; dados = m; let v = null, mais = null; for (const [n, feitas, passou, melhor, fim, auto] of m.l) {
        const k = R.carros[n]; if (!k) continue; const antes = k.fim; k.auto = !!auto; if (k === eu && !tudo && !m.fim) for (let j = feitas + 1; j <= k.feitas; j++) if (metas[j]) conta(j); if (k !== eu || tudo || feitas > k.feitas || fim && !k.fim) { k.feitas = feitas; k.tVolta = passou / SEG; k.melhor = melhor / SEG; k.fim = fim / SEG; } if (k === eu && fim) { confirmado = true; k.fim = fim / SEG; }
        if (k.fim && !antes) R.avisos.push({ tipo: "fim", a: k }); if (k.fim && k.feitas >= R.voltas && (!v || k.fim < v.fim)) v = k; if (k.melhor && (!mais || k.melhor < mais.melhor)) mais = k;
      }
      if (v || tudo) R.vencedor = v; if (mais) R.melhor = { quem: mais, tempo: mais.melhor, volta: 0 }; if (m.fim) { final = true; m.l.forEach(([n], j) => { const k = R.carros[n]; if (k) { R.ordem[j] = k; k.pos = j + 1; } }); R.fase = "fim"; } else C.ordena(R);
    }

    return {
      horas, monta, larga, passo, bytes, partida, aplica, la, alvo, falta, get R() { return R; }, get eu() { return eu; }, get cfg() { return cfg; }, get t0() { return t0; }, get segura() { return segura; }, get confirmado() { return confirmado; }, get final() { return final; }, get vez() { return vez; },
      pergunta() { x.envia(new Uint8Array(N.pergunta(x.agora()))); }, larguei() { R = eu = cfg = null; t0 = 0; }
    };
  }

  LG.aparelho = aparelho;
  if (typeof module !== "undefined" && module.exports) module.exports = aparelho;
})(typeof globalThis !== "undefined" ? globalThis : this);
