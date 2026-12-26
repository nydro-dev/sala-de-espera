/* Sala de Espera — a mesa das cartas, comum à Sueca e à Bisca: baralho desenhado, personagens, animações e quem é a vez.
   Sala.mesa.monta() põe a mesa e anima o que lhe dizem; não sabe quem decide as jogadas. Sala.mesa.sozinho() é o jogo
   contra o computador, guardado carta a carta; js/mesas.js usa a mesma mesa para jogar com amigos.
   Lugares: 0 és tu; com quatro, 1 à direita, 2 à frente (parceiro) e 3 à esquerda; com dois, 1 à frente. */
(function () {
  "use strict";
  const { el, esc, fmtNum, store, sound, vibrate, motion, modal, stats: ST, azulejoSVG, naipeSVG } = Sala;
  const ATE = 4;
  const NOMES = { E: "espadas", O: "ouros", P: "paus", C: "copas" }, VALOR = { A: "Ás", K: "Rei", J: "Valete", Q: "Dama" };
  const nome = c => (VALOR[c[1]] || c[1]) + " de " + NOMES[c[0]], VERM = "#C2452D", TINTA = "#101B36", cor = c => "OC".includes(c[0]) ? VERM : TINTA;
  const vezes = (n, f) => [...Array(n)].map((_, k) => f(k)).join("");
  const acaso = a => a[Math.random() * a.length | 0];

  /* ---------- Desenhos (originais) ---------- */
  const POS = { 2: [[50, 34], [50, 111]], 3: [[50, 32], [50, 72.5], [50, 113]], 4: [[31, 34], [69, 34], [31, 111], [69, 111]], 5: [[31, 34], [69, 34], [50, 72.5], [31, 111], [69, 111]], 6: [[31, 34], [69, 34], [31, 72.5], [69, 72.5], [31, 111], [69, 111]], 7: [[31, 34], [69, 34], [31, 72.5], [69, 72.5], [31, 111], [69, 111], [50, 53]] };
  /* Figuras em meio corpo, espelhadas: coroa, toucado ou barrete. */
  function figura(c) {
    const v = c[1], f = cor(c), roupa = f === VERM ? "#C2452D" : "#1E4FA3";
    const topo = {
      K: '<path d="M34 31l-3-15 10 7 9-11 9 11 10-7-3 15z" fill="#E9AE2B" stroke="#101B36" stroke-width="1.2"/>',
      Q: '<path d="M32 46q-3-26 18-27 21 1 18 27z" fill="#5b2d0c"/><path d="M36 26q14-10 28 0l-2 4q-12-7-24 0z" fill="#E9AE2B" stroke="#101B36" stroke-width="1"/>',
      J: `<path d="M33 31q2-15 20-15 14 1 15 13z" fill="${roupa}" stroke="#101B36" stroke-width="1.2"/><path d="M62 18q12-10 14 1-6 1-10 6z" fill="#E9AE2B"/>`
    }[v];
    const barba = v === "K" ? '<path d="M38 38q0 17 12 18 12-1 12-18-5 6-12 5-7 1-12-5z" fill="#6b4a2a"/>' : "";
    const meia = `<g><path d="M20 73q2-22 19-25h22q17 3 19 25z" fill="${roupa}"/><path d="M42 47h16l-8 14z" fill="#F6F4EC"/><path d="M50 58v15" stroke="#E9AE2B" stroke-width="5"/><path d="M27 73q1-12 6-16M73 73q-1-12-6-16" stroke="#E9AE2B" stroke-width="2.5" fill="none"/>${v === "Q" ? topo : ""}<ellipse cx="50" cy="37" rx="12" ry="13.5" fill="#f0c9a4" stroke="#101B36" stroke-width="1"/>${barba}<path d="M45 35.5h.1M55 35.5h.1" stroke="#101B36" stroke-width="3" stroke-linecap="round"/><path d="M47 44q3 2 6 0" stroke="${VERM}" stroke-width="1.6" fill="none"/>${v === "Q" ? "" : topo}</g>`;
    return `<rect x="17" y="10" width="66" height="125" rx="3" fill="#f7efd9" stroke="${f}" stroke-width="1"/>${meia}<g transform="rotate(180 50 72.5)">${meia}</g>`;
  }
  function face(c) {
    const v = c[1], f = cor(c), canto = `<text x="11" y="22" text-anchor="middle" font-family="Jost,sans-serif" font-weight="700" font-size="21" fill="${f}">${v}</text>${naipeSVG(c[0], 11, 32, .155, f)}`;
    const meio = "KQJ".includes(v) ? figura(c) : v === "A" ? naipeSVG(c[0], 50, 72.5, .8, f) + `<circle cx="50" cy="72.5" r="44" fill="none" stroke="${f}" stroke-width="1" stroke-dasharray="1 4" stroke-linecap="round"/>` : POS[v].map(([x, y]) => naipeSVG(c[0], x, y, .24, f, y > 80 ? 180 : 0)).join("");
    return `<svg viewBox="0 0 100 145" aria-hidden="true" focusable="false">${meio}${canto}<g transform="rotate(180 50 72.5)">${canto}</g></svg>`;
  }
  const VERSO = `<svg viewBox="0 0 100 145" aria-hidden="true" focusable="false"><g transform="translate(6 6)"><rect width="88" height="133" rx="4" fill="#fff"/>${vezes(6, k => `<g transform="translate(${k % 2 * 44} ${(k / 2 | 0) * 44.33}) scale(.4889 .4926)">${azulejoSVG(1)}</g>`)}</g></svg>`;
  const retrato = (fundo, roupa, x) => `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect width="100" height="100" fill="${fundo}"/><path d="M10 100q2-30 40-31 38 1 40 31z" fill="${roupa}"/>${x}</svg>`;
  const rosto = p => `<path d="M41 58h18v14q-9 8-18 0z" fill="${p}"/><ellipse cx="50" cy="45" rx="19" ry="22" fill="${p}"/>`;
  const GENTE = [null,
    { n: "Zé Manel", s: retrato("#E9AE2B", "#17513F", rosto("#d99b6c") + '<path d="M27 37q0-22 25-22 22 1 23 17l8 5-32 1z" fill="#101B36"/><path d="M37 54q13-9 26 0-5 6-13 3-8 3-13-3z" fill="#3a2415"/><path d="M43 44h.1M58 44h.1" stroke="#101B36" stroke-width="4.5" stroke-linecap="round"/>'),
      corta: ["Toma lá um trunfo.", "Cortei!", "Essa é minha."], ganha: ["Venham eles.", "Que beleza."], perde: ["Está mal baralhado.", "Hum."] },
    { n: "Dona Graça", s: retrato("#E9A797", "#1E4FA3", '<circle cx="50" cy="14" r="12" fill="#d9dce4"/><path d="M27 52q-6-34 23-35 29 1 23 35z" fill="#d9dce4"/>' + rosto("#f0c9a4") + '<path d="M31 38q6-16 19-15 13-1 19 15-19-10-38 0z" fill="#d9dce4"/><g fill="#fff8" stroke="#101B36" stroke-width="2.2"><circle cx="41" cy="45" r="7"/><circle cx="59" cy="45" r="7"/><path d="M48 45h4"/></g><path d="M41 45h.1M59 45h.1" stroke="#101B36" stroke-width="4" stroke-linecap="round"/><path d="M43 57q7 5 14 0" stroke="#C2452D" stroke-width="2.5" fill="none"/><circle cx="30" cy="54" r="2.5" fill="#E9AE2B"/><circle cx="70" cy="54" r="2.5" fill="#E9AE2B"/>'),
      corta: ["Com licença, corto.", "Esta é nossa."], ganha: ["Ora bem!", "Assim é que é.", "Bem jogado!"], perde: ["Deixa lá.", "Para a próxima."] },
    { n: "Avelino", s: retrato("#1E4FA3", "#C2452D", rosto("#e6b48c") + '<path d="M31 42q-3-9 3-15M69 42q3-9-3-15" stroke="#e8e2d2" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M36 40l10-2M54 38l10 2" stroke="#e8e2d2" stroke-width="4" stroke-linecap="round"/><path d="M43 46h.1M58 46h.1" stroke="#101B36" stroke-width="4.5" stroke-linecap="round"/><path d="M44 58h12" stroke="#7d2415" stroke-width="2.5" stroke-linecap="round"/><path d="M38 72l12 12 12-12" fill="#F6F4EC"/>'),
      corta: ["Trunfo.", "Já contava com isto."], ganha: ["Eu conto as cartas.", "Essa já cá canta."], perde: ["Pronto, pronto.", "Isto ainda vira."] }
  ];

  /* ---------- A mesa ----------
     o: { R: regras, n: jogadores, gente: [null, { n: nome, s: retrato, corta, ganha, perde }...], lados: ["Nós", "Eles"], pausa: parar com uma janela aberta,
          saber(k): a carta que tiraste quando havia k no monte, se a mesa não a souber } */
  function monta(c, o) {
    const R = o.R, n = o.n, L = ["", "dir", "topo", "esq"], sitio = p => n === 2 ? p * 2 : p, outros = [...Array(n - 1)].map((_, i) => i + 1);
    const M = el("div", { class: "su-mesa", id: "su-mesa" }), $m = q => M.querySelector(q);
    M.innerHTML = `<svg class="su-pano" viewBox="0 0 180 180" aria-hidden="true">${vezes(4, k => `<g transform="translate(${k % 2 * 90} ${(k / 2 | 0) * 90})">${azulejoSVG(1)}</g>`)}</svg><div class="su-trunfo"></div><div class="su-conta" role="status" aria-live="off"></div><p class="su-convite" role="status" aria-live="polite"></p><p class="sr su-voz" role="log" aria-live="polite"></p><b class="su-monte" aria-hidden="true" hidden></b><button class="btn primary su-dar" type="button" hidden>Dar as cartas</button>`;
    c.board.append(M);
    const barra = document.querySelector("#v-game .topbar"), temp = new Set();
    /* m[p]: as cartas na mão de cada um, [{ c, e }], com c = "?" quando não se sabe; monte: as que se veem no monte. */
    let j = null, m = [], mesaE = {}, monte = [], indicador = null, noMonte = 0, W, H, T, B, cw, vivo = true, escolhe = null, aVez = -1, gente = [], placar = [0, 0];
    const calmo = () => !motion();
    const esp = ms => new Promise(r => { const k = setTimeout(async () => { temp.delete(k); while (vivo && o.pausa && modal.isOpen) await new Promise(q => setTimeout(q, 200)); r(); }, calmo() ? Math.min(ms, 260) : ms); temp.add(k); });
    function pessoas(l) {
      gente.forEach(d => d && d.remove()); o.gente = l;
      gente = l.map((p, i) => { if (!p || !i) return null; const d = el("div", { class: "su-pessoa su-" + L[sitio(i)] + (p.cls ? " " + p.cls : "") }, p.s + "<span>" + esc(p.n) + "</span>"); M.append(d); return d; });
      vez(aVez); if (W) mede();
    }

    const larga = () => W >= 700;
    /* Telemóvel deitado: tudo sobe para os lados do centro, e a mão fica inteira à vista em baixo. */
    const baixa = () => H < 500, k = () => Math.min(1, W / 812), alto = () => H - B - cw * 1.45 - (baixa() ? 66 : (W < 560 && !R.NA_MAO ? cw * 1.1 : 0) + (H < 700 ? 60 : 76));
    const lados = () => baixa() ? [W / 2 - 215 * k(), W / 2 + 215 * k()] : larga() ? [W / 2 - Math.min(250, W * .3), W / 2 + Math.min(250, W * .3)] : [W * .165, W * .84];
    function lugares() {
      if (baixa()) { const x = 30 + parseFloat(getComputedStyle(barra).paddingLeft), y = alto() / 2, l = { centro: [W / 2, y], 1: [W - x, y + 8], 2: [W / 2 - 125 * k(), 44], 3: [x, y + 8] }; if (n === 2) l[1] = l[2]; return l; }
      const y = T + (H - T) * .37 + 12, x = Math.max(46, W / 2 - 430), l = { centro: [W / 2, y], 1: [W - x, y - 8], 2: [W / 2, T + 46], 3: [x, y - 8] }; if (n === 2) l[1] = l[2]; return l; }
    function mede() {
      W = M.clientWidth; H = M.clientHeight; T = barra.offsetHeight; B = parseFloat(getComputedStyle(M).paddingBottom) || 0;
      cw = Math.min(W * .205, H * (baixa() ? .17 : .135), 104); M.style.setProperty("--cw", cw + "px");
      const l = lugares(), [e, d] = lados(), topo = baixa() ? 72 : T + 6; M.classList.toggle("baixa", baixa()); outros.forEach(i => { if (!gente[i]) return; gente[i].style.left = l[i][0] + "px"; gente[i].style.top = l[i][1] + "px"; });
      $m(".su-trunfo").style.cssText = "left:" + e + "px;top:" + topo + "px"; $m(".su-conta").style.cssText = "left:" + d + "px;top:" + topo + "px";
      M.style.setProperty("--alto", alto() + "px"); $m(".su-convite").style.top = alto() + "px"; $m(".su-dar").style.top = l.centro[1] - 24 + "px";
      $m(".su-monte").style.cssText = "left:" + lados()[0] + "px;top:" + (emMonte()[1] + cw * .54) + "px";
      if (j) arruma();
    }
    const poe = (e, x, y, r, z, s) => { e.style.transform = `translate(${x - cw / 2}px,${y - cw * .725}px) rotate(${r}deg) scale(${s == null ? 1 : s})`; e.style.zIndex = z; };
    function nova(c) { const x = { c, e: el("button", { class: "su-carta", type: "button", tabindex: "-1", "aria-hidden": "true" }, VERSO) }; x.e.disabled = true; x.e.onclick = () => escolhe && escolhe(x.c); M.append(x.e); return x; }
    function mostra(x) { const e = x.e; if (e.dataset.f !== x.c) { e.innerHTML = face(x.c); e.dataset.f = x.c; e.setAttribute("aria-label", nome(x.c)); e.removeAttribute("aria-hidden"); } return e; }
    const minha = c => m[0].find(x => x.c === c).e;
    const ordena = () => { if (!R.NA_MAO) j.maos[0].sort((a, b) => (a[0] === j.trunfo) - (b[0] === j.trunfo) || "ECPO".indexOf(a[0]) - "ECPO".indexOf(b[0]) || R.forca(a) - R.forca(b)); };
    const emMonte = () => [lados()[0], (baixa() ? 140 : T + 88) + cw * .48];
    /* A tua mão: em leque numa fila no PC, em duas filas no telemóvel, para tocar sem falhar. */
    function arruma() {
      const mao = j.maos[0].filter(c => m[0].some(x => x.c === c)), estreita = W < 560, filas = estreita && mao.length > 5 ? [mao.slice(0, Math.ceil(mao.length / 2)), mao.slice(Math.ceil(mao.length / 2))] : [mao];
      filas.forEach((f, q) => f.forEach((c, i) => { const k = f.length, passo = Math.min(cw * (R.NA_MAO ? 1.12 : estreita ? .94 : .9), (W - cw - 16) / Math.max(1, k - 1)), d = i - (k - 1) / 2; poe(minha(c), W / 2 + d * passo, H - B - cw * .725 - 20 - (filas.length - 1 - q) * cw * 1.1 + d * d * (estreita ? .6 : 1.1) - (estreita ? 0 : 8), d * (estreita ? .8 : 1.2), 20 + q * 10 + i); }));
      const l = lugares(); outros.forEach(p => m[p].forEach((x, i) => {
        const d = i - (m[p].length - 1) / 2, e = x.e, s = sitio(p);
        /* A carta do trunfo de quem deu fica à vista até sair. */
        if (x === indicador) { mostra(x); poe(e, ...emMonte(), -6, 2, .66); return; }
        if (s === 2) baixa() ? poe(e, l[p][0] - 54 - cw * .34 + d * 4, l[p][1] - 6, d * 5, 3 + i, .42) : larga() ? poe(e, l[p][0] + d * 5 + 62 + cw * .34, l[p][1] + 6, d * 5, 3 + i, .5) : poe(e, l[p][0] + d * 6, l[p][1] + 58 + cw * .36 + Math.abs(d) * .8, d * 3, 3 + i, .46); else poe(e, l[p][0] + (s === 1 ? 1 : -1) * 4, l[p][1] + (H < 700 ? 54 : 62) + cw * .4 + d * 3, 90 + d * 4, 3 + i, H < 700 ? .42 : .5);
      }));
      /* O monte (Bisca): a carta do trunfo atravessada por baixo, e quantas faltam. */
      const [mx, my] = emMonte(), falta = noMonte;
      monte.forEach((x, i) => poe(x.e, mx - i * 1.5, my - 6 - i * 2, 0, 3 + i, .62)); if (falta && indicador && !m.flat().includes(indicador)) poe(mostra(indicador), mx + cw * .13, my + 8, 90, 2, .62);
      $m(".su-monte").hidden = !falta; $m(".su-monte").textContent = falta;
      j.vaza.forEach((c, i) => mesaE[c] && naMesa(mesaE[c], (j.abre + i) % n, i));
    }
    const jeito = c => (c.charCodeAt(0) * 7 + c.charCodeAt(1) * 13) % 13 - 6;
    function naMesa(x, p, i) { const [cx, cy] = lugares().centro, a = cw * .56, s = sitio(p), d = [[0, a], [a, 0], [0, -a], [-a, 0]][s]; poe(mostra(x), cx + d[0], cy + d[1] + 6, jeito(x.c) + (s % 2 ? 6 : 0), 50 + i, .94); }
    function fala(p, t) { const v = p ? gente[p] : M; if (!v || !t) return; const velha = v.querySelector(":scope > .su-fala"); if (velha) velha.remove(); const f = el("div", { class: "su-fala" + (p ? "" : " minha") }); f.textContent = t; v.append(f); setTimeout(() => f.remove(), p ? 1900 : 1500); }
    const diz = (p, q) => { const g = o.gente[p]; if (g && g[q]) fala(p, acaso(g[q])); };
    const convite = t => { const e = $m(".su-convite"); if (e.textContent !== t) e.textContent = t; };
    function conta(pl) {
      if (pl) placar = pl;
      const lado = (t, k) => `<div role="group" aria-label="${t}: ${j ? j.pontos[k] : 0} pontos, ${placar[k]} jogos"><b>${j ? j.pontos[k] : 0}</b><span>${t}</span><i>${vezes(ATE, q => `<u${q < placar[k] ? ' class="on"' : ""}></u>`)}</i></div>`;
      $m(".su-conta").innerHTML = lado(o.lados[0], 0) + lado(o.lados[1], 1);
    }
    const trunfo = t => { $m(".su-trunfo").innerHTML = t ? `<svg viewBox="-44 -48 88 92" aria-hidden="true">${naipeSVG(t, 0, 0, 1, cor(t))}</svg><span>Trunfo: ${NOMES[t]}</span>` : ""; };
    const vez = p => { aVez = p; gente.forEach((d, i) => d && d.classList.toggle("vez", i === p)); };
    const limpa = () => { M.querySelectorAll(".su-carta").forEach(e => e.remove()); m = []; mesaE = {}; monte = []; indicador = null; noMonte = 0; };
    function poeMonte() {
      noMonte = j.monte.length; const alvo = Math.min(4, Math.max(0, noMonte - 1)); while (monte.length > alvo) monte.pop().e.remove(); while (monte.length < alvo) monte.push(nova("?"));
      if (!indicador && j.monte.length) { indicador = nova(j.carta); mostra(indicador); }
    }
    /* Põe a mesa como está em "jj", sem animar. */
    function repoe(jj) {
      j = jj; limpa(); ordena(); M.classList.add("su-parada"); m = j.maos.map(l => l.map(nova)); m[0].forEach(mostra); if (j.monte) poeMonte();
      if (!indicador && !j.monte) indicador = m.slice(1).flat().find(x => x.c === j.carta) || null;
      j.vaza.forEach(c => { mostra(mesaE[c] = nova(c)); }); trunfo(j.trunfo); conta(); mede(); void M.offsetWidth; requestAnimationFrame(() => M.classList.remove("su-parada"));
    }
    /* Dá as cartas de uma mão nova. */
    async function distribui(jj) {
      $m(".su-dar").hidden = true; j = jj; limpa(); ordena(); conta(); trunfo(""); convite("");
      m = j.maos.map(l => l.map(nova)); if (j.monte) poeMonte(); mede();
      const ordem = [...Array(n)].flatMap((_, k) => m[(j.quemDa + 1 + k) % n]);
      if (!calmo()) {
        ordem.forEach((x, i) => { x.e.style.transition = "none"; poe(x.e, W / 2, lugares().centro[1], i % 5, i, .8); }); void M.offsetWidth;
        ordem.forEach((x, i) => { x.e.style.transition = ""; x.e.style.transitionDelay = i * 22 + "ms"; }); for (let i = 0; i < ordem.length; i += 5) temp.add(setTimeout(() => sound.carta(.3), i * 22));
      }
      arruma(); await esp(R.NA_MAO ? 600 : 1000); if (!vivo) return; m[0].forEach(mostra); await esp(450); if (!vivo) return; ordem.forEach(x => { x.e.style.transitionDelay = ""; });
      if (!j.monte && j.quemDa) { indicador = m[j.quemDa].find(x => x.c === j.carta) || null; arruma(); }
      trunfo(j.trunfo); convite(j.quemDa ? o.gente[j.quemDa].n + " deu as cartas." : "Deste tu as cartas."); await esp(900);
    }
    /* Espera que escolhas uma carta. "desiste" (opcional) é uma promessa que interrompe a espera e devolve null. */
    async function pede(desiste) {
      const mao = j.maos[0], l = R.legais(mao, j.vaza), assiste = j.vaza.length && l.length < mao.length; vez(0);
      convite(assiste ? "É a tua vez. Assiste a " + NOMES[j.vaza[0][0]] + "." : "É a tua vez."); let c;
      if (mao.length === 1) { await esp(500); if (!vivo) return null; c = mao[0]; }
      else {
        mao.forEach(x => { const ok = l.includes(x), e = minha(x); e.disabled = !ok; e.tabIndex = ok ? 0 : -1; e.classList.toggle("nao", !ok); });
        c = await Promise.race([new Promise(r => { escolhe = r; }), desiste || new Promise(() => {})]) || null; escolhe = null; if (!vivo) return null;
        mao.forEach(x => { const e = minha(x); e.disabled = true; e.tabIndex = -1; e.classList.remove("nao"); });
      }
      if (c) vibrate(8); convite(""); return c;
    }
    /* Uma carta jogada por quem tem a vez: vai para a mesa e, se fechar a vaza, segue para quem a levou. */
    async function jogada(c, gravar) {
      const p = R.vez(j), i = j.vaza.length, naipe = i && j.vaza[0][0], quem = [...Array(i + 1)].map((_, k) => (j.abre + k) % n), vaza = [...j.vaza, c], ganhava = i ? R.ganha(j.vaza, j.trunfo) : 0;
      let k = m[p].findIndex(x => x.c === c); if (k < 0) k = m[p].findIndex(x => x.c === "?"); const x = m[p].splice(k, 1)[0]; x.c = c; if (x === indicador) indicador = null; mesaE[c] = x;
      if (p) $m(".su-voz").textContent = o.gente[p].n + ": " + nome(c) + "."; /* para quem ouve o ecrã */
      const r = R.joga(j, c), t = r && r.tiradas || [];
      if (gravar) gravar(); sound.carta();
      /* As cartas tiradas do monte já estão em j, mas só aparecem na mão depois de a vaza sair da mesa. */
      naMesa(x, p, i); arruma(); vaza.forEach((y, k) => naMesa(mesaE[y], quem[k], k));
      if (p && naipe && c[0] === j.trunfo && naipe !== j.trunfo && R.ganha(vaza, j.trunfo) === i && i !== ganhava && Math.random() < .75) diz(p, "corta");
      if (!r) return;
      await esp(1050); if (!vivo) return;
      const alvo = r.quem ? lugares()[r.quem] : [W / 2, H + 80]; vaza.forEach(y => { const e = mesaE[y].e; delete mesaE[y]; poe(e, alvo[0], alvo[1], 0, 1, .3); e.style.opacity = 0; setTimeout(() => e.remove(), 600); }); sound.carta(.3); conta();
      const alegre = r.quem || (n === 4 ? 2 : 0), triste = n === 2 ? (r.quem ? 0 : 1) : r.quem % 2 ? 2 : Math.random() < .5 ? 1 : 3;
      if (r.pontos >= 14) { if (alegre) diz(alegre, "ganha"); if (triste && triste !== r.quem && Math.random() < .4) diz(triste, "perde"); }
      await esp(t.length ? 260 : 420); if (!vivo) return;
      if (t.length) {
        /* Com amigos, a carta que tiraste só o servidor a diz ("saber"): sem ela, a mesa refaz-se a seguir. */
        const ja = j.monte.length + t.length;
        for (const [k, y] of t.entries()) if (y.q === 0 && y.c === "?") { const c = await o.saber(ja - k); if (!vivo || !c) return; y.c = c; j.maos[0].splice(j.maos[0].indexOf("?"), 1, c); }
        const [mx, my] = emMonte();
        for (const y of t) {
          let z; if (y.c === j.carta && indicador) z = indicador; else { z = nova(y.c); z.e.style.transition = "none"; poe(z.e, mx, my - 8, 0, 9, .62); void z.e.offsetWidth; z.e.style.transition = ""; }
          m[y.q].push(z); if (y.q === 0) mostra(z);
        }
        poeMonte(); arruma(); if (indicador && !j.monte.length) { const z = indicador; await esp(700); if (!vivo) return; indicador = null; if (!m[0].includes(z)) { z.e.innerHTML = VERSO; delete z.e.dataset.f; } arruma(); } else await esp(320);
      }
    }
    function botao(t, f) { const b = $m(".su-dar"); b.hidden = !t; b.textContent = t || ""; b.onclick = f || null; }

    addEventListener("resize", mede); pessoas(o.gente); mede(); conta();
    return {
      M, pessoas, repoe, distribui, pede, jogada, convite, conta, vez, fala, esp, botao, trunfo, mede, limpa() { limpa(); j = null; trunfo(""); $m(".su-monte").hidden = true; placar = [0, 0]; conta(); }, vivo: () => vivo,
      fim() { vivo = false; temp.forEach(clearTimeout); removeEventListener("resize", mede); M.remove(); }
    };
  }
  /* Janela do fim de uma mão. pts e placar: [nós, eles]; vazas: as da equipa que ganhou. */
  function resultado(R, n, pts, vazas, placar, extra, acoes) {
    const [a, b] = pts, nos = a > b, v = R.valor(Math.max(a, b), vazas, n), partida = Math.max(...placar) >= ATE, ganhei = placar[0] >= ATE, um = n === 2;
    if (partida && ganhei) { sound.win(); Sala.fx.confetti(); } else if (nos) sound.line();
    const linhas = [["Jogos ganhos", (um ? "tu " : "nós ") + placar[0] + (um ? ", adversário " : ", eles ") + placar[1]], ...extra];
    modal.open({
      title: partida ? ganhei ? "A partida é " + (um ? "tua" : "nossa") : um ? "Perdeste a partida" : "A partida é deles" : a === b ? "Empate a 60" : nos ? um ? "Ganhaste a mão" : "Ganhámos a mão" : um ? "Perdeste a mão" : "Ganharam eles",
      body: '<div class="result"><div class="big">' + a + "<small>a</small> " + b + "</div><p>" + (v === 4 ? "As vazas todas: valem quatro jogos." : v === 2 ? "Mais de 90 pontos: vale dois jogos." : a === b ? "Ninguém ganha jogos nesta mão." : "Mais de 60 pontos: vale um jogo.") + '</p><div class="breakdown">' + linhas.map(x => "<div><span>" + x[0] + "</span><span>" + x[1] + "</span></div>").join("") + "</div></div>",
      actions: acoes(partida)
    });
  }
  const lados = n => n === 2 ? ["Tu", "Rival"] : ["Nós", "Eles"];

  /* ---------- Sozinho, contra o computador ----------
     S: { placar: [nós, eles], quemDa, j: a mão, fim: a mão acabou e já se contou, tempo: segundos da partida }, em sde:<jogo>. */
  function sozinho({ id, R, n, diff, origem, mesa: desenho, dar }) {
    /* O Dominó traz a sua mesa e a sua janela de resultado (js/mesa-domino.js). */
    const { ate, terminou } = SalaLogica.mesa, ATE = ate(R), D = desenho || { monta, resultado }, DAR = dar || "Dar as cartas";
    let S = null, mesa = null, N = n || 4;
    function load() {
      const d = store.get(id, null); S = d && Array.isArray(d.placar) && (!d.j || R.valida(d.j)) ? d : null;
      if (!S) novo(n || origem || 2); N = n || (S.j ? S.j.maos.length : S.n) || 2;
    }
    function novo(q) { N = q; S = { placar: [0, 0], quemDa: Math.random() * q | 0, j: null, fim: false, tempo: 0, n: q }; }
    const save = () => { if (S) store.set(id, S); }, dif = () => diff(N), partidas = () => ST.get(id, dif());
    function mount(c) {
      load(); const quem = N === 2 ? [null, GENTE[3]] : GENTE, eu = mesa = D.monta(c, { R, n: N, gente: quem, lados: lados(N), pausa: true }), vivo = () => mesa === eu && eu.vivo(); eu.conta(S.placar);
      async function mao() { S.quemDa = R.seguinte ? S.j ? R.seguinte(S.j) : -1 : (S.quemDa + 1) % N; S.j = R.dar(S.quemDa, Math.random, N); S.fim = false; save(); await eu.distribui(S.j); if (vivo()) corre(); }
      async function corre() {
        while (vivo() && !terminou(R, S.j)) {
          const p = R.vez(S.j); let x;
          if (p === 0) x = await eu.pede(); else { eu.vez(p); eu.convite(""); const t0 = performance.now(); await eu.esp(30); if (!vivo()) return; x = R.pensa(S.j); await eu.esp(Math.max(0, 620 - (performance.now() - t0))); }
          if (!vivo() || !x) return; await eu.jogada(x, save);
        }
        if (vivo()) acaba();
      }
      /* Fim da mão: contam-se os pontos uma só vez, mesmo que se saia da mesa com a janela aberta. */
      async function acaba() {
        eu.vez(-1); eu.convite(""); const [a, b] = S.j.pontos, nos = a > b, vz = S.j.vazas[nos ? 0 : 1], v = R.valor(Math.max(a, b), vz, N);
        if (!S.fim) { S.fim = true; if (v) S.placar[nos ? 0 : 1] += v; if (Math.max(...S.placar) >= ATE) ST.record(id, dif(), { won: S.placar[0] >= ATE, time: S.tempo }); save(); }
        const placar = S.placar.slice(), j = S.j; if (eu.fecho) { await eu.fecho(j); if (!vivo()) return; }
        eu.conta(placar); const partida = Math.max(...placar) >= ATE, s = partidas(); pede(partida);
        D.resultado(R, N, [a, b], vz, placar, partida && s ? [["Partidas ganhas", fmtNum(s.won) + " de " + fmtNum(s.played)]] : [], q => [{ label: "Ver a mesa" }, { label: q ? "Nova partida" : "Dar outra vez", primary: true, onClick: () => { setTimeout(segue, 0); } }], j, quem.map(x => x && x.n));
      }
      const pede = partida => eu.botao(partida ? "Nova partida" : DAR, segue);
      function segue() { if (!vivo()) return; if (Math.max(...S.placar) >= ATE) { S.placar = [0, 0]; S.tempo = 0; S.j = null; eu.conta(S.placar); } mao(); }
      /* Retomar: a mesa fica como estava; se a mão já acabou, espera-se por quem dá. */
      if (!S.j) mao(); else if (S.fim) { eu.fecho ? eu.repoe(S.j) : eu.trunfo(S.j.trunfo); pede(Math.max(...S.placar) >= ATE); } else { eu.repoe(S.j); corre(); }
    }
    return {
      mount, save, esquece() { S = null; }, unmount() { if (mesa) mesa.fim(); mesa = null; save(); }, tick() { if (S && S.j && !S.fim) S.tempo++; },
      jogadores: () => N, troca(q) { novo(q); save(); },
      meta(difs) {
        if (!S) load(); const out = [], p = S.placar, g = difs.reduce((s, d) => { const x = ST.get(id, d); return x ? [s[0] + x.played, s[1] + x.won] : s; }, [0, 0]);
        if (S.j && !(S.fim && Math.max(...p) >= ATE)) out.push({ text: "A meio · " + p[0] + " a " + p[1], cls: "blue" });
        if (g[0]) out.push({ text: fmtNum(g[1]) + (g[1] === 1 ? " partida ganha" : " partidas ganhas") }); return out;
      }
    };
  }

  Sala.mesa = { monta, sozinho, resultado, lados, GENTE, ATE, NOMES };
})();
