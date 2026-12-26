/* Rali — o som do carro.
   O motor é feito amostra a amostra: um quatro cilindros turbo, rouco porque os coletores não têm todos o mesmo comprimento. Com o pé levantado, a
   gasolina que sobra rebenta no escape para o turbo não parar, e a válvula de descarga sopra. Por cima, as engrenagens de dentes direitos, o vento e a água.
   Os números foram afinados a comparar com gravações de carros de rali (riscas, ruído entre elas e peso de cada oitava).
   O chão vem de gravações verdadeiras (sons/rali-chao.mp3, licencas/chao.txt), tocadas aos bocados e em sítios ao acaso, para nunca se repetirem: a terra
   a rolar e a ser escavada, pedras a baterem na chapa uma a uma, e os pneus a chiar no asfalto. Feitas por contas, as pedras eram notas e soavam a pingos
   de água. No ar tudo isso se cala. Se as gravações não chegarem, fica um ruído surdo no lugar delas.
   Corre à parte da página (AudioWorklet), para o som não falhar quando o desenho se atrasa; os testes chamam-no diretamente. */

/* O que a página manda a cada imagem, por esta ordem. carga: acelerador; vel: m/s; solto: 1 em terra, 0 em asfalto; ar: 1 a voar; dentro: 1 na
   cabina; motor: volume do motor; troca: 1 quando sobe uma mudança, -1 quando desce; muro: o eco de quem passa entre casas ou taludes;
   angulo: quanto o carro vai atravessado (tangente; positivo quando foge para a direita); mao: o travão de mão; molhado: 1 em estrada molhada. */
export const CAMPOS = ["rpm", "carga", "trava", "vel", "desliza", "solto", "agua", "ar", "dentro", "motor", "muro", "troca", "angulo", "mao", "molhado"];
export const FIM_ROTACOES = 7600;
const VEZ = [0, .262, .494, .757], FORCA = [1.12, .90, 1.03, .95]; /* quando rebenta cada cilindro, em voltas do ciclo, e com que força */
const mist = (a, b, t) => a + (b - a) * t, lim = (v, a, b) => v < a ? a : v > b ? b : v, PI2 = 2 * Math.PI, exp = Math.exp, aperto = x => x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x), teto = x => x > .8 ? Math.min(1, .8 + (x - .8) * .2) : x < -.8 ? Math.max(-1, -.8 + (x + .8) * .2) : x;

/* Uma gravação que não se ouve repetir: lê-se a partir de um sítio ao acaso e, passado um instante, de outro, com uma passagem suave entre os dois. */
class Fita {
  constructor(m, som, dura) { this.m = m; this.s = som; this.n = som.length - 2; this.dura = dura * m.sr; this.passa = Math.round(.2 * m.sr); this.k = this.b = 0; this.a = this.sitio(); this.falta = this.dura; }
  sitio() { return (this.m.acaso() * .5 + .5) * Math.max(0, this.n - (this.dura * 1.5 + 2 * this.passa) * 1.6); }
  le(r) {
    const s = this.s; if (this.a >= this.n) this.a = 0; let i = this.a | 0, y = s[i] + (s[i + 1] - s[i]) * (this.a - i); this.a += r; if (--this.falta > 0) return y;
    if (!this.k) this.b = this.sitio(); const w = ++this.k / this.passa; i = this.b | 0; y = y * Math.sqrt(1 - w) + (s[i] + (s[i + 1] - s[i]) * (this.b - i)) * Math.sqrt(w); this.b += r;
    if (this.k >= this.passa) { this.a = this.b; this.k = 0; this.falta = this.dura * (1 + .5 * this.m.acaso()); } return y;
  }
}

export class Motor {
  constructor(sr) {
    this.sr = sr; this.p = new Float32Array(CAMPOS.length); this.q = new Float32Array(CAMPOS.length); this.p[0] = this.q[0] = 2600; this.sem = 88172645; this.m = 0;
    this.fase = this.vez = this.quando = 0; this.a = new Float64Array(4); this.f = new Float64Array(48); this.tubo = new Float32Array(1024); this.eco = new Float32Array(8192); this.turbo = 0; this.corte = this.sobra = this.sopro = this.estalo = this.tiro = 0; this.fundo = false; this.anda1 = this.anda2 = this.ft = this.fg = this.fv = 0;
    this.pe = Array.from({ length: 10 }, () => ({ p: 0, fim: 0, r: 1, e: 0, d: 0 })); this.pv = 0; this.dentro = -1; this.fitas = null; this.gc = this.gg = this.resto = this.poisa = 0; this.raj = this.rajA = .5; this.rajT = 0;
  }
  /* As gravações do chão, já à frequência de amostragem de cá. */
  poe({ rola, cava, pedras, chia, grito }) { this.fitas = { rola: new Fita(this, rola, 1.5), cava: new Fita(this, cava, .8), chia: new Fita(this, chia, 1.4), grito: new Fita(this, grito, .8), pedras, lugar: Math.round(this.sr * .2) }; }
  acaso() { let s = this.sem; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.sem = s; return s / 2147483648; }
  pico(f, q, db) { const w = PI2 * f / this.sr, A = Math.pow(10, db / 40), al = Math.sin(w) / (2 * q), c = -2 * Math.cos(w), d = 1 + al / A; return [(1 + al * A) / d, c / d, (1 - al * A) / d, c / d, (1 - al / A) / d]; }
  banda(f, q) { const w = PI2 * f / this.sr, al = Math.sin(w) / (2 * q), d = 1 + al; return [al / d, 0, -al / d, -2 * Math.cos(w) / d, (1 - al) / d]; }
  passa(F, j, x) { const f = this.f, y = F[0] * x + f[j]; f[j] = F[1] * x - F[3] * y + f[j + 1]; f[j + 1] = F[2] * x - F[4] * y; return y; }

  recebe(v) {
    if (v.length !== CAMPOS.length || !v.every(Number.isFinite)) return; if (this.p[7] > .8 && v[7] < .5) this.poisa = 1; /* acabou de aterrar */ this.q.set(v); const t = v[11]; this.q[11] = 0; /* um número estragado calava o motor para sempre */
    if (t > 0) { this.corte = .045; this.sobra = Math.max(this.sobra, .07); this.sopro = .6; } else if (t < 0) { this.sobra = Math.max(this.sobra, .25); }
  }

  /* Escreve n amostras (até 128) em cada lado. */
  enche(E, D, n) {
    const sr = this.sr, p = this.p, q = this.q, a = this.a, f = this.f, B = n / sr, polo = hz => 1 - exp(-PI2 * hz / sr), quebra = t => exp(-1 / sr / t);
    p[0] += (q[0] - p[0]) * (1 - exp(-B / (q[0] > p[0] ? .035 : .028))); p[1] += (q[1] - p[1]) * (1 - exp(-B / (q[1] > p[1] ? .03 : .045))); for (let j = 2; j < CAMPOS.length; j++) if (j !== 11) p[j] += (q[j] - p[j]) * (1 - exp(-B / .045));
    const [, , trava, vel, desliza, solto, agua, ar, dentro, vol, muro, , angulo, mao, molhado] = p, chao = 1 - ar, v = vel / 45, T = this.fitas;
    this.anda1 += (this.acaso() - this.anda1) * .10; this.anda2 += (this.acaso() - this.anda2) * .02; this.corte -= B; this.sobra -= B;
    const cortado = this.corte > 0, carga = cortado ? 0 : p[1], rpm = p[0] * (1 + this.anda1 * (.010 + .02 * solto * chao * lim(v, 0, 1)) + this.anda2 * .012);
    /* o turbo enche a fundo e esvazia-se ao levantar o pé: aí a válvula sopra e a gasolina por queimar rebenta no escape */
    if (carga > .55) this.fundo = true; else if (this.fundo && carga < .2 && !cortado) { this.fundo = false; this.sopro = Math.max(this.sopro, .5 + .5 * this.turbo); this.sobra = Math.max(this.sobra, .5 + 1.1 * this.turbo * lim((p[0] - 3000) / 3500, 0, 1)); }
    this.turbo += (carga * lim((p[0] - 2400) / 3000, .15, 1) - this.turbo) * (1 - exp(-B / (carga > this.turbo ? .30 : .55))); this.sopro *= exp(-B / .11);
    if (Math.abs(dentro - this.dentro) > .02) { this.dentro = dentro; this.F = { corpo: this.pico(mist(165, 135, dentro), .8, 7), peito: this.pico(mist(620, 480, dentro), 1.1, 4.5), rasgo: this.pico(mist(1650, 1250, dentro), 1.2, mist(3.5, 1, dentro)), ronca: this.banda(mist(120, 95, dentro), .6), areia: this.banda(700, .5), asfalto: this.banda(mist(950, 800, dentro), .55), roca: this.banda(1500, .6), vento: this.banda(430, .5), sopro: this.banda(2300, 1.1), agua: this.banda(1300, .4) }; }
    const F = this.F, ka = quebra(mist(.00050, .00022, carga)), kb = quebra(mist(.0024, .0017, carga)), kc = quebra(.0065), kt = quebra(.010), nt = Math.round(sr * .0046), kl = polo(mist(1300, 2600, carga)), kg = polo(52), k1 = polo(mist(1500, 3900, Math.max(carga, .25)) * mist(1, .62, dentro)), kn = polo(5200), ky = polo(700);
    const roda = rpm / 120 / sr, forca = (.34 + .66 * carga) * (cortado ? .25 : 1), aberto = 1.5 + 2.6 * carga, G = vol * mist(.60, .52, dentro), ka2 = polo(1700), ka3 = polo(mist(3000, 1500, dentro));
    const wt = PI2 * (2600 + 5200 * this.turbo) / sr, gt = .013 * this.turbo * this.turbo * mist(.8, 1.3, dentro), wg = PI2 * vel * 23 / sr, gg = (.010 + .022 * carga) * lim(vel / 14, 0, 1) * mist(.35, 1.25, dentro);
    /* O chão. A terra não sai lisa, sai aos bocados: "raj" sobe e desce ao acaso, e com ela as pedras e o rolar. */
    if ((this.rajT -= B) < 0) { this.rajT = .04 + .12 * Math.abs(this.acaso()); const u = this.acaso(); this.rajA = u * u * 2.4; } this.raj += (this.rajA + this.poisa * 2 - this.raj) * (1 - exp(-B / .025));
    const an = lim(vel / 26, 0, 1.6), fe = lim(vel / 6, 0, 1), terra = solto * chao, alc = (1 - solto) * chao, gd = desliza * fe, torto = lim(Math.abs(angulo) / .55, 0, 1), lado = lim(angulo / .5, -1, 1) * gd * .34, esq = 1 - lado, dir = 1 + lado, fora = 1 - dentro, seco = 1 - .3 * molhado, poisa = this.poisa *= exp(-B / .09); /* a terra e o chiar puxam para o lado para onde o carro foge */
    this.resto = solto > .5 ? 1 : this.resto * exp(-B / .7); /* as pedras presas nos pneus ainda saltam no princípio do asfalto */
    const cai = (T ? 1 : 0) * chao * (vel > 2 ? 1 : 0) * (solto * (1 + 13 * an * an + 24 * gd + 7 * p[1] * an) + 60 * solto * poisa + (1 - solto) * this.resto * 12 * an) * (.35 + this.raj) / sr, gp = mist(.14, .34, dentro) * lim(.35 + an * .45 + gd * .3, 0, 1.2);
    const gr = terra * .36 * Math.pow(an, .9) * (1 - .5 * gd) * (.55 + .55 * this.raj), rr = .84 + .26 * an, gk = terra * (gd * (.72 + .06 * an) * (1 + .2 * p[1]) + .3 * poisa) * (.7 + .35 * this.raj), rk = .82 + .20 * an, g1 = (solto + .3) * an * chao * (.7 + .4 * this.raj), g2 = T ? 0 : terra * (.22 * an + .4 * gd), g3 = alc * .26 * Math.pow(an, 1.3), g4 = alc * gd * .22, gv = .09 * v * v, ga = agua * lim(vel / 12, 0, 1) * 1.5, g5 = molhado * alc * (.05 * an + .08 * gd), claro = fora * .8;
    /* Os pneus chiam quando escorregam a sério, a travar a fundo e, mais alto e mais grosso, com o travão de mão. */
    const s0 = lim((desliza - .2) / .6, 0, 1), s1 = s0 * s0 * (3 - 2 * s0), freia = lim((trava - .7) / .3, 0, 1) * lim((vel - 6) / 8, 0, 1), qg = alc * fe * seco * Math.max(mao, lim((s1 - .7) / .3, 0, 1) * torto * .45), qc = alc * fe * seco * Math.max(s1 * (.5 + .5 * torto), .4 * freia, .5 * poisa) * (1 - .55 * lim(qg, 0, 1));
    this.gc += (qc - this.gc) * (1 - exp(-B / (qc > this.gc ? .035 : .08))); this.gg += (qg - this.gg) * (1 - exp(-B / (qg > this.gg ? .025 : .07))); const hc = T ? this.gc * .80 : 0, hg = T ? this.gg * .85 : 0, rc = (.80 + .10 * lim(vel / 40, 0, 1) - .06 * torto + .08 * this.gc) * (1 + .5 * this.anda2), rg = (.70 + .16 * lim(vel / 30, 0, 1) + .06 * this.gg) * (1 - .4 * this.anda2); /* o guincho sobe quando o pneu cede e desce quando volta a agarrar */
    const estala = this.sobra > 0 && p[0] > 2600 ? 24 / sr : carga < .1 && p[0] > 4600 ? 3 / sr : 0, sala = .30 * muro * mist(1, .5, dentro), e1 = Math.round(sr * .043), e2 = Math.round(sr * .061);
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
      /* o chão: o ronco grosso por baixo, a terra a rolar e a ser escavada, e as pedras na chapa; no asfalto, o rolar dos pneus, o raspar e o chiar */
      let c = this.passa(F.ronca, 18, br) * g1 + this.passa(F.vento, 22, br) * gv + this.passa(F.agua, 24, br) * ga, ce = 0, cd = 0, chi = 0; if (g2) c += this.passa(F.areia, 20, br) * g2; if (alc > .01) { f[30] += (this.passa(F.asfalto, 26, br) * g3 + this.passa(F.roca, 28, br) * g4 * (.7 + .6 * f[0]) - f[30]) * ka3; f[31] += (f[30] - f[31]) * ka3; c += f[31] + this.acaso() * g5 * .5; }
      if (T) {
        let t = 0; if (gr > .003) t = T.rola.le(rr) * gr; if (gk > .003) t += T.cava.le(rk) * gk; ce = t * esq; cd = t * dir;
        if (hc > .002) chi = T.chia.le(rc) * hc; if (hg > .002) chi += T.grito.le(rg) * hg;
        if (cai && Math.abs(this.acaso()) < cai) { const o = this.pe[this.pv = (this.pv + 1) % 10], k = Math.floor(Math.abs(this.acaso()) * .9999 * Math.floor(T.pedras.length / T.lugar)) * T.lugar, u = Math.abs(this.acaso()), g = gp * (.12 + u * u * u), l = lim(this.acaso() * .4 + lado * .4, -.45, .45); o.p = k + T.lugar * .22; o.fim = k + T.lugar - 2; o.r = 1.25 - .7 * u * Math.abs(this.acaso()); o.e = g * (.5 - l) * 1.6; o.d = g * (.5 + l) * 1.6; }
        for (let j = 0; j < 10; j++) { const o = this.pe[j]; if (o.p >= o.fim) continue; const k = o.p | 0, y = T.pedras[k] + (T.pedras[k + 1] - T.pedras[k]) * (o.p - k); o.p += o.r; ce += y * o.e; cd += y * o.d; }
        if (claro > .01) { f[8] += (ce - f[8]) * ka2; f[9] += (cd - f[9]) * ka2; ce += (ce - f[8]) * claro; cd += (cd - f[9]) * claro; } c += (ce + cd) * .25; ce *= .75; cd *= .75;
      }
      const w = e + (c + chi) * .6 + this.eco[(m - e1) & 8191] * sala; f[6] += (w - f[6]) * ky; this.eco[m & 8191] = f[6] * .7 + w * .3; const w2 = this.eco[(m - e2) & 8191] * sala;
      f[7] += (br - f[7]) * .3; const largo = f[7] * gv * .10; E[i] = teto(e + c + ce + chi * esq + largo + this.eco[(m - e1) & 8191] * sala); D[i] = teto(e + c + cd + chi * dir - largo + w2);
    }
  }
}

if (typeof registerProcessor === "function") registerProcessor("rali-motor", class extends AudioWorkletProcessor {
  constructor() { super(); this.m = new Motor(sampleRate); this.resta = 0; this.liga = false; this.port.onmessage = ({ data: d }) => { if (d === "fim") this.fim = true; else if (d.rola) this.m.poe(d); else if (typeof d === "boolean") { this.liga = d; this.resta = .4; } else this.m.recebe(d); }; }
  process(_, [[e, d]]) { if (this.fim) return false; if (this.liga || (this.resta -= e.length / sampleRate) > 0) this.m.enche(e, d || e, e.length); return true; }
});
