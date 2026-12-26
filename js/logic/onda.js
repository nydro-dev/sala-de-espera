/* Sala de Espera — Onda gigante, a parte sem ecrã: a forma da onda, a prancha, as manobras, os surfistas da casa e a repetição de uma onda.
   O servidor corre este mesmo ficheiro para confirmar os pontos do ranking. Por isso, como no Rali, nada aqui usa o relógio, Math.random nem
   Math.sin e companhia: só somas, produtos, divisões e raízes, que dão os mesmos bits em todos os motores.

   As contas fazem-se a andar com a onda. Desse lado de lá, a onda está parada e é a água que lhe sobe pela parede, tão depressa como a onda anda
   em terra (c) em baixo, e quase nada na crista. A parede desenrola-se numa folha: x é o caminho ao longo da crista, para onde a onda vai abrindo,
   e q o caminho parede acima, da base (0) à crista (Q). f = q / Q.
   O surfista cai pela parede (a gravidade vezes a inclinação) e a água arrasta-o para cima; a prancha não anda de lado: só vira. É a água a subir
   que o empurra, e por isso se anda mais depressa a meio da parede, onde ela é a pique e a água ainda corre. No ombro, longe da espuma, a onda é
   mansa e perde-se velocidade; ao pé da espuma é onde ela dá mais.
   Comandos: um joystick e um botão. Para cima e para baixo aponta-se a prancha; para a frente foge-se da espuma; para trás trava-se, com o peso no pé de
   trás. O botão faz a manobra que o sítio pede (qual): em baixo a cavada, em cima a batida, e assim por diante. Sem botão não há manobras.
   Referências: H. Bascom e D. Sandwell (UCSD), "Physics of surfing energetics": a onda parte-se com c² = 1,28 g H e quem cai da crista fica com mais 2 g H. */
(function (raiz) {
  "use strict";
  const LG = raiz.SalaLogica = raiz.SalaLogica || {};
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, abs = v => v < 0 ? -v : v, PI = 3.141592653589793, G = 9.8, RAD = PI / 180;
  const HZ = 60, DT = 1 / HZ;
  const suave = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

  /* ---------- Seno, cosseno e arco iguais em todos os motores (os do Rali) ---------- */
  let SEN = 0, COS = 1;
  function roda(a) {
    const q = Math.round(a * .6366197723675814), r = a - q * 1.5707963267948966, e = r * r;
    const s = r * (1 + e * (-1 / 6 + e * (1 / 120 + e * (-1 / 5040 + e * (1 / 362880 - e / 39916800))))), c = 1 + e * (-.5 + e * (1 / 24 + e * (-1 / 720 + e * (1 / 40320 - e / 3628800))));
    const k = q & 3; if (k === 0) { SEN = s; COS = c; } else if (k === 1) { SEN = c; COS = -s; } else if (k === 2) { SEN = -s; COS = -c; } else { SEN = -c; COS = s; }
  }
  function arco(y, x) {
    const ay = abs(y), ax = abs(x), troca = ay > ax; let t = (troca ? ax : ay) / ((troca ? ay : ax) || 1), b = 0;
    if (t > .41421356237309503) { t = (t - 1) / (t + 1); b = PI / 4; }
    const e = t * t; let r = 0; for (let k = 21; k > 0; k -= 2) r = ((k & 2) ? -1 : 1) / k + e * r;
    r = b + t * r; if (troca) r = PI / 2 - r; if (x < 0) r = PI - r; return y < 0 ? -r : r;
  }

  /* ---------- A forma da parede ----------
     Um corte da onda, de baixo para cima, para cada grau de "cava" (p): 0 é o ombro manso, 1 a parede a pique que vai partir, 2 a parede enrolada por
     dentro de um tubo. ANG: inclinação em cada ponto; YN e ZN: altura e avanço, com a parede a medir 1 de comprido. */
  const NF = 48, NP = 32, ANG = new Float64Array((NP + 1) * (NF + 1)), SN = new Float64Array(ANG.length), YN = new Float64Array(ANG.length), ZN = new Float64Array(ANG.length), YMAX = new Float64Array(NP + 1);
  for (let j = 0; j <= NP; j++) {
    const p = j / NP * 2, a = p < 1 ? p : 1, b = p > 1 ? p - 1 : 0, meio = (9 + 64 * a + 13 * b) * RAD, fim = (6 + 58 * a * a * a + 106 * b) * RAD; let y = 0, z = 0;
    for (let i = 0; i <= NF; i++) {
      const f = i / NF, t = f < .66 ? meio * suave(f / .66) : meio + (fim - meio) * suave((f - .66) / .34), k = j * (NF + 1) + i; ANG[k] = t; roda(t); SN[k] = SEN;
      if (i) { roda((t + ANG[k - 1]) / 2); y += SEN / NF; z += COS / NF; } YN[k] = y; ZN[k] = z; if (y > YMAX[j]) YMAX[j] = y;
    }
  }
  /* Lê uma das tabelas entre pontos. */
  function tab(T, p, f) { const u = lim(p, 0, 2) / 2 * NP, v = lim(f, 0, 1) * NF, j = u >= NP ? NP - 1 : Math.floor(u), i = v >= NF ? NF - 1 : Math.floor(v), a = u - j, b = v - i, k = j * (NF + 1) + i, l = k + NF + 1; return (T[k] * (1 - b) + T[k + 1] * b) * (1 - a) + (T[l] * (1 - b) + T[l + 1] * b) * a; }
  const topo = p => { const u = lim(p, 0, 2) / 2 * NP, j = u >= NP ? NP - 1 : Math.floor(u); return YMAX[j] + (YMAX[j + 1] - YMAX[j]) * (u - j); };

  /* ---------- As ondas ---------- */
  const ONDAS = {}; let O = null;
  const usa = id => O = ONDAS[id] || (ONDAS[id] = faz(id, raiz.SALA_ONDAS[id])), onda = () => O || usa(Object.keys(raiz.SALA_ONDAS)[0]);
  function faz(id, D) {
    const H = D.H, V = Math.sqrt(2 * G * H), c = Math.sqrt(1.28 * G * H), l = []; let x = 0;
    for (const [s, v, tubo, alt] of D.secoes) { const vel = v * D.pressa; l.push({ a: x, b: x + s * vel * V, vel, tubo, alt }); x += s * vel * V; }
    /* de metro a metro, com as passagens de uma secção para a outra alisadas */
    const n = Math.ceil(x) + 2, vel = new Float64Array(n), tubo = new Float64Array(n), alt = new Float64Array(n); let j = 0;
    for (let i = 0; i < n; i++) { while (j < l.length - 1 && i >= l[j].b) j++; vel[i] = l[j].vel; tubo[i] = l[j].tubo; alt[i] = l[j].alt; }
    for (const [a, r] of [[vel, H * .3], [tubo, H * .25], [alt, H * .8]]) for (let q = 0; q < 2; q++) media(a, Math.round(r));
    return { id, D, nome: D.nome, H, V, c, T: H / V, L: x, n, vel, tubo, alt, secoes: l, espelho: !!D.espelho, folga: D.folga, casa: CASA.map((k, i) => Object.assign({ pts: D.metas[i] }, k)) };
  }
  function media(a, r) { const n = a.length, s = new Float64Array(n + 1); for (let i = 0; i < n; i++) s[i + 1] = s[i] + a[i]; for (let i = 0; i < n; i++) { const e = i - r < 0 ? 0 : i - r, d = i + r + 1 > n ? n : i + r + 1; a[i] = (s[d] - s[e]) / (d - e); } }
  const em = (a, x) => { const i = x < 0 ? 0 : x > a.length - 2 ? a.length - 2 : Math.floor(x), t = lim(x - i, 0, 1); return a[i] + (a[i + 1] - a[i]) * t; };
  /* Como está a onda a s metros da rebentação (à frente, positivo), no sítio x: a cava (p), a altura (h) e o comprimento da parede (Q). */
  const E = { p: 0, h: 0, Q: 0 };
  const CAVA = 3.4, TUBO = 2.3; /* em alturas de onda: até onde vai a parede em pé à frente da espuma; o tubo mais comprido */
  function estado(P, x, s, sobe) {
    const H = P.H, u = s / H, t = em(P.tubo, x); let p;
    if (u >= 0) { const v = lim(1 - u / CAVA, 0, 1); p = .12 + .88 * v * (.45 + .55 * v); } else p = 1 + lim(-u / .35, 0, 1) * lim(.35 + t, 0, 1);
    const ombro = u > 0 ? 1 - .5 * suave(u / 7) : 1; E.p = p; E.h = H * em(P.alt, x) * ombro * sobe; E.Q = E.h / topo(p); return E;
  }
  const comprido = (P, x) => P.H * (.12 + TUBO * suave(em(P.tubo, x) * 1.25 - .2)); /* quanto do lábio fica no ar atrás da rebentação */

  /* ---------- A prancha ---------- */
  const ARRASTO = .15, VIRA = 3.1, CURVA = .34, TRAVA = 4.5, FRENTE = .22; /* arrasto da água; rad/s que a prancha vira; o que se perde a virar; o que se trava com o peso atrás e o que se ganha com ele à frente */
  const ANG_MAX = 70 * RAD, VOO = .30, GIRO = .62, DURA = { cavada: .42, rasgada: .5, batida: .5, cutback: .85, aereo: .9 }; /* segundos que cada manobra manda na prancha */
  /* c: x, f (altura na parede), ux e uq (velocidades, a andar com a onda), xb (onde rebenta), ar (metros acima da crista, a voar), pts */
  function partida() {
    const P = onda(); return { t: 0, k: 0, x: 0, f: .95, ux: .42 * P.V, uq: 0, xb: -1.15 * P.H, s: 1.15 * P.H, ar: 0, voa: 0, vira: 0, ang: 0, r: .6 * P.V, v: P.c, p: 0, T: 0, dir: 0, lado: 0, bt: false, man: "", mt: 0, embalo: false, lanca: 0, giros: 0, giro: 0, mao: false, dentro: false, tubo: 0, tuboT: 0, fundo: 0,
      min: .95, max: .95, forte: .6 * P.V, desceu: false, pts: 0, base: 0, mult: 1, ult: "", desde: 9, folga: 0, vmax: 0, alta: 0, manobras: 0, melhorTubo: 0, tubos: 0, aereos: 0, cavadas: 0, ev: null, fim: false, caiu: "", completa: false };
  }
  const subida = t => .62 + .38 * suave(t / 3); /* a onda ainda está a crescer quando se larga o cabo */
  const CMD = { dir: 0, mao: false }, EV = { tipo: "", pts: 0, mult: 1, q: 0, nota: 0, giros: 0 };

  /* A manobra que o botão faz aqui e agora; "" se não há nenhuma. O ecrã mostra-a escrita no botão. */
  function qual(c) {
    if (c.fim || c.t < .8 || c.dentro) return ""; if (c.voa > 0) return c.giros < 2 && c.uq + Math.sqrt(c.uq * c.uq + 2 * G * c.ar) > G * (c.giros + .85 - c.giro) * GIRO * onda().T ? "giro" : ""; /* só enquanto há tempo de o acabar */ if (c.mt > 0) return ""; const P = onda(), lento = .05 * P.V;
    if (c.f < .5 && c.uq < (c.dir > 0 ? .3 * P.V : lento)) return c.dir > -.1 && c.max - c.min > .2 ? "cavada" : ""; /* já com o joystick a virar para cima */ if (c.f - c.min < .2) return "";
    if (c.dir > .3 && c.f > .66 && c.p > .5 && c.uq > VOO * P.V) return "aereo"; return c.s > 1.9 * P.H ? "cutback" : c.f > .74 ? "batida" : "rasgada";
  }
  /* Quanto vale o balanço que se traz, de 0 a 1: o que se subiu desde o fundo e a velocidade com que se vem. */
  const balanco = c => { const P = onda(); return lim((c.f - c.min) / .7, 0, 1) * lim(c.forte / P.V, .4, 1.2) / 1.2; };
  function carrega(c, P) {
    const t = qual(c); if (!t) return; if (t === "giro") { c.giros++; return; } c.man = t; c.mt = DURA[t]; if (t === "aereo") { c.lanca = balanco(c); return; }
    if (t === "cavada") { c.embalo = true; c.cavadas++; c.min = c.max = c.f; c.forte = c.r; EV.tipo = t; EV.pts = 0; EV.mult = c.mult; EV.q = c.r; EV.nota = 0; c.ev = EV; return; }
    const a = c.f - c.min, b = balanco(c), k = critico(P, c.s), alto = t === "batida" ? .75 + .45 * lim((c.f - .74) / .2, 0, 1) : 1, vale = b * alto * (c.embalo ? 1.15 : 1);
    manobra(c, P, t, 270 * vale * (.25 + .75 * vale) * (.35 + k), a, vale > .7 ? 2 : vale > .4 ? 1 : 0); c.embalo = false; c.min = c.max = c.f; c.forte = c.r;
  }

  /* m: o comando deste passo. Nos passos pares m.dir é a altura do joystick, nos ímpares é o lado (para a frente, positivo); o botão vai em todos. */
  function passo(c, m) {
    if (c.fim) return c; const P = onda(), H = P.H, V = P.V; c.ev = null; if (c.k & 1) c.lado = m.dir; else c.dir = m.dir; c.t += DT; c.k++; c.desde += DT; if (m.mao && !c.bt) carrega(c, P); c.bt = m.mao;
    if (c.mt > 0 && (c.mt -= DT) <= 0) { c.mt = 0; c.man = ""; } const trava = c.man === "cutback" ? 1 : lim(-c.lado, 0, 1), frente = lim(c.lado, 0, 1);
    /* A espuma anda ao seu ritmo, mas abranda um pouco quando está mesmo a chegar (há sempre uma última hipótese, menos para quem vai a travar) e apressa-se quando ficou para trás. */
    let s = c.x - c.xb; const tb = em(P.tubo, c.xb), elast = s < .7 * H ? 1 - (c.dentro ? .34 : .34 * (1 - trava)) * P.folga * (1 - tb) * lim(1 - s / (.7 * H), 0, 1) : 1 + .3 * lim((s / H - 1.8) / 1.5, 0, 1);
    c.xb += em(P.vel, c.xb < 0 ? 0 : c.xb) * V * DT * (c.xb < 0 ? .75 : elast); s = c.x - c.xb; const e = estado(P, c.x, s, subida(c.t)), Q = e.Q, p = e.p; c.p = p; c.mao = trava > .35;
    if (c.ar > 0 || c.voa > 0) { /* no ar: para cima e para baixo, enquanto a onda segue por baixo */
      c.voa += DT; c.uq -= G * DT; c.ar += c.uq * DT; c.x += c.ux * DT; c.vira = 0; c.giro = lim(c.giro + DT / (GIRO * P.T), 0, c.giros);
      if (c.ar <= 0) { c.ar = 0; c.f = .97; c.uq = lim(c.uq, -.75 * V, -.2 * V); const t = c.voa, g = c.giros; c.voa = 0; c.giros = c.giro = 0; c.aereos++; const vale = lim(t / P.T / 1.8, 0, 1.15) * (.4 + .6 * c.lanca);
        manobra(c, P, "aereo", 240 * vale * (1 + .4 * g) * (.55 + critico(P, s)) * (c.embalo ? 1.15 : 1), t, vale > .8 ? 2 : vale > .45 || g ? 1 : 0, g); c.embalo = false; c.min = c.max = .97; c.forte = c.r; c.man = ""; c.mt = 0; }
    } else {
      const y = tab(YN, p, c.f) / topo(p), sen = tab(SN, p, c.f), w = P.c * Math.sqrt(1 - .82 * lim(y, 0, 1));
      let ry = c.uq - w; const rx = c.ux; let r = Math.sqrt(rx * rx + ry * ry); if (r < .05 * V) r = .05 * V;
      /* Para onde se quer ir na parede. Sem mexer, segue-se a direito; perto da crista ou da base, a prancha dá a volta sozinha. */
      let dir = c.man === "cavada" || c.man === "aereo" ? 1 : c.man === "batida" || c.man === "rasgada" ? -1 : c.man === "cutback" ? -.45 : c.dir; const cresce = c.uq / Q; /* o que falta para lá chegar, com o andamento que leva */
      const alto = c.dentro ? .64 : .965, baixo = c.dentro ? .2 : .05, salta = c.man === "aereo" && c.uq > VOO * .5 * V;
      if (!salta) { const teto = (alto - c.f - lim(cresce, 0, 9) * .10) * 9; if (dir > teto) dir = lim(teto, -.8, 1); }
      const chao = -(c.f - baixo + lim(cresce, -9, 0) * .13) * 9; if (dir < chao) dir = lim(chao, -1, .8);
      if (c.dir === 0 && !c.man && !c.dentro) dir += lim((.55 - c.f) * .5, -.12, .12);
      const psi = dir * ANG_MAX * (c.dentro || s > .8 * H ? 1 : 1 - .28 * P.folga * (1 - lim(s / (.8 * H), 0, 1))); /* com a espuma em cima, a prancha aponta mais para a frente */ roda(psi); const a0 = arco(ry, rx), q = lim(w * COS / r, 0, .98), alvo = psi - arco(q, Math.sqrt(1 - q * q)); let falta = alvo - a0; if (falta > PI) falta -= 2 * PI; else if (falta < -PI) falta += 2 * PI;
      const max = VIRA * DT * (c.dentro ? .8 : c.man && c.man !== "cutback" ? 1.5 : 1), gira = lim(falta * .22, -max, max), a1 = a0 + gira; c.vira += (gira / max - c.vira) * .2; roda(a1);
      /* a gravidade ao longo da prancha, a água que trava, o que se perde a virar e a mão na parede */
      const k = (ARRASTO * (1 + TRAVA * trava - FRENTE * frente) + CURVA * abs(gira) / max * abs(gira) / max * .5) / H, sg = c.t < 2.5 ? 1.15 : 1; r += (-G * sen * SEN * sg - k * r * r) * DT; if (r < .12 * V) r = .12 * V;
      c.ux = r * COS; c.uq = r * SEN + w; if (c.ux < .02 * V) c.ux = .02 * V; c.ang = a1; c.r = r; c.x += c.ux * DT; c.f += c.uq / Q * DT;
      if (c.f >= .985) { if (salta) { c.uq = lim(c.uq * 1.12, 0, .55 * V); /* no máximo, um terço da onda acima da crista */ c.giros = c.giro = 0; c.ar = .01; c.voa = DT; c.f = 1; } else { c.f = .985; if (c.uq > 0) c.uq = 0; if (c.man === "aereo") { c.man = ""; c.mt = 0; } } }
      if (c.f < .02) { c.f = .02; if (c.uq < 0) c.uq *= .5; }
      conta(c, P, s);
    }
    c.s = s = c.x - c.xb; const pc = P.c - c.uq * .7, v = Math.sqrt(c.ux * c.ux + pc * pc); c.v = v; if (v > c.vmax && c.t > 1) c.vmax = v; if (e.h > c.alta) c.alta = e.h;
    /* ---- Dentro do tubo, na espuma ou debaixo do lábio ---- */
    const u = -s, Tq = comprido(P, c.xb), cai1 = .5 * V * DT; c.T = Tq < c.T - cai1 ? c.T - cai1 : Tq; const T = c.T; /* o tubo fecha-se depressa, mas dá tempo de sair */ if (c.voa <= 0) {
      const dentro = u > 0 && T > .5 * H; if (dentro && !c.dentro) { c.dentro = true; c.tuboT = 0; c.fundo = 0; }
      if (c.dentro) { if (u > .04 * H) c.tuboT += DT; if (u > c.fundo) c.fundo = u; if (u < -.05 * H) { c.dentro = false; if (c.tuboT > .4) { c.tubos++; if (c.tuboT > c.melhorTubo) c.melhorTubo = c.tuboT; manobra(c, P, "tubo", 170 * c.tuboT / P.T * (1 + .16 * lim(c.tuboT / P.T, 0, 5)) * (.7 + .6 * lim(c.fundo / H, 0, 1)), c.tuboT, c.tuboT > 2.5 ? 2 : c.tuboT > 1.4 ? 1 : 0); } c.min = c.max = c.f; c.forte = c.r; } }
      if (u > T + .10 * H) return cai(c, c.dentro ? "tubo" : "espuma"); if (c.dentro && u > .5 * H && c.f > .80) return cai(c, "labio");
    } else if (u > .5 * H) return cai(c, "espuma");
    if (c.x >= P.L) { c.completa = c.fim = true; c.bonus = Math.round(c.pts * .2 + 150); c.pts = Math.round(c.pts) + c.bonus; }
    else if (c.k >= PASSOS_MAX) cai(c, "espuma");
    return c;
  }
  function cai(c, porque) { c.fim = true; c.caiu = porque; c.pts = Math.round(c.pts); return c; }
  const critico = (P, s) => 1.35 * (1 - suave((s / P.H - .15) / 2.2)); /* quanto mais perto da espuma, mais valem as manobras */

  /* O balanço para a manobra seguinte: até onde se desceu, até onde se subiu e a velocidade que se ganhou. */
  function conta(c, P) {
    if (c.f < c.min) { c.min = c.f; c.forte = c.r; } if (c.f > c.max) c.max = c.f; if (c.r > c.forte) c.forte = c.r;
    if (!c.desceu && c.uq > .07 * P.V && c.t > .5) { c.desceu = true; if (!c.ev) manobra(c, P, "descida", 90 + 6 * P.H, c.v, 0); }
  }
  /* Variar vale mais: cada manobra boa e diferente da anterior sobe o multiplicador; repetir, ou fazer uma fraca, baixa-o. */
  function manobra(c, P, tipo, pts, q, nota, giros) {
    if (c.desde > 6.5) c.mult = 1; else if (tipo !== c.ult && (nota || tipo === "descida")) c.mult = lim(c.mult + .25, 1, 3); else c.mult = lim(c.mult - .25, 1, 3);
    pts = Math.round(pts * (.7 + P.H / 40) * c.mult); c.desde = 0; c.ult = tipo; c.manobras++; c.pts += pts; EV.tipo = tipo; EV.pts = pts; EV.mult = c.mult; EV.q = q; EV.nota = nota || 0; EV.giros = giros || 0; c.ev = EV;
  }

  /* ---------- Surfistas da casa ----------
     Os pontos de cada um estão em metas, em js/data/onda.js, e dão as medalhas. O piloto automático (arte de 0 a 1) surfa no menu e nos testes. */
  const CASA = [{ id: "ze", nome: "Zé Marola", medalha: "Bronze" }, { id: "rita", nome: "Rita Maresia", medalha: "Prata" }, { id: "to", nome: "Tó Vagalhão", medalha: "Ouro" }, { id: "alda", nome: "Alda Mar Alto", medalha: "Azulejo" }];
  function piloto(c, arte) {
    const P = onda(), H = P.H, u = c.x - c.xb, T = comprido(P, c.xb), Tf = comprido(P, c.xb + .5 * H), Tl = comprido(P, c.xb + 1.5 * H); let dir = 0, trava = false; const manda = (d, l, b) => comando(c.k & 1 ? l : d, b && !c.bt);
    const quer = arte > .35 && T > .9 * H && Tl > .7 * H; /* há tubo e dura */
    if (c.voa > 0) return manda(0, 0, arte > .75 && c.voa < .1 && c.uq > .42 * P.V && !c.giros);
    if (c.dentro || quer && u < 1.1 * H) { const alvo = c.dentro && Tl < .8 * H ? 1 : -T * (.15 + .35 * arte); trava = u > alvo && u > -T * .55; const sai = c.dentro && Tl < 1.2 * H; if (sai) trava = false; dir = lim((.45 - c.f) * 2.5 - c.uq / P.V * .8, -.7, .7); return manda(dir, trava ? -1 : sai ? 1 : 0, false); }
    const perto = (1.2 - .5 * arte) * H; if (u < perto && !quer) return manda(lim((.5 - c.f) * 2.2 - c.uq / P.V * .8, -.6, .6), 1, false); /* a fugir da espuma, a direito a meio da parede */
    const cima = .62 + .36 * arte, fundo = .42 - .26 * arte, forca = .5 + .5 * arte; const q = qual(c); dir = c.uq > 0 ? c.f > cima - .02 ? -forca : forca : c.f < fundo + .05 ? forca : -forca; if (c.t < 1.4) dir = -forca;
    return manda(dir, u > 2 * H ? -.5 * arte : 0, q === "cavada" ? arte > .45 && c.f < fundo + .06 : q && c.f > cima - .09 && c.uq > 0);
  }

  /* ---------- Comandos gravados ----------
     O joystick em 31 posições (num passo a altura, no outro o lado) e o botão: um carácter por passo. Arredondam-se antes de usar, para a repetição ser exata. */
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", PASSOS_MAX = 60 * 110, LOG_MAX = PASSOS_MAX;
  function comando(dir, mao) { CMD.dir = Math.round(lim(dir, -1, 1) * 15) / 15; CMD.mao = !!mao; return CMD; }
  const codigo = m => Math.round(m.dir * 15) + 15 + (m.mao ? 31 : 0), decifra = q => comando((q % 31 - 15) / 15, q > 30);
  const escreve = a => { let o = ""; for (let i = 0; i < a.length; i++) o += B64[a[i]]; return o; };
  function le(txt) {
    if (typeof txt !== "string" || txt.length > LOG_MAX || !/^[\w-]*$/.test(txt)) return null; const o = new Uint8Array(txt.length);
    for (let i = 0; i < o.length; i++) { const q = txt.charCodeAt(i); o[i] = q === 95 ? 63 : q > 96 ? q - 71 : q > 64 ? q - 65 : q === 45 ? 62 : q + 4; if (o[i] > 61) return null; } return o;
  }
  /* Repete uma onda, do cabo ao fim. Devolve { pts, ms, completa } ou { erro }. */
  function repetir(b, cada) {
    const g = le(b && b.log); if (!g || g.length < HZ) return { erro: "comandos" }; const c = partida();
    for (let k = 0; k < g.length; k++) { passo(c, decifra(g[k])); if (cada) cada(c); if (c.fim) return k === g.length - 1 ? { pts: c.pts, ms: Math.round(c.t * 1000), completa: c.completa, c } : { erro: "comandos a mais" }; }
    return { erro: "por acabar" };
  }
  function daCasa(arte) { const c = partida(), l = []; while (!c.fim) { const m = piloto(c, arte); l.push(codigo(m)); passo(c, m); } return { log: escreve(l), pts: c.pts, c }; }

  LG.onda = { DT, HZ, NF, usa, onda, estado, comprido, tab, topo, YN, ZN, ANG, SN, em, subida, partida, passo, qual, balanco, piloto, comando, codigo, decifra, escreve, le, repetir, daCasa, CASA, LOG_MAX, CAVA };
  if (typeof module !== "undefined" && module.exports) module.exports = LG.onda;
})(typeof globalThis !== "undefined" ? globalThis : this);
