/* Sala de Espera — menu, navegação entre ecrãs, relógio comum e arranque. */
(function () {
  "use strict";
  const { $, el, esc, fmtNum, fmtTime, store, settings, ranking, modal, sound, motion, games, gameById, daily, ui } = Sala;

  /* ---------- Migração da versão anterior (ficheiro único) ---------- */
  if (!store.get("migrated", false)) {
    try {
      const old = JSON.parse(store.raw("minasBest") || "null");
      const BASE = { easy: 500, medium: 2000, hard: 5000 }, PAR = { easy: 60, medium: 240, hard: 600 };
      if (old) for (const d in old) {
        const t = Math.max(1, +old[d] || 0); if (!BASE[d] || !t) continue;
        const mult = t <= PAR[d] ? 1 + (PAR[d] - t) / PAR[d] : Math.max(0.25, PAR[d] / t);
        ranking.add("minas", d, { name: settings.name || "Eu", score: Math.round(BASE[d] * mult), time: t, extra: { migrado: true } });
      }
    } catch (e) {}
    store.set("migrated", true);
  }

  /* ---------- Desafio do dia (topo do menu) ---------- */
  const SHORT = { concelho: "🗺️", palavras: "🔤", sudoku: "🔢", minas: "💣", soli: "🃏" };
  function dailyState(g) {
    const r = g.dailyResult ? g.dailyResult() : daily.result(g.id);
    if (r) return { done: true, r, text: g.dailyText && r.won ? g.dailyText(r) : r.won ? fmtNum(r.score) + " pts" : (g.dailyLost || "Sem vitória") + (r.score ? " · " + fmtNum(r.score) : ""), cls: r.won ? "good" : "" };
    if (g.dailyPlaying && g.dailyPlaying()) return { done: false, text: "A meio", cls: "blue" };
    return { done: false, text: "Por jogar", cls: "yellow" };
  }
  /* A senha: antes de a tirar, só o convite; depois, o talão com os cinco jogos. "nova" = acabou de sair da máquina. */
  function drawDaily(nova) {
    const box = $("m-daily"); box.innerHTML = ""; box.className = "daily" + (nova ? " sai" : "");
    const list = daily.GAMES.map(gameById).filter(g => g && g.ready && g.daily);
    if (!list.length) { box.hidden = true; return; }
    box.hidden = false;
    const states = list.map(dailyState), done = states.filter(s => s.done).length;
    if (!nova && Sala.sala) Sala.sala.mostrar();
    if (Sala.sala && !Sala.sala.tirada() && !states.some(s => s.done || s.cls === "blue")) {
      box.classList.add("por-tirar");
      box.innerHTML = "<div><h2>Desafio do dia</h2><p>Cinco jogos, iguais para toda a gente. Cada um pinta uma parte do azulejo de hoje.</p></div>";
      const t = el("button", { class: "btn primary", type: "button" }, "Tirar senha");
      t.onclick = () => { t.disabled = true; Sala.sala.tirar(); };
      box.appendChild(t); return;
    }
    const head = el("div", { class: "daily-head" }, '<span class="dn" aria-label="Senha ' + Sala.sala.numero() + '">' + Sala.sala.numero() + '</span><div><h2>Desafio do dia</h2><p>' + esc(daily.long().replace(/^./, c => c.toUpperCase())) + ". " + (done === list.length ? "Feito. Volta amanhã." : "Igual para todos; só a primeira tentativa conta.") + "</p></div>");
    if (done) {
      const b = el("button", { class: "btn", type: "button", "aria-label": "Partilhar o desafio do dia" }, ui.ICON.share + "<span>Partilhar</span>");
      b.onclick = () => shareDay(list, states);
      head.appendChild(b);
    }
    const row = el("div", { class: "daily-games" });
    list.forEach((g, k) => {
      const s = states[k];
      const b = el("button", { class: "dg" + (s.done ? " done" : ""), type: "button", "aria-label": g.name + " do dia, " + s.text });
      b.innerHTML = '<span class="art">' + Sala.miniCartaz(g.id) + '</span><span class="dg-txt"><b>' + esc(g.name) + '</b><span class="chip ' + s.cls + '">' + esc(s.text) + "</span></span>";
      b.onclick = () => { sound.tap(); go(g.id + "/dia"); };
      row.appendChild(b);
    });
    box.append(head, row);
    if (nova) { const f = row.querySelector(".dg"); if (f) f.focus({ preventScroll: true }); }
  }
  Sala.redesenhaDesafio = drawDaily;
  Sala.noMenu = () => !active && !$("v-menu").hidden && !modal.isOpen;
  function shareDay(list, states) {
    const ds = daily.today();
    let total = 0;
    const lines = list.map((g, k) => {
      const s = states[k]; if (s.done) total += s.r.score || 0;
      return g.name + ": " + (s.done ? (g.dailyText ? g.dailyText(s.r) : s.r.won ? fmtNum(s.r.score) + " pts em " + fmtTime(s.r.time) : (g.dailyLost || "sem vitória") + (s.r.score ? " · " + fmtNum(s.r.score) + " pts" : "")) : "por jogar");
    });
    const text = "Sala de Espera · Desafio do dia " + daily.label(ds) + "\n" + list.map((g, k) => SHORT[g.id] + " " + lines[k]).join("\n") + "\nTotal: " + fmtNum(total) + " pts\n" + Sala.SITE;
    Sala.share({ title: "Desafio do dia", sub: daily.label(ds), big: fmtNum(total), unit: "pts", lines, text });
  }

  /* ---------- Menu ----------
     Um cartaz por jogo (js/cartazes.js), por esta ordem; um jogo sem lugar na lista vai para o fim,
     para nunca desaparecer. "Quanto tempo tens?" chega à frente os que cabem na espera e apaga os outros. */
  const ORDEM = ["divida", "bolide", "rali", "onda", "fuga", "sudoku", "concelho", "sueca", "bisca", "domino", "cobra", "palavras", "minas", "soli", "dobra", "nata", "blackjack", "roleta"];
  const TEMPOS = [1, 5, 15];
  let tempo = 0;
  const cabe = g => !tempo || !Sala.cartazes[g.id] || Sala.cartazes[g.id].tempo.includes(tempo);
  const lugar = g => { const k = ORDEM.indexOf(g.id); return k < 0 ? ORDEM.length : k; };
  /* Selo "Novo" até se abrir o jogo pela primeira vez. */
  const novo = g => !!(Sala.cartazes[g.id] || {}).novo && !store.get("vistos", {})[g.id];
  function duracao(g) {
    const t = (Sala.cartazes[g.id] || {}).tempo; if (!t) return "";
    return t.length > 1 ? t[0] + " a " + t[t.length - 1] + " min" : "Cerca de " + t[0] + " min";
  }
  function tile(g) {
    const c = Sala.cartazes[g.id], meta = g.meta ? g.meta() : [], nota = meta.find(m => !m.cls), chip = meta.find(m => m.cls), n = novo(g);
    const b = el("button", { class: "mn-tile", type: "button", "data-g": g.id, "aria-label": g.name + (n ? ", jogo novo" : "") + (meta.length ? ", " + meta.map(m => m.text).join(", ") : "") + ", " + duracao(g).toLowerCase() });
    b.innerHTML = '<span class="mn-cartaz">' + (c ? '<svg viewBox="0 0 300 400" aria-hidden="true" focusable="false">' + c.d() + "</svg>" : g.art) + (chip ? '<span class="mn-chip">' + esc(chip.text) + "</span>" : "") + (n ? '<span class="mn-novo">Novo</span>' : "") + "</span>" +
      '<span class="mn-nota">' + esc(nota ? nota.text : duracao(g)) + "</span>";
    b.onclick = () => { sound.loica(); abre(b.querySelector(".mn-cartaz"), g.id); };
    return b;
  }
  /* Do cartaz para o jogo: o cartaz cresce até ser o ecrã. Onde o browser não sabe fazer isto, muda logo. */
  function abre(cartaz, id) {
    if (!motion() || !document.startViewTransition) return go(id);
    const jogo = $("v-game"), nome = (e, n) => { e.style.viewTransitionName = n; };
    nome(cartaz, "jogo");
    const t = document.startViewTransition(() => new Promise(r => {
      addEventListener("hashchange", () => { if (!jogo.hidden) { nome(cartaz, ""); nome(jogo, "jogo"); } r(); }, { once: true }); setTimeout(r, 600); go(id);
    }));
    const fim = () => { nome(cartaz, ""); nome(jogo, ""); };
    t.ready.catch(() => {}); t.finished.then(fim, fim);
  }
  function drawMenu() {
    drawDaily(); if (Sala.trofeus) Sala.trofeus.menu(); if (Sala.amigos) { Sala.amigos.menu(); Sala.amigos.atualiza(); } if (Sala.epoca) { Sala.epoca.menu(); Sala.epoca.atualiza(); }
    const box = $("m-cards"); box.innerHTML = "";
    games.filter(g => g.ready).sort((a, b) => lugar(a) - lugar(b)).forEach(g => box.appendChild(tile(g)));
    arruma();
  }
  Sala.redesenhaMenu = drawMenu;
  /* Põe à frente os que cabem no tempo escolhido; cada cartaz desliza para o sítio novo. */
  function arruma() {
    const box = $("m-cards"), l = [...box.children], antes = new Map(l.map(b => [b, b.getBoundingClientRect()]));
    l.sort((a, b) => { const x = gameById(a.dataset.g), y = gameById(b.dataset.g); return cabe(y) - cabe(x) || lugar(x) - lugar(y); })
      .forEach(b => { b.classList.toggle("fora", !cabe(gameById(b.dataset.g))); box.appendChild(b); });
    if (!motion() || !box.animate) return;
    l.forEach(b => {
      const a = antes.get(b), d = b.getBoundingClientRect(), x = a.left - d.left, y = a.top - d.top;
      if (x || y) b.animate([{ transform: "translate(" + x + "px," + y + "px)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.3,1)" });
    });
  }
  (function escolheTempo() {
    const s = el("div", { class: "seg", id: "m-tempo", role: "group", "aria-labelledby": "m-tempo-h" });
    TEMPOS.forEach(n => {
      const b = el("button", { type: "button", "aria-pressed": "false" }, n + " min");
      b.onclick = () => { tempo = tempo === n ? 0 : n; sound.loica(); [...s.children].forEach((x, k) => x.setAttribute("aria-pressed", String(TEMPOS[k] === tempo))); arruma(); };
      s.appendChild(b);
    });
    $("m-tempo-h").after(s);
  })();

  /* ---------- Navegação (#/sudoku, #/minas) ---------- */
  let active = null, fromMenu = false, passOk = false, casinoOk = null;
  function go(id) { fromMenu = !!id && !active; location.hash = id ? "#/" + id : ""; }
  Sala.go = go;
  /* Jogos com listas ou mapas grandes ("dados"): chegam ao abrir. Quem sair a meio já não é levado para o jogo. */
  let volta = 0;
  let menuY = 0, saiuDe = ""; /* onde se ia no menu e em que jogo se entrou, para voltar ao mesmo sítio */
  function espera(p, board, g, abreJogo) {
    const eu = volta, m = el("p", { class: "msg", role: "status" }, "A abrir…"); board.appendChild(m);
    p.then(() => { if (eu !== volta) return; m.remove(); abreJogo(); }, () => {
      if (eu !== volta) return;
      m.textContent = navigator.onLine === false ? "Falta a internet para abrir este jogo pela primeira vez." : "Não foi possível abrir o jogo.";
      const b = el("button", { class: "btn primary", type: "button" }, "Tentar outra vez"); b.onclick = route; m.after(b);
    });
  }
  function route() {
    volta++;
    /* Endereço antigo: "Mudámo-nos" em vez da app (js/mudanca.js). */
    if (Sala.moving && Sala.moving.active()) { Sala.moving.show(); return; }
    /* O jogo que se chamava 2048 passou a chamar-se Dobra: os links antigos continuam a funcionar. */
    if (/^#\/g2048(\/|$)/.test(location.hash)) { history.replaceState(null, "", "#/dobra"); }
    /* Progresso trazido de outro endereço ou aparelho: #/importar/<código> (o # nunca vai ao servidor). */
    const imp = location.hash.match(/^#\/importar\/(.+)$/);
    if (imp && Sala.backup) {
      history.replaceState(null, "", location.pathname + location.search);
      let cod = imp[1]; try { cod = decodeURIComponent(cod); } catch (e) {} /* link cortado: a janela diz que o código não serve */
      Sala.backup.showImport(cod, "Trouxeste o progresso do endereço antigo da Sala de Espera. Confirma e importa.");
      $("v-game").hidden = true; $("v-menu").hidden = false; drawMenu(); return;
    }
    /* Duelo: #/d/<código curto> (Fase 6.1) ou #/duelo/<jogo>/<código> (links da Fase 6) */
    const isDuel = /^#\/(?:d|duelo)\//.test(location.hash);
    let duelData = null;
    if (modal.isOpen) modal.close(true);
    if (isDuel) {
      const toMenu = () => { history.replaceState(null, "", location.pathname + location.search); fromMenu = false; };
      const r = Sala.duelCode.decode(location.hash), hash = location.hash;
      if (r.err) {
        toMenu();
        modal.open({ title: "Duelo inválido", body: "<p>" + esc(r.err) + "</p>", actions: [{ label: "Fechar", primary: true }] });
      } else if (!passOk && Sala.needPass()) {
        /* Aberto no browser e não na app: primeiro a página de passagem. */
        toMenu();
        Sala.duelPass(r.D, () => { passOk = true; fromMenu = true; location.hash = hash; });
      } else {
        duelData = Sala.startDuel(r.D);
        /* Sem jogo para começar (duelo já jogado ou o próprio desafio): fica o menu por baixo da janela. */
        if (!duelData) toMenu();
      }
      passOk = false;
    }
    /* Amigos (js/amigos.js): #/amigos abre a janela, #/amigos/<número> joga um duelo da lista, #/amigo/<código> é um convite. */
    const am = /^#\/amigos?(?:\/(.+))?$/.exec(location.hash);
    if (am && Sala.amigos) {
      const conv = /^#\/amigo\//.test(location.hash);
      if (!conv && am[1]) duelData = Sala.amigos.abrir(+am[1]);
      if (!duelData) { history.replaceState(null, "", location.pathname + location.search); fromMenu = false; if (conv) setTimeout(() => Sala.amigos.convite(am[1]), 0); else if (!am[1]) setTimeout(Sala.amigos.mostrar, 0); }
    }
    /* Convite para uma mesa de cartas (js/mesas.js): #/mesa/<código>. Sentado, a mesa abre em #/sueca/m<número>. */
    const me = /^#\/mesa\/(.+)$/.exec(location.hash);
    if (me) { history.replaceState(null, "", location.pathname + location.search); fromMenu = false; setTimeout(() => Sala.mesas.convite(me[1]), 0); }
    /* Convite para uma corrida do Bólide (js/bolide/convite.js): #/corrida/<código>. Quem aceita vai para #/bolide/sala. */
    const co = /^#\/corrida\/(.+)$/.exec(location.hash);
    if (co) { history.replaceState(null, "", location.pathname + location.search); fromMenu = false; setTimeout(() => Sala.corridas.convite(co[1]), 0); }
    const mm = duelData ? [null, duelData.g] : location.hash.match(/^#\/(\w+)(?:\/(\w+))?/) || [];
    const id = mm[1], g = id && gameById(id);
    const mesa = /^m(\d+)$/.exec(mm[2] || ""), sala = mm[2] === "sala";
    const isDaily = mm[2] === "dia" && g && g.daily;
    if (active) { active.unmount(); active = null; } Sala.fantasma.poe(null);
    const body = { stats: $("g-stats"), board: $("g-board"), controls: $("g-controls") };
    Object.values(body).forEach(n => n.innerHTML = "");
    /* Casino (Fase 8.2): o aviso aparece a cada entrada; o menu fica por baixo até se carregar em Entrar. */
    if (g && g.ready && g.rankAs === "casino" && Sala.casino && Sala.casino.warn && casinoOk !== g.id) {
      $("v-game").hidden = true; $("v-menu").hidden = false; document.title = "Sala de Espera";
      drawMenu();
      Sala.casino.warn(() => { casinoOk = g.id; route(); }, () => { if (fromMenu) { fromMenu = false; history.back(); } else go(""); });
      return;
    }
    if (!g || g.rankAs !== "casino") casinoOk = null;
    if (g && g.ready) {
      if (!$("v-menu").hidden) menuY = scrollY; saiuDe = g.id; if (isDaily) menuY = 0; /* do desafio do dia volta-se à sala, onde o azulejo assenta */
      $("v-menu").hidden = true; $("v-game").hidden = false; if (Sala.sala) Sala.sala.esconder();
      const t = duelData ? "Duelo · " + g.name : isDaily ? (g.dailyTitle || g.name + " do dia") : g.name;
      $("g-title").textContent = t; document.title = t + " · Sala de Espera";
      $("g-rank").hidden = !!g.noRank; /* jogos sem ranking (Pastel de Nata) */
      $("v-game").dataset.g = g.id; /* cada jogo tem o seu material (css) */
      if (novo(g)) store.set("vistos", Object.assign(store.get("vistos", {}), { [g.id]: 1 }));
      if (duelData) Sala.duel.meio.troca(g.id, duelData.bid);
      const abreJogo = () => {
        active = g; Sala.fantasma.poe(duelData); g.mount(body, { daily: !!isDaily, duel: duelData, mesa: mesa ? +mesa[1] : 0, sala }); Sala.fantasma.tick(g);
        if (!store.get("seenHelp:" + g.id, false) && !mesa && !sala) { store.set("seenHelp:" + g.id, true); setTimeout(() => Sala.showIntro(g.id), 250); }
      };
      const falta = g.dados && Sala.traz(g.dados); if (falta) espera(falta, body.board, g, abreJogo); else abreJogo();
    } else {
      $("v-game").hidden = true; $("v-menu").hidden = false; document.title = "Sala de Espera";
      drawMenu(); if (Sala.progresso) Sala.progresso.agenda(900); /* o que se acabou de fazer vai para a conta */
      const t = saiuDe && document.querySelector('.mn-tile[data-g="' + saiuDe + '"]'); saiuDe = "";
      if (t) { if (menuY) t.focus({ preventScroll: true }); scrollTo(0, menuY); return; }
    }
    scrollTo(0, 0); if (g && !modal.isOpen) $("g-title").focus({ preventScroll: true });
  }
  addEventListener("hashchange", route);

  /* Voltar: se viemos do menu, recua no histórico (o botão de recuar do Android fica coerente). */
  $("g-back").onclick = () => { sound.tap(); if (fromMenu) { fromMenu = false; history.back(); } else go(""); };
  $("g-help").onclick = () => active && Sala.showHelp(active.id);
  $("g-rank").onclick = () => active && (/^#\/amigos\//.test(location.hash) ? Sala.amigos.mostrar() : /^#\/(?:d|duelo)\//.test(location.hash) ? Sala.showRanking(active.id, null, null, "rivals") : Sala.showRanking(active.id, /\/dia$/.test(location.hash) ? "dia" : active.lastDiff && active.lastDiff()));
  $("m-rank").onclick = () => Sala.showRanking();
  $("m-duel-in").onclick = () => { sound.tap(); Sala.duelInbox(h => { fromMenu = true; passOk = true; location.hash = h; }); };
  $("m-amigos").onclick = () => { sound.tap(); Sala.amigos.mostrar(); };
  $("m-settings").onclick = () => Sala.showSettings();

  /* ---------- Teclado: vai para o jogo ativo ---------- */
  document.addEventListener("keydown", e => {
    if (modal.isOpen || !active || !active.onKey) return;
    if (e.target.closest && e.target.closest("input,textarea,select")) return;
    if (e.key === "Escape") { go(""); return; }
    active.onKey(e);
  });

  /* ---------- Relógio comum: só conta com o jogo à vista e sem janelas abertas ---------- */
  setInterval(() => { if (active && active.tick && !document.hidden && !modal.isOpen) { active.tick(); Sala.fantasma.tick(active); } }, 1000);
  /* Ao sair da app (trocar de separador, bloquear o telemóvel), guarda logo o jogo. */
  document.addEventListener("visibilitychange", () => { if (document.hidden && active && active.save) active.save(); });
  addEventListener("pagehide", () => { if (active && active.save) active.save(); });

  /* Contagem de visitas (Fase 7): no máximo um pedido por dia e por aparelho, ao próprio site, sem cookies
     nem identificadores. Só diz há quantos dias este aparelho abriu a app pela primeira vez (em escalões)
     e se entrou por um link de duelo. Só no endereço novo. */
  (function contarVisita() {
    if (location.hostname !== "saladeespera.pages.dev" || !window.fetch) return;
    const p = n => String(n).padStart(2, "0"), d = new Date(), hoje = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
    const v = store.get("visita", {}); if (v.last === hoje) return;
    const first = v.first || hoje, dias = Math.round((new Date(hoje) - new Date(first)) / 864e5);
    const r = !v.first ? "novo" : dias < 7 ? "1-6" : dias < 30 ? "7-29" : "30+";
    const o = /^#\/(?:d|duelo)\//.test(location.hash) ? "duelo" : "direto";
    fetch("/api/visita", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ r, o }), keepalive: true, credentials: "omit" })
      .then(res => { if (res.ok) store.set("visita", { first, last: hoje }); }).catch(() => {});
  })();

  route();
  if (Sala.backup) Sala.backup.afterLoad();

  /* ---------- Atualizações ----------
     O service worker novo instala-se sozinho; quando assume o controlo, aparece uma barra
     para recarregar (nunca recarrega a meio de um jogo sem o jogador pedir). */
  const SW = "serviceWorker" in navigator && location.protocol.startsWith("http");
  let reg = null, bar = null;
  function showUpdateBar() {
    if (bar) return;
    bar = el("div", { class: "update-bar", role: "status" }, "<span>Há uma versão nova da Sala de Espera.</span>");
    const b = el("button", { class: "btn primary", type: "button" }, "Atualizar");
    b.onclick = () => { if (active && active.save) active.save(); location.reload(); };
    const x = el("button", { class: "icon-btn", type: "button", "aria-label": "Depois" }, '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>');
    x.onclick = () => { bar.remove(); bar = null; };
    bar.append(b, x); document.body.appendChild(bar);
  }
  /* Versão em uso, perguntada ao service worker que controla a página. */
  function version() {
    return new Promise(res => {
      const c = SW && navigator.serviceWorker.controller; if (!c) return res(null);
      const ch = new MessageChannel(); const t = setTimeout(() => res(null), 1500);
      ch.port1.onmessage = e => { clearTimeout(t); res(e.data); };
      c.postMessage("version", [ch.port2]);
    });
  }
  /* Procura uma versão nova. Devolve "new" (a instalar ou pronta), "latest", "offline" ou "unsupported". */
  async function check() {
    if (!SW || !reg) return "unsupported";
    if (!navigator.onLine) return "offline";
    try { await reg.update(); } catch (e) { return "offline"; }
    const w = reg.installing || reg.waiting;
    if (!w) return bar ? "new" : "latest";
    await new Promise(res => { if (w.state === "activated") return res(); w.addEventListener("statechange", () => { if (w.state === "activated" || w.state === "redundant") res(); }); setTimeout(res, 15000); });
    return "new";
  }
  Sala.updates = { check, version, supported: SW };
  if (SW) {
    let had = !!navigator.serviceWorker.controller; /* na primeira instalação não há nada a atualizar */
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) showUpdateBar(); had = true; });
    /* Na primeira visita, a cópia para usar sem rede espera que a sala apareça: são muitos ficheiros a disputar a mesma ligação. */
    addEventListener("load", () => setTimeout(() => navigator.serviceWorker.register("sw.js").then(r => { reg = r; }).catch(() => {}), had ? 0 : 3000));
    /* Sempre que se volta à app espreita se há versão nova (no máximo uma vez por minuto):
       no iPhone, a app instalada costuma voltar do fundo sem recarregar, e sem isto nunca via as novidades. */
    let lastCheck = Date.now();
    const peek = () => { if (reg && Date.now() - lastCheck > 60 * 1000) { lastCheck = Date.now(); reg.update().catch(() => {}); } };
    document.addEventListener("visibilitychange", () => { if (!document.hidden) peek(); });
    addEventListener("pageshow", peek); addEventListener("focus", peek);
    setInterval(() => { if (reg && !document.hidden) { lastCheck = Date.now(); reg.update().catch(() => {}); } }, 60 * 60 * 1000);
  }
})();
