/* Dívida — o motor do carro do Toni, tirado de uma gravação verdadeira: um utilitário dos anos 80 a sair dos semáforos, ouvido lá de dentro
   (CC0, licencas/delaes.txt). A gravação foi cortada ciclo a ciclo (duas voltas do motor, quatro explosões) e arrumada por rotações, com o pé em baixo e
   com o pé levantado (delaes/ronco-1.bin). Aqui tocam-se as explosões uma a uma, à cadência das rotações do jogo, cada uma tirada de um ciclo ao acaso: por isso
   nunca se ouve um laço. Cada explosão guarda o timbre dela mesmo quando a cadência é outra. Corre à parte da página (AudioWorklet). */
export const CAMPOS = ["rpm", "carga", "volume", "dentro"];
const lim = (v, a, b) => v < a ? a : v > b ? b : v, mist = (a, b, t) => a + (b - a) * t;

/* As faixas do ficheiro: "DSM1", o índice em JSON e os ciclos em oito bits (lei mu). */
export function abre(buf) {
  const n = new DataView(buf).getUint32(4, true), J = JSON.parse(String.fromCharCode(...new Uint8Array(buf, 8, n))), d = new Int8Array(buf, 8 + n), T = new Float32Array(256); for (let i = -128; i < 128; i++) T[i + 128] = Math.sign(i) * (Math.pow(256, Math.abs(i) / 127) - 1) / 255;
  const M = J.n + J.x; return { q: J.n / 4, M, F: J.b.map(([f, c, k, o]) => { const s = new Float32Array(k * M + 4); for (let i = 0; i < k * M; i++) s[i] = T[d[o + i] + 128]; return { f, c, k, s }; }) };
}

export class Ronco {
  constructor(sr) { this.sr = sr; this.p = [850, 0, 0, 0]; this.q = [850, 0, 0, 0]; this.sem = 19960412; this.L = null; this.fase = 0; this.n = 0; this.g = Array.from({ length: 16 }, () => ({ on: 0 })); this.f = new Float64Array(24); this.anda = 0; this.dentro = this.pe = -1; }
  acaso() { let s = this.sem; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.sem = s; return s / 2147483648; }
  poe(buf) { this.T = abre(buf); this.L = [this.T.F.filter(x => !x.c), this.T.F.filter(x => x.c)]; }
  recebe(v) { if (v.length === 4 && v.every(Number.isFinite)) for (let i = 0; i < 4; i++) this.q[i] = v[i]; }
  pico(f, q, db) { const w = 2 * Math.PI * f / this.sr, A = Math.pow(10, db / 40), al = Math.sin(w) / (2 * q), c = -2 * Math.cos(w), d = 1 + al / A; return [(1 + al * A) / d, c / d, (1 - al * A) / d, c / d, (1 - al / A) / d]; }
  passa(F, j, x) { const f = this.f, y = F[0] * x + f[j]; f[j] = F[1] * x - F[3] * y + f[j + 1]; f[j + 1] = F[2] * x - F[4] * y; return y; }
  /* uma explosão: tira-se das duas faixas vizinhas (na conta da que está mais perto), de um ciclo ao acaso que se mantém durante as quatro explosões dele */
  explode(f, carga) {
    const T = this.sr / f, c = this.n & 3, vez = this.n >> 2, q = this.T.q; this.n++;
    for (let j = 0; j < 2; j++) {
      const L = this.L[j], v = j ? carga : 1 - carga * .8; if (v < .03) continue; let i = 0; while (i < L.length - 1 && L[i + 1].f <= f) i++; const w = i < L.length - 1 && f > L[i].f ? Math.log(f / L[i].f) / Math.log(L[i + 1].f / L[i].f) : 0;
      for (let d = 0; d < 2; d++) {
        const m = d ? w : 1 - w; if (m < .04) continue; const b = L[i + d]; if (b.vez !== vez) { b.vez = vez; let k = Math.floor((this.acaso() * .5 + .5) * .9999 * b.k); if (k === b.k0) k = (k + 1) % b.k; b.k0 = k; }
        const r = b.f / f, passo = q / (this.sr / b.f), rate = passo * (r > 1 ? Math.pow(r, -.22) : 1), W = Math.min(T, q / rate); /* um pouco mais grave quando roda mais devagar do que na gravação */
        const g = this.g.find(x => !x.on) || this.g[0]; g.on = 1; g.s = b.s; g.o = b.k0 * this.T.M + c * q + q; g.i = -W; g.W = W; g.r = rate; g.v = v * m * (1 + .05 * this.acaso()) * Math.pow(Math.max(1, T / W), .35);
      }
    }
  }
  enche(E, D, n) {
    const p = this.p, q = this.q, sr = this.sr, B = n / sr, vai = t => 1 - Math.exp(-B / t); p[0] += (q[0] - p[0]) * vai(.03); p[1] += (q[1] - p[1]) * vai(q[1] > p[1] ? .05 : .07); p[2] += (q[2] - p[2]) * vai(.06); p[3] += (q[3] - p[3]) * vai(.08);
    if (!this.L || p[2] < .002 && q[2] < .002) { for (let i = 0; i < n; i++) E[i] = D[i] = 0; return; }
    const [rpm, carga, vol, dentro] = p; this.anda += (this.acaso() - this.anda) * .06; const f = Math.max(500, rpm) * (1 + this.anda * (rpm < 1300 ? .035 : .009)) / 30, passo = f / sr;
    if (Math.abs(dentro - this.dentro) + Math.abs(carga - this.pe) > .03) { this.dentro = dentro; this.pe = carga; this.F = [this.pico(mist(210, 140, dentro), .8, mist(4, 3, dentro)), this.pico(mist(620, 460, dentro), .7, mist(mist(9, 6, dentro), mist(5, 1, dentro), carga)), this.pico(mist(2300, 2600, dentro), .7, mist(7, -5, dentro))]; }
    /* quanto se ouve: o ralenti é um murmúrio; a subir de rotações com o pé em baixo é que ele se queixa */
    const s = lim((rpm - 850) / 5200, 0, 1), G = vol * mist(.32 + .04 * s, .42 + .28 * s, carga) * mist(.92, 1, dentro), kb = 1 - Math.exp(-2 * Math.PI * mist(75, 38, dentro) / sr), ka = 1 - Math.exp(-2 * Math.PI * mist(6500, 3000, dentro) * (.55 + .45 * carga) / sr), x3 = this.f, [A, Bq, C] = this.F;
    for (let i = 0; i < n; i++) {
      this.fase += passo; if (this.fase >= 1) { this.fase -= 1; this.explode(f, carga); } let x = 0;
      for (const g of this.g) { if (!g.on) continue; const t = g.i++; if (t >= g.W) { g.on = 0; continue; } const u = g.o + t * g.r, k = u | 0, w = .5 + .5 * Math.cos(Math.PI * t / g.W); x += (g.s[k] + (g.s[k + 1] - g.s[k]) * (u - k)) * w * g.v; }
      x3[20] += (x - x3[20]) * kb; x -= x3[20]; x = this.passa(A, 0, x); x = this.passa(Bq, 2, x); x = this.passa(C, 4, x); x3[21] += (x - x3[21]) * ka; x = x3[21] * G * 3.1; x = x / (1 + Math.abs(x) * .55); E[i] = x; D[i] = x;
    }
  }
}

if (typeof registerProcessor === "function") registerProcessor("divida-ronco", class extends AudioWorkletProcessor {
  constructor() { super(); this.m = new Ronco(sampleRate); this.resta = 0; this.liga = false; this.port.onmessage = ({ data: d }) => { if (d === "fim") this.fim = true; else if (d instanceof ArrayBuffer) { try { this.m.poe(d); } catch (e) {} } else if (typeof d === "boolean") { this.liga = d; this.resta = .4; } else this.m.recebe(d); }; }
  process(_, [[e, d]]) { if (this.fim) return false; if (this.liga || (this.resta -= e.length / sampleRate) > 0) this.m.enche(e, d || e, e.length); return true; }
});
