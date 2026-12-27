/* Rali — o jogo: escolha do troço, menu, partida, relógio, notas do navegador, comandos, fantasmas, resultado e gravação das passagens.
   A física está em js/logic/rali.js (o servidor corre a mesma) e o desenho em cena.js; aqui decide-se o que acontece e quando. */
import "../data/rali.js";
import "../logic/rali.js";
import { inclinacao, ajudado } from "../volante.js";
import { cena } from "./cena.js";
import { frases, avisa, FALAS } from "./navegador.js";
import { som, caixa } from "./som.js";
import { mapa, contorno, sinal as icone } from "./mapa.js";

const B = SalaLogica.rali, { DT, PILOTOS, PARCIAIS } = B, { el, esc, store, settings, setSetting, toast, modal, ranking, stats, ui, vibrate, motion, sound } = Sala;
const lim = (v, a, b) => v < a ? a : v > b ? b : v, sinal = (v, n = 1) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(n), umDe = l => l[Math.floor(Math.random() * l.length)];
const COR = { pedro: [1, .55, .32], tomas: [.78, .87, 1], ogiva: [1, .8, .3], lobo: [.36, .6, 1], amigo: [1, .45, .8], eu: [.72, 1, .86] }, MAIS_RAPIDO = PILOTOS[PILOTOS.length - 1].id, MOTOR = { normal: 1, baixo: .45, sem: 0 }, FIM_LOG = B.LOG_MAX / 2 - 8;
/* As opções e o que cada uma aceita; a primeira é a de origem. No computador, com rato e teclado, o carro acelera sozinho de origem; no telemóvel há os dois pedais. */
const RATO = matchMedia("(hover:hover) and (pointer:fine)").matches;
const OPCOES = { ajuda: RATO ? ["normal", "manual", "facil"] : ["manual", "normal", "facil"], volante: ["polegar", "botoes", "inclinar"], resposta: ["normal", "suave", "direta"], mao: ["esquerda", "direita"], voz: [true, false], fantasma: [true, false], camara: ["longe", "capo", "cabina"], motor: ["normal", "baixo", "sem"], rival: ["auto", "eu"].concat(PILOTOS.map(p => p.id)) };
const ICO = {
  pausa: '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>',
  camara: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  opcoes: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>',
  outra: '<svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2.2-5.1"/><path d="M4 4v4.5h4.5"/></svg>',
  desafia: '<svg viewBox="0 0 24 24"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5L18 3h3v3l-3.5 3.5"/><path d="M5 14l4 4M7 17l-3 3M3 19l2 2"/></svg>',
  segue: '<svg viewBox="0 0 24 24"><path d="M5 12h13M12.5 6.5L18 12l-5.5 5.5"/></svg>',
  carro: '<svg viewBox="0 0 40 18" aria-hidden="true"><path d="M2 12l1-4 7-1.500L15 2h12l5 5 5 1.5 1 4.500H2z"/><circle cx="9.5" cy="13" r="3.8"/><circle cx="30" cy="13" r="3.8"/></svg>'
};

/* Um ecrã de jogo dentro de sitio. G vem do js/games/rali.js. Devolve { fecha, pausa }. */
export async function abre(sitio, G) {
  const { ID, LOTE, tempo, vivo, TROCOS, duelo } = G, M = Object.assign({ vezes: 0, escala: 1, opc: {}, trocos: {} }, store.get(ID, {})), opc = {}, guarda = () => { M.opc = opc; store.set(ID, M); };
  /* O que está guardado pode vir de uma importação: só se aproveita o que faz sentido. */
  for (const k in OPCOES) opc[k] = M.opc && OPCOES[k].includes(M.opc[k]) ? M.opc[k] : OPCOES[k][0]; if (!(M.escala > .5 && M.escala <= 1)) M.escala = 1; M.vezes = +M.vezes || 0; if (!M.trocos || typeof M.trocos !== "object" || Array.isArray(M.trocos)) M.trocos = {};
  for (const { id } of TROCOS) { const q = M.trocos[id] && typeof M.trocos[id] === "object" ? M.trocos[id] : M.trocos[id] = {}; if (!(q.melhor && q.melhor.ms > 0 && Array.isArray(q.melhor.parciais) && q.melhor.parciais.length === 2)) q.melhor = null; if (!PILOTOS.some(p => p.medalha === q.medalha)) q.medalha = ""; }
  const raiz = document.documentElement, R = el("div", { class: "ra" }, `
    <canvas class="ra-tela" role="img" aria-label="A estrada, vista do carro"></canvas><div class="ra-chao"></div>
    <div class="ra-toque" aria-hidden="true"><div class="ra-metade trava"><span>Travão</span></div><div class="ra-metade acel"><span>Acelerador</span></div><div class="ra-nivel"><i></i></div><div class="ra-leme"><i></i></div><div class="ra-setas"><b class="e"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></b><b class="d"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></b></div><div class="ra-pedal trava"><span>Travão</span></div><div class="ra-pedal acel"><span>Acelerador</span></div><div class="ra-alavanca"><svg viewBox="0 0 24 24"><path d="M4.500 20.500h9M9 20.500L16.500 7"/><path d="M15.700 8.500l2.600-4.700" stroke-width="5.200"/></svg><span>Travão de&nbsp;mão</span></div></div>
    <div class="ra-hud" aria-hidden="true"><div class="ra-rel"><b>0:00.0</b><span><i></i><i></i><i></i></span></div><b class="ra-dif"></b><div class="ra-notas"><div class="a"></div><div class="b"></div></div><div class="ra-mapa"><canvas></canvas><i class="f"></i><i class="e"></i></div><div class="ra-vel"><b>0</b><small>km/h</small><em>1</em><span><i></i></span></div><p class="ra-dica"></p><b class="ra-nome"></b></div>
    <div class="ra-bts"><button class="icon-btn" type="button" data-a="camara" aria-label="Mudar de câmara">${ICO.camara}</button><button class="icon-btn" type="button" data-a="pausa" aria-label="Pausa">${ICO.pausa}</button></div>
    <p class="ra-aviso" role="status"></p><button class="btn primary ra-repor" type="button" data-a="repor">Voltar à estrada</button>
    <div class="ra-conta" aria-hidden="true"></div>
    <section class="ra-painel" aria-label="Rali"><div class="ra-capa"><div><h3></h3><p class="ra-sub"></p><div class="ra-pistas" role="radiogroup" aria-label="Troço"></div><p class="ra-dados"></p><div class="ra-fim"></div></div><div class="ra-fita"><canvas></canvas><i></i></div></div>
      <div class="ra-lado"><p class="ra-pergunta" id="ra-perg">Quem queres perseguir?</p><div class="ra-tabela" role="radiogroup" aria-labelledby="ra-perg"></div><div class="ra-acoes"></div></div></section>
    <div class="ra-carrega"><div><h3>Rali</h3><b></b><canvas></canvas><p role="status">A abrir a estrada</p></div></div>
    <p class="sr" role="status" data-v="fala"></p>`), q = s => R.querySelector(s), D = {};
  for (const [k, s] of Object.entries({ tela: ".ra-tela", toque: ".ra-toque", leme: ".ra-leme", setaE: ".ra-setas .e", setaD: ".ra-setas .d", pTrava: ".ra-pedal.trava", pAcel: ".ra-pedal.acel", alavanca: ".ra-alavanca", mTrava: ".ra-metade.trava", mAcel: ".ra-metade.acel", nivel: ".ra-nivel i", rel: ".ra-rel b", tercos: ".ra-rel span", dif: ".ra-dif", n1: ".ra-notas .a", n2: ".ra-notas .b", mapa: ".ra-mapa canvas", mE: ".ra-mapa .e", mF: ".ra-mapa .f", vel: ".ra-vel b", mud: ".ra-vel em", rpm: ".ra-vel span i", dica: ".ra-dica", nome: ".ra-nome", aviso: ".ra-aviso", conta: ".ra-conta", capa: ".ra-capa h3", sub: ".ra-sub", pistas: ".ra-pistas", fita: ".ra-fita canvas", fE: ".ra-fita i", dados: ".ra-dados", res: ".ra-fim", perg: ".ra-pergunta", tabela: ".ra-tabela", acoes: ".ra-acoes", carrega: ".ra-carrega", fala: "[data-v=fala]" })) D[k] = q(s);
  const poe = (n, v) => { if (n._t !== v) { n._t = v; n.textContent = v; } }; /* só mexe na página quando o texto muda */
  const cx = caixa(); let fim = false, modo = "", s = null, sm = null, raf = 0, ult = 0, luzAtiva = null, vigia = null;
  /* O troço em que se está: P é a estrada, N o que se guarda dela (a melhor passagem e a medalha), refs as passagens de referência e FR o que diz o navegador. */
  let id = "", P = null, N = null, refs = null, FR = []; const refsDe = {}, chave = () => ID + ":passagem:" + id, contornos = {}; for (const t of TROCOS) contornos[t.id] = contorno(B.usa(t.id), 38, 26);
  function escolhe(t) { id = t; B.usa(id); P = B.ideal(); N = M.trocos[id]; refs = refsDe[id] || (refsDe[id] = {}); FR = frases(P); }
  sitio.appendChild(R); raiz.classList.add("ra-cheio");
  const aCorrer = () => modo === "corre" || modo === "partida";
  function poeModo(m) { modo = m; R.dataset.modo = m; raiz.classList.toggle("ra-corre", aCorrer() || m === "retoma"); acorda(aCorrer()); }
  function poeOpc() { R.dataset.ajuda = opc.ajuda; R.dataset.volante = opc.volante; R.dataset.mao = opc.mao; R.dataset.camara = opc.camara; }
  /* O ecrã não se apaga a meio de um troço. */
  async function acorda(on) { try { if (on && !luzAtiva && navigator.wakeLock) { luzAtiva = await navigator.wakeLock.request("screen"); if (!aCorrer()) acorda(false); } else if (!on && luzAtiva) { const l = luzAtiva; luzAtiva = null; await l.release(); } } catch (e) { luzAtiva = null; } }

  poeModo("carrega"); poeOpc(); escolhe(duelo ? duelo.d : TROCOS.some(t => t.id === M.troco) ? M.troco : TROCOS[0].id);
  const quadroNovo = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))), dp = Math.min(2, devicePixelRatio || 1);

  /* ---------- Passagens de referência: as dos pilotos da casa e a melhor de quem joga ----------
     De cada uma guardam-se os comandos e o tempo em cada metro (T), para a diferença em direto. */
  function mede(v) {
    const T = new Float32Array(P.n + 1); let k = B.PARTIDA, da = k, ta = 0;
    const r = B.repetir(v, c => { const d = c.s, t = c.ms ? c.ms / 1000 : c.t; for (; k <= P.n && k <= d; k++) T[k] = ta + (t - ta) * lim((k - da) / Math.max(1e-6, d - da), 0, 1); da = Math.max(da, d); ta = t; });
    return r.erro ? null : { log: B.le(v.log), ms: r.ms, parciais: r.parciais, T };
  }
  function minha() { const v = store.get(chave(), null); if (!v || !N.melhor) return null; const r = mede(v); return r && r.ms === N.melhor.ms ? r : null; }
  const tempoEm = (r, d) => { const x = lim(d, 0, P.n), i = Math.min(P.n - 1, Math.floor(x)); return r.T[i] + (r.T[i + 1] - r.T[i]) * (x - i); };
  /* Quem se persegue: o que se escolheu ou, em automático, o próximo piloto da casa por bater; depois, a melhor passagem de quem joga. */
  function rival() { if (duelo && refs[segue]) return segue; if (opc.rival !== "auto" && refs[opc.rival]) return opc.rival; for (const p of P.pilotos) if (!N.melhor || N.melhor.ms >= p.ms) return p.id; return refs.eu ? "eu" : MAIS_RAPIDO; }
  /* Num duelo (js/amigos.js e js/core.js) persegue-se o amigo, se o carro dele veio com o desafio. Conta a primeira passagem que chegar à meta; as seguintes já são só para quem joga. */
  let segue = "amigo", entregue = false, porEntregar = 0; const passagem = l => ({ b: "", o: {}, rota: B.escreve(l), t: 0, v: 0, un: "" });
  function chamaAmigo() { if (!duelo || duelo.espera || refs.amigo) return; const t = Sala.fantasma.registo(), r = t && mede({ log: t }); if (r && r.ms === LOTE - duelo.s) refs.amigo = r; }
  function entrega() { const ms = porEntregar; if (!ms) return; porEntregar = 0; Sala.finish({ game: ID, duel: duelo, score: LOTE - ms, time: Math.round(ms / 1000), won: true }); }
  function desafia() { const m = refs.eu; if (!m) return; sound.tap(); const b = Sala.duel.newSeed(); G.prova(Object.assign(passagem(m.log), { b })); Sala.duel.challenge(ID, { d: id, b, s: LOTE - m.ms, t: Math.round(m.ms / 1000), p: 0, w: 1 }); }
  const nomeDe = q => q === "amigo" ? duelo.n : q === "eu" ? "a tua melhor passagem" : (PILOTOS.find(p => p.id === q) || {}).nome || "";

  /* ---------- Tamanho, resolução e ecrã ---------- */
  let larg = 1, alto = 1, fm = null, fp = null; const re = { soma: 0, n: 0, lentas: 0, antes: 0, mexeu: false, falhas: 0, fixa: false, espera: 2 };
  function dpr() { const d = Math.min(devicePixelRatio || 1, 2), teto = Math.sqrt(2.3e6 / (larg * alto)); return Math.max(.6, Math.min(d, teto) * M.escala); }
  function tamanho() {
    larg = R.clientWidth || innerWidth; alto = R.clientHeight || innerHeight; const pe = alto > larg; R.dataset.lado = pe ? "alto" : "largo"; s.tamanho(larg, alto, dpr());
    /* No iPhone, a aplicação instalada pode ficar mais curta do que o ecrã (falha do sistema, WebKit 313800): sobra em baixo uma faixa onde não se consegue desenhar, só dar cor. A imagem acaba nessa cor. */
    const falta = pe && navigator.standalone === true ? screen.height - alto : 0; R.classList.toggle("curto", falta > 20 && falta < 110);
    fm = mapa(D.mapa, P, pe ? larg < 375 ? 76 : 92 : 112, pe ? 52 : 56, dp); fm.desenha(1, 2.2); poeFita(); enquadra(); pintado = false; if (modo === "pausa" || modo === "retoma") desenha(0, 1);
  }
  function poeFita() {
    const c = D.fita.parentNode, q = c.closest(".ra-painel"), w = Math.min(420, c.clientWidth); let h = Math.min(w * .42, alto * (larg > alto ? .34 : .17)); if (w < 40) return;
    if (alto > larg) { D.fita.style.height = h + "px"; h = Math.max(50, h - Math.max(0, q.scrollHeight - q.clientHeight)); } /* de pé, se o painel não cabe, encolhe o desenho da estrada, para os botões de baixo não ficarem cortados */
    fp = mapa(D.fita, P, w, h, dp); fp.desenha(1, 3);
  }
  /* No menu o carro aparece no bocado de ecrã que o painel deixa livre. A conduzir de pé, sobe o que for preciso para não ficar atrás da velocidade. */
  const enquadra = () => {
    if (modo !== "menu" && modo !== "fim") { const v = alto > larg ? D.vel.parentNode.offsetTop : 0; return s.desvia(0, v ? Math.max(0, .745 - (v - 6) / alto) : 0); }
    if (alto >= larg) return s.desvia(0, .21); const livre = larg - R.querySelector(".ra-lado").offsetWidth; livre > 760 ? s.desvia(.5 - (livre + 470) / 2 / larg, .04) : s.desvia(.5 - livre * .56 / larg, .16);
  };

  /* Se o aparelho não aguenta, desenha com menos pontos; se isso não ajudar, o limite é outro (poupança de bateria) e volta atrás. */
  function adapta(dt) {
    /* uma imagem demorada é um soluço e não conta; muitas seguidas são um aparelho muito fraco, que vai logo para o mínimo */
    if (dt >= .1) { if (++re.lentas > 12 && M.escala > .56) { re.lentas = 0; M.escala = .55; s.tamanho(larg, alto, dpr()); guarda(); } return; } re.lentas = 0;
    re.soma += dt; if (++re.n < 50) return; const m = re.soma / re.n * 1000; re.soma = re.n = 0; if (re.espera > 0) { re.espera--; return; } if (re.fixa || m < 18.9) { re.mexeu = false; return; }
    if (re.mexeu && m > re.antes * .94 && ++re.falhas > 1) { re.fixa = true; M.escala = Math.min(1, M.escala / .72); s.tamanho(larg, alto, dpr()); guarda(); return; }
    if (M.escala > .56) { re.antes = m; re.mexeu = true; re.espera = 1; M.escala = Math.max(.55, M.escala * .85); s.tamanho(larg, alto, dpr()); guarda(); }
  }

  /* ---------- Comandos: polegar, botões, inclinação, teclado e comando de jogos ---------- */
  const leme = { id: null, x: 0, v: 0, y: 0 }, dedos = new Map(), tc = {}, inc = { v: 0, ok: false, pediu: false }; let kv = 0, pedeRepor = false, comandoJogo = false, gA = {};
  const alcance = () => ({ suave: 84, normal: 62, direta: 44 })[opc.resposta] || 62, curva = v => { const a = Math.min(1, Math.abs(v)); return (v < 0 ? -1 : 1) * (a * .62 + a * a * .38); };
  function solta() { leme.id = null; leme.v = 0; dedos.clear(); for (const k in tc) tc[k] = false; kv = 0; pinta(); }
  function pinta() {
    const z = [...dedos.values()]; for (const [id, n] of [["trava", D.pTrava], ["acel", D.pAcel], ["trava", D.mTrava], ["acel", D.mAcel], ["mao", D.alavanca], ["e", D.setaE], ["d", D.setaD]]) n.classList.toggle("on", z.includes(id)); D.leme.classList.toggle("on", leme.id !== null);
    D.leme.style.cssText = leme.id === null ? "" : "left:" + leme.x + "px;top:" + leme.y + "px;--k:" + (leme.v0 * 46).toFixed(1) + "px";
  }
  /* Carrega-se no que se vê: cada dedo fica com o comando desenhado que tem mais perto, medido no ecrã quando lá pousa. Assim nunca há um sítio
     para o desenho e outro para o dedo, seja qual for o tamanho, a posição do telemóvel, o entalhe ou o lado do volante.
     O travão de mão está por cima dos pedais, e o polegar pode subir até ele sem levantar; mas só conta dentro do desenho, ou mesmo à beira dele para quem lá pousa o dedo. Mais acima continua a ser o pedal, para ninguém o puxar sem querer a acelerar.
     A inclinar é o único botão: no resto, a metade esquerda do ecrã trava e a direita acelera; se o carro acelera sozinho, trava-se em qualquer sítio. */
  let alvos = []; const PARES = { e: "ed", d: "ed", trava: "pedais", acel: "pedais", mao: "pedais", leme: "leme" }, longe = (r, x, y) => Math.max(r.left - x, x - r.right, r.top - y, y - r.bottom); /* longe: a que distância do desenho está o dedo; dentro dele, menos de zero */
  function olha() { alvos = []; for (const [id, n] of [["leme", D.leme], ["e", D.setaE], ["d", D.setaD], ["trava", D.pTrava], ["acel", D.pAcel], ["mao", D.alavanca]]) { const r = n.getBoundingClientRect(); if (r.width && !(id === "leme" && leme.id !== null)) alvos.push({ id, r }); } }
  function alvo(x, y, antes) { /* antes: o comando que o dedo já tem; só muda para outro do mesmo grupo */
    const lm = alvos.reduce((l, a) => a.id === "mao" ? longe(a.r, x, y) : l, 99); if (opc.volante === "inclinar") return { id: lm < 0 ? "mao" : opc.ajuda === "manual" && x >= larg / 2 ? "acel" : "trava" };
    let m = null, perto = 1e9; for (const a of alvos) if (a.id === "mao" ? antes === "mao" || lm < (antes ? 0 : 14) && (!antes || PARES[antes] === "pedais") : !antes || PARES[a.id] === PARES[antes]) { const l = Math.max(a.r.left - x, x - a.r.right, 0) + Math.max(a.r.top - y, y - a.r.bottom, 0) * .01; if (l < perto) { perto = l; m = a; } } return m;
  }
  function vira(x) { const a = alcance(), d = x - leme.x; if (d > a) leme.x += d - a; else if (d < -a) leme.x += d + a; leme.v0 = lim((x - leme.x) / a, -1, 1); leme.v = curva(leme.v0); }
  function toca(e) {
    if (!aCorrer() && modo !== "retoma") return; R.dataset.via = "toque"; const x = e.clientX, y = e.clientY; olha(); const a = alvo(x, y); if (!a) return; try { D.toque.setPointerCapture(e.pointerId); } catch (q) {}
    if (a.id === "leme") { /* o volante vem para baixo do polegar; mas quem carrega numa das setas desenhadas nele quer virar já para esse lado */
      const cx = (a.r.left + a.r.right) / 2, cy = (a.r.top + a.r.bottom) / 2, seta = Math.abs(x - cx) > 36 && Math.abs(x - cx) < a.r.width / 2 + 10 && Math.abs(y - cy) < a.r.height / 2 + 14;
      Object.assign(leme, { id: e.pointerId, x: seta ? cx : x, y: seta ? cy : lim(y, alto * .5, alto - 54), v: 0, v0: 0 }); if (seta) vira(x);
    } else dedos.set(e.pointerId, a.id); if (a.id === "mao") vibrate(12); pinta();
  }
  function arrasta(e) {
    if (e.pointerId === leme.id) { vira(e.clientX); pinta(); return; }
    const antes = dedos.get(e.pointerId), a = antes && alvo(e.clientX, e.clientY, antes); if (a && a.id !== antes) { dedos.set(e.pointerId, a.id); if (a.id === "mao") vibrate(12); pinta(); } /* o dedo pode passar de um pedal para o outro, ou de uma seta para a outra, sem levantar */
  }
  function larga(e) { if (e.pointerId === leme.id) { leme.id = null; leme.v = 0; } dedos.delete(e.pointerId); pinta(); }
  D.toque.addEventListener("pointerdown", toca); D.toque.addEventListener("pointermove", arrasta); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) D.toque.addEventListener(n, larga);
  for (const n of ["touchstart", "touchmove"]) D.toque.addEventListener(n, e => { if (aCorrer() || modo === "retoma") e.preventDefault(); }, { passive: false }); D.toque.addEventListener("contextmenu", e => e.preventDefault());
  /* Inclinar o telemóvel como um volante: conta o ângulo do chão no plano do ecrã, em qualquer orientação (js/volante.js). */
  const graus = inclinacao(); function inclina(e) { if (e.beta == null) return; const t = graus(e), z = Math.abs(t) < 1 ? 0 : t - Math.sign(t); inc.v = curva(lim(z / ({ suave: 34, normal: 26, direta: 18 })[opc.resposta], -1, 1)); inc.ok = true; }
  async function pedeInclinar() { const O = window.DeviceOrientationEvent; if (!O) return false; try { if (O.requestPermission && !inc.pediu && await O.requestPermission() !== "granted") return false; } catch (e) { return false; } if (!inc.pediu) { inc.pediu = true; addEventListener("deviceorientation", inclina); } return true; }
  const TECLAS = { ArrowLeft: "e", KeyA: "e", ArrowRight: "d", KeyD: "d", ArrowUp: "acel", KeyW: "acel", ArrowDown: "trava", KeyS: "trava", Space: "mao" };
  function tecla(e) {
    if (modal.isOpen || e.metaKey || e.ctrlKey || e.altKey) return; const on = e.type === "keydown", k = TECLAS[e.code]; if (k && !on) tc[k] = false; const pára = () => { e.preventDefault(); e.stopPropagation(); };
    if (aCorrer()) { if (k) { R.dataset.via = "teclas"; tc[k] = on; pára(); } else if (on && !e.repeat) { const f = { Escape: pausa, KeyP: pausa, KeyR: parte, KeyC: trocaCamara, Backspace: () => { pedeRepor = true; } }[e.code]; if (f) { pára(); f(); } } }
    else if (on && !e.repeat && modo === "pausa") { const f = { Escape: continua, KeyP: continua, KeyR: parte }[e.code]; if (f) { pára(); f(); } }
  }
  function comandoDeJogo() {
    if (!comandoJogo || !navigator.getGamepads) return null; let g = null; for (const x of navigator.getGamepads()) if (x && x.connected && x.axes.length) { g = x; break; } if (!g) return null;
    const b = j => g.buttons[j] ? g.buttons[j].value || +g.buttons[j].pressed : 0, novoB = j => { const a = b(j) > .5, r = a && !gA[j]; gA[j] = a; return r; }, x = g.axes[0] || 0, d = b(15) - b(14), v = Math.abs(x) > .09 ? (x - Math.sign(x) * .09) / .91 : 0;
    const parado = modo === "menu" || modo === "fim"; if (novoB(9)) aCorrer() ? pausa() : modo === "pausa" ? continua() : parado && parte(); if (novoB(3)) trocaCamara(); if (novoB(8) && (aCorrer() || modo === "pausa")) parte(); if (novoB(0) && parado && !modal.isOpen) parte(); if (novoB(1) && aCorrer()) pedeRepor = true;
    return { v: d ? d : curva(v), tr: b(6), ac: Math.max(b(7), aCorrer() ? b(0) : 0), mao: Math.max(b(2), b(4), b(5)) > .5 };
  }
  /* O que se pede ao carro neste passo, já com a ajuda escolhida. */
  function comandos(c) {
    const z = [...dedos.values()], e = tc.e || z.includes("e"), d = tc.d || z.includes("d"), quer = (d ? 1 : 0) - (e ? 1 : 0), g = gp, rampa = (quer && quer * kv >= 0 ? lim(12 - c.v * .07, 8, 12) : 16) * DT; kv += lim(quer - kv, -rampa, rampa); /* as setas são tudo ou nada: chegam ao fundo num instante a baixa velocidade, com mais tento a alta */
    let vol = kv, tr = tc.trava || z.includes("trava") ? 1 : 0, ac = tc.acel || z.includes("acel") ? 1 : 0; if (leme.id !== null) vol = leme.v; else if (opc.volante === "inclinar" && inc.ok && !quer && !kv) vol = inc.v; if (g) { if (Math.abs(g.v) > .02) vol = g.v; tr = Math.max(tr, g.tr); ac = Math.max(ac, g.ac); }
    /* Com o travão de mão puxado o carro é só de quem o puxa: larga-se o acelerador e não há ajuda nenhuma a virar. */
    const r = pedeRepor; pedeRepor = false; if (tc.mao || z.includes("mao") || g && g.mao) return B.comando(vol, 0, tr, r, true);
    if (opc.ajuda !== "manual") ac = tr > .1 ? 0 : 1 - .6 * lim((Math.abs(vol) - .86) / .14, 0, 1) * lim((c.v - 11) / 10, 0, 1);
    /* "Nenhum": o piloto automático trata dos pedais e dá uma mão a virar, mas quem não vira sai da estrada. A mão dele nunca puxa o volante para o lado contrário ao de quem conduz. */
    if (opc.ajuda === "facil") { const { vol: v, ac: a, tr: t } = B.piloto(c, .8); vol = ajudado(vol, v); if (tr < .1) { ac = c.piso === B.MATO ? 1 : a; tr = c.piso === B.MATO ? 0 : t; } }
    /* Quem não está a virar quer ir a direito: o carro alinha-se com a estrada, com tão pouca força que não faz as curvas por ninguém. */
    if (opc.ajuda !== "facil" && Math.abs(vol) < .2 && c.v > 7 && !c.contra) vol += lim(B.piloto(c, 1, c.d).vol, -.1, .1) * (1 - Math.abs(vol) / .2);
    /* Quem já está a virar leva um jeito para a trajetória, nunca mais de 15% do volante: um polegar atrasado não acaba no muro, e quem manda continua a ser ele. */
    if (opc.ajuda !== "facil" && c.v > 7 && !c.contra) vol += lim(B.piloto(c, 1).vol - vol, -.3, .3) * .5 * Math.min(1, Math.abs(vol) / .2);
    return B.comando(vol, ac, tr, r);
  }

  /* ---------- A passagem ---------- */
  const CI = ["x", "z", "h", "y", "chao", "vy", "vx", "vz", "v", "r", "d", "s", "ax", "ay", "vol", "beta"], CD = ["i", "ac", "tr", "mao", "desliza", "piso", "ar", "t"], copia = (a, b) => { for (const k of CI) a[k] = b[k]; return a; };
  function entre(o, a, c, f) { for (const k of CI) o[k] = a[k] + (c[k] - a[k]) * f; for (const k of CD) o[k] = c[k]; o.queda = o.bate = 0; return o; }
  let auto = 0, C = B.partida(), log = null, T = null, tk = 0, td = 0, tt = 0, ps = [], sobra = 0, fan = null, gp = null, tPart = 0, contou = 0, tRet = 0, tParado = 0, tDica = 0, tHud = 0, tFixa = 0, tMeta = 0, mudou = false, novo = false, difH = null, antesDaPausa = "corre", ouviu = 0, zona = 0, tBate = 0, tPanc = 0, tVoo = 0, gente = 0, queda = 0, pancada = 0, res = null, nx = 0; /* mudou: trocaram-se os comandos e é preciso voltar a dizer como se conduz; novo: quem já jogava ainda não viu o travão de mão */ const A = copia({}, C), E = {}, F = {};
  const fazSom = () => { const a = Sala.audio && Sala.audio(); if (a && !sm) { try { sm = som(a); sm.voz(opc.voz ? 1 : 0); } catch (e) { sm = null; } } return a ? sm : null; }, ligaSom = () => { const x = fazSom(); if (sm) sm.volume(!!x); };
  const diz = t => sm ? sm.diz(t) : 0;
  function parte() {
    if (porEntregar) return entrega(); chamaAmigo();
    if (opc.volante === "inclinar") pedeInclinar().then(ok => { if (!ok) { toast("Sem acesso à inclinação do telemóvel. Conduz com o polegar."); opc.volante = "polegar"; poeOpc(); } });
    solta(); ligaSom(); C = B.partida(); copia(A, C); cx.poe(0); log = null; ps = []; sobra = tPart = contou = tParado = tFixa = tMeta = tBate = tVoo = queda = pancada = 0; ouviu = zona = gente = nx = 0; difH = null; res = null; T = null; poeFantasma(); poeModo("partida"); enquadra(); s.muda(opc.camara); s.salta(); poe(D.dif, ""); D.dif.className = "ra-dif"; poe(D.aviso, ""); R.classList.remove("parado", "resultado"); for (const n of D.tercos.children) n.className = ""; conta(""); notas(true);
    if (!R.dataset.via) R.dataset.via = RATO && !("ontouchstart" in window) ? "teclas" : "toque"; novo = M.vezes >= 4 && M.sugeriu !== "mao" && !mudou; tDica = M.vezes < 4 || mudou || novo ? 9 : 0; mudou = false; dica(); M.vezes++; M.sugeriu = "mao"; guarda(); if (document.activeElement && R.contains(document.activeElement)) document.activeElement.blur();
  }
  function dica() {
    const m = opc.ajuda === "manual", f = opc.ajuda === "facil", v = opc.volante, i = v === "inclinar"; R.classList.toggle("ensina", tDica > 0);
    const teclas = R.dataset.via === "teclas"; poe(D.dica, !tDica ? "" :
      novo ? "Novo: o travão de mão, " + (teclas ? "na barra de espaço" : i ? "no botão à " + (opc.mao === "direita" ? "esquerda" : "direita") : m ? "por cima dos pedais" : "por cima do travão") + ". Nos ganchos, " + (f ? "" : "trava, ") + "vira e puxa-o um instante" + (m ? ", e acelera para sair." : ".") :
      teclas ? "Setas para virar" + (f ? "" : ", seta para baixo para travar") + (m ? ", para cima para acelerar" : "") + ". " + (m ? "Larga o acelerador ou trava" : "Trava") + " a virar, e a traseira foge. Nos ganchos, puxa o travão de mão com o espaço. R recomeça, C muda a câmara, P faz pausa." :
      (i ? "Inclina o telemóvel para virar." : v === "botoes" ? "Usa as setas para virar." : "Desliza o polegar para virar.") +
      (f ? " O carro acelera e trava sozinho." : m ? i ? " Carrega à esquerda para travar e à direita para acelerar." : " Larga o acelerador ou trava a virar, e a traseira foge." : i ? " Carrega no ecrã para travar: o carro acelera sozinho." : " Trava a virar, e a traseira foge.") + " Nos ganchos, puxa o travão de mão.");
  }
  function poeFantasma() { const q = rival(), r = refs[q]; fan = null; if (r) { const c = B.partida(); fan = { id: q, r, c, a: copia({}, c), k: 0, alfa: 0 }; } s.fantasma(fan && opc.fantasma ? COR[fan.id] : null); D.nome.className = "ra-nome " + (fan ? fan.id : ""); }
  function andaFantasma() { copia(fan.a, fan.c); const l = fan.r.log; B.passo(fan.c, fan.k < l.length ? B.decifra(l[fan.k++]) : B.piloto(fan.c, .8)); }
  function umPasso() {
    if (!log) return; const m = auto ? B.piloto(C, auto) : comandos(C); copia(A, C); log.push(B.codigo(m)); const repor = m.repor, voava = C.voa, puxado = C.mao > .5; if (repor) s.salta(); B.passo(C, m); if (sm && C.mao > .5 !== puxado) sm.alavanca(!puxado); if (repor) { copia(A, C); cx.poe(C.v); } if (fan) andaFantasma();
    if (C.bate > 2) { pancada = Math.max(pancada, C.bate); if (C.t - tPanc > .22 || C.t < tPanc) { tPanc = C.t; if (sm) sm.pancada(C.bate); if (C.bate > 6) vibrate(40); } } /* a raspar no muro, uma pancada de cada vez */
    if (C.queda > 1) { queda = Math.max(queda, C.queda); if (C.queda > 1.6 && sm) sm.pancada(C.queda * 1.3, true); if (voava > .75) tVoo = voava; }
    const d = C.s, t = C.ms ? C.ms / 1000 : C.t; for (; tk <= P.n && tk <= d; tk++) T[tk] = tt + (t - tt) * lim((tk - td) / Math.max(1e-6, d - td), 0, 1); td = Math.max(td, d); tt = t; if (!C.ms && ps.length < 2 && C.dist >= PARCIAIS[ps.length] * P.comp) parcial();
    if (C.ms) acabou(C.ms); else if (log.length >= FIM_LOG) desiste();
  }
  function parcial() {
    const t = Math.round(C.t * 1000), j = ps.length; ps.push(t); const f = fan ? (t - fan.r.parciais[j]) / 1000 : null; D.tercos.children[j].className = f === null || f <= 0 ? "bom" : "mau"; if (f !== null) { mostraDif(f, true); tFixa = 2.6; if (sm) folgaVoz() > 2.2 && diz(umDe(f <= 0 ? FALAS.ganha : FALAS.perde)); } if (sm) sm.apito(1320, .07, .07);
  }
  function mostraDif(v, grande) { poe(D.dif, sinal(v)); D.dif.className = "ra-dif " + (v <= 0 ? "bom" : "mau") + (grande ? " grande" : ""); }
  function desiste() { solta(); res = { ms: 0 }; poeModo("fim"); tMeta = 9; mostraFim(); }
  function acabou(ms) {
    const antes = N.melhor, melhor = !antes || ms < antes.ms, ganhou = P.pilotos.filter(p => ms < p.ms && (!antes || antes.ms >= p.ms)).pop(), r = rival(), perseguido = fan ? { id: fan.id, ms: fan.r.ms, parciais: fan.r.parciais } : null; solta();
    res = { ms, parciais: ps.slice(), antes: antes ? antes.ms : 0, melhor, ganhou, rival: perseguido, tempo: P.pilotos.filter(p => ms < p.ms).pop() }; D.tercos.children[2].className = !perseguido || ms <= perseguido.ms ? "bom" : "mau";
    stats.record(ID, id, { time: Math.round(ms / 1000), score: LOTE - ms }); ranking.add(ID, id, { name: settings.name || "Eu", score: LOTE - ms, time: Math.round(ms / 1000), extra: { ms } });
    if (melhor) {
      const v = { log: B.escreve(log) }; N.melhor = { ms, parciais: ps.slice(), em: Date.now() }; refs.eu = { log: Uint16Array.from(log), ms, parciais: ps.slice(), T }; if (ganhou) N.medalha = ganhou.medalha; if (ganhou && opc.rival !== "auto" && opc.rival !== "eu" && refs[opc.rival].ms > ms) opc.rival = "auto"; store.set(chave(), v); guarda();
      if (Sala.online && !auto) Sala.online.submit({ game: ID, diff: id, time: ms / 1000, score: LOTE - ms, so: true, online: Object.assign({ ms }, v) }); /* o servidor repete a passagem com os mesmos comandos */
    }
    if (sm) { if (ganhou) [784, 988, 1175, 1568].forEach((f, j) => setTimeout(() => sm && sm.apito(f, .22, .14), j * 110)); else sm.apito(990, .3, .12); diz(umDe(melhor ? FALAS.melhor : FALAS.fim)); } if (melhor) vibrate(ganhou ? [30, 50, 30, 50, 70] : 30);
    if (duelo && !entregue) { entregue = true; porEntregar = ms; G.prova(Object.assign(passagem(log), { o: { bid: duelo.bid }, b: duelo.b })); }
    if (fan) s.fantasma(null); poeModo("fim"); conta("Meta"); tMeta = 1.9; D.fala.textContent = "Passagem em " + tempo(ms) + ". " + (melhor ? "É a tua melhor." : "");
  }
  function mostraFim() { conta(""); R.classList.add("resultado"); painel(); s.muda("longe"); enquadra(); pintado = false; const b = D.acoes.querySelector(".primary"); if (b && R.dataset.via === "teclas") b.focus(); if (sm && !res.ms) sm.volume(false); entrega(); }
  function conta(t) { D.conta.innerHTML = ""; if (t) D.conta.appendChild(el("b", { class: t.length > 1 ? "vai" : "" }, t)); }

  /* ---------- O navegador ----------
     Diz cada nota uns segundos antes, conforme a velocidade; o resto (aldeia, nevoeiro, elogios e ralhetes) só quando sobra tempo. */
  const folgaVoz = () => { const f = FR[ouviu]; return f && sm ? (f.s - C.s) / Math.max(6, C.v) - 3.4 : 9; };
  function navega(dt) {
    tBate -= dt; const f = FR[ouviu]; if (f && C.s >= f.s) { ouviu++; return navega(0); } if (f && C.s >= f.s - avisa(C.v, f.dur || 1.8)) { f.dur = diz(f.texto) || f.dur; ouviu++; livreta(); return; }
    if (sm && sm.fala) return; const livre = folgaVoz(); const z = P.zonas[zona]; if (z && C.s > z.a - 70) { zona++; if (FALAS[z.q] && livre > 1.9 && C.s < z.a) diz(FALAS[z.q]); return; }
    if (tVoo) { if (tVoo > .95 && livre > 1.6) diz(umDe(FALAS.salto)); tVoo = 0; } else if (C.bate > 4.5 && tBate <= 0 && livre > 1.9) { tBate = 14; diz(umDe(FALAS.bate)); }
  }
  const curta = n => n.tipo === "salto" ? "Salto" + (n.n > 1 ? " +" + (n.n > 2 ? "+" : "") : "") : n.tipo === "agua" ? "Água" : (n.gancho ? "Gancho " : "") + (n.lado > 0 ? "D" : "E") + (n.gancho ? "" : n.n) + (n.fecha ? " fecha" : n.abre ? " abre" : n.longa && !n.gancho ? " longa" : "");
  function livreta() { const l = P.notas.slice(nx, nx + 4).map((n, j) => curta(n) + (P.notas[nx + j + 1] ? "  " + Math.max(0, Math.round((P.notas[nx + j + 1].s - n.fim) / 10) * 10) : "  meta")); s.caderno(l); }
  /* As duas próximas notas, em desenho. A grande é a da curva em que se vai, até ela acabar, ou até meio segundo antes da seguinte quando vêm coladas: passava à seguinte logo a meio, e quem ainda virava à esquerda tinha à frente uma seta para a direita.
     Ficam vermelhas quando se vai depressa demais para elas: é a altura de travar. De meio da curva em diante já não há nada a avisar sobre ela, e quem avisa é a pequena, da seguinte. */
  const passou = (n, a) => C.s > (n.tipo === "curva" ? Math.max((n.s + n.fim) / 2, a ? Math.min(n.fim, a.s - C.v * .5) : n.fim) : n.s + 3);
  function pressa(n) {
    if (!n || n.tipo !== "curva" || C.s > (n.s + n.fim) / 2) return ""; let v = 99; for (let i = Math.floor(n.s); i <= n.fim; i += 3) v = Math.min(v, P.vi[i]);
    const m = Math.max(0, n.s - C.s - C.v * .35), g = B.TRAVA[P.chao[C.i]] * .8, pode = Math.sqrt(v * v + 2 * g * m); return C.v > pode * 1.06 ? " mau" : C.v > pode * .93 ? " quase" : "";
  }
  function notas(ja) {
    const l = P.notas; let n = nx; while (n < l.length && passou(l[n], l[n + 1])) n++; const a = l[n], b = l[n + 1]; if (n !== nx || ja) { nx = n; D.n1.innerHTML = a ? icone(a) : ""; D.n2.innerHTML = b ? icone(b) : ""; D.n1.hidden = !a; D.n2.hidden = !b; livreta(); }
    D.n1.className = "a" + pressa(a); D.n2.className = "b" + pressa(b);
  }

  function pausa() { if (!aCorrer()) return; antesDaPausa = modo; solta(); poeModo("pausa"); if (sm) sm.volume(false); painel(); const b = D.acoes.querySelector(".primary"); if (b && R.dataset.via === "teclas") b.focus(); }
  function continua() { if (modo !== "pausa") return; if (antesDaPausa === "partida") { parte(); return; } if (document.activeElement && R.contains(document.activeElement)) document.activeElement.blur(); s.muda(opc.camara); ligaSom(); if (sm) sm.volume(false); if (mudou) { tDica = 9; mudou = novo = false; } dica(); poeModo("retoma"); enquadra(); tRet = 1.5; contou = 0; }
  function menu() { R.classList.remove("resultado"); poeModo("menu"); if (sm) sm.volume(false); conta(""); s.fantasma(null); s.muda("longe"); comecaDemo(); painel(); enquadra(); }
  function trocaCamara() { if (modo === "fim") return; const l = OPCOES.camara; opc.camara = l[(l.indexOf(opc.camara) + 1) % l.length]; poeOpc(); guarda(); if (modo !== "menu") { s.muda(opc.camara); enquadra(); livreta(); if (!aCorrer()) desenha(0, 1); } if (modo === "menu" || modo === "pausa") painel(); }

  /* No menu passa na televisão a melhor passagem de quem joga ou, enquanto não houver, a do piloto mais rápido da casa. */
  const demo = { c: null, a: {}, k: 0, log: null };
  function recomecaDemo(ate) { const r = refs.amigo || refs.eu || refs[MAIS_RAPIDO]; demo.c = B.partida(); demo.log = r.log; demo.k = 0; const n = Math.floor(r.log.length * ate); while (demo.k < n) B.passo(demo.c, B.decifra(demo.log[demo.k++])); copia(demo.a, demo.c); }
  function comecaDemo() { sobra = 0; pintado = false; s.salta(); recomecaDemo([.12, .32, .52, .7][M.vezes % 4]); }
  let espera = 0, pintado = false; /* pintado: com menos movimento, atrás do menu fica uma imagem parada, que só se pinta outra vez quando muda o tamanho do ecrã */
  function correDemo(dt) { sobra = Math.min(sobra + dt, .2); let qd = 0; while (sobra >= DT) { copia(demo.a, demo.c); B.passo(demo.c, demo.k < demo.log.length ? B.decifra(demo.log[demo.k++]) : B.piloto(demo.c, .9)); qd = Math.max(qd, demo.c.queda); sobra -= DT; if (demo.c.fim) { recomecaDemo(0); s.salta(); } } entre(E, demo.a, demo.c, sobra / DT); E.queda = qd; s.desenha(E, dt, null, null, true, .5); if (fp) poePonto(D.fE, fp, E.s); pintado = true; }
  const poePonto = (n, f, d) => { const p = f.ponto(d); n.style.transform = "translate(" + p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px)"; };
  const lama = c => id === "lua" ? .12 : lim(.1 + (c.s / P.L) * .85, 0, 1), muro = i => P.zonas.some(z => z.q === "vila" && i > z.a && i < z.b) ? 1 : .12, molhado = () => id === "lua" ? 1 : s.chuva;

  function desenha(dt, f, tv) {
    entre(E, A, C, f); E.queda = queda; E.bate = pancada; queda = pancada = 0; let gs = null; if (fan && opc.fantasma && log && modo !== "fim") { entre(F, fan.a, fan.c, f); const dd = Math.hypot(F.x - E.x, F.z - E.z), acabado = fan.k >= fan.r.log.length ? .3 : 1; fan.alfa = lim((dd - 3) / 9, .05, .8) * acabado; gs = { e: F, forca: fan.alfa }; }
    s.desenha(E, dt, gs, { cheio: cx.cheio, mud: String(cx.mud), kmh: String(Math.round(E.v * 3.6)), tempo: relogio() }, !!tv, lama(C));
    const et = gs && s.sitio(), ve = et ? lim((et[2] - 9) / 6, 0, 1) * lim((150 - et[2]) / 40, 0, 1) * Math.min(1, fan.alfa * 1.5) : 0; D.nome.style.opacity = ve.toFixed(2); if (ve > 0) { D.nome.style.transform = "translate(" + et[0].toFixed(1) + "px," + et[1].toFixed(1) + "px) translate(-50%,-100%)"; poe(D.nome, fan.id === "eu" ? "Tu" : fan.id === "amigo" ? duelo.n : nomeDe(fan.id).split(" ").pop()); }
    D.rpm.style.transform = "scaleX(" + cx.cheio.toFixed(2) + ")"; if (opc.volante === "inclinar") D.nivel.style.transform = "translateX(" + (E.vol * 54).toFixed(1) + "px)"; if (fm) { poePonto(D.mE, fm, E.s); D.mF.hidden = !gs; if (gs) poePonto(D.mF, fm, F.s); }
    tHud -= dt; if (tHud > 0 && dt) return; tHud = .1; poe(D.vel, String(Math.round(E.v * 3.6))); poe(D.mud, String(cx.mud)); poe(D.aviso, C.contra ? "Sentido contrário" : ""); poe(D.rel, relogio()); if (modo !== "fim") notas(); difH = fan && log && C.dist > 25 && C.s < P.meta - 3 ? C.t - tempoEm(fan.r, C.s) : null; if (tFixa <= 0) { if (difH === null) { poe(D.dif, ""); D.dif.className = "ra-dif"; } else mostraDif(difH); }
  }
  const relogio = () => { if (!log) return "0:00.0"; const t = res ? res.ms / 1000 : Math.max(0, C.t), m = t / 60 | 0; return m + ":" + (Math.floor((t - m * 60) * 10) / 10).toFixed(1).padStart(4, "0"); };

  /* As imagens aparecem no ecrã a intervalos certos, mas a hora que o navegador dá a cada uma anda uns milésimos para trás e para a frente, e a estrada parecia
     andar aos soluços. Usa-se o intervalo do ecrã, contado pela média, e a diferença (falta) acerta-se aos poucos: nunca se perde nem se ganha tempo. */
  let per = 1 / 60, falta = 0, nA = 1, fora = 0;
  function compasso(cru) {
    if (cru > .09) { falta = 0; return Math.min(cru, .1); } const n = Math.max(1, Math.round(cru / per)), d = cru / n - per, certo = Math.abs(d) < per * .3;
    fora = certo && (n < 2 || n !== nA) ? 0 : fora + 1; nA = n; if (fora > 3 && cru > .004) { per = cru; fora = 0; return cru; } /* o ecrã mudou de ritmo, mas só se forem várias imagens seguidas: uma sozinha é um soluço */
    if (!certo) return cru; per += d * .06; falta += cru - n * per; const q = lim(falta * .08, -per * .1, per * .1); falta -= q; return n * per + q;
  }

  function quadro(agora) {
    if (fim) return; raf = requestAnimationFrame(quadro); const cru = (agora - ult) / 1000; ult = agora; if (!(cru > 0) || document.hidden) return; let dt = compasso(cru); gp = comandoDeJogo();
    if (modo === "menu") { if (modal.isOpen || (pintado && !motion())) return; espera += dt; if (espera < .031) return; dt = espera; espera = 0; correDemo(dt); return; }
    /* depois da meta o carro vai encostar, visto da berma, e só então aparece o resultado */
    if (modo === "fim") { if (!res.ms) { if (!pintado) { desenha(0, 1, true); pintado = true; } return; } if (tMeta > 0 && (tMeta -= dt) <= 0) mostraFim(); if (C.v < .3 && pintado) { if (sm && tMeta < -4) { sm.volume(false); tMeta = -4; } return; } if (tMeta < 0) tMeta -= dt; sobra += dt; let n = 0; while (sobra >= DT && n++ < 7) { copia(A, C); B.passo(C, B.piloto(C, .8)); sobra -= DT; } if (sobra >= DT) sobra = 0; desenha(dt, sobra / DT, tMeta <= 0); if (tMeta <= 0) pintado = true; if (sm) sm.anda(E, cx, cx.anda(E, dt), false, MOTOR[opc.motor], .1, molhado()); return; }
    if (modo === "retoma") { tRet -= dt; const n = Math.ceil(tRet / .5); if (n !== contou) { contou = n; conta(n > 0 ? String(n) : ""); if (sm && n > 0) sm.apito(520, .08, .1); } if (tRet <= 0) { poeModo("corre"); if (sm && settings.sound) sm.volume(true); } return; }
    if (!aCorrer()) return; adapta(cru);
    if (modo === "partida") { /* contagem do navegador, como nos ralis: cinco, quatro, três, dois, um, vai */
      tPart += dt; if (tDica > 2.5) tDica -= dt; C.ac = comandos(C).ac; A.vol = C.vol = 0; const n = tPart < .7 ? 0 : 6 - Math.ceil(tPart - .7); if (n !== contou && n > 0 && n < 6) { contou = n; conta(String(n)); if (sm) sm.apito(n < 4 ? 660 : 495, .12, .10); diz(FALAS["c" + n]); }
      if (tPart > 5.7) arranca(); else { desenha(dt, 1); cx.parado(C.ac, dt); if (sm) sm.anda(E, cx, 0, opc.camara !== "longe", MOTOR[opc.motor], .1, molhado()); return; }
    }
    sobra += dt; let n = 0; while (sobra >= DT && n < 7 && aCorrer()) { umPasso(); sobra -= DT; n++; } if (sobra >= DT) sobra = 0; if (!aCorrer()) return; navega(dt);
    if (tFixa > 0) tFixa -= dt; if (tDica > 0 && (tDica -= dt) <= 0) { tDica = 0; dica(); } if (D.conta.firstChild && C.t > 1.1) conta(""); const g = P.gente[gente]; if (g !== undefined && C.s > g - 45) { gente++; if (sm) sm.publico(1, gente % 2 ? 1 : -1); }
    if (C.t > 5) { tParado = C.v < 2.5 || C.contra ? tParado + dt : 0; R.classList.toggle("parado", tParado > 1.2); if (C.contra && tParado > 1.2 && tBate <= 0) { tBate = 9; diz(FALAS.volta); } if (tParado > 7 && opc.ajuda !== "manual") { tParado = 0; pedeRepor = true; } } desenha(dt, sobra / DT); const troca = cx.anda(E, dt); if (sm) sm.anda(E, cx, troca, opc.camara !== "longe", MOTOR[opc.motor], muro(C.i), molhado()); if (sm) sm.chuva(s.chuva, opc.camara === "cabina");
  }
  function arranca() { log = []; T = new Float32Array(P.n + 1); tk = B.PARTIDA + 1; td = B.PARTIDA; tt = 0; sobra = 0; poeModo("corre"); conta("Vai!"); diz(FALAS.vai); if (sm) sm.apito(990, .35, .16); }

  /* ---------- Menu, pausa e resultado: o mesmo painel ---------- */
  const bt = (t, f, c, i) => { const b = el("button", { type: "button", class: "btn " + (c || "") }, (i || "") + "<span>" + t + "</span>"); b.onclick = f; D.acoes.appendChild(b); };
  const s3 = ms => (ms / 1000).toFixed(1).replace(".", ","), curvas = p => p.notas.filter(n => n.tipo === "curva").length, saltos = p => p.notas.filter(n => n.tipo === "salto").length, PISO = { xisto: "Terra", lua: "Asfalto molhado", planalto: "Terra solta", montado: "Terra e chuva", costa: "Terra", vinhas: "Terra e asfalto" };
  const resumo = () => (P.comp / 1000).toFixed(1).replace(".", ",") + " km, " + curvas(P) + " curvas" + (saltos(P) ? " e " + saltos(P) + " saltos" : id === "lua" ? ", com nevoeiro" : "") + ". " + PISO[id] + ".";
  const dizDuelo = () => entregue ? "O duelo com " + duelo.n + " está entregue. Agora é só para ti." : duelo.espera ? "Duelo com " + duelo.n + ", que ainda não jogou. Conta a primeira vez que chegares à meta." : "Duelo com " + duelo.n + ". Conta a primeira vez que chegares à meta.";
  function painel() {
    const p = modo === "pausa", f = modo === "fim", m = N.melhor; D.acoes.innerHTML = ""; D.res.innerHTML = ""; D.res.hidden = !f; pistas(!p && !f && !duelo); D.perg.hidden = D.tabela.hidden = false;
    if (f) { resultado(); poe(D.perg, "E a seguir, quem queres perseguir?"); } else { poe(D.capa, p ? "Em pausa" : duelo ? P.nome : "Rali"); poe(D.sub, p ? P.nome + (log ? ", " + relogio() : "") : duelo ? dizDuelo() : ""); poe(D.dados, p ? "" : resumo()); poe(D.perg, "Quem queres perseguir?"); }
    /* Num duelo o amigo entra na tabela, e sai o piloto da casa que está mais longe do tempo dele. */
    const da = duelo && !duelo.espera ? LOTE - duelo.s : 0, casa = P.pilotos.map(x => ({ id: x.id, nome: x.nome, ms: x.ms })); if (da) casa.splice(Math.abs(casa[0].ms - da) > Math.abs(casa[3].ms - da) ? 0 : 3, 1, { id: "amigo", nome: duelo.n, ms: da });
    const l = casa.concat({ id: "eu", nome: settings.name || "Tu", ms: m ? m.ms : 0 }).sort((a, b) => (a.ms || 1e9) - (b.ms || 1e9)), r = rival(); D.tabela.innerHTML = "";
    l.forEach(x => { const b = el("button", { type: "button", role: "radio", class: "ra-linha " + x.id, "aria-checked": String(x.id === r), disabled: !refs[x.id] }, "<i></i><b>" + esc(x.nome) + "</b>" + (x.id === r ? "<em>" + ICO.carro + "</em>" : "") + "<span>" + (x.ms ? tempo(x.ms) : "sem tempo") + "</span>"); b.onclick = () => { if (duelo) segue = x.id; else { opc.rival = x.id; guarda(); } sound.tap(); if (modo === "pausa" && log) toast("Conta a partir da próxima passagem."); painel(); const n = D.tabela.querySelector("[aria-checked=true]"); if (n && R.dataset.via === "teclas") n.focus(); }; D.tabela.appendChild(b); });
    if (p) { bt("Continuar", continua, "primary"); bt("Recomeçar", parte, "", ICO.outra); bt("Opções", opcoes, "", ICO.opcoes); bt("Terminar", menu, "", ui.ICON.flag); }
    else if (f) { bt("Outra vez", parte, "primary", ICO.outra); const j = TROCOS.findIndex(t => t.id === id), o = TROCOS[(j + 1) % TROCOS.length]; if (!duelo) bt(o.label, () => mudaTroco(o.id), "", ICO.segue); bt("Menu", menu, "", ui.ICON.flag); if (res.ms) bt("Partilhar", partilha, "", ui.ICON.share); if (res.ms && !duelo && refs.eu) bt("Desafiar", desafia, "", ICO.desafia); }
    else { bt("Arrancar", parte, "primary"); bt({ longe: "De longe", capo: "No capô", cabina: "Na cabina" }[opc.camara], () => { sound.tap(); trocaCamara(); }, "", ICO.camara); bt("Opções", opcoes, "", ICO.opcoes); if (m) bt("Partilhar", partilha, "", ui.ICON.share); if (refs.eu && !duelo) bt("Desafiar", desafia, "", ICO.desafia); }
    D.acoes.classList.toggle("quatro", D.acoes.children.length === 5); poeFita(); if (p && fp) poePonto(D.fE, fp, C.s);
  }
  /* O resultado: o tempo, a medalha, o que faltou para a seguinte e os três setores ao lado dos de quem se perseguia. */
  function resultado() {
    if (!res.ms) { poe(D.capa, "Fora de horas"); poe(D.sub, "Passaram cinco minutos e o controlo fechou."); poe(D.dados, duelo && !entregue ? "Para o duelo não contou: podes tentar outra vez." : ""); return; }
    const { ms, parciais: a, rival: v, ganhou, melhor, antes } = res, prox = P.pilotos.find(p => ms >= p.ms); poe(D.capa, tempo(ms)); poe(D.sub, ganhou ? "Medalha de " + ganhou.medalha.toLowerCase() + ". Bateste " + ganhou.nome + "." : melhor && antes ? "É o teu melhor tempo, por " + s3(antes - ms) + " s." : melhor ? "O teu primeiro tempo neste troço." : "A " + s3(ms - antes) + " s do teu melhor.");
    poe(D.dados, prox ? "Para " + prox.medalha.toLowerCase() + ", faltam " + s3(ms - prox.ms + 1) + " s." : "Mais depressa do que toda a casa."); if (!v) return; const x = [a[0], a[1] - a[0], ms - a[1]], y = [v.parciais[0], v.parciais[1] - v.parciais[0], v.ms - v.parciais[1]];
    D.res.innerHTML = '<table><caption>Por setores, contra ' + esc(v.id === "eu" ? "a tua melhor passagem" : nomeDe(v.id)) + "</caption><tbody>" + x.map((t, j) => { const f = (t - y[j]) / 1000; return "<tr><th scope=\"row\">" + (j + 1) + ".º</th><td>" + (t / 1000).toFixed(1) + '</td><td class="' + (f <= 0 ? "bom" : "mau") + '">' + sinal(f) + "</td></tr>"; }).join("") + "</tbody></table>";
  }
  /* Os troços: o contorno de cada um, o nome e a medalha que lá se tem. Escolher outro monta-o e volta ao menu. */
  function pistas(ver) {
    D.pistas.hidden = !ver; if (!ver) return; D.pistas.innerHTML = "";
    for (const x of TROCOS) { const v = PILOTOS.find(p => p.medalha === M.trocos[x.id].medalha), b = el("button", { type: "button", role: "radio", "aria-checked": String(x.id === id), "data-troco": x.id }, contornos[x.id] + "<span>" + x.label + "</span>" + (v ? '<i class="' + v.id + '" role="img" aria-label="Medalha: ' + v.medalha.toLowerCase() + '"></i>' : "")); b.onclick = () => { if (x.id !== id) { sound.tap(); mudaTroco(x.id); } }; D.pistas.appendChild(b); }
  }
  function opcoes() {
    const c = el("div", { class: "ra-opc" }), linha = (t, k, itens, sub, depois) => { const f = el("div", { class: "field col" }, '<span class="lbl">' + t + "<small></small></span>"), n = f.querySelector("small"), dizer = v => { n.textContent = typeof sub === "object" ? sub[v] || "" : sub || ""; n.hidden = !n.textContent; }; f.appendChild(ui.seg(itens.map(([i, label]) => ({ id: i, label })), opc[k], v => { opc[k] = v; guarda(); poeOpc(); dizer(v); if (depois) depois(v, f); }, t)); dizer(opc[k]); c.appendChild(f); return f; };
    const ouve = () => { const x = fazSom(); if (x) { x.voz(opc.voz ? 1 : 0); x.prova(opc.camara !== "longe", MOTOR[opc.motor]); } }; /* escolhe-se de ouvido */
    linha("Pedais", "ajuda", [["manual", "Os dois"], ["normal", "Só travão"], ["facil", "Nenhum"]], { manual: "Travas e aceleras tu.", normal: "Travas tu; o carro acelera sozinho.", facil: "O carro acelera e trava sozinho, com calma, e dá uma mão a virar." }, () => { mudou = true; });
    linha("Virar", "volante", [["polegar", "Polegar"], ["botoes", "Botões"], ["inclinar", "Inclinar"]], { polegar: "Pousa o polegar e desliza para os lados.", botoes: "Duas setas grandes.", inclinar: "O telemóvel é o volante. Não há botões: a metade esquerda do ecrã trava e a direita acelera." }, async (v, f) => { mudou = true; if (v === "inclinar" && !await pedeInclinar()) { toast("Este aparelho não deixou usar a inclinação."); opc.volante = "polegar"; guarda(); poeOpc(); modal.close(); opcoes(); } });
    linha("Resposta do volante", "resposta", [["suave", "Suave"], ["normal", "Normal"], ["direta", "Direta"]]); linha("Lado do volante", "mao", [["esquerda", "Esquerdo"], ["direita", "Direito"]], "Os pedais ficam do outro lado.", () => { mudou = true; });
    linha("Voz do navegador", "voz", [[true, "Ligada"], [false, "Desligada"]], "As notas aparecem sempre no ecrã.", ouve); linha("Carro fantasma", "fantasma", [[true, "Mostrar"], [false, "Esconder"]], "", () => { if (fan && modo === "pausa") s.fantasma(opc.fantasma ? COR[fan.id] : null); });
    linha("Volume do motor", "motor", [["normal", "Normal"], ["baixo", "Baixo"], ["sem", "Sem"]], "", ouve);
    const f = el("div", { class: "field" }, '<span class="lbl" id="ra-som">Sons</span>'), b = el("button", { class: "switch", role: "switch", "aria-checked": String(!!settings.sound), "aria-labelledby": "ra-som" }); b.onclick = () => { const v = !settings.sound; setSetting("sound", v); b.setAttribute("aria-checked", String(v)); if (v) sound.place(); }; f.appendChild(b); c.appendChild(f);
    modal.open({ title: "Opções", body: c, actions: [{ label: "Pronto", primary: true }], onClose() { if (sm) { if (sm.aProvar) sm.volume(false); } if (modo === "menu" || modo === "pausa") painel(); } });
  }
  function partilha() {
    const m = N.melhor; if (!m) return; const seg = P.pilotos.filter(p => m.ms >= p.ms).pop(), l = [N.medalha ? "Medalha: " + N.medalha.toLowerCase() : "Rali à noite", "Setores: " + [m.parciais[0], m.parciais[1] - m.parciais[0], m.ms - m.parciais[1]].map(x => (x / 1000).toFixed(1)).join(", "), seg ? "A " + s3(m.ms - seg.ms) + " s de " + seg.nome : "Mais depressa do que toda a casa"];
    Sala.share({ title: "Rali", sub: P.nome, big: tempo(m.ms), unit: "", lines: l, text: "Rali · " + P.nome + "\nO meu melhor tempo: " + tempo(m.ms) + "\n" + l[0] + "\nFazes melhor?\n" + Sala.SITE });
  }

  /* ---------- Carregar ----------
     Monta o troço escolhido enquanto a estrada dele cresce no ecrã. */
  const cvC = D.carrega.querySelector("canvas"), txC = D.carrega.querySelector("p"), nomeC = D.carrega.querySelector("b");
  async function monta(t) {
    escolhe(t); poe(nomeC, P.nome); const fc = mapa(cvC, P, Math.min(420, innerWidth - 48), Math.min(170, innerHeight * .4), dp); let feito = 0;
    const carrega = async (x, ate) => { poe(txC, x); for (const a = feito; feito < ate;) { feito = Math.min(ate, feito + Math.max(.04, (ate - a) / 3)); fc.desenha(feito, 3); await quadroNovo(); if (!vivo()) { fim = true; throw new Error("saiu"); } } };
    await carrega("A abrir a estrada", .15); if (!s) { s = await cena(D.tela); s.trovao = (espera, f) => { if (sm && aCorrer()) sm.trovao(espera, f); }; } await s.poe(P, async n => carrega("A preparar " + n, Math.min(.82, feito + .13)));
    for (const p of P.pilotos) if (!refs[p.id]) refs[p.id] = mede(B.daCasa(p.arte)); await carrega("A chamar os pilotos da casa", .92); if (!refs.eu) refs.eu = minha(); chamaAmigo(); await carrega("Pronto", 1); if (!duelo && M.troco !== t) { M.troco = t; guarda(); }
  }
  async function mudaTroco(t) {
    const antes = id; R.classList.remove("resultado"); if (sm) sm.volume(false); poeModo("carrega"); D.carrega.classList.remove("sai"); await new Promise(r => setTimeout(r, motion() ? 240 : 0));
    try { await monta(t); } catch (e) { if (fim) return; console.error(e); toast("Não foi possível abrir este troço.", 4000); try { await monta(antes); } catch (x) { return; } }
    if (fim) return; s.muda("longe"); tamanho(); menu(); D.carrega.classList.add("sai"); ult = performance.now(); const b = D.pistas.querySelector("[aria-checked=true]"); if (b && R.dataset.via === "teclas") b.focus();
  }
  try {
    if (document.fonts) await Promise.race([Promise.all(["800 40px Jost", "600 20px Jost", "400 40px Cartaz"].map(f => document.fonts.load(f, "Rali 1"))), new Promise(r => setTimeout(r, 1500))]).catch(() => 0);
    await monta(id); s.muda("longe"); tamanho();
  } catch (e) {
    if (s) try { s.fecha(); } catch (x) {}
    const arruma = () => { fim = true; R.remove(); if (!document.querySelector(".ra")) raiz.classList.remove("ra-cheio", "ra-corre"); }; if (fim) { arruma(); return null; } /* saiu-se antes de acabar de carregar */
    fim = true; console.error(e); D.carrega.querySelector("div").innerHTML = "<h3>Rali</h3><p>" + (navigator.onLine === false ? "Falta a internet para abrir o Rali pela primeira vez." : "Este aparelho não conseguiu abrir o jogo em 3D. Fecha outras aplicações e tenta outra vez.") + "</p>"; return { fecha: arruma, pausa() {} };
  }

  /* ---------- Ligações ---------- */
  R.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (!b) return; ({ pausa, camara: trocaCamara, repor() { pedeRepor = true; tParado = 0; R.classList.remove("parado"); } })[b.dataset.a](); });
  const escondido = () => { if (document.hidden) { pausa(); entrega(); if (sm) sm.volume(false); } else { ult = performance.now(); } }, ligouComando = () => { comandoJogo = true; }, perdeu = e => { e.preventDefault(); pausa(); toast("O 3D parou. Sai do jogo e volta a entrar.", 6000); };
  addEventListener("keydown", tecla, true); addEventListener("keyup", tecla, true); addEventListener("blur", pausa); document.addEventListener("visibilitychange", escondido); addEventListener("gamepadconnected", ligouComando); D.tela.addEventListener("webglcontextlost", perdeu);
  let tRes = 0; vigia = new ResizeObserver(() => { cancelAnimationFrame(tRes); tRes = requestAnimationFrame(() => { if (!fim) tamanho(); }); }); vigia.observe(R);

  menu(); D.carrega.classList.add("sai"); M.escala = Math.min(1, M.escala * 1.06); ult = performance.now(); raf = requestAnimationFrame(quadro);
  return {
    pausa,
    fecha() {
      if (fim) return; entrega(); fim = true; cancelAnimationFrame(raf); if (vigia) vigia.disconnect(); removeEventListener("keydown", tecla, true); removeEventListener("keyup", tecla, true); removeEventListener("blur", pausa); document.removeEventListener("visibilitychange", escondido); removeEventListener("gamepadconnected", ligouComando); removeEventListener("deviceorientation", inclina); D.tela.removeEventListener("webglcontextlost", perdeu);
      poeModo("fora"); if (sm) sm.fecha(); s.fecha(); R.remove(); raiz.classList.remove("ra-cheio", "ra-corre");
    },
    /* para os testes: o estado e um piloto automático que anda n passos de uma vez e fica ao volante */
    _: { get C() { return C; }, get modo() { return modo; }, get som() { return sm; }, cx, M, opc, s, get N() { return N; }, get refs() { return refs; }, get P() { return P; }, get troco() { return id; }, get FR() { return FR; }, get res() { return res; }, get fan() { return fan; }, mudaTroco, parte, menu, arranca, mostraFim, usa(o) { Object.assign(opc, o); poeOpc(); solta(); enquadra(); }, pede: () => Object.assign({}, comandos(C)), avanca(n, arte) { auto = arte; if (modo === "partida") arranca(); for (let j = 0; j < n && aCorrer(); j++) { umPasso(); if (aCorrer()) navega(DT); } cx.poe(C.v); if (aCorrer()) desenha(0, 0); } }
  };
}
