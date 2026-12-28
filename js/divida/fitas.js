/* Dívida — o que assenta por cima da estrada e o que é fino demais para a malha das casas: pinturas, remendos, tampas, vidros e fios. Só números: corre no obreiro. */
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), indices = (i, n) => new (n > 65535 ? Uint32Array : Uint16Array)(i);

/* ---------- Pinturas na estrada ---------- */
export class Pinta {
  constructor(y) { this.y = y; this.p = []; this.u = []; this.c = []; this.i = []; this.n = 0; }
  /* tira de A a B com largura w; parte-se em bocados para acompanhar o chão */
  tira(A, B, w, c = [226, 224, 214], a = .95) { const l = d2(A, B) || 1, n = Math.max(1, Math.ceil(l / 1.2)), nx = -(B[1] - A[1]) / l * w / 2, nz = (B[0] - A[0]) / l * w / 2, k = Math.max(1, Math.ceil(w / 1.2)); for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const t = i / n, s = j / k * 2 - 1, x = A[0] + (B[0] - A[0]) * t + nx * s, z = A[1] + (B[1] - A[1]) * t + nz * s; this.p.push(x, this.y(x, z) + .014, z); this.u.push(t, j / k); this.c.push(...c, a * 255); } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const q = this.n + i * (k + 1) + j; this.i.push(q, q + 1, q + k + 1, q + 1, q + k + 2, q + k + 1); } this.n += (n + 1) * (k + 1); }
  linha(P, w, c, a) { for (let i = 0; i < P.length - 1; i++) this.tira(P[i], P[i + 1], w, c, a); }
  /* passadeira entre dois lancis: riscas ao comprido do trânsito */
  zebra(A, B, comp, c, a) { const l = d2(A, B), x = (B[0] - A[0]) / l, z = (B[1] - A[1]) / l, n = Math.max(2, Math.round((l - .5) / 1)), p = (l - .5) / (n - 1 || 1); for (let i = 0; i < n; i++) { const t = .25 + i * p, X = A[0] + x * t, Z = A[1] + z * t; this.tira([X - z * -comp / 2, Z + x * -comp / 2], [X - z * comp / 2, Z + x * comp / 2], .5, c, a); } }
  tracejada(P, w, cheio, vazio, c, a) { let r = 0, on = true, falta = cheio; for (let i = 0; i < P.length - 1; i++) { const A = P[i], B = P[i + 1], l = d2(A, B); let t = 0; while (t < l - .01) { const q = Math.min(falta, l - t); if (on) this.tira([A[0] + (B[0] - A[0]) * t / l, A[1] + (B[1] - A[1]) * t / l], [A[0] + (B[0] - A[0]) * (t + q) / l, A[1] + (B[1] - A[1]) * (t + q) / l], w, c, a); t += q; falta -= q; if (falta < .01) { on = !on; falta = on ? cheio : vazio; } } } }
  colunas() { return { atr: { position: [new Float32Array(this.p), 3], uv: [new Float32Array(this.u), 2], aCor: [new Uint8Array(this.c), 4, true] }, i: indices(this.i, this.n) }; }
}

/* Vidros finos e transparentes: [A, B, y0, y1] cada um */
export function vidros(L) {
  const p = [], n = [], I = []; for (const [A, B, a, b] of L) { const l = d2(A, B) || 1, nx = -(B[1] - A[1]) / l, nz = (B[0] - A[0]) / l, k = p.length / 3; p.push(A[0], a, A[1], B[0], a, B[1], B[0], b, B[1], A[0], b, A[1]); for (let i = 0; i < 4; i++) n.push(nx, 0, nz); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  return { atr: { position: [new Float32Array(p), 3], normal: [new Float32Array(n), 3] }, i: indices(I, p.length / 3) };
}

/* Remendos, valas tapadas, tampas de saneamento e sumidouros: uma só malha pousada no chão */
export class Decalques {
  constructor(y) { this.y = y; this.p = []; this.u = []; this.d = []; this.i = []; this.n = 0; }
  remendo(P, w, c) { let L = 0, l0 = 0; for (let i = 1; i < P.length; i++) L += d2(P[i - 1], P[i]); const k = Math.max(1, Math.ceil(w / 1.2)), seg = []; for (let i = 0; i < P.length - 1; i++) { const l = d2(P[i], P[i + 1]), n = Math.max(1, Math.ceil(l / 1.4)); for (let q = i ? 1 : 0; q <= n; q++) seg.push([P[i][0] + (P[i + 1][0] - P[i][0]) * q / n, P[i][1] + (P[i + 1][1] - P[i][1]) * q / n, l0 + l * q / n]); l0 += l; }
    seg.forEach((s, i) => { const a = seg[Math.max(0, i - 1)], b = seg[Math.min(seg.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (let j = 0; j <= k; j++) { const t = (j / k - .5) * w, x = s[0] + nx * t, z = s[1] + nz * t; this.p.push(x, this.y(x, z) + .008, z); this.u.push(s[2], j / k * w, L, w); this.d.push(0, c, 1, 0); } if (i) for (let j = 0; j < k; j++) { const q = this.n + (i - 1) * (k + 1) + j; this.i.push(q, q + 1, q + k + 1, q + 1, q + k + 2, q + k + 1); } }); this.n += seg.length * (k + 1); }
  tampa(q, x, z, h, a, b) { const c = Math.cos(h), s = Math.sin(h), U = q % 4 / 4, V = (q >> 2) / 2, e = .004; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = x + c * i * a / 2 - s * j * b / 2, Z = z + s * i * a / 2 + c * j * b / 2; this.p.push(X, this.y(X, Z) + .012, Z); this.u.push(U + (i + 1) / 2 * .25 + (i < 0 ? e : -e), V + (j + 1) / 2 * .5 + (j < 0 ? e : -e), 0, 0); this.d.push(1, 0, c, s); } const n = this.n; this.i.push(n, n + 2, n + 1, n, n + 3, n + 2); this.n += 4; }
  colunas() { return { atr: { position: [new Float32Array(this.p), 3], aUv: [new Float32Array(this.u), 4], aDir: [new Float32Array(this.d), 4] }, i: indices(this.i, this.n) }; }
}

/* Fios entre postes: cada um cai numa curva e desenha-se como uma fita virada para quem vê. */
export class Cabos {
  constructor() { this.p = []; this.r = []; this.l = []; this.i = []; this.nv = 0; }
  fio(A, B, flecha, raio = .014, n = 10) { const P = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - flecha * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t]; for (let k = 0; k <= n; k++) { const t = k / n, p = P(t), a = P(t - .02), b = P(t + .02), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; for (const s of [-1, 1]) { this.p.push(...p); this.r.push(d[0] / l, d[1] / l, d[2] / l); this.l.push(s, raio); } if (k < n) { const o = this.nv; this.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } this.nv += 2; } }
  colunas() { return { atr: { position: [new Float32Array(this.p), 3], aRumo: [new Float32Array(this.r), 3], aLado: [new Float32Array(this.l), 2] }, i: indices(this.i, this.nv) }; }
}
