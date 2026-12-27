/* Sala de Espera — fantasmas dos duelos: ver o outro a jogar ao mesmo tempo, no mesmo tabuleiro.
   Cada jogo com duelo tem fantasma(), que diz como vai: { o: onde se guarda o registo, b: tabuleiro, t: segundos, v: valor,
   total, un: unidade }. Uma vez por segundo de jogo, o que mudou vai para o registo; no fim segue com o resultado
   (js/amigos.js) e quem jogar depois vê-o numa faixa por baixo do tabuleiro. O Elétrico guarda o caminho e desenha o do outro
   na cidade (js/games/cobra.js), e o Rali guarda os comandos e põe na estrada o carro do outro (js/rali/jogo.js), tal como a Onda gigante põe na água o outro surfista. A forma do registo está em js/logic/fantasma.js. Nos duelos por link não há fantasma: não cabe. */
(function () {
  "use strict";
  const { el, esc, store, toast, fmtNum, fmtTime, duel, gameById } = Sala, LF = SalaLogica.fantasma;
  const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V11a7 7 0 0 1 14 0v10l-2.4-2-2.3 2-2.3-2-2.3 2-2.3-2z"/><path d="M9.5 10.5v1M14.5 10.5v1"/></svg>';
  let D = null, pontos = null, caixa = null, acabou = null;

  /* ---------- Registar ---------- */
  function regista(x) {
    if (x.rota !== undefined || !x.o) return;
    /* Um jogo que já ia a meio quando isto apareceu não tem princípio: fica sem fantasma. */
    if (x.o.fan === undefined) x.o.fan = x.t <= 1 ? [] : null;
    const f = x.o.fan, u = f && f[f.length - 1]; if (!f || (u ? u[1] === x.v : !x.v)) return;
    if (u && u[0] === x.t) u[1] = x.v; else f.push([x.t, x.v]);
    if (f.length > 1500) x.o.fan = f.filter((p, i) => i % 2);
  }
  /* O registo do jogo que está aberto, se é mesmo o deste tabuleiro; senão null. */
  function de(jogo, q) {
    const g = gameById(jogo), x = g && g.fantasma && g.fantasma();
    if (!x || !x.o || (q.bid ? x.o.bid !== q.bid : x.b !== q.b)) return null;
    regista(x);
    const f = x.o.fan, t = x.rota !== undefined ? x.rota : f && f.length ? LF.escreve(f) : null;
    return LF.valido(jogo, t) ? t : null;
  }

  /* ---------- Mostrar ---------- */
  const ver = () => store.get("fantasma:ver", true);
  const registo = () => { const t = D && D.oid && !D.espera ? store.get("fantasmas", {})[D.oid] : null; return LF.valido(D && D.g, t) ? t : null; };
  /* Ao abrir um jogo (null se não é um duelo). */
  function poe(d) { D = d; pontos = null; caixa = null; acabou = null; }
  /* A cada segundo de jogo, e ao abrir. */
  function tick(g) {
    const x = g.fantasma && g.fantasma(); if (!x) return;
    regista(x);
    if (!D || D.espera) return;
    if (!x.rival && x.rota === undefined && !pontos) { const t = registo(); if (t) pontos = LF.le(t); }
    const r = x.rival || (pontos && { v: LF.valorEm(pontos, x.t), fim: x.t >= D.t });
    if (r) desenha(x, r);
  }
  function desenha(x, r) {
    const tag = document.querySelector("#g-controls .duel-tag"); if (!tag) return;
    if (!caixa || !caixa.isConnected) {
      caixa = el("div", { class: "fan", role: "group", "aria-label": "Fantasma de " + D.n });
      caixa.innerHTML = [["eu", "Tu"], ["ele", esc(D.n)]].map(([c, n]) => '<div class="fan-l ' + c + '"><b>' + n + '</b><i><u></u></i><small></small></div>').join("");
      const b = el("button", { type: "button", class: "fan-b", title: "Fantasma" }); b.onclick = () => { store.set("fantasma:ver", !ver()); Sala.sound.tap(); mostra(); };
      caixa.appendChild(b); tag.appendChild(caixa); mostra();
    }
    const total = x.total || Math.max(D.s, x.v, r.v, 1), un = x.total ? " de " + x.total + " " + x.un : " " + x.un;
    const linha = (c, v, t) => { const l = caixa.querySelector("." + c); l.querySelector("u").style.transform = "scaleX(" + Math.min(1, v / total) + ")"; l.querySelector("small").textContent = t; };
    linha("eu", x.v, fmtNum(x.v) + un);
    linha("ele", r.v, r.fim ? "acabou" + (D.t ? " aos " + fmtTime(D.t) : "") : fmtNum(r.v) + un);
    if (r.fim && acabou === false && ver()) toast(D.n + " acabou aqui, com " + fmtNum(D.s) + " pts.", 3000, true);
    acabou = r.fim;
  }
  function mostra() {
    const v = ver(), b = caixa.querySelector(".fan-b"); caixa.classList.toggle("fora", !v);
    b.innerHTML = ICONE + (v ? "" : "Mostrar o fantasma"); b.setAttribute("aria-label", (v ? "Esconder" : "Mostrar") + " o fantasma de " + D.n);
    caixa.parentNode.classList.toggle("com-fan", v);
  }

  Sala.fantasma = { de, ver, registo, poe, tick };
})();
