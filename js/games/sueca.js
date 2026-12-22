/* Sala de Espera — Sueca: a mesa, com a Dona Graça por parceira contra o Zé Manel e o Avelino.
   Regras e adversários em js/logic/sueca.js. A partida (até quatro jogos) fica guardada carta a carta. */
(function () {
  "use strict";
  const { el, fmtNum, store, sound, vibrate, motion, modal, stats: ST, azulejoSVG, naipeSVG } = Sala, R = SalaLogica.sueca;
  const KEY = "sueca", ATE = 4;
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
    { n: "Zé Manel", l: "dir", s: retrato("#E9AE2B", "#17513F", rosto("#d99b6c") + '<path d="M27 37q0-22 25-22 22 1 23 17l8 5-32 1z" fill="#101B36"/><path d="M37 54q13-9 26 0-5 6-13 3-8 3-13-3z" fill="#3a2415"/><path d="M43 44h.1M58 44h.1" stroke="#101B36" stroke-width="4.5" stroke-linecap="round"/>'),
      corta: ["Toma lá um trunfo.", "Cortei!", "Essa é minha."], ganha: ["Venham eles.", "Que beleza."], perde: ["Está mal baralhado.", "Hum."] },
    { n: "Dona Graça", l: "topo", s: retrato("#E9A797", "#1E4FA3", '<circle cx="50" cy="14" r="12" fill="#d9dce4"/><path d="M27 52q-6-34 23-35 29 1 23 35z" fill="#d9dce4"/>' + rosto("#f0c9a4") + '<path d="M31 38q6-16 19-15 13-1 19 15-19-10-38 0z" fill="#d9dce4"/><g fill="#fff8" stroke="#101B36" stroke-width="2.2"><circle cx="41" cy="45" r="7"/><circle cx="59" cy="45" r="7"/><path d="M48 45h4"/></g><path d="M41 45h.1M59 45h.1" stroke="#101B36" stroke-width="4" stroke-linecap="round"/><path d="M43 57q7 5 14 0" stroke="#C2452D" stroke-width="2.5" fill="none"/><circle cx="30" cy="54" r="2.5" fill="#E9AE2B"/><circle cx="70" cy="54" r="2.5" fill="#E9AE2B"/>'),
      corta: ["Com licença, corto.", "Esta é nossa."], ganha: ["Ora bem!", "Assim é que é.", "Bem jogado!"], perde: ["Deixa lá.", "Para a próxima."] },
    { n: "Avelino", l: "esq", s: retrato("#1E4FA3", "#C2452D", rosto("#e6b48c") + '<path d="M31 42q-3-9 3-15M69 42q3-9-3-15" stroke="#e8e2d2" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M36 40l10-2M54 38l10 2" stroke="#e8e2d2" stroke-width="4" stroke-linecap="round"/><path d="M43 46h.1M58 46h.1" stroke="#101B36" stroke-width="4.5" stroke-linecap="round"/><path d="M44 58h12" stroke="#7d2415" stroke-width="2.5" stroke-linecap="round"/><path d="M38 72l12 12 12-12" fill="#F6F4EC"/>'),
      corta: ["Trunfo.", "Já contava com isto."], ganha: ["Eu conto as cartas.", "Essa já cá canta."], perde: ["Pronto, pronto.", "Isto ainda vira."] }
  ];

  /* ---------- Estado ----------
     S: { placar: [nós, eles], quemDa, j: a mão, fim: a mão acabou e já se contou, tempo: segundos da partida } */
  let S = null, mesa = null;
  function load() {
    const d = store.get(KEY, null);
    S = d && Array.isArray(d.placar) && (!d.j || R.valida(d.j)) ? d : { placar: [0, 0], quemDa: Math.random() * 4 | 0, j: null, fim: false, tempo: 0 };
  }
  const save = () => { if (S) store.set(KEY, S); };
  const partidas = () => ST.get("sueca", "partida");

  /* ---------- A mesa ---------- */
  function mount(c) {
    load();
    const M = el("div", { class: "su-mesa", id: "su-mesa" }), $m = q => M.querySelector(q);
    M.innerHTML = `<svg class="su-pano" viewBox="0 0 180 180" aria-hidden="true">${vezes(4, k => `<g transform="translate(${k % 2 * 90} ${(k / 2 | 0) * 90})">${azulejoSVG(1)}</g>`)}</svg><div class="su-trunfo"></div><div class="su-conta" role="status" aria-live="off"></div><p class="su-convite" role="status" aria-live="polite"></p><p class="sr su-voz" role="log" aria-live="polite"></p><button class="btn primary su-dar" type="button" hidden>Dar as cartas</button>`;
    c.board.append(M);
    const barra = document.querySelector("#v-game .topbar"), temp = new Set(), cartas = {};
    let j = S.j, W, H, T, B, cw, vivo = true, escolhe = null;
    const calmo = () => !motion();
    const esp = ms => new Promise(r => { const k = setTimeout(async () => { temp.delete(k); while (vivo && modal.isOpen) await new Promise(q => setTimeout(q, 200)); r(); }, calmo() ? Math.min(ms, 260) : ms); temp.add(k); });
    const gente = GENTE.map(p => { if (!p) return null; const d = el("div", { class: "su-pessoa su-" + p.l }, p.s + "<span>" + p.n + "</span>"); M.append(d); return d; });

    const larga = () => W >= 700;
    const lados = () => larga() ? [W / 2 - Math.min(250, W * .3), W / 2 + Math.min(250, W * .3)] : [W * .165, W * .84];
    function lugares() { const y = T + (H - T) * .37 + 12, x = Math.max(46, W / 2 - 430); return { centro: [W / 2, y], 1: [W - x, y - 8], 2: [W / 2, T + 46], 3: [x, y - 8] }; }
    function mede() {
      W = M.clientWidth; H = M.clientHeight; T = barra.offsetHeight; B = parseFloat(getComputedStyle(M).paddingBottom) || 0;
      cw = Math.min(W * .205, H * .135, 104); M.style.setProperty("--cw", cw + "px");
      const l = lugares(), [e, d] = lados(); [1, 2, 3].forEach(i => { gente[i].style.left = l[i][0] + "px"; gente[i].style.top = l[i][1] + "px"; });
      $m(".su-trunfo").style.cssText = "left:" + e + "px;top:" + (T + 6) + "px"; $m(".su-conta").style.cssText = "left:" + d + "px;top:" + (T + 6) + "px";
      $m(".su-convite").style.top = H - B - cw * 1.45 - (W < 560 ? cw * 1.1 : 0) - (H < 700 ? 60 : 76) + "px"; $m(".su-dar").style.top = l.centro[1] - 24 + "px";
      if (j) arruma();
    }
    const poe = (e, x, y, r, z, s) => { e.style.transform = `translate(${x - cw / 2}px,${y - cw * .725}px) rotate(${r}deg) scale(${s == null ? 1 : s})`; e.style.zIndex = z; };
    function carta(c) {
      if (!cartas[c]) { const b = el("button", { class: "su-carta", type: "button", tabindex: "-1", "aria-hidden": "true" }, VERSO); b.disabled = true; b.onclick = () => escolhe && escolhe(c); cartas[c] = b; M.append(b); }
      return cartas[c];
    }
    function mostra(c) { const e = carta(c); if (!e.dataset.f) { e.innerHTML = face(c); e.dataset.f = 1; e.setAttribute("aria-label", nome(c)); e.removeAttribute("aria-hidden"); } return e; }
    const ordena = m => m.sort((a, b) => (a[0] === j.trunfo) - (b[0] === j.trunfo) || "ECPO".indexOf(a[0]) - "ECPO".indexOf(b[0]) || R.forca(a) - R.forca(b));
    /* A tua mão: em leque numa fila no PC, em duas filas no telemóvel, para tocar sem falhar. */
    function arruma() {
      const m = j.maos[0], estreita = W < 560, filas = estreita && m.length > 5 ? [m.slice(0, Math.ceil(m.length / 2)), m.slice(Math.ceil(m.length / 2))] : [m];
      filas.forEach((f, q) => f.forEach((c, i) => { const n = f.length, passo = Math.min(cw * (estreita ? .94 : .9), (W - cw - 16) / Math.max(1, n - 1)), d = i - (n - 1) / 2; poe(carta(c), W / 2 + d * passo, H - B - cw * .725 - 20 - (filas.length - 1 - q) * cw * 1.1 + d * d * (estreita ? .6 : 1.1) - (estreita ? 0 : 8), d * (estreita ? .8 : 1.2), 20 + q * 10 + i); }));
      const l = lugares(); [1, 2, 3].forEach(p => j.maos[p].forEach((c, i) => {
        const d = i - (j.maos[p].length - 1) / 2, e = carta(c);
        if (p === 2) larga() ? poe(e, l[2][0] + d * 5 + 62 + cw * .34, l[2][1] + 6, d * 5, 3 + i, .5) : poe(e, l[2][0] + d * 6, l[2][1] + 58 + cw * .36 + Math.abs(d) * .8, d * 3, 3 + i, .46); else poe(e, l[p][0] + (p === 1 ? 1 : -1) * 4, l[p][1] + (H < 700 ? 54 : 62) + cw * .4 + d * 3, 90 + d * 4, 3 + i, H < 700 ? .42 : .5);
      }));
      /* A carta do trunfo de quem deu fica à vista até sair. */
      if (!j.saidas.includes(j.carta) && j.quemDa) { mostra(j.carta); poe(carta(j.carta), lados()[0], T + 88 + cw * .48, -6, 2, .66); }
      j.vaza.forEach((c, i) => naMesa(c, (j.abre + i) % 4, i));
    }
    const jeito = c => (c.charCodeAt(0) * 7 + c.charCodeAt(1) * 13) % 13 - 6;
    function naMesa(c, p, i) { const [x, y] = lugares().centro, a = cw * .56, o = [[0, a], [a, 0], [0, -a], [-a, 0]][p]; poe(mostra(c), x + o[0], y + o[1] + 6, jeito(c) + (p % 2 ? 6 : 0), 50 + i, .94); }
    function fala(p, t) { const v = gente[p]; if (!v) return; const velha = v.querySelector(".su-fala"); if (velha) velha.remove(); const f = el("div", { class: "su-fala" }); f.textContent = t; v.append(f); setTimeout(() => f.remove(), 1900); }
    const convite = t => { $m(".su-convite").textContent = t; };
    function conta() {
      const lado = (t, k) => `<div aria-label="${t}: ${j ? j.pontos[k] : 0} pontos, ${S.placar[k]} jogos"><b>${j ? j.pontos[k] : 0}</b><span>${t}</span><i>${vezes(ATE, n => `<u${n < S.placar[k] ? ' class="on"' : ""}></u>`)}</i></div>`;
      $m(".su-conta").innerHTML = lado("Nós", 0) + lado("Eles", 1);
    }
    const trunfo = () => { $m(".su-trunfo").innerHTML = j ? `<svg viewBox="-44 -48 88 92" aria-hidden="true">${naipeSVG(j.trunfo, 0, 0, 1, cor(j.trunfo))}</svg><span>Trunfo: ${NOMES[j.trunfo]}</span>` : ""; };
    const limpa = () => { Object.values(cartas).forEach(e => e.remove()); for (const c in cartas) delete cartas[c]; };

    async function mao() {
      $m(".su-dar").hidden = true; limpa(); S.quemDa = (S.quemDa + 1) % 4; S.j = j = R.dar(S.quemDa, Math.random); S.fim = false; ordena(j.maos[0]); save(); conta(); $m(".su-trunfo").innerHTML = ""; mede();
      const ordem = [0, 1, 2, 3].flatMap(k => j.maos[(j.quemDa + 1 + k) % 4]);
      if (!calmo()) {
        ordem.forEach((c, i) => { const e = carta(c); e.style.transition = "none"; poe(e, W / 2, lugares().centro[1], i % 5, i, .8); }); void M.offsetWidth;
        ordem.forEach((c, i) => { const e = carta(c); e.style.transition = ""; e.style.transitionDelay = i * 22 + "ms"; }); for (let i = 0; i < 40; i += 5) temp.add(setTimeout(() => sound.carta(.3), i * 22));
      }
      arruma(); await esp(1000); if (!vivo) return; j.maos[0].forEach(mostra); await esp(450); if (!vivo) return; ordem.forEach(c => { carta(c).style.transitionDelay = ""; });
      trunfo(); convite(j.quemDa ? GENTE[j.quemDa].n + " deu as cartas." : "Deste tu as cartas."); await esp(900); if (vivo) corre();
    }
    async function corre() { while (vivo && j.saidas.length < 40) await jogada(); if (vivo) acaba(); }
    async function jogada() {
      const p = R.vez(j), minha = j.maos[0]; gente.forEach((d, i) => d && d.classList.toggle("vez", i === p)); let c;
      if (p === 0) {
        const l = R.legais(minha, j.vaza), assiste = j.vaza.length && l.length < minha.length;
        convite(assiste ? "É a tua vez. Assiste a " + NOMES[j.vaza[0][0]] + "." : "É a tua vez.");
        if (minha.length === 1) { await esp(500); if (!vivo) return; c = minha[0]; }
        else {
          minha.forEach(x => { const ok = l.includes(x), e = carta(x); e.disabled = !ok; e.tabIndex = ok ? 0 : -1; e.classList.toggle("nao", !ok); });
          c = await new Promise(r => { escolhe = r; }); escolhe = null;
          minha.forEach(x => { const e = carta(x); e.disabled = true; e.tabIndex = -1; e.classList.remove("nao"); });
        }
        vibrate(8); convite("");
      } else { convite(""); const t0 = performance.now(); await esp(30); if (!vivo) return; c = R.pensa(j); await esp(Math.max(0, 620 - (performance.now() - t0))); }
      if (!vivo) return;
      const i = j.vaza.length, naipe = i && j.vaza[0][0], quem = [...Array(i + 1)].map((_, k) => (j.abre + k) % 4), vaza = [...j.vaza, c], ganhava = i ? R.ganha(j.vaza, j.trunfo) : 0;
      if (p) $m(".su-voz").textContent = GENTE[p].n + ": " + nome(c) + "."; /* para quem ouve o ecrã */
      const r = R.joga(j, c); save(); sound.carta(); naMesa(c, p, i); arruma(); vaza.forEach((x, k) => naMesa(x, quem[k], k));
      if (p && naipe && c[0] === j.trunfo && naipe !== j.trunfo && R.ganha(vaza, j.trunfo) === i && i !== ganhava && Math.random() < .75) fala(p, acaso(GENTE[p].corta));
      if (!r) return;
      await esp(1050); if (!vivo) return;
      const alvo = r.quem ? lugares()[r.quem] : [W / 2, H + 80]; vaza.forEach(x => { const e = carta(x); poe(e, alvo[0], alvo[1], 0, 1, .3); e.style.opacity = 0; }); sound.carta(.3); conta();
      if (r.pontos >= 14) { fala(r.quem || 2, acaso(GENTE[r.quem || 2].ganha)); const triste = r.quem % 2 ? 2 : Math.random() < .5 ? 1 : 3; if (triste !== r.quem && Math.random() < .4) fala(triste, acaso(GENTE[triste].perde)); }
      await esp(420);
    }
    /* Fim da mão: contam-se os pontos uma só vez, mesmo que se saia da mesa com a janela aberta. */
    function acaba() {
      gente.forEach(d => d && d.classList.remove("vez")); convite("");
      const [a, b] = j.pontos, nos = a > b, v = R.valor(Math.max(a, b), j.vazas[nos ? 0 : 1]);
      if (!S.fim) { S.fim = true; if (v) S.placar[nos ? 0 : 1] += v; if (Math.max(...S.placar) >= ATE) ST.record("sueca", "partida", { won: S.placar[0] >= ATE, time: S.tempo }); save(); }
      conta(); const p = S.placar, partida = Math.max(...p) >= ATE, ganhei = p[0] >= ATE;
      if (partida && ganhei) { sound.win(); Sala.fx.confetti(); } else if (nos) sound.line();
      pede(partida); const s = partidas();
      const linhas = [["Jogos ganhos", "nós " + p[0] + ", eles " + p[1]]]; if (partida && s) linhas.push(["Partidas ganhas", fmtNum(s.won) + " de " + fmtNum(s.played)]);
      modal.open({
        title: partida ? ganhei ? "A partida é nossa" : "A partida é deles" : a === b ? "Empate a 60" : nos ? "Ganhámos a mão" : "Ganharam eles",
        body: '<div class="result"><div class="big">' + a + "<small>a</small> " + b + "</div><p>" + (v === 4 ? "As vazas todas: valem quatro jogos." : v === 2 ? "Mais de 90 pontos: vale dois jogos." : a === b ? "Ninguém ganha jogos nesta mão." : "Mais de 60 pontos: vale um jogo.") + '</p><div class="breakdown">' + linhas.map(x => "<div><span>" + x[0] + "</span><span>" + x[1] + "</span></div>").join("") + "</div></div>",
        actions: [{ label: "Ver a mesa" }, { label: partida ? "Nova partida" : "Dar outra vez", primary: true, onClick: () => { setTimeout(segue, 0); } }]
      });
    }
    function pede(partida) { const b = $m(".su-dar"); b.textContent = partida ? "Nova partida" : "Dar as cartas"; b.hidden = false; }
    function segue() { if (!vivo) return; if (Math.max(...S.placar) >= ATE) { S.placar = [0, 0]; S.tempo = 0; } mao(); }
    $m(".su-dar").onclick = segue;

    addEventListener("resize", mede); mede(); conta();
    mesa = { fim() { vivo = false; temp.forEach(clearTimeout); removeEventListener("resize", mede); } };
    /* Retomar: a mesa fica como estava; se a mão já acabou, espera-se por quem dá. */
    if (!j) mao();
    else if (S.fim) { conta(); trunfo(); pede(Math.max(...S.placar) >= ATE); }
    else { M.classList.add("su-parada"); j.maos[0].forEach(mostra); trunfo(); arruma(); void M.offsetWidth; requestAnimationFrame(() => M.classList.remove("su-parada")); corre(); }
  }
  function unmount() { if (mesa) mesa.fim(); mesa = null; save(); }
  function tick() { if (S && S.j && !S.fim) S.tempo++; }

  function help() {
    return "<h4>Objetivo</h4><p>És tu e a Dona Graça contra o Zé Manel e o Avelino. Cada mão vale 120 pontos: ganha a equipa que fizer mais de 60. A partida é da primeira a chegar a quatro jogos.</p>" +
      "<h4>Como se joga</h4><ul><li>Dez cartas para cada um. A carta que ficou à vista diz qual é o trunfo.</li><li>Começa quem está à direita de quem deu, e a vez passa sempre para a direita.</li><li><b>Assistir é obrigatório:</b> se tens cartas do naipe que saiu, tens de jogar uma delas. Só ficam claras as que podes jogar.</li><li>Se não tens, podes cortar com um trunfo ou jogar outra qualquer.</li><li>Leva a vaza a carta mais alta do naipe que saiu, ou o trunfo mais alto. Quem a leva, joga a seguir.</li></ul>" +
      "<h4>Quanto valem as cartas</h4><ul><li>Da mais forte para a mais fraca: Ás, 7, Rei, Valete, Dama, 6, 5, 4, 3, 2.</li><li>Ás 11 pontos, 7 (a manilha) 10, Rei 4, Valete 3, Dama 2. As outras não valem nada.</li></ul>" +
      "<h4>Jogos</h4><ul><li>Mais de 60 pontos: um jogo. Mais de 90: dois. As vazas todas: quatro.</li><li>Com 60 a 60, ninguém ganha a mão.</li></ul>" +
      "<h4>Adversários</h4><p>Jogam só com o que veem: a mão deles e as cartas que já saíram. Ninguém espreita a tua.</p>" +
      "<p>Podes sair a meio: a mesa fica como a deixaste.</p>";
  }

  Sala.registerGame({
    id: "sueca", name: "Sueca", ready: true, noRank: true, soStats: true, diffs: [{ id: "partida", label: "Partidas" }],
    desc: "A pares, contra o Zé Manel e o Avelino.",
    art: '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="#17563F"/>' + naipeSVG("E", 12, 18, .22, "#F6F4EC") + naipeSVG("C", 25, 18, .22, "#E9AE2B") + "</svg>",
    meta() {
      if (!S) load(); const out = [], p = S.placar, s = partidas();
      if (S.j && !(S.fim && Math.max(...p) >= ATE)) out.push({ text: "A meio · " + p[0] + " a " + p[1], cls: "blue" });
      if (s && s.played) out.push({ text: fmtNum(s.won) + (s.won === 1 ? " partida ganha" : " partidas ganhas") });
      return out;
    },
    help, mount, unmount, tick, save
  });
})();
