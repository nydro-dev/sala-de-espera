/* Bólide — o som do carro, feito amostra a amostra: não há gravações nem ficheiros.
   O motor é um V6 turbo, como os dos carros de hoje. Os dois lados rebentam um quarto de volta desencontrados e saem pelo mesmo turbo: a conta das
   explosões é coxa, falta-lhe sempre a quarta risca, e é isso que o faz rouco.
   Cada explosão solta um sopro no escape, o tubo devolve parte dele e o gás rasga à saída. Por cima: a boca de ar, os assobios das engrenagens e do
   turbo, o asfalto e as bancadas a devolverem o som, o vento, os pneus, os corretores e a gravilha.
   Os números vêm de medir gravações de corridas verdadeiras: que riscas há, com que força, e quanto barulho entre elas. Um reconhecedor de sons não serve
   para isto: a um carro destes a sério chama apito ou sirene, e empurrava o motor para carro de estrada.
   Corre à parte da página (AudioWorklet), para o som não falhar quando o desenho se atrasa; os testes chamam-no diretamente. */

/* O que a página manda a cada imagem, por esta ordem. rpm: rotações, até 12 000; carga: acelerador; trava; vel: m/s; desliza:
   pneus a escorregar; rolo: em cima dos corretores; relva; brita; dentro: 1 na cabina; motor: volume do motor; troca: 1 quando sobe uma mudança, -1
   quando desce. */
export const CAMPOS = ["rpm", "carga", "trava", "vel", "desliza", "rolo", "relva", "brita", "dentro", "motor", "troca"];
export const FIM_ROTACOES = 12000;

/* Pares de valores são sempre [sem acelerador, a fundo]. Tempos em segundos. */
const Q = 1 / 8, VEZ = [0, Q, 1 / 3, 1 / 3 + Q, 2 / 3, 2 / 3 + Q], FORCA = [1.06, .97, .95, 1.05, 1.02, .94]; /* em que altura das duas voltas do motor rebenta cada cilindro, um de cada lado à vez, e com que força */
const SOBE = [.00016, .00005], DESCE = [.00046, .00024], CORPO = .55, SOLTO = .3; /* cada sopro: quanto demora a abrir e a fechar, o corpo mais lento por baixo, e a força com o pé levantado */
const TUBO = .0021, VOLTA = .42, LADO = .96; /* o escape: ida e volta do som, quanto devolve, e a força do segundo lado */
const RASGA = 1.05, AGUDO = 14000, APERTA = 1.5, GANHO = .66; /* o gás a rasgar, até que frequência, e o aperto que o ouvido e os microfones dão a um barulho destes */
const PEITO = [880, 3.5], BRILHO = [2500, 4], CORTA = [3200, 11000]; /* duas ressonâncias (Hz e dB) e o corte dos agudos */

const mist = (a, b, t) => a + (b - a) * t, lim = (v, a, b) => v < a ? a : v > b ? b : v, PI2 = 2 * Math.PI, exp = Math.exp, aperto = x => x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x), teto = x => x > .8 ? .8 + (x - .8) * .2 : x < -.8 ? -.8 + (x + .8) * .2 : x;
const REVERB = [.0301, .0371, .0429, .0483]; /* as bancadas: quatro ecos que se alimentam uns aos outros */

export class Motor {
  constructor(sr) {
    this.sr = sr; this.p = new Float32Array(CAMPOS.length); this.q = new Float32Array(CAMPOS.length); this.p[0] = this.q[0] = 6000; this.sem = 88172645; this.n = 0;
    this.corte = this.sopro = this.sobra = this.estouro = this.estalo = this.abana = this.giro = 0; this.fundo = this.volta = false; /* mudanças de caixa e gasolina por queimar */
    this.turbo = .3; this.hesita = this.vagar = this.treme = this.pula = this.raja = this.rajada = 0; this.ft = this.fk = this.fg = this.fr = this.rola = this.bate = 0; this.fase = this.vez = this.quando = this.ga = this.gb = 0; this.vv = this.dentro = this.corta = -1;
    this.a = new Float64Array(6); this.f = new Float64Array(40); const fita = n => new Float32Array(n); this.tubo = fita(512); this.solo = fita(256); this.eco = fita(8192); this.salas = REVERB.map(() => fita(8192));
  }
  acaso() { let s = this.sem; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.sem = s; return s / 2147483648; } /* de -1 a 1 */
  /* filtros de dois polos: b0, b1, b2, a1 e a2 */
  pico(f, q, db) { const w = PI2 * f / this.sr, A = Math.pow(10, db / 40), al = Math.sin(w) / (2 * q), c = -2 * Math.cos(w), d = 1 + al / A; return [(1 + al * A) / d, c / d, (1 - al * A) / d, c / d, (1 - al / A) / d]; }
  baixo(f, q) { const w = PI2 * Math.min(f, this.sr * .45) / this.sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), d = 1 + al; return [(1 - c) / 2 / d, (1 - c) / d, (1 - c) / 2 / d, -2 * c / d, (1 - al) / d]; }
  banda(f, q) { const w = PI2 * f / this.sr, al = Math.sin(w) / (2 * q), d = 1 + al; return [al / d, 0, -al / d, -2 * Math.cos(w) / d, (1 - al) / d]; }

  recebe(v) {
    if (!v.every(Number.isFinite)) return; /* um número estragado calava o motor para sempre */ this.q.set(v); const t = v[10]; this.q[10] = 0; if (!t) return;
    this.abana = 1; this.giro = 0; if (t > 0) { this.corte = .012; this.volta = true; } else { this.sopro = .075; this.sobra = .2; } /* ao subir falta a gasolina num instante e volta com um estouro; ao descer dá-se um toque no acelerador */
  }

  /* Escreve n amostras (até 128) em cada lado. */
  enche(E, D, n) {
    const sr = this.sr, p = this.p, q = this.q, a = this.a, f = this.f, B = n / sr, polo = hz => 1 - exp(-PI2 * hz / sr), quebra = t => exp(-1 / sr / t);
    p[0] += (q[0] - p[0]) * (1 - exp(-B / (q[0] > p[0] ? .02 : .01))); p[1] += (q[1] - p[1]) * (1 - exp(-B / (q[1] > p[1] ? .016 : .028))); for (let j = 2; j < 10; j++) p[j] += (q[j] - p[j]) * (1 - exp(-B / .05));
    const [, , trava, vel, desliza, rolo, relva, brita, dentro, vol] = p, v = vel / 90;
    /* nada roda certinho: a transmissão hesita, a força de cada explosão varia, e o ar vem em rajadas. Logo a seguir a uma mudança as rotações abanam. */
    this.hesita += (this.acaso() - this.hesita) * .25; this.vagar += (this.acaso() - this.vagar) * .03; this.treme += (this.acaso() - this.treme) * .12; this.pula += (this.acaso() - this.pula) * .12; this.raja += (this.acaso() - this.raja) * .045; this.rajada += (this.acaso() - this.rajada) * .008;
    this.abana *= exp(-B / .085); this.giro += PI2 * 15 * B; const sopra = this.raja * 4, vaga = this.rajada * 9;
    const rpm = p[0] * (1 + this.hesita * (.0055 + .011 * v + .012 * rolo + .012 * relva + .02 * brita) + this.vagar * .008 + .011 * this.abana * Math.sin(this.giro) + .05 * desliza * p[1]);
    this.corte -= B; this.sopro -= B; this.sobra -= B; const corta = this.corte > 0; if (this.volta && !corta) { this.volta = false; this.estouro = this.estalo = 1; } this.estouro *= exp(-B / .016); this.estalo *= exp(-B / .012);
    const carga = corta ? .3 : this.sopro > 0 ? Math.max(p[1], .7) : p[1], queima = carga > .06; if (p[1] > .5) this.fundo = true; else if (this.fundo && p[1] < .3) { this.fundo = false; this.sobra = Math.max(this.sobra, .45); }
    const vivo = Math.max(carga, Math.min(1, this.estalo * .9)); this.turbo += (carga * lim((p[0] - 4000) / 6500, .2, 1) - this.turbo) * (1 - exp(-B / (carga > this.turbo ? .28 : .5)));

    /* cada sopro é a diferença de duas quebras, e o corpo a de outras duas; acl é a inclinação com que começa */
    const ta = mist(SOBE[0], SOBE[1], vivo), tb = mist(DESCE[0], DESCE[1], vivo), td = .0007 + 2.2 / rpm, tz = Math.log(tb / ta) * tb * ta / (tb - ta), cheio = 1 / (exp(-tz / tb) - exp(-tz / ta)), ka = quebra(ta), kb = quebra(tb), kd = quebra(td), acl = (cheio * (1 / ta - 1 / tb) + CORPO * (1 / tb - 1 / td)) / sr / 6;
    const anda = rpm / 120 / sr, forca = (queima ? SOLTO + (1 - SOLTO) * carga : SOLTO * .9) * (1 + 1.3 * this.estouro) * Math.max(.4, 1 + .8 * this.treme), aperta = APERTA * (.55 + .45 * carga), nt = Math.round(TUBO * sr), kt = polo(2600), kg = polo(210), k1 = polo(1500), k2 = polo(AGUDO);
    if (Math.abs(dentro - this.dentro) > .02) { this.dentro = dentro; this.P1 = this.pico(PEITO[0] * mist(1, .82, dentro), 1, PEITO[1]); this.P2 = this.pico(BRILHO[0] * mist(1, .9, dentro), 1.1, BRILHO[1] * mist(1, .7, dentro)); this.P4 = this.banda(620, .8); this.corta = -1; }
    const fc = mist(CORTA[0], CORTA[1], vivo) * mist(1, .8, dentro); if (Math.abs(fc - this.corta) > this.corta * .02) { this.corta = fc; this.P3 = this.baixo(fc, .7); }
    /* o reflexo no asfalto chega um nada depois, e esse nada muda enquanto o carro salta */
    const ga = .00047 * sr * Math.max(.5, 1 + .09 * vaga + .08 * sopra + .45 * this.pula), gb = .00061 * sr * Math.max(.5, 1 - .08 * vaga + .08 * sopra - .45 * this.pula); let ra = this.ga || ga, rb = this.gb || gb; const da = (ga - ra) / n, db = (gb - rb) / n, gc = mist(.3, .14, dentro); this.ga = ga; this.gb = gb;
    /* assobios, sempre baixinhos: o turbo, o motor elétrico, que se ouve mais a travar, e as engrenagens de dentes direitos */
    const wt = PI2 * (1100 + 1500 * this.turbo) / sr, wk = PI2 * p[0] / 60 * 17.4 / sr, wg = PI2 * vel * 36 / sr, gt = (.004 + .02 * this.turbo) * mist(.8, 1.3, dentro), gk = (.002 + .012 * trava) * lim(vel / 30, 0, 1), gg = (.003 + .009 * carga) * lim(vel / 25, 0, 1) * mist(.35, 1.2, dentro);
    /* o resto do carro */
    const gv = .3 * v * v * Math.max(.2, 1 + .4 * sopra + .35 * vaga), gd = .55 * desliza * lim(vel / 14, 0, 1), gx = lim(vel / 24, 0, 1) * (brita * 1.05 + relva * .5), gr = rolo * lim(vel / 20, 0, 1), dr = Math.max(12, vel / .95) / sr, chao = gx > .001 || gr > .001, kr = quebra(.0083), kq = polo(390), ks = polo(31), kp = quebra(.0007), cai = 230 / sr;
    if (Math.abs(v - this.vv) > .02) { this.vv = v; this.V1 = this.banda(420 + 700 * v, .45); this.V2 = this.banda(560 + 4 * vel, 1.1); this.V3 = this.V3 || this.baixo(620, .7); this.V4 = this.V4 || this.banda(1900, .9); }
    const { P1, P2, P3, P4, V1, V2, V3, V4, tubo, solo, eco, salas: [r0, r1, r2, r3] } = this, [d0, d1, d2, d3] = REVERB.map(t => Math.round(t * sr)), e1 = Math.round(.019 * sr), e2 = Math.round(.027 * sr), kl = polo(3600);
    const longe = mist(1, .72, dentro), boca = mist(.25, 1, dentro), sala = mist(.16, .064, dentro), G = GANHO * vol, S = .8;

    for (let i = 0; i < n; i++) {
      const m = this.n = (this.n + 1) & 8191, br = this.acaso(); let x = f[6], certo = 0, y;
      a[0] *= ka; a[1] *= kb; a[2] *= kd; a[3] *= ka; a[4] *= kb; a[5] *= kd; this.fase += anda;
      while (this.fase >= this.quando) { /* rebenta um cilindro, quase sempre entre duas amostras: r diz há quanto foi, e acertam-se a de antes e a de agora para não ficar serrilha */
        const k = this.vez, o = (k & 1) * 3, r = Math.min(1, (this.fase - this.quando) / anda), s = 1 - r; let A = FORCA[k] * (1 + .08 * this.acaso()) * forca;
        if (!queima) { if (this.sobra > 0 && p[0] > 6200 && this.acaso() > (this.sobra > .16 ? .5 : .8)) { this.estalo = .5 + .5 * Math.abs(this.acaso()); A = .4 + this.estalo * .9; } else if (p[0] > 7600 && this.acaso() > .985) { A = .6; this.estalo = .5; } }
        const l = (o ? LADO : 1) * A * acl; x += l * r * r * r; certo += l * s * s * s; a[o] += A * Math.pow(ka, r); a[o + 1] += A * Math.pow(kb, r); a[o + 2] += A * Math.pow(kd, r);
        if (++this.vez >= VEZ.length) { this.vez = 0; this.fase -= 1; } this.quando = Math.max(0, VEZ[this.vez] + .0012 * this.acaso());
      }
      const s0 = (a[1] - a[0]) * cheio, s1 = (a[4] - a[3]) * cheio, b0 = (a[2] - a[1]) * CORPO, b1 = (a[5] - a[4]) * CORPO; f[6] = s0 + b0 + (s1 + b1) * LADO + certo;
      /* o escape */
      f[0] += (tubo[(m - nt) & 511] - f[0]) * kt; tubo[m & 511] = x -= VOLTA * f[0]; f[2] += (x - f[2]) * kg; x -= f[2];
      /* o gás a rasgar, só enquanto cada cilindro despeja */
      f[4] += (br - f[4]) * k2; f[5] += (f[4] - f[5]) * k1; const nb = f[4] - f[5], gas = Math.max(0, s0) + Math.max(0, s1) * LADO; x += nb * (gas * RASGA + this.estalo * .7);
      let e = aperto(x * .5 * aperta); y = P1[0] * e + f[8]; f[8] = P1[1] * e - P1[3] * y + f[9]; f[9] = P1[2] * e - P1[4] * y; e = y; y = P2[0] * e + f[10]; f[10] = P2[1] * e - P2[3] * y + f[11]; f[11] = P2[2] * e - P2[4] * y; e = y; y = P3[0] * e + f[12]; f[12] = P3[1] * e - P3[3] * y + f[13]; f[13] = P3[2] * e - P3[4] * y; e = y;
      /* a boca de ar, por cima da cabeça, e os assobios */
      const ar = (b0 + b1) * .8 + (s0 + s1) * .35 + nb * .25 * gas; y = P4[0] * ar + f[20]; f[20] = f[21] - P4[3] * y; f[21] = P4[2] * ar - P4[4] * y; if ((this.ft += wt) > PI2) this.ft -= PI2; if ((this.fk += wk) > PI2) this.fk -= PI2; if ((this.fg += wg) > PI2) this.fg -= PI2;
      const mais = y * boca + Math.sin(this.ft) * gt * (1 + nb) + Math.sin(this.fk + .6 * Math.sin(this.fk * 2)) * gk + (Math.sin(this.fg) + .5 * Math.sin(this.fg * 2)) * gg * (.6 + 2.4 * Math.abs(f[4]));
      solo[m & 255] = e; ra += da; rb += db; let j = ra | 0, u = ra - j; const g = solo[(m - j) & 255] * (1 - u) + solo[(m - j - 1) & 255] * u; j = rb | 0; u = rb - j; let d = ((e + gc * (solo[(m - j) & 255] * (1 - u) + solo[(m - j - 1) & 255] * u)) * longe + mais) * G; e = ((e + gc * g) * longe + mais) * G;
      /* o que as bancadas e o muro das boxes devolvem */
      const meio = eco[m] = (e + d) * .5, w0 = r0[(m - d0) & 8191], w1 = r1[(m - d1) & 8191], w2 = r2[(m - d2) & 8191], w3 = r3[(m - d3) & 8191], so = (w0 + w1 + w2 + w3) * .5; r0[m] = f[24] += ((w0 - so) * .72 + meio - f[24]) * kl; r1[m] = f[25] += ((w1 - so) * .72 + meio - f[25]) * kl; r2[m] = f[26] += ((w2 - so) * .72 - meio - f[26]) * kl; r3[m] = f[27] += ((w3 - so) * .72 - meio - f[27]) * kl;
      e += (w0 - w2 + eco[(m - e1) & 8191] * .8) * sala; d += (w1 - w3 + eco[(m - e2) & 8191] * .8) * sala;
      y = V1[0] * br + f[30]; f[30] = f[31] - V1[3] * y; f[31] = V1[2] * br - V1[4] * y; let c = y * gv; y = V2[0] * br + f[32]; f[32] = f[33] - V2[3] * y; f[33] = V2[2] * br - V2[4] * y; c += y * gd;
      if (chao) { /* cada dente do corretor é uma pancada; a gravilha é um chiar grosso com pedras a bater por baixo */
        y = V3[0] * br + f[34]; f[34] = V3[1] * br - V3[3] * y + f[35]; f[35] = V3[2] * br - V3[4] * y; if ((this.fr += dr) >= 1) { this.fr -= 1; this.rola = 1; } this.rola *= kr; f[36] += (this.rola - f[36]) * kq; f[37] += (f[36] - f[37]) * ks; c += y * (gx * 1.5 + gr * f[36] * 3.2) + (f[36] - f[37]) * gr * .32;
        if (gx > .02 && this.acaso() > 1 - cai) this.bate = 1; this.bate *= kp; const h = br * this.bate; y = V4[0] * h + f[38]; f[38] = f[39] - V4[3] * y; f[39] = V4[2] * h - V4[4] * y; c += y * gx * 1.1;
      }
      E[i] = teto((e + c + nb * gv * .1) * S); D[i] = teto((d + c - nb * gv * .1) * S);
    }
  }
}

/* Os carros à volta, numa corrida: os quatro mais próximos (dos outros já não se dava por eles), cada um com um motor como o de quem joga, posto no
   sítio de onde vem e mais baixo e abafado com a distância. VOZ é o que a página manda de cada um. quem: o número do carro, ou -1 se não há;
   ganho: a força, até 1; lado: de -1, à esquerda, a 1, à direita; corte: até que frequência (Hz) se ouve. */
export const VOZES = 4, VOZ = ["quem", "rpm", "carga", "troca", "ganho", "lado", "corte"];
const NADA = .003;
export class Pelotao {
  constructor(sr) {
    this.sr = sr; this.E = new Float32Array(128); this.D = new Float32Array(128);
    this.v = Array.from({ length: VOZES }, (_, j) => { const m = new Motor(sr), d = new Float32Array(VOZ.length); m.sem += j * 7919 + 1; m.fase = j * .21; d[0] = -1; return { m, d, quem: -1, g: 0, l: 0, k: .3, y: 0, z: 0 }; }); /* com o mesmo acaso, dois motores soavam a um só */
  }
  recebe(d) { const N = VOZ.length; if (d.length !== VOZES * N || !d.every(Number.isFinite)) return; this.v.forEach((v, j) => { v.d.set(d.subarray(j * N, j * N + N)); if (v.d[0] === v.quem) this.da(v); }); }
  da(v) { v.m.recebe([v.d[1], v.d[2], 0, 0, 0, 0, 0, 0, 0, 1, v.d[3]]); }
  /* Junta n amostras (até 128) às que já lá estão. */
  enche(E, D, n) {
    const B = n / this.sr; let ha = false;
    for (const v of this.v) {
      const [quem, rpm, , , ganho, lado, corte] = v.d; if (quem !== v.quem && v.g < NADA) { v.quem = quem; v.l = lado; if (quem >= 0) { this.da(v); v.m.p[0] = rpm; } } /* só muda de carro depois de se calar */
      const alvo = quem < 0 || quem !== v.quem ? 0 : ganho, g0 = v.g, a0 = (v.l + 1) * Math.PI / 4; v.g += (alvo - v.g) * (1 - exp(-B / (alvo ? .05 : .02))); if (g0 < NADA && v.g < NADA) continue;
      v.l += (lado - v.l) * (1 - exp(-B / .05)); v.k += (1 - exp(-PI2 * lim(corte, 200, this.sr * .4) / this.sr) - v.k) * (1 - exp(-B / .05)); const a1 = (v.l + 1) * Math.PI / 4, e0 = g0 * Math.cos(a0), d0 = g0 * Math.sin(a0), de = (v.g * Math.cos(a1) - e0) / n, dd = (v.g * Math.sin(a1) - d0) / n;
      v.m.enche(this.E, this.D, n); ha = true; for (let i = 0; i < n; i++) { v.y += ((this.E[i] + this.D[i]) * .7 - v.y) * v.k; v.z += (v.y - v.z) * v.k; E[i] += v.z * (e0 + de * i); D[i] += v.z * (d0 + dd * i); }
    }
    if (ha) for (let i = 0; i < n; i++) { E[i] = teto(E[i]); D[i] = teto(D[i]); }
  }
}

if (typeof registerProcessor === "function") registerProcessor("bolide-motor", class extends AudioWorkletProcessor {
  constructor() { super(); this.m = new Motor(sampleRate); this.p = null; this.resta = 0; this.liga = false; this.port.onmessage = ({ data: d }) => { if (d === "fim") this.fim = true; else if (typeof d === "boolean") { this.liga = d; this.resta = .4; } else if (d.length === CAMPOS.length) this.m.recebe(d); else (this.p = this.p || new Pelotao(sampleRate)).recebe(d); }; }
  /* em pausa, ao fim de um instante, deixa de fazer contas */
  process(_, [[e, d]]) { if (this.fim) return false; if (this.liga || (this.resta -= e.length / sampleRate) > 0) { this.m.enche(e, d || e, e.length); if (this.p && d) this.p.enche(e, d, e.length); } return true; }
});
