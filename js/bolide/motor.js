/* Bólide — o som do carro, feito amostra a amostra: não há gravações nem ficheiros.
   O motor é um V6 turbo a quatro tempos. Em cada ciclo (duas voltas da cambota) rebentam seis cilindros, mas não a intervalos iguais: os de um lado
   vêm uns 80 graus atrás dos do outro. É essa conta desigual que dá o ronco; com intervalos certos ouvia-se um apito. Cada explosão solta um sopro
   no escape do seu lado, os dois escapes juntam-se no turbo e saem por um tubo que ressoa. Com o pé em baixo os sopros são fortes e secos; ao
   levantar ficam surdos, com estalos da gasolina que sobrou. A volta disso: o turbo, a parte elétrica, o vento, os pneus, os corretores e a gravilha.
   Os números foram afinados com um reconhecedor de sons a dizer o que ouvia (carro de corrida ou sirene?), em colunas boas e num altifalante de telemóvel.
   Corre à parte da página (AudioWorklet), para o som não falhar quando o desenho se atrasa; os testes chamam-no diretamente. */

/* O que a página manda a cada imagem, por esta ordem. rpm: rotações; carga: acelerador; trava; vel: m/s; desliza: pneus a escorregar; rolo: em cima dos
   corretores; relva; brita; dentro: 1 na cabina; motor: volume do motor; troca: 1 quando sobe uma mudança, -1 quando desce. */
export const CAMPOS = ["rpm", "carga", "trava", "vel", "desliza", "rolo", "relva", "brita", "dentro", "motor", "troca"];

const mist = (a, b, t) => a + (b - a) * t, lim = (v, a, b) => v < a ? a : v > b ? b : v, PI2 = 2 * Math.PI, exp = Math.exp;
const LADO = .1108, VEZ = [0, LADO, 1 / 3, 1 / 3 + LADO, 2 / 3, 2 / 3 + LADO]; /* quando rebenta cada cilindro, em ciclos: os pares são de um lado, os ímpares do outro */
const FORCA = [1.18, .9, .87, 1.15, 1.06, .83]; /* não há dois cilindros iguais */

export class Motor {
  constructor(sr) {
    this.sr = sr; this.p = new Float32Array(CAMPOS.length); this.q = new Float32Array(CAMPOS.length); this.p[0] = this.q[0] = 5000; this.sem = 88172645;
    this.fase = this.vez = this.quando = 0; this.ciclo = 1; /* em que ponto do ciclo vai, que cilindro se segue e quando */
    this.corte = this.sopro = this.sobra = this.forte = this.estalo = 0; this.fundo = false; /* mudanças de caixa e gasolina por queimar */
    this.turbo = .3; this.hesita = this.vagar = this.raja = this.rajada = 0; this.ft = this.fk = this.fr = this.rola = this.bate = 0; this.dentro = -1; this.corta = 0; this.vv = -1;
    this.a = new Float64Array(8); this.f = new Float64Array(24); this.n = 0; this.lado = new Float32Array(256); this.tubo = new Float32Array(1024); this.eco = new Float32Array(8192);
  }
  acaso() { let s = this.sem; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.sem = s; return s / 2147483648; } /* de -1 a 1 */
  /* filtros de dois polos: b0, b1, b2, a1 e a2 */
  pico(f, q, db) { const w = PI2 * f / this.sr, A = Math.pow(10, db / 40), al = Math.sin(w) / (2 * q), c = -2 * Math.cos(w), d = 1 + al / A; return [(1 + al * A) / d, c / d, (1 - al * A) / d, c / d, (1 - al / A) / d]; }
  baixo(f, q) { const w = PI2 * Math.min(f, this.sr * .45) / this.sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), d = 1 + al; return [(1 - c) / 2 / d, (1 - c) / d, (1 - c) / 2 / d, -2 * c / d, (1 - al) / d]; }
  banda(f, q) { const w = PI2 * f / this.sr, al = Math.sin(w) / (2 * q), d = 1 + al; return [al / d, 0, -al / d, -2 * Math.cos(w) / d, (1 - al) / d]; }

  recebe(v) {
    if (!v.every(Number.isFinite)) return; /* um número estragado calava o motor para sempre */ this.q.set(v); const t = v[10]; this.q[10] = 0;
    if (t > 0) { this.corte = .04; this.forte = 4; } else if (t < 0) { this.sopro = .085; this.sobra = .22; } /* ao subir corta-se a gasolina num instante; ao descer dá-se um toque no acelerador */
  }

  /* Escreve n amostras (até 128) em cada lado. */
  enche(E, D, n) {
    const sr = this.sr, p = this.p, q = this.q, a = this.a, f = this.f, B = n / sr, polo = hz => 1 - exp(-PI2 * hz / sr);
    p[0] += (q[0] - p[0]) * (1 - exp(-B / .014)); p[1] += (q[1] - p[1]) * (1 - exp(-B / (q[1] > p[1] ? .018 : .03))); for (let j = 2; j < 10; j++) p[j] += (q[j] - p[j]) * (1 - exp(-B / .05));
    const [, , trava, vel, desliza, rolo, relva, brita, dentro, vol] = p, v = vel / 90;
    /* nenhum motor roda certinho: a transmissão e os pneus fazem-no hesitar, tanto mais quanto mais depressa se vai, e mais ainda nos corretores e fora da
       pista. E o ar não passa sempre igual: vem em rajadas, que levam e trazem o som. Sem isto, uma reta comprida parecia uma máquina de furar. */
    this.hesita += (this.acaso() - this.hesita) * .25; this.vagar += (this.acaso() - this.vagar) * .03; const rpm = p[0] * (1 + this.hesita * (.03 + .05 * v + .02 * rolo + .015 * relva + .03 * brita) + this.vagar * .024);
    this.raja += (this.acaso() - this.raja) * .045; this.rajada += (this.acaso() - this.rajada) * .008; const sopra = this.raja * 4, vaga = this.rajada * 9;
    this.corte -= B; this.sopro -= B; this.sobra -= B; const corta = this.corte > 0, carga = corta ? .05 : this.sopro > 0 ? Math.max(p[1], .72) : p[1], queima = carga > .06 && !corta;
    if (p[1] > .5) this.fundo = true; else if (this.fundo && p[1] < .3) { this.fundo = false; this.sobra = Math.max(this.sobra, .5); }
    this.estalo *= exp(-B / .014); const vivo = Math.max(carga, Math.min(1, this.estalo * .9)); this.turbo += (carga * lim((rpm - 4000) / 6000, .2, 1) - this.turbo) * (1 - exp(-B / (carga > this.turbo ? .28 : .45)));

    /* cada sopro é a diferença de duas quebras: quanto mais carga, mais seca a entrada; um segundo, mais comprido, faz o corpo */
    const ka = exp(-1 / sr / mist(.00026, .0000446, vivo)), kb = exp(-1 / sr / (.00024 + 1.9 / rpm)), kc = exp(-1 / sr / .0006), kd = exp(-1 / sr / (.0009 + 6 / rpm)), anda = rpm / 120 / sr, forca = queima ? .3 + .7 * carga : .1;
    const at = .000406 * sr, ai = Math.floor(at), af = at - ai, nt = Math.round(.002217 * sr), k1 = polo(mist(1700, 6200, vivo)), k2 = polo(1500), k3 = polo(240), rasga = 1.6 * mist(.12, 2.33, carga), aperta = (3.05 + .95 * carga) * Math.max(.4, 1 + .22 * sopra * v);
    if (Math.abs(dentro - this.dentro) > .02) { this.dentro = dentro; this.F1 = this.pico(mist(520, 442, dentro), 1.23, 2.8); this.F2 = this.pico(mist(882, 750, dentro), .76, 5.2); this.F3 = this.pico(2425, 1.2, mist(8, 4, dentro)); this.corta = 0; }
    const fc = mist(mist(2300, 4706, vivo), mist(1300, 3765, vivo), dentro); if (Math.abs(fc - this.corta) > this.corta * .02) { this.corta = fc; this.F4 = this.baixo(fc, .7); }
    /* assobios, sempre baixinhos: o turbo e o motor elétrico, que se ouve mais a travar, quando carrega a bateria */
    const wt = PI2 * (900 + 1250 * this.turbo) / sr, wk = PI2 * rpm / 60 * 17.4 / sr, gt = (.002 + .012 * this.turbo) * mist(.8, 1.4, dentro), gk = (.002 + .011 * trava) * lim(vel / 30, 0, 1) * mist(.7, .9, dentro);
    /* o resto do carro */
    const gv = .44 * v * v * Math.max(.15, 1 + .5 * sopra + .4 * vaga), gd = .9 * desliza * lim(vel / 14, 0, 1), gb = lim(vel / 24, 0, 1) * (brita * 1.05 + relva * .5), gr = rolo * lim(vel / 20, 0, 1), dr = Math.max(12, vel / .95) / sr, chao = gb > .001 || gr > .001, kr = exp(-1 / sr / .0083), kq = polo(390), ks = polo(31), kg = exp(-1 / sr / .0007), cai = 1 - 115 / sr;
    if (Math.abs(v - this.vv) > .02) { this.vv = v; this.V1 = this.banda(380 + 620 * v, .5); this.V2 = this.banda(560 + 4 * vel, 1.1); this.V3 = this.V3 || this.baixo(620, .7); this.V4 = this.V4 || this.banda(1900, .9); }
    const { F1, F2, F3, F4, V1, V2, V3, V4, eco, lado, tubo } = this, e1 = Math.round(.019 * sr), e2 = Math.round(.027 * sr), e3 = Math.round(.043 * sr), ge = mist(.256, .05, dentro) * Math.max(0, 1 + .9 * vaga), S = .45;

    for (let i = 0; i < n; i++) {
      this.fase += anda;
      while (this.fase >= this.quando) { /* rebenta um cilindro */
        const k = this.vez, o = (k & 1) * 4, r = Math.min(1, (this.fase - this.quando) / anda); if (!k) this.ciclo = 1 + .047 * this.acaso(); let A = FORCA[k] * (1 + .078 * this.acaso()) * this.ciclo * forca;
        if (queima) { if (this.forte > 0) { A *= 1.3; this.forte--; } } else if (!corta && this.sobra > 0 && rpm > 5800 && this.acaso() > (this.sobra > .16 ? .55 : .8)) { this.estalo = .5 + .5 * Math.abs(this.acaso()); A = .5 + this.estalo; } else if (!corta && rpm > 7000 && this.acaso() > .975) { A = .7; this.estalo = .5; }
        a[o] += A * Math.pow(ka, r); a[o + 1] += A * Math.pow(kb, r); a[o + 2] += A * 1.372 * Math.pow(kc, r); a[o + 3] += A * 1.372 * Math.pow(kd, r);
        if (++this.vez > 5) { this.vez = 0; this.fase -= 1; } this.quando = Math.max(0, VEZ[this.vez] + .01 * this.acaso());
      }
      a[0] *= ka; a[1] *= kb; a[2] *= kc; a[3] *= kd; a[4] *= ka; a[5] *= kb; a[6] *= kc; a[7] *= kd; const m = this.n = (this.n + 1) & 8191, br = this.acaso();
      /* o escape de um dos lados é um pouco mais comprido; depois o turbo amacia e o tubo devolve parte do que lá entra */
      lado[m & 255] = a[5] - a[4] + a[7] - a[6]; f[2] += (a[1] - a[0] + a[3] - a[2] + lado[(m - ai) & 255] * (1 - af) + lado[(m - ai - 1) & 255] * af - f[2]) * k1; f[3] += (tubo[(m - nt) & 1023] - f[3]) * k2; const w = tubo[m & 1023] = f[2] - .672 * f[3]; f[4] += (w - f[4]) * k3;
      /* o gás a rasgar, só enquanto cada cilindro despeja; e tudo apertado, que é o que o ouvido e as colunas fazem a um barulho destes */
      f[0] += (br - f[0]) * .4425; const nb = f[0] - (f[1] += (f[0] - f[1]) * .07), pq = Math.max(0, a[1] - a[0]) + Math.max(0, a[5] - a[4]); let x = (w - .807 * f[4] + nb * (pq * Math.sqrt(pq) * rasga + this.estalo * .5)) * aperta, y; x = x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x);
      y = F1[0] * x + f[5]; f[5] = F1[1] * x - F1[3] * y + f[6]; f[6] = F1[2] * x - F1[4] * y; x = y; y = F2[0] * x + f[7]; f[7] = F2[1] * x - F2[3] * y + f[8]; f[8] = F2[2] * x - F2[4] * y; x = y;
      y = F3[0] * x + f[9]; f[9] = F3[1] * x - F3[3] * y + f[10]; f[10] = F3[2] * x - F3[4] * y; x = y; y = F4[0] * x + f[11]; f[11] = F4[1] * x - F4[3] * y + f[12]; f[12] = F4[2] * x - F4[4] * y;
      if ((this.ft += wt) > PI2) this.ft -= PI2; if ((this.fk += wk) > PI2) this.fk -= PI2; const mo = eco[m] = (y * .5 + Math.sin(this.ft) * gt * (1 + nb) + Math.sin(this.fk + .6 * Math.sin(this.fk * 2)) * gk) * vol;
      y = V1[0] * br + f[13]; f[13] = f[14] - V1[3] * y; f[14] = V1[2] * br - V1[4] * y; let c = y * gv; y = V2[0] * br + f[15]; f[15] = f[16] - V2[3] * y; f[16] = V2[2] * br - V2[4] * y; c += y * gd;
      if (chao) { /* cada dente do corretor é uma pancada; a gravilha é um chiar grosso com pedras a bater por baixo */
        y = V3[0] * br + f[17]; f[17] = V3[1] * br - V3[3] * y + f[18]; f[18] = V3[2] * br - V3[4] * y; if ((this.fr += dr) >= 1) { this.fr -= 1; this.rola = 1; } this.rola *= kr; f[22] += (this.rola - f[22]) * kq; f[23] += (f[22] - f[23]) * ks; c += y * (gb * 1.5 + gr * f[22] * 3.2) + (f[22] - f[23]) * gr * .32;
        if (gb > .02 && this.acaso() > 1 - 2 * (1 - cai)) this.bate = 1; this.bate *= kg; const h = br * this.bate; y = V4[0] * h + f[19]; f[19] = f[20] - V4[3] * y; f[20] = V4[2] * h - V4[4] * y; c += y * gb * 1.1;
      }
      /* o que as bancadas e o muro das boxes devolvem chega um nada depois, e não ao mesmo tempo dos dois lados */
      const fim = c + mo + eco[(m - e3) & 8191] * ge * .7, l = (fim + eco[(m - e1) & 8191] * ge + nb * gv * .11) * S, g = (fim + eco[(m - e2) & 8191] * ge - nb * gv * .11) * S; E[i] = l > .8 ? .8 + (l - .8) * .2 : l < -.8 ? -.8 + (l + .8) * .2 : l; D[i] = g > .8 ? .8 + (g - .8) * .2 : g < -.8 ? -.8 + (g + .8) * .2 : g;
    }
  }
}

if (typeof registerProcessor === "function") registerProcessor("bolide-motor", class extends AudioWorkletProcessor {
  constructor() { super(); this.m = new Motor(sampleRate); this.resta = 0; this.liga = false; this.port.onmessage = ({ data: d }) => { if (d === "fim") this.fim = true; else if (typeof d === "boolean") { this.liga = d; this.resta = .4; } else this.m.recebe(d); }; }
  /* em pausa, ao fim de um instante, deixa de fazer contas */
  process(_, [[e, d]]) { if (this.fim) return false; if (this.liga || (this.resta -= e.length / sampleRate) > 0) this.m.enche(e, d || e, e.length); return true; }
});
