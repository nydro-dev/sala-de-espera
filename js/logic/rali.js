/* Sala de Espera — Rali, a parte sem ecrã: os troços, o carro na terra e no ar, os pilotos da casa e a repetição de uma passagem.
   O servidor corre este mesmo ficheiro para confirmar os tempos do ranking. Por isso, como no Bólide, nada aqui usa o relógio,
   Math.random nem Math.sin e companhia: só somas, produtos, divisões e raízes, que dão os mesmos bits em todos os motores.
   Medidas em metros e segundos. O chão é o plano x (este), z (sul) e y para cima; o rumo h cresce para a direita;
   d é a distância ao eixo da estrada (direita positiva) e s o caminho desde o princípio dela; a partida está em PARTIDA. */
(function (raiz) {
  "use strict";
  const LG = raiz.SalaLogica = raiz.SalaLogica || {};
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, PI = 3.141592653589793, G = 9.8;
  const HZ = 60, DT = 1 / HZ; /* 60 passos por segundo, um comando por passo; o ecrã desenha entre dois passos */
  const PARTIDA = 30, DEPOIS = 170, CARRO = .95, CANTO = 2.2; /* estrada antes da partida e depois da meta; meia largura do carro e meio comprimento */

  /* ---------- Seno, cosseno e arco tangente iguais em todos os motores ---------- */
  let SEN = 0, COS = 1;
  function roda(a) {
    const q = Math.round(a * .6366197723675814), r = a - q * 1.5707963267948966, e = r * r;
    const s = r * (1 + e * (-1 / 6 + e * (1 / 120 + e * (-1 / 5040 + e * (1 / 362880 - e / 39916800))))), c = 1 + e * (-.5 + e * (1 / 24 + e * (-1 / 720 + e * (1 / 40320 - e / 3628800))));
    const k = q & 3; if (k === 0) { SEN = s; COS = c; } else if (k === 1) { SEN = c; COS = -s; } else if (k === 2) { SEN = -s; COS = -c; } else { SEN = -c; COS = s; }
  }
  function arco(y, x) {
    const ay = Math.abs(y), ax = Math.abs(x), troca = ay > ax; let t = (troca ? ax : ay) / ((troca ? ay : ax) || 1), b = 0;
    if (t > .41421356237309503) { t = (t - 1) / (t + 1); b = PI / 4; }
    const e = t * t; let r = 0; for (let k = 21; k > 0; k -= 2) r = ((k & 2) ? -1 : 1) / k + e * r;
    r = b + t * r; if (troca) r = PI / 2 - r; if (x < 0) r = PI - r; return y < 0 ? -r : r;
  }

  /* ---------- Dos sinais do navegador à estrada ----------
     RAIOS: o raio de cada aperto. A entrada e a saída de uma curva são em clotoide, como nas estradas a sério: o volante roda aos poucos.
     SALTOS: quanto sobe a rampa e quanto desce a seguir (inclinações), para o carro largar o chão. */
  const RAIOS = [0, 11, 18, 29, 46, 78, 140], SALTOS = [null, [.09, .05], [.13, .08], [.17, .11]], RAMPA = 24, CAI = 34, FOLGA = .8; /* FOLGA: espaço a mais de cada lado, para o carro poder ir atravessado */
  const TERRA = 0, ASFALTO = 1, BERMA = 2, MATO = 3, AGUA = 4;
  const TROCOS = {}; let P = null;
  const usa = id => P = TROCOS[id] || (TROCOS[id] = faz(id, raiz.SALA_TROCOS[id])), troco = () => P || usa(Object.keys(raiz.SALA_TROCOS)[0]);

  function le(D) {
    const bocados = [{ l: PARTIDA }], notas = [], zonas = [], abertas = {}, gente = [], inclina = [[0, 0]], largura = []; let s = PARTIDA;
    for (const t of D.notas.trim().split(/\s+/)) {
      let m;
      if ((m = /^r(\d+)$/.exec(t))) { bocados.push({ l: +m[1] }); s += +m[1]; }
      else if ((m = /^([de])([1-6])([fa]?):(\d+)$/.exec(t))) {
        const n = +m[2], lado = m[1] === "d" ? 1 : -1, ang = m[4] * PI / 180, r0 = RAIOS[n], r1 = m[3] === "f" ? RAIOS[n - 1] * 1.15 : m[3] === "a" ? RAIOS[n + 1] * .8 : r0, k0 = 1 / r0, k1 = 1 / r1;
        let e = lim(r0 * .55, 8, 30); if ((k0 + k1) * e / 2 > ang * .8) e = ang * 1.6 / (k0 + k1); /* as clotoides viram metade do que o arco virava */
        const a = 2 * (ang - (k0 + k1) * e / 2) / (k0 + k1), l = 2 * e + a;
        bocados.push({ l, e, a, k0: k0 * lado, k1: k1 * lado }); notas.push({ s, fim: s + l, tipo: "curva", lado, n, ang: +m[4], fecha: m[3] === "f", abre: m[3] === "a", longa: +m[4] >= 90 && n > 1 && m[3] !== "f", gancho: n === 1 && +m[4] > 130 }); s += l;
      }
      else if ((m = /^s([1-3])$/.exec(t))) notas.push({ s, fim: s + CAI, tipo: "salto", n: +m[1] });
      else if (t === "agua") { bocados.push({ l: 9 }); zonas.push({ q: "agua", a: s, b: s + 9 }); notas.push({ s, fim: s + 9, tipo: "agua", n: 0 }); s += 9; }
      else if (t === "gente") gente.push(s);
      else if ((m = /^%(-?\d+)$/.exec(t))) inclina.push([s, m[1] / 100]);
      else if ((m = /^w([\d.]+)$/.exec(t))) largura.push([s, +m[1]]);
      else if ((m = /^\+(\w+)$/.exec(t))) abertas[m[1]] = s;
      else if ((m = /^-(\w+)$/.exec(t))) { zonas.push({ q: m[1], a: abertas[m[1]], b: s }); delete abertas[m[1]]; }
      else throw new Error("troço: " + t);
    }
    bocados.push({ l: DEPOIS }); return { bocados, notas, zonas, gente, inclina, largura, meta: s, L: s + DEPOIS };
  }
  function faz(id, D) {
    const T = le(D), n = Math.floor(T.L) + 1, ds = 1, novo = v => new Float64Array(n).fill(v || 0);
    const x = novo(), y = novo(), z = novo(), tx = novo(), tz = novo(), k = novo(), h = novo(), sobe = novo(), lomba = novo(), meia = novo(), esq = novo(), dir = novo(), voo = new Uint8Array(n), chao = new Uint8Array(n).fill(D.piso === "asf" ? ASFALTO : TERRA);
    /* curvatura */
    let q = 0, a0 = 0;
    for (let i = 0; i < n; i++) {
      while (q < T.bocados.length - 1 && i - a0 > T.bocados[q].l) a0 += T.bocados[q++].l;
      const b = T.bocados[q], u = i - a0; if (!b.k0) continue; k[i] = u < b.e ? b.k0 * u / b.e : u > b.l - b.e ? b.k1 * Math.max(0, b.l - u) / b.e : b.k0 + (b.k1 - b.k0) * (u - b.e) / b.a;
    }
    let ru = D.rumo * PI / 180; for (let i = 0; i < n; i++) { if (i) { const m = (k[i] + k[i - 1]) / 2; roda(ru + m / 2); x[i] = x[i - 1] + COS; z[i] = z[i - 1] + SEN; ru += m; } roda(ru); tx[i] = COS; tz[i] = SEN; h[i] = ru; }
    /* larguras: mais folga por fora das curvas apertadas e nos saltos */
    let w = 3.6, j = 0; for (let i = 0; i < n; i++) { while (j < T.largura.length && T.largura[j][0] <= i) w = T.largura[j++][1]; meia[i] = w + FOLGA + lim(Math.abs(k[i]) * 18 - .35, 0, .9); }
    /* subidas: as que os sinais pedem, arredondadas, e umas ondas largas por cima; depois os saltos */
    j = 0; w = 0; for (let i = 0; i < n; i++) { while (j < T.inclina.length && T.inclina[j][0] <= i) w = T.inclina[j++][1]; sobe[i] = w; }
    for (let r = 0; r < 2; r++) media(sobe, 28); media(meia, 6);
    for (let i = 0; i < n; i++) { roda(i / 37); let v = SEN * .012; roda(i / 91 + 2); v += SEN * .014; sobe[i] += v * lim((i - PARTIDA) / 60, 0, 1); }
    for (const t of T.notas) if (t.tipo === "salto") {
      const [cima, baixo] = SALTOS[t.n], s0 = Math.round(t.s); for (let i = s0 - RAMPA; i < s0 + CAI; i++) { const u = i - s0; sobe[i] += u <= 0 ? cima * suave((u + RAMPA) / RAMPA) : u < 4 ? cima - (cima + baixo) * suave(u / 4) : -baixo * (1 - suave((u - 4) / (CAI - 4))); }
      for (let i = s0 - 4; i < s0 + 14 + t.n * 9; i++) voo[i] = 1;
    } else if (t.tipo === "agua") for (let i = Math.round(t.s) - 14; i < t.s + 24; i++) sobe[i] += i < t.s - 1 ? -.05 : i > t.fim + 1 ? .05 : 0;
    media(sobe, 1); y[0] = D.altura; for (let i = 1; i < n; i++) y[i] = y[i - 1] + (sobe[i] + sobe[i - 1]) / 2; for (let i = 0; i < n; i++) lomba[i] = (sobe[Math.min(n - 1, i + 3)] - sobe[Math.max(0, i - 3)]) / 6;
    for (const e of T.zonas) for (let i = Math.round(e.a); i < e.b; i++) if (e.q === "asf") chao[i] = ASFALTO; else if (e.q === "agua") chao[i] = AGUA;
    /* até onde se pode ir de cada lado: a berma e o que lá estiver (talude, muro, árvores) */
    for (let i = 0; i < n; i++) { const c = lim(Math.abs(k[i]) * 26, 0, 1.4), v = meia[i] + 1.7; esq[i] = v + (k[i] > 0 ? c : 0); dir[i] = v + (k[i] < 0 ? c : 0); }
    for (const e of T.zonas) if (e.q === "vila" || e.q === "ponte") for (let i = Math.round(e.a); i < e.b; i++) { esq[i] = meia[i] + .8 + (k[i] > 0 ? .6 : 0); dir[i] = meia[i] + .8 + (k[i] < 0 ? .6 : 0); }
    media(esq, 5); media(dir, 5);
    const comp = T.meta - PARTIDA; return { id, D, nome: D.nome, n, ds, L: n - 1, comp, meta: T.meta, x, y, z, tx, tz, k, h, sobe, lomba, meia, esq, dir, voo, chao, notas: T.notas, zonas: T.zonas, gente: T.gente, pilotos: PILOTOS.map((p, q) => Object.assign({ arte: TEMPOS[id][q][0], ms: TEMPOS[id][q][1] }, p)) };
  }
  const suave = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  /* média corrida, r para cada lado */
  function media(a, r) { const n = a.length, c = new Float64Array(n + 1); for (let i = 0; i < n; i++) c[i + 1] = c[i] + a[i]; for (let i = 0; i < n; i++) { const e = Math.max(0, i - r), d = Math.min(n, i + r + 1); a[i] = (c[d] - c[e]) / (d - e); } }
  const zona = (P, q, s) => P.zonas.some(e => e.q === q && s >= e.a && s < e.b);
  /* A altura da estrada em qualquer sítio, sem degraus entre os pontos. */
  function altura(P, s) { let i = Math.floor(s); if (i < 0) i = 0; else if (i > P.n - 2) i = P.n - 2; const t = s - i, u = 1 - t, y0 = P.y[i], y1 = P.y[i + 1]; return y0 * (1 + 2 * t) * u * u + P.sobe[i] * t * u * u + y1 * t * t * (3 - 2 * t) - P.sobe[i + 1] * t * t * u; }
  function solo(P, i, d) { const q = Math.abs(d) - P.meia[i]; return q < .15 ? P.chao[i] : q < 1.1 ? BERMA : MATO; }

  /* ---------- O carro ----------
     Tração às quatro rodas e muito motor. O nariz vira logo; o carro vai atrás dele a deslizar, atravessado, sem perder o balanço, como em gelo.
     Largar o acelerador ou tocar no travão com o volante virado solta a traseira (c.solto, de 0 a 1), e o acelerador segura a derrapagem.
     Por chão (terra, asfalto, berma, mato, água): aderência de lado, a travar e a puxar (m/s²); quanto o nariz roda além do que os pneus
     aguentam; quanto se pode atravessar (tangente do ângulo) e quanto mais com a traseira solta; quanto demora a agarrar (s); e o que o
     próprio chão trava (fixo e por velocidade). */
  const LADO = [24, 26.5, 20, 14, 16], TRAVA = [25, 28, 21, 15, 17], PUXA = [18, 21, 14, 9, 10], GIRA = [2.1, 1.8, 2.1, 1.9, 1.8], ESC = [.36, .22, .38, .38, .3], SOLTA = [.46, .36, .46, .46, .4], AGARRA = [.22, .16, .24, .28, .22], CHAO = [[0, 0], [0, 0], [.4, .02], [1.6, .12], [1.5, .22]];
  const POT = 640, ARRASTO = .0018, RAIO = 4.6, VOL = 26, VOLV = 90, VMAX = 72, CAIR = 20; /* CAIR: o que puxa o carro para baixo no ar, mais do que a gravidade, para os saltos serem curtos e secos */
  const peso = (lomba, v) => lim(1 + lomba * v * v / G * .5, .6, 1.25); /* nas lombas o carro fica leve, nas covas pesado */
  const puxa = (q, v) => Math.min(PUXA[q], POT / Math.max(v, 5));

  function novo(s, d, v) {
    const P = troco(), i = lim(Math.round(s), 0, P.n - 1), h = P.h[i], y = altura(P, s);
    return { i, x: P.x[i] - P.tz[i] * d, z: P.z[i] + P.tx[i] * d, h, y, chao: y, vy: 0, ar: false, voa: 0, queda: 0, vx: P.tx[i] * v, vz: P.tz[i] * v, r: 0, vol: 0, ac: 0, tr: 0, solto: 0, desliza: 0, beta: 0, piso: P.chao[i], t: 0, s, d, dist: s - PARTIDA, v, bate: 0, contra: false, ms: 0, ax: 0, ay: 0 };
  }
  /* Parado na linha, à espera do "vai". */
  const partida = () => novo(PARTIDA, 0, 0);
  /* Um passo. m = { vol: -1 a 1, ac: 0 a 1, tr: 0 a 1, repor }. Ao cruzar a meta, c.ms fica com o tempo (só nesse passo). */
  function passo(c, m) {
    const P = troco(); let i = c.i, h = c.h; c.bate = c.queda = c.ms = 0;
    if (m.repor) { c.x = P.x[i]; c.z = P.z[i]; c.s = i; h = P.h[i]; c.vx = P.tx[i] * 5; c.vz = P.tz[i] * 5; c.y = c.chao = altura(P, i); c.vy = 0; c.ar = false; c.r = c.vol = c.tr = c.solto = c.desliza = 0; }
    /* Os comandos não saltam: o volante e os pedais levam um instante a chegar onde se pede. */
    const antes = c.v, rv = VOL * DT / (1 + antes / VOLV); let e = m.vol - c.vol, vol = c.vol, ac = c.ac, tr = c.tr;
    vol += e > rv ? rv : e < -rv ? -rv : e; e = m.ac - ac; ac += e > 10 * DT ? 10 * DT : e < -14 * DT ? -14 * DT : e; e = m.tr - tr; tr += e > 12 * DT ? 12 * DT : e < -14 * DT ? -14 * DT : e; c.vol = vol; c.ac = ac; c.tr = tr;
    roda(h); const fx = COS, fz = SEN; let vx = c.vx, vz = c.vz, vl = vx * fx + vz * fz, vt = vz * fx - vx * fz, tx = P.tx[i], tz = P.tz[i], r = c.r, f = 0; const v2 = vl * vl + vt * vt, sentido = tx * fx + tz * fz, p = c.piso;
    if (c.ar) { vl -= ARRASTO * vl * vl * DT; r *= 1 - 1.6 * DT; r += (vol * .5 - r) * 1.5 * DT; c.desliza = Math.max(0, c.desliza - 3 * DT); } /* no ar não há travões, e o volante só dá um jeito ao nariz */
    else {
      let g = 1 + P.lomba[i] * v2 / G * .5; g = g < .6 ? .6 : g > 1.25 ? 1.25 : g; const de = (vt < 0 ? -vt : vt) / (vl > 4 ? vl : 4), gl = LADO[p] * g, gt = TRAVA[p] * g, vm = vl > 4 ? vl : 4;
      /* Ao comprido: motor, travões, ar, chão e inclinação. O que os pneus gastam a virar falta para acelerar, e o que gastam a travar falta, em parte, para virar. */
      const pega = PUXA[p] * g * Math.sqrt(1 - .35 * vol * vol), pot = POT / vm, motor = tr > .1 ? 0 : ac * (pega < pot ? pega : pot), trava = tr * gt; let uso = (motor * .35 + trava) / gt; if (uso > 1) uso = 1; const livre = gl * Math.sqrt(1 - .25 * uso * uso) * (1 + .2 * c.solto) * (1 + .3 * ac * (1 - tr) * (de > .4 ? 1 : de * 2.5));
      let a = motor - ARRASTO * vl * vl - trava - G * P.sobe[i] * sentido; a -= (1 - ac) * (2 + .07 * vl); a -= CHAO[p][0] * (vl > .5 ? 1 : 0) + CHAO[p][1] * vl;
      vl += a * DT; if (vl < 0) vl = 0;
      /* A traseira solta-se num instante, com o volante virado e sem acelerador; segura-se enquanto se vira ou se vai atravessado, e agarra quando se endireita. */
      const av = vol < 0 ? -vol : vol, b = vl > 4 ? (vt < 0 ? -vt : vt) / vl : 0; let so = c.solto;
      if (av > .25 && vl > 9 && (tr > .1 || ac < .3)) so += 7 * DT; else so -= (av > .3 || b > .25 ? .3 + 1.1 * ac : 3.5) * DT; c.solto = so = so > 1 ? 1 : so > 0 ? so : 0;
      /* De lado: o nariz roda logo, mais do que os pneus aguentam, e o carro vai atrás dele atravessado; a partir de um certo ângulo deixa de rodar: nunca faz pião.
         Quem larga o volante vê o carro endireitar-se sozinho. */
      const r1 = vl / RAIO, r2 = gl / vm * (1 + (GIRA[p] - 1 + .8 * so) * av), foge = (vol > 0 ? -vt : vt) / vm, esc = ESC[p] + SOLTA[p] * so; let vira = vol * (r1 < r2 ? r1 : r2);
      if (foge > esc) { const q = 1 - (foge - esc) * 5; vira *= q > 0 ? q : 0; }
      vira += vt / vm * (5 - 1.2 * so) * (1 - av) * (vl > 3 ? 1 : vl / 3); vira = vira > 3.6 ? 3.6 : vira < -3.6 ? -3.6 : vira; r += (vira - r) * (DT / (.026 + .0003 * vl));
      const quer = -vt / AGARRA[p], v0 = vl * vl + vt * vt; f = quer > livre ? livre : quer < -livre ? -livre : quer; vt += f * DT;
      /* Tração às quatro rodas: com o acelerador a fundo, as da frente puxam o carro para onde o nariz aponta (o que "livre" ganha ali em cima) e a traseira agarra mais cedo. */
      /* Os pneus mudam o caminho do carro, e com o acelerador a fundo quase não lhe tiram velocidade: desliza sem perder o balanço. Sem acelerador, ir atravessado trava. */
      const v1 = vl * vl + vt * vt; if (v1 < v0 && v1 > 25) { const q = Math.sqrt((v1 + .8 * ac * (1 - tr) * (v0 - v1)) / v1); vl *= q; vt *= q; }
      let q0 = (b - .07) * 2.2 + so * .15 + (trava > gt * .85 && vl > 7 ? .35 : 0) + (motor > pega * .95 && vl < 14 && ac > .8 ? .4 : 0); if (vl < 2) q0 = 0; if (q0 > 1) q0 = 1; const q1 = c.desliza - 4 * DT; c.desliza = q0 > q1 ? (q0 > 0 ? q0 : 0) : q1 > 0 ? q1 : 0;
    }
    vx = vl * fx - vt * fz; vz = vl * fz + vt * fx; h += r * DT; c.r = r; c.beta = vl > 2 ? vt / vl : 0; let x = c.x + vx * DT, z = c.z + vz * DT;
    /* Onde está: a projeção no eixo; se passou de meio metro, muda-se para o ponto vizinho. */
    let rx = x - P.x[i], rz = z - P.z[i], d = rz * tx - rx * tz, q = 1 - d * P.k[i], ao = (rx * tx + rz * tz) / (q > .2 ? q : .2);
    for (let j = 0; j < 5 && (ao > .5 || ao < -.5); j++) { const o = i; i += ao > 0 ? 1 : -1; if (i > P.n - 1) i = P.n - 1; else if (i < 0) i = 0; if (o === i) break; tx = P.tx[i]; tz = P.tz[i]; rx = x - P.x[i]; rz = z - P.z[i]; d = rz * tx - rx * tz; q = 1 - d * P.k[i]; ao = (rx * tx + rz * tz) / (q > .2 ? q : .2); }
    const s = i + (ao > 1 ? 1 : ao < -1 ? -1 : ao); c.i = i; c.s = s; c.dist = s - PARTIDA;
    /* O talude ou o muro. Conta o canto do carro que lá chega: atravessado, ocupa mais estrada. O carro perde a velocidade que levava contra o muro,
       raspa um pouco e vai-se endireitando ao longo dele, sem ressaltar nem rodar de repente. */
    const cr = fx * tz - fz * tx, ocupa = CARRO * (sentido < 0 ? -sentido : sentido) + CANTO * (cr < 0 ? -cr : cr), mx = P.dir[i] - ocupa, mn = ocupa - P.esq[i];
    if (d > mx || d < mn) {
      const fora = d > mx ? d - mx : d - mn, lado = fora > 0 ? 1 : -1; x += tz * fora; z -= tx * fora; d -= fora;
      let vn = vz * tx - vx * tz, vs = vx * tx + vz * tz;
      if (vn * lado > 0) { const b = vn * lado, raspa = .3 * b + .12 * DT * (vs < 0 ? -vs : vs); c.bate = b; vs = vs > raspa ? vs - raspa : vs < -raspa ? vs + raspa : 0; vn = b > 3 ? -vn * .08 : 0; vx = vs * tx - vn * tz; vz = vs * tz + vn * tx; }
      let quer = (sentido < -.2 ? -cr : cr) * 7; quer = quer > 3.6 ? 3.6 : quer < -3.6 ? -3.6 : quer; c.r += (quer - c.r) * .3; c.solto = 0;
    }
    /* Para cima e para baixo: o carro segue o chão enquanto ele não lhe foge mais depressa do que a gravidade o puxa. Aí voa, e cai onde cair. */
    const y1 = altura(P, s), vc = (y1 - c.chao) / DT, livreY = c.y + c.vy * DT - CAIR * DT * DT / 2; c.vy -= CAIR * DT;
    if (livreY > y1 + .002 && !m.repor) { c.y = livreY; c.ar = livreY - y1 > .07; if (c.ar) c.voa += DT; }
    else { const b = vc - c.vy; if (c.ar) { c.queda = b; const fica = 1 - .01 * b; vx *= fica; vz *= fica; } c.y = y1; c.vy = vc; c.ar = false; c.voa = 0; }
    c.chao = y1; c.d = d; c.piso = solo(P, i, d);
    const vf = Math.sqrt(vx * vx + vz * vz); c.x = x; c.z = z; c.h = h; c.vx = vx; c.vz = vz; c.v = vf; c.contra = sentido < -.2 && vf > 3; c.ax = (vf - antes) / DT; c.ay = f; c.t += DT;
    if (!c.fim && c.s >= P.meta) { c.fim = true; c.ms = Math.max(1, Math.round((c.t - Math.min(DT, (c.s - P.meta) / Math.max(1, vf))) * 1000)); } /* o tempo conta-se até ao milésimo */
    return c;
  }

  /* ---------- Trajetória e velocidade em cada sítio ----------
     A trajetória nasce no meio da estrada e vai-se esticando como um elástico, sem sair dela. A velocidade sai das mesmas contas do carro. */
  function ideal() {
    const P = troco(); if (P.vi) return P; const n = P.n, li = P.linha = new Float64Array(n), lx = P.lx = Float64Array.from(P.x), lz = P.lz = Float64Array.from(P.z);
    for (const S of [24, 16, 10, 6]) for (let r = 0; r < 90; r++) for (let i = S; i < n - S; i++) { const mx = (lx[i - S] + lx[i + S]) / 2, mz = (lz[i - S] + lz[i + S]) / 2, m = P.meia[i] - 1.6; li[i] = lim(li[i] + ((mz - lz[i]) * P.tx[i] - (mx - lx[i]) * P.tz[i]) * .5, -m, m); lx[i] = P.x[i] - P.tz[i] * li[i]; lz[i] = P.z[i] + P.tx[i] * li[i]; }
    media(li, 3); for (let i = 0; i < n; i++) { lx[i] = P.x[i] - P.tz[i] * li[i]; lz[i] = P.z[i] + P.tx[i] * li[i]; }
    const kl = P.kl = new Float64Array(n), vi = P.vi = new Float64Array(n).fill(VMAX), dl = new Float64Array(n).fill(1), S = 5;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - S), b = Math.min(n - 1, i + S), x1 = lx[i] - lx[a], z1 = lz[i] - lz[a], x2 = lx[b] - lx[i], z2 = lz[b] - lz[i], x3 = lx[b] - lx[a], z3 = lz[b] - lz[a], m = Math.sqrt((x1 * x1 + z1 * z1) * (x2 * x2 + z2 * z2) * (x3 * x3 + z3 * z3)); kl[i] = m > 0 ? 2 * (x1 * z2 - z1 * x2) / m : 0;
      if (i < n - 1) { const ex = lx[i + 1] - lx[i], ez = lz[i + 1] - lz[i]; dl[i] = Math.sqrt(ex * ex + ez * ez); }
      let v = VMAX; for (let r = 0; r < 5; r++) v = Math.min(VMAX, Math.sqrt(LADO[P.chao[i]] * peso(P.lomba[i], v) * .96 / Math.max(1e-4, Math.abs(kl[i])))); vi[i] = v;
    }
    for (let i = n - 2; i >= 0; i--) { const v = vi[i + 1], q = P.chao[i], p = peso(P.lomba[i], v), c = lim(Math.abs(kl[i]) * v * v / (LADO[q] * p), 0, 1), t = P.voo[i] ? .5 : TRAVA[q] * p * .85 * Math.sqrt(Math.max(.05, 1 - c * c)) + ARRASTO * v * v + G * P.sobe[i]; vi[i] = Math.min(vi[i], Math.sqrt(v * v + 2 * Math.max(.5, t) * dl[i])); }
    vi[PARTIDA] = 1; let T = 0; for (let i = PARTIDA + 1; i < n; i++) { const a = i - 1, v = vi[a], q = P.chao[a], c = lim(Math.abs(kl[a]) * v * v / (LADO[q] * peso(P.lomba[a], v)), 0, 1); vi[i] = Math.min(vi[i], Math.sqrt(Math.max(4, v * v + 2 * (puxa(q, v) * Math.sqrt(Math.max(.05, 1 - c * c)) - ARRASTO * v * v - G * P.sobe[a]) * dl[a]))); if (i <= P.meta) T += dl[a] * 2 / (v + vi[i]); }
    P.melhor = T; return P;
  }

  /* ---------- Pilotos da casa: guiam o mesmo carro, cada um com o seu à-vontade (arte) ----------
     TEMPOS traz, por troço e pela mesma ordem, a arte de cada um e o tempo que faz (ms); se a física ou o troço mudarem, testes/rali.teste.mjs avisa. */
  const PILOTOS = [{ id: "pedro", nome: "Pedro Solberga", medalha: "Bronze" }, { id: "tomas", nome: "Tomás Maquineiro", medalha: "Prata" }, { id: "ogiva", nome: "Sebastião Ogiva", medalha: "Ouro" }, { id: "lobo", nome: "Sebastião Lobo", medalha: "Azulejo" }];
  const TEMPOS = { xisto: [[.7, 117737], [.79, 104467], [.87, 95020], [.94, 88094]], lua: [[.7, 119996], [.79, 106538], [.87, 96708], [.94, 89594]], planalto: [[.7, 126605], [.79, 112561], [.87, 102573], [.94, 95379]], montado: [[.7, 137620], [.79, 122455], [.87, 111720], [.94, 103786]], costa: [[.7, 131008], [.79, 116375], [.87, 105964], [.94, 98527]], vinhas: [[.7, 142945], [.79, 126573], [.87, 114692], [.94, 106094]] };
  const CMD = { vol: 0, ac: 0, tr: 0, repor: false };
  const frente = c => Math.min(troco().n - 1, c.i + Math.round(5 + c.v * .38)); /* o ponto da estrada para onde se olha */
  /* Com "lado", em vez da trajetória segue a estrada a essa distância do meio. */
  function piloto(c, arte, lado) {
    const P = ideal(), a = frente(c), livre = lado === undefined, ax = (livre ? P.lx[a] : P.x[a] - P.tz[a] * lado) - c.x, az = (livre ? P.lz[a] : P.z[a] + P.tx[a] * lado) - c.z, m = Math.max(1, ax * ax + az * az), v = Math.max(4, c.v);
    roda(c.h); let co = COS, se = SEN; if (c.v > 4) { co = co * .45 + c.vx / c.v * .55; se = se * .45 + c.vz / c.v * .55; const q = Math.sqrt(co * co + se * se); if (q > .1) { co /= q; se /= q; } } /* conta para onde o carro vai e, um pouco menos, para onde aponta: é para lá que ele vai a seguir */
    const kq = 2 * (co * az - se * ax) / m, kx = Math.min(1 / RAIO, LADO[c.piso] * peso(P.lomba[c.i], v) / (v * v)), e = P.vi[Math.min(P.n - 1, c.i + Math.round(c.v * .06))] * arte - c.v;
    const parar = c.s > P.meta + 4; /* depois da meta encosta */
    return comando(lim(kq / kx, -1, 1), parar ? 0 : e < -.4 ? 0 : lim(e * .6 + .55, 0, 1), parar ? .5 : e < -.4 ? lim(-e * .35, 0, 1) : 0);
  }

  /* ---------- Comandos gravados ----------
     Volante em 81 posições, acelerador e travão em 5: um número até 2024, dois caracteres. "Repor o carro" é o 2025.
     Ao guiar, os comandos arredondam-se primeiro, para a repetição ser exata. */
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", REPOR = 2025, LOG_MAX = 36000; /* cinco minutos */
  function comando(vol, ac, tr, repor) { CMD.vol = Math.round(lim(vol, -1, 1) * 40) / 40; CMD.ac = Math.round(lim(ac, 0, 1) * 4) / 4; CMD.tr = Math.round(lim(tr, 0, 1) * 4) / 4; CMD.repor = !!repor; return CMD; }
  const codigo = m => m.repor ? REPOR : Math.round(m.vol * 40) + 40 + 81 * (Math.round(m.ac * 4) + 5 * Math.round(m.tr * 4));
  function decifra(q) { if (q === REPOR) return comando(0, 1, 0, true); const v = q % 81, r = (q - v) / 81, a = r % 5; return comando((v - 40) / 40, a / 4, (r - a) / 20); }
  const escreve = a => { let o = ""; for (let i = 0; i < a.length; i++) o += B64[a[i] >> 6] + B64[a[i] & 63]; return o; };
  function leLog(txt) {
    if (typeof txt !== "string" || txt.length % 2 || txt.length > LOG_MAX || !/^[\w-]*$/.test(txt)) return null;
    const o = new Uint16Array(txt.length / 2), c = q => q === 95 ? 63 : q > 96 ? q - 71 : q > 64 ? q - 65 : q === 45 ? 62 : q + 4;
    for (let i = 0; i < o.length; i++) { o[i] = c(txt.charCodeAt(2 * i)) << 6 | c(txt.charCodeAt(2 * i + 1)); if (o[i] > REPOR) return null; }
    return o;
  }
  /* Repete uma passagem, do "vai" à meta. Devolve { ms, parciais } ou { erro }. */
  const PARCIAIS = [1 / 3, 2 / 3];
  function repetir(b, cada) {
    const g = leLog(b && b.log), P = troco(); if (!g || g.length < HZ * 30) return { erro: "comandos" }; const c = partida(), parciais = [];
    for (let k = 0; k < g.length; k++) {
      passo(c, decifra(g[k])); if (cada) cada(c);
      if (parciais.length < 2 && c.dist >= PARCIAIS[parciais.length] * P.comp) parciais.push(Math.round(c.t * 1000));
      if (c.ms) return k === g.length - 1 ? { ms: c.ms, parciais } : { erro: "comandos a mais" };
    }
    return { erro: "por acabar" };
  }
  /* A passagem de um piloto da casa, em comandos gravados. */
  function daCasa(arte) { const c = partida(), l = []; while (!c.ms && l.length < LOG_MAX / 2) { const m = piloto(c, arte); l.push(codigo(m)); passo(c, m); } return { log: escreve(l), ms: c.ms }; }

  LG.rali = { DT, HZ, PI, PARTIDA, TERRA, ASFALTO, BERMA, MATO, AGUA, RAIOS, LADO, TRAVA, VMAX, usa, troco, ideal, altura, solo, zona, novo, partida, passo, frente, piloto, comando, codigo, decifra, escreve, le: leLog, repetir, daCasa, arco, PILOTOS, PARCIAIS, LOG_MAX, peso };
  if (typeof module !== "undefined" && module.exports) module.exports = LG.rali;
})(typeof globalThis !== "undefined" ? globalThis : this);
