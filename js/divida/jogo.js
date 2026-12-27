/* Dívida — o jogo: conduzir por Delães, as entregas, as conversas, os biscates, os comandos e os mostradores.
   As contas (carro, trânsito, perseguição, missões) estão em js/logic/divida.js, a história em historia.js e o desenho em cena.js. */
import "../data/delaes.js";
import "../logic/divida.js";
import { cena } from "./cena.js";
import { som, caixa } from "./som.js";
import { DIVIDA, QUEM, SITIOS, MISSOES, FINAIS, CONVERSA, RETRATO } from "./historia.js";

const B = SalaLogica.divida, { DT } = B, { el, esc, store, settings, setSetting, toast, modal, ui, vibrate, motion, sound } = Sala;
const lim = (v, a, b) => v < a ? a : v > b ? b : v, umDe = l => l[Math.floor(Math.random() * l.length)], euros = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + "\u00a0€", relogio = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
/* As opções e o que cada uma aceita; a primeira é a de origem. */
const OPCOES = { volante: ["polegar", "botoes"], resposta: ["normal", "suave", "direta"], mao: ["esquerda", "direita"], motor: ["normal", "baixo", "sem"], musica: [true, false], transito: [true, false] }, MOTOR = { normal: 1, baixo: .45, sem: 0 };
const ICO = {
  pausa: '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>', opcoes: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>',
  volta: '<svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2.2-5.1"/><path d="M4 4v4.5h4.5"/></svg>', carro: '<svg viewBox="0 0 24 24"><path d="M3 16v-3l2-1 2-5h9l3 5 2 1v3z"/><circle cx="7.5" cy="16.500" r="1.800"/><circle cx="16.500" cy="16.500" r="1.800"/></svg>', visto: '<svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>'
};

/* Um ecrã de jogo dentro de sitio. G vem do js/games/divida.js. Devolve { fecha, pausa }. */
export async function abre(sitio, G) {
  const { ID, vivo } = G, S = Object.assign({}, store.get(ID, {})), opc = {}, guarda = () => { S.opc = opc; store.set(ID, S); };
  /* O que está guardado pode vir de uma importação: só se aproveita o que faz sentido. */
  for (const k in OPCOES) opc[k] = S.opc && OPCOES[k].includes(S.opc[k]) ? S.opc[k] : OPCOES[k][0]; S.vezes = Math.max(0, +S.vezes || 0); if (!(S.escala > .5 && S.escala <= 1)) S.escala = 1; S.aberto = lim(Math.floor(+S.aberto) || 0, 0, MISSOES.length); S.euros = Math.max(0, Math.min(1e6, Math.round(+S.euros) || 0)); if (!S.ruas || typeof S.ruas !== "object" || Array.isArray(S.ruas)) S.ruas = {};
  const raiz = document.documentElement, R = el("div", { class: "dda" }, `
    <canvas class="dda-tela" role="img" aria-label="As ruas de Delães, de noite, vistas de trás do carro"></canvas>
    <div class="dda-toque" aria-hidden="true"><div class="dda-leme"><i></i></div><div class="dda-setas"><b class="e"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></b><b class="d"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></b></div><div class="dda-pedal trava"><span>Travão</span></div><div class="dda-pedal acel"><span>Acelerador</span></div><div class="dda-mao"><span>Travão de&nbsp;mão</span></div></div>
    <div class="dda-hud"><div class="dda-mapa" aria-hidden="true"><canvas></canvas><b>0</b><small>km/h</small></div><div class="dda-obj"><p></p><small></small><div class="dda-carga"><span>Caixa</span><u><i></i></u></div><b class="dda-tempo"></b></div><p class="dda-dica"></p><div class="dda-rua" aria-hidden="true"><b></b><small></small></div><div class="dda-radio"><i></i><p></p></div></div>
    <button class="btn dda-biscate" type="button" data-a="aceita"></button><button class="btn dda-repor" type="button" data-a="repor">Voltar à estrada</button>
    <button class="icon-btn dda-pausa" type="button" data-a="pausa" aria-label="Pausa">${ICO.pausa}</button>
    <button class="dda-fala" type="button" data-a="segue"><i></i><span><b></b><em aria-live="polite"></em></span><u aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></u></button>
    <section class="dda-painel" aria-label="Dívida"><div class="dda-capa"><h3></h3><p class="dda-sub"></p><p class="dda-conta"></p></div><div class="dda-lado"><canvas class="dda-planta" role="img"></canvas><p class="dda-ruas"></p><div class="dda-lista"></div><div class="dda-acoes"></div></div></section>
    <div class="dda-carrega"><div><h3>Dívida</h3><canvas></canvas><p role="status">A abrir o mapa</p></div></div><p class="sr" role="status" data-v="fala"></p>`), D = {};
  for (const [k, s] of Object.entries({ tela: ".dda-tela", toque: ".dda-toque", leme: ".dda-leme", setaE: ".dda-setas .e", setaD: ".dda-setas .d", trava: ".dda-pedal.trava", acel: ".dda-pedal.acel", mao: ".dda-mao", mapa: ".dda-mapa canvas", vel: ".dda-mapa b", obj: ".dda-obj p", sub: ".dda-obj small", caixa: ".dda-obj", carga: ".dda-carga", cargaI: ".dda-carga i", cargaT: ".dda-carga span", tempo: ".dda-tempo", dica: ".dda-dica", rua: ".dda-rua", ruaB: ".dda-rua b", ruaS: ".dda-rua small", radio: ".dda-radio", radioI: ".dda-radio i", radioP: ".dda-radio p", biscate: ".dda-biscate", repor: ".dda-repor", fala: ".dda-fala", falaI: ".dda-fala i", falaB: ".dda-fala b", falaT: ".dda-fala em", capa: ".dda-capa h3", capaS: ".dda-sub", conta: ".dda-conta", planta: ".dda-planta", ruas: ".dda-ruas", lista: ".dda-lista", acoes: ".dda-acoes", carrega: ".dda-carrega", sr: "[data-v=fala]" })) D[k] = R.querySelector(s);
  const poe = (n, v) => { if (n._t !== v) { n._t = v; n.textContent = v; } }, liga = (n, c, v) => { if (n["_" + c] !== v) { n["_" + c] = v; n.classList.toggle(c, v); } }; /* só mexe na página quando muda */
  let fim = false, modo = "", s = null, sm = null, raf = 0, ult = 0, luzAtiva = null, vigia = null; const cx = caixa(); sitio.appendChild(R); raiz.classList.add("dda-cheio");
  const aCorrer = () => modo === "corre";
  function poeModo(m) { modo = m; R.dataset.modo = m; raiz.classList.toggle("dda-corre", m === "corre" || m === "fala"); acorda(m === "corre" || m === "fala"); }
  const poeOpc = () => { R.dataset.volante = opc.volante; R.dataset.mao = opc.mao; };
  /* O ecrã não se apaga a meio de uma entrega. */
  async function acorda(on) { try { if (on && !luzAtiva && navigator.wakeLock) { luzAtiva = await navigator.wakeLock.request("screen"); if (modo !== "corre" && modo !== "fala") acorda(false); } else if (!on && luzAtiva) { const l = luzAtiva; luzAtiva = null; await l.release(); } } catch (e) { luzAtiva = null; } }
  poeModo("carrega"); poeOpc(); const quadroNovo = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

  let M = null, C = null, nomesRuas = null; const A = {}, E = {};
  const pagas = n => MISSOES.slice(0, n).reduce((t, m) => t + m.paga, 0), falta = () => Math.max(0, DIVIDA - pagas(S.aberto) - S.euros), sabidas = () => M.contam.filter(n => S.ruas[n]).length;

  /* ---------- Sítios ----------
     Quem espera por uma entrega está na berma, virado para a estrada; o carro para na faixa ao lado, fora do meio da rua. */
  const berma = {}; function beira(x, z) {
    const m = B.rua(x, z, 60, 4), p = {}; let bom = null; for (const ds of [0, 5, -5, 10, -10, 16, -16]) for (const l of [1, -1]) { if (bom) break; B.em(m.r, m.s + ds, p); const fora = m.r.l / 2 + 1.5, X = p.x - p.tz * fora * l, Z = p.z + p.tx * fora * l; let livre = true; M.gp.perto(X, Z, 1.4, g => { const dx = g.x1 - g.x0, dz = g.z1 - g.z0, t = lim(((X - g.x0) * dx + (Z - g.z0) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(X - g.x0 - dx * t, Z - g.z0 - dz * t) < 1.2) livre = false; }); M.ga.perto(X, Z, 2, t => { if (Math.hypot(X - t[0], Z - t[1]) < 1.6) livre = false; }); for (const c of s.V.candeeiros) if (Math.hypot(X - c.x, Z - c.z) < 1.8) livre = false; if (!livre || M.casas.some(c => Math.abs(c.P[0] - X) < 60 && B.dentro(c.P, X, Z))) continue; const d = Math.max(.2, m.r.l / 2 - 1.2); bom = { x: p.x - p.tz * d * l, z: p.z + p.tx * d * l, px: X, pz: Z, ph: Math.atan2(p.z - Z, p.x - X), h: Math.atan2(p.tz * l, p.tx * l) }; }
    return bom || { x, z, px: x + 3, pz: z, ph: Math.PI, h: 0 };
  }
  const partida = () => { const b = berma.casa; C = B.carro(b.x - Math.cos(b.h) * 6, b.z - Math.sin(b.h) * 6, b.h); copia(); cx.poe(); };
  function copia() { A.x = C.x; A.z = C.z; A.h = C.h; A.y = C.y; }

  /* ---------- Tamanho e resolução ---------- */
  let larg = 1, alto = 1, dm = 1; const re = { soma: 0, n: 0, lentas: 0, antes: 0, mexeu: false, falhas: 0, fixa: false, espera: 2 };
  function dpr() { const d = Math.min(devicePixelRatio || 1, 2), teto = Math.sqrt(1.9e6 / (larg * alto)); return Math.max(.6, Math.min(d, teto) * S.escala); }
  function tamanho() {
    larg = R.clientWidth || innerWidth; alto = R.clientHeight || innerHeight; const pe = alto > larg; R.dataset.lado = pe ? "alto" : "largo"; s.tamanho(larg, alto, dpr());
    /* No iPhone, a aplicação instalada pode ficar mais curta do que o ecrã (falha do sistema, WebKit 313800): sobra em baixo uma faixa onde só se consegue dar cor. */
    const f = pe && navigator.standalone === true ? screen.height - alto : 0; R.classList.toggle("curto", f > 20 && f < 110); dm = Math.min(2, devicePixelRatio || 1); const q = D.mapa.clientWidth || 100; D.mapa.width = D.mapa.height = Math.round(q * dm); enquadra(); if (modo === "menu" || modo === "pausa" || modo === "fim") planta(); if (modo === "pausa" || modo === "fim") desenha(0);
  }
  const enquadra = () => { const pe = alto > larg; if (modo === "corre") return s.desvia(0, pe ? .06 : 0); if (modo === "fala") return s.desvia(0, pe ? .10 : .08); if (pe) return s.desvia(0, .20); s.desvia(R.querySelector(".dda-lado").offsetWidth / larg / 2, 0); };
  /* Se o aparelho não aguenta, desenha com menos pontos; se isso não ajudar, o limite é outro (poupança de bateria) e volta atrás. */
  function adapta(dt) {
    if (dt >= .1) { if (++re.lentas > 12 && S.escala > .56) { re.lentas = 0; S.escala = .55; s.longe(430); s.tamanho(larg, alto, dpr()); guarda(); } return; } re.lentas = 0; re.soma += dt; if (++re.n < 50) return; const m = re.soma / re.n * 1000; re.soma = re.n = 0; if (re.espera > 0) { re.espera--; return; } if (re.fixa || m < 18.9) { re.mexeu = false; return; }
    if (re.mexeu && m > re.antes * .94 && ++re.falhas > 1) { re.fixa = true; S.escala = Math.min(1, S.escala / .72); s.tamanho(larg, alto, dpr()); guarda(); return; }
    if (S.escala > .56) { re.antes = m; re.mexeu = true; re.espera = 1; S.escala = Math.max(.55, S.escala * .85); s.longe(S.escala < .8 ? 480 : 620); s.tamanho(larg, alto, dpr()); guarda(); }
  }

  /* ---------- Mapas ----------
     As ruas desenham-se uma vez, em grande; o mapa redondo recorta o bocado à volta do carro e roda-o para a frente ficar para cima. */
  let folha = null; const K = .8;
  function fazFolha() { folha = document.createElement("canvas"); const w = (M.NX - 1) * M.P, h = (M.NZ - 1) * M.P; folha.width = w * K; folha.height = h * K; const x = folha.getContext("2d"); x.scale(K, K); x.translate(-M.x0, -M.z0); x.fillStyle = "rgba(255,255,255,.13)"; for (const c of M.casas) { x.beginPath(); linhaDe(x, c.P); x.fill(); } x.lineCap = x.lineJoin = "round"; for (const r of M.rio) { x.strokeStyle = "#2C5670"; x.lineWidth = 26; x.beginPath(); linhaDe(x, r.P); x.stroke(); } for (const [ate, cor, w] of [[6, "rgba(190,196,210,.35)", 5], [4, "#8C93A3", 8], [1, "#D9DCE4", 11]]) for (const r of M.ruas) if (r.c <= ate && r.c > (ate === 6 ? 3 : ate === 4 ? 1 : -1)) { x.strokeStyle = cor; x.lineWidth = w; x.beginPath(); linhaDe(x, r.P); x.stroke(); } }
  const linhaDe = (x, P) => { for (let i = 0; i < P.length; i += 2) i ? x.lineTo(P[i], P[i + 1]) : x.moveTo(P[0], P[1]); };
  let rota = null, tRota = 0; const alvoDe = () => ms && ms.passo && ms.passo.t === "vai" ? ms.passo : null;
  function mini() {
    const x = D.mapa.getContext("2d"), n = D.mapa.width, e = n / 240, seno = Math.sin(-E.h - Math.PI / 2), cos = Math.cos(-E.h - Math.PI / 2); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, n, n); x.save(); x.beginPath(); x.arc(n / 2, n / 2, n / 2, 0, 7); x.clip(); x.fillStyle = "#12151C"; x.fillRect(0, 0, n, n); x.translate(n / 2, n * .62); x.rotate(-E.h - Math.PI / 2); x.scale(e, e); x.translate(-E.x, -E.z);
    x.drawImage(folha, M.x0, M.z0, folha.width / K, folha.height / K); if (rota) { x.strokeStyle = "#F2B53A"; x.lineWidth = 11; x.lineJoin = x.lineCap = "round"; x.beginPath(); rota.P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); } x.restore();
    const ponto = (X, Z, cor, r) => { const dx = (X - E.x) * e, dz = (Z - E.z) * e; let u = dx * cos - dz * seno + n / 2, v = dx * seno + dz * cos + n * .62; const a = u - n / 2, b = v - n / 2, l = Math.hypot(a, b), m = n / 2 - r * dm - 2; if (l > m) { u = n / 2 + a / l * m; v = n / 2 + b / l * m; } x.beginPath(); x.arc(u, v, r * dm, 0, 7); x.fillStyle = cor; x.fill(); x.lineWidth = 1.5 * dm; x.strokeStyle = "#0B0D12"; x.stroke(); };
    const a = alvoDe(); if (a) ponto(a.x, a.z, "#F2B53A", 6); else if (berma.nelinho) ponto(berma.nelinho.x, berma.nelinho.z, "#F08A3C", 4.5); if (mau) ponto(mau.x, mau.z, "#FF4B3A", 5.5); x.save(); x.translate(n / 2, n * .62); x.beginPath(); x.moveTo(0, -8 * dm); x.lineTo(6 * dm, 7 * dm); x.lineTo(0, 3.5 * dm); x.lineTo(-6 * dm, 7 * dm); x.closePath(); x.fillStyle = "#fff"; x.fill(); x.lineWidth = 1.5 * dm; x.strokeStyle = "#0B0D12"; x.stroke(); x.restore();
  }
  /* A freguesia inteira, com as ruas já percorridas a amarelo. */
  function planta(cv = D.planta, feito = 1) {
    const w = cv.clientWidth, h = cv.clientHeight; if (w < 20 || h < 20) return; cv.width = w * dm; cv.height = h * dm; const x = cv.getContext("2d"), L = M.limite; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < L.length; i += 2) { a = Math.min(a, L[i]); b = Math.max(b, L[i]); c = Math.min(c, L[i + 1]); d = Math.max(d, L[i + 1]); } const e = Math.min((w - 12) / (b - a), (h - 12) / (d - c)); x.setTransform(e * dm, 0, 0, e * dm, w * dm / 2 - (a + b) / 2 * e * dm, h * dm / 2 - (c + d) / 2 * e * dm); x.lineJoin = x.lineCap = "round";
    x.beginPath(); linhaDe(x, L); x.closePath(); x.fillStyle = "rgba(246,244,236,.07)"; x.fill(); x.strokeStyle = "rgba(246,244,236,.4)"; x.lineWidth = 1 / e; x.setLineDash([5 / e, 4 / e]); x.stroke(); x.setLineDash([]); const n = Math.floor(M.ruas.length * feito); for (const passa of [0, 1]) for (let i = 0; i < n; i++) { const r = M.ruas[i]; if (r.c > 4 || !(r.den === undefined ? r.den = [0, .5, 1].some(t => { const q = B.em(r, r.L * t, {}); return B.dentro(L, q.x, q.z); }) : r.den)) continue; const k = r.nome && S.ruas[r.nome]; if (+!!k !== passa) continue; x.strokeStyle = k ? "#F2B53A" : "rgba(214,219,230,.62)"; x.lineWidth = (r.c < 2 ? 2.2 : r.c < 3 ? 1.5 : .9) / e; x.beginPath(); linhaDe(x, r.P); x.stroke(); } if (C && modo !== "carrega") { x.beginPath(); x.arc(C.x, C.z, 4.5 / e, 0, 7); x.fillStyle = "#fff"; x.fill(); x.strokeStyle = "#0B0D12"; x.lineWidth = 1.5 / e; x.stroke(); }
  }

  /* ---------- Comandos: polegar ou setas, pedais, teclado e comando de jogos ---------- */
  const leme = { id: null, x: 0, v: 0, v0: 0, y: 0 }, dedos = new Map(), tc = {}; let kv = 0, comandoJogo = false, gA = {}, gp = null;
  const alcance = () => ({ suave: 84, normal: 62, direta: 44 })[opc.resposta] || 62, curva = v => { const a = Math.min(1, Math.abs(v)); return (v < 0 ? -1 : 1) * (a * .55 + a * a * .45); };
  function solta() { leme.id = null; leme.v = 0; dedos.clear(); for (const k in tc) tc[k] = false; kv = 0; pinta(); }
  function pinta() { const z = [...dedos.values()]; for (const [i, n] of [["trava", D.trava], ["acel", D.acel], ["mao", D.mao], ["e", D.setaE], ["d", D.setaD]]) n.classList.toggle("on", z.includes(i)); D.leme.classList.toggle("on", leme.id !== null); D.leme.style.cssText = leme.id === null ? "" : "left:" + leme.x + "px;top:" + leme.y + "px;--k:" + (leme.v0 * 46).toFixed(1) + "px"; }
  /* Carrega-se no que se vê: cada dedo fica com o comando desenhado que tem mais perto. */
  let alvos = []; const PAR = { e: "ed", d: "ed", trava: "p", acel: "p", mao: "p", leme: "l" };
  function olha() { alvos = []; for (const [i, n] of [["leme", D.leme], ["e", D.setaE], ["d", D.setaD], ["trava", D.trava], ["acel", D.acel], ["mao", D.mao]]) { const r = n.getBoundingClientRect(); if (r.width && !(i === "leme" && leme.id !== null)) alvos.push({ id: i, r }); } }
  function alvo(x, y, antes) { let m = null, perto = 1e9; for (const a of alvos) { if (antes && PAR[a.id] !== PAR[antes]) continue; const dx = Math.max(a.r.left - x, x - a.r.right, 0), dy = Math.max(a.r.top - y, y - a.r.bottom, 0); if (a.id === "mao" && Math.hypot(dx, dy) > (antes ? 0 : 12)) continue; const l = a.id === "mao" ? -1 : dx + dy * .01; if (l < perto) { perto = l; m = a; } } return m; }
  function vira(x) { const a = alcance(), d = x - leme.x; if (d > a) leme.x += d - a; else if (d < -a) leme.x += d + a; leme.v0 = lim((x - leme.x) / a, -1, 1); leme.v = curva(leme.v0); }
  D.toque.addEventListener("pointerdown", e => { if (!aCorrer() || e.pointerType === "mouse" && R.dataset.via === "teclas") return; R.dataset.via = "toque"; const x = e.clientX, y = e.clientY; olha(); const a = alvo(x, y); if (!a) return; try { D.toque.setPointerCapture(e.pointerId); } catch (q) {} if (a.id === "leme") Object.assign(leme, { id: e.pointerId, x, y: lim(y, alto * .4, alto - 54), v: 0, v0: 0 }); else dedos.set(e.pointerId, a.id); if (a.id === "mao") vibrate(12); pinta(); });
  D.toque.addEventListener("pointermove", e => { if (e.pointerId === leme.id) { vira(e.clientX); pinta(); return; } const antes = dedos.get(e.pointerId), a = antes && alvo(e.clientX, e.clientY, antes); if (a && a.id !== antes) { dedos.set(e.pointerId, a.id); pinta(); } });
  for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) D.toque.addEventListener(n, e => { if (e.pointerId === leme.id) { leme.id = null; leme.v = 0; } dedos.delete(e.pointerId); pinta(); });
  for (const n of ["touchstart", "touchmove"]) D.toque.addEventListener(n, e => { if (aCorrer()) e.preventDefault(); }, { passive: false }); D.toque.addEventListener("contextmenu", e => e.preventDefault());
  const TECLAS = { ArrowLeft: "e", KeyA: "e", ArrowRight: "d", KeyD: "d", ArrowUp: "acel", KeyW: "acel", ArrowDown: "trava", KeyS: "trava", Space: "mao" };
  function tecla(e) {
    if (modal.isOpen || e.metaKey || e.ctrlKey || e.altKey) return; const on = e.type === "keydown", k = TECLAS[e.code], para = () => { e.preventDefault(); e.stopPropagation(); }; if (k && !on) tc[k] = false;
    if (aCorrer()) { if (k) { R.dataset.via = "teclas"; tc[k] = on; para(); } else if (on && !e.repeat) { const f = { Escape: pausa, KeyP: pausa, KeyE: aceita, Enter: aceita, KeyR: repor }[e.code]; if (f) { para(); f(); } } }
    else if (on && modo === "fala" && ["Space", "Enter", "KeyE", "ArrowRight", "ArrowDown"].includes(e.code)) { para(); if (!e.repeat) segueFala(); } else if (on && modo === "fala" && ["Escape", "KeyP"].includes(e.code)) { para(); pausa(); } else if (on && !e.repeat && modo === "pausa" && ["Escape", "KeyP"].includes(e.code)) { para(); continua(); }
  }
  function comandoDeJogo() {
    if (!comandoJogo || !navigator.getGamepads) return null; let g = null; for (const x of navigator.getGamepads()) if (x && x.connected && x.axes.length) { g = x; break; } if (!g) return null; const b = j => g.buttons[j] ? g.buttons[j].value || +g.buttons[j].pressed : 0, novo = j => { const a = b(j) > .5, r = a && !gA[j]; gA[j] = a; return r; }, x = g.axes[0] || 0, d = b(15) - b(14);
    if (novo(9)) modo === "pausa" ? continua() : pausa(); if (novo(3) && aCorrer()) aceita(); if (novo(0) && !modal.isOpen) { if (modo === "fala") segueFala(); else if (!aCorrer()) { const p = D.acoes.querySelector(".primary"); if (p) p.click(); } } return { v: d ? d : Math.abs(x) > .09 ? curva((x - Math.sign(x) * .09) / .91) : 0, tr: b(6), ac: b(7), mao: Math.max(b(1), b(5)) > .5 };
  }
  function comandos() {
    const z = [...dedos.values()], e = tc.e || z.includes("e"), d = tc.d || z.includes("d"), quer = (d ? 1 : 0) - (e ? 1 : 0), ramp = (quer && quer * kv >= 0 ? lim(7 - C.v * .12, 3, 7) : 12) * DT; kv += lim(quer - kv, -ramp, ramp); let vol = curva(kv) * (1 - .35 * lim((C.v - 12) / 18, 0, 1)), tr = tc.trava || z.includes("trava") ? 1 : 0, ac = tc.acel || z.includes("acel") ? 1 : 0, mao = !!(tc.mao || z.includes("mao")); if (leme.id !== null) vol = leme.v; if (gp) { if (Math.abs(gp.v) > .02) vol = gp.v; tr = Math.max(tr, gp.tr); ac = Math.max(ac, gp.ac); mao = mao || gp.mao; }
    /* Quem não está a virar quer ir a direito: o carro alinha-se com a rua, tão ao de leve que não faz curvas por ninguém. */
    if (Math.abs(vol) < .12 && C.v > 6 && !mao && !C.rr) { const q = B.rua(C.x, C.z, 10, 3); if (q && q.fora < 0) { let a = B.giro(Math.atan2(q.tz, q.tx) - C.h); if (Math.abs(a) > Math.PI / 2) a = B.giro(a + Math.PI); if (Math.abs(a) < .3) vol += lim(a * 1.1, -.12, .12) * (1 - Math.abs(vol) / .12); } }
    return { vol, ac, tr, mao };
  }

  /* ---------- O mundo a andar ---------- */
  let tr = null, mau = null, ms = null, livre = true, cp = null, sobra = 0, fixa = null, tHud = 0, tRua = 0, tNome = 0, ultRua = "", radio = [], tRadio = 0, tFora = 0, tBate = 0, tDica = 0, tBisc = 0, oferta = null, tOferta = 0, tNel = 0, tLim = 0, tDono = 0, autom = null;
  const gente = []; /* quem está na rua neste momento: { q, x, z, h } */
  const fazSom = () => { const a = Sala.audio && Sala.audio(); if (a && !sm) { try { sm = som(a); sm.musica(+opc.musica); } catch (e) { sm = null; } } return a ? sm : null; }, ligaSom = () => { const x = fazSom(); if (sm) sm.volume(!!x); };
  function povo(...extra) { const l = [], poeG = (q, b) => { if (b && !l.some(g => g.q === q)) l.push({ q, x: b.px, z: b.pz, h: b.ph }); }; for (const [q, onde] of extra) poeG(q, berma[onde]); poeG("nelinho", berma.nelinho); gente.length = 0; gente.push(...l); s.pessoas(l); }
  function poeTransito() { tr = B.transito(opc.transito ? 11 : 0, Date.now() & 65535); if (opc.transito) tr.enche(C); }
  function umPasso() {
    A.x = C.x; A.z = C.z; A.h = C.h; A.y = C.y; for (const t of tr.L) { t.ax = t.x; t.az = t.z; t.ah = t.h; t.ay = t.y; } if (mau) { mau.ax = mau.x; mau.az = mau.z; mau.ah = mau.h; mau.ay = mau.y; } C.limite = 0;
    B.passo(C, autom ? autom() : comandos()); const forte0 = C.bate; if (mau) { const m = mau.pensa(C, DT); B.passo(mau, m); B.encontro(C, mau, 1, 1.25); } tr.anda(DT, C, mau ? [C, mau] : [C]); for (const g of gente) if (Math.hypot(g.x - C.x, g.z - C.z) < 4) { const o = { x: g.x, z: g.z, h: g.h, vx: 0, vz: 0, r: 0 }, d = C.dano; B.encontro(C, o, 1, 400); C.dano = d; }
    if (C.limite && tLim <= 0) { tLim = 6; dizRadio("narra", "Daqui para a frente já não é Delães. Dá a volta."); }
    if (C.bate > 1.5 && tBate <= 0) { tBate = .22; if (sm) sm.pancada(C.bate); if (C.bate > 5) vibrate(35); s.faiscas(C.bx, C.bz, C.y, C.bate); } tBate -= DT; if (ms) { B.andaMissao(ms, C, DT, mau); if (ms.estado !== "corre" || ms.novo) mudaPasso(); }
  }
  /* o que se desenha está entre os dois últimos passos, para andar liso em qualquer ecrã */
  const entre = (o, d, f) => { d = d || Object.create(o); const ax = o === C ? A.x : o.ax, az = o === C ? A.z : o.az, ah = o === C ? A.h : o.ah, ay = o === C ? A.y : o.ay; if (ax === undefined) { d.x = o.x; d.z = o.z; d.h = o.h; d.y = o.y; } else { d.x = ax + (o.x - ax) * f; d.z = az + (o.z - az) * f; d.y = ay + (o.y - ay) * f; d.h = ah + B.giro(o.h - ah) * f; } return d; };
  let eC = null, eDe = null, eM = null, eMDe = null;
  function desenha(dt, f = 1) { if (eDe !== C) { eC = null; eDe = C; } const e = eC = entre(C, eC, f); E.x = e.x; E.z = e.z; E.h = e.h; if (mau) { if (eMDe !== mau) { eM = null; eMDe = mau; } eM = entre(mau, eM, f); } s.desenha({ eu: e, trans: tr ? tr.L.map(t => t._d = entre(t, t._d, f)) : [], mau: mau ? eM : null, fixa }, dt); }

  /* ---------- Missões ---------- */
  const PESSOA = {}; for (const m of MISSOES) for (const p of m.passos) if (Array.isArray(p.pessoa)) PESSOA[p.pessoa[1]] = p.pessoa[0];
  const prepara = def => Object.assign({}, def, { passos: def.passos.map(p => p.em ? Object.assign({}, p, { x: berma[p.em].x, z: berma[p.em].z }) : p) });
  let atual = 0;
  function comeca(i, desde = 0) {
    atual = i; livre = false; oferta = null; calaRadio(); mostraOferta(); mau = null; if (sm) sm.caca(false); const def = prepara(MISSOES[i]); if (!desde) { cp = null; if (def.onde === "casa") partida(); else if (!C) partida(); }
    if (!tr || !desde && i === 0) poeTransito(); s.salta(); ms = B.missao(def); ms.i = desde - 1; B.segue(ms, C); solta(); ligaSom(); mudaPasso();
  }
  function mudaPasso() {
    if (ms.estado === "falhou") return falhou(); if (ms.estado === "feita") return feita(); ms.novo = false; const p = ms.passo; radio = (p.radio || []).slice(); tRota = 0; rota = null; if (ms.def.id === "biscate") { fixa = null; poeModo("corre"); s.marca({ x: p.x, z: p.z, raio: 3 }); return; }
    if (p.t !== "foge") { if (mau) { mau = null; if (sm) sm.caca(false); } } if (p.t === "fala") { s.marca(null); if (p.pessoa) povo(p.pessoa); fala(p); return; }
    fixa = null; conv = null; cp = { i: ms.i, x: C.x, z: C.z, h: C.h }; if (p.t === "vai") { povo(...(p.pessoa ? [[p.pessoa, p.em]] : [])); s.marca({ x: p.x, z: p.z, raio: 3 }); } else s.marca(null);
    if (p.t === "foge") { chamaMau(); if (sm) sm.caca(true); dizer("Despista o carro preto."); } poeModo("corre"); enquadra(); s.salta(); if (S.vezes < 3) { tDica = 9; } dizer(p.txt);
  }
  const dizer = t => { D.sr.textContent = t || ""; };
  /* O carro preto aparece numa rua perto, atrás de quem joga e fora da vista. */
  function chamaMau() { const p = {}; let m = null, nota = 1e9; for (let k = 0; k < 40; k++) { const a = C.h + Math.PI + (k % 2 ? 1 : -1) * k * .07, d = 48 + (k % 5) * 9, q = B.rua(C.x + Math.cos(a) * d, C.z + Math.sin(a) * d, 30, 4); if (!q) continue; B.em(q.r, q.s, p); const D2 = Math.hypot(p.x - C.x, p.z - C.z); if (D2 < 34) continue; const c = B.caminho(p.x, p.z, C.x, C.z), v = c ? c.L + Math.abs(D2 - 55) : 1e8; if (v < nota) { nota = v; m = { x: p.x, z: p.z, h: Math.atan2(C.z - p.z, C.x - p.x) }; } } m = m || { x: C.x - Math.cos(C.h) * 45, z: C.z - Math.sin(C.h) * 45, h: C.h }; mau = B.perseguidor(m.x, m.z, m.h); /* a estrada começa livre: ninguém é apanhado por causa de um carro que lá estava */ for (let i = tr.L.length - 1; i >= 0; i--) if (Math.hypot(tr.L[i].x - C.x, tr.L[i].z - C.z) < 110) tr.L.splice(i, 1); }
  function feita() {
    const def = ms.def; ms = null; rota = null; s.marca(null); if (sm) { sm.caca(false); sm.paga(); } if (def.id === "biscate") { S.euros += def.paga; guarda(); livre = true; toast("Biscate feito: menos " + euros(def.paga) + " na dívida."); tBisc = 22; povo(); return; }
    const novo = S.aberto <= atual; if (novo) S.aberto = atual + 1; guarda(); livre = true; povo(); res = { ok: true, def, novo }; C.dano = 0; solta(); poeModo("fim"); painel(); enquadra(); if (sm) sm.volume(false); Sala.trofeus && Sala.trofeus.ve && Sala.trofeus.ve();
  }
  function falhou() { const def = ms.def, porque = ms.perdeu; if (sm) { sm.caca(false); sm.falha(); } if (def.id === "biscate") { ms = null; rota = null; s.marca(null); livre = true; tBisc = 25; toast(porque + " Perdeste o biscate."); return; } res = { ok: false, def, porque }; solta(); poeModo("fim"); painel(); enquadra(); setTimeout(() => { if (sm && modo === "fim") sm.volume(false); }, 1600); }
  let res = null;
  function outraVez() { const i = cp ? cp.i : 0, q = cp; if (!q) return comeca(atual); C = B.carro(q.x, q.z, q.h); copia(); cx.poe(); mau = null; comeca(atual, i); }
  function passeia() { calaRadio(); livre = true; ms = null; mau = null; rota = null; s.marca(null); if (!C) partida(); if (!tr) poeTransito(); povo(); solta(); ligaSom(); if (sm) sm.caca(false); fixa = null; poeModo("corre"); enquadra(); s.salta(); tBisc = 9; if (S.vezes < 3) tDica = 9; }

  /* ---------- Conversas ----------
     De frente para quem fala, ou com o carro à vista quando é ao telefone. As letras aparecem a correr; um toque mostra a frase toda e outro passa à seguinte. */
  let conv = null;
  function fala(p) {
    conv = { p, k: 0, n: 0, t: 0 }; solta(); C.vx = C.vz = C.v = C.r = C.vl = 0; const b = p.pessoa ? berma[p.pessoa[1]] : null; if (b) { const alt = p.pessoa[0] === "nelinho" ? 1.0 : 1.42, a = b.ph + (B.giro(Math.atan2(C.z - b.pz, C.x - b.px) - b.ph) > 0 ? -.42 : .42), d = alto > larg ? 3.7 : 3.3, y = B.altura(b.px, b.pz); fixa = [[b.px + Math.cos(a) * d, y + alt + .22, b.pz + Math.sin(a) * d], [b.px, y + alt, b.pz], alto > larg ? 46 : 36]; }
    else { let me = null; for (const a of [2.5, -2.5, .7, -.7]) { const x = C.x + Math.cos(C.h + a) * 5.6, z = C.z + Math.sin(C.h + a) * 5.6, v = B.vista(C.x, C.z, x, z); if (!me || v > me.v) me = { v, x: C.x + (x - C.x) * Math.min(1, v * .85), z: C.z + (z - C.z) * Math.min(1, v * .85) }; } fixa = [[me.x, Math.max(B.altura(me.x, me.z) + .9, C.y + 1.25), me.z], [C.x, C.y + .75, C.z], alto > larg ? 56 : 42]; if (sm) sm.telefone(); }
    if (p.pessoa && p.pessoa[0] === "nelinho" && sm) sm.campainha(); poeModo("fala"); enquadra(); poeFala(); if (R.dataset.via === "teclas") D.fala.focus();
  }
  function poeFala() { const [q, t] = conv.p.f[conv.k], Q = QUEM[q]; D.falaI.innerHTML = RETRATO[q] || ""; D.falaI.hidden = !RETRATO[q]; poe(D.falaB, Q.nome); D.falaB.style.color = Q.cor; D.fala.classList.toggle("narra", q === "narra"); D.falaT._t = null; D.falaT.innerHTML = "<span></span><s></s>"; conv.t = 0; conv.n = 0; conv.txt = t; const [a, b] = D.falaT.children; a.textContent = motion() ? "" : t; b.textContent = motion() ? t : ""; if (!motion()) conv.n = t.length; }
  function andaFala(dt) { if (conv.n >= conv.txt.length) return; conv.t += dt; const n = Math.min(conv.txt.length, Math.floor(conv.t * 46)); if (n !== conv.n) { if (sm && n % 3 === 0) sm.letra(); conv.n = n; const [a, b] = D.falaT.children; a.textContent = conv.txt.slice(0, n); b.textContent = conv.txt.slice(n); } }
  function segueFala() { if (modo !== "fala" || !conv) return; if (conv.n < conv.txt.length) { conv.n = conv.txt.length; const [a, b] = D.falaT.children; a.textContent = conv.txt; b.textContent = ""; return; } if (++conv.k < conv.p.f.length) return poeFala(); conv = null; fixa = null; if (document.activeElement === D.fala) D.fala.blur(); B.segue(ms, C); mudaPasso(); }
  /* O que se ouve sem parar o carro: chamadas curtas e recados. */
  function dizRadio(q, t) { D.radioI.innerHTML = RETRATO[q] || ""; D.radioI.hidden = !RETRATO[q]; D.radioP.innerHTML = (QUEM[q].nome ? '<b style="color:' + QUEM[q].cor + '">' + QUEM[q].nome + "</b> " : "") + esc(t); liga(R, "radio", true); tRadio = 3 + t.length * .055; }

  const calaRadio = () => { tRadio = 0; radio = []; liga(R, "radio", false); };

  /* ---------- Biscates ---------- */
  function aceita() { if (!oferta || tRadio > 0 || !aCorrer()) return; const o = oferta; oferta = null; mostraOferta(); sound.tap(); livre = false; ms = B.missao(o); B.segue(ms, C); mudaPasso(); }
  function mostraOferta() { liga(D.biscate, "on", !!oferta); if (oferta) D.biscate.innerHTML = "<span><b>Biscate: " + euros(oferta.paga) + "</b><small>" + esc(oferta.passos[0].sitio) + ", em " + relogio(oferta.passos[0].tempo) + "</small></span><em>Aceitar</em>"; }
  function repor() { if (!aCorrer()) return; const q = B.rua(C.x, C.z, 200, 3); if (!q) return; const p = B.em(q.r, q.s, {}), d = Math.cos(C.h) * p.tx + Math.sin(C.h) * p.tz < 0 ? -1 : 1, o = Math.min(q.r.l / 4, 1.7), n = B.carro(p.x - p.tz * d * o, p.z + p.tx * d * o, Math.atan2(p.tz * d, p.tx * d)); n.dano = C.dano; C = n; copia(); s.salta(); tFora = 0; liga(D.repor, "on", false); }

  /* ---------- Mostradores ---------- */
  function hud(dt) {
    tHud -= dt; mini(); if (tHud > 0) return; tHud = .1; poe(D.vel, String(Math.round(C.v * 3.6))); const p = ms && ms.passo;
    if (p && p.t === "vai") { tRota -= .1; if (tRota <= 0) { tRota = 1; rota = B.caminho(C.x, C.z, p.x, p.z); } const d = rota ? rota.L : Math.hypot(p.x - C.x, p.z - C.z); poe(D.obj, p.txt); poe(D.sub, p.sitio + ", " + (Math.hypot(p.x - C.x, p.z - C.z) < 14 ? "para aqui" : d < 950 ? Math.max(10, Math.round(d / 10) * 10) + "\u00a0m" : (d / 1000).toFixed(1).replace(".", ",") + "\u00a0km")); }
    else if (p && p.t === "foge") { poe(D.obj, p.txt); poe(D.sub, ms.longe > .2 ? "Continua assim" : mau && mau.ve ? "Tem-te à vista" : "Anda à tua procura"); } else { poe(D.obj, "Dívida: " + euros(falta())); poe(D.sub, sabidas() + " de " + M.contam.length + " ruas"); }
    const c = p && p.t === "foge" ? lim(ms.longe / p.segundos, 0, 1) : ms && p ? B.carga(ms, C) : null; liga(D.caixa, "tem", c !== null); if (c !== null) { poe(D.cargaT, p.t === "foge" ? "Fuga" : "Caixa"); D.cargaI.style.transform = "scaleX(" + c.toFixed(2) + ")"; liga(D.carga, "mal", p.t !== "foge" && c < .4); } poe(D.tempo, p && p.tempo ? relogio(ms.falta) : ""); liga(D.tempo, "mal", !!(p && p.tempo && ms.falta < 20));
    const q = C.rua && C.rua.nome || "", fora = !C.rua || C.rua.c > 4; if (q && q !== ultRua && C.v > 1.5) { ultRua = q; const nova = M.contam.includes(q) && !S.ruas[q] && C.rua.c < 4 && B.dentro(M.limite, C.x, C.z); if (nova) { S.ruas[q] = 1; guarda(); } poe(D.ruaB, q); poe(D.ruaS, nova ? "Rua nova: " + sabidas() + " de " + M.contam.length : ""); D.rua.classList.add("on"); tNome = nova ? 4 : 2.6; if (nova && sm) sm.campainha(); }
    tFora = (fora || C.dano > 1e9) && C.v < 1.6 || C.v < .5 && (tc.acel || [...dedos.values()].includes("acel")) ? tFora + .1 : fora ? tFora : 0; liga(D.repor, "on", tFora > 2.5);
    if (livre && !ms && tRadio <= 0) { /* enquanto alguém fala, o biscate espera a sua vez */ if (oferta) { tOferta -= .1; if (tOferta <= 0) { oferta = null; tBisc = 30; mostraOferta(); } } else if ((tBisc -= .1) <= 0) { oferta = B.biscate(C, Math.random); tBisc = 5; if (oferta) { tOferta = 16; if (sm) sm.telefone(); } mostraOferta(); } }
    const n = berma.nelinho; if (tNel > 0) tNel -= .1; else if ((!ms || ms.def.id === "biscate") && C.v < 3 && Math.hypot(n.px - C.x, n.pz - C.z) < 8) { tNel = 14; if (sm) sm.campainha(); dizRadio("nelinho", umDe(CONVERSA)); }
    liga(D.dica, "on", tDica > 0 && tRadio <= 0 && !oferta); if (tDica > 0) poe(D.dica, R.dataset.via === "teclas" ? "Setas ou WASD para conduzir, espaço para o travão de mão. Segue a linha amarela do mapa." : (opc.volante === "botoes" ? "Usa as setas para virar" : "Desliza o polegar para virar") + ". Segue a linha amarela do mapa e trava na coluna de luz.");
  }

  /* ---------- Cada imagem ----------
     Usa-se o intervalo do ecrã, contado pela média, porque a hora que o navegador dá a cada imagem anda uns milésimos para trás e para a frente. */
  let per = 1 / 60, resto = 0, nA = 1, foraP = 0;
  function compasso(cru) { if (cru > .09) { resto = 0; return Math.min(cru, .1); } const n = Math.max(1, Math.round(cru / per)), d = cru / n - per, certo = Math.abs(d) < per * .3; foraP = certo && (n < 2 || n !== nA) ? 0 : foraP + 1; nA = n; if (foraP > 3 && cru > .004) { per = cru; foraP = 0; return cru; } if (!certo) return cru; per += d * .06; resto += cru - n * per; const q = lim(resto * .08, -per * .1, per * .1); resto -= q; return n * per + q; }
  let volta = 0, pintado = false, espera = 0; const VISTAS = [["nelinho", 0], ["beto", 1], ["casa", 2], ["pombal", 3]];
  function quadro(agora) {
    if (fim) return; raf = requestAnimationFrame(quadro); const cru = (agora - ult) / 1000; ult = agora; if (!(cru > 0) || document.hidden) return; const dt = compasso(cru); gp = comandoDeJogo();
    if (modo === "menu") { if (modal.isOpen || pintado && !motion()) return; espera += dt; if (espera < .031) return; const d = espera; espera = 0; volta += d; const n = Math.floor(volta / 14) % VISTAS.length, b = berma[VISTAS[n][0]], u = volta % 14 / 14, fx = Math.cos(b.h), fz = Math.sin(b.h), x = b.x + fx * (u * 26 - 30), z = b.z + fz * (u * 26 - 30); if (menu.n !== n) { menu.n = n; C = B.carro(b.x - fx * 2, b.z - fz * 2, b.h); copia(); s.salta(); poeTransito(); } fixa = [[x - fz * .6, B.altura(x, z) + 1.5 + u * .8, z + fx * .6], [b.x + fx * 30, B.altura(b.x, b.z) + 3.2, b.z + fz * 30], alto > larg ? 62 : 48]; sobra += d; let k = 0; while (sobra >= DT && k++ < 6) { for (const t of tr.L) { t.ax = t.x; t.az = t.z; t.ah = t.h; t.ay = t.y; } tr.anda(DT, C, [C]); sobra -= DT; } if (sobra >= DT) sobra = 0; desenha(d, sobra / DT); pintado = true; return; }
    if (modo === "fala") { andaFala(dt); sobra += dt; let k = 0; while (sobra >= DT && k++ < 6) { for (const t of tr.L) { t.ax = t.x; t.az = t.z; t.ah = t.h; t.ay = t.y; } tr.anda(DT, C, [C]); sobra -= DT; } if (sobra >= DT) sobra = 0; copia(); desenha(dt, sobra / DT); cx.anda(C, dt); if (sm) sm.anda(Object.assign({}, C, { ac: 0, tr: 0, v: 0, desliza: 0, mao: 0 }), cx, 0, MOTOR[opc.motor], true); return; }
    if (!aCorrer()) return; adapta(cru); sobra += dt; let n = 0; while (sobra >= DT && n < 7 && aCorrer()) { umPasso(); sobra -= DT; n++; } if (sobra >= DT) sobra = 0; if (!aCorrer()) { desenha(0); return; }
    if (ms && radio.length && ms.t > radio[0][0] && tRadio <= 0) { const [, q, t] = radio.shift(); if (sm && q !== "rafa") sm.telefone(); dizRadio(q, t); } if (tRadio > 0 && (tRadio -= dt) <= 0) liga(R, "radio", false); if (tNome > 0 && (tNome -= dt) <= 0) D.rua.classList.remove("on"); if (tDica > 0 && tRadio <= 0) tDica -= dt; if (tLim > 0) tLim -= dt; if (tDono > 0) tDono -= dt;
    for (const t of tr.L) if (t.buzina) { t.buzina = false; const d = Math.hypot(t.x - C.x, t.z - C.z); if (sm && d < 40 && tDono <= 0) { tDono = 5; sm.buzina(1 - d / 50, ((t.x - C.x) * -Math.sin(C.h) + (t.z - C.z) * Math.cos(C.h)) / 12); } }
    s.poeiras(C, dt); desenha(dt, sobra / DT); hud(dt); const troca = cx.anda(C, dt); if (sm) sm.anda(C, cx, troca, MOTOR[opc.motor]);
  }

  /* ---------- Menu, pausa e fim de missão: o mesmo painel ---------- */
  let antesDaPausa = "corre";
  function pausa() { if (modo !== "corre" && modo !== "fala") return; antesDaPausa = modo; solta(); poeModo("pausa"); if (sm) sm.volume(false); painel(); enquadra(); desenha(0); }
  function continua() { if (modo !== "pausa") return; if (document.activeElement && R.contains(document.activeElement)) document.activeElement.blur(); ligaSom(); poeModo(antesDaPausa); enquadra(); ult = performance.now(); }
  function menu() { ms = null; mau = null; rota = null; livre = true; res = null; menu.n = -1; volta = Math.floor(Math.random() * 4) * 14; s.marca(null); povo(); if (sm) { sm.caca(false); sm.volume(false); } calaRadio(); oferta = null; mostraOferta(); pintado = false; poeModo("menu"); painel(); enquadra(); }
  const bt = (t, f, c, i) => { const b = el("button", { type: "button", class: "btn " + (c || "") }, (i || "") + "<span>" + t + "</span>"); b.onclick = f; D.acoes.appendChild(b); return b; };
  const vai = f => () => { sound.tap(); S.vezes++; guarda(); f(); };
  function painel() {
    const p = modo === "pausa", f = modo === "fim"; D.acoes.innerHTML = ""; D.lista.innerHTML = ""; D.lista.hidden = p || f; const k = sabidas(); poe(D.ruas, k + " de " + M.contam.length + " ruas percorridas"); poe(D.conta, "Faltam " + euros(falta()));
    if (f && res.ok) { poe(D.capa, res.def.nome); poe(D.capaS, FINAIS[atual]); poe(D.conta, res.def.paga ? (res.novo ? "Menos " + euros(res.def.paga) + ". " : "") + "Faltam " + euros(falta()) : "Faltam " + euros(falta())); if (atual + 1 < MISSOES.length) bt(MISSOES[atual + 1].nome, vai(() => comeca(atual + 1)), "primary"); bt("Andar por Delães", vai(passeia), atual + 1 < MISSOES.length ? "" : "primary", ICO.carro); bt("Menu", menu, "", ui.ICON.flag); }
    else if (f) { poe(D.capa, res.porque.replace(/\.$/, "")); poe(D.capaS, "Podes voltar a tentar a partir da última paragem."); bt("Tentar outra vez", () => { sound.tap(); outraVez(); }, "primary", ICO.volta); bt("Andar por Delães", vai(passeia), "", ICO.carro); bt("Menu", menu, "", ui.ICON.flag); }
    else if (p) { poe(D.capa, "Em pausa"); poe(D.capaS, ms && ms.def.id !== "biscate" ? ms.def.nome : ms ? "Biscate em " + ms.passo.sitio : "À solta por Delães"); bt("Continuar", continua, "primary"); if (ms && ms.def.id !== "biscate" && cp && antesDaPausa === "corre") bt("Repetir", outraVez, "", ICO.volta); bt("Opções", opcoes, "", ICO.opcoes); bt("Menu", menu, "", ui.ICON.flag); }
    else {
      poe(D.capa, "Dívida"); poe(D.capaS, S.aberto >= MISSOES.length ? "O primeiro ato está feito. O resto da história vem a caminho." : S.aberto ? "O teu irmão deixou-te contas por pagar." : "Voltaste de França para o funeral do teu irmão. Ele deixou-te oitenta mil euros. A dever.");
      MISSOES.forEach((m, i) => { const feito = i < S.aberto, pode = i <= S.aberto, b = el("button", { type: "button", class: "dda-missao" + (feito ? " feita" : i === S.aberto ? " agora" : ""), disabled: !pode }, "<i>" + (feito ? ICO.visto : i + 1) + "</i><b>" + m.nome + "</b><span>" + (feito ? "Repetir" : pode ? m.paga ? euros(m.paga) : "" : "Fechada") + "</span>"); if (!pode) b.disabled = true; else b.onclick = vai(() => comeca(i)); D.lista.appendChild(b); });
      if (S.aberto < MISSOES.length) bt(S.aberto ? "Continuar a história" : "Começar", vai(() => comeca(S.aberto)), "primary"); bt("Andar por Delães", vai(() => { C = null; passeia(); }), S.aberto < MISSOES.length ? "" : "primary", ICO.carro); bt("Opções", opcoes, "", ICO.opcoes);
    }
    D.acoes.dataset.n = D.acoes.children.length; D.planta.setAttribute("aria-label", "Mapa de Delães, com " + k + " ruas percorridas de " + M.contam.length); planta(); const b = D.acoes.querySelector(".primary"); if (b && R.dataset.via === "teclas") b.focus();
  }
  function opcoes() {
    const c = el("div", { class: "dda-opc" }), linha = (t, k, itens, sub, depois) => { const f = el("div", { class: "field col" }, '<span class="lbl">' + t + (sub ? "<small>" + sub + "</small>" : "") + "</span>"); f.appendChild(ui.seg(itens.map(([id, label]) => ({ id, label })), opc[k], v => { opc[k] = v; guarda(); poeOpc(); if (depois) depois(v); }, t)); c.appendChild(f); };
    linha("Virar", "volante", [["polegar", "Polegar"], ["botoes", "Botões"]]); linha("Resposta do volante", "resposta", [["suave", "Suave"], ["normal", "Normal"], ["direta", "Direta"]]); linha("Lado do volante", "mao", [["esquerda", "Esquerdo"], ["direita", "Direito"]], "Os pedais ficam do outro lado."); linha("Trânsito", "transito", [[true, "Com"], [false, "Sem"]], "", () => { if (modo !== "menu") poeTransito(); });
    linha("Música", "musica", [[true, "Ligada"], [false, "Desligada"]], "", v => { if (sm) sm.musica(+v); }); linha("Volume do motor", "motor", [["normal", "Normal"], ["baixo", "Baixo"], ["sem", "Sem"]]);
    const f = el("div", { class: "field" }, '<span class="lbl" id="dda-som">Sons</span>'), b = el("button", { class: "switch", role: "switch", "aria-checked": String(!!settings.sound), "aria-labelledby": "dda-som" }); b.onclick = () => { const v = !settings.sound; setSetting("sound", v); b.setAttribute("aria-checked", String(v)); if (v) sound.place(); }; f.appendChild(b); c.appendChild(f); modal.open({ title: "Opções", body: c, actions: [{ label: "Pronto", primary: true }] });
  }

  /* ---------- Carregar ---------- */
  try {
    await quadroNovo(); M = B.mapa(); dm = Math.min(2, devicePixelRatio || 1); const cv = D.carrega.querySelector("canvas"), tx = D.carrega.querySelector("p"), conta = async (n, t) => { if (t) poe(tx, t); planta(cv, n); await quadroNovo(); if (!vivo()) { fim = true; throw new Error("saiu"); } };
    for (let i = 1; i < 7; i++) await conta(i * .02, "A abrir as ruas de Delães"); s = await cena(D.tela, M, conta); for (const k in SITIOS) berma[k] = beira(...SITIOS[k]); fazFolha(); await conta(1, "Pronto"); if (S.escala < .8) s.longe(480); partida(); tamanho();
  } catch (e) {
    if (s) try { s.larga(); } catch (x) {} const arruma = () => { fim = true; R.remove(); if (!document.querySelector(".dda")) raiz.classList.remove("dda-cheio", "dda-corre"); }; if (fim) { arruma(); return null; }
    fim = true; console.error(e); D.carrega.querySelector("div").innerHTML = "<h3>Dívida</h3><p>" + (navigator.onLine === false ? "Falta a internet para abrir este jogo pela primeira vez." : "Este aparelho não conseguiu abrir o jogo em 3D. Fecha outras aplicações e tenta outra vez.") + "</p>"; return { fecha: arruma, pausa() {} };
  }

  /* ---------- Ligações ---------- */
  R.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b) ({ pausa, aceita, repor, segue: segueFala })[b.dataset.a](); });
  const escondido = () => { if (document.hidden) { pausa(); if (sm) sm.volume(false); } else ult = performance.now(); }, ligou = () => { comandoJogo = true; }, perdeu = e => { e.preventDefault(); pausa(); toast("O 3D parou. Sai do jogo e volta a entrar.", 6000); };
  addEventListener("keydown", tecla, true); addEventListener("keyup", tecla, true); addEventListener("blur", pausa); document.addEventListener("visibilitychange", escondido); addEventListener("gamepadconnected", ligou); D.tela.addEventListener("webglcontextlost", perdeu); let tRes = 0; vigia = new ResizeObserver(() => { cancelAnimationFrame(tRes); tRes = requestAnimationFrame(() => { if (!fim) tamanho(); }); }); vigia.observe(R);
  if (!R.dataset.via) R.dataset.via = matchMedia("(hover:hover) and (pointer:fine)").matches && !("ontouchstart" in window) ? "teclas" : "toque"; menu(); D.carrega.classList.add("sai"); S.escala = Math.min(1, S.escala * 1.06); ult = performance.now(); raf = requestAnimationFrame(quadro);
  return {
    pausa,
    fecha() { if (fim) return; fim = true; cancelAnimationFrame(raf); vigia.disconnect(); removeEventListener("keydown", tecla, true); removeEventListener("keyup", tecla, true); removeEventListener("blur", pausa); document.removeEventListener("visibilitychange", escondido); removeEventListener("gamepadconnected", ligou); D.tela.removeEventListener("webglcontextlost", perdeu); poeModo("fora"); if (sm) sm.fecha(); s.larga(); R.remove(); raiz.classList.remove("dda-cheio", "dda-corre"); },
    /* para os testes: o estado, e andar muitos passos de uma vez com um condutor de confiança */
    _: { get C() { return C; }, set C(v) { C = v; copia(); }, get modo() { return modo; }, get ms() { return ms; }, get mau() { return mau; }, get tr() { return tr; }, get som() { return sm; }, get oferta() { return oferta; }, S, s, opc, berma, M, comeca, passeia, menu, pausa, continua, segueFala, aceita, outraVez, falta, sabidas, comandos, hud, desenha, propoe() { oferta = B.biscate(C, B.acaso(4)); tOferta = 16; mostraOferta(); },
      avanca(n, arte = 1) { let est = {}, r = null, t = 0; autom = () => { const a = alvoDe(); if (a) { if (!r || r.de !== a) { const q = B.caminho(C.x, C.z, a.x, a.z); r = { de: a, P: q ? q.P.concat([[a.x, a.z]]) : [[a.x, a.z]] }; est = {}; } return B.piloto(C, r.P, est, arte); } if (mau) { t -= DT; if (!r || r.de !== mau || t <= 0) { t = 25; r = { de: mau, P: null }; let m = 0; for (const k in berma) { const b = berma[k], d = Math.hypot(b.x - C.x, b.z - C.z); if (d > m) { const q = B.caminho(C.x, C.z, b.x, b.z); if (q) { m = d; r.P = q.P; } } } est = {}; } return B.piloto(C, r.P, est, 1.7); } return { vol: 0, ac: 0, tr: 0, mao: false }; }; for (let k = 0; k < n && aCorrer(); k++) { umPasso(); if (aCorrer() && k % 6 === 0) { tHud = 0; hud(.1); } } autom = null; if (aCorrer()) desenha(0); } }
  };
}
