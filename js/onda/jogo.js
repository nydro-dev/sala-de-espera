/* Onda gigante — o jogo: escolha da onda, reboque, comandos, pontos, fantasma, resultado e gravação.
   A física está em js/logic/onda.js (o servidor corre a mesma) e o desenho em cena.js; aqui decide-se o que acontece e quando. */
import "../data/onda.js";
import "../logic/onda.js";
import { cena } from "./cena.js";
import { som } from "./som.js";

const B = SalaLogica.onda, { DT, CASA } = B, { el, esc, store, settings, setSetting, toast, modal, ranking, stats, ui, vibrate, motion, sound, fmtNum } = Sala;
const lim = (v, a, b) => v < a ? a : v > b ? b : v, virg = (v, n = 1) => v.toFixed(n).replace(".", ","), kmh = v => Math.round(v * 3.6);
const NOMES = { descida: "Descida", cavada: "Cavada", batida: "Batida", rasgada: "Rasgada", cutback: "Cutback", tubo: "Tubo", aereo: "Aéreo", giro: "Roda" }, NOTAS = { batida: ["fraca", "boa", "perfeita"], cutback: ["fraco", "bom", "perfeito"] }, PORQUE = { espuma: "A espuma apanhou-te.", tubo: "O tubo fechou contigo lá dentro.", labio: "O lábio caiu-te em cima." }, LARGA = [3.4, 2.1]; /* segundos a reboque: a primeira vez e as seguintes */
/* As opções e o que cada uma aceita; a primeira é a de origem. */
const OPCOES = { resposta: ["normal", "suave", "direta"], mao: ["esquerda", "direita"], fantasma: [true, false] };
const ICO = {
  pausa: '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>',
  opcoes: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>',
  outra: '<svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2.2-5.1"/><path d="M4 4v4.5h4.5"/></svg>',
  desafia: '<svg viewBox="0 0 24 24"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5L18 3h3v3l-3.5 3.5"/><path d="M5 14l4 4M7 17l-3 3M3 19l2 2"/></svg>',
  segue: '<svg viewBox="0 0 24 24"><path d="M5 12h13M12.5 6.500L18 12l-5.5 5.5"/></svg>',
  prancha: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 27C6 17 14 8 27 5c-3 13-12 21-22 22zM5 27L20 12"/></svg>'
};

/* Um ecrã de jogo dentro de sitio. G vem do js/games/onda.js. Devolve { fecha, pausa }. */
export async function abre(sitio, G) {
  const { ID, vivo, ONDAS, duelo } = G, M = Object.assign({ vezes: 0, escala: 1, opc: {}, ondas: {} }, store.get(ID, {})), opc = {}, guarda = () => { M.opc = opc; store.set(ID, M); };
  /* O que está guardado pode vir de uma importação: só se aproveita o que faz sentido. */
  for (const k in OPCOES) opc[k] = M.opc && OPCOES[k].includes(M.opc[k]) ? M.opc[k] : OPCOES[k][0]; if (!(M.escala > .5 && M.escala <= 1)) M.escala = 1; M.vezes = +M.vezes || 0; if (!M.ondas || typeof M.ondas !== "object" || Array.isArray(M.ondas)) M.ondas = {};
  for (const { id } of ONDAS) { const q = M.ondas[id] && typeof M.ondas[id] === "object" ? M.ondas[id] : M.ondas[id] = {}; if (!(q.melhor && q.melhor.pts > 0 && q.melhor.pts < 1e6)) q.melhor = null; if (!CASA.some(p => p.medalha === q.medalha)) q.medalha = ""; if (!(q.tubo > 0)) q.tubo = 0; }
  const raiz = document.documentElement, R = el("div", { class: "og" }, `
    <canvas class="og-tela" role="img" aria-label="Uma onda gigante, com um surfista na parede"></canvas><div class="og-perigo" aria-hidden="true"></div>
    <div class="og-toque" aria-hidden="true"><div class="og-leme"><b></b><b></b><b></b><b></b><i></i></div><div class="og-mao">${ICO.prancha}<span>Manobra</span></div></div>
    <div class="og-hud" aria-hidden="true"><div class="og-pts"><b>0</b><em></em><small></small></div><div class="og-linha"><i></i><u></u></div><div class="og-vel"><b>0</b><small>km/h</small><span></span></div><p class="og-dica"></p><b class="og-nome"></b><div class="og-pop"></div><p class="og-aviso"></p></div>
    <button class="icon-btn og-pausa" type="button" data-a="pausa" aria-label="Pausa">${ICO.pausa}</button><div class="og-conta" aria-hidden="true"></div>
    <section class="og-painel" aria-label="Onda gigante"><div class="og-capa"><h3></h3><p class="og-sub"></p><p class="og-dados"></p><div class="og-fim"></div></div>
      <div class="og-lado"><div class="og-ondas" role="radiogroup" aria-label="Onda"></div><p class="og-perg"></p><ol class="og-tabela"></ol><div class="og-acoes"></div></div></section>
    <div class="og-carrega"><div><h3>Onda gigante</h3><svg viewBox="0 0 240 60" aria-hidden="true"><path d="M0 52C40 52 58 44 78 28 98 12 126 4 152 12c18 6 22 22 10 28-9 4-18-3-14-11 M0 52h240"/></svg><p role="status">A ver o mar</p></div></div><p class="sr" role="status" data-v="fala"></p>`), D = {};
  for (const [k, s] of Object.entries({ tela: ".og-tela", perigo: ".og-perigo", toque: ".og-toque", leme: ".og-leme", mao: ".og-mao", manobra: ".og-mao span", pts: ".og-pts b", mult: ".og-pts em", alvo: ".og-pts small", linha: ".og-linha", feito: ".og-linha i", eu: ".og-linha u", vel: ".og-vel b", dist: ".og-vel span", dica: ".og-dica", nome: ".og-nome", pop: ".og-pop", aviso: ".og-aviso", conta: ".og-conta", capa: ".og-capa h3", sub: ".og-sub", dados: ".og-dados", res: ".og-fim", ondas: ".og-ondas", perg: ".og-perg", tabela: ".og-tabela", acoes: ".og-acoes", carrega: ".og-carrega", fala: "[data-v=fala]" })) D[k] = R.querySelector(s);
  const poe = (n, v) => { if (n._t !== v) { n._t = v; n.textContent = v; } }; /* só mexe na página quando o texto muda */
  let fim = false, modo = "", s = null, sm = null, raf = 0, ult = 0, luzAtiva = null, vigia = null, id = "", P = null, N = null, refs = {}; const refsDe = {}, chave = () => ID + ":passagem:" + id;
  function escolhe(t) { id = t; B.usa(id); P = B.onda(); N = M.ondas[id]; refs = refsDe[id] || (refsDe[id] = {}); R.dataset.espelho = P.espelho ? "sim" : "nao"; }
  sitio.appendChild(R); raiz.classList.add("og-cheio");
  const aCorrer = () => modo === "corre" || modo === "partida";
  function poeModo(m) { modo = m; R.dataset.modo = m; raiz.classList.toggle("og-corre", aCorrer() || m === "retoma" || m === "fim" && !R.classList.contains("resultado")); acorda(aCorrer()); }
  function poeOpc() { R.dataset.mao = opc.mao; }
  /* O ecrã não se apaga a meio de uma onda. */
  async function acorda(on) { try { if (on && !luzAtiva && navigator.wakeLock) { luzAtiva = await navigator.wakeLock.request("screen"); if (!aCorrer()) acorda(false); } else if (!on && luzAtiva) { const l = luzAtiva; luzAtiva = null; await l.release(); } } catch (e) { luzAtiva = null; } }
  poeModo("carrega"); poeOpc(); escolhe(duelo ? duelo.d : ONDAS.some(t => t.id === M.onda) ? M.onda : ONDAS[0].id);
  const quadroNovo = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

  /* ---------- Ondas guardadas: a melhor de quem joga e, num duelo, a do amigo ---------- */
  function mede(v) { const r = B.repetir(v); return r.erro ? null : { log: B.le(v.log), pts: r.pts, c: r.c }; }
  function minha() { const v = store.get(chave(), null); if (!v || !N.melhor) return null; const r = mede(v); return r && r.pts === N.melhor.pts ? r : null; }
  /* Num duelo conta a primeira onda em que se fizerem pontos; as seguintes já são só para quem joga. */
  let entregue = false, porEntregar = null; const passagem = l => ({ b: "", o: {}, rota: B.escreve(l), t: 0, v: 0, un: "" });
  function chamaAmigo() { if (!duelo || duelo.espera || refs.amigo) return; const t = Sala.fantasma.registo(), r = t && mede({ log: t }); if (r && r.pts === duelo.s) refs.amigo = r; }
  function entrega() { const r = porEntregar; if (!r) return; porEntregar = null; Sala.finish({ game: ID, duel: duelo, score: r.pts, time: Math.round(r.t), won: true }); }
  function desafia() { const m = refs.eu; if (!m) return; sound.tap(); const b = Sala.duel.newSeed(); G.prova(Object.assign(passagem(m.log), { b })); Sala.duel.challenge(ID, { d: id, b, s: m.pts, t: Math.round(m.c.t), p: 0, w: 1 }); }

  /* ---------- Tamanho e resolução ---------- */
  let larg = 1, alto = 1; const re = { soma: 0, n: 0, lentas: 0, antes: 0, mexeu: false, falhas: 0, fixa: false, espera: 2 };
  function dpr() { const d = Math.min(devicePixelRatio || 1, 2), teto = Math.sqrt(2.0e6 / (larg * alto)); return Math.max(.6, Math.min(d, teto) * M.escala); }
  function tamanho() {
    larg = R.clientWidth || innerWidth; alto = R.clientHeight || innerHeight; const pe = alto > larg; R.dataset.lado = pe ? "alto" : "largo"; s.tamanho(larg, alto, dpr());
    /* No iPhone, a aplicação instalada pode ficar mais curta do que o ecrã (falha do sistema, WebKit 313800): sobra em baixo uma faixa onde só se consegue dar cor. */
    const falta = pe && navigator.standalone === true ? screen.height - alto : 0; R.classList.toggle("curto", falta > 20 && falta < 110); enquadra(); pintado = false; if (modo === "pausa" || modo === "retoma") desenha(0, 1);
  }
  /* No menu a onda aparece no bocado de ecrã que o painel deixa livre. */
  const enquadra = () => { const parado = modo === "menu" || R.classList.contains("resultado"); if (!parado) return s.desvia(0, 0); if (alto >= larg) return s.desvia(0, .17); const f = R.querySelector(".og-lado").offsetWidth / larg / 2; s.desvia(P.espelho ? -f : f, 0); };
  /* Se o aparelho não aguenta, desenha com menos pontos; se isso não ajudar, o limite é outro (poupança de bateria) e volta atrás. */
  function adapta(dt) {
    if (dt >= .1) { if (++re.lentas > 12 && M.escala > .56) { re.lentas = 0; M.escala = .55; s.tamanho(larg, alto, dpr()); guarda(); } return; } re.lentas = 0;
    re.soma += dt; if (++re.n < 50) return; const m = re.soma / re.n * 1000; re.soma = re.n = 0; if (re.espera > 0) { re.espera--; return; } if (re.fixa || m < 18.9) { re.mexeu = false; return; }
    if (re.mexeu && m > re.antes * .94 && ++re.falhas > 1) { re.fixa = true; M.escala = Math.min(1, M.escala / .72); s.tamanho(larg, alto, dpr()); guarda(); return; }
    if (M.escala > .56) { re.antes = m; re.mexeu = true; re.espera = 1; M.escala = Math.max(.55, M.escala * .85); s.tamanho(larg, alto, dpr()); guarda(); }
  }

  /* ---------- Comandos: joystick e botão, teclado e comando de jogos ----------
     Para cima sobe-se a parede e para baixo desce-se; para onde a onda abre foge-se da espuma, e para o lado da espuma trava-se. Largar é seguir a
     direito. A outra mão tem um só botão, com o nome da manobra que faz. */
  const leme = { id: null, x: 0, y: 0, a: 0, b: 0 }, dedos = new Set(), tc = {}; let kv = 0, kh = 0, comandoJogo = false, gA = {}, gp = null, pedido = 0, falhou = 0;
  const alcance = () => ({ suave: 74, normal: 54, direta: 38 })[opc.resposta] || 54, frente = () => P.espelho ? -1 : 1, lado = f => (f > 0) === (frente() > 0) ? "direita" : "esquerda";
  /* Para cima e para baixo responde logo; para os lados só com intenção, para o polegar torto não travar sem querer. */
  const curva = (v, morta) => { const a = lim((Math.abs(v) - morta) / (1 - morta), 0, 1); return (v < 0 ? -1 : 1) * a * (.65 + .35 * a); }, altura = v => curva(v, .08), largura = v => lim(curva(v, .3) * 1.5, -1, 1);
  function solta() { leme.id = null; leme.a = leme.b = 0; dedos.clear(); for (const k in tc) tc[k] = false; kv = kh = pedido = 0; pinta(); }
  function pinta() { D.mao.classList.toggle("on", dedos.size > 0); const on = leme.id !== null; D.leme.classList.toggle("on", on); D.leme.style.cssText = on ? "left:" + leme.x.toFixed(1) + "px;top:" + leme.y.toFixed(1) + "px;--h:" + (leme.a * 40).toFixed(1) + "px;--k:" + (leme.b * 40).toFixed(1) + "px" : ""; }
  /* Metade do ecrã para cada mão, sem alvos pequenos para falhar. O joystick nasce onde o polegar pousa e vai atrás dele se ele fugir. */
  const ladoMao = x => (x > larg / 2) === (opc.mao === "esquerda"), carrega = () => { pedido = .28; };
  function vira(x, y) { const a = alcance(); let dx = x - leme.x, dy = y - leme.y; const d = Math.hypot(dx, dy); if (d > a) { const q = (d - a) / d; leme.x += dx * q; leme.y += dy * q; dx -= dx * q; dy -= dy * q; } leme.a = dx / a; leme.b = dy / a; }
  function toca(e) {
    if (!aCorrer() && modo !== "retoma") return; R.dataset.via = "toque"; const x = e.clientX, y = e.clientY; try { D.toque.setPointerCapture(e.pointerId); } catch (q) {}
    if (ladoMao(x)) { dedos.add(e.pointerId); if (modo === "corre") carrega(); } else if (leme.id === null) { Object.assign(leme, { id: e.pointerId, x: lim(x, 50, larg - 50), y: lim(y, 90, alto - 60), a: 0, b: 0 }); vira(x, y); } pinta();
  }
  function arrasta(e) { if (e.pointerId === leme.id) { vira(e.clientX, e.clientY); pinta(); } }
  function larga(e) { if (e.pointerId === leme.id) { leme.id = null; leme.a = leme.b = 0; } dedos.delete(e.pointerId); pinta(); }
  D.toque.addEventListener("pointerdown", toca); D.toque.addEventListener("pointermove", arrasta); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) D.toque.addEventListener(n, larga);
  for (const n of ["touchstart", "touchmove"]) D.toque.addEventListener(n, e => { if (aCorrer() || modo === "retoma") e.preventDefault(); }, { passive: false }); D.toque.addEventListener("contextmenu", e => e.preventDefault());
  const TECLAS = { ArrowUp: "c", KeyW: "c", ArrowDown: "b", KeyS: "b", ArrowLeft: "e", KeyA: "e", ArrowRight: "d", KeyD: "d", Space: "faz", ShiftLeft: "faz", ShiftRight: "faz" };
  function tecla(e) {
    if (modal.isOpen || e.metaKey || e.ctrlKey || e.altKey) return; const on = e.type === "keydown", k = TECLAS[e.code]; if (k && !on) tc[k] = false; const pára = () => { e.preventDefault(); e.stopPropagation(); };
    if (aCorrer()) { if (k) { R.dataset.via = "teclas"; if (k === "faz" && on && !e.repeat && modo === "corre") carrega(); tc[k] = on; pára(); } else if (on && !e.repeat) { const f = { Escape: pausa, KeyP: pausa, KeyR: parte }[e.code]; if (f) { pára(); f(); } } }
    else if (on && !e.repeat && modo === "pausa") { const f = { Escape: continua, KeyP: continua, KeyR: parte }[e.code]; if (f) { pára(); f(); } }
  }
  function comandoDeJogo() {
    if (!comandoJogo || !navigator.getGamepads) return null; let g = null; for (const x of navigator.getGamepads()) if (x && x.connected && x.axes.length) { g = x; break; } if (!g) return null;
    const b = j => g.buttons[j] ? g.buttons[j].value || +g.buttons[j].pressed : 0, novoB = j => { const a = b(j) > .5, r = a && !gA[j]; gA[j] = a; return r; }, y = g.axes[1] || 0, x = g.axes[0] || 0, d = b(12) - b(13), l = b(15) - b(14), parado = modo === "menu" || R.classList.contains("resultado");
    if (novoB(9)) aCorrer() ? pausa() : modo === "pausa" ? continua() : parado && parte(); if (novoB(8) && (aCorrer() || modo === "pausa")) parte(); const faz = [0, 2, 7].filter(novoB).length > 0; if (faz) { if (parado && !modal.isOpen) parte(); else if (modo === "corre") carrega(); } return { v: d ? d : -altura(y), h: l ? l : largura(x) };
  }
  /* O comando de um passo. Carregar um pouco antes do tempo também conta: o pedido espera um quarto de segundo pela manobra. */
  function comandos() {
    const rampa = (quer, v) => { const q = (quer && quer * v >= 0 ? 7 : 12) * DT; return v + lim(quer - v, -q, q); }; kv = rampa((tc.c ? 1 : 0) - (tc.b ? 1 : 0), kv); kh = rampa((tc.d ? 1 : 0) - (tc.e ? 1 : 0), kh); let v = kv, h = kh, faz = false;
    if (leme.id !== null) { v = -altura(leme.b); h = largura(leme.a); } if (gp && Math.abs(gp.v) + Math.abs(gp.h) > .02) { v = gp.v; h = gp.h; }
    if (pedido > 0) { if (!C.bt && B.qual(C)) { faz = true; pedido = 0; } else if ((pedido -= DT) <= 0 && !C.mt && !C.voa && !C.dentro && C.t > 1.2) falhou = 1.1; } return B.comando(C.k & 1 ? h * frente() : v, faz);
  }

  /* ---------- Uma onda ---------- */
  const CI = ["x", "f", "ux", "uq", "xb", "ang", "vira", "r", "v", "T"], CD = ["dentro", "mao", "voa", "t", "man", "mt", "giros"], copia = (a, b) => { for (const k of CI) a[k] = b[k]; a.ar = b.ar; return a; };
  function entre(o, a, c, f) { for (const k of CI) o[k] = a[k] + (c[k] - a[k]) * f; if (Math.abs(c.ang - a.ang) > 3) o.ang = c.ang; for (const k of CD) o[k] = c[k]; o.ar = c.ar > 0 || a.ar > 0 ? Math.max(.001, a.ar + (c.ar - a.ar) * f) : 0; if (!c.voa) o.ar = 0; o.giro = c.voa ? c.giro : 0; return o; }
  let auto = 0, C = B.partida(), log = null, sobra = 0, fan = null, tPart = 0, espera0 = 3, contou = 0, tRet = 0, tDica = 0, tHud = 0, tFim = 0, mudou = false, antesDaPausa = "corre", res = null, tq = 0, xAnt = null, seguidas = 0, popA = 0, licao = 0, tLicao = 0, vel = 0; const A = copia({}, C), E = {}, F = {};
  const fazSom = () => { const a = Sala.audio && Sala.audio(); if (a && !sm) { try { sm = som(a); } catch (e) { sm = null; } } return a ? sm : null; }, ligaSom = () => { const x = fazSom(); if (sm) sm.volume(!!x && settings.sound); };
  function parte() {
    if (porEntregar) return entrega(); chamaAmigo(); solta(); ligaSom(); C = B.partida(); copia(A, C); log = null; sobra = tPart = contou = tq = 0; res = null; xAnt = null; fan = null; licao = tLicao = falhou = vel = 0; const r = refs.amigo || refs.eu; if (r && opc.fantasma) { fan = { r, c: B.partida(), a: {}, k: 0, nome: refs.amigo ? duelo.n : "Tu" }; copia(fan.a, fan.c); }
    espera0 = LARGA[seguidas++ ? 1 : 0]; R.classList.remove("resultado"); poeModo("partida"); enquadra(); s.salta(); conta(""); limpaPop(); poe(D.aviso, ""); marcas(); placar();
    if (!R.dataset.via) R.dataset.via = matchMedia("(hover:hover) and (pointer:fine)").matches && !("ontouchstart" in window) ? "teclas" : "toque"; tDica = mudou || M.aprendeu !== true ? 9 : 0; mudou = false; dica(); M.vezes++; guarda(); if (document.activeElement && R.contains(document.activeElement)) document.activeElement.blur();
  }
  /* A primeira onda ensina a fazer: cada frase fica até se fazer o que ela diz. Depois de aprender, só volta se mudarem as opções. */
  const LICAO = { toque: ["O joystick aponta a prancha. O botão faz a manobra que lá estiver escrita.", "Joystick para baixo: desce e ganha velocidade.", "Agora para cima. Perto da crista, carrega no botão.", "Boa! Desce outra vez. Variar as manobras multiplica os pontos."],
    teclas: ["As setas apontam a prancha. O espaço faz a manobra que estiver escrita em baixo.", "Seta para baixo: desce e ganha velocidade.", "Agora para cima. Perto da crista, carrega no espaço.", "Boa! Desce outra vez. Variar as manobras multiplica os pontos."] };
  function dica() { poe(D.dica, M.aprendeu === true && !tDica ? "" : LICAO[R.dataset.via === "teclas" ? "teclas" : "toque"][licao]); }
  function ensina(dt) {
    if (M.aprendeu === true) return; if (licao === 0) licao = 1; if (licao === 1 && C.f < .4) licao = 2; if (licao < 3 && C.manobras > 1) { licao = 3; tLicao = 4; } if (licao === 3 && (tLicao -= dt) <= 0) { M.aprendeu = true; tDica = 0; guarda(); } dica();
  }
  /* Onde estão os tubos ao longo da onda, na linha de cima. */
  function marcas() { for (const n of [...D.linha.querySelectorAll("b")]) n.remove(); for (const q of P.secoes) if (q.tubo > .6) { const n = document.createElement("b"); n.style.cssText = "left:" + (q.a / P.L * 100).toFixed(1) + "%;width:" + ((q.b - q.a) / P.L * 100).toFixed(1) + "%"; D.linha.insertBefore(n, D.eu); } }
  function limpaPop() { D.pop.innerHTML = ""; popA = 0; }
  function pop(e) {
    if (sm) sm.manobra(e.mult, e.nota > 1); vibrate(e.nota > 1 ? 30 : 12); if (e.tipo === "cavada") return; const g = e.nota > 1, n = (NOTAS[e.tipo] || NOTAS[e.tipo === "rasgada" ? "batida" : "cutback"])[e.nota];
    D.pop.innerHTML = ""; D.pop.appendChild(el("div", { class: g ? "grande" : "" }, "<b>" + NOMES[e.tipo] + (e.tipo === "tubo" ? " " + virg(e.q) + " s" : e.giros ? " " + e.giros * 360 : "") + (e.tipo === "descida" ? "" : " " + n) + "</b><span>+" + fmtNum(e.pts) + "</span>")); popA = 1.3;
  }
  function placar() { const d = duelo && !duelo.espera && !entregue ? { nome: duelo.n, pts: duelo.s } : null, a = d && C.pts < d.pts ? d : P.casa.find(k => C.pts < k.pts); poe(D.pts, fmtNum(Math.round(C.pts))); poe(D.mult, C.mult > 1 && C.desde < 6.5 ? "×" + virg(C.mult, C.mult % .5 ? 2 : 1) : ""); poe(D.alvo, a ? a.nome + " " + fmtNum(a.pts) : "À frente de toda a casa"); }
  function umPasso() {
    if (!log) return; const m = auto ? B.piloto(C, auto) : comandos(); copia(A, C); log.push(B.codigo(m)); const dentro = C.dentro, voava = C.voa; B.passo(C, m); if (fan) { copia(fan.a, fan.c); if (fan.k < fan.r.log.length) B.passo(fan.c, B.decifra(fan.r.log[fan.k++])); }
    if (C.ev) { pop(C.ev); if (C.ev.tipo === "tubo") { s.cospe(C); if (sm) sm.cospe(); } else if (C.ev.tipo === "batida") s.chapa(C, .4 + .3 * C.ev.nota); placar(); }
    if (C.voa && !voava) { s.chapa(C, .8); if (sm) sm.voa(); } if (C.dentro && !dentro) vibrate(20); if (C.fim) acabou();
  }
  function acabou() {
    const pts = C.pts, antes = N.melhor, melhor = pts > 0 && (!antes || pts > antes.pts), ganhou = P.casa.filter(k => pts >= k.pts && (!antes || antes.pts < k.pts)).pop(); solta(); tFim = C.completa ? 3 : 2.3; tq = 0;
    res = { pts, t: C.t, antes: antes ? antes.pts : 0, melhor, ganhou, completa: C.completa, caiu: C.caiu, bonus: C.bonus || 0, manobras: C.manobras, tubo: C.melhorTubo, vmax: C.vmax, alta: C.alta, log: Uint8Array.from(log) };
    if (C.melhorTubo > N.tubo) N.tubo = Math.round(C.melhorTubo * 10) / 10; if (C.completa) N.inteira = true;
    if (pts > 0) { const t = Math.round(C.t); stats.record(ID, id, { time: t, score: pts }); ranking.add(ID, id, { name: settings.name || "Eu", score: pts, time: t }); }
    if (melhor) { const v = { log: B.escreve(log) }; N.melhor = { pts, t: Math.round(C.t * 1000), em: Date.now() }; refs.eu = { log: res.log, pts, c: C }; if (ganhou) N.medalha = ganhou.medalha; store.set(chave(), v); if (Sala.online && !auto) Sala.online.submit({ game: ID, diff: id, time: C.t, score: pts, so: true, online: Object.assign({ pts }, v) }); /* o servidor repete a onda com os mesmos comandos */ } guarda();
    if (duelo && !entregue && pts > 0) { entregue = true; porEntregar = { pts, t: C.t }; G.prova(Object.assign(passagem(log), { o: { bid: duelo.bid }, b: duelo.b })); }
    if (sm) { if (C.completa) ganhou ? sm.medalha() : sm.sai(); else { sm.cai(); if (ganhou) setTimeout(() => sm && sm.medalha(), 900); } } vibrate(C.completa ? [30, 50, 30] : 60); placar(); fan = null; poeModo("fim"); conta(C.completa ? "Onda inteira!" : ""); poe(D.aviso, C.completa ? "" : PORQUE[C.caiu]); D.fala.textContent = (C.completa ? "Onda inteira. " : PORQUE[C.caiu] + " ") + fmtNum(pts) + " pontos." + (melhor ? " É a tua melhor." : "");
  }
  function mostraFim() { conta(""); poe(D.aviso, ""); R.classList.add("resultado"); poeModo("fim"); painel(); comecaDemo(res.log); enquadra(); const b = D.acoes.querySelector(".primary"); if (b && R.dataset.via === "teclas") b.focus(); if (sm) sm.volume(false); entrega(); }
  function conta(t) { D.conta.innerHTML = ""; if (t) D.conta.appendChild(el("b", { class: t.length > 1 ? "vai" : "" }, t)); }
  function pausa() { if (!aCorrer()) return; antesDaPausa = modo; solta(); poeModo("pausa"); if (sm) sm.volume(false); painel(); const b = D.acoes.querySelector(".primary"); if (b && R.dataset.via === "teclas") b.focus(); }
  function continua() { if (modo !== "pausa") return; if (antesDaPausa === "partida") { parte(); return; } if (document.activeElement && R.contains(document.activeElement)) document.activeElement.blur(); ligaSom(); if (sm) sm.volume(false); if (mudou) { tDica = 9; mudou = false; } dica(); poeModo("retoma"); tRet = 1.5; contou = 0; }
  function menu() { R.classList.remove("resultado"); poeModo("menu"); if (sm) sm.volume(false); conta(""); comecaDemo(); painel(); enquadra(); }

  /* No menu e no resultado passa, vista de um barco, a melhor onda de quem joga (ou a que acabou); enquanto não houver, a do piloto automático. */
  const demo = { c: null, a: {}, k: 0, log: null }; let espera = 0, pintado = false, casa = {};
  function recomecaDemo(ate) { demo.c = B.partida(); demo.k = 0; const n = Math.floor(demo.log.length * ate); while (demo.k < n) B.passo(demo.c, B.decifra(demo.log[demo.k++])); copia(demo.a, demo.c); xAnt = null; s.salta(); }
  function comecaDemo(l) { sobra = 0; pintado = false; demo.log = l || (refs.amigo || refs.eu || (casa[id] = casa[id] || { log: B.le(B.daCasa(.8).log) })).log; recomecaDemo(l || demo.log.length < 900 ? 0 : .30); }
  function estado(o, extra) { o.sobe = B.subida(Math.max(0, o.t)); o.dx = xAnt === null ? 0 : o.x - xAnt; xAnt = o.x; o.reb = undefined; o.caiu = false; o.festa = 0; return Object.assign(o, extra); }
  function correDemo(dt) { sobra = Math.min(sobra + dt, .2); while (sobra >= DT) { copia(demo.a, demo.c); if (demo.k < demo.log.length) B.passo(demo.c, B.decifra(demo.log[demo.k++])); sobra -= DT; if (demo.c.fim) recomecaDemo(0); } s.desenha(estado(entre(E, demo.a, demo.c, sobra / DT)), dt, null, "tv"); pintado = true; }

  function desenha(dt, f, extra) {
    entre(E, A, C, f); estado(E, Object.assign({ reb: -C.t }, extra)); let g = null; if (fan && log && modo !== "fim" && !fan.c.fim) { entre(F, fan.a, fan.c, f); g = F; } s.desenha(E, dt, g, "jogo");
    if (g) { const p = s.sitio(s.outro), d = Math.abs(F.x - E.x); D.nome.style.opacity = p[2] > 0 ? lim((d - 3) / 4, 0, 1) : 0; D.nome.style.transform = "translate(" + p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px) translate(-50%,-100%)"; poe(D.nome, fan.nome); } else D.nome.style.opacity = 0;
    const perto = lim(1 - (E.x - E.xb) / (1.5 * P.H), 0, 1); D.perigo.style.opacity = C.dentro || res ? 0 : (perto * perto).toFixed(2);
    if (popA > 0 && (popA -= dt) <= 0) limpaPop(); tHud -= dt; vel += (E.v - vel) * (vel ? 1 - Math.exp(-dt * 2.4) : 1); botao(); if (tHud > 0 && dt) return; tHud = .1; poe(D.vel, String(kmh(vel))); const m = Math.max(0, Math.round(E.x - E.xb)); poe(D.dist, C.dentro ? "No tubo " + virg(C.tuboT) + " s" : "Espuma a " + m + " m"); D.dist.className = C.dentro ? "tubo" : perto > .72 ? "mau" : perto > .4 ? "quase" : ""; const k = lim(C.x / P.L, 0, 1) * 100; D.feito.style.width = D.eu.style.left = k.toFixed(1) + "%"; placar(); if (modo === "corre") avisaTubo();
  }
  /* O botão diz a manobra que faz agora, e o anel à volta quanto ela vale; sem manobra, diz o que falta. */
  function botao() {
    const q = C.mt > 0 ? C.man : B.qual(C), a = C.mt > 0 ? 0 : q === "giro" || q === "cavada" ? 1 : q ? B.balanco(C) : 0, n = q ? a > .62 ? "cheio" : "pronto" : "vazio"; if (D.mao.dataset.v !== n) D.mao.dataset.v = n; D.mao.classList.toggle("faz", C.mt > 0);
    poe(D.manobra, q ? NOMES[q] : C.voa ? "No ar" : C.dentro ? "No tubo" : C.f < .5 && C.uq < .05 * P.V || C.uq > 0 && C.f < .75 ? "Sobe" : "Desce"); const v = Math.round(a * 50) / 50; if (D.mao._a !== v) { D.mao._a = v; D.mao.style.setProperty("--a", v); }
  }
  /* Um tubo a chegar: diz-se a tempo de travar. E, a quem ainda está a aprender, como se foge e porque é que o botão não fez nada. */
  function avisaTubo() {
    let t = ""; const d = (C.x - C.xb) / P.H, vem = P.secoes.some(q => q.tubo > .6 && C.xb > q.a - .9 * P.H && C.xb < q.b - 1.3 * P.H);
    if (C.dentro) t = B.em(P.tubo, C.xb + .8 * P.H) < .5 ? "Sai do tubo! Para a " + lado(1) : ""; else if (vem) t = d > .15 ? "Tubo! Trava para a " + lado(-1) : ""; else if (d < .35 && M.vezes < 9) t = "Foge da espuma, para a " + lado(1); else if (falhou > 0) t = "Falta balanço: desce primeiro"; poe(D.aviso, t);
  }

  /* As imagens aparecem a intervalos certos, mas a hora que o navegador dá a cada uma anda uns milésimos para trás e para a frente. Usa-se o intervalo do ecrã, contado pela média, e a diferença acerta-se aos poucos. */
  let per = 1 / 60, falta = 0, nA = 1, fora = 0;
  function compasso(cru) {
    if (cru > .09) { falta = 0; return Math.min(cru, .1); } const n = Math.max(1, Math.round(cru / per)), d = cru / n - per, certo = Math.abs(d) < per * .3; fora = certo && (n < 2 || n !== nA) ? 0 : fora + 1; nA = n; if (fora > 3 && cru > .004) { per = cru; fora = 0; return cru; }
    if (!certo) return cru; per += d * .06; falta += cru - n * per; const q = lim(falta * .08, -per * .1, per * .1); falta -= q; return n * per + q;
  }
  function ouve(dt) { if (sm) sm.anda({ perto: C.dentro ? 1 : lim(1 - (C.x - C.xb) / (2.2 * P.H), .05, 1), v: lim(C.v / (1.9 * P.c), 0, 1), vira: Math.abs(C.vira), tubo: C.dentro ? 1 : 0, ar: C.voa > 0, H: P.H, lado: (P.espelho ? .5 : -.5) * lim((C.x - C.xb) / P.H, 0, 1) }, dt); }
  function quadro(agora) {
    if (fim) return; raf = requestAnimationFrame(quadro); const cru = (agora - ult) / 1000; ult = agora; if (!(cru > 0) || document.hidden) return; let dt = compasso(cru); gp = comandoDeJogo();
    if (modo === "menu" || modo === "fim" && R.classList.contains("resultado")) { if (modal.isOpen || (pintado && !motion())) return; espera += dt; if (espera < .031) return; dt = espera; espera = 0; correDemo(dt); return; }
    if (modo === "fim") { /* acabou: ou cai, com a espuma por cima, ou passa a crista de braços no ar */
      tq += dt; if (C.completa) { sobra += dt; while (sobra >= DT) { copia(A, C); C.fim = false; C.s = C.x - C.xb; B.passo(C, B.comando(tq > .5 ? .35 : 0, false)); sobra -= DT; } C.pts = res.pts; desenha(dt, sobra / DT, { festa: 1 }); } else { C.xb += .45 * P.V * dt; copia(A, C); desenha(dt, 1, { caiu: true, tq }); } ouve(dt); if ((tFim -= dt) <= 0) mostraFim(); return;
    }
    if (modo === "retoma") { tRet -= dt; const n = Math.ceil(tRet / .5); if (n !== contou) { contou = n; conta(n > 0 ? String(n) : ""); if (sm && n > 0) sm.apito(520, .08, .1); } if (tRet <= 0) { poeModo("corre"); if (sm && settings.sound) sm.volume(true); } return; }
    if (!aCorrer()) return; adapta(cru); if (falhou > 0) falhou -= dt; if (modo === "corre") ensina(dt); if (tDica > 0 && (tDica -= dt) <= 0) { tDica = 0; dica(); }
    if (modo === "partida") { /* a reboque da mota, até à crista */
      tPart += dt; const falta = espera0 - tPart, n = Math.ceil(falta); if (n !== contou && n > 0 && n < 4) { contou = n; conta(String(n)); if (sm) sm.apito(660, .1, .05); }
      if (falta > 0) { const x = -.42 * P.V * falta; C.t = 0; copia(A, C); entre(E, A, C, 1); E.x = C.x + x; E.xb = C.xb + x; E.t = 0; E.vira = 0; estado(E, { reb: falta, sobe: B.subida(0) }); s.desenha(E, dt, null, "jogo"); poe(D.vel, String(kmh(Math.hypot(.42 * P.V, P.c) * (.55 + .45 * lim(tPart / espera0, 0, 1))))); vel = 0; ouve(dt); return; }
      log = []; sobra = 0; poeModo("corre"); conta("Larga!"); if (sm) sm.apito(990, .3, .07);
    }
    sobra += dt; let n = 0; while (sobra >= DT && n < 7 && modo === "corre") { umPasso(); sobra -= DT; n++; } if (sobra >= DT) sobra = 0; if (modo !== "corre") return; if (D.conta.firstChild && C.t > 1) conta(""); desenha(dt, sobra / DT); ouve(dt);
  }

  /* ---------- Menu, pausa e resultado: o mesmo painel ---------- */
  const bt = (t, f, c, i) => { const b = el("button", { type: "button", class: "btn " + (c || "") }, (i || "") + "<span>" + t + "</span>"); b.onclick = f; D.acoes.appendChild(b); };
  const dizDuelo = () => entregue ? "O duelo com " + duelo.n + " está entregue. Agora é só para ti." : (duelo.espera ? "Duelo com " + duelo.n + ", que ainda não jogou." : "Duelo com " + duelo.n + ": " + fmtNum(duelo.s) + " pontos.") + " Conta a primeira onda em que fizeres pontos.", tubos = p => p.secoes.filter(q => q.tubo > .6).length;
  function painel() {
    const p = modo === "pausa", f = modo === "fim", m = N.melhor; D.acoes.innerHTML = ""; D.res.innerHTML = ""; D.res.hidden = !f; ondas(!p && !f && !duelo);
    if (f) resultado(); else { poe(D.capa, p ? "Em pausa" : duelo ? P.nome : "Onda gigante"); poe(D.sub, p ? P.nome + ", " + fmtNum(Math.round(C.pts)) + " pontos" : duelo ? dizDuelo() : P.nome); poe(D.dados, p ? "" : P.H + " metros, abre para a " + (P.espelho ? "direita" : "esquerda") + ", " + tubos(P) + " tubos."); }
    poe(D.perg, "Pontos a bater"); const l = P.casa.map(k => ({ id: k.id, nome: k.nome, pts: k.pts, m: k.medalha })); if (duelo && !duelo.espera) l.push({ id: "amigo", nome: duelo.n, pts: duelo.s }); l.push({ id: "eu", nome: settings.name || "Tu", pts: m ? m.pts : 0 }); l.sort((a, b) => b.pts - a.pts || (a.id === "eu" ? 1 : -1)); D.tabela.innerHTML = l.map(x => '<li class="' + x.id + '"><i' + (x.m ? ' role="img" aria-label="' + x.m + '"' : "") + "></i><b>" + esc(x.nome) + "</b><span>" + (x.pts ? fmtNum(x.pts) : "por fazer") + "</span></li>").join("");
    if (p) { bt("Continuar", continua, "primary"); bt("Recomeçar", parte, "", ICO.outra); bt("Opções", opcoes, "", ICO.opcoes); bt("Terminar", menu, "", ui.ICON.flag); }
    else if (f) { bt("Outra vez", parte, "primary", ICO.outra); const o = ONDAS[(ONDAS.findIndex(t => t.id === id) + 1) % ONDAS.length]; if (!duelo) bt(o.label, () => mudaOnda(o.id), "", ICO.segue); bt("Menu", menu, "", ui.ICON.flag); if (N.melhor) bt("Partilhar", partilha, "", ui.ICON.share); if (!duelo && refs.eu) bt("Desafiar", desafia, "", ICO.desafia); }
    else { bt("Surfar", parte, "primary"); bt("Opções", opcoes, "", ICO.opcoes); if (m) bt("Partilhar", partilha, "", ui.ICON.share); if (refs.eu && !duelo) bt("Desafiar", desafia, "", ICO.desafia); }
    D.acoes.dataset.n = D.acoes.children.length - 1;
  }
  function resultado() {
    const r = res, prox = P.casa.find(k => r.pts < k.pts); poe(D.capa, fmtNum(r.pts)); poe(D.sub, r.ganhou ? "Medalha de " + r.ganhou.medalha.toLowerCase() + ". Passaste " + r.ganhou.nome + "." : r.melhor && r.antes ? "É a tua melhor onda aqui, por " + fmtNum(r.pts - r.antes) + "." : r.completa ? "Onda inteira, do princípio ao fim." : PORQUE[r.caiu]);
    poe(D.dados, prox ? "Para " + prox.medalha.toLowerCase() + ", faltam " + fmtNum(prox.pts - r.pts) + " pontos." : "Mais pontos do que toda a casa."); const l = [["Manobras", r.manobras], ["Melhor tubo", r.tubo ? virg(r.tubo) + " s" : "nenhum"], ["Velocidade", kmh(r.vmax) + " km/h"], ["Parede", virg(r.alta) + " m"]]; if (r.bonus) l.push(["Onda inteira", "+" + fmtNum(r.bonus)]); D.res.innerHTML = "<dl>" + l.map(([a, b]) => "<div><dt>" + a + "</dt><dd>" + b + "</dd></div>").join("") + "</dl>";
  }
  /* As ondas: a altura de cada uma, desenhada à escala, e a medalha que lá se tem. */
  function ondas(ver) {
    D.ondas.hidden = !ver; if (!ver) return; D.ondas.innerHTML = "";
    for (const x of ONDAS) { const v = CASA.find(k => k.medalha === M.ondas[x.id].medalha), h = 8 + x.H * 1.05, b = el("button", { type: "button", role: "radio", "aria-checked": String(x.id === id), "aria-label": x.nome + ", " + x.H + " metros" + (v ? ", medalha de " + v.medalha.toLowerCase() : ""), "data-onda": x.id }, '<svg viewBox="0 0 60 44" aria-hidden="true"><path d="M2 42C18 42 24 ' + (42 - h * .5) + " 30 " + (42 - h * .8) + "C35 " + (42 - h * 1.05) + " 46 " + (42 - h * 1.1) + " 50 " + (42 - h * .72) + "C46 " + (42 - h * .8) + " 41 " + (42 - h * .62) + " 42 " + (42 - h * .35) + 'C43 38 50 42 58 42Z"/></svg><span>' + x.label + "</span><small>" + x.H + " m</small>" + (v ? '<i class="' + v.id + '"></i>' : "")); b.onclick = () => { if (x.id !== id) { sound.tap(); mudaOnda(x.id); } }; D.ondas.appendChild(b); }
  }
  function opcoes() {
    const c = el("div", { class: "og-opc" }), linha = (t, k, itens, sub) => { const f = el("div", { class: "field col" }, '<span class="lbl">' + t + "<small></small></span>"), n = f.querySelector("small"), dizer = v => { n.textContent = typeof sub === "object" ? sub[v] || "" : sub || ""; n.hidden = !n.textContent; }; f.appendChild(ui.seg(itens.map(([i, label]) => ({ id: i, label })), opc[k], v => { opc[k] = v; mudou = true; guarda(); poeOpc(); dizer(v); }, t)); dizer(opc[k]); c.appendChild(f); };
    linha("Resposta", "resposta", [["suave", "Suave"], ["normal", "Normal"], ["direta", "Direta"]], "Quanto é preciso mexer o joystick."); linha("Lado do joystick", "mao", [["esquerda", "Esquerdo"], ["direita", "Direito"]], "O botão das manobras fica do outro lado."); linha("A tua melhor onda", "fantasma", [[true, "Mostrar"], [false, "Esconder"]], "Um surfista cor-de-rosa faz a onda contigo.");
    const f = el("div", { class: "field" }, '<span class="lbl" id="og-som">Sons</span>'), b = el("button", { class: "switch", role: "switch", "aria-checked": String(!!settings.sound), "aria-labelledby": "og-som" }); b.onclick = () => { const v = !settings.sound; setSetting("sound", v); b.setAttribute("aria-checked", String(v)); if (v) sound.place(); }; f.appendChild(b); c.appendChild(f);
    modal.open({ title: "Opções", body: c, actions: [{ label: "Pronto", primary: true }], onClose() { if (modo === "menu" || modo === "pausa") painel(); } });
  }
  function partilha() {
    const m = N.melhor; if (!m) return; const seg = P.casa.find(k => m.pts < k.pts), l = [N.medalha ? "Medalha: " + N.medalha.toLowerCase() : "Ondas de " + P.H + " metros", N.tubo ? "Melhor tubo: " + virg(N.tubo) + " s" : "Ainda sem tubos", seg ? "A " + fmtNum(seg.pts - m.pts) + " pontos de " + seg.nome : "Mais pontos do que toda a casa"];
    Sala.share({ title: "Onda gigante", sub: P.nome, big: fmtNum(m.pts), unit: "pontos", lines: l, text: "Onda gigante · " + P.nome + "\nA minha melhor onda: " + fmtNum(m.pts) + " pontos\n" + l[0] + "\nFazes melhor?\n" + Sala.SITE });
  }

  /* ---------- Carregar ---------- */
  const txC = D.carrega.querySelector("p");
  async function monta(t) {
    escolhe(t); const passo = async x => { poe(txC, x); await quadroNovo(); if (!vivo()) { fim = true; throw new Error("saiu"); } }; await passo("A ver o mar"); if (!s) s = await cena(D.tela); await passo("À espera da onda: " + P.nome); await s.poe(id); if (!vivo()) { fim = true; throw new Error("saiu"); } if (!refs.eu) refs.eu = minha(); chamaAmigo(); if (!duelo && M.onda !== t) { M.onda = t; guarda(); }
  }
  async function mudaOnda(t) {
    const antes = id; seguidas = 0; R.classList.remove("resultado"); if (sm) sm.volume(false); poeModo("carrega"); D.carrega.classList.remove("sai"); await new Promise(r => setTimeout(r, motion() ? 200 : 0));
    try { await monta(t); } catch (e) { if (fim) return; console.error(e); toast("Não foi possível abrir esta onda.", 4000); try { await monta(antes); } catch (x) { return; } }
    if (fim) return; tamanho(); menu(); D.carrega.classList.add("sai"); ult = performance.now(); const b = D.ondas.querySelector("[aria-checked=true]"); if (b && R.dataset.via === "teclas") b.focus();
  }
  try {
    if (document.fonts) await Promise.race([Promise.all(["800 40px Jost", "600 20px Jost", "400 40px Cartaz"].map(f => document.fonts.load(f, "Onda 1"))), new Promise(r => setTimeout(r, 1500))]).catch(() => 0);
    await monta(id); tamanho();
  } catch (e) {
    if (s) try { s.fecha(); } catch (x) {}
    const arruma = () => { fim = true; R.remove(); if (!document.querySelector(".og")) raiz.classList.remove("og-cheio", "og-corre"); }; if (fim) { arruma(); return null; } /* saiu-se antes de acabar de carregar */
    fim = true; console.error(e); D.carrega.querySelector("div").innerHTML = "<h3>Onda gigante</h3><p>" + (navigator.onLine === false ? "Falta a internet para abrir a Onda gigante pela primeira vez." : "Este aparelho não conseguiu abrir o jogo em 3D. Fecha outras aplicações e tenta outra vez.") + "</p>"; return { fecha: arruma, pausa() {} };
  }

  /* ---------- Ligações ---------- */
  R.addEventListener("click", e => { if (e.target.closest("[data-a=pausa]")) pausa(); });
  const escondido = () => { if (document.hidden) { pausa(); entrega(); if (sm) sm.volume(false); } else ult = performance.now(); }, ligouComando = () => { comandoJogo = true; }, perdeu = e => { e.preventDefault(); pausa(); toast("O 3D parou. Sai do jogo e volta a entrar.", 6000); };
  addEventListener("keydown", tecla, true); addEventListener("keyup", tecla, true); addEventListener("blur", pausa); document.addEventListener("visibilitychange", escondido); addEventListener("gamepadconnected", ligouComando); D.tela.addEventListener("webglcontextlost", perdeu);
  let tRes = 0; vigia = new ResizeObserver(() => { cancelAnimationFrame(tRes); tRes = requestAnimationFrame(() => { if (!fim) tamanho(); }); }); vigia.observe(R);
  menu(); D.carrega.classList.add("sai"); M.escala = Math.min(1, M.escala * 1.06); ult = performance.now(); raf = requestAnimationFrame(quadro);
  return {
    pausa,
    fecha() {
      if (fim) return; entrega(); fim = true; cancelAnimationFrame(raf); if (vigia) vigia.disconnect(); removeEventListener("keydown", tecla, true); removeEventListener("keyup", tecla, true); removeEventListener("blur", pausa); document.removeEventListener("visibilitychange", escondido); removeEventListener("gamepadconnected", ligouComando); D.tela.removeEventListener("webglcontextlost", perdeu); poeModo("fora"); if (sm) sm.fecha(); s.fecha(); R.remove(); raiz.classList.remove("og-cheio", "og-corre");
    },
    /* para os testes: o estado e um piloto automático que anda n passos de uma vez */
    _: { get C() { return C; }, get modo() { return modo; }, get som() { return sm; }, M, opc, s, get N() { return N; }, get refs() { return refs; }, get P() { return P; }, get onda() { return id; }, get res() { return res; }, get fan() { return fan; }, mudaOnda, parte, menu, mostraFim, usa(o) { Object.assign(opc, o); poeOpc(); solta(); }, pede: () => Object.assign({}, comandos()), carrega, para() { cancelAnimationFrame(raf); }, quadro(ms) { ult = performance.now() - ms; cancelAnimationFrame(raf); quadro(performance.now()); cancelAnimationFrame(raf); },
      avanca(n, arte) { auto = arte; if (modo === "partida") { log = []; C = B.partida(); copia(A, C); poeModo("corre"); conta(""); } for (let j = 0; j < n && modo === "corre"; j++) umPasso(); if (modo === "corre") desenha(0, 1); } }
  };
}
