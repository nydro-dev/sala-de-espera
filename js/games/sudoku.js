/* Sala de Espera — Sudoku */
(function () {
  "use strict";
  const { el, esc, fmtTime, fmtNum, shuffle, store, sound, vibrate, motion, toast, modal, ranking, ui, finish, daily, stats: ST } = Sala;
  const DAILY_DIFF = "medium"; /* o desafio do dia é sempre um Médio */

  const DIFFS = [{ id: "beginner", label: "Iniciante" }, { id: "easy", label: "Fácil" }, { id: "medium", label: "Médio" }, { id: "hard", label: "Difícil" }, { id: "evil", label: "Diabólico" }];
  /* Gerador, avaliador e pontuação em js/logic/sudoku.js (o servidor usa o mesmo código, Fase 8). */
  const { BASE, PEERS, UNITS, unitsOf, rowOf, colOf, count, solve, generate, score, packBoard, unpackBoard } = SalaLogica.sudoku;

  /* ---------- Estado ---------- */
  let S = null, els = null, hist = [], anims = {}, isDaily = false, duelD = null;
  const KEY = () => duelD ? "sudoku:duelo" : isDaily ? "sudoku:dia" : "sudoku";
  function load() {
    if (duelD) {
      const d = store.get(KEY(), null);
      if (d && d.puzzle && d.bid === duelD.bid) { S = d; return true; }
      return false;
    }
    if (isDaily) {
      const d = store.get(KEY(), null);
      if (d && d.puzzle && d.daily === daily.today()) { S = d; return true; }
      return false;
    }
    let d = store.get("sudoku", null);
    if (!d) { /* dados da versão anterior */
      try { const old = JSON.parse(Sala.store.raw("sudoku") || "null"); if (old && old.puzzle) d = Object.assign({ hints: 0 }, old); } catch (e) {}
    }
    if (d && d.puzzle && d.solution) { S = Object.assign({ hints: 0, noteMode: false }, d); return true; }
    return false;
  }
  const save = () => { if (S && !S.pending) store.set(KEY(), S); };
  const progress = () => S && !S.done && S.vals.some((v, i) => v && !S.puzzle[i]);

  /* Novo jogo. Os jogos normais também saem de uma semente curta (Fase 6.1), para o Desafiar dar um
     código que se escreve à mão; sem limite de tempo, porque o mesmo código tem de dar o mesmo
     Sudoku em qualquer aparelho. Gerar pode levar uns segundos num telemóvel lento: o tabuleiro
     aparece vazio com "A preparar o tabuleiro…" e o jogo só começa quando estiver pronto. */
  let genId = 0;
  function newGame(diff, practice) {
    diff = duelD ? duelD.d : isDaily ? DAILY_DIFF : diff || (S && S.diff) || "medium";
    const ds = daily.today(), dD = duelD, daily_ = isDaily;
    const zero = Array(81).fill(0);
    const ph = { diff, puzzle: zero.slice(), solution: zero.slice(), vals: zero.slice(), notes: zero.slice(), sel: -1, errors: 0, hints: 0, time: 0, done: false, noteMode: false, pending: true, log: [] };
    if (dD) ph.bid = dD.bid;
    else if (daily_) { ph.daily = ds; if (practice) ph.practice = true; }
    S = ph; hist = []; anims = {}; pintados = marca = null;
    const id = ++genId;
    if (els) { msg("A preparar o tabuleiro…"); syncDiff(); render(); }
    const build = () => {
      if (id !== genId || S !== ph) return;
      let puzzle, solution, seed = null, k = null;
      const dseed = dD && Sala.duelCode.seedNum(dD.b) >= 0 ? dD.b : null;
      if (dD && !dseed) { puzzle = unpackBoard(dD.b); solution = solve(puzzle); }
      else if (daily_ && !dD) ({ puzzle, solution, k } = generate(diff, daily.rng("sudoku", ds)));
      else { seed = dseed || Sala.duel.newSeed(); ({ puzzle, solution, k } = generate(diff, Sala.rng("sudoku:" + seed))); }
      if (id !== genId || S !== ph) return;
      Object.assign(ph, { puzzle, solution, vals: puzzle.slice(), sel: puzzle.indexOf(0) });
      if (seed) ph.seed = seed;
      if (k != null) ph.k = k; /* tentativa do gerador: o servidor reconstrói a solução com ela (ranking online) */
      delete ph.pending;
      save();
      if (els) { msg(dD ? "Mesmo tabuleiro de " + dD.n + ". Os pontos contam como num jogo normal." : daily_ ? dailyMsg() : "Completa um quadrado e o azulejo aparece."); syncDiff(); render(); animateBoardIn(); }
    };
    setTimeout(build, 40);
  }
  const dailyMsg = () => { const r = daily.result("sudoku"); return r ? (S && S.practice && !S.done ? "Repetição: esta não conta." : "Desafio feito: " + fmtNum(r.score) + " pontos em " + fmtTime(r.time) + ".") : ""; };
  function askNew(diff) {
    if (!progress()) return newGame(diff);
    modal.open({
      title: "Começar outro jogo?",
      body: "<p>O jogo atual vai ficar sem efeito e não conta para o ranking.</p>",
      actions: [{ label: "Continuar este", onClick: () => syncDiff() }, { label: "Novo jogo", primary: true, onClick: () => { ST.record("sudoku", S.diff, { won: false, time: S.time }); newGame(diff); } }],
      onClose: syncDiff
    });
  }

  /* ---------- Ecrã ---------- */
  function mount(c, opts) {
    const wantDuel = (opts && opts.duel) || null, want = !wantDuel && !!(opts && opts.daily);
    if (want !== isDaily || !!wantDuel !== !!duelD) { save(); S = null; isDaily = want; }
    duelD = wantDuel;
    if (isDaily && S && S.daily !== daily.today()) S = null;
    if (duelD && S && S.bid !== duelD.bid) S = null;
    if (!S && !load()) newGame("medium");
    els = c; hist = []; anims = {};
    c.stats.innerHTML = ui.stat("Tempo", "s-time", "hl") + ui.stat("Erros", "s-err") + ui.stat("Pistas", "s-hint") + ui.stat("Recorde", "s-best");

    const grid = el("div", { class: "sgrid", role: "group", "aria-label": "Tabuleiro de Sudoku" });
    for (let i = 0; i < 81; i++) {
      const cell = el("div", { class: "sc", role: "button", tabindex: "-1" });
      cell.addEventListener("click", () => { S.sel = i; marca = null; sound.tap(); render(); });
      cell.addEventListener("animationend", () => { delete anims[i]; cell.classList.remove("pop", "wave"); cell.style.removeProperty("--d"); });
      grid.appendChild(cell);
    }
    const painel = el("div", { class: "sd-painel", id: "s-painel" });
    grid.insertAdjacentHTML("beforeend", pinturaSVG()); painel.appendChild(grid); pintados = null;
    const m = el("div", { class: "msg", id: "s-msg", role: "status" });
    c.board.append(painel, m);

    const diffSeg = duelD ? Sala.duel.tag(duelD) : isDaily
      ? el("div", { class: "mode-tag" }, ui.ICON.cal + "Desafio de " + esc(daily.label(S.daily)) + " · Médio")
      : ui.seg(DIFFS, S.diff, id => askNew(id), "Dificuldade");
    if (!isDaily && !duelD) { diffSeg.classList.add("wrap"); diffSeg.id = "s-diff"; }
    const top = el("div", { class: "row" });
    if (duelD) {
      const bGive = el("button", { class: "btn", type: "button", id: "s-giveup" }, '<svg viewBox="0 0 24 24"><path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/></svg>Desistir');
      bGive.onclick = askGiveUp;
      const bNorm = el("button", { class: "btn", type: "button" }, ui.ICON.plus + "Jogo normal");
      bNorm.onclick = () => Sala.go("sudoku");
      top.append(bGive, bNorm);
    } else if (isDaily) {
      const bAgain = el("button", { class: "btn", type: "button", id: "s-again" }, ui.ICON.undo + "Repetir (não conta)");
      bAgain.onclick = () => newGame(DAILY_DIFF, true);
      const bNorm = el("button", { class: "btn", type: "button" }, ui.ICON.plus + "Jogo normal");
      bNorm.onclick = () => Sala.go("sudoku");
      top.append(bAgain, bNorm);
    } else {
      const bNew = el("button", { class: "btn", type: "button" }, ui.ICON.plus + "Novo jogo");
      bNew.onclick = () => askNew(S.diff);
      top.append(bNew);
    }

    const pad = el("div", { class: "pad", id: "s-pad" });
    for (let v = 1; v <= 9; v++) {
      const b = el("button", { type: "button", "aria-label": "Número " + v }, v + '<span class="left"></span>');
      b.onclick = () => input(v);
      pad.appendChild(b);
    }
    const tools = el("div", { class: "tools" });
    const tool = (id, icon, label, fn) => { const b = el("button", { class: "btn", type: "button", id }, icon + "<span>" + label + "</span>"); b.onclick = fn; tools.appendChild(b); return b; };
    tool("s-notes", ui.ICON.pencil, "Notas", () => { S.noteMode = !S.noteMode; sound.tap(); save(); render(); });
    tool("s-erase", ui.ICON.erase, "Apagar", erase);
    tool("s-undo", ui.ICON.undo, "Desfazer", undo);
    tool("s-hintb", ui.ICON.bulb, "Pista", hint);

    const kb = el("p", { class: "hint for-mouse" }, "Teclado: setas, <kbd>1</kbd>–<kbd>9</kbd>, <kbd>N</kbd> notas, <kbd>⌫</kbd> apagar, <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfazer.");
    if (isDaily || duelD) c.controls.append(diffSeg, pad, tools, top, kb); else c.controls.append(pad, tools, diffSeg, top, kb);

    if (duelD) msg(S.done ? "Duelo terminado." : "Mesmo tabuleiro de " + duelD.n + ". Os pontos contam como num jogo normal.");
    else if (isDaily) msg(dailyMsg());
    else if (S.done) msg("Resolvido. Começa outro quando quiseres.");
    else if (!progress()) msg("Completa um quadrado e o azulejo aparece.");
    if (S.pending) msg("A preparar o tabuleiro…");
    render();
    animateBoardIn();
  }
  function unmount() { save(); els = null; if (isDaily || duelD) { S = null; isDaily = false; duelD = null; } }
  /* Duelo: desistir conta como derrota, com as casas certas como desempate. */
  function askGiveUp() {
    if (S.done || S.pending) return;
    modal.open({
      title: "Desistir do duelo?",
      body: "<p>O duelo acaba com 0 pontos. Só desempata pelas casas que já tens certas.</p>",
      actions: [{ label: "Continuar a jogar" }, { label: "Desistir", primary: true, onClick: () => { setTimeout(giveUp, 0); } }]
    });
  }
  function giveUp() {
    S.done = true; save(); render();
    const right = S.vals.filter((v, i) => v && !S.puzzle[i] && v === S.solution[i]).length;
    msg("Duelo terminado.");
    finish({ game: "sudoku", diff: S.diff, diffLabel: DIFFS.find(d => d.id === S.diff).label, score: 0, time: S.time, won: false, duel: duelD, progress: right,
      breakdown: [["Casas certas", fmtNum(right) + " de " + fmtNum(S.puzzle.filter(v => !v).length)], ["Tempo", fmtTime(S.time)]] });
  }
  function syncDiff() {
    const s = document.getElementById("s-diff"); if (!s) return;
    s.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", String(DIFFS[k].id === S.diff)));
  }
  function msg(t, bad) { const m = document.getElementById("s-msg"); if (m) { m.textContent = t; m.className = "msg" + (bad ? " bad" : ""); } }

  function render() {
    if (!els) return;
    const grid = els.board.querySelector(".sgrid"), cells = grid.children;
    const sv = S.sel >= 0 ? S.vals[S.sel] : 0;
    const peers = S.sel >= 0 ? new Set(PEERS[S.sel]) : new Set();
    for (let i = 0; i < 81; i++) {
      const c = cells[i], v = S.vals[i];
      let cls = "sc";
      if (S.puzzle[i]) cls += " given";
      if (peers.has(i)) cls += " peer";
      if (sv && v === sv && i !== S.sel) cls += " same";
      if (v && !S.puzzle[i] && v !== S.solution[i]) cls += " err";
      if (marca && marca.has(i) && i !== S.sel) cls += " pista";
      if (i === S.sel) cls += " sel";
      if (anims[i]) cls += " " + anims[i];
      c.className = cls;
      if (v) { if (c.textContent !== String(v) || c.firstChild && c.firstChild.nodeType !== 3) c.textContent = v; }
      else if (S.notes[i]) {
        let h = '<div class="notes">';
        for (let n = 1; n <= 9; n++) h += "<span" + (n === sv ? ' class="m"' : "") + ">" + (S.notes[i] & (1 << n) ? n : "") + "</span>";
        c.innerHTML = h + "</div>";
      } else if (c.textContent) c.textContent = "";
      const r = rowOf(i) + 1, col = colOf(i) + 1;
      const notas = !v && S.notes[i] ? [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(n => S.notes[i] & (1 << n)) : [];
      c.setAttribute("aria-label", "Linha " + r + ", coluna " + col + (v ? ", " + v + (S.puzzle[i] ? ", dado" : v !== S.solution[i] ? ", errado" : "") : ", vazia" + (notas.length ? ", notas " + notas.join(" ") : "")));
      c.setAttribute("aria-pressed", String(i === S.sel));
      c.tabIndex = i === Math.max(0, S.sel) ? 0 : -1; /* com Tab entra-se uma vez no tabuleiro; lá dentro andam as setas */
    }
    const f = document.activeElement; if (S.sel >= 0 && f && f !== cells[S.sel] && f.parentNode === grid) cells[S.sel].focus({ preventScroll: true });
    const pad = document.getElementById("s-pad");
    [...pad.children].forEach((b, k) => {
      const v = k + 1; let n = 0;
      for (let i = 0; i < 81; i++) if (S.vals[i] === v && v === S.solution[i]) n++;
      b.disabled = n >= 9 || S.done;
      b.querySelector(".left").textContent = 9 - n || "";
    });
    pinta();
    pad.classList.toggle("notes-on", !!S.noteMode);
    const nb = document.getElementById("s-notes");
    nb.classList.toggle("on", !!S.noteMode); nb.setAttribute("aria-pressed", String(!!S.noteMode));
    nb.querySelector("span").textContent = S.noteMode ? "Notas: sim" : "Notas";
    stats();
  }
  function stats() {
    if (!els) return;
    const set = (id, t) => { const n = document.getElementById(id); if (n) n.textContent = t; };
    set("s-time", fmtTime(S.time)); set("s-err", S.errors); set("s-hint", S.hints);
    const b = ranking.best("sudoku", isDaily ? "dia" : S.diff); set("s-best", b ? fmtNum(b.score) : "—");
    const ag = document.getElementById("s-again"); if (ag) ag.hidden = !S.done;
    const gu = document.getElementById("s-giveup"); if (gu) gu.disabled = !!S.done;
  }

  /* ---------- O painel ----------
     Cada quadrado completo e certo fica pintado, a começar na casa que o fechou. */
  const caixa = i => (rowOf(i) / 3 | 0) * 3 + (colOf(i) / 3 | 0);
  let pintados = null, marca = null; /* pintados: null antes do primeiro desenho; marca: casas para onde a pista manda olhar */
  function pinturaSVG() {
    let h = "";
    for (let b = 0; b < 9; b++) h += '<clipPath id="sd-corte' + b + '"><circle r="0"/></clipPath><g clip-path="url(#sd-corte' + b + ')"><g transform="translate(' + b % 3 * 90 + " " + (b / 3 | 0) * 90 + ')">' + Sala.azulejoSVG(b % 2) + "</g></g>";
    return '<svg class="sd-pintura" viewBox="0 0 270 270" aria-hidden="true" focusable="false">' + h + "</svg>";
  }
  function pinta() {
    const primeira = !pintados, antes = pintados || new Set(), cheios = new Set(S.pending ? [] : [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    for (let i = 0; i < 81; i++) if (S.vals[i] !== S.solution[i]) cheios.delete(caixa(i));
    pintados = cheios;
    for (let b = 0; b < 9; b++) {
      if (!primeira && cheios.has(b) === antes.has(b)) continue;
      const c = document.querySelector("#sd-corte" + b + " circle"); if (!c) return;
      const i = S.sel >= 0 && caixa(S.sel) === b ? S.sel : (b / 3 | 0) * 27 + b % 3 * 3 + 10;
      c.setAttribute("cx", colOf(i) * 30 + 15); c.setAttribute("cy", rowOf(i) * 30 + 15);
      if (!cheios.has(b)) { c.setAttribute("r", 0); continue; }
      if (primeira || !motion()) { c.setAttribute("r", 130); continue; }
      const t0 = performance.now(); sound.azulejo();
      (function cresce(t) { const k = Math.max(0, Math.min(1, (t - t0) / 750)); if (!c.isConnected || !pintados.has(b)) return; c.setAttribute("r", 130 * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(cresce); })(t0);
    }
    document.querySelectorAll("#s-painel .sc").forEach((n, i) => n.classList.toggle("feito", cheios.has(caixa(i))));
    const p = document.getElementById("s-painel"); if (p) p.classList.toggle("pronto", !!S.done && isSolved());
  }

  /* ---------- A pista explica ----------
     Procura o passo mais simples a partir do que está no tabuleiro e diz onde olhar e porquê; quem escreve
     o número é o jogador. Devolve { i, v, casas, texto }. */
  const BIT = v => 1 << v, conta = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; }, algarismos = m => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(v => m & BIT(v));
  const tipo = u => rowOf(u[0]) === rowOf(u[8]) ? 0 : colOf(u[0]) === colOf(u[8]) ? 1 : 2, NESTA = ["Nesta linha", "Nesta coluna", "Neste quadrado"], DA = ["da linha", "da coluna", "do quadrado"], NESSA = ["nessa linha", "nessa coluna", "nesse quadrado"];
  const TODAS = UNITS.slice().sort((a, b) => tipo(b) - tipo(a)); /* primeiro os quadrados, que se veem melhor */
  function explica() {
    const g = S.vals, cand = g.map((v, i) => { if (v) return 0; let m = 0x3FE; for (const p of PEERS[i]) if (g[p]) m &= ~BIT(g[p]); return m; });
    const unico = i => { /* esta casa já tem resposta à vista? */
      for (const u of TODAS) if (u.includes(i)) for (const v of algarismos(cand[i])) if (!u.some(k => k !== i && cand[k] & BIT(v))) return { i, v, casas: u, texto: NESTA[tipo(u)] + ", o " + v + " só cabe aqui." };
      if (conta(cand[i]) === 1) { const v = algarismos(cand[i])[0]; return { i, v, casas: PEERS[i], texto: "À volta desta casa já estão todos os outros: só falta o " + v + "." }; }
      return null;
    };
    const procura = () => { if (S.sel >= 0 && !g[S.sel]) { const r = unico(S.sel); if (r) return r; } for (let i = 0; i < 81; i++) if (!g[i]) { const r = unico(i); if (r) return r; } return null; };
    const tira = (casas, m) => { let mudou = false; for (const i of casas) if (cand[i] & m) { cand[i] &= ~m; mudou = true; } return mudou; };
    /* Candidatos alinhados e pares: o último corte feito é o que abre o passo, e é esse que se conta. */
    const corta = () => {
      for (const a of TODAS) for (const b of TODAS) {
        if (a === b) continue; const meio = a.filter(i => b.includes(i)); if (meio.length !== 3) continue;
        for (let v = 1; v <= 9; v++) { const onde = a.filter(i => cand[i] & BIT(v)); if (onde.length && onde.every(i => meio.includes(i)) && tira(b.filter(i => !meio.includes(i)), BIT(v))) return { casas: a, texto: NESTA[tipo(a)] + ", o " + v + " fica numa das casas marcadas, por isso sai do resto " + DA[tipo(b)] + "." }; }
      }
      for (const u of TODAS) {
        const l = u.filter(i => cand[i]);
        for (const a of l) if (conta(cand[a]) === 2) for (const b of l) if (b > a && cand[b] === cand[a]) { const [x, y] = algarismos(cand[a]); if (tira(l.filter(i => i !== a && i !== b), cand[a])) return { casas: [a, b], texto: "As duas casas marcadas ficam com o " + x + " e o " + y + ": mais ninguém os pode ter " + NESSA[tipo(u)] + "." }; }
      }
      return null;
    };
    let r = procura(), corte = null;
    for (let k = 0; !r && k < 200; k++) { const c = corta(); if (!c) break; corte = c; r = procura(); }
    if (r && corte) return { i: r.i, v: r.v, casas: corte.casas, texto: corte.texto + " Assim, nesta casa fica o " + r.v + "." };
    if (r) return r;
    let i = -1; for (let k = 0; k < 81; k++) if (!g[k] && (i < 0 || conta(cand[k]) < conta(cand[i]))) i = k;
    return i < 0 ? null : { i, v: S.solution[i], casas: PEERS[i], texto: "Este passo já pede técnicas avançadas. Nesta casa fica o " + S.solution[i] + "." };
  }

  /* ---------- Animações ---------- */
  function anim(i, cls, delay) {
    if (!motion() || !els) return;
    const c = els.board.querySelector(".sgrid").children[i];
    c.classList.remove("pop", "wave"); void c.offsetWidth;
    anims[i] = cls; c.style.setProperty("--d", (delay || 0) + "ms"); c.classList.add(cls);
  }
  function animateBoardIn() {
    if (!motion() || !els) return;
    for (let i = 0; i < 81; i++) if (S.puzzle[i]) anim(i, "pop", (rowOf(i) + colOf(i)) * 18);
  }
  const unitDone = u => u.every(i => S.vals[i] === S.solution[i]);

  /* ---------- Ações ---------- */
  /* Registo das jogadas para o ranking online (Fase 8): [casa, valor, tipo], tipo 0 = escrever ou apagar,
     1 = pista, 2 = desfazer. Só existe nos jogos começados a partir desta versão. */
  const rec = (i, v, f) => { if (S.log) S.log.push([i, v, f]); };
  function push() { hist.push({ vals: S.vals.slice(), notes: S.notes.slice() }); if (hist.length > 300) hist.shift(); }
  function input(v) {
    if (S.pending) return;
    const i = S.sel; if (i < 0 || S.puzzle[i] || S.done) return;
    if (S.noteMode) {
      if (S.vals[i]) return;
      push(); S.notes[i] ^= (1 << v); sound.note();
    } else if (S.vals[i] === v) {
      push(); S.vals[i] = 0; rec(i, 0, 0); sound.tap();
    } else {
      const before = unitsOf(i).map(unitDone);
      const dica = S.pistaEm && S.pistaEm.i === i && v === S.solution[i];
      push(); S.vals[i] = v; S.notes[i] = 0; rec(i, v, dica ? 1 : 0); marca = null;
      if (dica) S.pistaEm = null;
      if (v !== S.solution[i]) {
        S.errors++; sound.error(); vibrate(60); anim(i, "pop");
        if (!(S.errors % 3)) toast(S.errors + " erros: cada um custa pontos.");
      } else {
        for (const p of PEERS[i]) S.notes[p] &= ~(1 << v);
        anim(i, "pop"); sound.loica(); vibrate(10); msg("");
        const fresh = unitsOf(i).filter((u, k) => !before[k] && unitDone(u));
        if (fresh.length && !isSolved()) {
          setTimeout(() => sound.line(), 90); vibrate([15, 40, 15]);
          const seen = new Set();
          fresh.forEach(u => u.forEach(j => { if (!seen.has(j)) { seen.add(j); anim(j, "wave", (Math.abs(rowOf(j) - rowOf(i)) + Math.abs(colOf(j) - colOf(i))) * 45); } }));
        }
      }
    }
    check(); save(); render();
  }
  function erase() {
    if (S.pending) return;
    const i = S.sel; if (i < 0 || S.puzzle[i] || S.done || (!S.vals[i] && !S.notes[i])) return;
    if (S.vals[i]) rec(i, 0, 0);
    push(); S.vals[i] = 0; S.notes[i] = 0; sound.tap(); save(); render();
  }
  function undo() {
    if (S.done || S.pending) return;
    const h = hist.pop(); if (!h) { toast("Nada para desfazer."); return; }
    h.vals.forEach((v, i) => { if (v !== S.vals[i]) rec(i, v, 2); });
    S.vals = h.vals; S.notes = h.notes; sound.tap(); save(); render();
  }
  /* A pista paga-se quando se pede e fica por usar (S.pistaEm) até se escrever o número nessa casa: é essa
     jogada que vai no registo com o tipo 1, para o servidor contar as mesmas pistas. */
  function hint() {
    if (S.done || S.pending) return;
    const mal = S.vals.findIndex((v, i) => v && v !== S.solution[i]);
    if (mal >= 0) { S.sel = mal; marca = null; sound.tap(); msg("Antes de continuar, revê esta casa: o " + S.vals[mal] + " não fica aqui.", true); render(); return; }
    const velha = S.pistaEm, p = velha && !S.vals[velha.i] ? velha : explica(); if (!p) return;
    if (p !== velha) { S.hints++; S.pistaEm = { i: p.i, v: p.v, casas: p.casas.slice(), texto: p.texto }; }
    S.sel = p.i; S.noteMode = false; marca = new Set(p.casas);
    sound.place(); msg(p.texto + (p !== velha ? " (−" + fmtNum(BASE[S.diff] * 0.1) + " pontos)" : ""));
    save(); render();
  }
  const isSolved = () => S.vals.every((v, i) => v === S.solution[i]);
  function check() {
    if (!isSolved()) return;
    S.done = true; save();
    const sc = score(S), dl = DIFFS.find(d => d.id === S.diff).label;
    msg("Resolvido em " + fmtTime(S.time) + ".");
    const dd = S.daily, practice = !!(dd && (S.practice || daily.result("sudoku", dd)));
    const dD = duelD;
    if (dD) msg("Resolvido em " + fmtTime(S.time) + ". Duelo terminado.");
    setTimeout(() => {
      finish({
        game: "sudoku", diff: S.diff, diffLabel: dl, title: "Sudoku resolvido", score: sc.total, time: S.time,
        breakdown: [["Base (" + dl + ")", fmtNum(sc.base)], ["Tempo " + fmtTime(S.time), "−" + fmtNum(sc.tPen)], ["Erros × " + S.errors, "−" + fmtNum(sc.ePen)], ["Pistas × " + S.hints, "−" + fmtNum(sc.hPen)]],
        extra: { errors: S.errors, hints: S.hints }, daily: dd, practice, duel: dD,
        online: S.log && S.k != null && !dD ? { k: S.k, seed: S.seed || null, puzzle: S.puzzle.join(""), log: S.log } : null,
        challenge: { d: S.diff, b: S.seed || packBoard(S.puzzle) },
        share: { lines: ["Tempo " + fmtTime(S.time), S.errors + (S.errors === 1 ? " erro" : " erros") + " · " + S.hints + (S.hints === 1 ? " pista" : " pistas")] },
        newLabel: dd ? "Jogo normal" : "Novo jogo",
        onNew: () => dd ? Sala.go("sudoku") : newGame(S.diff)
      });
      if (dd && els) msg(dailyMsg());
    }, motion() ? 1900 : 100);
  }

  function onKey(e) {
    if (!S || S.pending) return;
    const k = e.key; let i = S.sel < 0 ? 0 : S.sel;
    if (/^[1-9]$/.test(k)) { input(+k); e.preventDefault(); }
    else if (k === "Backspace" || k === "Delete" || k === "0") { erase(); e.preventDefault(); }
    else if (k === "n" || k === "N") { S.noteMode = !S.noteMode; save(); render(); }
    else if ((k === "z" || k === "Z") && (e.ctrlKey || e.metaKey)) { undo(); e.preventDefault(); }
    else if (k.startsWith("Arrow")) {
      const r = rowOf(i), c = colOf(i);
      if (k === "ArrowUp") i = ((r + 8) % 9) * 9 + c; if (k === "ArrowDown") i = ((r + 1) % 9) * 9 + c;
      if (k === "ArrowLeft") i = r * 9 + (c + 8) % 9; if (k === "ArrowRight") i = r * 9 + (c + 1) % 9;
      S.sel = i; marca = null; render(); e.preventDefault();
    }
  }
  function tick() {
    if (!S || S.done || S.pending) return;
    S.time++;
    const t = document.getElementById("s-time"); if (t) t.textContent = fmtTime(S.time);
    if (S.time % 5 === 0) save();
  }

  function help() {
    return "<h4>Objetivo</h4><p>Preencher a grelha de 9×9 de modo que cada linha, cada coluna e cada bloco de 3×3 tenham os números de 1 a 9, sem repetir. Cada jogo tem uma só solução.</p>" +
      "<h4>Dificuldades</h4><ul><li><b>Iniciante e Fácil:</b> resolvem-se só com casas óbvias (o único número possível numa casa, ou a única casa possível para um número).</li>" +
      "<li><b>Médio:</b> menos ajudas; às vezes pede candidatos alinhados ou pares.</li><li><b>Difícil:</b> pede sempre técnicas como candidatos alinhados, pares e trios, ou asa-X.</li>" +
      "<li><b>Diabólico:</b> o mínimo de casas dadas e técnicas avançadas (asa-X, peixe-espada, asa-XY ou mais).</li></ul>" +
      "<h4>Controlos</h4><ul>" +
      "<li><b>Toque ou rato:</b> escolher a casa e depois o número no teclado numérico do ecrã.</li>" +
      "<li><b>Notas:</b> com as notas ligadas, os números ficam como apontamentos pequenos na casa.</li>" +
      "<li><b>Teclado:</b> setas para mover, <kbd>1</kbd>–<kbd>9</kbd> para escrever, <kbd>N</kbd> para as notas, <kbd>⌫</kbd> para apagar, <kbd>Ctrl</kbd>+<kbd>Z</kbd> para desfazer.</li>" +
      "<li>O número pequeno por baixo de cada tecla diz quantos faltam colocar.</li></ul>" +
      "<h4>O painel</h4><p>Cada quadrado de 3×3 que completas fica pintado. Com os nove, tens um painel de azulejos.</p>" +
      "<h4>Pistas</h4><p>A pista mostra o passo mais simples: marca as casas para onde olhar e explica porquê. O número és tu que o escreves.</p>" +
      "<h4>Pontuação</h4><ul>" +
      "<li>Base: 500 no Iniciante, 1000 no Fácil, 2000 no Médio, 3500 no Difícil e 5000 no Diabólico.</li>" +
      "<li>O tempo vai descontando: a base esgota-se aos 20 minutos no Iniciante, aos 40 no Fácil, Médio e Difícil, e aos 60 no Diabólico.</li>" +
      "<li>Cada erro tira 5 % da base; cada pista, 10 %.</li>" +
      "<li>Nunca desce abaixo de 10 % da base. O top 10 de cada dificuldade fica no ranking.</li></ul>" +
      "<h4>Duelo</h4><p>No fim de um jogo, <b>Desafiar</b> cria um link com o mesmo tabuleiro e o teu resultado. Quem o abrir joga esse Sudoku e vê no fim quem ganhou: mais pontos, e em empate, menos tempo. Desistir conta como derrota.</p>" +
      "<h4>Desafio do dia</h4><p>Um Sudoku Médio igual para toda a gente nesse dia, no topo do menu. Só a primeira tentativa conta; depois podes repeti-lo à vontade e partilhar o resultado.</p>";
  }

  Sala.registerGame({
    id: "sudoku", name: "Sudoku", ready: true, diffs: DIFFS,
    desc: "Números de 1 a 9, sem repetir. Cinco dificuldades, sempre com solução única.",
    art: '<svg viewBox="0 0 36 36"><rect x="2" y="2" width="32" height="32" rx="5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/><path d="M12.7 2v32M23.3 2v32M2 12.7h32M2 23.3h32" stroke="var(--ink)" stroke-width="1.4"/><rect x="13.4" y="13.4" width="9.2" height="9.2" fill="var(--blue)"/><text x="7.3" y="10.4" font-size="7.5" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="Jost,sans-serif">5</text><text x="18" y="21" font-size="7.5" font-weight="700" text-anchor="middle" fill="var(--on-blue)" font-family="Jost,sans-serif">3</text><text x="28.7" y="31.6" font-size="7.5" font-weight="700" text-anchor="middle" fill="var(--blue-ink)" font-family="Jost,sans-serif">8</text></svg>',
    lastDiff: () => (S || load() && S) ? S.diff : "medium",
    daily: true,
    duel: true, duelTime: true,
    fantasma: () => S && !S.pending ? { o: S, b: S.seed || packBoard(S.puzzle), t: S.time, v: S.vals.filter((v, i) => v && !S.puzzle[i]).length, total: S.puzzle.filter(v => !v).length, un: "casas" } : null,
    /* Código curto: dificuldade, semente, ganhou, pontos (ou casas certas, se desistiu) e tempo. */
    code: {
      pre: "SUD", bits: [3, 16, 1, 13, 14],
      pack(x) {
        const di = DIFFS.findIndex(d => d.id === x.d), sd = Sala.duelCode.seedNum(x.b), w = x.s > 0 ? 1 : 0;
        if (di < 0 || sd < 0) return null;
        return [di, sd, w, w ? Math.round(x.s) : Math.round(x.p || 0), Math.min(16383, Math.round(x.t) || 0)];
      },
      unpack(v) {
        if (!DIFFS[v[0]] || (v[2] && !v[3]) || (!v[2] && v[3] > 81)) return null;
        return { d: DIFFS[v[0]].id, b: Sala.duelCode.seedStr(v[1]), w: v[2], s: v[2] ? v[3] : 0, p: v[2] ? 0 : v[3], t: v[4] };
      }
    },
    duelOk(D) {
      if (!DIFFS.some(x => x.id === D.d)) return false;
      if (Sala.duelCode.seedNum(D.b) >= 0) return true; /* semente curta (Fase 6.1) */
      const p = unpackBoard(D.b); return !!p && p.filter(Boolean).length >= 17 && count(p.slice(), 2) === 1; },
    dailyPlaying() { const d = store.get("sudoku:dia", null); return !!(d && d.daily === daily.today() && !d.done && !d.practice && d.vals.some((v, i) => v && !d.puzzle[i])); },
    meta() {
      const out = [];
      if (S || load()) { if (progress()) out.push({ text: "Jogo a meio · " + fmtTime(S.time), cls: "blue" }); }
      const b = ranking.best("sudoku", (S && S.diff) || "medium");
      if (b) out.push({ text: "Recorde " + fmtNum(b.score) + " pts" });
      return out;
    },
    help, mount, unmount, tick, onKey, save, esquece() { S = null; }
  });
})();
