/* Bólide — o jogo: escolha do circuito, menu, partida lançada, relógio, comandos, fantasmas e gravação das voltas.
   A física está em js/logic/bolide.js (o servidor corre a mesma) e o desenho em cena.js; aqui decide-se o que acontece e quando.
   As corridas usam isto tudo, menos o relógio e os fantasmas: o que é só delas está em corrida.js, que se carrega quando se escolhem; a sala das corridas com amigos está em amigos.js. */
import "../data/circuito-barlavento.js";
import "../data/circuito-linha.js";
import "../data/circuito-planalto.js";
import "../logic/bolide.js";
import { cena } from "./cena.js";
import { horaDe } from "./luz.js";
import { fita, contorno } from "./fita.js";
import { som, caixa } from "./som.js";

const B = SalaLogica.bolide, { DT, PILOTOS, PARCIAIS } = B, { el, esc, store, settings, setSetting, toast, modal, ranking, stats, ui, vibrate, motion, sound } = Sala;
const lim = (v, a, b) => v < a ? a : v > b ? b : v, sinal = v => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(3), RAD = Math.PI / 180;
const ARTE_PARTIDA = .93; /* como guia o piloto automático até entregar o carro a quem joga */
const COR = { jorge: [1, .55, .32], carlos: [.78, .87, 1], luis: [1, .8, .3], valter: [.36, .6, 1], eu: [.72, 1, .86] }, MAIS_RAPIDO = PILOTOS[PILOTOS.length - 1].id, CIRCUITOS = globalThis.SALA_CIRCUITOS, MOTOR = { normal: 1, baixo: .4, sem: 0 };
/* As opções e o que cada uma aceita; a primeira é a de origem. No computador, com rato e teclado, o carro acelera sozinho de origem; no telemóvel há os dois pedais. */
const RATO = matchMedia("(hover:hover) and (pointer:fine)").matches;
const OPCOES = { ajuda: RATO ? ["normal", "manual", "facil"] : ["manual", "normal", "facil"], volante: ["polegar", "botoes", "inclinar"], resposta: ["normal", "suave", "direta"], mao: ["esquerda", "direita"], linha: [true, false], fantasma: [true, false], luz: ["auto", "dia", "fim"], camara: ["longe", "halo", "cabina"], motor: ["normal", "baixo", "sem"], rival: ["auto", "eu"].concat(PILOTOS.map(p => p.id)) };
const ICO = {
  pausa: '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>',
  camara: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/></svg>',
  opcoes: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/></svg>',
  outra: '<svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2.200-5.100"/><path d="M4 4v4.500h4.500"/></svg>',
  sobe: '<svg viewBox="0 0 24 24"><path d="M6 12.500l6-6 6 6M6 18.500l6-6 6 6"/></svg>',
  carro: '<svg viewBox="0 0 40 16" aria-hidden="true"><path d="M2 3h7v3.500h5l5-3h4l3 3.200 9 1.300 3 3H2z"/><circle cx="8.500" cy="11.500" r="3.700"/><circle cx="30" cy="11.500" r="3.700"/></svg>'
};

/* Um ecrã de jogo dentro de sitio. G vem do js/games/bolide.js. Devolve { fecha, pausa }.
   Uma página aberta desde antes da atualização ainda só conhece um circuito (G.MODO), e tem de servir na mesma. */
export async function abre(sitio, G) {
  const { ID, LOTE, tempo, vivo, PISTAS = [{ id: G.MODO }], daPista = m => m, pistaDe = () => G.MODO } = G, M = Object.assign({ melhor: null, medalha: "", vezes: 0, escala: 1, opc: {} }, store.get(ID, {})), opc = {}, guarda = () => { M.opc = opc; store.set(ID, M); };
  /* O que está guardado pode vir de uma importação: só se aproveita o que faz sentido. */
  for (const k in OPCOES) opc[k] = M.opc && OPCOES[k].includes(M.opc[k]) ? M.opc[k] : OPCOES[k][0]; if (!(M.escala > .5 && M.escala <= 1)) M.escala = 1; M.vezes = +M.vezes || 0; if (!M.pistas || typeof M.pistas !== "object" || Array.isArray(M.pistas)) M.pistas = {};
  for (const { id } of PISTAS) { const q = daPista(M, id); if (!(q.melhor && q.melhor.ms > 0 && Array.isArray(q.melhor.parciais))) q.melhor = null; if (!PILOTOS.some(p => p.medalha === q.medalha)) q.medalha = ""; }
  /* 23/12/2026: no telemóvel passou a haver os dois pedais de origem. Quem tinha o que vinha antes muda também, e volta a ver as dicas. */
  if (M.pedais !== 2) { M.pedais = 2; if (!RATO) { if (opc.ajuda === "normal") opc.ajuda = "manual"; M.vezes = 0; } }
  const raiz = document.documentElement, R = el("div", { class: "bo" }, `
    <canvas class="bo-tela" role="img" aria-label="O circuito, visto do carro"></canvas><div class="bo-chao"></div>
    <div class="bo-toque" aria-hidden="true"><div class="bo-metade trava"><span>Travão</span></div><div class="bo-metade acel"><span>Acelerador</span></div><div class="bo-nivel"><i></i></div><div class="bo-leme"><i></i></div><div class="bo-setas"><b class="e"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></b><b class="d"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></b></div><div class="bo-pedal trava"><span>Travão</span></div><div class="bo-pedal acel"><span>Acelerador</span></div></div>
    <div class="bo-hud" aria-hidden="true"><div class="bo-rel"><b>0:00.0</b><small></small></div><b class="bo-dif"></b><div class="bo-mapa"><canvas></canvas><i class="f"></i><i class="e"></i></div><div class="bo-vel"><b>0</b><small>km/h</small><em>1</em><span><i></i></span><strong>DRS</strong></div><p class="bo-dica"></p><b class="bo-nome"></b></div>
    <div class="bo-bts"><button class="icon-btn" type="button" data-a="camara" aria-label="Mudar de câmara">${ICO.camara}</button><button class="icon-btn" type="button" data-a="pausa" aria-label="Pausa">${ICO.pausa}</button></div>
    <p class="bo-aviso" role="status"></p><button class="btn primary bo-repor" type="button" data-a="repor">Voltar à pista</button>
    <div class="bo-conta" aria-hidden="true"></div><div class="bo-placa" aria-hidden="true"><b></b><span></span><em></em><small></small></div>
    <section class="bo-painel" aria-label="Bólide"><div class="bo-capa"><div><h3></h3><p class="bo-sub"></p><div class="bo-pistas" role="radiogroup" aria-label="Circuito"></div><p class="bo-dados"></p></div><div class="bo-fita"><canvas></canvas><i></i></div></div>
      <div class="bo-lado"><div class="bo-modos" role="group" aria-label="Tipo de corrida"><button type="button" data-a="tempo" aria-pressed="true">Contra-relógio</button><button type="button" data-a="corrida" aria-pressed="false">Computador</button><button type="button" data-a="amigos" aria-pressed="false">Amigos</button></div>
      <p class="bo-pergunta" id="bo-perg">Quem queres perseguir?</p><div class="bo-tabela" role="radiogroup" aria-labelledby="bo-perg"></div><div class="bo-acoes"></div></div></section>
    <div class="bo-carrega"><div><h3>Bólide</h3><b></b><canvas></canvas><p role="status">A abrir o circuito</p><small>Traçado: © contribuidores do OpenStreetMap. Relevo: Copernicus.</small></div></div>
    <p class="sr" role="status" data-v="fala"></p>`), q = s => R.querySelector(s), D = {};
  for (const [k, s] of Object.entries({ tela: ".bo-tela", toque: ".bo-toque", leme: ".bo-leme", setaE: ".bo-setas .e", setaD: ".bo-setas .d", pTrava: ".bo-pedal.trava", pAcel: ".bo-pedal.acel", mTrava: ".bo-metade.trava", mAcel: ".bo-metade.acel", nivel: ".bo-nivel i", rel: ".bo-rel b", ult: ".bo-rel small", dif: ".bo-dif", mapa: ".bo-mapa canvas", mE: ".bo-mapa .e", mF: ".bo-mapa .f", vel: ".bo-vel b", mud: ".bo-vel em", rpm: ".bo-vel span i", dica: ".bo-dica", nome: ".bo-nome", aviso: ".bo-aviso", conta: ".bo-conta", placa: ".bo-placa", capa: ".bo-capa h3", sub: ".bo-sub", pistas: ".bo-pistas", fita: ".bo-fita canvas", fE: ".bo-fita i", dados: ".bo-dados", perg: ".bo-pergunta", tabela: ".bo-tabela", acoes: ".bo-acoes", carrega: ".bo-carrega", fala: "[data-v=fala]" })) D[k] = q(s);
  const poe = (n, v) => { if (n._t !== v) { n._t = v; n.textContent = v; } }; /* só mexe na página quando o texto muda */
  const cx = caixa(); let fim = false, modo = "", s = null, sm = null, raf = 0, ult = 0, luzAtiva = null, aPedirLuz = false, vigia = null;
  /* O circuito em que se está: P é a pista, N o que se guarda dela (a melhor volta e a medalha) e refs as voltas de referência. */
  let pista = "", P = null, N = null, refs = null; const refsDe = {}, chave = () => ID + ":volta" + (pista === PISTAS[0].id ? "" : ":" + pista); /* a volta do primeiro circuito fica onde sempre esteve */
  function escolhe(id) { pista = id; B.usa(id); P = B.ideal(); N = daPista(M, id); refs = refsDe[id] || (refsDe[id] = {}); }
  sitio.appendChild(R); raiz.classList.add("bo-cheio");
  /* K: as corridas (corrida.js), depois de se escolherem; contra(): está escolhido o computador; K.X é a corrida que está a decorrer, se houver.
     Z: a sala com amigos (amigos.js); comAmigos(): está escolhida; segue(): há uma corrida com amigos por trás da pausa, porque essas não param */
  let K = null, Z = null; const aCorrer = () => modo === "corre" || modo === "partida", contra = () => M.tipo === "corrida" && !!K, comAmigos = () => M.tipo === "amigos" && !!Z, viva = () => K && K.X, segue = () => modo === "pausa" && !!viva() && !!K.X.rede;
  if (G.sala) M.tipo = "amigos"; /* veio de um convite (js/app.js) */
  const emFesta = () => R.classList.contains("festa"); /* a passar a meta de uma corrida, antes de se ver o resultado */
  function poeModo(m) { modo = m; R.dataset.modo = m; raiz.classList.toggle("bo-corre", aCorrer() || m === "retoma" || emFesta()); acorda(vela()); }
  function poeOpc() { R.dataset.ajuda = opc.ajuda; R.dataset.volante = opc.volante; R.dataset.mao = opc.mao; R.dataset.camara = opc.camara; }
  /* O ecrã não se apaga a meio de uma volta, nem enquanto se espera pelos amigos. A licença para isso demora a chegar e só se pede uma de cada vez: uma que se esquecesse deixava o ecrã aceso para sempre. */
  const vela = () => aCorrer() || segue() || comAmigos() && Z.acordado;
  async function acorda(on) {
    if (!navigator.wakeLock || aPedirLuz || on === !!luzAtiva) return; if (!on) { const l = luzAtiva; luzAtiva = null; l.release().catch(() => 0); return; }
    aPedirLuz = true; try { const l = luzAtiva = await navigator.wakeLock.request("screen"); l.addEventListener("release", () => { if (luzAtiva === l) luzAtiva = null; }); } catch (e) { /* com pouca bateria, o telemóvel pode não a dar */ } aPedirLuz = false; if (!vela()) acorda(false);
  }

  poeModo("carrega"); poeOpc(); escolhe(pistaDe(M));
  const quadroNovo = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))), dp = Math.min(2, devicePixelRatio || 1);
  function tela2(cv, larg, alt, o) { cv.width = larg * dp; cv.height = alt * dp; cv.style.width = larg + "px"; cv.style.height = alt + "px"; const x = cv.getContext("2d"); x.setTransform(dp, 0, 0, dp, 0, 0); const f = fita(P, Object.assign({ larg, alt }, o)); f.x = x; return f; }
  /* A luz: a que se escolheu ou, em automático, a da hora que é. No campeonato, cada corrida tem a sua. */
  function luz() { return opc.luz === "auto" ? contra() && K.luz() || horaDe(new Date().getHours()) : opc.luz; }
  let luzPosta = ""; const acertaLuz = () => { const l = luz(); if (l === luzPosta) return; s.hora(luzPosta = l); pintado = false; };

  /* ---------- Voltas de referência: as dos pilotos da casa e a melhor de quem joga ----------
     Cada uma tem o estado na meta, os comandos e o tempo em cada sítio da pista (T), para a diferença em direto. */
  function mede(v) {
    const T = new Float32Array(P.n + 1); let k = 0, da = 0, ta = 0;
    const r = B.repetir(v, c => { const d = c.ms ? P.L : c.dist, t = c.ms ? c.ms / 1000 : c.t; for (; k <= P.n && k * P.ds <= d; k++) T[k] = ta + (t - ta) * lim((k * P.ds - da) / Math.max(1e-6, d - da), 0, 1); da = d; ta = t; });
    return r.erro ? null : { e: v.e, log: B.le(v.log), ms: r.ms, parciais: r.parciais, T };
  }
  function daCasa(p) {
    const c = B.lancado(), log = []; let e = null;
    while (!c.ms) { const m = B.piloto(c, p.arte), k = B.codigo(m); B.passo(c, m); if (e) log.push(k); else if (c.voltas) e = B.estado(c); }
    return mede({ e, log: B.escreve(log) });
  }
  function minha() { const v = store.get(chave(), null); if (!v || !N.melhor) return null; const r = mede(v); return r && r.ms === N.melhor.ms ? r : null; }
  const tempoEm = (r, d) => { const x = lim(d / P.ds, 0, P.n), i = Math.min(P.n - 1, Math.floor(x)); return r.T[i] + (r.T[i + 1] - r.T[i]) * (x - i); };
  /* Quem se persegue: o que se escolheu ou, em automático, o próximo piloto da casa por bater; depois, a melhor volta de quem joga. */
  function rival() { if (opc.rival !== "auto" && refs[opc.rival]) return opc.rival; for (const p of P.pilotos) if (!N.melhor || N.melhor.ms >= p.ms) return p.id; return refs.eu ? "eu" : MAIS_RAPIDO; }
  const nomeDe = id => id === "eu" ? "a tua melhor volta" : (PILOTOS.find(p => p.id === id) || {}).nome || "";

  /* ---------- Tamanho, resolução e ecrã ---------- */
  let larg = 1, alto = 1, fm = null, fp = null; const re = { soma: 0, n: 0, lentas: 0, antes: 0, mexeu: false, falhas: 0, fixa: false, espera: 2 };
  function dpr() { const d = Math.min(devicePixelRatio || 1, 2), teto = Math.sqrt(2.7e6 / (larg * alto)); return Math.max(.6, Math.min(d, teto) * M.escala); }
  function tamanho() {
    larg = R.clientWidth || innerWidth; alto = R.clientHeight || innerHeight; const pe = alto > larg; R.dataset.lado = pe ? "alto" : "largo"; s.tamanho(larg, alto, dpr());
    /* No iPhone, a aplicação instalada pode ficar mais curta do que o ecrã (falha do sistema, WebKit 313800): sobra em baixo uma faixa onde não se consegue desenhar, só dar cor. A imagem acaba nessa cor. */
    const falta = pe && navigator.standalone === true ? screen.height - alto : 0; R.classList.toggle("curto", falta > 20 && falta < 110);
    fm = tela2(D.mapa, pe ? 104 : 118, pe ? 50 : 54, { pe: 0, inclina: .72, exagero: 3.500, margem: 6 }); fm.desenha(fm.x, 1, 2); poeFita(); enquadra(); pintado = false; if (modo === "pausa" || modo === "retoma") desenha(0, 1);
  }
  function poeFita() {
    const cx = D.fita.parentNode, q = cx.closest(".bo-painel"), w = Math.min(460, cx.clientWidth); let h = Math.min(w * .40, alto * (larg > alto ? .36 : .15)); if (w < 40) return;
    if (alto > larg) { D.fita.style.height = h + "px"; h = Math.max(54, h - Math.max(0, q.scrollHeight - q.clientHeight)); } /* de pé, se o painel não cabe, encolhe o desenho da pista, para os botões de baixo não ficarem cortados */
    fp = tela2(D.fita, w, h, { margem: 7 }); fp.desenha(fp.x, 1, 2.500);
  }
  /* No menu o carro aparece no bocado de ecrã que o painel deixa livre. A conduzir de pé, sobe o que for preciso para não ficar atrás da velocidade. */
  const enquadra = () => {
    if (modo === "fim" && emFesta()) return s.desvia(0, alto > larg ? -.06 : -.17); /* a faixa da chegada fica por cima do carro */
    if (modo !== "menu" && modo !== "fim") { const v = alto > larg ? D.vel.parentNode.offsetTop : 0; return s.desvia(0, v ? Math.max(0, .745 - (v - 6) / alto) : 0); }
    const lado = R.querySelector(".bo-lado"), livre = larg - lado.offsetWidth;
    if (modo === "menu" && comAmigos()) { /* os carros de quem está na sala ficam entre o título e o painel ou, deitado, por cima do título */
      const t = D.capa.parentNode, de = t.offsetTop, topo = lado.offsetTop; R.style.setProperty("--topo", topo + "px"); return alto >= larg ? s.desvia(0, .5 - (de + t.offsetHeight + topo) / 2 / alto, .95) : s.desvia(.5 - livre / 2 / larg, .5 - de * .6 / alto, livre / larg * .94);
    }
    if (alto >= larg) return s.desvia(0, .25); livre > 760 ? s.desvia(.5 - (livre + 470) / 2 / larg, .04) : s.desvia(.5 - livre * .56 / larg, .22);
  };
  /* Se o aparelho não aguenta, desenha com menos pontos; se isso não ajudar, o limite é outro (poupança de bateria) e volta atrás. */
  function adapta(dt) {
    /* uma imagem demorada é um soluço e não conta; muitas seguidas são um aparelho muito fraco, que vai logo para o mínimo */
    if (dt >= .1) { if (++re.lentas > 12 && M.escala > .56) { re.lentas = 0; M.escala = .55; s.tamanho(larg, alto, dpr()); guarda(); } return; } re.lentas = 0;
    re.soma += dt; if (++re.n < 50) return; const m = re.soma / re.n * 1000; re.soma = re.n = 0; if (re.espera > 0) { re.espera--; return; } if (re.fixa || m < 18.900) { re.mexeu = false; return; }
    if (re.mexeu && m > re.antes * .94 && ++re.falhas > 1) { re.fixa = true; M.escala = Math.min(1, M.escala / .72); s.tamanho(larg, alto, dpr()); guarda(); return; }
    if (M.escala > .56) { re.antes = m; re.mexeu = true; re.espera = 1; M.escala = Math.max(.55, M.escala * .85); s.tamanho(larg, alto, dpr()); guarda(); }
  }

  /* ---------- Comandos: polegar, botões, inclinação, teclado e comando de jogos ---------- */
  const leme = { id: null, x: 0, v: 0, y: 0 }, dedos = new Map(), tc = {}, inc = { v: 0, ok: false, pediu: false, espera: null }; let kv = 0, pedeRepor = false, comandoJogo = false, gA = {};
  const alcance = () => ({ suave: 84, normal: 62, direta: 44 })[opc.resposta] || 62, curva = v => { const a = Math.min(1, Math.abs(v)); return (v < 0 ? -1 : 1) * (a * .62 + a * a * .38); };
  function solta() { leme.id = null; leme.v = 0; dedos.clear(); for (const k in tc) tc[k] = false; kv = 0; pinta(); }
  function pinta() {
    const z = [...dedos.values()]; for (const [id, n] of [["trava", D.pTrava], ["acel", D.pAcel], ["trava", D.mTrava], ["acel", D.mAcel], ["e", D.setaE], ["d", D.setaD]]) n.classList.toggle("on", z.includes(id)); D.leme.classList.toggle("on", leme.id !== null);
    D.leme.style.cssText = leme.id === null ? "" : "left:" + leme.x + "px;top:" + leme.y + "px;--k:" + (leme.v0 * 46).toFixed(1) + "px";
  }
  /* Carrega-se no que se vê: cada dedo fica com o comando desenhado que tem mais perto, medido no ecrã quando lá pousa. Assim nunca há um sítio
     para o desenho e outro para o dedo, seja qual for o tamanho, a posição do telemóvel, o entalhe ou o lado do volante.
     A inclinar não há botões: a metade esquerda do ecrã trava e a direita acelera; se o carro acelera sozinho, trava-se em qualquer sítio. */
  let alvos = []; const PARES = { e: "ed", d: "ed", trava: "pedais", acel: "pedais", leme: "leme" };
  function olha() { alvos = []; for (const [id, n] of [["leme", D.leme], ["e", D.setaE], ["d", D.setaD], ["trava", D.pTrava], ["acel", D.pAcel]]) { const r = n.getBoundingClientRect(); if (r.width && !(id === "leme" && leme.id !== null)) alvos.push({ id, r }); } }
  function alvo(x, y, par) {
    if (opc.volante === "inclinar") return { id: opc.ajuda === "manual" && x >= larg / 2 ? "acel" : "trava" };
    let m = null, perto = 1e9; for (const a of alvos) if (!par || PARES[a.id] === par) { const l = Math.max(a.r.left - x, x - a.r.right, 0) + Math.max(a.r.top - y, y - a.r.bottom, 0) * .01; if (l < perto) { perto = l; m = a; } } return m;
  }
  function vira(x) { const a = alcance(), d = x - leme.x; if (d > a) leme.x += d - a; else if (d < -a) leme.x += d + a; leme.v0 = lim((x - leme.x) / a, -1, 1); leme.v = curva(leme.v0); }
  function toca(e) {
    if (!aCorrer() && modo !== "retoma") return; R.dataset.via = "toque"; const x = e.clientX, y = e.clientY; olha(); const a = alvo(x, y); if (!a) return; try { D.toque.setPointerCapture(e.pointerId); } catch (q) {}
    if (a.id === "leme") { /* o volante vem para baixo do polegar; mas quem carrega numa das setas desenhadas nele quer virar já para esse lado */
      const cx = (a.r.left + a.r.right) / 2, cy = (a.r.top + a.r.bottom) / 2, seta = Math.abs(x - cx) > 36 && Math.abs(x - cx) < a.r.width / 2 + 10 && Math.abs(y - cy) < a.r.height / 2 + 14;
      Object.assign(leme, { id: e.pointerId, x: seta ? cx : x, y: seta ? cy : lim(y, alto * .5, alto - 54), v: 0, v0: 0 }); if (seta) vira(x);
    } else dedos.set(e.pointerId, a.id); pinta();
  }
  function arrasta(e) {
    if (e.pointerId === leme.id) { vira(e.clientX); pinta(); return; }
    const antes = dedos.get(e.pointerId), a = antes && alvo(e.clientX, e.clientY, PARES[antes]); if (a && a.id !== antes) { dedos.set(e.pointerId, a.id); pinta(); } /* o dedo pode passar de um pedal para o outro, ou de uma seta para a outra, sem levantar */
  }
  function larga(e) { if (e.pointerId === leme.id) { leme.id = null; leme.v = 0; } dedos.delete(e.pointerId); pinta(); }
  D.toque.addEventListener("pointerdown", toca); D.toque.addEventListener("pointermove", arrasta); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) D.toque.addEventListener(n, larga);
  for (const n of ["touchstart", "touchmove"]) D.toque.addEventListener(n, e => { if (aCorrer() || modo === "retoma") e.preventDefault(); }, { passive: false }); D.toque.addEventListener("contextmenu", e => e.preventDefault());
  /* Inclinar o telemóvel como um volante: conta o ângulo do chão no plano do ecrã, em qualquer orientação. */
  function inclina(e) { if (e.beta == null) return; const b = e.beta * RAD, g = e.gamma * RAD, a = (screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) * RAD, x = Math.cos(b) * Math.sin(g) * Math.cos(a) + Math.sin(b) * Math.sin(a), t = Math.asin(lim(x, -1, 1)) / RAD, z = Math.abs(t) < 1 ? 0 : t - Math.sign(t); inc.v = curva(lim(z / ({ suave: 34, normal: 26, direta: 18 })[opc.resposta], -1, 1)); inc.ok = true; }
  /* O iPhone só deixa perguntar isto num toque. Enquanto não há resposta, não se pergunta outra vez. */
  async function pergunta() { const O = window.DeviceOrientationEvent; if (!O) return false; try { if (O.requestPermission && await O.requestPermission() !== "granted") return false; } catch (e) { return false; } if (fim) return false; inc.pediu = true; addEventListener("deviceorientation", inclina); return true; }
  const pedeInclinar = () => inc.pediu ? Promise.resolve(true) : inc.espera || (inc.espera = pergunta().finally(() => { inc.espera = null; })),
    inclinar = () => pedeInclinar().then(ok => { if (ok || opc.volante !== "inclinar") return; toast("Sem acesso à inclinação do telemóvel. Conduz com o polegar."); opc.volante = "polegar"; poeOpc(); });
  const TECLAS = { ArrowLeft: "e", KeyA: "e", ArrowRight: "d", KeyD: "d", ArrowUp: "acel", KeyW: "acel", ArrowDown: "trava", KeyS: "trava", Space: "trava" };
  function tecla(e) {
    if (modal.isOpen || e.metaKey || e.ctrlKey || e.altKey) return; const on = e.type === "keydown", k = TECLAS[e.code]; if (k && !on) tc[k] = false; const pára = () => { e.preventDefault(); e.stopPropagation(); }; if (on) destranca();
    if (aCorrer()) { if (k) { R.dataset.via = "teclas"; tc[k] = on; pára(); } else if (on && !e.repeat) { const f = { Escape: pausa, KeyP: pausa, KeyR: outraVez, KeyC: trocaCamara, Backspace: () => { pedeRepor = true; } }[e.code]; if (f) { pára(); f(); } } }
    else if (on && !e.repeat && modo === "pausa") { const f = { Escape: continua, KeyP: continua, KeyR: segue() ? null : parte }[e.code]; if (f) { pára(); f(); } }
  }
  function comandoDeJogo() {
    if (!comandoJogo || !navigator.getGamepads) return null; let g = null; for (const x of navigator.getGamepads()) if (x && x.connected && x.axes.length) { g = x; break; } if (!g) return null;
    const b = j => g.buttons[j] ? g.buttons[j].value || +g.buttons[j].pressed : 0, novoB = j => { const a = b(j) > .5, r = a && !gA[j]; gA[j] = a; return r; }, x = g.axes[0] || 0, d = b(15) - b(14), v = Math.abs(x) > .09 ? (x - Math.sign(x) * .09) / .91 : 0;
    const parado = modo === "menu" || modo === "fim" && !emFesta(); if (novoB(9)) aCorrer() ? pausa() : modo === "pausa" ? continua() : parado && avanca(); if (novoB(3)) trocaCamara(); if (novoB(2)) aCorrer() ? outraVez() : modo === "pausa" && parte(); if (novoB(0) && parado && !modal.isOpen) avanca(); if (novoB(1) && aCorrer()) pedeRepor = true;
    return { v: d ? d : curva(v), tr: Math.max(b(6), b(4)), ac: Math.max(b(7), b(5), modo === "corre" ? b(0) : 0) };
  }
  /* Com o jogo parado, o A e o Start fazem o do botão grande. No campeonato nem sempre é arrancar: acabado um, é começar outro. */
  const avanca = () => { const b = modo === "menu" && contra() && K.camp && D.acoes.querySelector(".primary"); if (b) b.click(); else parte(); };
  /* O que se pede ao carro neste passo, já com a ajuda escolhida. */
  function comandos(c) {
    const z = [...dedos.values()], e = tc.e || z.includes("e"), d = tc.d || z.includes("d"), quer = (d ? 1 : 0) - (e ? 1 : 0), g = gp, rampa = (quer && quer * kv >= 0 ? lim(8.2 - c.v * .055, 3.6, 8.2) : 10) * DT; kv += lim(quer - kv, -rampa, rampa); /* as setas são tudo ou nada: chegam ao fundo num instante a baixa velocidade, com mais tento a alta */
    let vol = kv, tr = tc.trava || z.includes("trava") ? 1 : 0, ac = tc.acel || z.includes("acel") ? 1 : 0; if (leme.id !== null) vol = leme.v; else if (opc.volante === "inclinar" && inc.ok && !quer && !kv) vol = inc.v; if (g) { if (Math.abs(g.v) > .02) vol = g.v; tr = Math.max(tr, g.tr); ac = Math.max(ac, g.ac); }
    if (opc.ajuda !== "manual") ac = tr > .1 ? 0 : 1 - .75 * lim((Math.abs(vol) - .84) / .16, 0, 1) * lim((c.v - 12) / 12, 0, 1);
    /* "Fácil": o piloto automático trata dos pedais e dá uma mão a virar, mas quem não vira sai da pista. */
    if (opc.ajuda === "facil") { const p = B.piloto(c, .8); if (viva() && modo === "corre") { const g = K.guia(); p.ac = g.ac; p.tr = g.tr; } vol += (p.vol - vol) * .4; if (tr < .1) { ac = c.piso > 1 ? 1 : p.ac; tr = c.piso > 1 ? 0 : p.tr; } }
    /* Quem não está a virar quer ir a direito: o carro alinha-se com a pista, com tão pouca força que não faz as curvas por ninguém. */
    if (opc.ajuda !== "facil" && Math.abs(vol) < .2 && c.v > 8 && !c.contra) vol += lim(B.piloto(c, 1, c.d).vol, -.1, .1) * (1 - Math.abs(vol) / .2);
    const r = pedeRepor; pedeRepor = false; return B.comando(vol, ac, tr, r);
  }
  /* A entrada lançada sai da trajetória ideal, que passa rente à relva, e acaba com o carro direito e com folga dos dois lados. */
  function entrada(c) { const t = lim((c.dist - P.partida[0] - 50) / 160, 0, 1); return B.piloto(c, ARTE_PARTIDA, P.linha[B.frente(c)] * (1 - t) + P.partida[2] * t); }

  /* ---------- A corrida ---------- */
  const CI = ["x", "z", "h", "vx", "vz", "v", "r", "d", "ax", "ay", "vol"], CC = CI.concat("s", "dist"), copia = (a, b) => { for (const k of CC) a[k] = b[k]; return a; };
  function entre(o, a, c, f) { for (const k of CI) o[k] = a[k] + (c[k] - a[k]) * f; let ds = c.s - a.s; if (ds > P.L / 2) ds -= P.L; else if (ds < -P.L / 2) ds += P.L; o.s = ((a.s + ds * f) % P.L + P.L) % P.L; o.dist = c.dist - (1 - f) * ds; o.ac = c.ac; o.tr = c.tr; o.desliza = c.desliza; o.piso = c.piso; return o; }
  let auto = 0, C = B.lancado(), log = null, e0 = null, T = null, tk = 0, td = 0, tt = 0, ps = [], sobra = 0, fan = null, sessao = [], gp = null, tPart = 0, contou = 0, tRet = 0, tParado = 0, tDica = 0, tHud = 0, tFixa = 0, tPlaca = 0, tFora = 0, tLista = 0, mudou = false, drs = false, difH = null, antesDaPausa = "corre"; /* mudou: trocaram-se os comandos e é preciso voltar a dizer como se conduz */ const A = copia({}, C), E = {}, F = {};
  const fazSom = () => { const a = Sala.audio && Sala.audio(); if (a && !sm) { try { sm = som(a); } catch (e) { sm = null; } } return a ? sm : null; }, ligaSom = () => { const x = fazSom(); if (sm) sm.volume(!!x); };
  /* Com amigos, a corrida pode começar sem se ter tocado em nada desde que a página abriu, e o navegador só deixa haver som, e o iPhone usar a inclinação, a partir de um toque ou de uma tecla. */
  const destranca = () => { if (!aCorrer()) return; Sala.audio(); if (opc.volante === "inclinar" && !inc.pediu) inclinar(); };
  /* Na sala com amigos não parte cada um por si: quem manda na sala pede a corrida, e ela chega a todos (amigos.js). */
  async function parte() {
    if (comAmigos() || segue()) return Z.parte(); if (modo === "fim" && K.X.camp >= 0) return menu(); /* essa já conta para o campeonato: a seguir vê-se a classificação */
    const id = contra() ? K.circuito() : ""; if (id && id !== pista) { fazSom(); if (opc.volante === "inclinar") inclinar(); await mudaPista(id, K.onde()); if (fim || pista !== id || modo !== "menu") return; } /* o som e a inclinação têm de se pedir no toque, antes de o circuito se abrir */
    arranca(() => contra() ? K.nova() : B.lancado());
  }
  function arranca(carro) {
    if (opc.volante === "inclinar") comAmigos() ? pedeInclinar() : inclinar();
    if (modo === "menu") sessao = []; solta(); ligaSom(); if (K) K.larga(); C = carro(); acertaLuz(); R.dataset.tipo = viva() ? "corrida" : "tempo"; R.classList.toggle("rede", !!viva() && !!K.X.rede); copia(A, C); cx.poe(C.v); log = e0 = null; fan = null; ps = []; sobra = tPart = contou = tParado = 0; difH = null; tFixa = 0; s.fantasma(0, null); poeModo("partida"); enquadra(); s.muda(opc.camara); s.salta(); s.guia(0, 0, 0); escondePlaca(); poe(D.dif, ""); D.dif.className = "bo-dif"; poe(D.aviso, ""); R.classList.remove("parado");
    const te = matchMedia("(hover:hover) and (pointer:fine)").matches && !("ontouchstart" in window); if (!R.dataset.via) R.dataset.via = te ? "teclas" : "toque"; tDica = M.vezes < 4 || mudou ? viva() ? 5 : 11 : 0; mudou = false; dica(); M.vezes++; guarda(); if (document.activeElement && R.contains(document.activeElement)) document.activeElement.blur();
  }
  function dica() {
    const m = opc.ajuda === "manual", f = opc.ajuda === "facil", v = opc.volante, i = v === "inclinar"; R.classList.toggle("ensina", tDica > 0);
    poe(D.dica, !tDica ? "" : R.dataset.via === "teclas" ? "Setas para virar" + (f ? "" : ", seta para baixo para travar") + (m ? ", para cima para acelerar" : "") + (viva() && K.X.rede ? ". C muda a câmara." : ". R recomeça, C muda a câmara, P faz pausa.") :
      (i ? "Inclina o telemóvel para virar." : v === "botoes" ? "Usa as setas para virar." : "Desliza o polegar para virar.") +
      (f ? " O carro acelera e trava sozinho." : m ? i ? " Carrega na metade esquerda do ecrã para travar e na direita para acelerar." : " Do outro lado tens o travão e o acelerador." : i ? " Carrega no ecrã para travar: o carro acelera sozinho." : " Carrega no travão para travar: o carro acelera sozinho."));
  }
  /* A cada passagem pela meta começa uma volta: guarda-se o estado do carro e, daí em diante, todos os comandos. */
  function novaVolta() { e0 = B.estado(C); log = []; ps = []; T = new Float32Array(P.n + 1); tk = 1; td = C.dist; tt = C.t; const id = rival(), r = refs[id]; fan = null; if (r) { const c = B.carro(r.e); if (c) { fan = { id, r, c, a: copia({}, c), k: 0, alfa: 0 }; fan.salto = (C.t - c.t) / DT; } } s.fantasma(0, fan && opc.fantasma ? COR[fan.id] : null); D.nome.className = "bo-nome " + (fan ? fan.id : ""); }
  function andaFantasma() { copia(fan.a, fan.c); const l = fan.r.log; B.passo(fan.c, fan.k < l.length ? B.decifra(l[fan.k++]) : B.piloto(fan.c, .8)); }
  function umPasso(so) {
    copia(A, C); if (viva()) { corre(so); return; } const m = modo === "partida" ? entrada(C) : auto ? B.piloto(C, auto) : comandos(C); if (log) log.push(B.codigo(m)); if (m.repor) s.salta(); const v = C.voltas; B.passo(C, m); if (m.repor) { copia(A, C); cx.poe(C.v); } if (fan) andaFantasma();
    if (C.bate > 2.500) { if (sm) sm.pancada(C.bate); if (C.bate > 7) vibrate(40); }
    if (log) { const d = C.ms ? P.L : C.dist, t = C.ms ? C.ms / 1000 : C.t; for (; tk <= P.n && tk * P.ds <= d; tk++) T[tk] = tt + (t - tt) * lim((tk * P.ds - td) / Math.max(1e-6, d - td), 0, 1); td = d; tt = t; if (ps.length < 2 && C.dist >= PARCIAIS[ps.length] * P.L) parcial(); }
    if (C.ms) acabou(C.ms); if (C.ms || C.voltas !== v) novaVolta(); if (modo === "partida" && C.dist > P.partida[1]) { poeModo("corre"); conta("Vai!"); if (sm) sm.apito(990, .35, .2); }
  }
  /* o mesmo, numa corrida: andam todos, e quem diz o que aconteceu é o corrida.js. so: conduz o computador (com amigos: em pausa, ou a apanhar a corrida depois de uma paragem) */
  function corre(so) { if (modo !== "corre" && !segue()) return; const m = so || segue() ? null : auto ? B.piloto(C, auto) : comandos(C); if (m && m.repor) s.salta(); K.passo(m); if (m && m.repor) { copia(A, C); cx.poe(C.v); } if (C.bate > 2.500 && sm) sm.pancada(C.bate); }
  function parcial() { const t = Math.round(C.t * 1000); ps.push(t); if (fan) { mostraDif((t - fan.r.parciais[ps.length - 1]) / 1000, true); tFixa = 2.600; } if (sm) sm.apito(1320, .07, .08); }
  function mostraDif(v, grande) { poe(D.dif, grande ? sinal(v) : (v < 0 ? "−" : "+") + Math.abs(v).toFixed(2)); D.dif.className = "bo-dif " + (v <= 0 ? "bom" : "mau") + (grande ? " grande" : ""); }
  function acabou(ms) {
    const antes = N.melhor, melhor = !antes || ms < antes.ms, ganhou = P.pilotos.filter(p => ms < p.ms && (!antes || antes.ms >= p.ms)).pop(); sessao.push(ms); const dif = antes ? (ms - antes.ms) / 1000 : null;
    stats.record(ID, pista, { time: Math.round(ms / 1000), score: LOTE - ms }); ranking.add(ID, pista, { name: settings.name || "Eu", score: LOTE - ms, time: Math.round(ms / 1000), extra: { ms } });
    if (melhor) {
      const v = { e: e0, log: B.escreve(log) }; N.melhor = { ms, parciais: ps.slice(), em: Date.now() }; refs.eu = { e: e0, log: Uint16Array.from(log), ms, parciais: ps.slice(), T }; if (ganhou) N.medalha = ganhou.medalha; if (ganhou && opc.rival !== "auto" && opc.rival !== "eu" && refs[opc.rival].ms > ms) opc.rival = "auto"; store.set(chave(), v); guarda();
      if (Sala.online && !auto && ms < 24e4) Sala.online.submit({ game: ID, diff: pista, time: ms / 1000, score: LOTE - ms, so: true, online: Object.assign({ ms }, v) }); /* o servidor repete a volta com os mesmos comandos */
    }
    const prox = rival(), pr = refs[prox]; placa(ms, dif === null ? "Primeiro tempo" : sinal(dif), dif === null || dif < 0, ganhou ? "À frente do " + ganhou.nome : melhor && antes ? "A tua melhor volta" : pr && prox !== "eu" ? "Faltam " + ((ms - pr.ms) / 1000).toFixed(3) + " s para o " + nomeDe(prox) : "Melhor: " + tempo(N.melhor.ms), ganhou);
    if (sm) { if (ganhou) [784, 988, 1175, 1568].forEach((f, j) => setTimeout(() => sm && sm.apito(f, .22, .14), j * 110)); else if (melhor) [784, 1175].forEach((f, j) => setTimeout(() => sm && sm.apito(f, .16, .12), j * 100)); else sm.apito(660, .12, .1); } if (melhor) vibrate(ganhou ? [30, 50, 30, 50, 70] : 30);
    D.fala.textContent = "Volta em " + tempo(ms) + ". " + (melhor ? "É a tua melhor." : ""); poe(D.ult, "Última " + tempo(ms)); tFixa = 0; poe(D.dif, "");
    if (tFora > 14 && opc.ajuda !== "facil" && !M.sugeriu) { M.sugeriu = true; guarda(); setTimeout(() => toast("Muita relva? Na pausa, em Opções, escolhe Pedais: nenhum, e o carro trava por ti.", 5000), 5200); } tFora = 0;
  }
  function placa(ms, l2, bom, l3, medalha) { const [a, b, m, c] = D.placa.children; a.textContent = tempo(ms); b.textContent = l2; b.className = bom ? "bom" : "mau"; m.textContent = medalha ? "Medalha de " + medalha.medalha.toLowerCase() : ""; c.textContent = l3; D.placa.className = "bo-placa on" + (medalha ? " " + medalha.id : ""); tPlaca = medalha ? 5.200 : 4.200; /* sai antes da travagem da primeira curva */ R.classList.add("placa"); }
  function escondePlaca() { D.placa.className = "bo-placa"; tPlaca = 0; R.classList.remove("placa"); }
  function conta(t) { D.conta.innerHTML = ""; if (t) D.conta.appendChild(el("b", { class: t.length > 1 ? "vai" : "" }, t)); }

  /* R, ou o X do comando: no contra-relógio recomeça logo; a meio de uma corrida faz só pausa e é preciso carregar outra vez, senão uma tecla sem querer deitava tudo fora. */
  const outraVez = () => viva() && (K.X.rede || K.X.t > 10) ? pausa() : parte();
  function pausa() { if (!aCorrer()) return; antesDaPausa = modo; solta(); poeModo("pausa"); if (sm) sm.volume(false); painel(); const b = D.acoes.querySelector(".primary"); if (b && R.dataset.via === "teclas") b.focus(); }
  function continua() {
    if (modo !== "pausa") return; if (segue()) { if (document.activeElement && R.contains(document.activeElement)) document.activeElement.blur(); s.muda(opc.camara); ligaSom(); cx.poe(C.v); if (mudou) { tDica = 9; mudou = false; } poeModo(K.X.fase === "grelha" ? "partida" : "corre"); dica(); enquadra(); return; } /* com amigos não há contagem: a corrida não parou */
    if (antesDaPausa === "partida") { parte(); return; } if (document.activeElement && R.contains(document.activeElement)) document.activeElement.blur(); s.muda(opc.camara); ligaSom(); if (sm) sm.volume(false); if (mudou) { tDica = 9; mudou = false; } dica(); poeModo("retoma"); enquadra(); tRet = 1.500; contou = 0;
  }
  function menu() { if (K) K.larga(); R.classList.remove("rede"); R.dataset.tipo = comAmigos() ? "amigos" : contra() ? "corrida" : "tempo"; poeModo("menu"); acertaLuz(); if (sm) sm.volume(false); conta(""); escondePlaca(); s.fantasma(0, null); s.muda("longe"); s.guia(0, 0, 0); comecaDemo(); painel(); enquadra(); }
  function trocaCamara() { if (modo === "fim") return; const l = OPCOES.camara; opc.camara = l[(l.indexOf(opc.camara) + 1) % l.length]; poeOpc(); guarda(); if (modo !== "menu") { s.muda(opc.camara); enquadra(); if (!aCorrer()) desenha(0, 1); } if (modo === "menu" || modo === "pausa") painel(); }

  /* Contra-relógio, corrida contra o computador ou com amigos. O que é das corridas (adversários, classificação, luzes) só se carrega à primeira, e a sala com amigos também. */
  async function chama() { if (K) return; const m = await import("./corrida.js"); if (!s.rivais) await s.corrida(m.ADVERSARIOS); if (!fim && !K) K = m.corridas({ R, D, M, ICO, guarda, poe, copia, entre, tempo, bt, parte, menu, painel() { painel(); acertaLuz(); }, pista: () => pista, P: () => P, som: () => sm, cena: () => s, amigos: () => Z, ponto(n, d) { if (fm) poePonto(n, fm, d); },
    acaba() { solta(); poeModo("fim"); conta(""); s.guia(0, 0, 0); s.muda("longe"); enquadra(); espera = 0; }, resultado() { if (sm) sm.volume(false); poeModo("fim"); painel(); enquadra(); const b = D.acoes.querySelector(".primary"); if (b && R.dataset.via === "teclas") b.focus(); } }); }
  async function chamaAmigos() {
    await chama(); if (Z || fim) return; const m = await import("./amigos.js"); if (!Z && !fim) Z = m.amigos({ R, D, M, ICO, guarda, poe, bt, menu, painel, opcoes, mudaPista, continua, K, pista: () => pista, modo: () => modo, aqui: () => modo === "menu" && comAmigos(), acorda: () => acorda(vela()), corre(ap) { M.tipo = "amigos"; arranca(() => K.nova(ap)); }, mexeu() { pintado = false; }, async livre() { while (modo === "carrega" && !fim) await new Promise(r => setTimeout(r, 60)); }, /* o circuito já está todo no sítio */
      /* o servidor devolveu o carro, que entretanto andou: se foi para longe, a câmara vai atrás dele de uma vez */
      salta() { if (!viva()) return; const longe = Math.abs(C.x - A.x) + Math.abs(C.z - A.z) > 3; copia(K.X.eu.a, C); copia(A, C); cx.poe(C.v); if (longe) s.salta(); } });
  }
  async function escolheTipo(t) {
    if (!["menu", "pausa"].includes(modo) || t === R.dataset.tipo && modo === "menu") return; sound.tap(); if (t !== "tempo") try { await (t === "amigos" ? chamaAmigos() : chama()); } catch (e) { console.error(e); toast(navigator.onLine === false ? "Falta a internet para abrir as corridas pela primeira vez." : "Não foi possível abrir as corridas.", 4000); return; }
    if (fim || !["menu", "pausa"].includes(modo)) return; M.tipo = t; guarda(); menu(); const b = R.querySelector('.bo-modos [aria-pressed="true"]'); if (b && R.dataset.via === "teclas") b.focus();
  }

  /* No menu passa na televisão a melhor volta de quem joga ou, enquanto não houver, a do piloto mais rápido da casa. Quem escolheu as corridas vê uma. */
  const demo = { c: null, a: {}, k: 0, log: null };
  function comecaDemo() { sobra = 0; pintado = false; s.salta(); if (comAmigos()) Z.fundo(); else if (K) K.fundo(null); if (contra() || comAmigos()) return; const r = refs.eu || refs[MAIS_RAPIDO]; demo.c = B.carro(r.e); demo.log = r.log; demo.k = 0; copia(demo.a, demo.c); }
  let espera = 0, pintado = false; /* pintado: com menos movimento, atrás do menu e do resultado fica uma imagem parada, que só se pinta outra vez quando muda o tamanho do ecrã ou a luz */
  function correDemo(dt) { if (contra() || comAmigos()) { const e = K.montra(dt); if (fp) poePonto(D.fE, fp, e.s); pintado = true; return; } sobra = Math.min(sobra + dt, .2); while (sobra >= DT) { copia(demo.a, demo.c); B.passo(demo.c, demo.k < demo.log.length ? B.decifra(demo.log[demo.k++]) : B.piloto(demo.c, .955)); sobra -= DT; if (demo.c.ms) { const r = refs.eu || refs[MAIS_RAPIDO]; demo.c = B.carro(r.e); demo.log = r.log; demo.k = 0; copia(demo.a, demo.c); } } entre(E, demo.a, demo.c, sobra / DT); s.desenha(E, dt, null, null, true); if (fp) poePonto(D.fE, fp, E.s); pintado = true; }
  const poePonto = (n, f, d) => { const p = f.ponto(d); n.style.transform = "translate(" + p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px)"; };

  function desenha(dt, f) {
    entre(E, A, C, f); const X = viva(); let gs = null; if (!X && fan && opc.fantasma && log) { entre(F, fan.a, fan.c, f + fan.salto); const dd = Math.hypot(F.x - E.x, F.z - E.z), acabado = fan.k >= fan.r.log.length ? .4 : 1; fan.alfa = lim((dd - 2.500) / 7, .12, 1) * acabado; gs = [{ e: F, forca: fan.alfa }]; }
    s.guia(E.s, E.v, opc.linha && modo !== "partida" ? 1 : opc.linha ? .6 : 0);
    s.desenha(E, dt, gs, Object.assign({ luzes: cx.luzes, mud: cx.mud, kmh: Math.round(E.v * 3.600) }, X ? K.painelDoVolante() : { nome: fan ? (fan.id === "eu" ? "Tu" : nomeDe(fan.id).split(" ").pop()) : "", dif: difH, difT: difH === null ? "" : (difH < 0 ? "−" : "+") + Math.abs(difH).toFixed(2), tempo: relogio() }), false, X && K.interpola(X, f));
    const et = gs && s.sitio(0), ve = et ? lim((et[2] - 9) / 6, 0, 1) * lim((190 - et[2]) / 40, 0, 1) * fan.alfa : 0; D.nome.style.opacity = ve.toFixed(2); if (ve > 0) { D.nome.style.transform = "translate(" + et[0].toFixed(1) + "px," + et[1].toFixed(1) + "px) translate(-50%,-100%)"; poe(D.nome, fan.id === "eu" ? "Tu" : nomeDe(fan.id).split(" ").pop()); }
    if (drs !== s.asa) R.classList.toggle("drs", drs = s.asa); D.rpm.style.transform = "scaleX(" + cx.cheio.toFixed(2) + ")"; if (opc.volante === "inclinar") D.nivel.style.transform = "translateX(" + (E.vol * 54).toFixed(1) + "px)"; if (fm) { poePonto(D.mE, fm, E.s); D.mF.hidden = !gs; if (gs) poePonto(D.mF, fm, F.s); }
    if (X) K.hud(dt); tHud -= dt; if (tHud > 0 && dt) return; tHud = .1; poe(D.vel, String(Math.round(E.v * 3.600))); poe(D.mud, String(cx.mud)); poe(D.aviso, C.contra ? "Sentido contrário" : ""); if (X) return; poe(D.rel, relogio()); difH = fan && log && C.dist > 30 && C.dist < P.L - 5 ? C.t - tempoEm(fan.r, C.dist) : null; if (tFixa <= 0) { if (difH === null) { poe(D.dif, ""); D.dif.className = "bo-dif"; } else mostraDif(difH); }
  }
  const relogio = () => { if (!log) return "0:00.0"; const t = Math.max(0, C.t), m = t / 60 | 0; return m + ":" + (Math.floor((t - m * 60) * 10) / 10).toFixed(1).padStart(4, "0"); };

  /* As imagens aparecem no ecrã a intervalos certos, mas a hora que o navegador dá a cada uma anda uns milésimos para trás e para a frente, e a pista parecia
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
    if (modo === "fim") { const festa = emFesta(); espera += dt; if (!festa && (espera < .031 || modal.isOpen)) return; dt = espera; espera = 0; K.depois(dt, festa || motion() || !pintado); pintado = !festa; const e = K.X && K.X.eu.E; if (festa && sm && e) { sm.anda(e, cx, cx.anda(e, dt), false, MOTOR[opc.motor]); K.ouve(dt, false, MOTOR[opc.motor]); } return; }
    if (modo === "retoma") { tRet -= dt; const n = Math.ceil(tRet / .5); if (n !== contou) { contou = n; conta(n > 0 ? String(n) : ""); if (sm && n > 0) sm.apito(520, .08, .1); } if (tRet <= 0) { poeModo("corre"); if (sm && settings.sound) sm.volume(true); } return; }
    const atras = segue(); if (!aCorrer() && !atras) return; if (atras) { espera += dt; if (espera < .031) return; dt = espera; espera = 0; } else adapta(cru);
    if (viva() && K.X.fase === "grelha") { C.ac = atras ? 0 : comandos(C).ac; if (K.grelha(dt) && !atras) { poeModo("corre"); if (K.X.t < 1 && !(K.X.rede && K.X.rede.alvo() > 60)) conta("Vai!"); } }
    else if (modo === "partida") { tPart += dt; const n = tPart < .8 ? 0 : 4 - Math.floor((tPart - .8) / 1 + 1); if (n !== contou && n > 0) { contou = n; conta(String(n)); if (sm) sm.apito(495, .14, .16); } }
    const rede = viva() && K.X.rede; sobra = rede ? K.hora(sobra, dt) : sobra + dt; const so = sobra > 20 * DT; let n = 0; while (sobra >= DT && n < (rede ? 600 : 7) && (aCorrer() || segue())) { umPasso(so); sobra -= DT; n++; } if (sobra >= DT && !rede) sobra = 0; if (so) { copia(A, C); s.salta(); cx.poe(C.v); }
    if (atras) { if (segue()) { desenha(dt, Math.min(1, sobra / DT)); if ((tLista -= dt) <= 0) { tLista = .4; K.classe(); } } return; } if (!aCorrer()) return;
    const X = viva(); if (tPlaca > 0 && (tPlaca -= dt) <= 0) escondePlaca(); if (tFixa > 0) tFixa -= dt; if (tDica > 0 && modo === "corre" && (tDica -= dt) <= 0) { tDica = 0; dica(); } if (D.conta.firstChild && modo === "corre" && (X ? X.t > 1.100 : C.dist > P.partida[1] + 60)) conta("");
    if (modo === "corre" && !(X && X.t < 5)) { if (C.piso > 1) tFora += dt; tParado = C.v < 3 || C.contra || C.piso === 3 && C.v < 11 ? tParado + dt : 0; R.classList.toggle("parado", tParado > .9); if (tParado > 6) { tParado = 0; pedeRepor = true; } } desenha(dt, Math.min(1, sobra / DT)); if (!aCorrer()) return; const troca = X && modo === "partida" ? cx.parado(K.luzes || opc.ajuda === "manual" ? C.ac : 0, dt) : cx.anda(E, dt); if (sm) { sm.anda(E, cx, troca, opc.camara !== "longe", MOTOR[opc.motor]); if (X) K.ouve(dt, opc.camara !== "longe", MOTOR[opc.motor]); }
  }

  /* ---------- Menu e pausa: o mesmo painel ---------- */
  const bt = (t, f, c, i) => { const b = el("button", { type: "button", class: "btn " + (c || "") }, (i || "") + "<span>" + t + "</span>"); b.onclick = f; D.acoes.appendChild(b); };
  function painel() {
    const p = modo === "pausa", m = N.melhor, K1 = contra() || p && !!viva(), camp = K1 && !p && K.camp; R.classList.toggle("camp", camp && modo === "menu"); for (const b of R.querySelectorAll(".bo-modos [aria-pressed]")) b.setAttribute("aria-pressed", String(b.dataset.a === R.dataset.tipo));
    if (modo === "fim") { D.acoes.innerHTML = ""; pistas(false); K.painel("fim"); return; }
    poe(D.capa, p ? "Em pausa" : "Bólide"); poe(D.sub, p ? (log ? "Volta " + (sessao.length + 1) + ", " + relogio() : "A chegar à meta") : PISTAS.length > 1 ? "" : P.nome); pistas(!p && PISTAS.length > 1 && !camp); D.dados.textContent = p ? (sessao.length ? "Voltas de agora: " + sessao.slice(-4).map(tempo).join(", ") : "") : (P.L / 1000).toFixed(3).replace(".", ",") + " km, " + P.curvas.length + " curvas e " + Math.round(Math.max(...P.y) - Math.min(...P.y)) + " m de desnível";
    if (!p && comAmigos()) { D.acoes.innerHTML = ""; Z.painel(); enquadra(); return; } if (!K1) poe(D.perg, "Quem queres perseguir?"); const l = K1 ? [] : P.pilotos.map(x => ({ id: x.id, nome: x.nome, ms: x.ms })).concat({ id: "eu", nome: settings.name || "Tu", ms: m ? m.ms : 0 }).sort((a, b) => (a.ms || 1e9) - (b.ms || 1e9)), r = rival(); D.tabela.innerHTML = "";
    l.forEach(x => { const b = el("button", { type: "button", role: "radio", class: "bo-linha " + x.id, "aria-checked": String(x.id === r), disabled: !refs[x.id] }, "<i></i><b>" + esc(x.nome) + "</b>" + (x.id === r ? "<em>" + ICO.carro + "</em>" : "") + "<span>" + (x.ms ? tempo(x.ms) : "sem tempo") + "</span>"); b.onclick = () => { opc.rival = x.id; guarda(); sound.tap(); painel(); const n = D.tabela.querySelector("[aria-checked=true]"); if (n && R.dataset.via === "teclas") n.focus(); }; D.tabela.appendChild(b); });
    D.acoes.innerHTML = ""; const grande = K1 && K.painel(modo) || ["Arrancar", parte];
    if (segue()) { bt("Continuar", continua, "primary"); bt("Opções", opcoes, "", ICO.opcoes); bt("Sair da sala", Z.sair, "", ui.ICON.flag); }
    else if (p) { bt("Continuar", continua, "primary"); bt("Recomeçar", parte, "", ICO.outra); bt("Opções", opcoes, "", ICO.opcoes); bt("Terminar", menu, "", ui.ICON.flag); } else { bt(grande[0], grande[1], "primary", grande[2]); bt({ longe: "De longe", halo: "No halo", cabina: "Na cabina" }[opc.camara], () => { sound.tap(); trocaCamara(); }, "", ICO.camara); bt("Opções", opcoes, "", ICO.opcoes); if (K1) K.mais(); else if (m) bt("Partilhar", partilha, "", ui.ICON.share); }
    poeFita(); if (p && fp) poePonto(D.fE, fp, C.s);
  }
  /* Os circuitos: o contorno de cada um, o nome e a medalha que lá se tem. Escolher outro monta-o e volta ao menu. */
  function pistas(ver) {
    D.pistas.hidden = !ver; if (!ver) return; D.pistas.innerHTML = "";
    for (const x of PISTAS) { const q = daPista(M, x.id), v = PILOTOS.find(p => p.medalha === q.medalha), b = el("button", { type: "button", role: "radio", "aria-checked": String(x.id === pista), "data-pista": x.id }, contorno(CIRCUITOS[x.id], 38, 26) + "<span>" + x.label + "</span>" + (v ? '<i class="' + v.id + '" role="img" aria-label="Medalha: ' + v.medalha.toLowerCase() + '"></i>' : "")); b.onclick = () => { if (x.id !== pista) { sound.tap(); if (comAmigos()) Z.pista(x.id); else mudaPista(x.id); } }; b.disabled = comAmigos() && !Z.manda && x.id !== pista; D.pistas.appendChild(b); }
  }
  function opcoes() {
    const c = el("div", { class: "bo-opc" }), linha = (t, k, itens, sub, depois) => { const f = el("div", { class: "field col" }, '<span class="lbl">' + t + "<small></small></span>"), n = f.querySelector("small"), diz = v => { n.textContent = typeof sub === "object" ? sub[v] || "" : sub || ""; n.hidden = !n.textContent; }; f.appendChild(ui.seg(itens.map(([id, label]) => ({ id, label })), opc[k], v => { opc[k] = v; guarda(); poeOpc(); diz(v); if (depois) depois(v, f); }, t)); diz(opc[k]); c.appendChild(f); return f; };
    const ouve = () => { const x = fazSom(); if (x) x.prova(opc.camara !== "longe", MOTOR[opc.motor]); }; /* escolhe-se de ouvido */
    linha("Pedais", "ajuda", [["manual", "Os dois"], ["normal", "Só travão"], ["facil", "Nenhum"]], { manual: "Travas e aceleras tu.", normal: "Travas tu; o carro acelera sozinho.", facil: "O carro acelera e trava sozinho, com calma, e dá uma mão a virar." }, () => { mudou = true; });
    linha("Virar", "volante", [["polegar", "Polegar"], ["botoes", "Botões"], ["inclinar", "Inclinar"]], { polegar: "Pousa o polegar e desliza para os lados.", botoes: "Duas setas grandes.", inclinar: "O telemóvel é o volante. Não há botões: a metade esquerda do ecrã trava e a direita acelera." }, async (v, f) => { mudou = true; if (v === "inclinar" && !await pedeInclinar()) { toast("Este aparelho não deixou usar a inclinação."); opc.volante = "polegar"; guarda(); poeOpc(); modal.close(); opcoes(); } });
    linha("Resposta do volante", "resposta", [["suave", "Suave"], ["normal", "Normal"], ["direta", "Direta"]]); linha("Lado do volante", "mao", [["esquerda", "Esquerdo"], ["direita", "Direito"]], "Os pedais ficam do outro lado.", () => { mudou = true; });
    linha("Linha de travagem", "linha", [[true, "Mostrar"], [false, "Esconder"]], "Verde para acelerar, vermelha para travar."); linha("Carro fantasma", "fantasma", [[true, "Mostrar"], [false, "Esconder"]]);
    linha("Volume do motor", "motor", [["normal", "Normal"], ["baixo", "Baixo"], ["sem", "Sem"]], "", ouve);
    linha("Luz", "luz", [["auto", "Automática"], ["dia", "Dia"], ["fim", "Fim de tarde"]], "", () => { acertaLuz(); if (modo === "pausa") desenha(0, 1); });
    const f = el("div", { class: "field" }, '<span class="lbl" id="bo-som">Sons</span>'), b = el("button", { class: "switch", role: "switch", "aria-checked": String(!!settings.sound), "aria-labelledby": "bo-som" }); b.onclick = () => { const v = !settings.sound; setSetting("sound", v); b.setAttribute("aria-checked", String(v)); if (v) sound.place(); }; f.appendChild(b); c.appendChild(f);
    modal.open({ title: "Opções", body: c, actions: [{ label: "Pronto", primary: true }], onClose: painel });
  }
  function partilha() {
    const m = N.melhor; if (!m) return; const seg = P.pilotos.filter(p => m.ms >= p.ms).pop(), l = [N.medalha ? "Medalha: " + N.medalha.toLowerCase() : "Contra-relógio", "Terços: " + [m.parciais[0], m.parciais[1] - m.parciais[0], m.ms - m.parciais[1]].map(x => (x / 1000).toFixed(3)).join(", "), seg ? "A " + ((m.ms - seg.ms) / 1000).toFixed(3) + " s de " + seg.nome : "Mais depressa do que toda a casa"];
    Sala.share({ title: "Bólide", sub: P.nome, big: tempo(m.ms), unit: "", lines: l, text: "Bólide · " + P.nome + "\nA minha melhor volta: " + tempo(m.ms) + "\n" + l[0] + "\nFazes melhor?\n" + Sala.SITE });
  }

  /* ---------- Carregar ----------
     Monta o circuito escolhido enquanto a fita dele cresce no ecrã. O cenário de cada um só vem quando é preciso. */
  const tituloC = D.carrega.querySelector("h3"), cvC = D.carrega.querySelector("canvas"), txC = D.carrega.querySelector("p"), nomeC = D.carrega.querySelector("b");
  async function monta(id) {
    escolhe(id); poe(nomeC, P.nome); const fc = tela2(cvC, Math.min(420, innerWidth - 48), Math.min(170, innerHeight * .4), {}); let feito = 0;
    const carrega = async (t, ate) => { poe(txC, t); for (const a = feito; feito < ate;) { feito = Math.min(ate, feito + Math.max(.04, (ate - a) / 3)); fc.desenha(fc.x, feito, 3); await quadroNovo(); if (!vivo()) { fim = true; throw new Error("saiu"); } } };
    await carrega("A abrir o circuito", .12); const V = (await import("./cenario-" + id + ".js")).default, passos = { "o asfalto": .3, "as bancadas": .55, "o carro": .75 };
    if (!s) s = await cena(D.tela, { hora: luzPosta = luz() }); await s.poe(P, V, n => carrega("A preparar " + n, passos[n]));
    for (const p of P.pilotos) { if (!refs[p.id]) refs[p.id] = daCasa(p); await carrega("A chamar os pilotos da casa", feito + .05); }
    if (!refs.eu) refs.eu = minha(); if (K) K.outraPista(); else if (M.tipo === "corrida" || M.tipo === "amigos") { await carrega("A chamar os adversários", .97); await (M.tipo === "amigos" ? chamaAmigos() : chama()).catch(e => { console.error(e); }); } await carrega("Pronto", 1); if (M.pista !== id) { M.pista = id; guarda(); }
  }
  async function mudaPista(id, titulo = "Bólide") {
    const antes = pista; poe(tituloC, titulo); poeModo("carrega"); D.carrega.classList.remove("sai"); await new Promise(r => setTimeout(r, motion() ? 240 : 0));
    try { await monta(id); } catch (e) { if (fim) return; console.error(e); toast(navigator.onLine === false ? "Falta a internet para abrir este circuito pela primeira vez." : "Não foi possível abrir este circuito.", 4000); try { await monta(antes); } catch (x) { return; } }
    if (fim) return; s.muda("longe"); tamanho(); menu(); D.carrega.classList.add("sai"); ult = performance.now(); const b = D.pistas.querySelector("[aria-checked=true]"); if (b && R.dataset.via === "teclas") b.focus();
  }
  try {
    if (document.fonts) await Promise.race([Promise.all(["800 40px Jost", "600 20px Jost", "400 40px Cartaz"].map(f => document.fonts.load(f, "Bólide 1"))), new Promise(r => setTimeout(r, 1500))]).catch(() => 0);
    await monta(pista); s.muda("longe"); tamanho();
  } catch (e) {
    if (s) try { s.fecha(); } catch (x) {}
    const arruma = () => { fim = true; R.remove(); if (!document.querySelector(".bo")) raiz.classList.remove("bo-cheio", "bo-corre"); }; if (fim) { arruma(); return null; } /* saiu-se antes de acabar de carregar */
    fim = true; console.error(e); D.carrega.querySelector("div").innerHTML = "<h3>Bólide</h3><p>" + (navigator.onLine === false ? "Falta a internet para abrir o Bólide pela primeira vez." : "Este aparelho não conseguiu abrir o jogo em 3D. Fecha outras aplicações e tenta outra vez.") + "</p>"; return { fecha: arruma, pausa() {} };
  }

  /* ---------- Ligações ---------- */
  R.addEventListener("click", e => {
    if (comAmigos() && opc.volante === "inclinar") pedeInclinar(); /* de preferência antes da corrida, e não a meio */
    const b = e.target.closest("[data-a]"); if (b) ({ pausa, camara: trocaCamara, tempo: () => escolheTipo("tempo"), corrida: () => escolheTipo("corrida"), amigos: () => escolheTipo("amigos"), repor() { pedeRepor = true; tParado = 0; R.classList.remove("parado"); } })[b.dataset.a]();
  });
  for (const n of ["pointerup", "touchend"]) R.addEventListener(n, destranca, true);
  const escondido = () => { if (document.hidden) { pausa(); if (sm) sm.volume(false); /* a passar a meta já não há pausa, e o motor ficava a tocar */ } else { ult = performance.now(); acorda(vela()); } if (Z) Z.escondido(document.hidden); }, ligouComando = () => { comandoJogo = true; }, perdeu = e => { e.preventDefault(); pausa(); toast("O 3D parou. Sai do jogo e volta a entrar.", 6000); };
  addEventListener("keydown", tecla, true); addEventListener("keyup", tecla, true); addEventListener("blur", pausa); document.addEventListener("visibilitychange", escondido); addEventListener("gamepadconnected", ligouComando); D.tela.addEventListener("webglcontextlost", perdeu);
  let tRes = 0; vigia = new ResizeObserver(() => { cancelAnimationFrame(tRes); tRes = requestAnimationFrame(() => { if (!fim) tamanho(); }); }); vigia.observe(R);

  menu(); D.carrega.classList.add("sai"); M.escala = Math.min(1, M.escala * 1.060); ult = performance.now(); raf = requestAnimationFrame(quadro);
  return {
    pausa,
    fecha() {
      if (fim) return; fim = true; cancelAnimationFrame(raf); if (vigia) vigia.disconnect(); removeEventListener("keydown", tecla, true); removeEventListener("keyup", tecla, true); removeEventListener("blur", pausa); document.removeEventListener("visibilitychange", escondido); removeEventListener("gamepadconnected", ligouComando); removeEventListener("deviceorientation", inclina); D.tela.removeEventListener("webglcontextlost", perdeu);
      if (Z) Z.fecha(); poeModo("fora"); if (sm) sm.fecha(); s.fecha(); R.remove(); raiz.classList.remove("bo-cheio", "bo-corre");
    },
    /* para os testes: o estado e um piloto automático que anda n passos de uma vez e fica ao volante */
    _: { get C() { return C; }, get modo() { return modo; }, get som() { return sm; }, cx, compasso, M, opc, s, get K() { return K; }, get Z() { return Z; }, escolheTipo, get N() { return N; }, get refs() { return refs; }, get P() { return P; }, get pista() { return pista; }, mudaPista, parte, menu, usa(o) { Object.assign(opc, o); poeOpc(); solta(); enquadra(); }, pede: () => comandos(C), avanca(n, arte) { auto = arte; for (let j = 0; j < n && aCorrer(); j++) umPasso(); cx.poe(C.v); if (aCorrer()) desenha(0, 0); } }
  };
}
