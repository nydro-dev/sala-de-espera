/* Fuga do hospital — o jogo: escolha da fuga, comandos, relógio, avisos, pausa e resultado.
   As regras estão em js/logic/fuga.js (andam sempre a 60 passos por segundo, seja qual for o ecrã) e o desenho em cena.js. */
import "../logic/fuga.js";
import "../data/fuga-niveis.js";
import "../logic/fuga-dia.js";
import "../data/fuga-dias.js";
import { cena } from "./cena.js";
import { som } from "./som.js";

const F = SalaLogica.fuga, FD = SalaLogica.fugaDia, { DT, NIVEIS, LIMIAR } = F, { el, esc, modal, motion, vibrate, sound, fx, share, SITE } = Sala, lim = (v, a, b) => v < a ? a : v > b ? b : v;
const ANEL = 44, FUNDO = 70; /* do polegar: até ao anel anda-se devagar, daí para fora corre-se */
const ICO = {
  pausa: '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>', estrela: '<svg viewBox="0 0 24 24"><path d="M12 2.800l2.800 5.900 6.400.8-4.700 4.500 1.200 6.400L12 17.300l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.8z"/></svg>',
  fechado: '<svg viewBox="0 0 24 24"><rect x="5.500" y="11" width="13" height="9" rx="2"/><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3"/></svg>', pastel: '<svg viewBox="0 0 24 24"><path d="M3.500 9.500h17l-3 9h-11z"/><ellipse cx="12" cy="9.500" rx="8.500" ry="3.600"/></svg>', cartao: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12.500" rx="2"/><path d="M3 10h18"/></svg>'
};
const APANHADO = {
  enfermagem: ["«Então? A sua senha ainda não saiu. Venha daí, que lhe arranjo um chá.»", "«Por aqui é só para o pessoal. Faça favor, venha comigo.»", "«Já de saída? Ainda nem provou as nossas bolachas.»"],
  seguranca: ["«Boa noite. A esta hora, por aí, não se passa.»", "«Eu também queria ir para casa. Faça-me companhia até à sala.»", "«Bonitos ténis. Fazem é barulho.»"],
  medico: ["«Isso são maneiras de fazer exercício? Venha cá, com calma.»", "«Receito-lhe meia hora de cadeira.»"]
};

export function abre(sitio, G) {
  const { tempo } = G, OL = Sala.online, M = G.guardado(); NIVEIS.forEach((n, i) => { const q = M.n[n.id]; if (q && q.e[0]) M.aberto = Math.max(M.aberto, Math.min(NIVEIS.length, i + 2)); }); /* quem já tinha feito a última fuga de antes tem a seguinte aberta */ const raiz = document.documentElement, RATO = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const R = el("div", { class: "fu" }, `
    <canvas class="fu-tela" role="img" aria-label="O hospital, visto de cima"></canvas><div class="fu-aperto" aria-hidden="true"></div>
    <div class="fu-toque" aria-hidden="true"><div class="fu-anel"><i></i></div></div><div class="fu-sinais" aria-hidden="true"></div>
    <div class="fu-hud"><div class="fu-topo"><b></b><span><time>0:00,0</time><i class="p">${ICO.pastel}</i><i class="k">${ICO.cartao}</i></span></div><p class="fu-cam"></p><p class="fu-dica"></p></div>
    <button class="icon-btn fu-pausa" type="button" aria-label="Pausa">${ICO.pausa}</button><button class="btn primary fu-acao" type="button" hidden></button>
    <section class="fu-painel" aria-label="Fuga do hospital"><div class="fu-cabeca"><small></small><h3></h3><p></p></div><div class="fu-estrelas"></div><div class="fu-quadro"></div><div class="fu-porta"></div><div class="fu-niveis" role="group" aria-label="Escolher a fuga"></div><div class="fu-botoes"></div></section>
    <p class="sr" role="status"></p>`), q = s => R.querySelector(s), D = { tela: q(".fu-tela"), aperto: q(".fu-aperto"), toque: q(".fu-toque"), anel: q(".fu-anel"), sinais: q(".fu-sinais"), nome: q(".fu-topo b"), tempo: q("time"), p: q(".fu-topo .p"), k: q(".fu-topo .k"), cam: q(".fu-cam"), dica: q(".fu-dica"), pausa: q(".fu-pausa"), acao: q(".fu-acao"), painel: q(".fu-painel"), sobre: q(".fu-cabeca small"), tit: q(".fu-cabeca h3"), txt: q(".fu-cabeca p"), est: q(".fu-estrelas"), quadro: q(".fu-quadro"), porta: q(".fu-porta"), niveis: q(".fu-niveis"), botoes: q(".fu-botoes"), fala: q(".sr") };
  sitio.appendChild(R); let C; try { C = cena(D.tela); } catch (e) { R.remove(); throw e; } raiz.classList.add("fu-cheio");
  const poe = (n, v) => { if (n._t !== v) { n._t = v; n.textContent = v; } }, diz = t => { D.fala.textContent = t; };
  let modo = "", nivel = Math.min(M.ult, M.aberto - 1), S = null, raf = 0, ult = 0, sobra = 0, lento = 0, fim = 0, falhas = {}, sm = null, T = 0, luzAtiva = null, tDica = 0, festa = false, semMenu = 0, dia = null /* a Fuga do dia, quando é essa que se joga */, comandos = [], quadroOl = 0;
  const guarda = () => { M.ult = nivel; G.guarda(M); }, N = () => dia || NIVEIS[nivel], feito = i => M.n[NIVEIS[i].id];

  /* ---------- Modos: menu, corre, pausa, cai (acabou, a ver-se o fim), resultado ---------- */
  function poeModo(m) { semMenu = 0; modo = m; R.dataset.modo = m; const c = m === "corre" || m === "cai"; raiz.classList.toggle("fu-corre", c); acorda(c); if (!c) { solta(); D.acao.hidden = true; D.sinais.textContent = ""; sinais.clear(); D.aperto.style.opacity = 0; } }
  async function acorda(on) { try { if (on && !luzAtiva && navigator.wakeLock) { luzAtiva = await navigator.wakeLock.request("screen"); if (modo !== "corre" && modo !== "cai") acorda(false); } else if (!on && luzAtiva) { const l = luzAtiva; luzAtiva = null; await l.release(); } } catch (e) { luzAtiva = null; } }
  function carrega(i) { nivel = i; comandos = []; S = F.nova(N()); C.poe(S); sobra = lento = fim = 0; festa = false; }
  const botao = (texto, f, prim) => { const b = el("button", { class: "btn" + (prim ? " primary" : ""), type: "button" }, esc(texto)); b.onclick = () => { sound.tap(); f(); }; return b; };
  function painel(sobre, tit, txt, bs, est) {
    poe(D.sobre, sobre); poe(D.tit, tit); poe(D.txt, txt); D.est.innerHTML = est || ""; D.porta.textContent = D.quadro.textContent = ""; D.niveis.textContent = ""; D.botoes.textContent = ""; D.botoes.append(...bs.filter(Boolean)); D.painel.scrollTop = 0; const p = D.botoes.querySelector(".primary"); if (p && RATO) p.focus({ preventScroll: true });
  }
  /* ---------- A Fuga do dia ---------- */
  const hoje = () => Sala.daily.today(), melhorDoDia = () => dia && M.dia && M.dia.d === dia.dia ? M.dia : null;
  const seguidos = () => { const [a, m, d] = hoje().split("-").map(Number), o = new Date(a, m - 1, d - 1), p = v => String(v).padStart(2, "0"); return M.serie.ult === hoje() || M.serie.ult === o.getFullYear() + "-" + p(o.getMonth() + 1) + "-" + p(o.getDate()) ? M.serie.n : 0; };
  function escolheDia() { if (!dia || dia.dia !== hoje()) dia = FD.doDia(hoje()); carrega(nivel); }
  const estrelinhas = e => '<span class="fu-pts" aria-label="' + e.reduce((a, b) => a + b, 0) + ' de 3 estrelas">' + e.map(x => '<i class="' + (x ? "on" : "") + '"></i>').join("") + "</span>";
  /* Quem já fugiu hoje: os amigos e o próprio. Sem conta, um convite para a criar. */
  async function amigosHoje() {
    const eu = ++quadroOl, ds = dia.dia, cx = el("div", { class: "fu-amigos" }), diz = (t, b, f) => { cx.innerHTML = "<p>" + t + "</p>"; if (b) { const x = el("button", { class: "fu-liga", type: "button" }, b); x.onclick = () => { sound.tap(); f(); }; cx.appendChild(x); } }; D.quadro.appendChild(cx); if (!OL || !OL.ATIVO) return cx.remove();
    if (!OL.ligado()) return diz("Queres saber em quanto tempo fogem os teus amigos?", OL.conta() ? "Entrar na conta" : "Criar conta", OL.conta() ? OL.showLogin : OL.showJoin);
    diz("A ver quem já fugiu hoje…"); const r = await OL.api("GET", "ranking?jogo=" + G.ID + "&modo=dia&amigos=1&dia=" + ds, null, OL.sessao()); if (eu !== quadroOl || !cx.isConnected) return;
    const todos = () => { const b = el("div"); modal.open({ title: "Fuga do dia", body: b, actions: [{ label: "Fechar", primary: true }] }); OL.drawRanking(b, Sala.gameById(G.ID), "dia"); }; if (!r.ok) return diz(r.status ? "O ranking não respondeu. Tenta daqui a pouco." : "Sem rede: a comparação com os amigos fica para depois."); const l = r.data.lista; if (!l.length) return diz("Entre os teus amigos, ainda ninguém fugiu hoje.", "Ver toda a gente", todos);
    const eles = l.slice(0, 5); if (r.data.eu && r.data.eu.pos > 5) { const q = l.find(x => x.eu); eles.splice(4, 1, q || { ...r.data.eu, eu: true }); }
    cx.innerHTML = "<ol>" + eles.map(x => { const t = G.LOTE - x.pontos, f = lim(Math.round((t - x.tempo * 1000) / FD.POR_ESTRELA), 0, 2); return "<li" + (x.eu ? ' class="eu"' : "") + "><b>" + x.pos + ".º</b><span>" + esc(x.eu ? "Tu" : x.alcunha) + "</span><em>" + "★".repeat(3 - f) + "</em><time>" + tempo(t) + "</time></li>"; }).join("") + "</ol>";
    if (l.length === 1 && l[0].eu && Sala.amigos) { const p = el("p", {}, "Só cá estás tu. Desafia alguém:"); cx.append(p); } const b = el("button", { class: "fu-liga", type: "button" }, "Ver toda a gente"); b.onclick = () => { sound.tap(); todos(); }; cx.appendChild(b);
  }
  function acabaDia() {
    const p = FD.pontos(S), a = melhorDoDia(), rec = !a || p.total < a.total, falta = 3 - p.e[0] - p.e[1] - p.e[2]; let vai = null;
    if (rec) { M.dia = { d: dia.dia, ms: p.ms, total: p.total, e: p.e }; if (M.serie.ult !== dia.dia) M.serie = { n: seguidos() + 1, ult: dia.dia }; guarda(); if (OL && comandos.length <= FD.MAX) { OL.submit({ game: G.ID, daily: dia.dia, time: p.ms / 1000, so: true, online: { ms: p.total, log: comandos.join("") } }); vai = OL.enviado(); } } /* o servidor repete a fuga com os mesmos comandos */
    Sala.stats.record(G.ID, "fugas", { time: Math.round(S.t), score: p.e[0] + p.e[1] + p.e[2] }); poeModo("resultado"); const n = seguidos();
    painel("Fuga do dia" + (a && rec ? " · melhoraste" : n > 1 ? " · " + n + " dias seguidos" : ""), tempo(p.total), (falta ? "Fugiste em " + tempo(p.ms) + ", mais " + falta * 15 + " s pelo que ficou por fazer. " : p.total <= dia.casa ? "Mais depressa do que a casa (" + tempo(dia.casa) + "). " : "Perfeito. O tempo da casa é " + tempo(dia.casa) + ". ") + (rec ? comandos.length > FD.MAX ? "Online só contam fugas até três minutos." : "" : "O teu melhor de hoje: " + tempo(a.total) + "."),
      [botao("Outra vez", parte, true), botao("Partilhar", () => partilhaDia(rec ? p : a)), botao("Outra fuga", menu)], "<ul>" + ["Saíste", "Levaste o pastel", "Ninguém deu por ti"].map((t, i) => '<li class="' + (p.e[i] ? "on" : "") + '" style="--i:' + i + '">' + ICO.estrela + "<span>" + t + (p.e[i] ? "" : " <small>+15 s</small>") + "</span></li>").join("") + "</ul>");
    diz("Fugiste em " + tempo(p.total) + ", com " + (3 - falta) + " de 3 estrelas."); if (!falta) fx.confetti(); Promise.resolve(vai).then(() => { if (modo === "resultado" && dia) amigosHoje(); });
  }
  function partilhaDia(q) { const n = q.e[0] + q.e[1] + q.e[2], l = "★".repeat(n) + "☆".repeat(3 - n), d = Sala.daily.label(dia.dia); share({ title: "Fuga do dia", sub: d, big: tempo(q.total), unit: "min", lines: [dia.nome, l], text: "Fuga do dia, " + d + "\n" + l + " " + tempo(q.total) + (q.total <= dia.casa ? " (bati a casa!)" : "") + "\nE tu, em quanto tempo sais daqui?\n" + SITE + "#/fuga/dia" }); }

  function menuDia() {
    escolheDia(); poeModo("menu"); const r = melhorDoDia(), n = seguidos(), d = Sala.daily.long(dia.dia); painel("Fuga do dia · " + d, dia.nome, (r ? "O teu melhor: " + tempo(r.total) + ". " : "") + "Tempo da casa: " + tempo(dia.casa) + "." + (n > 1 ? " Já vais em " + n + " dias seguidos." : r ? "" : " É a mesma para toda a gente."), [botao(r ? "Fugir outra vez" : "Fugir", parte, true), r && botao("Partilhar", () => partilhaDia(r)), botao("As dezoito fugas", () => { dia = null; carrega(nivel); menu(); })]);
    amigosHoje(); diz("Fuga do dia. " + dia.nome);
  }
  function menu() {
    quadroOl++; if (dia) return menuDia(); poeModo("menu"); const r = feito(nivel); painel("Fuga " + (nivel + 1) + " de " + NIVEIS.length, N().nome, r && r.ms ? "O teu melhor tempo: " + tempo(r.ms) : N().foge ? "Aqui não há segredos: é correr." : nivel >= 12 ? "Segunda noite. Voltaste por causa das chaves." : "Já passa da meia-noite. Sai de fininho.", [botao("Fugir", parte, true)]);
    const h = M.dia && M.dia.d === hoje() ? M.dia : null, bd = el("button", { type: "button", class: "fu-dodia" }, "<span><b>Fuga do dia</b><small>" + (h ? "Hoje: " + tempo(h.total) : "Igual para toda a gente") + "</small></span>" + (h ? estrelinhas(h.e) : "<em>Nova</em>")); bd.onclick = () => { sound.loica(); dia = FD.doDia(hoje()); menu(); }; D.porta.appendChild(bd);
    NIVEIS.forEach((n, i) => { const f = feito(i), ab = i < M.aberto, b = el("button", { type: "button", class: i === nivel ? "on" : "", "aria-pressed": String(i === nivel), "aria-label": "Fuga " + (i + 1) + ", " + n.nome + (ab ? f ? ", " + (f.e[0] + f.e[1] + f.e[2]) + " de 3 estrelas" : ", por fazer" : ", fechada") }, ab ? "<b>" + (i + 1) + "</b><span>" + [0, 1, 2].map(k => '<i class="' + (f && f.e[k] ? "on" : "") + '"></i>').join("") + "</span>" : ICO.fechado); b.disabled = !ab; b.onclick = () => { if (i === nivel) return parte(); sound.loica(); carrega(i); guarda(); menu(); const a = D.niveis.children[i]; if (a) a.focus({ preventScroll: true }); }; D.niveis.appendChild(b); });
  }
  function parte() {
    const a = Sala.audio && Sala.audio(); if (a && !sm) try { sm = som(a); } catch (e) { sm = null; }
    carrega(nivel); guarda(); ronco = 0; C.salta(); poe(D.nome, dia ? "Fuga do dia" : (nivel + 1) + ". " + N().nome); D.p.classList.remove("on"); D.k.classList.remove("on"); D.k.hidden = !S.M.cartao; if (document.activeElement && R.contains(document.activeElement)) document.activeElement.blur();
    const d = RATO && N().tecla || N().dica; tDica = (falhas[dia ? "dia" : nivel] || 0) < 3 ? 6.5 : 0; poe(D.dica, tDica ? d : ""); diz(N().nome + ". " + d); poeModo("corre"); ult = 0;
  }
  function pausa() { if (modo !== "corre") return; poeModo("pausa"); painel("Em pausa", N().nome, N().dica, [botao("Continuar", continua, true), botao("Recomeçar", parte), botao("Outra fuga", menu), botao(M.musica ? "Música: ligada" : "Música: desligada", () => { M.musica = !M.musica; guarda(); poeModo("corre"); pausa(); })]); }
  function continua() { if (modo === "pausa") { if (Sala.audio) Sala.audio(); poeModo("corre"); ult = 0; } }
  function acaba() {
    if (dia && S.fim === "fugiu") return acabaDia(); const chave = dia ? "dia" : nivel;
    if (S.fim === "apanhado") {
      falhas[chave] = (falhas[chave] || 0) + 1; const l = APANHADO[S.por.tipo] || APANHADO.enfermagem, passa = !dia && falhas[nivel] >= 4 && nivel + 1 < NIVEIS.length && nivel + 1 >= M.aberto; poeModo("resultado");
      painel(N().nome, "De volta à sala", l[falhas[chave] % l.length], [botao("Outra vez", parte, true), passa && botao("Passar à frente", () => { M.aberto = nivel + 2; nivel++; guarda(); carrega(nivel); menu(); }), botao("Outra fuga", menu)]); diz("Apanharam-te. " + D.txt.textContent); return;
    }
    const e = F.estrelas(S).map(Number), ms = Math.round(S.t * 1000), a = M.n[N().id] || { ms: 0, e: [0, 0, 0] }, rec = a.ms && ms < a.ms, ultima = nivel + 1 === NIVEIS.length; M.n[N().id] = { ms: a.ms ? Math.min(a.ms, ms) : ms, e: a.e.map((x, i) => +(x || e[i])) }; M.aberto = Math.max(M.aberto, Math.min(NIVEIS.length, nivel + 2)); falhas[nivel] = 0; guarda(); Sala.stats.record(G.ID, "fugas", { time: Math.round(S.t), score: e[0] + e[1] + e[2] });
    poeModo("resultado"); const nomes = ["Saíste", "Levaste o pastel", N().foge ? "Em menos de " + N().foge + " s" : "Ninguém deu por ti"];
    painel("Fuga " + (nivel + 1) + (rec ? " · novo recorde" : ""), N().fim ? N().fim[0] : "Fugiste!", N().fim ? "Em " + tempo(ms) + ". " + N().fim[1] : "Em " + tempo(ms) + (a.ms && !rec ? " (o melhor: " + tempo(a.ms) + ")" : "") + ".", [ultima ? botao("Escolher outra", menu, true) : botao("Próxima fuga", () => { nivel++; parte(); }, true), botao("Repetir", parte), botao("Outra fuga", menu), botao("Partilhar", () => partilha(ms, e))],
      '<ul>' + e.map((x, i) => '<li class="' + (x ? "on" : "") + '" style="--i:' + i + '">' + ICO.estrela + "<span>" + esc(nomes[i]) + (x ? "" : '<em class="sr"> (falhou)</em>') + "</span></li>").join("") + "</ul>"); diz(D.tit.textContent + " " + (e[0] + e[1] + e[2]) + " de 3 estrelas."); if (e[1] && e[2]) fx.confetti();
  }
  function partilha(ms, e) { const n = e[0] + e[1] + e[2], l = [N().nome, "★".repeat(n) + "☆".repeat(3 - n)]; share({ title: "Fuga do hospital", sub: "Fuga " + (nivel + 1), big: tempo(ms), unit: "min", lines: l, text: "Fugi do hospital em " + tempo(ms) + " (" + l.join(", ") + ").\n" + SITE + "#/fuga" }); }

  /* ---------- Comandos ---------- */
  const dedo = { id: null, x: 0, y: 0, dx: 0, dy: 0, t: 0, mexeu: false }, tc = {}; let quer = false, gA = {}, comando = false;
  function solta() { dedo.id = null; dedo.dx = dedo.dy = 0; for (const k in tc) tc[k] = false; quer = false; D.anel.classList.remove("on"); }
  function toca(e) { if (modo !== "corre" || dedo.id !== null) return; R.dataset.via = "toque"; try { D.toque.setPointerCapture(e.pointerId); } catch (x) {} Object.assign(dedo, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now(), mexeu: false }); D.anel.classList.add("on"); mostra(); }
  function arrasta(e) { if (e.pointerId !== dedo.id) return; let x = e.clientX - dedo.x, y = e.clientY - dedo.y; const d = Math.hypot(x, y); if (d > 10) dedo.mexeu = true; if (d > FUNDO) { dedo.x += x * (1 - FUNDO / d); dedo.y += y * (1 - FUNDO / d); x *= FUNDO / d; y *= FUNDO / d; } dedo.dx = x; dedo.dy = y; mostra(); }
  function larga(e) { if (e.pointerId !== dedo.id) return; if (e.type === "pointerup" && !dedo.mexeu && performance.now() - dedo.t < 260) quer = true; dedo.id = null; dedo.dx = dedo.dy = 0; D.anel.classList.remove("on"); }
  function mostra() { D.anel.style.transform = "translate(" + dedo.x + "px," + dedo.y + "px)"; D.anel.firstElementChild.style.transform = "translate(" + dedo.dx + "px," + dedo.dy + "px)"; D.anel.classList.toggle("corre", Math.hypot(dedo.dx, dedo.dy) > ANEL); }
  D.toque.addEventListener("pointerdown", toca); D.toque.addEventListener("pointermove", arrasta); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) D.toque.addEventListener(n, larga);
  for (const n of ["touchstart", "touchmove"]) D.toque.addEventListener(n, e => { if (modo === "corre") e.preventDefault(); }, { passive: false }); D.toque.addEventListener("contextmenu", e => e.preventDefault());
  D.acao.addEventListener("pointerdown", e => { e.preventDefault(); if (modo === "corre") quer = true; }); D.acao.onclick = e => { if (!e.detail && modo === "corre") quer = true; }; D.pausa.onclick = () => { sound.tap(); pausa(); };
  const TECLAS = { ArrowLeft: "e", KeyA: "e", ArrowRight: "d", KeyD: "d", ArrowUp: "c", KeyW: "c", ArrowDown: "b", KeyS: "b", ShiftLeft: "corre", ShiftRight: "corre" };
  function tecla(e) {
    if (modal.isOpen || e.metaKey || e.ctrlKey || e.altKey) return; const on = e.type === "keydown", k = TECLAS[e.code], para = () => { e.preventDefault(); e.stopPropagation(); }; if (k && !on) tc[k] = false; if (!on) return;
    if (modo === "corre") { if (k) { tc[k] = true; R.dataset.via = "teclas"; para(); } else if (!e.repeat) { if (["Space", "KeyE", "Enter"].includes(e.code)) { para(); if (!(e.target.closest && e.target.closest(".fu-pausa"))) quer = true; else pausa(); } else if (e.code === "Escape" || e.code === "KeyP") { para(); pausa(); } else if (e.code === "KeyR") { para(); parte(); } } }
    else if (modo === "cai") para(); else if (modo === "pausa" && !e.repeat && (e.code === "Escape" || e.code === "KeyP")) { para(); continua(); } else if (e.code === "KeyR" && !e.repeat && (modo === "pausa" || modo === "resultado")) { para(); parte(); }
  }
  addEventListener("keydown", tecla, true); addEventListener("keyup", tecla, true); const temComando = () => { comando = true; }, semTeclas = () => { solta(); }; addEventListener("gamepadconnected", temComando); addEventListener("blur", semTeclas);
  function pega() {
    let x = (tc.d ? 1 : 0) - (tc.e ? 1 : 0), z = (tc.b ? 1 : 0) - (tc.c ? 1 : 0); const n = Math.hypot(x, z), f = tc.corre ? 1 : LIMIAR * .9; if (n) { x = x / n * f; z = z / n * f; }
    if (dedo.id !== null) { const d = Math.hypot(dedo.dx, dedo.dy); if (d > 7) { const k = d > ANEL ? 1 : LIMIAR * .98 * d / ANEL; x = dedo.dx / d * k; z = dedo.dy / d * k; } }
    if (comando && navigator.getGamepads) for (const g of navigator.getGamepads()) { if (!g || !g.connected || g.axes.length < 2) continue; const b = i => !!(g.buttons[i] && g.buttons[i].pressed), nb = i => { const a = b(i), r = a && !gA[i]; gA[i] = a; return r; }; const gx = g.axes[0] + b(15) - b(14), gz = g.axes[1] + b(13) - b(12), d = Math.hypot(gx, gz); if (d > .2 && modo === "corre") { const k = b(7) || b(5) || b(1) ? 1 : Math.min(1, d) > .92 && !b(14) && !b(15) && !b(12) && !b(13) ? 1 : LIMIAR * .95 * Math.min(1, d); x = gx / d * k; z = gz / d * k; } if (nb(0)) { if (modo === "corre") quer = true; else { const p = D.botoes.querySelector(".primary"); if (p && modo !== "cai" && !modal.isOpen) p.click(); } } if (nb(9)) modo === "corre" ? pausa() : continua(); break; }
    const k = { x, z, acao: quer }; quer = false; return k;
  }

  /* ---------- Sinais por cima das cabeças: ? desconfia, ! corre atrás de ti; fora do ecrã, ficam à beira, do lado de onde vêm ---------- */
  const sinais = new Map();
  function sinal(chave, x, y, z, texto, cls, beira) { let n = sinais.get(chave); if (!n) { n = el("b"); D.sinais.appendChild(n); sinais.set(chave, n); } const p = C.projeta(x, y, z), m = 30, X = beira ? lim(p.x, m, larg - m) : p.x, Y = beira ? lim(p.y, m + 74, alt - m) : p.y; poe(n, texto); const c = cls + (X !== p.x || Y !== p.y ? " fora" : ""); if (n.className !== c) n.className = c; n.style.transform = "translate(" + X.toFixed(1) + "px," + Y.toFixed(1) + "px)"; n._v = T; }
  function avisos(f) {
    for (let i = 0; i < S.gente.length; i++) { const g = S.gente[i]; if (g.dorme) { sinal("g" + i, g.x, 1.55, g.z, "Zzz", "sono"); continue; } const X = g.px == null ? g.x : g.px + (g.x - g.px) * f, Z = g.pz == null ? g.z : g.pz + (g.z - g.pz) * f; if (g.cai > 0) sinal("g" + i, X, 1, Z, "✶", "tonto", true); else if (g.modo === "caca") sinal("g" + i, X, 1.75, Z, "!", "caca", true); else if (g.modo !== "ronda" || g.susto > .12) sinal("g" + i, X, 1.75, Z, "?", g.modo === "ronda" ? "leve" : "curioso", g.modo === "curioso"); }
    S.camaras.forEach((c, i) => { if (S.semCamaras > 0) return; if (S.alarme > 0) sinal("c" + i, c.x, 2, c.z, "!", "caca", true); else if (c.susto > .1) sinal("c" + i, c.x, 2, c.z, "?", "leve"); });
    if (S.eu.esc && S.eu.esc.tipo !== "elevador") sinal("eu", S.eu.x, S.eu.esc.tipo === "armario" ? 2.1 : 1.5, S.eu.z, S.eu.esc.visto ? "Viram-te!" : "Aqui estás tu", "eu" + (S.eu.esc.visto ? " mau" : ""));
    for (const [k, n] of sinais) if (n._v !== T) { n.remove(); sinais.delete(k); }
    const a = modo === "corre" && F.perto(S); if (D.acao.hidden !== !a) D.acao.hidden = !a; if (a) poe(D.acao, a.nome); poe(D.cam, S.semCamaras > 0 && S.camaras.length ? "Câmaras desligadas: " + Math.ceil(S.semCamaras) + " s" : ""); poe(D.tempo, tempo(S.t * 1000));
    const caca = S.gente.some(g => g.modo === "caca" && !g.cai); D.aperto.style.opacity = (caca ? .85 : lim((S.perigo - .3) * .8, 0, .5)).toFixed(2); D.aperto.classList.toggle("caca", caca);
  }
  function conta(e) {
    if (sm) sm.faz(e, e.x == null ? 1 : lim(1.25 - Math.hypot(e.x - S.eu.x, e.z - S.eu.z) / 14, .12, 1));
    if (e.e === "barulho") C.anuncia(e.x, e.z, e.tipo === "passos" ? 1.5 : Math.min(6, e.r), e.tipo !== "passos"); else if (e.e === "luz") C.luzes(); else if (e.e === "visto") { if (motion()) lento = .5; vibrate([25, 40, 45]); dica("Deram por ti! Corre e despista-os.", 2.4); } else if (e.e === "alarme") { vibrate([20, 40, 20]); dica("A câmara apanhou-te. Vem aí alguém!", 2.6); } else if (e.e === "apita") { vibrate(20); dica("Fiu-fiu! Alguém ouviu isso de certeza.", 1.8); } else if (e.e === "acorda") { vibrate([15, 30, 15]); dica("Acordou!", 1.4); } else if (e.e === "bata") { vibrate(12); dica("De bata, ninguém desconfia. Devagar…", 2.4); } else if (e.e === "perdeu") dica("Perderam-te o rasto.", 1.8); else if (e.e === "tombo") { vibrate(35); dica("Catrapum!", 1.3); }
    else if (e.e === "pastel") { D.p.classList.add("on"); vibrate(12); dica("Um pastel de nata para o caminho.", 1.8); } else if (e.e === "cartao") { D.k.classList.add("on"); vibrate(12); dica("Tens o cartão da porta vermelha.", 2.2); } else if (e.e === "trancada") dica("Com alguém atrás de ti, a porta não abre.", 2.4); else if (e.e === "apanhado") vibrate([60, 50, 90]); else if (e.e === "fugiu") vibrate([20, 40, 20, 40, 60]);
  }
  /* quem dorme ali perto ressona */
  let ronco = 0; function ressona() { if (!sm || T < ronco) return; const d = Math.min(...S.gente.filter(g => g.dorme).map(g => Math.hypot(g.x - S.eu.x, g.z - S.eu.z))); if (d < 8) { ronco = T + 2.6; sm.faz({ e: "ronco" }, lim(1.2 - d / 8, .15, 1)); } }
  function dica(t, s) { poe(D.dica, t); tDica = s; }

  /* ---------- Cada imagem ---------- */
  let larg = 1, alt = 1, escala = 1; const re = { s: 0, n: 0 };
  function tamanho() { larg = R.clientWidth || innerWidth; alt = R.clientHeight || innerHeight; R.dataset.lado = alt > larg ? "alto" : "largo"; C.tamanho(larg, alt, Math.max(.6, Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (larg * alt))) * escala)); C.salta(); semMenu = 0; if (S && modo) desenha(0, 1); }
  /* Se o aparelho não aguenta, desenha com menos pontos. */
  function adapta(dt) { if (dt > .1) return; re.s += dt; if (++re.n < 70) return; const m = re.s / re.n; re.s = re.n = 0; if (m > .0205 && escala > .56) { escala *= .84; tamanho(); } }
  const antes = o => { o.px = o.x; o.pz = o.z; };
  function desenha(dt, f) { C.desenha(S, dt, f, { vista: modo === "menu" ? "menu" : "jogo", t: motion() ? T : 6, fuga: S.fim === "fugiu" ? Math.min(1.6, fim) : 0, festa }); }
  function quadro(agora) {
    raf = requestAnimationFrame(quadro); const dt = ult ? Math.min(.1, (agora - ult) / 1000) : 1 / 60; if (sm) sm.anda(S.perigo, S.gente.some(g => g.modo === "caca"), modo === "corre" && M.musica && !!Sala.audio && Sala.settings.sound);
    if (modo === "corre") {
      if (modal.isOpen || document.hidden) { pausa(); return; } ult = agora; T += dt; adapta(dt); let v = 1; if (lento > 0) { lento -= dt; v = .35; } sobra += dt * v; let n = 0;
      while (sobra >= DT && n++ < 8 && !S.fim) { sobra -= DT; let k = pega(); if (dia) { const c = FD.escreve(k); k = FD.comando(c, 0); if (comandos.length <= FD.MAX) comandos.push(c); } antes(S.eu); S.gente.forEach(antes); S.limpeza.forEach(antes); F.passo(S, k); for (const e of S.ev.slice()) conta(e); } if (n > 8) sobra = 0;
      ressona(); if (tDica > 0 && (tDica -= dt) <= 0) poe(D.dica, ""); if (S.fim) { fim = 0; poeModo("cai"); poe(D.dica, ""); D.acao.hidden = true; } desenha(dt, S.fim ? 1 : lim(sobra / DT, 0, 1)); avisos(lim(sobra / DT, 0, 1)); return;
    }
    if (modo === "cai") { ult = agora; T += dt; fim += dt; if (S.fim === "fugiu" && fim > .9) festa = true; desenha(dt, 1); if (S.fim !== "fugiu") avisos(1); if (fim > (S.fim === "fugiu" ? 1.5 : 1.05)) acaba(); return; }
    if (agora - ult < (modo === "menu" ? 32 : 90)) return; if (modo !== "menu" || !motion()) { if (semMenu > 6) return; semMenu++; } ult = agora; T += dt; desenha(dt, 1); /* no menu, um passeio devagar; parado, não se gasta bateria */
  }
  addEventListener("resize", tamanho); if (G.dia) escolheDia(); else carrega(nivel); tamanho(); menu(); raf = requestAnimationFrame(quadro);
  return { pausa, fecha() { cancelAnimationFrame(raf); removeEventListener("resize", tamanho); removeEventListener("keydown", tecla, true); removeEventListener("keyup", tecla, true); removeEventListener("gamepadconnected", temComando); removeEventListener("blur", semTeclas); modo = "fora"; acorda(false); if (sm) sm.fecha(); C.fim(); R.remove(); raiz.classList.remove("fu-cheio", "fu-corre"); },
    /* para os testes */ estado: () => S, modo: () => modo, info: () => C.info() };
}
