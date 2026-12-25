/* Rali — o som do carro, feito amostra a amostra: não há gravações.
   Um quatro cilindros turbo, rouco porque os coletores não têm todos o mesmo comprimento. Com o pé levantado, a gasolina que sobra rebenta no
   escape para o turbo não parar, e a válvula de descarga sopra. Por cima: as engrenagens de dentes direitos, as pedras a baterem no fundo do carro,
   a derrapagem, o vento e a água. No ar as pedras calam-se.
   Os números foram afinados a comparar com gravações de carros de rali (riscas, ruído entre elas e peso de cada oitava).
   Corre à parte da página (AudioWorklet), para o som não falhar quando o desenho se atrasa; os testes chamam-no diretamente. */

/* O que a página manda a cada imagem, por esta ordem. carga: acelerador; vel: m/s; solto: 1 em terra, 0 em asfalto; ar: 1 a voar; dentro: 1 na
   cabina; motor: volume do motor; troca: 1 quando sobe uma mudança, -1 quando desce; muro: o eco de quem passa entre casas ou taludes. */
export const CAMPOS = ["rpm", "carga", "trava", "vel", "desliza", "solto", "agua", "ar", "dentro", "motor", "muro", "troca"];
export const FIM_ROTACOES = 7600;
const VEZ = [0, .262, .494, .757], FORCA = [1.12, .90, 1.03, .95]; /* quando rebenta cada cilindro, em voltas do ciclo, e com que força */
const mist = (a, b, t) => a + (b - a) * t, lim = (v, a, b) => v < a ? a : v > b ? b : v, PI2 = 2 * Math.PI, exp = Math.exp, aperto = x => x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x), teto = x => x > .8 ? Math.min(1, .8 + (x - .8) * .2) : x < -.8 ? Math.max(-1, -.8 + (x + .8) * .2) : x;

export class Motor {
  constructor(sr) {
    this.sr = sr; this.p = new Float32Array(CAMPOS.length); this.q = new Float32Array(CAMPOS.length); this.p[0] = this.q[0] = 2600; this.sem = 88172645; this.m = 0;
    this.fase = this.vez = this.quando = 0; this.a = new Float64Array(4); this.f = new Float64Array(48); this.tubo = new Float32Array(1024); this.eco = new Float32Array(8192); this.turbo = 0; this.corte = this.sobra = this.sopro = this.estalo = this.tiro = 0; this.fundo = false; this.anda1 = this.anda2 = this.ft = this.fg = this.fv = 0;
    this.pe = Array.from({ length: 5 }, () => ({ y: 0, z: 0, a: 0, b: 0, lado: 0 })); this.pv = 0; this.filtros = {}; this.dentro = -1;
  }
  acaso() { let s = this.sem; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.sem = s; return s / 2147483648; }
  pico(f, q, db) { const w = PI2 * f / this.sr, A = Math.pow(10, db / 40), al = Math.sin(w) / (2 * q), c = -2 * Math.cos(w), d = 1 + al / A; return [(1 + al * A) / d, c / d, (1 - al * A) / d, c / d, (1 - al / A) / d]; }
  banda(f, q) { const w = PI2 * f / this.sr, al = Math.sin(w) / (2 * q), d = 1 + al; return [al / d, 0, -al / d, -2 * Math.cos(w) / d, (1 - al) / d]; }
  passa(F, j, x) { const f = this.f, y = F[0] * x + f[j]; f[j] = F[1] * x - F[3] * y + f[j + 1]; f[j + 1] = F[2] * x - F[4] * y; return y; }

  recebe(v) {
    if (v.length !== CAMPOS.length || !v.every(Number.isFinite)) return; this.q.set(v); const t = v[11]; this.q[11] = 0; /* um número estragado calava o motor para sempre */
    if (t > 0) { this.corte = .045; this.sobra = Math.max(this.sobra, .07); this.sopro = .6; } else if (t < 0) { this.sobra = Math.max(this.sobra, .25); }
  }

  /* Escreve n amostras (até 128) em cada lado. */
  enche(E, D, n) {
    const sr = this.sr, p = this.p, q = this.q, a = this.a, f = this.f, B = n / sr, polo = hz => 1 - exp(-PI2 * hz / sr), quebra = t => exp(-1 / sr / t);
    p[0] += (q[0] - p[0]) * (1 - exp(-B / (q[0] > p[0] ? .035 : .028))); p[1] += (q[1] - p[1]) * (1 - exp(-B / (q[1] > p[1] ? .03 : .045))); for (let j = 2; j < 11; j++) p[j] += (q[j] - p[j]) * (1 - exp(-B / .045));
    const [, , trava, vel, desliza, solto, agua, ar, dentro, vol, muro] = p, chao = 1 - ar, v = vel / 45;
    this.anda1 += (this.acaso() - this.anda1) * .10; this.anda2 += (this.acaso() - this.anda2) * .02; this.corte -= B; this.sobra -= B;
    const cortado = this.corte > 0, carga = cortado ? 0 : p[1], rpm = p[0] * (1 + this.anda1 * (.010 + .02 * solto * chao * lim(v, 0, 1)) + this.anda2 * .012);
    /* o turbo enche a fundo e esvazia-se ao levantar o pé: aí a válvula sopra e a gasolina por queimar rebenta no escape */
    if (carga > .55) this.fundo = true; else if (this.fundo && carga < .2 && !cortado) { this.fundo = false; this.sopro = Math.max(this.sopro, .5 + .5 * this.turbo); this.sobra = Math.max(this.sobra, .5 + 1.1 * this.turbo * lim((p[0] - 3000) / 3500, 0, 1)); }
    this.turbo += (carga * lim((p[0] - 2400) / 3000, .15, 1) - this.turbo) * (1 - exp(-B / (carga > this.turbo ? .30 : .55))); this.sopro *= exp(-B / .11);
    if (Math.abs(dentro - this.dentro) > .02) { this.dentro = dentro; this.F = { corpo: this.pico(mist(165, 135, dentro), .8, 7), peito: this.pico(mist(620, 480, dentro), 1.1, 4.5), rasgo: this.pico(mist(1650, 1250, dentro), 1.2, mist(3.5, 1, dentro)), terra: this.banda(mist(210, 150, dentro), .5), areia: this.banda(mist(1900, 1300, dentro), .55), vento: this.banda(430, .5), sopro: this.banda(2300, 1.1), pneu: this.banda(820, 1.4), agua: this.banda(1300, .4) }; }
    const F = this.F, ka = quebra(mist(.00050, .00022, carga)), kb = quebra(mist(.0024, .0017, carga)), kc = quebra(.0065), kt = quebra(.010), nt = Math.round(sr * .0046), kl = polo(mist(1300, 2600, carga)), kg = polo(52), k1 = polo(mist(1500, 3900, Math.max(carga, .25)) * mist(1, .62, dentro)), kn = polo(5200), ky = polo(700);
    const roda = rpm / 120 / sr, forca = (.34 + .66 * carga) * (cortado ? .25 : 1), aberto = 1.5 + 2.6 * carga, G = vol * mist(.60, .52, dentro), S = 1;
    const wt = PI2 * (2600 + 5200 * this.turbo) / sr, gt = .013 * this.turbo * this.turbo * mist(.8, 1.3, dentro), wg = PI2 * vel * 23 / sr, gg = (.010 + .022 * carga) * lim(vel / 14, 0, 1) * mist(.35, 1.25, dentro);
    /* o resto do carro */
    const an = lim(vel / 26, 0, 1.3), g1 = (.36 * solto + .08) * an * chao * mist(1, 1.1, dentro), g2 = (.036 * solto + .016) * an * chao * mist(1, .5, dentro), gv = .09 * v * v, gd = desliza * lim(vel / 7, 0, 1) * chao, ga = agua * lim(vel / 12, 0, 1) * 1.5, cai = (3 + 42 * an * an + 60 * gd) * solto * chao * (vel > 2 ? 1 : 0) / sr, gp = .20 * lim(.3 + an * .7 + gd * .4, 0, 1.4), estala = this.sobra > 0 && p[0] > 2600 ? 24 / sr : carga < .1 && p[0] > 4600 ? 3 / sr : 0, sala = .30 * muro * mist(1, .5, dentro), e1 = Math.round(sr * .043), e2 = Math.round(sr * .061);
    for (let i = 0; i < n; i++) {
      const m = this.m++, br = this.acaso();
      this.fase += roda; while (this.fase >= this.quando) { const A = FORCA[this.vez] * forca * (1 + .10 * this.acaso()); a[0] += A; a[1] += A; a[2] += A * .8; if (++this.vez > 3) { this.vez = 0; this.fase -= 1; } this.quando = Math.max(0, VEZ[this.vez] + .003 * this.acaso()); }
      if (estala && Math.abs(this.acaso()) < estala) { const A = .4 + .9 * Math.abs(this.acaso()); this.estalo += A; a[2] += A * 1.5; a[1] += A * .5; this.tiro = A; }
      a[0] *= ka; a[1] *= kb; a[2] *= kc; this.estalo *= kt;
      /* o sopro de cada explosão, o tubo de escape a devolver parte dele e o gás a rasgar enquanto sai */
      f[0] += (br - f[0]) * kn; let x = (a[1] - a[0]) * 1.5 + (a[2] - a[1]) * .55 + f[0] * (a[1] * (.25 + .38 * carga) + this.estalo * 1.5); f[1] += (this.tubo[(m - nt) & 1023] - f[1]) * kl; x -= f[1] * .46; this.tubo[m & 1023] = x; f[2] += (x - f[2]) * kg; x -= f[2];
      x = aperto(x * .55 * aberto); x = this.passa(F.corpo, 10, x); x = this.passa(F.peito, 12, x); x = this.passa(F.rasgo, 14, x); f[3] += (x - f[3]) * k1; f[4] += (f[3] - f[4]) * k1; let e = f[4] * .5 + f[0] * this.estalo * .55; /* o estouro sai do tubo sem passar pelo abafador */
      /* turbo, válvula e engrenagens */
      if ((this.ft += wt) > PI2) this.ft -= PI2; if ((this.fg += wg) > PI2) this.fg -= PI2; if ((this.fv += PI2 * 31 / sr) > PI2) this.fv -= PI2;
      e += Math.sin(this.ft) * gt * (1 + f[0]) + (Math.sin(this.fg) + .45 * Math.sin(this.fg * 2) + .2 * Math.sin(this.fg * 3)) * gg * (.8 + .8 * Math.abs(f[4])) + this.passa(F.sopro, 16, br) * this.sopro * (.7 + .3 * Math.sin(this.fv)) * .55; e *= G;
      /* chão: um roncar grosso, a areia por cima e pedras soltas a baterem nas chapas */
      f[5] += (Math.abs(this.acaso()) - .5 - f[5]) * .0025; let c = this.passa(F.terra, 18, br) * (g1 * (1 + 9 * f[5]) + gd * (.24 + .5 * solto)) + this.passa(F.areia, 20, br) * (g2 + gd * .09 * solto) * (1 + 7 * f[5]) + this.passa(F.vento, 22, br) * gv + this.passa(F.agua, 24, br) * ga; if (solto < .6 && gd > .02) c += this.passa(F.pneu, 26, br) * gd * (1 - solto) * .6;
      if (cai && Math.abs(this.acaso()) < cai) { const o = this.pe[this.pv = (this.pv + 1) % 5], h = 420 + 2300 * Math.abs(this.acaso()), k = quebra(.004 + .010 * Math.abs(this.acaso())), g = Math.abs(this.acaso()); o.a = 2 * k * Math.cos(PI2 * h / sr); o.b = -k * k; o.y = Math.sin(PI2 * h / sr) * gp * (.12 + g * g * g); o.z = 0; o.lado = this.acaso() * .5; }
      let ce = 0, cd = 0; for (let j = 0; j < 5; j++) { const o = this.pe[j]; if (o.y * o.y + o.z * o.z < 1e-9) continue; const y = o.a * o.y + o.b * o.z; o.z = o.y; o.y = y; ce += y * (.5 - o.lado); cd += y * (.5 + o.lado); }
      const w = e + c * .6 + this.eco[(m - e1) & 8191] * sala; f[6] += (w - f[6]) * ky; this.eco[m & 8191] = f[6] * .7 + w * .3; const w2 = this.eco[(m - e2) & 8191] * sala;
      f[7] += (br - f[7]) * .3; const largo = f[7] * (g1 + gv) * .10; E[i] = teto((e + c + ce * 1.6 + largo + this.eco[(m - e1) & 8191] * sala) * S); D[i] = teto((e + c + cd * 1.6 - largo + w2) * S);
    }
  }
}

if (typeof registerProcessor === "function") registerProcessor("rali-motor", class extends AudioWorkletProcessor {
  constructor() { super(); this.m = new Motor(sampleRate); this.resta = 0; this.liga = false; this.port.onmessage = ({ data: d }) => { if (d === "fim") this.fim = true; else if (typeof d === "boolean") { this.liga = d; this.resta = .4; } else this.m.recebe(d); }; }
  process(_, [[e, d]]) { if (this.fim) return false; if (this.liga || (this.resta -= e.length / sampleRate) > 0) this.m.enche(e, d || e, e.length); return true; }
});
