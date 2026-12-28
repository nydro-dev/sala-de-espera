/* Dívida — a oficina das formas: junta retângulos, caixas, tubos e vãos numa só malha, para cada bocado do mundo se desenhar de uma vez.
   Cada ponto leva posição, normal, medida em metros (uv), cor com a luz ambiente que lá chega, e material. */

/* Materiais: a ordem é a das camadas das texturas (tem de ser igual à de licencas/divida-materiais). */
export const MATERIAIS = ["reboco", "rebocovelho", "blocos", "granito", "betao", "telha", "telhavelha", "canudo", "chapa", "ondulado", "azulejo", "tijolo", "asfalto", "asfaltovelho", "pave", "cubos", "lajes", "cimento", "relva", "campo", "terra", "saibro", "gravilha", "folhas", "tela", "muro", "calcada", "grelha", "casca", "madeira", "sebe"];
export const MAT = Object.fromEntries(MATERIAIS.map((n, i) => [n, i])); MAT.liso = 255;
/* Géneros que o desenho trata à parte. */
export const GEN = { normal: 0, vidro: 1, parede: 2, estore: 3, metal: 4, luz: 5, letreiro: 6, montra: 7 };

export const cor = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
export const acaso = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* Os triângulos ficam em quatro grupos, para se desenhar menos ao longe e nas sombras: 0 estrutura, 1 vãos, 2 grades e varas, 3 miudezas. */
export class Malha {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.m = []; this.L = [[], [], [], []]; this.f = 0; this.nv = 0; }
  get i() { return this.L[this.f]; }
  get ni() { return this.L[0].length + this.L[1].length + this.L[2].length + this.L[3].length; }
  /* faz as peças de dentro noutro grupo (a mais pequena manda) */
  no(f, faz) { const a = this.f; this.f = Math.max(a, f); if (a === 2 || f === 2 && a !== 3) this.f = 2; faz(); this.f = a; }
  ponto(x, y, z, nx, ny, nz, u, v, c, ao, m) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2], Math.max(0, Math.min(255, ao * 255))); this.m.push(m[0], m[1], m[2], m[3]); return this.nv++; }
  tri(a, b, c) { this.i.push(a, b, c); }
  /* Quatro cantos em roda (vistos de fora, ao contrário dos ponteiros do relógio); a normal sai deles. */
  quatro(A, B, C, D, uv, c, ao, m, n) {
    if (!n) { const e = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], f = [D[0] - B[0], D[1] - B[1], D[2] - B[2]]; /* pelas diagonais: também serve quando dois cantos coincidem */ n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; }
    const q = typeof ao === "number" ? [ao, ao, ao, ao] : ao, a = this.ponto(...A, ...n, uv[0], uv[1], c, q[0], m), b = this.ponto(...B, ...n, uv[2], uv[3], c, q[1], m), d = this.ponto(...C, ...n, uv[4], uv[5], c, q[2], m), e = this.ponto(...D, ...n, uv[6], uv[7], c, q[3], m); this.i.push(a, b, d, a, d, e);
  }
  tres(A, B, C, uv, c, ao, m) { const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]; let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); const q = typeof ao === "number" ? [ao, ao, ao] : ao; this.i.push(this.ponto(...A, ...n, uv[0], uv[1], c, q[0], m), this.ponto(...B, ...n, uv[2], uv[3], c, q[1], m), this.ponto(...C, ...n, uv[4], uv[5], c, q[2], m)); }
  /* Caixa solta: centro, meios tamanhos, rotação à volta do eixo vertical. */
  caixa(x, y, z, a, b, d, h, c, m, ao = 1, faces = 63) {
    const s = Math.sin(h), k = Math.cos(h), P = (i, j, l) => [x + i * a * k - l * d * s, y + j * b, z + i * a * s + l * d * k], q = typeof ao === "number" ? ao : 1, w = a * 2, t = b * 2, e = d * 2;
    if (faces & 1) this.quatro(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), [0, 0, w, 0, w, t, 0, t], c, q, m); if (faces & 2) this.quatro(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), [0, 0, w, 0, w, t, 0, t], c, q, m);
    if (faces & 4) this.quatro(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), [0, 0, e, 0, e, t, 0, t], c, q, m); if (faces & 8) this.quatro(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), [0, 0, e, 0, e, t, 0, t], c, q, m);
    if (faces & 16) this.quatro(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), [0, 0, w, 0, w, e, 0, e], c, q, m); if (faces & 32) this.quatro(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), [0, 0, w, 0, w, e, 0, e], c, q * .6, m);
  }
  /* Tubo entre dois pontos, com raios próprios em cada ponta. */
  tubo(A, B, r0, r1, n, c, m, ao = 1, tampa = false) {
    let d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; const l = Math.hypot(...d) || 1; d = d.map(v => v / l); const a = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let e = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]]; const k = Math.hypot(...e); e = e.map(v => v / k); const f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], o = this.nv;
    for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), N = [e[0] * x + f[0] * y, e[1] * x + f[1] * y, e[2] * x + f[2] * y]; this.ponto(A[0] + N[0] * r0, A[1] + N[1] * r0, A[2] + N[2] * r0, ...N, i / n * Math.PI * 2 * r0, 0, c, ao, m); this.ponto(B[0] + N[0] * r1, B[1] + N[1] * r1, B[2] + N[2] * r1, ...N, i / n * Math.PI * 2 * r0, l, c, ao, m); }
    for (let i = 0; i < n; i++) { const q = o + i * 2; this.i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    if (tampa) { const q = this.ponto(...B, ...d, 0, 0, c, ao, m), z = this.nv; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, x = Math.cos(t), y = Math.sin(t); this.ponto(B[0] + (e[0] * x + f[0] * y) * r1, B[1] + (e[1] * x + f[1] * y) * r1, B[2] + (e[2] * x + f[2] * y) * r1, ...d, x * r1, y * r1, c, ao, m); } for (let i = 0; i < n; i++) this.i.push(q, z + i, z + (i + 1) % n); }
  }
  /* Junta outra malha já feita (peças que se repetem), rodada e posta no sítio. */
  peça(o, x, y, z, h = 0, e = 1, tom = null) { const s = Math.sin(h), k = Math.cos(h), b = this.nv; for (let i = 0; i < o.nv; i++) { const X = o.p[i * 3] * e, Y = o.p[i * 3 + 1] * e, Z = o.p[i * 3 + 2] * e, a = o.n[i * 3], c = o.n[i * 3 + 2]; this.p.push(x + X * k - Z * s, y + Y, z + X * s + Z * k); this.n.push(a * k - c * s, o.n[i * 3 + 1], a * s + c * k); this.u.push(o.u[i * 2], o.u[i * 2 + 1]); const t = o.c.slice(i * 4, i * 4 + 4); if (tom) for (let j = 0; j < 3; j++) t[j] = Math.min(255, t[j] * tom[j]); this.c.push(...t); this.m.push(o.m[i * 4], o.m[i * 4 + 1], o.m[i * 4 + 2], o.m[i * 4 + 3]); } for (const l of o.L) for (const i of l) this.i.push(b + i); this.nv += o.nv; }
  /* Colunas prontas para a placa (e para passar entre o obreiro e a página); os índices vão por esta ordem: grades, estrutura, vãos, miudezas. */
  colunas() {
    const n = new Int8Array(this.nv * 4); for (let i = 0; i < this.nv; i++) for (let j = 0; j < 3; j++) n[i * 4 + j] = Math.round(this.n[i * 3 + j] * 127);
    const [e, v, g, z] = this.L, I = new (this.nv > 65535 ? Uint32Array : Uint16Array)(this.ni); I.set(g); I.set(e, g.length); I.set(v, g.length + e.length); I.set(z, g.length + e.length + v.length);
    return { p: new Float32Array(this.p), n, u: new Float32Array(this.u), c: new Uint8Array(this.c), m: new Uint8Array(this.m), i: I, g: [g.length, e.length, v.length, z.length] };
  }
  geometria(T) { return geometria(T, this.colunas()); }
}
export function geometria(T, k) {
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(k.p, 3)); g.setAttribute("normal", new T.BufferAttribute(k.n, 4, true)); g.setAttribute("uv", new T.BufferAttribute(k.u, 2)); g.setAttribute("aCor", new T.BufferAttribute(k.c, 4, true)); g.setAttribute("aMat", new T.BufferAttribute(k.m, 4, false)); g.setIndex(new T.BufferAttribute(k.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); g.userData.grupos = k.g; return g;
}

/* Uma parede direita: origem em baixo à esquerda de quem a vê de fora, comprida L; trabalha-se em (u ao longo, v para cima, d para fora). */
export class Parede {
  constructor(m, x0, z0, x1, z1, y0) { this.m = m; this.x = x0; this.z = z0; this.L = Math.hypot(x1 - x0, z1 - z0); this.a = (x1 - x0) / this.L; this.b = (z1 - z0) / this.L; this.y = y0; this.N = [-this.b, 0, this.a]; }
  em(u, v, d = 0) { return [this.x + this.a * u + this.N[0] * d, this.y + v, this.z + this.b * u + this.N[2] * d]; }
  /* retângulo virado para fora, a d metros do plano da parede */
  ret(u0, v0, u1, v1, d, c, m, ao = 1, uv = null) { if (u1 - u0 < .003 || v1 - v0 < .003) return; this.m.quatro(this.em(u0, v0, d), this.em(u1, v0, d), this.em(u1, v1, d), this.em(u0, v1, d), uv || [u0, v0, u1, v0, u1, v1, u0, v1], c, ao, m, this.N); }
  /* faixa que liga o plano da frente d0 ao de trás d1: lado = "e" (face virada para +u), "d" (virada para -u), "c" (virada para baixo, em cima do vão), "b" (virada para cima, em baixo do vão) */
  lado(q, u0, v0, u1, v1, d0, d1, c, m, a0 = 1, a1 = a0) {
    const f = Math.abs(d0 - d1), E = (u, v, d) => this.em(u, v, d), M = this.m;
    if (q === "e") M.quatro(E(u0, v0, d0), E(u0, v0, d1), E(u0, v1, d1), E(u0, v1, d0), [0, v0, f, v0, f, v1, 0, v1], c, [a0, a1, a1, a0], m, [this.a, 0, this.b]);
    else if (q === "d") M.quatro(E(u0, v0, d1), E(u0, v0, d0), E(u0, v1, d0), E(u0, v1, d1), [0, v0, f, v0, f, v1, 0, v1], c, [a1, a0, a0, a1], m, [-this.a, 0, -this.b]);
    else if (q === "c") M.quatro(E(u0, v0, d1), E(u1, v0, d1), E(u1, v0, d0), E(u0, v0, d0), [u0, 0, u1, 0, u1, f, u0, f], c, [a1, a1, a0, a0], m, [0, -1, 0]);
    else M.quatro(E(u0, v0, d0), E(u1, v0, d0), E(u1, v0, d1), E(u0, v0, d1), [u0, 0, u1, 0, u1, f, u0, f], c, [a0, a0, a1, a1], m, [0, 1, 0]);
  }
  /* caixa encostada à parede, de d0 a d1 para fora */
  bloco(u0, v0, u1, v1, d0, d1, c, m, ao = 1, semCima = false, semBaixo = false) {
    this.ret(u0, v0, u1, v1, d1, c, m, ao); this.lado("e", u1, v0, u1, v1, d1, d0, c, m, ao, ao * .85); this.lado("d", u0, v0, u0, v1, d1, d0, c, m, ao, ao * .85);
    if (!semCima) this.lado("b", u0, v1, u1, v1, d1, d0, c, m, ao, ao * .9); if (!semBaixo) this.lado("c", u0, v0, u1, v0, d1, d0, c, m, ao * .75, ao * .55);
  }
  /* parede com vãos: lista de { u0, v0, u1, v1 } que não se tocam; as faixas entre eles ficam em retângulos grandes */
  comVaos(u0, v0, u1, v1, vaos, c, m, aoV = null, cortes = []) {
    const L = vaos.filter(o => o.u1 > u0 && o.u0 < u1 && o.v1 > v0 && o.v0 < v1), Vs = [...new Set([v0, v1, ...cortes.filter(v => v > v0 && v < v1), ...L.flatMap(o => [Math.max(v0, o.v0), Math.min(v1, o.v1)])])].sort((a, b) => a - b);
    for (let i = 0; i < Vs.length - 1; i++) { const a = Vs[i], b = Vs[i + 1]; if (b - a < .002) continue; const k = (a + b) / 2, q = L.filter(o => o.v0 < k && o.v1 > k).sort((x, y) => x.u0 - y.u0), A = aoV ? aoV(a) : 1, B = aoV ? aoV(b) : 1; let u = u0; for (const o of [...q, { u0: u1, u1 }]) { if (o.u0 > u + .002) this.ret(u, a, Math.min(o.u0, u1), b, 0, c, m, [A, A, B, B]); u = Math.max(u, o.u1); } }
  }
}
