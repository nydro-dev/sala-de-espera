/* Dívida — o jogo: conduzir por Delães, as entregas, as conversas, os biscates, os comandos e os mostradores.
   As contas (carro, trânsito, gente, perseguição, missões) estão em js/logic/divida.js, a história em historia.js e o desenho em cena.js.
   A freguesia vem de delaes/ (pacote.js) e só se transfere depois de quem joga dizer que sim (aviso.js). */
import "../logic/divida.js";
import { cena } from "./cena.js";
import { som } from "./som.js";
import { FICHEIROS, traz, falta as porVir } from "./pacote.js";
import { abre as desfaz, relevo, arvores } from "./terra.js";
import { DIVIDA, EU, QUEM, SITIOS, MISSOES, FINAIS, CONVERSA, BUZINADAS, RETRATOS } from "./historia.js";

const B = SalaLogica.divida, { DT } = B, { el, esc, store, settings, setSetting, toast, modal, ui, vibrate, motion, sound } = Sala;
const lim = (v, a, b) => v < a ? a : v > b ? b : v, umDe = l => l[Math.floor(Math.random() * l.length)], euros = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + "\u00a0€", relogio = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); }, mb = b => Math.round(b / 1e6);
/* As opções e o que cada uma aceita; a primeira é a de origem. */
const OPCOES = { volante: ["polegar", "botoes"], resposta: ["normal", "suave", "direta"], mao: ["esquerda", "direita"], motor: ["normal", "baixo", "sem"], cassete: ["guitarra", "concertina", "noturno", "sem"], transito: [true, false], vista: ["tras", "dentro"], hora: ["tarde", "ouro", "fimtarde", "noite"], imagem: ["auto", "leve"] }, MOTOR = { normal: 1, baixo: .45, sem: 0 };
const HORAS = [["tarde", "Tarde"], ["ouro", "Sol baixo"], ["fimtarde", "Lusco-fusco"], ["noite", "Noite"]], MOVIMENTO = { tarde: [14, 18], ouro: [14, 16], fimtarde: [13, 11], noite: [10, 4] };
/* Onde se começa a passear: na avenida, já com a igreja ao fundo. x, z, e um ponto para onde se vai virado. */
const PARTIDA = [-110, 434, -200, 345];
/* Por trás do menu. Onde está o carro e para onde vai virado; de que ângulo a que ângulo anda a câmara à volta dele (graus, a contar da frente do carro), a que distância, a que altura começa e acaba, para que altura olha e com que abertura. */
const FUNDOS = [[-235, 318, -262, 280, 150, 200, 6.5, 1.0, 1.6, 1.8, 48], [-190, 356, -120, 424, 200, 160, 6.2, 1.0, 1.5, 1.3, 46], [-30, 518, -90, 460, 195, 160, 6.2, 1.0, 1.5, 1.3, 46], [-110, 434, -200, 345, 165, 195, 6.2, 1.0, 1.5, 1.4, 46]]; /* a igreja; a avenida a descer; a avenida, ao pé da escola; a avenida, a subir para a igreja */
const ICO = {
  pausa: '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>', opcoes: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>',
  volta: '<svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2.2-5.1"/><path d="M4 4v4.5h4.5"/></svg>', carro: '<svg viewBox="0 0 24 24"><path d="M3 16v-3l2-1 2-5h9l3 5 2 1v3z"/><circle cx="7.5" cy="16.500" r="1.800"/><circle cx="16.500" cy="16.500" r="1.800"/></svg>', visto: '<svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>',
  vista: '<svg viewBox="0 0 24 24"><path d="M3 8.500a2 2 0 0 1 2-2h2.500l1.300-2h6.400l1.300 2H19a2 2 0 0 1 2 2v8.500a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.500" r="3.600"/></svg>', buzina: '<svg viewBox="0 0 24 24"><path d="M4 10v4h3l6 4.500v-13L7 10z"/><path d="M16.500 9.500q1.600 2.500 0 5M19.200 7q3.200 5 0 10"/></svg>'
};

/* Um ecrã de jogo dentro de sitio. G vem do js/games/divida.js. Devolve { fecha, pausa }. */
export async function abre(sitio, G) {
  const { ID, vivo } = G, S = Object.assign({}, store.get(ID, {})), opc = {}, guarda = () => { S.opc = opc; store.set(ID, S); };
  /* O que está guardado pode vir de uma importação ou da primeira versão do jogo: só se aproveita o que faz sentido. */
  for (const k in OPCOES) opc[k] = S.opc && OPCOES[k].includes(S.opc[k]) ? S.opc[k] : OPCOES[k][0]; if (S.opc && S.opc.musica === false) opc.cassete = "sem"; S.vezes = Math.max(0, +S.vezes || 0); if (!(S.escala > .4 && S.escala <= 1)) S.escala = 1; S.aberto = lim(Math.floor(+S.aberto) || 0, 0, MISSOES.length); S.euros = Math.max(0, Math.min(1e6, Math.round(+S.euros) || 0)); if (!S.ruas || typeof S.ruas !== "object" || Array.isArray(S.ruas)) S.ruas = {};
  const raiz = document.documentElement, R = el("div", { class: "dda" }, `
    <canvas class="dda-tela" role="img" aria-label="As ruas de Delães vistas de trás do carro"></canvas>
    <div class="dda-toque" aria-hidden="true"><div class="dda-leme"><i></i></div><div class="dda-setas"><b class="e"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></b><b class="d"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></b></div><div class="dda-pedal trava"><span>Travão</span></div><div class="dda-pedal acel"><span>Acelerador</span></div><div class="dda-mao"><span>Travão de&nbsp;mão</span></div></div>
    <div class="dda-hud"><div class="dda-mapa" aria-hidden="true"><canvas></canvas><b>0</b><small>km/h</small></div><div class="dda-obj"><p></p><small></small><div class="dda-carga"><span>Caixa</span><u><i></i></u></div><b class="dda-tempo"></b></div><p class="dda-dica"></p><div class="dda-rua" aria-hidden="true"><b></b><small></small></div><div class="dda-radio"><i></i><p></p></div></div>
    <button class="btn dda-biscate" type="button" data-a="aceita"></button><button class="btn dda-repor" type="button" data-a="repor">Voltar à estrada</button>
    <div class="dda-cantos"><button class="icon-btn dda-pausa" type="button" data-a="pausa" aria-label="Pausa">${ICO.pausa}</button><button class="icon-btn dda-vista" type="button" data-a="vista" aria-label="Mudar de vista">${ICO.vista}</button><button class="icon-btn dda-buzina" type="button" data-a="buzina" aria-label="Buzina">${ICO.buzina}</button></div>
    <button class="dda-fala" type="button" data-a="segue"><i></i><span><b></b><em aria-live="polite"></em></span><u aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></u></button>
    <section class="dda-painel" aria-label="Dívida"><div class="dda-capa"><h3></h3><p class="dda-sub"></p><p class="dda-conta"></p></div><div class="dda-lado"><canvas class="dda-planta" role="img"></canvas><p class="dda-ruas"></p><div class="dda-hora"></div><div class="dda-acoes"></div><p class="dda-ato"></p><div class="dda-lista"></div></div></section>
    <div class="dda-tapa" aria-hidden="true"></div>
    <div class="dda-carrega"><div><h3>Dívida</h3><canvas></canvas><u class="dda-barra"><i></i></u><p role="status">A abrir o mapa</p></div></div><p class="sr" role="status" data-v="fala"></p>`), D = {};
  for (const [k, s] of Object.entries({ tela: ".dda-tela", toque: ".dda-toque", leme: ".dda-leme", setaE: ".dda-setas .e", setaD: ".dda-setas .d", trava: ".dda-pedal.trava", acel: ".dda-pedal.acel", mao: ".dda-mao", mapa: ".dda-mapa canvas", vel: ".dda-mapa b", obj: ".dda-obj p", sub: ".dda-obj small", caixa: ".dda-obj", carga: ".dda-carga", cargaI: ".dda-carga i", cargaT: ".dda-carga span", tempo: ".dda-tempo", dica: ".dda-dica", rua: ".dda-rua", ruaB: ".dda-rua b", ruaS: ".dda-rua small", radio: ".dda-radio", radioI: ".dda-radio i", radioP: ".dda-radio p", buzina: ".dda-buzina", biscate: ".dda-biscate", repor: ".dda-repor", fala: ".dda-fala", falaI: ".dda-fala i", falaB: ".dda-fala b", falaT: ".dda-fala em", capa: ".dda-capa h3", capaS: ".dda-sub", conta: ".dda-conta", planta: ".dda-planta", ruas: ".dda-ruas", hora: ".dda-hora", ato: ".dda-ato", lista: ".dda-lista", acoes: ".dda-acoes", tapa: ".dda-tapa", carrega: ".dda-carrega", barra: ".dda-barra i", sr: "[data-v=fala]" })) D[k] = R.querySelector(s);
  const poe = (n, v) => { if (n._t !== v) { n._t = v; n.textContent = v; } }, liga = (n, c, v) => { if (n["_" + c] !== v) { n["_" + c] = v; n.classList.toggle(c, v); } }; /* só mexe na página quando muda */
  let fim = false, modo = "", s = null, sm = null, raf = 0, ult = 0, luzAtiva = null, vigia = null, folhaCaras = ""; const corta = new AbortController(); sitio.appendChild(R); raiz.classList.add("dda-cheio");
  const aCorrer = () => modo === "corre";
  function poeModo(m) { modo = m; R.dataset.modo = m; raiz.classList.toggle("dda-corre", m === "corre" || m === "fala" || m === "salta"); acorda(m === "corre" || m === "fala"); }
  const poeOpc = () => { R.dataset.volante = opc.volante; R.dataset.mao = opc.mao; };
  /* O ecrã não se apaga a meio de uma entrega. */
  async function acorda(on) { try { if (on && !luzAtiva && navigator.wakeLock) { luzAtiva = await navigator.wakeLock.request("screen"); if (modo !== "corre" && modo !== "fala") acorda(false); } else if (!on && luzAtiva) { const l = luzAtiva; luzAtiva = null; await l.release(); } } catch (e) { luzAtiva = null; } }
  poeModo("carrega"); poeOpc(); const quadroNovo = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  /* As caras de quem fala: uma folha só, com um retrato ao lado do outro, pela ordem de RETRATOS. */
  const cara = (n, q) => { const i = RETRATOS.indexOf(q); n.hidden = i < 0 || !folhaCaras; if (i >= 0) n.style.cssText = "background-image:url(" + folhaCaras + ");background-size:" + RETRATOS.length * 100 + "% 100%;background-position:" + (i / (RETRATOS.length - 1) * 100).toFixed(2) + "% 0"; };

  let M = null, C = null; const A = {}, E = {};
  const pagas = n => MISSOES.slice(0, n).reduce((t, m) => t + m.paga, 0), falta = () => Math.max(0, DIVIDA - pagas(S.aberto) - S.euros), sabidas = () => M.contam.filter(n => S.ruas[n]).length;

  /* ---------- Sítios ----------
     Quem espera por uma entrega está na berma, virado para a estrada; o carro para na faixa ao lado, fora do meio da rua. */
  const berma = {}; function beira(x, z) {
    const m = B.rua(x, z, 60, 4), p = {}; let bom = null; for (const ds of [0, 5, -5, 10, -10, 16, -16, 24, -24]) for (const l of [1, -1]) for (const f of [1.25, 1.9]) { if (bom) break; B.em(m.r, m.s + ds, p); const fora = m.r.l / 2 + f, X = p.x - p.tz * fora * l, Z = p.z + p.tx * fora * l; let livre = true; M.gp.perto(X, Z, 1.4, g => { const dx = g.x1 - g.x0, dz = g.z1 - g.z0, t = lim(((X - g.x0) * dx + (Z - g.z0) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(X - g.x0 - dx * t, Z - g.z0 - dz * t) < .75) livre = false; }); M.ga.perto(X, Z, 2, t => { if (Math.hypot(X - t[0], Z - t[1]) < t[2] + .75) livre = false; }); M.gc.perto(X, Z, 5, c => { if (Math.hypot(X - c.x, Z - c.z) < 3.2) livre = false; }); if (!livre || M.casas.some(c => Math.abs(c.P[0] - X) < 60 && Math.abs(c.P[1] - Z) < 60 && B.dentro(c.P, X, Z))) continue; const d = Math.max(.2, m.r.l / 2 - 1.25); bom = { x: p.x - p.tz * d * l, z: p.z + p.tx * d * l, px: X, pz: Z, ph: Math.atan2(p.z - Z, p.x - X), h: Math.atan2(p.tz * l, p.tx * l) }; }
    return bom || { x, z, px: x + 3, pz: z, ph: Math.PI, h: 0 };
  }
  function copia() { A.x = C.x; A.z = C.z; A.h = C.h; A.y = C.y; }
  const poeCarro = (x, z, h) => { C = B.carro(x, z, h); copia(); };
  const partida = (onde = "casa") => { const b = berma[onde]; poeCarro(b.x - Math.cos(b.h) * 6, b.z - Math.sin(b.h) * 6, b.h); };
  /* na faixa da direita da rua que passa em (x, z), virado para (X, Z) */
  function naFaixa(x, z, X, Z) { const m = B.rua(x, z, 40, 2) || B.rua(x, z, 200, 4), p = B.em(m.r, m.s, {}), d = m.r.so || (X - x) * p.tx + (Z - z) * p.tz > 0 ? 1 : -1, f = B.faixa(m.r, d, m.s); poeCarro(p.x - p.tz * d * f, p.z + p.tx * d * f, Math.atan2(p.tz * d, p.tx * d)); }
  const partidaLivre = () => naFaixa(...PARTIDA);

  /* ---------- Tamanho e resolução ---------- */
  let larg = 1, alto = 1, dm = 1; const re = { soma: 0, n: 0, lentas: 0, antes: 0, mexeu: false, falhas: 0, fixa: false, espera: 2, boas: 0 }, leve = opc.imagem === "leve", PX = leve ? 1.0e6 : 1.9e6;
  function dpr() { const d = Math.min(devicePixelRatio || 1, 2.4), teto = Math.sqrt(PX / (larg * alto)); return Math.max(.55, Math.min(d, teto) * S.escala); }
  function tamanho() {
    larg = R.clientWidth || innerWidth; alto = R.clientHeight || innerHeight; const pe = alto > larg; R.dataset.lado = pe ? "alto" : "largo"; s.tamanho(larg, alto, dpr());
    /* No iPhone, a aplicação instalada pode ficar mais curta do que o ecrã (falha do sistema, WebKit 313800): sobra em baixo uma faixa onde só se consegue dar cor. */
    const f = pe && navigator.standalone === true ? screen.height - alto : 0; R.classList.toggle("curto", f > 20 && f < 110); dm = Math.min(2, devicePixelRatio || 1); const q = D.mapa.clientWidth || 100; D.mapa.width = D.mapa.height = Math.round(q * dm); enquadra(); if (modo === "menu" || modo === "pausa" || modo === "fim") planta(); if (modo === "pausa" || modo === "fim") desenha(0);
  }
  const enquadra = () => { const pe = alto > larg; if (modo === "corre" || modo === "salta") return s.desvia(0, pe && opc.vista !== "dentro" ? .06 : 0); if (modo === "fala") return s.desvia(0, pe ? .10 : .08); if (pe) return s.desvia(0, .20); s.desvia(R.querySelector(".dda-lado").offsetWidth / larg / 2, 0); };
  const longe = () => s.longe(leve ? 480 : S.escala < .6 ? 440 : S.escala < .8 ? 490 : 620);
  /* Se o aparelho não aguenta, desenha com menos pontos; se isso não ajudar, o limite é outro (poupança de bateria) e volta atrás. */
  function adapta(dt) {
    const muda = v => { S.escala = v; longe(); s.tamanho(larg, alto, dpr()); guarda(); };
    if (dt >= .1) { if (++re.lentas > 12 && S.escala > .46) { re.lentas = 0; muda(.45); } return; } re.lentas = 0; re.soma += dt; if (++re.n < 50) return; const m = re.soma / re.n * 1000; re.soma = re.n = 0; if (re.espera > 0) { re.espera--; return; }
    if (re.fixa || m < 18.9) { re.mexeu = false; /* folga há muito tempo: experimenta um pouco mais de nitidez, uma vez por outra */ if (!re.fixa && S.escala < 1 && ++re.boas > 24) { re.boas = -40; re.espera = 1; muda(Math.min(1, S.escala * 1.1)); } return; }
    re.boas = Math.min(re.boas, 0) - 6; if (re.mexeu && m > re.antes * .94 && ++re.falhas > 1) { re.fixa = true; muda(Math.min(1, S.escala / .72)); return; }
    if (S.escala > .46) { re.antes = m; re.mexeu = true; re.espera = 1; muda(Math.max(.45, S.escala * .85)); }
  }

  /* ---------- Mapas ----------
     As ruas desenham-se uma vez, em grande; o mapa redondo recorta o bocado à volta do carro e roda-o para a frente ficar para cima. */
  let folha = null; const K = .8, FO = [0, 0, 1, 1];
  function fazFolha() { const J = M.jogo; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < J.length; i += 2) { a = Math.min(a, J[i]); b = Math.max(b, J[i]); c = Math.min(c, J[i + 1]); d = Math.max(d, J[i + 1]); } FO[0] = a - 60; FO[1] = c - 60; FO[2] = b - a + 120; FO[3] = d - c + 120; folha = document.createElement("canvas"); folha.width = Math.round(FO[2] * K); folha.height = Math.round(FO[3] * K); const x = folha.getContext("2d"); x.scale(K, K); x.translate(-FO[0], -FO[1]); x.fillStyle = "rgba(255,255,255,.13)"; for (const c of M.casas) { x.beginPath(); linhaDe(x, c.P); x.fill(); } x.lineCap = x.lineJoin = "round"; for (const P of M.rio) { x.strokeStyle = "#2C5670"; x.lineWidth = 14; x.beginPath(); linhaDe(x, P); x.stroke(); } for (const [ate, cor, w] of [[6, "rgba(190,196,210,.35)", 5], [4, "#8C93A3", 8], [1, "#D9DCE4", 11]]) for (const r of M.ruas) if (r.c <= ate && r.c > (ate === 6 ? 3 : ate === 4 ? 1 : -1)) { x.strokeStyle = cor; x.lineWidth = w; x.beginPath(); linhaDe(x, r.P); x.stroke(); } }
  const linhaDe = (x, P) => { for (let i = 0; i < P.length; i += 2) i ? x.lineTo(P[i], P[i + 1]) : x.moveTo(P[0], P[1]); };
  let rota = null, tRota = 0; const alvoDe = () => ms && ms.passo && ms.passo.t === "vai" ? ms.passo : null;
  function mini() {
    const x = D.mapa.getContext("2d"), n = D.mapa.width, e = n / 240, seno = Math.sin(-E.h - Math.PI / 2), cos = Math.cos(-E.h - Math.PI / 2); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, n, n); x.save(); x.beginPath(); x.arc(n / 2, n / 2, n / 2, 0, 7); x.clip(); x.fillStyle = "#12151C"; x.fillRect(0, 0, n, n); x.translate(n / 2, n * .62); x.rotate(-E.h - Math.PI / 2); x.scale(e, e); x.translate(-E.x, -E.z);
    x.drawImage(folha, FO[0], FO[1], folha.width / K, folha.height / K); if (rota) { x.strokeStyle = "#F2B53A"; x.lineWidth = 11; x.lineJoin = x.lineCap = "round"; x.beginPath(); rota.P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); } x.restore();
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
  function solta() { leme.id = null; leme.v = 0; dedos.clear(); for (const k in tc) tc[k] = false; kv = 0; apita(false); pinta(); }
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
  /* a buzina soa enquanto se carrega; quem estiver perto dá por ela */
  let apito = false, tApito = 0; function apita(on) { if (on === apito || on && !aCorrer()) return; apito = on; liga(D.buzina, "on", on); if (sm) sm.apita(on); if (on) { vibrate(8); const n = berma.nelinho; if (tApito <= 0 && tRadio <= 0 && Math.hypot(n.px - C.x, n.pz - C.z) < 30) { tApito = 9; tNel = Math.max(tNel, 8); if (sm) sm.campainha(); diz("nelinho", umDe(BUZINADAS), true); } } }
  D.buzina.addEventListener("pointerdown", e => { e.stopPropagation(); try { D.buzina.setPointerCapture(e.pointerId); } catch (q) {} apita(true); }); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) D.buzina.addEventListener(n, () => apita(false)); for (const n of ["touchstart", "contextmenu"]) D.buzina.addEventListener(n, e => e.preventDefault(), { passive: false });
  function vista() { opc.vista = opc.vista === "dentro" ? "tras" : "dentro"; guarda(); poeVista(); } const poeVista = () => { s.dentro(opc.vista === "dentro"); enquadra(); if (!aCorrer()) desenha(0); };
  const TECLAS = { ArrowLeft: "e", KeyA: "e", ArrowRight: "d", KeyD: "d", ArrowUp: "acel", KeyW: "acel", ArrowDown: "trava", KeyS: "trava", Space: "mao" };
  function tecla(e) {
    if (modal.isOpen || e.metaKey || e.ctrlKey || e.altKey) return; const on = e.type === "keydown", k = TECLAS[e.code], para = () => { e.preventDefault(); e.stopPropagation(); }; if (k && !on) tc[k] = false; if (e.code === "KeyH" && !on) apita(false);
    if (aCorrer()) { if (k) { R.dataset.via = "teclas"; tc[k] = on; para(); } else if (e.code === "KeyH") { para(); if (on && !e.repeat) apita(true); } else if (on && !e.repeat) { const f = { Escape: pausa, KeyP: pausa, KeyE: aceita, Enter: aceita, KeyR: repor, KeyC: vista }[e.code]; if (f) { para(); f(); } } }
    else if (on && modo === "fala" && ["Space", "Enter", "KeyE", "ArrowRight", "ArrowDown"].includes(e.code)) { para(); if (!e.repeat) segueFala(); } else if (on && modo === "fala" && ["Escape", "KeyP"].includes(e.code)) { para(); pausa(); } else if (on && !e.repeat && modo === "pausa" && ["Escape", "KeyP"].includes(e.code)) { para(); continua(); }
  }
  function comandoDeJogo() {
    if (!comandoJogo || !navigator.getGamepads) return null; let g = null; for (const x of navigator.getGamepads()) if (x && x.connected && x.axes.length) { g = x; break; } if (!g) return null; const b = j => g.buttons[j] ? g.buttons[j].value || +g.buttons[j].pressed : 0, novo = j => { const a = b(j) > .5, r = a && !gA[j]; gA[j] = a; return r; }, x = g.axes[0] || 0, d = b(15) - b(14);
    if (novo(9)) modo === "pausa" ? continua() : pausa(); if (novo(3) && aCorrer()) aceita(); if (novo(2) && aCorrer()) vista(); const antes = gA[10]; if (novo(10)) apita(true); else if (antes && !gA[10]) apita(false); if (novo(0) && !modal.isOpen) { if (modo === "fala") segueFala(); else if (!aCorrer()) { const p = D.acoes.querySelector(".primary"); if (p) p.click(); } } return { v: d ? d : Math.abs(x) > .09 ? curva((x - Math.sign(x) * .09) / .91) : 0, tr: b(6), ac: b(7), mao: Math.max(b(1), b(5)) > .5 };
  }
  function comandos() {
    const z = [...dedos.values()], e = tc.e || z.includes("e"), d = tc.d || z.includes("d"), quer = (d ? 1 : 0) - (e ? 1 : 0), ramp = (quer && quer * kv >= 0 ? lim(7 - C.v * .12, 3, 7) : 12) * DT; kv += lim(quer - kv, -ramp, ramp); let vol = curva(kv) * (1 - .35 * lim((C.v - 12) / 18, 0, 1)), tr = tc.trava || z.includes("trava") ? 1 : 0, ac = tc.acel || z.includes("acel") ? 1 : 0, mao = !!(tc.mao || z.includes("mao")); if (leme.id !== null) vol = leme.v; if (gp) { if (Math.abs(gp.v) > .02) vol = gp.v; tr = Math.max(tr, gp.tr); ac = Math.max(ac, gp.ac); mao = mao || gp.mao; }
    /* Quem não está a virar quer ir a direito: o carro alinha-se com a rua, tão ao de leve que não faz curvas por ninguém. */
    if (Math.abs(vol) < .12 && C.v > 6 && !mao && !C.rr) { const q = C.noEixo; if (q && q.fora < 0) { let a = B.giro(Math.atan2(q.tz, q.tx) - C.h); if (Math.abs(a) > Math.PI / 2) a = B.giro(a + Math.PI); if (Math.abs(a) < .3) vol += lim(a * 1.1, -.12, .12) * (1 - Math.abs(vol) / .12); } }
    return { vol, ac, tr, mao };
  }

  /* ---------- O mundo a andar ---------- */
  let tr = null, gt = null, mau = null, ms = null, livre = true, cp = null, sobra = 0, fixa = null, tHud = 0, tRua = 0, tNome = 0, ultRua = "", radio = [], tRadio = 0, tFora = 0, tBate = 0, tDica = 0, tBisc = 0, oferta = null, tOferta = 0, tNel = 0, tLim = 0, tDono = 0, autom = null;
  const figuras = [], outros = []; /* figuras: quem está na rua por causa da história, { q, x, z, h } */
  const pac = {}; /* os ficheiros de som, à espera de alguém ligar o som */
  const fazSom = () => { const a = Sala.audio && Sala.audio(); if (a && !sm) { try { sm = som(a, pac); sm.cassete(opc.cassete); sm.hora(s.horaAtual); } catch (e) { sm = null; } } return a ? sm : null; }, ligaSom = () => { const x = fazSom(); if (sm) sm.volume(!!x); };
  function povo(...extra) { const l = [], poeG = (q, b) => { if (b && !l.some(g => g.q === q)) l.push({ q, x: b.px, z: b.pz, h: b.ph }); }; for (const [q, onde] of extra) poeG(q, berma[onde]); poeG("nelinho", berma.nelinho); figuras.length = 0; figuras.push(...l); s.pessoas(l); }
  /* quem anda na rua à volta de um ponto: carros e gente, mais de dia do que de noite */
  function poeRua(j) { const [nc, ng] = MOVIMENTO[s.horaAtual], k = leve ? .6 : 1; tr = B.transito(opc.transito ? Math.round(nc * k) : 0, Date.now() & 65535); if (opc.transito) tr.enche(j); gt = B.gente(Math.round(ng * k), Date.now() >> 4 & 65535); gt.enche(j); s.povo(gt.L); }
  const guardaAntes = () => { for (const t of tr.L) { t.ax = t.x; t.az = t.z; t.ah = t.h; } }, andaRua = (j, com) => { guardaAntes(); tr.anda(DT, j, com); gt.anda(DT, j, com.concat(tr.L)); };
  /* os carros parados que levam encostos mexem-se; o som vai com a força */
  const mexeu = (p, f) => { s.mexe(p.i, p.x, p.z, p.h); };
  const PESSOA = { h: 0, vx: 0, vz: 0, r: 0, m: 1e4, I: 1e4, dg: 0, f: .25, R: .35 };
  function umPasso() {
    copia(); if (mau) { mau.ax = mau.x; mau.az = mau.z; mau.ah = mau.h; } C.limite = 0;
    B.passo(C, autom ? autom() : comandos()); outros.length = 0; outros.push(C); if (mau) { const m = mau.pensa(C, DT); B.passo(mau, m); B.encontro(C, mau); B.parados(mau, mexeu); outros.push(mau); } B.parados(C, mexeu); B.andaSoltos(DT, mexeu); for (const p of B.soltos) outros.push(p);
    guardaAntes(); tr.anda(DT, C, outros); gt.anda(DT, C, outros.concat(tr.L)); for (const g of figuras) if (Math.hypot(g.x - C.x, g.z - C.z) < 4) { const d = C.dano; B.encontro(C, Object.assign({}, PESSOA, { x: g.x, z: g.z, h: g.h })); C.dano = d; }
    if (C.limite && tLim <= 0) { tLim = 6; diz("narra", "Daqui para a frente já não é Delães. Dá a volta."); }
    if (C.bate > 1.5 && tBate <= 0) { tBate = .22; if (sm) sm.pancada(C.bate); if (C.bate > 5) vibrate(35); s.faiscas(C.bx, C.bz, C.y, C.bate); } tBate -= DT; if (C.lancil > .35 && sm) sm.lancil(C.lancil); if (ms) { B.andaMissao(ms, C, DT, mau); if (ms.estado !== "corre" || ms.novo) mudaPasso(); }
  }
  /* o que se desenha está entre os dois últimos passos, para andar liso em qualquer ecrã */
  let eC = null, eDe = null; const olhaDaqui = { x: 0, z: 0, h: 0, v: 0 };
  function desenha(dt, f = 1) { if (eDe !== C) { eC = Object.create(C); eDe = C; } eC.x = A.x + (C.x - A.x) * f; eC.z = A.z + (C.z - A.z) * f; eC.y = A.y + (C.y - A.y) * f; eC.h = A.h + B.giro(C.h - A.h) * f; E.x = eC.x; E.z = eC.z; E.h = eC.h; s.fita(!settings.sound || opc.cassete === "sem" ? "sem" : ms && ms.def.id !== "biscate" ? "noturno" : opc.cassete); s.desenha({ eu: eC, trans: tr ? tr.L : [], f, mau, fixa, perto: modo === "menu" ? 4.5 : 0 }, dt); }

  /* ---------- Missões ---------- */
  const prepara = def => Object.assign({}, def, { passos: def.passos.map(p => p.em ? Object.assign({}, p, { x: berma[p.em].x, z: berma[p.em].z }) : p) });
  let atual = 0, vez = 0, doMenu = false;
  /* Muda de sítio ou de hora: o ecrã escurece enquanto as casas de lá se levantam. */
  async function viaja(hora, onde, depois) {
    const eu = ++vez, dura = motion() ? 170 : 0; solta(); poeModo("salta"); liga(R, "tapado", true); if (dura) await new Promise(r => setTimeout(r, dura)); if (fim || eu !== vez) return; onde(); s.marca(null); if (s.horaAtual !== hora) { await s.hora(hora); if (sm) sm.hora(hora); } s.dentro(opc.vista === "dentro"); s.salta(); await s.espera(C.x, C.z, C.h); if (fim || eu !== vez) return; poeRua(C); sobra = 0; depois(); desenha(0); await quadroNovo(); if (fim || eu !== vez) return; liga(R, "tapado", false); ult = performance.now(); if (document.hidden) pausa();
  }
  const tiraMau = () => { mau = null; if (sm) sm.caca(false); };
  function comeca(i, desde = 0, q = null) {
    atual = i; livre = false; oferta = null; rota = null; calaRadio(); mostraOferta(); tiraMau(); ligaSom(); if (sm) sm.historia(true); const def = prepara(MISSOES[i]), menu = doMenu; doMenu = false; if (!desde) cp = null;
    return viaja("noite", () => { if (q) { C = B.carro(q.x, q.z, q.h); copia(); } else if (def.onde === "casa" || menu || !C) partida(def.onde); C.dano = 0; povo(); ms = B.missao(def); ms.i = desde - 1; B.segue(ms, C); }, mudaPasso);
  }
  function mudaPasso() {
    if (ms.estado === "falhou") return falhou(); if (ms.estado === "feita") return feita(); ms.novo = false; const p = ms.passo; radio = (p.radio || []).slice(); tRota = 0; rota = null; if (ms.def.id === "biscate") { fixa = null; poeModo("corre"); s.marca({ x: p.x, z: p.z, raio: 3 }); return; }
    if (p.t !== "foge" && mau) tiraMau(); if (p.t === "fala") { s.marca(null); if (p.pessoa) povo(p.pessoa); fala(p); return; }
    fixa = null; conv = null; cp = { i: ms.i, x: C.x, z: C.z, h: C.h }; if (p.t === "vai") { povo(...(p.pessoa ? [[p.pessoa, p.em]] : [])); s.marca({ x: p.x, z: p.z, raio: 3 }); } else s.marca(null);
    if (p.t === "foge") { chamaMau(); if (sm) sm.caca(true); dizer("Despista o carro preto."); } poeModo("corre"); enquadra(); s.salta(); if (S.vezes < 3) { tDica = 9; } dizer(p.txt);
  }
  const dizer = t => { D.sr.textContent = t || ""; };
  /* O carro preto aparece numa rua perto, atrás de quem joga e fora da vista. */
  function chamaMau() { const p = {}; let m = null, nota = 1e9; for (let k = 0; k < 40; k++) { const a = C.h + Math.PI + (k % 2 ? 1 : -1) * k * .07, d = 34 + (k % 5) * 9, q = B.rua(C.x + Math.cos(a) * d, C.z + Math.sin(a) * d, 30, 4); if (!q) continue; B.em(q.r, q.s, p); const D2 = Math.hypot(p.x - C.x, p.z - C.z); if (D2 < 28) continue; const c = B.caminho(p.x, p.z, C.x, C.z), v = c ? c.L + 2 * Math.abs(D2 - 38) : 1e8; if (v < nota) { nota = v; m = { x: p.x, z: p.z, h: Math.atan2(C.z - p.z, C.x - p.x) }; } } m = m || { x: C.x - Math.cos(C.h) * 45, z: C.z - Math.sin(C.h) * 45, h: C.h }; mau = B.perseguidor(m.x, m.z, m.h); /* a estrada começa livre: ninguém é apanhado por causa de um carro que lá estava */ for (let i = tr.L.length - 1; i >= 0; i--) if (Math.hypot(tr.L[i].x - C.x, tr.L[i].z - C.z) < 110) tr.L.splice(i, 1); }
  function feita() {
    const def = ms.def; ms = null; rota = null; s.marca(null); if (sm) { sm.caca(false); sm.paga(); } if (def.id === "biscate") { S.euros += def.paga; guarda(); livre = true; toast("Biscate feito: menos " + euros(def.paga) + " na dívida."); tBisc = 22; povo(); return; }
    const novo = S.aberto <= atual; if (novo) S.aberto = atual + 1; guarda(); livre = true; povo(); res = { ok: true, def, novo }; C.dano = 0; solta(); poeModo("fim"); painel(); enquadra(); if (sm) sm.volume(false); Sala.trofeus && Sala.trofeus.ve && Sala.trofeus.ve();
  }
  function falhou() { const def = ms.def, porque = ms.perdeu; if (sm) { sm.caca(false); sm.falha(); } if (def.id === "biscate") { ms = null; rota = null; s.marca(null); livre = true; tBisc = 25; toast(porque + " Perdeste o biscate."); return; } res = { ok: false, def, porque }; solta(); poeModo("fim"); painel(); enquadra(); setTimeout(() => { if (sm && modo === "fim") sm.volume(false); }, 1600); }
  let res = null;
  const outraVez = () => cp ? comeca(atual, cp.i, cp) : comeca(atual);
  /* À solta. Quem vem do menu escolhe a hora e parte da avenida; quem acabou uma entrega segue dali, de noite. */
  function passeia() {
    calaRadio(); livre = true; ms = null; rota = null; tiraMau(); fixa = null; ligaSom(); if (sm) sm.historia(false); const pronto = () => { povo(); poeModo("corre"); enquadra(); s.salta(); tBisc = 14; tNel = 0; if (S.vezes < 3) tDica = 9; };
    if (doMenu || !C) { doMenu = false; return viaja(opc.hora, partidaLivre, pronto); } s.marca(null); solta(); pronto();
  }

  /* ---------- Conversas ----------
     De frente para quem fala, ou com o carro à vista quando é ao telefone. As letras aparecem a correr; um toque mostra a frase toda e outro passa à seguinte. */
  let conv = null;
  function fala(p) {
    conv = { p, k: 0, n: 0, t: 0 }; solta(); C.vx = C.vz = C.v = C.r = C.vl = C.vt = 0; const b = p.pessoa ? berma[p.pessoa[1]] : null; if (b) { const alt = p.pessoa[0] === "nelinho" ? 1.02 : 1.46, a = b.ph + (B.giro(Math.atan2(C.z - b.pz, C.x - b.px) - b.ph) > 0 ? -.42 : .42), d = alto > larg ? 3.3 : 2.9, y = B.altura(b.px, b.pz) + B.nivel(b.px, b.pz); fixa = [[b.px + Math.cos(a) * d, y + alt + .16, b.pz + Math.sin(a) * d], [b.px, y + alt - .06, b.pz], alto > larg ? 46 : 36]; }
    else { let me = null; for (const a of [2.5, -2.5, .7, -.7]) { const x = C.x + Math.cos(C.h + a) * 5.6, z = C.z + Math.sin(C.h + a) * 5.6, v = B.vista(C.x, C.z, x, z); if (!me || v > me.v) me = { v, x: C.x + (x - C.x) * Math.min(1, v * .85), z: C.z + (z - C.z) * Math.min(1, v * .85) }; } fixa = [[me.x, Math.max(B.altura(me.x, me.z) + .9, C.y + 1.25), me.z], [C.x, C.y + .75, C.z], alto > larg ? 56 : 42]; if (sm) sm.telefone(); }
    if (p.pessoa && p.pessoa[0] === "nelinho" && sm) sm.campainha(); poeModo("fala"); enquadra(); poeFala(); if (R.dataset.via === "teclas") D.fala.focus();
  }
  function poeFala() { const [q, t] = conv.p.f[conv.k], Q = QUEM[q]; cara(D.falaI, q); s.fala(q); poe(D.falaB, Q.nome); D.falaB.style.color = Q.cor; D.fala.classList.toggle("narra", q === "narra"); D.falaT._t = null; D.falaT.innerHTML = "<span></span><s></s>"; conv.t = 0; conv.n = 0; conv.txt = t; const [a, b] = D.falaT.children; a.textContent = motion() ? "" : t; b.textContent = motion() ? t : ""; if (!motion()) conv.n = t.length; }
  function andaFala(dt) { if (conv.n >= conv.txt.length) return; conv.t += dt; const n = Math.min(conv.txt.length, Math.floor(conv.t * 46)); if (n !== conv.n) { if (sm && n % 3 === 0) sm.letra(); conv.n = n; const [a, b] = D.falaT.children; a.textContent = conv.txt.slice(0, n); b.textContent = conv.txt.slice(n); if (n === conv.txt.length) s.fala(""); } }
  function segueFala() { if (modo !== "fala" || !conv) return; if (conv.n < conv.txt.length) { conv.n = conv.txt.length; const [a, b] = D.falaT.children; a.textContent = conv.txt; b.textContent = ""; s.fala(""); return; } if (++conv.k < conv.p.f.length) return poeFala(); conv = null; fixa = null; s.fala(""); if (document.activeElement === D.fala) D.fala.blur(); B.segue(ms, C); mudaPasso(); }
  /* O que se ouve sem parar o carro: chamadas curtas, recados e o que dizem da berma. */
  function diz(q, t, graca = false) { cara(D.radioI, q); s.fala(q, graca); D.radioP.innerHTML = (QUEM[q].nome ? '<b style="color:' + QUEM[q].cor + '">' + QUEM[q].nome + "</b> " : "") + esc(t); liga(R, "radio", true); tRadio = 3 + t.length * .055; }
  const calaRadio = () => { tRadio = 0; radio = []; liga(R, "radio", false); if (s) s.fala(""); };

  /* ---------- Biscates ---------- */
  function aceita() { if (!oferta || tRadio > 0 || !aCorrer()) return; const o = oferta; oferta = null; mostraOferta(); sound.tap(); livre = false; ms = B.missao(o); B.segue(ms, C); mudaPasso(); }
  function mostraOferta() { liga(D.biscate, "on", !!oferta); if (oferta) D.biscate.innerHTML = "<span><b>Biscate: " + euros(oferta.paga) + "</b><small>" + esc(oferta.passos[0].sitio) + ", em " + relogio(oferta.passos[0].tempo) + "</small></span><em>Aceitar</em>"; }
  function repor() { if (!aCorrer()) return; const q = B.rua(C.x, C.z, 200, 3); if (!q) return; const p = B.em(q.r, q.s, {}), d = q.r.so || Math.cos(C.h) * p.tx + Math.sin(C.h) * p.tz >= 0 ? 1 : -1, o = B.faixa(q.r, d, q.s), n = B.carro(p.x - p.tz * d * o, p.z + p.tx * d * o, Math.atan2(p.tz * d, p.tx * d)); n.dano = C.dano; C = n; copia(); s.salta(); tFora = 0; liga(D.repor, "on", false); }

  /* ---------- Mostradores ---------- */
  function hud(dt) {
    tHud -= dt; mini(); if (tHud > 0) return; tHud = .1; poe(D.vel, String(Math.round(C.v * 3.6))); const p = ms && ms.passo;
    if (p && p.t === "vai") { tRota -= .1; if (tRota <= 0) { tRota = 1; rota = B.caminho(C.x, C.z, p.x, p.z); } const d = rota ? rota.L : Math.hypot(p.x - C.x, p.z - C.z); poe(D.obj, p.txt); poe(D.sub, p.sitio + ", " + (Math.hypot(p.x - C.x, p.z - C.z) < 14 ? "para aqui" : d < 950 ? Math.max(10, Math.round(d / 10) * 10) + "\u00a0m" : (d / 1000).toFixed(1).replace(".", ",") + "\u00a0km")); }
    else if (p && p.t === "foge") { poe(D.obj, p.txt); poe(D.sub, ms.longe > .2 ? "Continua assim" : mau && mau.ve ? "Tem-te à vista" : "Anda à tua procura"); } else { poe(D.obj, "Dívida: " + euros(falta())); poe(D.sub, sabidas() + " de " + M.contam.length + " ruas"); }
    const c = p && p.t === "foge" ? lim(ms.longe / p.segundos, 0, 1) : ms && p ? B.carga(ms, C) : null; liga(D.caixa, "tem", c !== null); if (c !== null) { poe(D.cargaT, p.t === "foge" ? "Fuga" : "Caixa"); D.cargaI.style.transform = "scaleX(" + c.toFixed(2) + ")"; liga(D.carga, "mal", p.t !== "foge" && c < .4); } poe(D.tempo, p && p.tempo ? relogio(ms.falta) : ""); liga(D.tempo, "mal", !!(p && p.tempo && ms.falta < 20));
    const q = C.rua && C.rua.nome || "", fora = !C.rua || C.rua.c > 4; if (q && q !== ultRua && C.v > 1.5) { ultRua = q; const nova = M.contam.includes(q) && !S.ruas[q] && C.rua.c < 4 && B.dentro(M.limite, C.x, C.z); if (nova) { S.ruas[q] = 1; guarda(); } poe(D.ruaB, q); poe(D.ruaS, nova ? "Rua nova: " + sabidas() + " de " + M.contam.length : ""); D.rua.classList.add("on"); tNome = nova ? 4 : 2.6; if (nova && sm) sm.campainha(); }
    tFora = fora && C.v < 1.6 || C.v < .5 && (tc.acel || [...dedos.values()].includes("acel")) ? tFora + .1 : fora ? tFora : 0; liga(D.repor, "on", tFora > 2.5);
    if (livre && !ms && tRadio <= 0) { /* enquanto alguém fala, o biscate espera a sua vez */ if (oferta) { tOferta -= .1; if (tOferta <= 0) { oferta = null; tBisc = 30; mostraOferta(); } } else if ((tBisc -= .1) <= 0) { oferta = B.biscate(C, Math.random); tBisc = 5; if (oferta) { tOferta = 16; if (sm) sm.telefone(); } mostraOferta(); } }
    const n = berma.nelinho; if (tNel > 0) tNel -= .1; else if ((!ms || ms.def.id === "biscate") && C.v < 3 && Math.hypot(n.px - C.x, n.pz - C.z) < 9) { tNel = 14; if (sm) sm.campainha(); diz("nelinho", umDe(CONVERSA), true); }
    liga(D.dica, "on", tDica > 0 && tRadio <= 0 && !oferta); if (tDica > 0) poe(D.dica, R.dataset.via === "teclas" ? "Setas ou WASD para conduzir, espaço para o travão de mão, H para a buzina e C para mudar de vista." : (opc.volante === "botoes" ? "Usa as setas para virar" : "Desliza o polegar para virar") + (ms ? ". Segue a linha amarela do mapa e trava na coluna de luz." : ". Parado, o travão faz marcha atrás."));
  }

  /* ---------- Cada imagem ----------
     Usa-se o intervalo do ecrã, contado pela média, porque a hora que o navegador dá a cada imagem anda uns milésimos para trás e para a frente. */
  let per = 1 / 60, resto = 0, nA = 1, foraP = 0;
  function compasso(cru) { if (cru > .09) { resto = 0; return Math.min(cru, .1); } const n = Math.max(1, Math.round(cru / per)), d = cru / n - per, certo = Math.abs(d) < per * .3; foraP = certo && (n < 2 || n !== nA) ? 0 : foraP + 1; nA = n; if (foraP > 3 && cru > .004) { per = cru; foraP = 0; return cru; } if (!certo) return cru; per += d * .06; resto += cru - n * per; const q = lim(resto * .08, -per * .1, per * .1); resto -= q; return n * per + q; }
  /* a rua continua a andar, com o carro de quem joga parado */
  function parado(dt) { sobra += dt; let k = 0; outros.length = 0; outros.push(C); while (sobra >= DT && k++ < 6) { andaRua(C, outros); sobra -= DT; } if (sobra >= DT) sobra = 0; copia(); }
  /* Por trás do menu: o carro parado em sítios que se conhecem, com a câmara a andar devagar à volta dele. */
  let iv = -1, tv = 0, aMudar = false, pintado = false, espera = 0; const DURA = 18;
  function poeFundo() { const [x, z, X, Z] = FUNDOS[iv]; naFaixa(x, z, X, Z); doMenu = true; povo(); }
  const camFundo = u => { const [, , , , a0, a1, r] = FUNDOS[iv], a = C.h + (a0 + (a1 - a0) * u) * Math.PI / 180, d = r * (alto > larg ? 1.15 : 1); return [C.x + Math.cos(a) * d, C.z + Math.sin(a) * d, a]; };
  /* ninguém parado à frente da objetiva */
  const abreVista = () => { for (const u of [0, .5, 1]) { const [x, z] = camFundo(u); for (let i = gt.L.length - 1; i >= 0; i--) if (Math.hypot(gt.L[i].x - x, gt.L[i].z - z) < 7) gt.L.splice(i, 1); } };
  function fundo(dt) { const [, , , , , , , y0, y1, ya, ab] = FUNDOS[iv], u = Math.min(1, tv / DURA), pe = alto > larg, [x, z, a] = camFundo(u); fixa = [[x, Math.max(B.altura(x, z) + .5, C.y + y0 + (y1 - y0) * u), z], [C.x - Math.cos(a) * 3, C.y + ya, C.z - Math.sin(a) * 3], (ab || 42) * (pe ? 1.45 : 1)]; desenha(dt, sobra / DT); }
  async function mudaFundo(qual) { const eu = ++vez; aMudar = true; iv = qual === undefined ? (iv + 1) % FUNDOS.length : qual; liga(R, "tapado", true); if (motion()) await new Promise(r => setTimeout(r, 170)); if (fim || eu !== vez) return; poeFundo(); s.marca(null); if (s.horaAtual !== opc.hora) await s.hora(opc.hora); s.dentro(false); s.salta(); await s.espera(C.x, C.z, C.h); if (fim || eu !== vez) return; poeRua(C); abreVista(); tv = 0; aMudar = pintado = false; enquadra(); fundo(0); await quadroNovo(); if (!fim && eu === vez) liga(R, "tapado", false); }
  function quadro(agora) {
    if (fim) return; raf = requestAnimationFrame(quadro); const cru = (agora - ult) / 1000; ult = agora; if (!(cru > 0) || document.hidden) return; const dt = compasso(cru); gp = comandoDeJogo();
    if (modo === "menu") { if (modal.isOpen || aMudar || pintado && !motion()) return; espera += dt; if (espera < .031) return; const d = espera; espera = 0; tv += d; if (tv > DURA) return void mudaFundo(); parado(d); fundo(d); pintado = true; return; }
    if (modo === "fala") { andaFala(dt); parado(dt); desenha(dt, sobra / DT); if (sm) sm.anda(C, MOTOR[opc.motor], 0, true); return; }
    if (!aCorrer()) return; adapta(cru); sobra += dt; let n = 0; while (sobra >= DT && n < 7 && aCorrer()) { umPasso(); sobra -= DT; n++; } if (sobra >= DT) sobra = 0; if (!aCorrer()) { if (modo !== "salta") desenha(0); return; }
    if (ms && radio.length && ms.t > radio[0][0] && tRadio <= 0) { const [, q, t] = radio.shift(); if (sm && q !== "eu") sm.telefone(); diz(q, t); } if (tRadio > 0 && (tRadio -= dt) <= 0) { liga(R, "radio", false); s.fala(""); } if (tNome > 0 && (tNome -= dt) <= 0) D.rua.classList.remove("on"); if (tDica > 0 && tRadio <= 0) tDica -= dt; if (tLim > 0) tLim -= dt; if (tDono > 0) tDono -= dt; if (tApito > 0) tApito -= dt;
    for (const t of tr.L) if (t.buzina) { t.buzina = false; const d = Math.hypot(t.x - C.x, t.z - C.z); if (sm && d < 40 && tDono <= 0) { tDono = 5; sm.buzina(1 - d / 50, ((t.x - C.x) * -Math.sin(C.h) + (t.z - C.z) * Math.cos(C.h)) / 12); } }
    s.poeiras(C, dt); desenha(dt, sobra / DT); hud(dt); if (sm) sm.anda(C, MOTOR[opc.motor], opc.vista === "dentro" ? 1 : 0);
  }

  /* ---------- Menu, pausa e fim de missão: o mesmo painel ---------- */
  let antesDaPausa = "corre";
  function pausa() { if (modo !== "corre" && modo !== "fala") return; antesDaPausa = modo; solta(); poeModo("pausa"); if (sm) sm.volume(false); painel(); enquadra(); desenha(0); }
  function continua() { if (modo !== "pausa") return; if (document.activeElement && R.contains(document.activeElement)) document.activeElement.blur(); ligaSom(); poeModo(antesDaPausa); enquadra(); ult = performance.now(); }
  function menu() { ms = null; rota = null; livre = true; res = null; tiraMau(); s.marca(null); if (sm) sm.volume(false); calaRadio(); oferta = null; mostraOferta(); poeModo("menu"); painel(); enquadra(); return mudaFundo(); }
  const bt = (t, f, c, i) => { const b = el("button", { type: "button", class: "btn " + (c || "") }, (i || "") + "<span>" + t + "</span>"); b.onclick = f; D.acoes.appendChild(b); return b; };
  const vai = f => () => { sound.tap(); S.vezes++; guarda(); f(); };
  /* a hora do dia escolhe-se no menu e vê-se logo por trás */
  function poeHoras() { D.hora.innerHTML = ""; for (const [h, t] of HORAS) { const b = el("button", { type: "button", role: "radio", class: "dda-ceu " + h, "aria-checked": String(opc.hora === h) }, "<i></i><span>" + t + "</span>"); b.onclick = () => { if (opc.hora === h) return; sound.tap(); opc.hora = h; guarda(); poeHoras(); D.hora.querySelector("[aria-checked=true]").focus({ preventScroll: true }); mudaFundo(Math.max(0, iv)); }; D.hora.appendChild(b); } }
  function painel() {
    const p = modo === "pausa", f = modo === "fim"; D.acoes.innerHTML = ""; D.lista.innerHTML = ""; D.lista.hidden = D.hora.hidden = D.ato.hidden = p || f; const k = sabidas(); poe(D.ruas, k + " de " + M.contam.length + " ruas percorridas"); poe(D.conta, "Faltam " + euros(falta()));
    if (f && res.ok) { poe(D.capa, res.def.nome); poe(D.capaS, FINAIS[atual]); poe(D.conta, res.def.paga ? (res.novo ? "Menos " + euros(res.def.paga) + ". " : "") + "Faltam " + euros(falta()) : "Faltam " + euros(falta())); if (atual + 1 < MISSOES.length) bt(MISSOES[atual + 1].nome, vai(() => comeca(atual + 1)), "primary"); bt("Andar por Delães", vai(passeia), atual + 1 < MISSOES.length ? "" : "primary", ICO.carro); bt("Menu", menu, "", ui.ICON.flag); }
    else if (f) { poe(D.capa, res.porque.replace(/\.$/, "")); poe(D.capaS, "Podes voltar a tentar a partir da última paragem."); bt("Tentar outra vez", () => { sound.tap(); outraVez(); }, "primary", ICO.volta); bt("Andar por Delães", vai(passeia), "", ICO.carro); bt("Menu", menu, "", ui.ICON.flag); }
    else if (p) { poe(D.capa, "Em pausa"); poe(D.capaS, ms && ms.def.id !== "biscate" ? ms.def.nome : ms ? "Biscate em " + ms.passo.sitio : "À solta por Delães"); bt("Continuar", continua, "primary"); if (ms && ms.def.id !== "biscate" && cp && antesDaPausa === "corre") bt("Repetir", outraVez, "", ICO.volta); bt("Opções", opcoes, "", ICO.opcoes); bt("Menu", menu, "", ui.ICON.flag); }
    else {
      poe(D.capa, "Dívida"); poe(D.capaS, S.aberto >= MISSOES.length ? "O primeiro ato está feito. O resto da história vem a caminho." : S.aberto ? "O teu irmão deixou-te contas por pagar." : EU.nome + ", acabado de chegar de França. O teu irmão deixou-te um " + EU.carro + " de " + EU.ano + " e oitenta mil euros. A dever.");
      poeHoras(); bt("Andar por Delães", vai(passeia), "primary", ICO.carro); bt("Opções", opcoes, "so", ICO.opcoes).setAttribute("aria-label", "Opções"); poe(D.ato, "A história, de noite");
      MISSOES.forEach((m, i) => { const feito = i < S.aberto, pode = i <= S.aberto, b = el("button", { type: "button", class: "dda-missao" + (feito ? " feita" : i === S.aberto ? " agora" : "") }, "<i>" + (feito ? ICO.visto : i + 1) + "</i><b>" + m.nome + "</b><span>" + (feito ? "Repetir" : pode ? m.paga ? euros(m.paga) : "" : "Fechada") + "</span>"); if (!pode) b.disabled = true; else b.onclick = vai(() => comeca(i)); D.lista.appendChild(b); });
    }
    D.acoes.dataset.n = D.acoes.children.length; D.planta.setAttribute("aria-label", "Mapa de Delães, com " + k + " ruas percorridas de " + M.contam.length); planta(); const b = D.acoes.querySelector(".primary"); if (b && R.dataset.via === "teclas") b.focus();
  }
  function opcoes() {
    const c = el("div", { class: "dda-opc" }), linha = (t, k, itens, sub, depois) => { const f = el("div", { class: "field col" }, '<span class="lbl">' + t + (sub ? "<small>" + sub + "</small>" : "") + "</span>"); f.appendChild(ui.seg(itens.map(([id, label]) => ({ id, label })), opc[k], v => { opc[k] = v; guarda(); poeOpc(); if (depois) depois(v); }, t)); c.appendChild(f); };
    linha("Virar", "volante", [["polegar", "Polegar"], ["botoes", "Botões"]]); linha("Resposta do volante", "resposta", [["suave", "Suave"], ["normal", "Normal"], ["direta", "Direta"]]); linha("Lado do volante", "mao", [["esquerda", "Esquerdo"], ["direita", "Direito"]], "Os pedais ficam do outro lado.");
    linha("Vista", "vista", [["tras", "Atrás do carro"], ["dentro", "Ao volante"]], "", () => { if (modo !== "menu") poeVista(); }); linha("Trânsito", "transito", [[true, "Com"], [false, "Sem"]], "", () => { if (modo !== "menu") poeRua(C); });
    linha("Rádio-cassetes", "cassete", [["guitarra", "Guitarra"], ["concertina", "Concertina"], ["noturno", "Noturno"], ["sem", "Sem"]], "Na história toca sempre o Noturno.", v => { if (sm) sm.cassete(v); }); linha("Volume do motor", "motor", [["normal", "Normal"], ["baixo", "Baixo"], ["sem", "Sem"]]);
    linha("Imagem", "imagem", [["auto", "Automática"], ["leve", "Mais leve"]], "Muda quando voltares a abrir o jogo.");
    const f = el("div", { class: "field" }, '<span class="lbl" id="dda-som">Sons</span>'), b = el("button", { class: "switch", role: "switch", "aria-checked": String(!!settings.sound), "aria-labelledby": "dda-som" }); b.onclick = () => { const v = !settings.sound; setSetting("sound", v); b.setAttribute("aria-checked", String(v)); if (v) sound.place(); }; f.appendChild(b); c.appendChild(f); modal.open({ title: "Opções", body: c, actions: [{ label: "Pronto", primary: true }] });
  }

  /* ---------- Carregar ----------
     Primeiro o mapa, que é pequeno e se vai desenhando; depois o resto, que só vem pela rede da primeira vez. */
  const G2 = S.gpu || {}, fraco = leve || G2.v === "fraco", justo = G2.v === "justo";
  try {
    await quadroNovo(); dm = Math.min(2, devicePixelRatio || 1); const cv = D.carrega.querySelector("canvas"), tx = D.carrega.querySelector("p"), sai = () => { if (!vivo()) { fim = true; corta.abort(); throw new Error("saiu"); } }, barra = v => { D.barra.style.transform = "scaleX(" + lim(v, 0, 1).toFixed(3) + ")"; if (M) planta(cv, Math.min(1, v * 1.5)); };
    const nomes = Object.keys(FICHEIROS), vem = await porVir(nomes), base = vem > 1e6 ? .62 : .06, mapa = (await traz(["mapa"], undefined, corta.signal)).mapa; sai(); const P = desfaz(mapa), J = P.json("geral");
    M = B.mapa({ vias: P.json("vias"), casas: P.json("casas"), rua: P.json("rua"), arv: arvores(P.bytes("arv"), J.arv), esp: J.esp, jogo: J.jogo, R: J.R, altura: relevo(P.bytes("alt"), J.alt), classes: J.classes }); barra(.02); await quadroNovo(); sai();
    let antes = 0; const dados = await traz(nomes, (a, t) => { if (performance.now() - antes < 90 && a < t) return; antes = performance.now(); if (vem > 1e6) poe(tx, "A trazer Delães: " + mb(Math.max(0, a - (t - vem))) + " de " + mb(vem) + " MB"); barra(.02 + (base - .02) * a / t); if (!vivo()) corta.abort(); }, corta.signal); sai(); dados.mapa = mapa; for (const k of ["ronco", "sons", "guitarra", "concertina"]) { pac[k] = dados[k]; delete dados[k]; }
    folhaCaras = URL.createObjectURL(new Blob([dados.retratos], { type: "image/jpeg" })); delete dados.retratos; const conta = async (v, t) => { if (t) poe(tx, t); barra(base + (1 - base) * v); await quadroNovo(); sai(); };
    s = await cena(D.tela, dados, { hora: opc.hora, sombra: fraco ? 1024 : justo ? 1536 : 2048, amostras: fraco ? 2 : 4, vista: B.vista }, conta); /* os céus ficam: só se abrem quando se muda de hora */ for (const k in dados) if (!k.startsWith("ceu-")) delete dados[k]; M.classe = s.V.classe; for (const k in SITIOS) berma[k] = beira(...SITIOS[k]); fazFolha(); if (!S.gpu && S.escala === 1 && justo) S.escala = .85; longe(); iv = 0; poeFundo(); modo = "menu"; tamanho(); modo = "carrega";
    await s.espera(C.x, C.z, C.h, v => conta(.87 + .11 * v, "A chegar à avenida")); poeRua(C); s.aquece({ eu: C, trans: tr.L }); await conta(1, "Pronto");
  } catch (e) {
    if (s) try { s.larga(); } catch (x) {} if (folhaCaras) URL.revokeObjectURL(folhaCaras); const arruma = () => { fim = true; corta.abort(); R.remove(); if (!document.querySelector(".dda")) raiz.classList.remove("dda-cheio", "dda-corre"); }; if (fim || !vivo()) { arruma(); return null; }
    fim = true; console.error(e); D.carrega.querySelector("div").innerHTML = "<h3>Dívida</h3><p>" + (navigator.onLine === false ? "Falta a internet para trazer Delães pela primeira vez." : s || M && C ? "Este aparelho não conseguiu abrir o jogo em 3D. Fecha outras aplicações e tenta outra vez." : "Não foi possível trazer Delães. Vê a ligação à internet e tenta outra vez: o que já veio fica guardado.") + "</p>"; return { fecha: arruma, pausa() {} };
  }

  /* ---------- Ligações ---------- */
  R.addEventListener("click", e => { const b = e.target.closest("[data-a]"), f = b && { pausa, aceita, repor, vista, segue: segueFala }[b.dataset.a]; if (f) f(); });
  const escondido = () => { if (document.hidden) { pausa(); if (sm) sm.volume(false); } else ult = performance.now(); }, ligou = () => { comandoJogo = true; }, perdeu = e => { e.preventDefault(); pausa(); toast("O 3D parou. Sai do jogo e volta a entrar.", 6000); };
  addEventListener("keydown", tecla, true); addEventListener("keyup", tecla, true); addEventListener("blur", pausa); document.addEventListener("visibilitychange", escondido); addEventListener("gamepadconnected", ligou); D.tela.addEventListener("webglcontextlost", perdeu); let tRes = 0; vigia = new ResizeObserver(() => { cancelAnimationFrame(tRes); tRes = requestAnimationFrame(() => { if (!fim) tamanho(); }); }); vigia.observe(R);
  if (!R.dataset.via) R.dataset.via = matchMedia("(hover:hover) and (pointer:fine)").matches && !("ontouchstart" in window) ? "teclas" : "toque"; poeModo("menu"); painel(); enquadra(); fundo(0); D.carrega.classList.add("sai"); S.escala = Math.min(1, S.escala * 1.06); ult = performance.now(); raf = requestAnimationFrame(quadro);
  return {
    pausa,
    fecha() { if (fim) return; fim = true; vez++; corta.abort(); cancelAnimationFrame(raf); vigia.disconnect(); removeEventListener("keydown", tecla, true); removeEventListener("keyup", tecla, true); removeEventListener("blur", pausa); document.removeEventListener("visibilitychange", escondido); removeEventListener("gamepadconnected", ligou); D.tela.removeEventListener("webglcontextlost", perdeu); poeModo("fora"); if (sm) sm.fecha(); s.larga(); URL.revokeObjectURL(folhaCaras); R.remove(); raiz.classList.remove("dda-cheio", "dda-corre"); },
    /* para os testes: o estado, e andar muitos passos de uma vez com um condutor de confiança */
    _: { get C() { return C; }, set C(v) { C = v; copia(); }, get modo() { return modo; }, get ms() { return ms; }, get mau() { return mau; }, get tr() { return tr; }, get gt() { return gt; }, get som() { return sm; }, get oferta() { return oferta; }, get aMudar() { return aMudar; }, S, s, opc, berma, M, FUNDOS, comeca, passeia, menu, mudaFundo, pausa, continua, segueFala, aceita, outraVez, vista, apita, diz, falta, sabidas, comandos, hud, desenha, propoe() { oferta = B.biscate(C, B.acaso(4)); tOferta = 16; mostraOferta(); },
      avanca(n, arte = 1) { let est = {}, r = null, t = 0; autom = () => { const a = alvoDe(); if (a) { if (!r || r.de !== a) { const q = B.caminho(C.x, C.z, a.x, a.z); r = { de: a, P: q ? q.P.concat([[a.x, a.z]]) : [[a.x, a.z]] }; est = {}; } return B.piloto(C, r.P, est, arte); } if (mau) { t -= DT; if (!r || r.de !== mau || t <= 0) { t = 25; r = { de: mau, P: null }; let m = 0; for (const k in berma) { const b = berma[k], d = Math.hypot(b.x - C.x, b.z - C.z); if (d > m) { const q = B.caminho(C.x, C.z, b.x, b.z); if (q) { m = d; r.P = q.P; } } } est = {}; } return B.piloto(C, r.P, est, 1.7); } return { vol: 0, ac: 0, tr: 0, mao: false }; }; for (let k = 0; k < n && aCorrer(); k++) { umPasso(); if (aCorrer() && k % 6 === 0) { tHud = 0; hud(.1); } } autom = null; if (aCorrer()) desenha(0); } }
  };
}
