/* Sala de Espera — Elétrico (id "cobra": era a Cobra até à versão 25).
   As regras, as sementes, os pontos e os duelos são os mesmos; mudou o que se vê: um elétrico, à noite,
   a apanhar passageiros pela calçada. A "maçã" do código é um passageiro e a "dourada" um fadista. */
(function () {
  "use strict";
  const { el, fmtNum, fmtTime, store, sound, vibrate, motion, fx, modal, ranking, ui, finish } = Sala;

  const SPEEDS = [{ id: "lenta", label: "Lenta", ms: 170, mult: 1 }, { id: "normal", label: "Normal", ms: 120, mult: 2 }, { id: "rapida", label: "Rápida", ms: 85, mult: 3 }];
  const MODES = [{ id: "paredes", label: "Com paredes", suffix: "" }, { id: "livre", label: "Sem paredes", suffix: "-livre" }];
  const N = 20, APPLE = 10, GOLD = 50, GOLD_STEPS = 45, GOLD_CHANCE = .2;
  const speedOf = id => SPEEDS.find(s => s.id === id) || SPEEDS[1];
  const keyOf = (sp, mo) => sp + (MODES.find(m => m.id === mo) || MODES[0]).suffix;
  const labelOf = (sp, mo) => speedOf(sp).label + (mo === "livre" ? " · sem paredes" : "");
  const DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };

  let S = null, els = null, cv = null, cx = null, raf = 0, last = 0, acc = 0, queue = [], swipe = null, born = 0, deadAt = 0, duelD = null;
  const KEY = () => duelD ? "cobra:duelo" : "cobra";
  const parseKey = k => { const livre = /-livre$/.test(k); return { speed: k.replace(/-livre$/, ""), mode: livre ? "livre" : "paredes" }; };
  let frac = 1, visto = 0, bgCache = null, bgKey = "";

  /* ---------- Estado ---------- */
  /* As maçãs saem da semente do jogo, pela ordem (a n.ª maçã aparece sempre no mesmo sítio, se estiver livre):
     o mesmo jogo dá para mandar num duelo. */
  function fresh(speed, mode, seed) {
    const m = N / 2 | 0;
    return { speed, mode, seed: seed || Sala.duel.newSeed(), appleN: 0, snake: [[m, 6], [m, 5], [m, 4]], dir: [0, 1], apple: null, gold: null, score: 0, apples: 0, golds: 0, time: 0, state: "ready", grow: 0, rota: "2:", troco: null, corrido: 0 };
  }
  function load() {
    const d = store.get(KEY(), null);
    if (d && d.snake && d.snake.length && (!duelD || d.bid === duelD.bid)) {
      S = d; rasto = []; brilhos = []; frac = 1; if (S.state === "run") S.state = "pause";
      if (!S.seed) { S.seed = Sala.duel.newSeed(); S.appleN = 0; S.legacy = true; } /* jogo de antes das sementes: não dá para desafiar */
      return true;
    }
    return false;
  }
  const save = () => { if (S) store.set(KEY(), S); };

  /* ---------- Fantasma (js/fantasma.js) ----------
     O caminho fica escrito casa a casa ("rota", com o troço por fechar em "troco"); "corrido" são os milésimos de jogo.
     O elétrico do outro faz o caminho dele ao mesmo tempo, sem tocar em nada. */
  let fan = null;
  const LETRA = d => d[0] < 0 ? "U" : d[0] ? "D" : d[1] < 0 ? "L" : "R";
  function regista(come) {
    if (S.rota == null) return;
    const l = LETRA(S.dir);
    if (S.troco && (S.troco[0] !== l || S.troco[1] > 40000)) fecha("");
    if (S.troco) S.troco[1]++; else S.troco = [l, 1];
    if (come) fecha(come);
  }
  function fecha(c) { S.rota += S.troco[0] + S.troco[1].toString(36) + c; S.troco = null; if (S.rota.length > 8000) S.rota = null; }
  const rota = () => S.rota ? S.rota + (S.troco ? S.troco[0] + S.troco[1].toString(36) : "") : null;
  function rival() {
    if (fan || !duelD || !S || S.corrido == null) return;
    const t = Sala.fantasma.registo(); if (!t) return;
    const f = fresh(S.speed, S.mode, S.seed);
    fan = SalaLogica.fantasma.eletrico(t, { n: N, corpo: f.snake, mult: speedOf(S.speed).mult, ritmo: a => ritmo(a) });
    fan.anda(S.corrido);
  }
  const prefs = () => store.get("cobraPrefs", { speed: "normal", mode: "paredes" });
  const lastDiff = () => S ? keyOf(S.speed, S.mode) : keyOf(prefs().speed, prefs().mode);

  function newGame(speed, mode) {
    const p = prefs();
    if (duelD) { const k = parseKey(duelD.d); S = fresh(k.speed, k.mode, duelD.b); S.bid = duelD.bid; }
    else {
      speed = speed || (S && S.speed) || p.speed; mode = mode || (S && S.mode) || p.mode;
      store.set("cobraPrefs", { speed, mode });
      S = fresh(speed, mode);
    }
    fan = null; queue = []; acc = 0; frac = 1; brilhos = []; rasto = [3, 2, 1].map(k => [N / 2 | 0, k]);
    S.apple = nextApple(); born = performance.now();
    save(); if (els) { els.wrap.classList.remove("shake"); syncSegs(); msg(""); draw(); stats(); }
  }
  function askNew(speed, mode) {
    if (!S || S.state === "over" || S.state === "ready" || !S.score) return newGame(speed, mode);
    if (S.state === "run") pause();
    modal.open({
      title: "Começar outro jogo?",
      body: "<p>Este jogo (" + fmtNum(S.score) + " pontos) fica sem efeito e não entra no ranking.</p>",
      actions: [{ label: "Continuar este", onClick: syncSegs }, { label: "Novo jogo", primary: true, onClick: () => newGame(speed, mode) }],
      onClose: syncSegs
    });
  }

  /* Casa livre tirada da semente: tenta as casas que a semente der; se estiverem todas ocupadas, a seguinte livre. */
  function freeCell(what) {
    const busy = new Set(S.snake.map(p => p[0] * N + p[1]));
    if (S.apple) busy.add(S.apple[0] * N + S.apple[1]);
    if (S.gold) busy.add(S.gold.p[0] * N + S.gold.p[1]);
    if (busy.size >= N * N) return null;
    const rnd = Sala.rng("cobra:" + S.seed + ":" + what);
    for (let k = 0; k < 60; k++) { const i = rnd() * N * N | 0; if (!busy.has(i)) return [i / N | 0, i % N]; }
    let i = rnd() * N * N | 0; while (busy.has(i)) i = (i + 1) % (N * N);
    return [i / N | 0, i % N];
  }
  const nextApple = () => freeCell("a:" + (S.appleN++));
  const ritmo = passageiros => speedOf(S.speed).ms * Math.max(.55, 1 - passageiros * .012), interval = () => ritmo(S.apples);

  /* ---------- Jogo ---------- */
  function start() { if (S.state === "ready" || S.state === "pause") { acc = frac < 1 ? frac * interval() : interval(); /* continua a meio da casa, ou parte logo */ S.state = "run"; last = performance.now(); sound.tap(); syncPause(); lock(true); } }
  function pause() { if (S.state === "run") { S.state = "pause"; save(); syncPause(); lock(false); draw(); } }
  /* Com o jogo a correr, a página não desliza: um dedo fora do tabuleiro não faz scroll sem querer. */
  function lock(on) { document.documentElement.classList.toggle("cb-lock", !!on); if (on) scrollTo(0, 0); }
  function togglePause() { if (S.state === "run") pause(); else if (S.state !== "over") start(); }
  function turn(name) {
    if (!S || S.state === "over") return;
    const d = DIRS[name], ref = queue.length ? queue[queue.length - 1] : S.dir;
    if (S.state !== "run") {
      /* Ao arrancar não deixa virar para trás (contra o próprio corpo). */
      if (!(d[0] === -ref[0] && d[1] === -ref[1])) queue = [d];
      start(); return;
    }
    if ((d[0] === ref[0] && d[1] === ref[1]) || (d[0] === -ref[0] && d[1] === -ref[1])) return;
    if (queue.length < 3) queue.push(d);
  }
  function step() {
    if (queue.length) S.dir = queue.shift();
    const h = S.snake[0];
    let r = h[0] + S.dir[0], c = h[1] + S.dir[1];
    if (S.mode === "livre") { r = (r + N) % N; c = (c + N) % N; }
    else if (r < 0 || c < 0 || r >= N || c >= N) return die();
    const tailMoves = S.grow === 0;
    const body = tailMoves ? S.snake.slice(0, -1) : S.snake;
    if (body.some(p => p[0] === r && p[1] === c)) return die();
    S.snake.unshift([r, c]);
    const mult = speedOf(S.speed).mult;
    let ate = false, come = "";
    if (S.apple && S.apple[0] === r && S.apple[1] === c) {
      S.score += APPLE * mult; S.apples++; S.grow += 1; ate = true; come = "+";
      brilhos.push({ p: [r, c], s: "+" + APPLE * mult, t0: performance.now() }); sound.sino(); vibrate(10);
      S.apple = null; S.apple = nextApple(); born = performance.now();
      if (!S.gold && Sala.rng("cobra:" + S.seed + ":gc:" + S.apples)() < GOLD_CHANCE) { const p = freeCell("g:" + S.apples); if (p) S.gold = { p, life: GOLD_STEPS, born: performance.now() }; }
    }
    if (S.gold && S.gold.p[0] === r && S.gold.p[1] === c) {
      S.score += GOLD * mult; S.golds++; S.grow += 2; S.gold = null; ate = true; come = "*";
      brilhos.push({ p: [r, c], s: "+" + GOLD * mult, o: true, t0: performance.now() }); sound.sino(); sound.line(); vibrate(25);
    }
    regista(come);
    if (S.gold && --S.gold.life <= 0) S.gold = null;
    if (S.grow > 0) S.grow--; else { rasto.unshift(S.snake.pop()); rasto.length = Math.min(rasto.length, 8); } /* rasto: só para os carris */
    if (ate) stats();
    if (!S.apple) return die(true); /* encheu o tabuleiro */
  }
  function die(full) {
    S.state = "over"; deadAt = performance.now(); lock(false); save(); syncPause(); draw(); stats();
    if (full) { msg("Encheste a cidade toda!"); }
    else {
      sound.boom(); vibrate([40, 40, 90]);
      if (els) {
        els.wrap.classList.remove("shake"); void els.wrap.offsetWidth; els.wrap.classList.add("shake");
        const rc = cv.getBoundingClientRect(), { M, cs } = medidas(), h = S.snake[0];
        fx.burst(rc.left + M + (h[1] + .5) * cs, rc.top + M + (h[0] + .5) * cs);
      }
    }
    if (!S.score && !duelD) { Sala.stats.record("cobra", keyOf(S.speed, S.mode), { time: S.time, score: 0 }); msg("Sem pontos desta vez. Tenta outra vez.", true); return; }
    msg(duelD ? "Duelo terminado." : full ? "" : "Fim da linha.", !full);
    const lbl = labelOf(S.speed, S.mode), dD = duelD;
    setTimeout(() => {
      if (!els || S.state !== "over") return;
      finish({
        game: "cobra", diff: keyOf(S.speed, S.mode), diffLabel: lbl, title: full ? "Ganhaste" : "Fim da linha", score: S.score, time: S.time, duel: dD, progress: S.snake.length,
        breakdown: [["Modo", lbl], ["Passageiros", fmtNum(S.apples)], ["Fadistas", fmtNum(S.golds)], ["Carruagens", fmtNum(S.snake.length)], ["Tempo", fmtTime(S.time)]],
        extra: { len: S.snake.length }, onNew: () => newGame(),
        challenge: S.legacy ? null : { d: keyOf(S.speed, S.mode), b: S.seed, p: S.snake.length }
      });
    }, motion() ? 900 : 200);
  }

  /* ---------- Ciclo ---------- */
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(250, now - (last || now)); last = now;
    if (S.state === "run") {
      if (modal.isOpen || document.hidden) { pause(); return; }
      acc += dt; if (S.corrido != null) S.corrido += dt; if (fan) fan.anda(dt);
      let guard = 0;
      while (acc >= interval() && S.state === "run" && guard++ < 5) { acc -= interval(); step(); }
      frac = S.state === "run" ? Math.min(1, acc / interval()) : 1;
    } else {
      if (S.state !== "pause") frac = 1;
      if (now - visto < 90 && !brilhos.length) return; /* parado, bastam poucas imagens por segundo */
    }
    visto = now; draw(now);
  }

  /* ---------- Desenho ----------
     Vista de cima. O chão (calçada, telhados e candeeiros) desenha-se uma vez; em cada imagem vão por cima os
     carris, as pessoas, o elétrico e a noite, que é uma máscara escura com as luzes recortadas. */
  const VIVOS = ["#C2452D", "#2C6FD8", "#17805C", "#E8E2D2", "#8C4FA8"];
  const dprDe = () => Math.min(2.5, devicePixelRatio || 1);
  let luz = null, lx = null, rasto = [], brilhos = [], candeeiros = [], moldes = {};
  const medidas = () => { const size = cv.width / dprDe(), M = Math.round(size * .02) + 5; return { size, M, cs: (size - 2 * M) / N }; };
  function background() {
    const { size, M, cs } = medidas(), dpr = dprDe(), livre = S.mode === "livre", key = size + "|" + dpr + "|" + livre;
    if (bgKey === key) return bgCache;
    bgKey = key; moldes = {}; bgCache = document.createElement("canvas"); bgCache.width = bgCache.height = cv.width;
    const b = bgCache.getContext("2d"), r = Sala.rng("calcada"), G = N * cs; b.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (livre) { b.fillStyle = "#6f6a5e"; b.fillRect(0, 0, size, size); }
    else { /* telhados à volta */
      b.fillStyle = "#7c2918"; b.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 6) for (let x = (y / 6 % 2) * 5 - 5; x < size; x += 10) { b.fillStyle = "hsl(" + (10 + r() * 9) + " " + (56 + r() * 12) + "% " + (31 + r() * 13) + "%)"; b.beginPath(); rrect(b, x, y, 9, 7.5, 3); b.fill(); }
      b.fillStyle = "#2a130c"; b.fillRect(M - 4, M - 4, G + 8, G + 8);
    }
    /* Calçada: pedras claras com a onda de basalto. */
    b.fillStyle = "#8f897b"; b.fillRect(M, M, G, G);
    const p = cs / 4, a = livre ? 0 : M, z = livre ? size : M + G;
    for (let y = a; y < z - .5; y += p) for (let x = a; x < z - .5; x += p) {
      const u = (x - M) / cs, w = (y - M) / cs, f = ((w + Math.sin(u * Math.PI / 2.5) * .8) % 4 + 4) % 4, preta = f < 1.15, l = preta ? 27 + r() * 9 : 74 + r() * 14;
      b.fillStyle = "hsl(" + (preta ? 218 : 42) + " " + (preta ? 12 : 14) + "% " + l + "%)"; b.fillRect(x + r() * .5 + .3, y + r() * .5 + .3, Math.min(p, z - x) - 1, Math.min(p, z - y) - 1);
    }
    candeeiros = [];
    for (let k = 0; k < 4; k++) { const q = M + (k + .5) * G / 4; candeeiros.push([M / 2, q], [size - M / 2, q]); if (k % 2) candeeiros.push([q - G / 8, M / 2], [q - G / 8, size - M / 2]); }
    candeeiros.forEach(([x, y]) => { b.fillStyle = "#12151d"; b.beginPath(); b.arc(x, y, M * .42, 0, 7); b.fill(); b.fillStyle = "#fff1c2"; b.beginPath(); b.arc(x, y, M * .24, 0, 7); b.fill(); });
    return bgCache;
  }
  /* O que se repete em cada imagem (carruagens e poças de luz) desenha-se uma vez e depois só se carimba:
     um elétrico com cem carruagens tem de continuar fluido num telemóvel antigo. */
  function molde(nome, lado, f) {
    if (!moldes[nome]) { const m = moldes[nome] = document.createElement("canvas"), k = dprDe(); m.width = m.height = Math.ceil(lado * k); const g = m.getContext("2d"); g.scale(m.width / lado, m.width / lado); f(g); }
    return moldes[nome];
  }
  function rrect(g, x, y, w, h, r) { if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function draw(now) {
    if (!cx || !S) return;
    now = now || performance.now();
    const { size, M, cs } = medidas(), dpr = dprDe(), G = N * cs, anim = motion(), t = anim ? frac : 1, livre = S.mode === "livre";
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(background(), 0, 0); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* Caminho sem saltos: quem sai por um lado entra pelo outro, por isso desfaz-se o salto e desenha-se em cada volta. */
    const P = []; let ox = 0, oy = 0;
    S.snake.concat(rasto).forEach(p => { const q = P[P.length - 1]; if (q) { const dx = p[1] + ox - q[0], dy = p[0] + oy - q[1]; if (dx > N / 2) ox -= N; else if (dx < -N / 2) ox += N; if (dy > N / 2) oy -= N; else if (dy < -N / 2) oy += N; } P.push([p[1] + ox, p[0] + oy]); });
    const n = S.snake.length, cru = d => { const s = Math.max(0, Math.min(P.length - 1, d + 1 - t)), i = Math.min(P.length - 2, s | 0), a = P[i], b = P[i + 1], f = s - i; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
    /* Ponto a d casas da frente, com as curvas arredondadas pela média dos vizinhos. */
    const em = d => { let x = 0, y = 0; for (const o of [-.4, -.2, 0, .2, .4]) { const p = cru(Math.max(d + o, 0)); x += p[0]; y += p[1]; } return [M + (x / 5 + .5) * cs, M + (y / 5 + .5) * cs]; };
    const ang = d => { const a = em(d), b = em(d + .5); return a[0] === b[0] && a[1] === b[1] ? Math.atan2(S.dir[0], S.dir[1]) : Math.atan2(a[1] - b[1], a[0] - b[0]); };
    const voltas = livre ? [...new Set(P.map(p => Math.floor(p[0] / N) + "," + Math.floor(p[1] / N)))].map(k => k.split(",").map(v => -v * G)) : [[0, 0]];
    /* No limite, a carruagem vê-se dos dois lados. */
    if (livre) voltas.slice().forEach(([a, b]) => { for (const [x, y] of [[G, 0], [-G, 0], [0, G], [0, -G]]) if (!voltas.some(v => Math.abs(v[0] - a - x) + Math.abs(v[1] - b - y) < 1)) voltas.push([a + x, b + y]); });
    const emCada = f => voltas.forEach(([x, y]) => { cx.save(); cx.translate(x, y); f(); cx.restore(); });
    cx.save(); cx.beginPath(); cx.rect(livre ? 0 : M - 3, livre ? 0 : M - 3, livre ? size : G + 6, livre ? size : G + 6); cx.clip();
    emCada(() => { /* carris */
      const fim = Math.min(n + 6, P.length - 1);
      for (const lado of [-1, 1]) for (let d = n - 1.4; d < fim; d += .34) { /* debaixo do elétrico não se veem */
        const a = em(d), b = em(d + .34), q = ang(d) + Math.PI / 2, o = lado * cs * .19, al = d < n ? 1 : Math.max(0, 1 - (d - n) / 6);
        cx.strokeStyle = "rgba(40,44,56," + al * .85 + ")"; cx.lineWidth = Math.max(2, cs * .1); cx.beginPath(); cx.moveTo(a[0] + Math.cos(q) * o, a[1] + Math.sin(q) * o); cx.lineTo(b[0] + Math.cos(q) * o, b[1] + Math.sin(q) * o); cx.stroke();
        cx.strokeStyle = "rgba(222,230,245," + al * .8 + ")"; cx.lineWidth = Math.max(.8, cs * .035); cx.stroke();
      }
    });
    const lugar = p => [M + (p[1] + .5) * cs, M + (p[0] + .5) * cs], gente = [];
    if (S.apple) gente.push([...lugar(S.apple), 0]); if (S.gold) gente.push([...lugar(S.gold.p), 1]);
    if (S.apple) pessoa(...lugar(S.apple), cs, now, anim);
    if (S.gold) fadista(...lugar(S.gold.p), cs, now, anim);
    const pos = S.snake.map((_, k) => em(k)), dentro = (x, y, r) => x > -r && y > -r && x < size + r && y < size + r;
    voltas.forEach(([vx, vy]) => { for (let k = n - 1; k >= 0; k--) { const x = pos[k][0] + vx, y = pos[k][1] + vy; if (dentro(x, y, cs)) carro(x, y, ang(k), cs, k === 0 ? "frente" : k === n - 1 ? "cauda" : "meio"); } });
    cx.restore();
    /* A noite: máscara em ponto pequeno (chega para luz difusa) com as luzes recortadas, e depois o brilho quente. */
    const q4 = Math.max(2, Math.round(size / 4)); if (!luz || luz.width !== q4) { luz = document.createElement("canvas"); luz.width = luz.height = q4; lx = luz.getContext("2d"); }
    lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalCompositeOperation = "source-over"; lx.globalAlpha = 1; lx.clearRect(0, 0, q4, q4); lx.fillStyle = "rgba(8,16,58,.72)"; lx.fillRect(0, 0, q4, q4); lx.scale(q4 / size, q4 / size); lx.globalCompositeOperation = "destination-out";
    const poca = (g, x, y, r, c) => { if (dentro(x, y, r)) g.drawImage(molde(c.join(), 48, m => { const q = m.createRadialGradient(24, 24, 0, 24, 24, 24); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); m.fillStyle = q; m.fillRect(0, 0, 48, 48); }), x - r, y - r, r * 2, r * 2); };
    const furo = f => ["rgba(0,0,0," + f + ")", "rgba(0,0,0," + f * .6 + ")", "rgba(0,0,0,0)"];
    gente.forEach(([x, y, o]) => poca(lx, x, y, cs * (o ? 4 : 3), furo(.95))); candeeiros.forEach(([x, y]) => poca(lx, x, y, cs * 4.4, furo(.75)));
    const cone = (g, abre, f) => voltas.forEach(([vx, vy]) => { const [x0, y0] = em(0), x = x0 + vx, y = y0 + vy, a = ang(0), L = cs * 8.5; if (x < -L || y < -L || x > size + L || y > size + L) return; const q = g.createRadialGradient(x, y, 0, x, y, L); f.forEach((v, i) => q.addColorStop(i / (f.length - 1), v)); g.fillStyle = q; abre.forEach(ab => { g.beginPath(); g.moveTo(x, y); g.arc(x, y, L, a - ab, a + ab); g.fill(); }); });
    voltas.forEach(([vx, vy]) => { pos.forEach(([x, y]) => poca(lx, x + vx, y + vy, cs * 1.9, furo(.7))); });
    lx.globalAlpha = .26; cone(lx, [.5, .43, .36, .29, .22, .15], furo(1)); lx.globalAlpha = 1;
    cx.imageSmoothingEnabled = true; cx.drawImage(luz, 0, 0, size, size);
    cx.globalCompositeOperation = "lighter";
    cx.globalAlpha = .42; cone(cx, [.42, .3, .18], ["rgba(255,214,130,.34)", "rgba(255,190,90,0)"]); cx.globalAlpha = 1;
    gente.forEach(([x, y, o]) => poca(cx, x, y, cs * 2.4, [o ? "rgba(255,190,60,.42)" : "rgba(255,170,80,.24)", "rgba(0,0,0,0)"]));
    candeeiros.forEach(([x, y]) => { poca(cx, x, y, cs * 3.4, ["rgba(255,150,50,.32)", "rgba(0,0,0,0)"]); poca(cx, x, y, cs * .7, ["rgba(255,240,200,.95)", "rgba(0,0,0,0)"]); });
    cx.globalCompositeOperation = "source-over";
    if (fan && Sala.fantasma.ver()) espectro(cs, M, now);
    if (livre) { cx.strokeStyle = "rgba(233,174,43,.7)"; cx.lineWidth = 2; cx.setLineDash([7, 7]); cx.strokeRect(M - 1, M - 1, G + 2, G + 2); cx.setLineDash([]); }
    /* Pontos a subir de onde entrou o passageiro */
    cx.textAlign = "center"; cx.textBaseline = "middle"; cx.lineJoin = "round";
    brilhos = brilhos.filter(b => now - b.t0 < 850);
    brilhos.forEach(b => { const k = (now - b.t0) / 850, [x, y] = lugar(b.p), Y = Math.max(16, y - cs * (.8 + (anim ? k * 1.2 : 0))); cx.globalAlpha = 1 - k * k; if (anim) { cx.strokeStyle = "#ffdc7a"; cx.lineWidth = 3 * (1 - k); cx.beginPath(); cx.arc(x, y, cs * (.5 + k * 1.8), 0, 7); cx.stroke(); } cx.font = "750 " + (b.o ? 26 : 20) + "px Jost,sans-serif"; cx.lineWidth = 5; cx.strokeStyle = "#101B36"; const X = Math.max(26, Math.min(size - 26, x)); cx.strokeText(b.s, X, Y); cx.fillStyle = "#fff"; cx.fillText(b.s, X, Y); cx.globalAlpha = 1; });
    /* Convite: no terço de cima, ou em baixo se o elétrico estiver em cima. */
    if (S.state === "ready" || S.state === "pause") {
      const toque = matchMedia("(hover:none) and (pointer:coarse)").matches, pausa = S.state === "pause", k = Math.min(1.15, size / 400), low = pausa && S.snake[0][0] < N / 2, y = low ? size * .78 : size * .2;
      cx.fillStyle = "rgba(5,10,28,.84)"; cx.beginPath(); rrect(cx, size / 2 - 158 * k, y - 44 * k, 316 * k, 88 * k, 22 * k); cx.fill();
      cx.fillStyle = "#F6F4EC"; cx.font = "700 " + 28 * k + "px Jost,sans-serif"; cx.fillText(pausa ? "Em pausa" : toque ? "Desliza para partir" : "Carrega numa seta", size / 2, y - 13 * k);
      cx.font = "450 " + 16.5 * k + "px Jost,sans-serif"; cx.fillText(pausa ? (toque ? "Desliza para continuar." : "Carrega numa seta para continuar.") : "Apanha quem espera. Não batas em ti.", size / 2, y + 19 * k);
    }
  }
  /* O elétrico do outro: uma fita de luz pálida, por cima da noite. Acabada a viagem dele, desvanece. */
  let fanFim = 0;
  function espectro(cs, M, now) {
    if (!fan.fim) fanFim = 0; else if (!fanFim) fanFim = now;
    const alfa = fan.fim ? Math.max(0, 1 - (now - fanFim) / 1800) : 1; if (!alfa) return;
    const f = motion() ? fan.parte() : 1, c = fan.antes ? fan.corpo.concat([fan.antes]) : fan.corpo, X = v => M + (v + .5) * cs, g = cx;
    g.save(); g.beginPath(); g.rect(M, M, N * cs, N * cs); g.clip(); g.lineCap = g.lineJoin = "round"; g.beginPath();
    let cab = null;
    for (let k = 0; k < c.length - 1; k++) { /* da cabeça para a cauda; quem sai por um lado entra pelo outro */
      const [r1, c1] = c[k]; let [r0, c0] = c[k + 1];
      if (Math.abs(r1 - r0) > 1) r0 = r1 + Math.sign(r0 - r1) * -1; if (Math.abs(c1 - c0) > 1) c0 = c1 + Math.sign(c0 - c1) * -1;
      const a = [X(c0), X(r0)], b = [X(c1), X(r1)], meio = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], ult = k === c.length - 2 && fan.antes;
      if (!k) { cab = meio; g.moveTo(...meio); g.lineTo(...a); } else { g.moveTo(...b); g.lineTo(...(ult ? meio : a)); }
    }
    g.globalAlpha = alfa * .28; g.strokeStyle = "#9fd0ff"; g.lineWidth = cs * .95; g.stroke();
    g.globalAlpha = alfa * .62; g.strokeStyle = "#e4f2ff"; g.lineWidth = cs * .34; g.stroke();
    if (cab) {
      g.globalAlpha = alfa * .9; g.fillStyle = "#fff"; g.beginPath(); g.arc(cab[0], cab[1], cs * .3, 0, 7); g.fill();
      g.font = "650 " + Math.max(11, cs * .62) + "px Jost,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 4; g.strokeStyle = "#101B36";
      const w = g.measureText(duelD.n).width / 2 + 4, x = Math.max(M + w, Math.min(M + N * cs - w, cab[0])), y = cab[1] < M + cs * 1.6 ? cab[1] + cs * 1.15 : cab[1] - cs * 1.05;
      g.strokeText(duelD.n, x, y); g.fillText(duelD.n, x, y);
    }
    g.restore();
  }
  function carro(x, y, a, C, tipo) {
    const D = C * 1.5, m = molde(tipo, D, g => { g.translate(D / 2, D / 2); carruagem(g, C, tipo === "frente", tipo === "cauda"); });
    cx.save(); cx.translate(x, y); cx.rotate(a); cx.drawImage(m, -D / 2, -D / 2, D, D); cx.restore();
  }
  function carruagem(g, C, frente, cauda) {
    const L = C * 1.03, B = C * .96, u = C / 34;
    g.fillStyle = "rgba(0,0,0,.38)"; g.beginPath(); rrect(g, -L / 2 + 2 * u, -B / 2 + 4 * u, L, B, 6 * u); g.fill();
    g.fillStyle = "#1a1f30"; g.fillRect(-L / 2 - 4 * u, -2.5 * u, L + 4 * u, 5 * u);
    const am = g.createLinearGradient(0, -B / 2, 0, B / 2); am.addColorStop(0, "#ffcf4d"); am.addColorStop(.5, "#eeb022"); am.addColorStop(1, "#b97c0e");
    g.fillStyle = am; g.beginPath(); rrect(g, -L / 2, -B / 2, L, B, frente ? [6 * u, B * .42, B * .42, 6 * u] : cauda ? [B * .36, 5 * u, 5 * u, B * .36] : 5 * u); g.fill();
    g.fillStyle = "#17213d"; for (let k = 0; k < 3; k++) { g.fillRect(-L * .36 + k * L * .25, -B / 2 + u, L * .17, 2.8 * u); g.fillRect(-L * .36 + k * L * .25, B / 2 - 3.8 * u, L * .17, 2.8 * u); }
    g.fillStyle = "#f3ecd9"; g.beginPath(); rrect(g, -L * .42, -B * .32, L * .8, B * .64, 5 * u); g.fill();
    if (frente) { g.strokeStyle = "#22283c"; g.lineWidth = 2.4 * u; /* o pantógrafo, dobrado para a frente: visto de cima parece uma seta, e tem de apontar para onde o elétrico vai */ g.beginPath(); g.moveTo(-L * .2, -5 * u); g.lineTo(L * .14, 0); g.lineTo(-L * .2, 5 * u); g.moveTo(-L * .2, -8 * u); g.lineTo(-L * .2, 8 * u); g.stroke(); g.fillStyle = "#17213d"; g.beginPath(); rrect(g, L * .33, -B * .28, 4 * u, B * .56, 2 * u); g.fill(); g.fillStyle = "#fff8d4"; g.beginPath(); g.arc(L / 2 - 2 * u, 0, 4.4 * u, 0, 7); g.fill(); }
    if (cauda) { g.fillStyle = "#ff4b34"; g.fillRect(-L / 2, -B * .3, 3.4 * u, 5 * u); g.fillRect(-L / 2, B * .3 - 5 * u, 3.4 * u, 5 * u); }
  }
  function pessoa(x, y, C, now, anim) {
    const g = cx, k = anim ? Math.min(1, (now - born) / 220) : 1, s = C / 24 * (.5 + .5 * k), n = S.appleN || 0, chapeu = n % 2 === 1;
    g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.ellipse(2, 5, 13, 9, 0, 0, 7); g.fill();
    g.fillStyle = VIVOS[n % 5]; g.beginPath(); g.ellipse(0, 2, 12.5, 8, 0, 0, 7); g.fill();
    g.fillStyle = "#e6b48c"; g.beginPath(); g.arc(12, -4 + (anim ? Math.sin(now / 140) * 3 : 0), 3.4, 0, 7); g.arc(-12, 2, 3.2, 0, 7); g.fill(); /* acena */
    g.fillStyle = chapeu ? "#3a2415" : "#5b3418"; g.beginPath(); g.arc(0, 0, chapeu ? 8.5 : 6.8, 0, 7); g.fill();
    if (chapeu) { g.fillStyle = "#56371f"; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.strokeStyle = "#E9AE2B"; g.lineWidth = 1.6; g.stroke(); }
    g.restore();
  }
  /* O fadista: vê-se a guitarra; o anel à volta é o tempo que falta para se ir embora. */
  function fadista(x, y, C, now, anim) {
    const g = cx, f = S.gold.life / GOLD_STEPS, s = C / 25 * (anim ? 1 + .06 * Math.sin(now / 120) : 1);
    g.strokeStyle = "rgba(10,16,40,.8)"; g.lineWidth = Math.max(3.5, C * .22); g.beginPath(); g.arc(x, y, C * .78, 0, 7); g.stroke(); g.strokeStyle = "#ffcf4d"; g.lineWidth = Math.max(2, C * .13); g.beginPath(); g.arc(x, y, C * .78, -Math.PI / 2, -Math.PI / 2 + f * 6.283); g.stroke();
    g.save(); g.translate(x, y); g.scale(s, s); g.rotate(-.6); g.fillStyle = "#8a4a16"; g.beginPath(); g.ellipse(-4, 0, 11, 10, 0, 0, 7); g.fill(); g.fillStyle = "#E9AE2B"; g.beginPath(); g.ellipse(-4, 0, 9, 8, 0, 0, 7); g.fill(); g.fillStyle = "#17213d"; g.beginPath(); g.arc(-3, 0, 3, 0, 7); g.fill(); g.fillStyle = "#5b2d0c"; g.fillRect(5, -2, 12, 4); g.beginPath(); g.arc(18, 0, 5, 0, 7); g.fill(); g.restore();
  }

  /* ---------- Ecrã ---------- */
  function mount(c, opts) {
    const wantDuel = (opts && opts.duel) || null;
    if (!!wantDuel !== !!duelD || (wantDuel && duelD && wantDuel.bid !== duelD.bid)) { save(); S = null; }
    duelD = wantDuel; fan = null;
    if (!S && !load()) newGame();
    if (!S.apple && S.state !== "over") S.apple = nextApple();
    els = c;
    c.stats.innerHTML = ui.stat("Pontos", "cb-score", "hl") + ui.stat("Recorde", "cb-best") + ui.stat("Carruagens", "cb-len") + ui.stat("Tempo", "cb-time");
    const wrap = el("div", { class: "cb-wrap", id: "cb-wrap" });
    cv = el("canvas", { class: "cb-canvas", id: "cb-canvas", role: "img", "aria-label": "A cidade à noite, vista de cima, com o elétrico" });
    wrap.appendChild(cv); cx = cv.getContext("2d");
    c.board.append(wrap, el("div", { class: "msg", id: "cb-msg", role: "status" }));
    els.wrap = wrap;
    const segS = ui.seg(SPEEDS, S.speed, id => askNew(id, S.mode), "Velocidade"); segS.id = "cb-speed";
    const segM = ui.seg(MODES, S.mode, id => askNew(S.speed, id), "Paredes"); segM.id = "cb-mode";
    const row = el("div", { class: "casino-actions" });
    const bP = el("button", { class: "btn", type: "button", id: "cb-pause" }); bP.onclick = () => { togglePause(); };
    const bN = el("button", { class: "btn", type: "button" }, ui.ICON.plus + (duelD ? "Jogo normal" : "Novo jogo")); bN.onclick = () => duelD ? Sala.go("cobra") : askNew();
    row.append(bP, bN);
    const tip = el("p", { class: "hint" }, '<span class="for-touch">Desliza o dedo no tabuleiro para mudar de direção.</span><span class="for-mouse">Setas ou <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> para virar, <kbd>Espaço</kbd> para pausa. Também dá para arrastar com o rato.</span>');
    if (duelD) c.controls.append(Sala.duel.tag(duelD), row, tip); else c.controls.append(row, segS, segM, tip);
    cv.addEventListener("pointerdown", e => { e.preventDefault(); swipe = swNew(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener("pointermove", e => {
      if (swipe) swMove(swipe, e, 22); /* dá para fazer várias curvas sem levantar o dedo */
    });
    cv.addEventListener("pointerup", () => { if (swipe && !swipe.moved && S.state !== "run" && S.state !== "over") start(); swipe = null; });
    cv.addEventListener("pointercancel", () => { swipe = null; });
    document.addEventListener("pointerdown", docDown);
    document.addEventListener("pointermove", docMove);
    document.addEventListener("pointerup", docUp);
    document.addEventListener("touchmove", noScroll, { passive: false });
    resize(); syncPause(); stats();
    if (S.state === "over") msg(duelD ? "Duelo terminado." : S.score ? "Fim da linha. Começa outra viagem quando quiseres." : "Sem pontos desta vez. Tenta outra vez.", true);
    else if (duelD) msg("Os passageiros esperam nos mesmos sítios, pela mesma ordem, que no jogo de " + duelD.n + ".");
    addEventListener("resize", resize);
    last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function unmount() {
    pause(); save(); lock(false); cancelAnimationFrame(raf); raf = 0; removeEventListener("resize", resize);
    document.removeEventListener("pointerdown", docDown); document.removeEventListener("pointermove", docMove);
    document.removeEventListener("pointerup", docUp); document.removeEventListener("touchmove", noScroll);
    els = null; cv = cx = null; docSwipe = null;
    fan = null; if (duelD) { S = null; duelD = null; }
  }
  /* Com o jogo a correr, deslizar em qualquer sítio do ecrã (fora dos botões) também vira o elétrico. */
  let docSwipe = null;
  function docDown(e) {
    if (!S || S.state !== "run" || e.target === cv || (e.target.closest && e.target.closest("button,input,dialog,a"))) return;
    docSwipe = swNew(e);
  }
  function docMove(e) { if (docSwipe) swMove(docSwipe, e, 26); }
  /* Só conta um gesto decidido: a distância feita nos últimos 160 ms. Um dedo pousado que escorrega devagar,
     ou que rola ao levantar, já não vira o elétrico a meio; um gesto em diagonal espera até ficar claro. */
  const SWIPE_WIN = 160;
  function swNew(e) { return { pts: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }], moved: false }; }
  function swMove(g, e, min) {
    const p = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    g.pts.push(p);
    while (g.pts.length > 1 && p.t - g.pts[0].t > SWIPE_WIN) g.pts.shift();
    const o = g.pts[0], dx = p.x - o.x, dy = p.y - o.y, ax = Math.abs(dx), ay = Math.abs(dy);
    if (Math.max(ax, ay) < min || Math.max(ax, ay) < 1.3 * Math.min(ax, ay)) return;
    turn(ax > ay ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    g.pts = [p]; g.moved = true;
  }
  function docUp() { docSwipe = null; }
  function noScroll(e) { if (S && S.state === "run" && !modal.isOpen) e.preventDefault(); }
  function resize() {
    if (!cv) return;
    const area = els.board, wide = innerWidth >= 900, deitado = ui.deitado();
    const size = Math.max(240, Math.floor(Math.min(innerWidth <= 600 ? innerWidth : area.clientWidth, 640, innerHeight - (deitado ? 24 : wide ? 130 : 230))));
    const dpr = dprDe();
    cv.style.width = cv.style.height = size + "px";
    cv.width = cv.height = Math.round(size * dpr);
    draw();
  }
  function stats() {
    const set = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
    set("cb-score", fmtNum(S.score)); set("cb-len", fmtNum(S.snake.length)); set("cb-time", fmtTime(S.time));
    const b = ranking.best("cobra", keyOf(S.speed, S.mode)); set("cb-best", b ? fmtNum(b.score) : "—");
  }
  function syncPause() {
    const b = document.getElementById("cb-pause"); if (!b) return;
    const running = S.state === "run";
    b.innerHTML = running ? '<svg viewBox="0 0 24 24"><path d="M9 5v14M15 5v14"/></svg>Pausa' : '<svg viewBox="0 0 24 24"><path d="M7 4l12 8-12 8z"/></svg>' + (S.state === "pause" ? "Continuar" : "Começar");
    b.disabled = S.state === "over";
  }
  function syncSegs() {
    [["cb-speed", SPEEDS, S.speed], ["cb-mode", MODES, S.mode]].forEach(([id, list, cur]) => {
      const s = document.getElementById(id); if (s) s.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", String(list[k].id === cur)));
    });
    syncPause();
  }
  function msg(t, bad) { const m = document.getElementById("cb-msg"); if (m) { m.textContent = t; m.className = "msg" + (bad ? " bad" : ""); } }

  function onKey(e) {
    const m = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down", A: "left", D: "right", W: "up", S: "down" }[e.key];
    if (m) { turn(m); e.preventDefault(); return; }
    if (e.key === " " || e.key === "p" || e.key === "P") { togglePause(); e.preventDefault(); return; }
    if (e.key === "Enter" && S.state === "over" && !duelD) { newGame(); e.preventDefault(); }
  }
  function tick() { if (S && S.state === "run") { S.time++; const n = document.getElementById("cb-time"); if (n) n.textContent = fmtTime(S.time); if (S.time % 10 === 0) save(); } }

  function help() {
    return "<h4>Objetivo</h4><p>Apanhar os passageiros e não bater em nada. A cada um, o elétrico ganha mais uma carruagem. Nunca para: só escolhes para onde vira.</p>" +
      "<h4>Controlos</h4><ul><li><b>Toque:</b> desliza o dedo no ecrã (dá para fazer várias curvas sem levantar o dedo).</li><li><b>Teclado:</b> setas ou <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>; <kbd>Espaço</kbd> põe em pausa.</li><li><b>Rato:</b> arrasta na cidade.</li><li>O jogo para sozinho quando sais da app ou abres uma janela.</li></ul>" +
      "<h4>Modos</h4><ul><li><b>Com paredes:</b> bater nas casas ou no próprio elétrico acaba a viagem.</li><li><b>Sem paredes:</b> sai de um lado e entra pelo outro; só acaba se bateres em ti.</li><li>A velocidade (Lenta, Normal ou Rápida) vai aumentando um pouco a cada passageiro.</li></ul>" +
      "<h4>Pontuação</h4><ul><li>Passageiro: 10 pontos × a velocidade (×1 Lenta, ×2 Normal, ×3 Rápida).</li><li>Às vezes aparece um fadista com a guitarra: vale 50 × a velocidade, dá duas carruagens e vai-se embora quando o anel à volta se esgota.</li><li>Cada combinação de velocidade e paredes tem o seu top 10.</li></ul>" +
      "<h4>Duelo</h4><p>No fim, <b>Desafiar</b> manda um link com a mesma velocidade, as mesmas paredes e os passageiros nos mesmos sítios, pela mesma ordem. Ganha quem fizer mais pontos; em empate, quem tiver mais carruagens.</p>" +
      "<p class=\"hint\">O Elétrico é a antiga Cobra: os teus recordes e duelos são os mesmos.</p>";
  }

  Sala.registerGame({
    statsKind: "score",
    id: "cobra", name: "Elétrico", ready: true, diffs: SPEEDS.map(s => ({ id: s.id, label: s.label })), rankModes: MODES,
    desc: "Apanhar passageiros pela cidade, sem bater em nada.",
    art: '<svg viewBox="0 0 36 36"><path d="M6 28h12V18h12V8" fill="none" stroke="var(--blue)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="30" cy="8" r="3.5" fill="var(--ink)"/><circle cx="9" cy="10" r="3" fill="var(--yellow)"/></svg>',
    lastDiff,
    duel: true,
    fantasma() { if (!S) return null; rival(); return { o: S, b: S.legacy ? null : S.seed, rota: rota(), t: S.time, v: S.score, un: "pts", rival: fan && { v: fan.pontos, fim: fan.fim } }; },
    /* Código curto: velocidade e paredes, semente, pontos e tamanho. O tempo não conta no Elétrico. */
    code: {
      pre: "COB", bits: [3, 16, 16, 10],
      pack(x) {
        const k = parseKey(x.d), si = SPEEDS.findIndex(s => s.id === k.speed), mi = MODES.findIndex(m => m.id === k.mode), sd = Sala.duelCode.seedNum(x.b);
        if (si < 0 || mi < 0 || sd < 0) return null;
        return [si * MODES.length + mi, sd, Math.round(x.s) || 0, Math.round(x.p) || 0];
      },
      unpack(v) {
        const sp = SPEEDS[Math.floor(v[0] / MODES.length)], mo = MODES[v[0] % MODES.length];
        return sp ? { d: keyOf(sp.id, mo.id), b: Sala.duelCode.seedStr(v[1]), s: v[2], p: v[3], t: 0, w: 0 } : null;
      }
    },
    duelOk: D => { const k = parseKey(D.d); return SPEEDS.some(x => x.id === k.speed) && /^[a-z0-9]{4,20}$/.test(D.b); },
    duelLabel: d => { const k = parseKey(d); return labelOf(k.speed, k.mode); },
    duelText: r => fmtNum(r.p) + " carruagens",
    meta() {
      const out = []; if (!S) load();
      if (S && (S.state === "pause" || S.state === "run") && S.score) out.push({ text: "Em pausa · " + fmtNum(S.score) + " pts", cls: "blue" });
      const k = lastDiff(), b = ranking.best("cobra", k); if (b) out.push({ text: "Recorde " + fmtNum(b.score) + " pts" });
      return out;
    },
    help, mount, unmount, tick, onKey, save, esquece() { S = null; }
  });
})();
