/* Sala de Espera — Minas */
(function () {
  "use strict";
  const { el, esc, fmtTime, fmtNum, shuffle, clamp, store, sound, vibrate, motion, fx, toast, modal, ranking, ui, finish, daily, stats: ST } = Sala;
  const DAILY_DIFF = "medium"; /* o desafio do dia é sempre um Médio (16×16, 40 minas) */

  const DIFFS = [{ id: "beginner", label: "Iniciante" }, { id: "easy", label: "Fácil" }, { id: "medium", label: "Médio" }, { id: "hard", label: "Difícil" }, { id: "extreme", label: "Extremo" }];
  /* Tabuleiros, minas pela semente e pontuação em js/logic/minas.js (o servidor usa o mesmo código, Fase 8). */
  const LM = SalaLogica.minas, { CFG, BASE, PAR } = LM;
  const TOUCH_CS = 34; /* tamanho confortável para o dedo, com a lupa ligada */
  const FLAG = '<svg viewBox="0 0 20 20"><path d="M5.5 2.5v15" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/><path d="M6.5 3h9.5l-2.6 3.8L16 10.6H6.5z" fill="var(--yellow)" stroke="var(--ink)" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  const MINE = '<svg viewBox="0 0 20 20"><path d="M10 1.5v17M1.5 10h17M4 4l12 12M16 4L4 16" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="10" r="5.6" fill="var(--ink)"/><circle cx="8.2" cy="8.2" r="1.5" fill="var(--surface)"/></svg>';

  let M = null, els = null, cur = -1, kbd = false, lp = null, lpFired = false, lpCancel = false, hold = null, holdUi = null, lastTouch = 0, isDaily = false, duelD = null;
  const KEY = () => duelD ? "minas:duelo" : isDaily ? "minas:dia" : "minas";

  /* ---------- Estado ---------- */
  function fresh(diff) {
    const c = CFG[diff];
    /* Ecrã estreito e ao alto: o tabuleiro grande roda para caber sem arrastar para o lado. */
    const narrow = innerWidth < 700 && innerHeight > innerWidth;
    const rot = c.w > c.h && narrow;
    const w = rot ? c.h : c.w, h = rot ? c.w : c.h, n = w * h;
    return { diff, w, h, rot, seed: Sala.duel.newSeed(), m: c.m, mine: null, num: null, open: Array(n).fill(0), flag: Array(n).fill(0), state: "ready", time: 0, boom: -1, flagMode: false, log: [] };
  }
  function load() {
    const d = store.get(KEY(), null);
    if (duelD) { if (d && d.bid === duelD.bid && d.open) { M = d; return true; } return false; }
    if (isDaily) { if (d && d.daily === daily.today() && d.open) { M = d; return true; } return false; }
    if (d && d.state === "play" && d.open && d.open.length === d.w * d.h) { M = d; return true; }
    return false;
  }
  /* O desafio do dia fica guardado até ao fim do dia (também acabado, para se ver o tabuleiro). */
  const save = () => { if (isDaily || duelD) { if (M) store.set(KEY(), M); return; } if (M && M.state === "play") store.set("minas", M); else store.del("minas"); };
  const lastDiff = () => store.get("minasDiff", "medium");

  function newGame(diff, practice) {
    const keepMode = M ? M.flagMode : false;
    if (duelD) {
      M = duelBoard(duelD);
    } else if (isDaily) {
      M = dailyBoard(); if (practice) M.practice = true;
    } else {
      M = fresh(diff || (M && M.diff) || lastDiff());
      store.set("minasDiff", M.diff);
    }
    M.flagMode = keepMode;
    save(); cur = -1;
    if (els) { buildGrid(); msg(isDaily ? dailyMsg() : ""); syncDiff(); render(); toStart(); }
  }
  /* Com a lupa, o tabuleiro desliza: no desafio, mostra logo a zona já aberta. */
  function toStart() {
    if (!els || M.start == null || M.state !== "ready") return;
    requestAnimationFrame(() => {
      if (!els) return; /* entretanto saiu-se do jogo */
      const sc = els.board.querySelector(".mscroll"), c = document.getElementById("m-grid").children[M.start];
      if (!sc || !c) return;
      const a = sc.getBoundingClientRect(), b = c.getBoundingClientRect();
      sc.scrollLeft += b.left - a.left - (a.width - b.width) / 2;
      sc.scrollTop += b.top - a.top - (a.height - b.height) / 2;
    });
  }
  /* Desafio do dia: minas postas pela semente e uma zona já aberta, igual para toda a gente
     (sem isto, a primeira casa escolhida mudaria o tabuleiro). Sem rodar, porque é quadrado. */
  function dailyBoard() {
    const ds = daily.today(), D = LM.diario(ds);
    return { diff: D.diff, daily: ds, w: D.w, h: D.h, m: D.m, mine: D.mine, num: D.num, open: D.open, flag: Array(D.w * D.h).fill(0), state: "ready", time: 0, boom: -1, flagMode: false, start: D.start, log: [] };
  }
  /* Duelo: as minas saem da semente e da primeira casa de quem desafiou, e essa zona já vem aberta.
     O tabuleiro é guardado "deitado" (como no PC); no telemóvel ao alto aparece transposto, que é o mesmo campo. */
  function duelBoard(D) {
    const [seed, first] = D.b.split(".");
    const B = fresh(D.d), prev = M; M = B;
    B.seed = seed; B.bid = D.bid;
    plant(toDisp(+first));
    const q = [toDisp(+first)];
    while (q.length) { const x = q.shift(); if (B.open[x]) continue; B.open[x] = 1; if (!B.num[x]) for (const j of nb(x)) if (!B.open[j]) q.push(j); }
    B.start = toDisp(+first);
    M = prev;
    return B;
  }
  const dailyMsg = () => {
    const r = daily.result("minas");
    if (M && M.practice && M.state !== "won" && M.state !== "over") return "Repetição: esta não conta.";
    if (r) return r.won ? "Desafio feito: " + fmtNum(r.score) + " pontos em " + fmtTime(r.time) + "." : "Desafio de hoje: rebentou ao fim de " + fmtTime(r.time) + ". Amanhã há outro.";
    return M && M.state === "ready" ? "Começa a partir da zona já aberta." : "";
  };
  function askNew(diff) {
    if (!M || M.state !== "play") return newGame(diff);
    modal.open({
      title: "Começar outro jogo?",
      body: "<p>O tabuleiro atual fica sem efeito e não conta para o ranking.</p>",
      actions: [{ label: "Continuar este", onClick: () => syncDiff() }, { label: "Novo jogo", primary: true, onClick: () => { ST.record("minas", M.diff, { won: false, time: M.time }); newGame(diff); } }],
      onClose: syncDiff
    });
  }

  /* Casas no tabuleiro "deitado" (canónico) e no que aparece no ecrã (transposto se rodou). */
  const CW = () => CFG[M.diff].w;
  const toDisp = ci => M.rot ? (ci % CW()) * M.w + ((ci / CW()) | 0) : ci;
  const toCanon = di => M.rot ? (di % M.w) * CW() + ((di / M.w) | 0) : di;
  const nb = i => { const { w, h } = M, x = i % w, y = (i / w) | 0, r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h) r.push(ny * w + nx); } return r; };
  /* Minas postas pela semente do jogo, longe da primeira casa: o mesmo campo dá para mandar num duelo. */
  function plant(safe) {
    if (!M.seed) M.seed = Sala.duel.newSeed();
    M.first = toCanon(safe);
    M.mine = Array(M.w * M.h).fill(0);
    LM.plantar(M.diff, M.seed, M.first).forEach((v, ci) => { if (v) M.mine[toDisp(ci)] = 1; });
    M.num = M.mine.map((_, i) => nb(i).reduce((s, j) => s + M.mine[j], 0));
  }

  /* ---------- Ecrã ---------- */
  function mount(c, opts) {
    const wantDuel = (opts && opts.duel) || null, want = !wantDuel && !!(opts && opts.daily);
    if (want !== isDaily || !!wantDuel !== !!duelD) { save(); M = null; isDaily = want; }
    duelD = wantDuel;
    if (duelD && M && M.bid !== duelD.bid) M = null;
    if (!M && !load()) newGame(lastDiff());
    els = c; cur = -1; kbd = false;
    c.stats.innerHTML = ui.stat("Minas", "m-left", "hl") + ui.stat("Tempo", "m-time") + ui.stat("Recorde", "m-best");
    const scroll = el("div", { class: "mscroll" });
    const grid = el("div", { class: "mgrid", id: "m-grid", role: "group", "aria-label": "Campo de minas" });
    scroll.appendChild(grid);
    c.board.append(scroll, el("div", { class: "msg", id: "m-msg", role: "status" }));

    const diffSeg = duelD ? Sala.duel.tag(duelD) : isDaily
      ? el("div", { class: "mode-tag" }, ui.ICON.cal + "Desafio de " + esc(daily.label(M.daily)) + " · Médio")
      : ui.seg(DIFFS, M.diff, id => askNew(id), "Dificuldade");
    if (!isDaily && !duelD) { diffSeg.id = "m-diff"; diffSeg.classList.add("wrap"); }
    const mode = el("div", { class: "minas-mode", role: "group", "aria-label": "Modo do toque" });
    const bOpen = el("button", { class: "btn", type: "button", id: "m-mopen" }, ui.ICON.pick + "Abrir");
    const bFlag = el("button", { class: "btn", type: "button", id: "m-mflag" }, ui.ICON.flag + "Bandeira");
    bOpen.onclick = () => { M.flagMode = false; sound.tap(); render(); };
    bFlag.onclick = () => { M.flagMode = true; sound.tap(); render(); };
    mode.append(bOpen, bFlag);
    const top = el("div", { class: "row" });
    const bNew = el("button", { class: "btn", type: "button" }, ui.ICON.plus + (isDaily || duelD ? "Jogo normal" : "Novo jogo"));
    bNew.onclick = () => isDaily || duelD ? Sala.go("minas") : askNew(M.diff);
    /* Depois de rebentar num jogo normal também dá para desafiar alguém com o mesmo campo. */
    const bDuel = el("button", { class: "btn", type: "button", id: "m-duel", hidden: true }, '<svg viewBox="0 0 24 24"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6M16 16l4 4M19 21l2-2"/></svg>Desafiar');
    bDuel.onclick = () => Sala.duel.challenge("minas", { d: M.diff, b: M.seed + "." + M.first, s: 0, t: M.time, p: openedCount(), w: 0 });
    top.append(bDuel);
    const bAgain = el("button", { class: "btn", type: "button", id: "m-again", hidden: true }, ui.ICON.undo + "Repetir (não conta)");
    bAgain.onclick = () => newGame(DAILY_DIFF, true);
    if (isDaily) top.append(bAgain);
    const bZoom = el("button", { class: "btn", type: "button", id: "m-zoom", hidden: true });
    bZoom.onclick = () => { store.set("minasZoom", !zoomOn()); sound.tap(); sizeGrid(); };
    top.append(bZoom, bNew);
    const kb = el("p", { class: "hint" }, '<span class="for-touch">Segura até o círculo encher para a ação contrária ao modo escolhido.</span><span class="for-mouse">Clique direito para a bandeira. Teclado: setas, <kbd>Espaço</kbd> abrir, <kbd>F</kbd> bandeira.</span>');
    c.controls.append(diffSeg, mode, top, kb);

    grid.addEventListener("click", e => {
      const t = e.target.closest(".mc"); if (!t) return;
      if (lpFired || lpCancel) { lpFired = lpCancel = false; return; }
      kbd = false; act(+t.dataset.i, M.flagMode ? "flag" : "open");
    });
    /* Com Tab entra-se no tabuleiro, e as setas partem daí. */
    grid.addEventListener("focusin", e => {
      const t = e.target.closest(".mc"), i = t && +t.dataset.i; if (!t || (kbd && cur === i) || !t.matches(":focus-visible")) return;
      cur = i; kbd = true; render();
    });
    grid.addEventListener("contextmenu", e => {
      e.preventDefault();
      if (Date.now() - lastTouch < 1000) return; /* no Android, o toque longo também gera este evento */
      const t = e.target.closest(".mc"); if (t) act(+t.dataset.i, "flag");
    });
    /* Toque longo com sinais à vista (o dedo tapa a casa e o iPhone não vibra): a casa levanta, um anel enche-se
       à volta e um balão por cima do dedo mostra o que vai acontecer. Um tremor pequeno não cancela; se o dedo
       arrastar a sério, o toque é ignorado em vez de abrir a casa por engano. */
    grid.addEventListener("touchstart", e => {
      holdEnd();
      const t = e.target.closest(".mc"); if (!t || e.touches.length > 1) return;
      lpFired = false; lpCancel = false; lastTouch = Date.now();
      const i = +t.dataset.i;
      if (M.open[i] || M.state === "over" || M.state === "won" || (M.flagMode && M.flag[i])) return; /* aqui o toque longo não faz nada */
      const p = e.touches[0];
      hold = { i, x: p.clientX, y: p.clientY, cell: t };
      holdShow(t, i);
      lp = setTimeout(() => {
        lpFired = true; const h = hold; holdDone();
        act(i, M.flagMode ? "open" : "flag");
        if (h && motion()) { const c = document.getElementById("m-grid").children[i]; if (c) { c.classList.remove("mh-pop"); void c.offsetWidth; c.classList.add("mh-pop"); } }
      }, HOLD_MS);
    }, { passive: true });
    grid.addEventListener("touchmove", e => {
      if (!hold || lpFired) return;
      const p = e.touches[0];
      if (e.touches.length > 1 || Math.hypot(p.clientX - hold.x, p.clientY - hold.y) > HOLD_SLOP) { lpCancel = true; holdEnd(); }
    }, { passive: true });
    grid.addEventListener("touchend", () => { holdEnd(); }, { passive: true });
    grid.addEventListener("touchcancel", () => { lpCancel = true; holdEnd(); }, { passive: true });

    buildGrid();
    if (duelD) msg(M.state === "won" || M.state === "over" ? "Duelo terminado." : "Mesmo campo de " + duelD.n + ". Começa a partir da zona já aberta.");
    else if (isDaily) msg(dailyMsg());
    else if (M.state === "won") msg("Campo limpo.");
    render();
    toStart();
    addEventListener("resize", sizeGrid);
  }
  function unmount() { save(); removeEventListener("resize", sizeGrid); if (els) els.board.parentNode.classList.remove("wide-board"); els = null; holdEnd(); if (isDaily || duelD) { M = null; isDaily = false; duelD = null; } }
  function syncDiff() { const s = document.getElementById("m-diff"); if (s) s.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", String(DIFFS[k].id === M.diff))); }
  function msg(t, bad) { const m = document.getElementById("m-msg"); if (m) { m.textContent = t; m.className = "msg" + (bad ? " bad" : ""); } }

  function buildGrid() {
    const g = document.getElementById("m-grid"); g.innerHTML = "";
    g.style.gridTemplateColumns = "repeat(" + M.w + ",var(--cs))";
    const frag = document.createDocumentFragment();
    for (let i = 0; i < M.w * M.h; i++) frag.appendChild(el("div", { class: "mc", "data-i": i, role: "button", tabindex: "-1" }));
    g.appendChild(frag);
    sizeGrid();
  }
  /* Lupa: no telemóvel, os tabuleiros grandes ficam com casas do tamanho do dedo e o tabuleiro desliza. */
  const zoomOn = () => store.get("minasZoom", true);
  function sizeGrid() {
    if (!els) return;
    /* No PC, os tabuleiros largos ocupam a largura toda e as estatísticas passam para baixo. */
    els.board.parentNode.classList.toggle("wide-board", M.w > 16 && innerWidth >= 900 && !ui.deitado());
    const avail = els.board.clientWidth || innerWidth - 32;
    const cabe = (px, n) => Math.floor((px - 10 - 2 * (n - 1)) / n), alto = innerHeight - 24;
    const fit = ui.deitado() ? Math.min(cabe(avail, M.w), cabe(alto, M.h)) : cabe(avail, M.w);
    const small = fit < 28, zoom = small && zoomOn();
    const cs = zoom ? TOUCH_CS : clamp(fit, 16, 40);
    document.getElementById("m-grid").style.setProperty("--cs", cs + "px");
    const sc = els.board.querySelector(".mscroll");
    sc.classList.toggle("zoomed", zoom);
    sc.style.maxHeight = zoom ? (ui.deitado() ? alto : Math.max(300, ui.sobra(sc))) + "px" : "";
    const b = document.getElementById("m-zoom");
    if (b) {
      b.hidden = !small;
      b.innerHTML = zoom ? '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6"/></svg>Ver tudo' : '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6M11 8v6"/></svg>Ampliar';
    }
  }

  /* ---------- Toque longo ---------- */
  const HOLD_MS = 350, HOLD_SLOP = 10; /* tempo do toque longo e tremor tolerado, em píxeis */
  const UNFLAG = '<svg viewBox="0 0 20 20"><path d="M5.5 2.5v15" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/><path d="M6.5 3h9.5l-2.6 3.8L16 10.6H6.5z" fill="var(--yellow)" stroke="var(--ink)" stroke-width="1.2" stroke-linejoin="round" opacity=".45"/><path d="M2.5 17.5l15-15" stroke="var(--bad)" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3l13 7.5-5.8 1.6L10.5 18z"/><path d="M13.4 12.3L18 17"/></svg>';
  /* Com o ecrã ampliado (dois dedos), o telemóvel separa a página da parte que se vê. Por isso tudo é
     posto em coordenadas da página (position: absolute, a partir das diferenças entre retângulos, que
     não dependem da janela usada) e o espaço livre mede-se na parte visível (visualViewport). O balão
     encolhe na mesma proporção da ampliação, para se ver sempre do mesmo tamanho. */
  function holdShow(t, i) {
    const r = t.getBoundingClientRect(), de = document.documentElement.getBoundingClientRect();
    const x0 = r.left - de.left, y0 = r.top - de.top;
    const vv = window.visualViewport, s = vv && vv.scale > 0 ? vv.scale : 1;
    const vl = vv ? vv.pageLeft : scrollX, vt = vv ? vv.pageTop : scrollY, vw = vv ? vv.width : innerWidth;
    const B = 64, bv = B / s, gv = 44 / s, m = 8 / s;
    const ico = M.flagMode ? OPEN : M.flag[i] ? UNFLAG : FLAG;
    const ring = el("div", { class: "mh-ring", "aria-hidden": "true" }, '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="2" y="2" width="96" height="96" rx="16" pathLength="100" vector-effect="non-scaling-stroke"/></svg>');
    Object.assign(ring.style, { left: x0 - 5 + "px", top: y0 - 5 + "px", width: r.width + 10 + "px", height: r.height + 10 + "px" });
    /* O balão vai por cima do dedo; sem espaço à vista em cima, vai para o lado. */
    let left, top, origin;
    if (y0 - gv - bv - vt >= m) {
      const ax = clamp(x0 + r.width / 2, vl + m + bv / 2, vl + vw - m - bv / 2);
      left = ax - B / 2; top = y0 - gv - B; origin = "50% 100%";
    } else {
      const ay = y0 + r.height / 2;
      if (x0 - gv / 2 - bv - vl >= m) { left = x0 - gv / 2 - B; origin = "100% 50%"; }
      else { left = x0 + r.width + gv / 2; origin = "0% 50%"; }
      top = ay - B / 2;
    }
    const bub = el("div", { class: "mh-bub", "aria-hidden": "true" }, '<svg class="mh-prog" viewBox="0 0 64 64"><circle class="mh-track" cx="32" cy="32" r="29"/><circle class="mh-fill" cx="32" cy="32" r="29" pathLength="100"/></svg><span class="mh-ico">' + ico + "</span>");
    Object.assign(bub.style, { left: left + "px", top: top + "px", transformOrigin: origin, scale: String(1 / s) });
    [ring, bub].forEach(n => n.style.setProperty("--hold", HOLD_MS + "ms"));
    document.body.append(ring, bub);
    t.classList.add("mh-lift");
    holdUi = { ring, bub, cell: t };
  }
  function holdDone() {
    clearTimeout(lp); hold = null;
    if (!holdUi) return;
    const u = holdUi; holdUi = null;
    u.cell.classList.remove("mh-lift");
    u.ring.remove(); u.bub.classList.add("done");
    setTimeout(() => u.bub.remove(), 260);
  }
  function holdEnd() {
    clearTimeout(lp); hold = null;
    if (!holdUi) return;
    holdUi.cell.classList.remove("mh-lift"); holdUi.ring.remove(); holdUi.bub.remove(); holdUi = null;
  }

  function render(newly) {
    if (!els) return;
    const cells = document.getElementById("m-grid").children; let f = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]; f += M.flag[i];
      let cls = "mc", html = "", color = "";
      if (M.open[i]) {
        cls = "mc o"; const n = M.num[i]; html = n ? String(n) : ""; color = n ? "var(--n" + n + ")" : "";
        if (newly && newly.has(i)) c.style.setProperty("--d", Math.min(newly.get(i) * 14, 420) + "ms");
      } else if ((M.state === "over") && M.mine && M.mine[i] && !M.flag[i]) {
        cls = "mc o mine-show" + (i === M.boom ? " boom" : ""); html = MINE;
        if (M.boom >= 0) { const bx = M.boom % M.w, by = (M.boom / M.w) | 0, d = Math.hypot(i % M.w - bx, ((i / M.w) | 0) - by); c.style.setProperty("--d", Math.round(d * 40) + "ms"); }
      } else if (M.flag[i]) {
        cls = "mc flagged" + (M.state === "over" && M.mine && !M.mine[i] ? " wrong" : ""); html = FLAG;
      }
      if (i === cur && kbd) cls += " cur";
      if (c.className !== cls) c.className = cls;
      if (c.dataset.h !== html) { c.innerHTML = html; c.dataset.h = html; }
      c.style.color = color;
      /* O que um leitor de ecrã diz de cada casa; são centenas, por isso só se mexe nas que mudaram. */
      const diz = M.open[i] ? M.num[i] ? M.num[i] + (M.num[i] > 1 ? " minas à volta" : " mina à volta") : "aberta" : M.flag[i] ? cls.includes("wrong") ? "bandeira errada" : "bandeira" : cls.includes("mine-show") ? "mina" : "tapada";
      if (c.dataset.diz !== diz) { c.dataset.diz = diz; c.setAttribute("aria-label", "Linha " + ((i / M.w | 0) + 1) + ", coluna " + (i % M.w + 1) + ", " + diz); }
      const tab = i === Math.max(0, cur) ? 0 : -1; if (c.tabIndex !== tab) c.tabIndex = tab;
    }
    const set = (id, t) => { const n = document.getElementById(id); if (n) n.textContent = t; };
    set("m-left", M.m - f); set("m-time", fmtTime(M.time));
    const b = ranking.best("minas", isDaily ? "dia" : M.diff); set("m-best", b ? fmtNum(b.score) : "—");
    const ag = document.getElementById("m-again"); if (ag) ag.hidden = !(M.state === "won" || M.state === "over");
    const bd = document.getElementById("m-duel"); if (bd) bd.hidden = !(M.state === "over" && !M.daily && !duelD && M.seed && M.first != null);
    const bo = document.getElementById("m-mopen"), bf = document.getElementById("m-mflag");
    bo.classList.toggle("on", !M.flagMode); bo.setAttribute("aria-pressed", String(!M.flagMode));
    bf.classList.toggle("on", !!M.flagMode); bf.setAttribute("aria-pressed", String(!!M.flagMode));
  }

  /* ---------- Jogo ---------- */
  function act(i, what) {
    if (M.state === "over" || M.state === "won") return;
    /* Registo para o ranking online (Fase 8): casa no tabuleiro deitado e 0 = abrir ou atalho, 1 = bandeira. */
    if (M.log) M.log.push([toCanon(i), what === "flag" ? 1 : 0]);
    if (M.open[i]) return chord(i);
    if (what === "flag") return toggleFlag(i);
    reveal([i]);
  }
  function toggleFlag(i) {
    if (M.open[i]) return;
    M.flag[i] ^= 1; sound.flag(); vibrate(20); save(); render();
  }
  function chord(i) {
    if (!M.num[i]) return;
    const ns = nb(i);
    if (ns.filter(j => M.flag[j]).length !== M.num[i]) { sound.tap(); return; }
    const todo = ns.filter(j => !M.flag[j] && !M.open[j]);
    if (todo.length) reveal(todo);
  }
  function reveal(list) {
    if (M.state === "ready") { if (!M.mine) plant(list[0]); M.state = "play"; }
    const order = new Map(); let step = 0;
    for (const s of list) {
      if (M.flag[s] || M.open[s]) continue;
      if (M.mine[s]) { M.boom = s; return lose(); }
      const q = [s];
      while (q.length) {
        const c = q.shift(); if (M.open[c] || M.flag[c]) continue;
        M.open[c] = 1; order.set(c, step++);
        if (!M.num[c]) for (const j of nb(c)) if (!M.open[j] && !M.flag[j]) q.push(j);
      }
    }
    if (order.size) { order.size > 6 ? sound.line() : sound.open(); vibrate(8); }
    save();
    if (!checkWin()) render(motion() ? order : null);
  }
  function lose() {
    M.state = "over"; save();
    render();
    sound.boom(); vibrate([90, 40, 160]);
    const cell = document.getElementById("m-grid").children[M.boom];
    if (cell) { const r = cell.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2); }
    if (motion() && els) { const sc = els.board.querySelector(".mscroll"); sc.classList.remove("shake"); void sc.offsetWidth; sc.classList.add("shake"); }
    msg("Boom. Ao fim de " + fmtTime(M.time) + ". Nova volta?", true);
    const dd = M.daily;
    if (duelD) {
      const opened = openedCount(), total = M.w * M.h - M.m, dD = duelD;
      msg("Boom. Duelo terminado.", true);
      setTimeout(() => finish({ game: "minas", diff: M.diff, diffLabel: DIFFS.find(d => d.id === M.diff).label, score: 0, time: M.time, won: false, duel: dD, progress: opened,
        breakdown: [["Casas abertas", fmtNum(opened) + " de " + fmtNum(total)], ["Tempo", fmtTime(M.time)]] }), motion() ? 1100 : 200);
      return;
    }
    if (!dd) { ST.record("minas", M.diff, { won: false, time: M.time }); return; }
    /* No desafio do dia, a derrota também se regista e partilha. */
    const practice = !!(M.practice || daily.result("minas", dd));
    const opened = M.open.reduce((a, b) => a + b, 0), total = M.w * M.h - M.m;
    setTimeout(() => {
      finish({
        game: "minas", diff: M.diff, diffLabel: "Médio", title: "Boom", score: 0, time: M.time, won: false, daily: dd, practice, online: M.log ? { log: M.log } : null,
        breakdown: [["Casas abertas", fmtNum(opened) + " de " + fmtNum(total)], ["Tempo", fmtTime(M.time)]],
        share: { lost: "💥 Rebentou", lines: ["💥 Rebentou ao fim de " + fmtTime(M.time), fmtNum(Math.round(100 * opened / total)) + " % do campo limpo"] },
        newLabel: "Jogo normal", onNew: () => Sala.go("minas")
      });
      if (els) msg(dailyMsg(), true);
    }, motion() ? 1100 : 200);
  }
  const openedCount = () => M.open.reduce((a, b) => a + b, 0);
  function checkWin() {
    const n = M.w * M.h; let open = 0; for (let i = 0; i < n; i++) open += M.open[i];
    if (open !== n - M.m) return false;
    M.state = "won"; save();
    for (let i = 0; i < n; i++) if (M.mine[i]) M.flag[i] = 1;
    render();
    const { par, base, mult, total } = LM.pontos(M.diff, M.time), dl = DIFFS.find(d => d.id === M.diff).label;
    msg("Campo limpo em " + fmtTime(M.time) + ".");
    const dd = M.daily, practice = !!(dd && (M.practice || daily.result("minas", dd))), dD = duelD;
    const ch = M.seed && M.first != null ? { d: M.diff, b: M.seed + "." + M.first, p: n - M.m } : null;
    setTimeout(() => {
      finish({
        game: "minas", diff: M.diff, diffLabel: dl, title: "Campo limpo", score: total, time: M.time, daily: dd, practice, duel: dD, progress: n - M.m, challenge: ch,
        online: M.log && !dD ? (dd ? { log: M.log } : { seed: M.seed, first: M.first, log: M.log }) : null,
        breakdown: [["Base (" + dl + ")", fmtNum(base)], ["Tempo " + fmtTime(M.time) + " (referência " + fmtTime(par) + ")", "× " + mult.toFixed(2).replace(".", ",")]],
        share: { lines: ["Campo limpo em " + fmtTime(M.time)] },
        newLabel: dd ? "Jogo normal" : "Novo jogo",
        onNew: () => dd ? Sala.go("minas") : newGame(M.diff)
      });
      if (dd && els) msg(dailyMsg());
    }, 350);
    return true;
  }

  function onKey(e) {
    const k = e.key, n = M.w * M.h;
    if (k.startsWith("Arrow")) {
      if (!kbd || cur < 0) { cur = cur < 0 ? Math.floor(M.h / 2) * M.w + Math.floor(M.w / 2) : cur; kbd = true; }
      else {
        const x = cur % M.w, y = (cur / M.w) | 0;
        if (k === "ArrowUp") cur = ((y + M.h - 1) % M.h) * M.w + x; if (k === "ArrowDown") cur = ((y + 1) % M.h) * M.w + x;
        if (k === "ArrowLeft") cur = y * M.w + (x + M.w - 1) % M.w; if (k === "ArrowRight") cur = y * M.w + (x + 1) % M.w;
      }
      render(); const c = document.getElementById("m-grid").children[cur]; if (c && c.scrollIntoView) { c.focus({ preventScroll: true }); c.scrollIntoView({ block: "nearest", inline: "nearest" }); }
      e.preventDefault();
    } else if ((k === " " || k === "Enter") && kbd && cur >= 0 && cur < n) { act(cur, "open"); e.preventDefault(); }
    else if ((k === "f" || k === "F") && kbd && cur >= 0) { act(cur, "flag"); e.preventDefault(); }
  }
  function tick() {
    if (!M || M.state !== "play") return;
    M.time++;
    const t = document.getElementById("m-time"); if (t) t.textContent = fmtTime(M.time);
    if (M.time % 5 === 0) save();
  }

  function help() {
    return "<h4>Objetivo</h4><p>Abrir todas as casas que não têm minas. Cada número diz quantas minas há nas oito casas à volta. A primeira casa que abres nunca tem mina.</p>" +
      "<h4>Tabuleiros</h4><ul><li>Iniciante: 8×8 com 8 minas.</li><li>Fácil: 9×9 com 10 minas.</li><li>Médio: 16×16 com 40 minas.</li><li>Difícil: 30×16 com 99 minas.</li><li>Extremo: 30×20 com 130 minas.</li><li>No telemóvel ao alto, os tabuleiros largos rodam (16×30 e 20×30). Com a lupa, as casas ficam do tamanho do dedo e o tabuleiro desliza; \"Ver tudo\" mostra-o inteiro.</li></ul>" +
      "<h4>Controlos</h4><ul>" +
      "<li><b>Rato:</b> clique abre, clique direito põe ou tira a bandeira.</li>" +
      "<li><b>Toque:</b> escolhe o modo (Abrir ou Bandeira) nos botões; segurar faz a ação contrária: a casa levanta, aparece um balão por cima do dedo e, quando o círculo enche, a ação está feita.</li>" +
      "<li><b>Atalho:</b> num número já rodeado das bandeiras certas, clicar abre as casas que faltam à volta.</li>" +
      "<li><b>Teclado:</b> setas para mover, <kbd>Espaço</kbd> ou <kbd>Enter</kbd> para abrir, <kbd>F</kbd> para a bandeira.</li></ul>" +
      "<h4>Pontuação</h4><ul>" +
      "<li>Base: 250 no Iniciante, 500 no Fácil, 2000 no Médio, 5000 no Difícil e 9000 no Extremo.</li>" +
      "<li>Bónus de rapidez: o tempo de referência é 30 segundos, 1, 4, 10 e 18 minutos. Acabar em metade desse tempo vale ×1,5; no dobro, ×0,5 (nunca menos de ×0,25).</li>" +
      "<li>Só as vitórias contam para o ranking.</li></ul>" +
      "<h4>Duelo</h4><p>No fim de um jogo (ganho ou perdido), <b>Desafiar</b> cria um link com o mesmo campo e o teu resultado. Quem o abrir começa com a zona que tu abriste na primeira jogada. Ganha quem tiver mais pontos; se ambos rebentarem, quem abriu mais casas.</p>" +
      "<h4>Desafio do dia</h4><p>Um campo Médio (16×16, 40 minas) igual para toda a gente nesse dia, com uma zona já aberta para começar. O relógio só arranca na primeira jogada. Só a primeira tentativa conta, e rebentar também fica registado.</p>";
  }

  Sala.registerGame({
    id: "minas", name: "Minas", ready: true, diffs: DIFFS,
    desc: "Lógica e números para limpar o campo sem rebentar nada.",
    art: '<svg viewBox="0 0 36 36"><rect x="2" y="2" width="32" height="32" rx="6" fill="var(--cover)"/><rect x="2" y="18" width="16" height="16" rx="0" fill="var(--open)"/><path d="M8 3v13M3 9.5h11M4.5 5l7 7M11.5 5l-7 7" stroke="var(--ink)" stroke-width="1.6" stroke-linecap="round" transform="translate(16 0)"/><circle cx="24" cy="9.5" r="3.6" fill="var(--ink)"/><path d="M7 21.5v9" stroke="var(--ink)" stroke-width="1.6" stroke-linecap="round"/><path d="M7.6 22h6l-1.6 2.2 1.6 2.3h-6z" fill="var(--yellow)" stroke="var(--ink)" stroke-width=".9"/><text x="27" y="31" font-size="11" font-weight="900" text-anchor="middle" fill="var(--blue-ink)" font-family="Jost,sans-serif">3</text></svg>',
    lastDiff,
    daily: true, dailyLost: "Rebentou",
    duel: true, duelTime: true,
    /* Só quantas casas, nunca quais: diriam onde não há minas. */
    fantasma: () => M && M.num ? { o: M, b: M.seed + "." + M.first, t: M.time, v: openedCount(), total: M.w * M.h - M.m, un: "casas" } : null,
    /* Código curto: dificuldade, semente, primeira casa, ganhou, pontos (ou casas abertas, se rebentou) e tempo. */
    code: {
      pre: "MIN", bits: [3, 16, 10, 1, 15, 14],
      pack(x) {
        const di = DIFFS.findIndex(d => d.id === x.d), m = /^([0-9a-z]+)\.(\d+)$/.exec(x.b || ""), sd = m ? Sala.duelCode.seedNum(m[1]) : -1, w = x.s > 0 ? 1 : 0;
        if (di < 0 || sd < 0) return null;
        return [di, sd, +m[2], w, Math.round(w ? x.s : x.p || 0), Math.min(16383, Math.round(x.t) || 0)];
      },
      unpack(v) {
        const d = DIFFS[v[0]], c = d && CFG[d.id]; if (!c || v[2] >= c.w * c.h) return null;
        const free = c.w * c.h - c.m;
        if (v[3] ? !v[4] : v[4] > free) return null;
        return { d: d.id, b: Sala.duelCode.seedStr(v[1]) + "." + v[2], w: v[3], s: v[3] ? v[4] : 0, p: v[3] ? free : v[4], t: v[5] };
      }
    },
    duelOk(D) { const c = CFG[D.d], m = /^([a-z0-9]{4,20})\.(\d{1,4})$/.exec(D.b); return !!(c && m && +m[2] < c.w * c.h); },
    duelText: r => r.w ? fmtTime(r.t) : "💥 " + fmtNum(r.p) + " casas abertas",
    dailyPlaying() { const d = store.get("minas:dia", null); return !!(d && d.daily === daily.today() && d.state === "play" && !d.practice); },
    meta() {
      const out = [];
      if ((M && M.state === "play") || (!M && load())) out.push({ text: "Jogo a meio · " + fmtTime(M.time), cls: "blue" });
      const b = ranking.best("minas", (M && M.diff) || lastDiff());
      if (b) out.push({ text: "Recorde " + fmtNum(b.score) + " pts" });
      return out;
    },
    help, mount, unmount, tick, onKey, save, esquece() { M = null; }
  });
})();
