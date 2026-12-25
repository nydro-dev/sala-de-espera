/* Sala de Espera — Concelhos: descobrir um concelho pelo contorno, em seis tentativas.
   Há o concelho do dia (igual para todos, no desafio do dia) e o jogo livre. Os que se descobrem ficam carimbados
   no Passaporte (js/passaporte.js). Regras e calendário em js/logic/concelho.js; contornos em js/data/concelhos.js. */
(function () {
  "use strict";
  const { el, esc, fmtNum, fmtTime, store, sound, vibrate, motion, toast, ranking, ui, finish, daily } = Sala;
  const LC = SalaLogica.concelho, { N, TRIES, POINTS, dayNumber, dailyIndex } = LC, PASS = Sala.passaporte;
  const nome = PASS.nome, vale = i => Number.isInteger(i) && i >= 0 && i < N;
  /* A lista dos concelhos chega com o jogo (js/app.js); o menu passa sem ela. */
  let C = null, PROCURA = null;
  function prepara() {
    if (C) return; PASS.prepara(); C = PASS.LISTA;
    PROCURA = C.map((c, i) => { const p = c.nome.split(/[\s-]+/); return { i, k: p.map((_, j) => chave(p.slice(j).join(""))) }; });
  }
  const DIFFS = [{ id: "dia", label: "Concelho do dia" }, { id: "livre", label: "Jogo livre" }];

  /* ---------- Distância, direção e proximidade, de centro a centro ---------- */
  const rad = g => g * Math.PI / 180;
  function km(a, b) {
    const [p, q] = [rad(a.lat), rad(b.lat)], dl = rad(b.lon - a.lon), h = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin(dl / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }
  const RUMOS = [["norte", "⬆️"], ["nordeste", "↗️"], ["este", "➡️"], ["sudeste", "↘️"], ["sul", "⬇️"], ["sudoeste", "↙️"], ["oeste", "⬅️"], ["noroeste", "↖️"]];
  function rumo(a, b) {
    const [p, q] = [rad(a.lat), rad(b.lat)], dl = rad(b.lon - a.lon);
    return Math.round((Math.atan2(Math.sin(dl) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(dl)) * 180 / Math.PI + 360) % 360 / 45) % 8;
  }
  /* A proximidade cai depressa no início: dentro do continente, 50 km e 200 km têm de se distinguir bem. */
  function pista(t, alvo) {
    if (t === alvo) return { certo: true, km: 0, pct: 100 };
    const d = km(C[t], C[alvo]);
    return { km: Math.max(1, Math.round(d)), pct: Math.min(99, Math.round(100 * Math.exp(-d / 220))), r: rumo(C[t], C[alvo]), viz: C[t].viz.has(alvo) };
  }

  /* ---------- Procura por nome ---------- */
  const chave = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
  function procura(t) {
    if (!t) return [];
    const usados = new Set(G().t), l = [];
    for (const p of PROCURA) { const j = p.k.findIndex(k => k.startsWith(t)); if (j >= 0 && !usados.has(p.i)) l.push([p.k[0] === t ? -1 : j ? 1 : 0, p.i]); }
    return l.sort((a, b) => a[0] - b[0] || C[a[1]].nome.localeCompare(C[b[1]].nome, "pt")).map(x => x[1]);
  }

  /* ---------- Estado ---------- */
  let P = null, els = null, escrito = "", foco = 0, timers = [];
  const G = () => P.games[P.mode];
  const serve = g => g && vale(g.alvo) && Array.isArray(g.t) && g.t.length <= TRIES && g.t.every(vale);
  function novo(m) {
    if (m === "dia") { const d = daily.today(); return { mode: m, date: d, n: dayNumber(d), alvo: dailyIndex(d), t: [], done: false, won: false, time: 0 }; }
    /* No jogo livre saem primeiro os que faltam no Passaporte; nunca o de hoje, para não o estragar. */
    const hoje = dailyIndex(daily.today()), antes = P.games.livre ? P.games.livre.alvo : -1;
    const todos = Array.from({ length: N }, (_, i) => i).filter(i => i !== hoje && i !== antes), faltam = todos.filter(i => !PASS.tem(i)), l = faltam.length ? faltam : todos;
    return { mode: m, alvo: l[Math.random() * l.length | 0], t: [], done: false, won: false, time: 0 };
  }
  function load() {
    P = Object.assign({ mode: "dia", games: {} }, store.get("concelho", {}));
    if (!P.games || typeof P.games !== "object") P.games = {};
    const d = P.games.dia; if (!serve(d) || d.date !== daily.today()) P.games.dia = novo("dia");
    if (!serve(P.games.livre)) P.games.livre = novo("livre");
  }
  const garante = () => { if (!P || P.games.dia.date !== daily.today()) load(); };
  const save = () => { if (P) store.set("concelho", P); };
  const later = (f, ms) => timers.push(setTimeout(f, ms));

  /* ---------- Jogar ---------- */
  function tenta(i) {
    const g = G(); if (g.done || i == null || g.t.includes(i)) return;
    if (g.mode === "dia" && g.date !== daily.today()) { toast("Já é outro dia: há um concelho novo."); load(); escrito = ""; desenha(); return; }
    g.t.push(i); escrito = ""; foco = 0;
    const p = pista(i, g.alvo), won = !!p.certo;
    if (won || g.t.length >= TRIES) { g.done = true; g.won = won; }
    let carimbo = null; if (won) carimbo = PASS.carimba(g.alvo, g.mode === "dia", g.t.length);
    save(); desenha(true);
    if (!g.done) { sound.place(); vibrate(15); diz(nome(i) + ": " + (p.viz ? "faz fronteira, a " : "") + fmtNum(p.km) + " km para " + RUMOS[p.r][0] + "."); return; }
    if (won) { sound.carta(.8); vibrate([20, 60, 40]); }
    later(() => fim(g, carimbo), motion() ? won ? 1300 : 700 : 60);
  }
  function quadrados(g) { return g.t.map(i => { const v = pista(i, g.alvo).pct / 10; return [0, 1, 2, 3, 4].map(k => v >= 2 * k + 2 ? 2 : v >= 2 * k + 1 ? 1 : 0); }); }
  /* Partilha sem dizer qual era: a proximidade de cada tentativa e a direção. */
  function partilha(g) {
    const q = quadrados(g), r = (g.won ? g.t.length : "X") + "/" + TRIES, n = PASS.conta();
    const text = "Sala de Espera · " + (g.mode === "dia" ? "Concelho do dia nº " + g.n : "Concelhos · jogo livre") + " · " + r + "\n" +
      q.map((l, k) => { const p = pista(g.t[k], g.alvo); return l.map(v => ["⬜", "🟨", "🟦"][v]).join("") + " " + (p.certo ? "📍" : RUMOS[p.r][1]); }).join("\n") + "\nPassaporte: " + n + " de " + N + "\n" + Sala.SITE;
    return { title: g.mode === "dia" ? "Concelho do dia" : "Concelhos", sub: g.mode === "dia" ? "Nº " + g.n + " · " + daily.label(g.date) : "Jogo livre", lines: [g.won ? "Descoberto à " + g.t.length + ".ª tentativa" : "Não foi desta", "Passaporte: " + n + " de " + N], grid: q, text };
  }
  function fim(g, carimbo) {
    /* Quem sai antes de a janela abrir encontra-a quando voltar (mount). */
    if (!els || G() !== g || g.contado) return; g.contado = true; save();
    const pts = g.won ? POINTS[g.t.length - 1] : 0, dia = g.mode === "dia", c = C[g.alvo];
    finish({
      game: "concelho", diff: g.mode, diffLabel: dia ? "Concelho do dia" : "Jogo livre", title: (g.won ? "" : "Era ") + c.nome, score: pts, time: g.time, won: g.won, daily: dia ? g.date : null,
      extra: { tries: g.t.length }, online: dia ? { guesses: g.t.slice() } : null, share: partilha(g),
      breakdown: [["Onde fica", PASS.onde(c.d)], ["Tentativas", (g.won ? g.t.length : "X") + " de " + TRIES], ["Tempo", fmtTime(g.time)], ["Passaporte", carimbo && carimbo.novo ? "Carimbo novo · " + PASS.conta() + " de " + N : PASS.conta() + " de " + N]],
      newLabel: dia ? "Jogo livre" : "Outro concelho", onNew: () => { if (els) { P.games.livre = P.games.livre.done ? novo("livre") : P.games.livre; muda("livre"); } }
    });
    if (carimbo && carimbo.regiao) later(() => toast(PASS.titulo(c.d) + " completo no Passaporte.", 4000), 600);
  }
  function muda(m) { P.mode = m; escrito = ""; foco = 0; save(); desenha(); scrollTo(0, 0); }
  function outro() { const g = G(); if (!g.done && g.t.length) { Sala.stats.record("concelho", "livre", { won: false, time: g.time }); toast("Era " + nome(g.alvo) + "."); } P.games.livre = novo("livre"); muda("livre"); }

  /* ---------- Ecrã ----------
     O contorno é pintado num painel de azulejo de 15 por 10, com cercadura; ao acertar, leva ocre e um carimbo. */
  const W = 900, H = 600, B = 60;
  const CERCA = (() => { let s = ""; for (let x = 0; x < 15; x++) for (const y of [0, 9]) s += '<use href="#cc-az" x="' + x * B + '" y="' + y * B + '"/>'; for (let y = 1; y < 9; y++) for (const x of [0, 14]) s += '<use href="#cc-az" x="' + x * B + '" y="' + y * B + '"/>'; return s; })();
  const JUNTAS = (() => { let s = ""; for (let x = 0; x <= 15; x++) s += "M" + x * B + " 0V" + H; for (let y = 0; y <= 10; y++) s += "M0 " + y * B + "H" + W; return s; })();
  function painel(g, entra) {
    const c = C[g.alvo], k = Math.min(620 / c.w, 372 / c.h), w = c.w * k, h = c.h * k, x = (W - w) / 2, y = 78 + (372 - h) / 2;
    /* Régua: um número redondo de quilómetros que caiba bem. */
    const porKm = k * 1000 / c.km, r = [1, 2, 5, 10, 20, 50].filter(v => v * porKm <= 230).pop() || 1, rl = r * porKm;
    const placa = g.done ? '<g class="cc-placa"><text x="450" y="520" text-anchor="middle" font-size="' + Math.min(50, 1180 / c.nome.length) + '">' + esc(c.nome) + "</text></g>" : "";
    const carimbo = g.won ? '<g transform="translate(748 158) rotate(-14)"><g class="cc-carimbo' + (entra ? " bate" : "") + '"><circle r="76"/><circle r="66"/><path d="M-72-20H72M-72 22H72"/><text y="-32" font-size="17">PASSAPORTE</text><text y="12" font-size="29">' + (g.mode === "dia" ? daily.label(g.date).slice(0, 5) : g.t.length + "/" + TRIES) + '</text><text y="42" font-size="14">CARIMBADO</text></g></g>' : "";
    return '<svg class="cc-painel' + (g.done ? g.won ? " ganho" : " perdido" : "") + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + (g.done ? "Contorno do concelho: " + esc(c.nome) : "Contorno do concelho por descobrir") + '"><defs><g id="cc-az"><g transform="scale(.6667)">' + Sala.azulejoSVG(1) + '</g></g></defs>' +
      '<rect width="900" height="600" fill="#F7F9FC"/>' + CERCA + '<g transform="translate(' + x.toFixed(1) + " " + y.toFixed(1) + ") scale(" + k.toFixed(5) + ')"><path class="cc-agua" d="' + c.forma + '"/><path class="cc-forma" d="' + c.forma + '"/></g>' +
      '<path class="cc-junta" d="' + JUNTAS + '"/>' + (g.done ? "" : '<g class="cc-regua"><path d="M' + (450 - rl / 2) + " 498v14h" + rl.toFixed(1) + 'v-14"/><text x="450" y="494" text-anchor="middle" font-size="27">' + r + " km</text></g>") +
      '<g class="cc-norte" transform="translate(96 104)"><path d="M0-26L11 10 0 3-11 10z"/><text y="36" text-anchor="middle" font-size="24">N</text></g>' + placa + carimbo + "</svg>";
  }
  const SETA = r => '<svg viewBox="0 0 24 24" aria-hidden="true"><path transform="rotate(' + r * 45 + ' 12 12)" d="M12 3l7 9h-4.500v9h-5v-9H5z"/></svg>';
  function linhas(g, entra) {
    let h = "";
    for (let k = 0; k < TRIES; k++) {
      const i = g.t[k]; if (i == null) { h += '<li class="cc-vazia" aria-hidden="true"></li>'; continue; }
      const p = pista(i, g.alvo);
      h += '<li class="' + (p.certo ? "certo" : p.viz ? "viz" : "") + (entra && k === g.t.length - 1 ? " entra" : "") + '" style="--p:' + p.pct + '%"><b>' + esc(nome(i)) + "</b>" +
        (p.certo ? "<span>Certo</span>" : "<span>" + (p.viz ? "<i>Vizinho</i> " : "") + fmtNum(p.km) + ' km</span><span class="cc-seta" role="img" aria-label="para ' + RUMOS[p.r][0] + '">' + SETA(p.r) + "</span>") + "<em>" + p.pct + "<small> %</small></em></li>";
    }
    return h;
  }
  const q = id => document.getElementById(id);
  function diz(t) { const m = q("cc-msg"); if (m) m.textContent = t; }
  function desenha(entra) {
    if (!els) return;
    const g = G(), dia = g.mode === "dia";
    q("cc-quadro").innerHTML = painel(g, entra); q("cc-l").innerHTML = linhas(g, entra);
    q("cc-seg").querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", String(DIFFS[k].id === g.mode)));
    q("cc-escrever").hidden = g.done; q("cc-share").hidden = !g.done; q("cc-novo").hidden = dia && !g.done;
    q("cc-novo").lastChild.textContent = dia ? "Jogo livre" : g.done || !g.t.length ? "Outro concelho" : "Desistir";
    const c = C[g.alvo];
    q("cc-msg").classList.toggle("so-voz", !g.done);
    diz(!g.done ? "" : (g.won ? "Acertaste: " : "Era ") + c.nome + ", " + PASS.onde(c.d, true) + ".");
    q("cc-dica").textContent = dia ? "Concelho do dia nº " + g.n + (g.done ? " feito. O próximo chega à meia-noite; até lá, há o jogo livre." : ", igual para toda a gente. O norte está sempre para cima.") : "Jogo livre: saem primeiro os que faltam no teu Passaporte. Não conta para o desafio do dia.";
    conta(); escreve();
  }
  function conta() {
    const g = G(), s = (id, v) => { const n = q(id); if (n) n.textContent = v; };
    s("cc-tent", g.done ? (g.won ? g.t.length : "X") + "/" + TRIES : g.t.length + 1 + "/" + TRIES); s("cc-tempo", fmtTime(g.time)); s("cc-pass", PASS.conta() + "/" + N);
  }
  function escreve() {
    const campo = q("cc-campo"); if (!campo) return;
    const l = procura(escrito), v = l.slice(0, 8); foco = Math.min(foco, Math.max(0, v.length - 1));
    campo.innerHTML = escrito ? "<span>" + escrito.toUpperCase() + "</span>" : "<small>Escreve o nome do concelho</small>";
    const s = q("cc-sug"); s.innerHTML = "";
    v.forEach((i, k) => { const b = el("button", { type: "button", class: k === foco ? "foco" : "" }, esc(nome(i))); b.onclick = () => tenta(i); s.appendChild(b); if (k === foco && foco) s.scrollLeft = b.offsetLeft - s.offsetLeft - 40; });
    if (escrito && !l.length) s.innerHTML = "<p>Nenhum concelho começa assim.</p>"; else if (l.length > v.length) s.appendChild(el("p", {}, "e mais " + (l.length - v.length)));
    q("cc-kb").querySelector("[data-k=enter]").disabled = !l.length;
  }
  function letra(ch) { if (G().done || escrito.length >= 24) return; if (!procura(escrito + ch).length) { sound.error(); vibrate(20); const c = q("cc-campo"); if (motion()) { c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake"); } return; } escrito += ch; foco = 0; sound.tap(); escreve(); }
  function apaga() { if (!escrito) return; escrito = escrito.slice(0, -1); foco = 0; sound.tap(); escreve(); }
  const envia = () => tenta(procura(escrito)[foco]);

  function mount(c, o) {
    prepara();
    garante();
    P.mode = o && o.daily || !P.games.dia.done ? "dia" : "livre"; if (P.mode === "livre" && P.games.livre.done) P.games.livre = novo("livre");
    save(); els = c; escrito = ""; foco = 0;
    c.stats.innerHTML = ui.stat("Tentativa", "cc-tent", "hl") + ui.stat("Tempo", "cc-tempo") + ui.stat("Passaporte", "cc-pass");
    c.board.append(el("div", { id: "cc-quadro", class: "cc-quadro" }), el("ol", { id: "cc-l", class: "cc-l", "aria-label": "Tentativas" }), el("div", { id: "cc-msg", class: "msg cc-msg", role: "status" }));
    const seg = ui.seg(DIFFS, P.mode, m => { if (m === "livre" && P.games.livre.done) P.games.livre = novo("livre"); muda(m); }, "Modo"); seg.id = "cc-seg";
    const caixa = el("div", { id: "cc-escrever", class: "cc-escrever" }), kb = el("div", { id: "cc-kb", class: "w-kb", role: "group", "aria-label": "Teclado" });
    ["qwertyuiop", "asdfghjkl", "<zxcvbnm>"].forEach(r => {
      const d = el("div", { class: "w-kbrow" });
      for (const ch of r) {
        const e = ch === "<", a = ch === ">", k = el("button", { type: "button", class: "w-key" + (e || a ? " wide" : ""), "data-k": e ? "enter" : a ? "back" : ch, "aria-label": e ? "Tentar" : a ? "Apagar" : ch.toUpperCase() }, e ? "Tentar" : a ? '<svg viewBox="0 0 24 24"><path d="M9 6h11v12H9l-6-6z"/><path d="M12.500 9.500l5 5M17.500 9.500l-5 5"/></svg>' : ch.toUpperCase());
        if ("kwy".includes(ch)) k.disabled = true;
        k.onclick = () => { k.blur(); e ? envia() : a ? apaga() : letra(ch); }; d.appendChild(k);
      }
      kb.appendChild(d);
    });
    caixa.append(el("div", { id: "cc-campo", class: "cc-campo", "aria-live": "polite" }), el("div", { id: "cc-sug", class: "cc-sug", role: "group", "aria-label": "Concelhos que começam assim" }), kb);
    const ac = el("div", { class: "casino-actions" }), bt = (id, h, f) => { const b = el("button", { class: "btn", type: "button", id }, h); b.onclick = f; ac.appendChild(b); };
    bt("cc-share", ui.ICON.share + "Partilhar", () => { const g = G(), s = partilha(g); Sala.share({ title: s.title, sub: s.sub, big: (g.won ? g.t.length : "X") + "/" + TRIES, unit: "", lines: s.lines, grid: s.grid, text: s.text }); });
    bt("cc-novo", ui.ICON.plus + "<span></span>", () => { if (G().mode === "dia") { if (P.games.livre.done) P.games.livre = novo("livre"); muda("livre"); } else outro(); });
    bt("cc-ver", PASS.ICONE + "Passaporte", () => { sound.tap(); const g = G(); PASS.abrir(g.done && g.won ? g.alvo : null); });
    c.controls.append(caixa, seg, ac, el("p", { class: "hint", id: "cc-dica" }));
    desenha();
    const g = G(); if (g.done && !g.contado) later(() => fim(g, null), 100);
  }
  function unmount() { save(); timers.forEach(clearTimeout); timers = []; els = null; }
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || G().done) return;
    const n = Math.min(8, procura(escrito).length);
    if (e.key === "Enter") { if (e.target.closest && e.target.closest("button")) return; envia(); }
    else if (e.key === "Backspace") apaga();
    else if (n && (e.key === "ArrowDown" || e.key === "ArrowRight")) { foco = (foco + 1) % n; escreve(); }
    else if (n && (e.key === "ArrowUp" || e.key === "ArrowLeft")) { foco = (foco + n - 1) % n; escreve(); }
    else if (/^\p{L}$/u.test(e.key)) { const ch = chave(e.key); if (ch) letra(ch); } else return;
    e.preventDefault();
  }
  function tick() { const g = P && G(); if (g && !g.done) { g.time++; const n = q("cc-tempo"); if (n) n.textContent = fmtTime(g.time); } }

  function help() {
    return "<h4>Objetivo</h4><p>Descobrir um concelho de Portugal pelo contorno, em seis tentativas. São 308, com os Açores e a Madeira.</p>" +
      "<h4>Pistas</h4><ul><li>Cada tentativa diz a <b>distância</b> em linha reta até ao concelho certo, de centro a centro, e a seta diz para que lado fica.</li><li>A <b>percentagem</b> é a proximidade: 100 % é o próprio.</li><li><b>Vizinho</b> quer dizer que faz fronteira com o concelho certo.</li><li>A régua por baixo do contorno mostra o tamanho. O norte está sempre para cima.</li></ul>" +
      "<h4>Escrever</h4><p>Bastam as primeiras letras, de qualquer palavra do nome e sem acentos: \"feira\" encontra Santa Maria da Feira. Depois toca no nome. Há duas Lagoas e duas Calhetas, que trazem o distrito ou a ilha.</p>" +
      "<h4>Modos</h4><ul><li><b>Concelho do dia:</b> o mesmo para toda a gente, um por dia, no desafio do dia. Em 308 dias não se repete nenhum.</li><li><b>Jogo livre:</b> quantos quiseres. Saem primeiro os que te faltam.</li></ul>" +
      "<h4>Passaporte</h4><p>Cada concelho descoberto fica carimbado e pinta-se no mapa: a ocre os do dia, a azul os do jogo livre.</p>" +
      "<h4>Pontuação</h4><p>1000, 800, 600, 400, 250 ou 150 pontos, se acertares à 1.ª, 2.ª, 3.ª, 4.ª, 5.ª ou 6.ª tentativa.</p>" +
      "<h4>Créditos</h4><p>Contornos simplificados a partir da Carta Administrativa Oficial de Portugal (CAOP 2020), da Direção-Geral do Território, com licença <a href=\"https://creativecommons.org/licenses/by/4.0/deed.pt\" target=\"_blank\" rel=\"noopener\">CC BY 4.0</a>. Os ilhéus mais afastados não aparecem.</p>";
  }

  Sala.registerGame({
    id: "concelho", name: "Concelhos", ready: true, diffs: DIFFS, desc: "Descobrir o concelho pelo contorno, em seis tentativas.",
    lastDiff: () => P && P.mode || "dia",
    daily: true, dailyLost: "Falhou", dailyTitle: "Concelho do dia", dados: PASS.DADOS,
    dailyPlaying() { garante(); const d = P.games.dia; return !d.done && d.t.length > 0; },
    dailyText: r => ((r.extra || {}).tries | 0) + "/" + TRIES + " · " + fmtNum(r.score) + " pts",
    meta() {
      garante(); const out = [], g = P.games.livre, n = PASS.conta();
      if (!g.done && g.t.length) out.push({ text: "A meio", cls: "blue" });
      if (n) out.push({ text: n + " de " + N });
      return out;
    },
    help, mount, unmount, tick, onKey, save, esquece() { P = null; }
  });
  Sala.concelhos = { prepara, pista, procura: t => { garante(); return procura(chave(t)); } }; /* para os testes */
})();
