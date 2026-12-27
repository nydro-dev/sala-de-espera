/* Bólide — o chão: a pista, os corretores, as bermas, a gravilha e os montes à volta, a partir dos dados do circuito e do cenário dele (V).
   Tudo o que é chão usa um só material: a pista sabe onde está (d ao lado do eixo, s desde a meta) e pinta as suas linhas. */
import * as T from "../vendor/three.js";
import { U, LUZ, SOMBRA } from "./luz.js";

const suave = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const mistura = (a, b, t) => a + (b - a) * t;
export const solta = (g, i = 0) => { const o = []; let x = 0, z = 0; for (; i < g.length; i += 2) { x += g[i]; z += g[i + 1]; o.push([x / 2, z / 2]); } return o; }; /* meios metros, diferenças → pontos */
export const bytes = t => { const b = atob(t), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };

export function terreno(P, V) {
  const n = P.n, D = V.mapa, CEL = 12, X0 = D.x0, Z0 = D.z0, NX = (D.nx - 1) * 2 + 1, NZ = (D.nz - 1) * 2 + 1, alt = bytes(D.alt);
  /* ---------- Alturas: a grelha do modelo do terreno, afinada para metade e encostada à pista ---------- */
  const G = new Float32Array(NX * NZ), base = (i, j) => D.min + alt[Math.min(D.nz - 1, Math.max(0, j)) * D.nx + Math.min(D.nx - 1, Math.max(0, i))] * D.esc;
  const cub = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = i >> 1, b = j >> 1, u = (i & 1) / 2, v = (j & 1) / 2, L = q => u ? cub(base(a - 1, q), base(a, q), base(a + 1, q), base(a + 2, q), u) : base(a, q);
    G[j * NX + i] = v ? cub(L(b - 1), L(b), L(b + 1), L(b + 2), v) : L(b);
  }
  const RP = D.perto ? Math.ceil(D.perto / CEL) + 1 : 7, perto = new Float32Array(NX * NZ).fill(1e9), quem = new Int32Array(NX * NZ).fill(-1);
  for (let k = 0; k < n; k += 2) {
    const ci = Math.round((P.x[k] - X0) / CEL), cj = Math.round((P.z[k] - Z0) / CEL);
    for (let j = Math.max(0, cj - RP); j <= Math.min(NZ - 1, cj + RP); j++) for (let i = Math.max(0, ci - RP); i <= Math.min(NX - 1, ci + RP); i++) { const dx = X0 + i * CEL - P.x[k], dz = Z0 + j * CEL - P.z[k], e = dx * dx + dz * dz, q = j * NX + i; if (e < perto[q]) { perto[q] = e; quem[q] = k; } }
  }
  const GM = new Float32Array(G.length);
  for (let q = 0; q < G.length; q++) if (quem[q] >= 0) { const e = Math.sqrt(perto[q]), k = quem[q]; G[q] = mistura(P.y[k], G[q], suave(P.meia[k] + 7, P.meia[k] + 46, e)); }
  const chega = (k, lado) => { const m = lado < 0 ? P.esq[k] : P.dir[k]; return m + Math.min(7, .34 * m); }; /* até onde vão as bermas */
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const q = j * NX + i, k = quem[q]; GM[q] = G[q];
    if (k >= 0) { const e = Math.sqrt(perto[q]), lado = (Z0 + j * CEL - P.z[k]) * P.tx[k] - (X0 + i * CEL - P.x[k]) * P.tz[k]; if (e < chega(k, lado) - 1.5) GM[q] -= .9; }
  }
  const altura = (x, z) => { const u = Math.min(NX - 1.001, Math.max(0, (x - X0) / CEL)), v = Math.min(NZ - 1.001, Math.max(0, (z - Z0) / CEL)), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * NX + i; return (G[q] * (1 - a) + G[q + 1] * a) * (1 - b) + (G[q + NX] * (1 - a) + G[q + NX + 1] * a) * b; };

  /* ---------- A pista: inclinação de lado e corretores ---------- */
  const cam = new Float32Array(n), foge = V.foge || {}; /* foge: as curvas em que a pista cai para fora */
  for (let i = 0; i < n; i++) cam[i] = -Math.sign(P.k[i]) * Math.min(.036, Math.abs(P.k[i]) * 1.5);
  P.curvas.forEach(c => { if (foge[c.n]) for (let i = Math.round((c.a - 25) / P.ds); i < (c.b + 25) / P.ds; i++) cam[(i + n) % n] *= foge[c.n]; });
  for (let r = 0; r < 3; r++) { const o = Float32Array.from(cam); for (let i = 0; i < n; i++) { let t = 0; for (let j = -7; j <= 7; j++) t += o[(i + j + n) % n]; cam[i] = t / 15; } }
  P.cam = cam;
  /* Corretores: por dentro das curvas e por fora à saída (nas lentas, também à entrada). */
  const kerb = [new Float32Array(n), new Float32Array(n)];
  const poe = (lado, a, b) => { for (let i = Math.round(a / P.ds); i <= b / P.ds; i++) kerb[lado][((i % n) + n) % n] = 1; };
  P.curvas.forEach(c => { const dentro = c.lado > 0 ? 1 : 0, l = c.b - c.a; poe(dentro, c.a - 8, c.b + 6); poe(1 - dentro, c.b - l * .3, c.b + Math.min(85, 34 + l * .4)); if (!V.semEntrada.includes(c.n)) poe(1 - dentro, c.a - 46, c.a + l * .12); });
  for (const k of kerb) for (let r = 0; r < 2; r++) { const o = Float32Array.from(k); for (let i = 0; i < n; i++) k[i] = (o[(i + n - 1) % n] + o[i] * 2 + o[(i + 1) % n]) / 4; }
  P.kerb = kerb;
  const RELEVO = [[0, 0], [.4, .034], [1.12, .062], [1.34, .012], [1.85, -.03]];
  /* Altura num ponto da berma: e metros para lá da linha branca. */
  function berma(i, lado, e) {
    const sg = lado ? 1 : -1, d = P.meia[i] + e, y0 = P.y[i] + cam[i] * sg * d; let r = 0;
    if (e < 1.85) { let j = 0; while (RELEVO[j + 1][0] < e) j++; r = mistura(RELEVO[j][1], RELEVO[j + 1][1], (e - RELEVO[j][0]) / (RELEVO[j + 1][0] - RELEVO[j][0])); if (r > 0) r *= kerb[lado][i]; return y0 + r; }
    const x = P.x[i] - P.tz[i] * sg * d, z = P.z[i] + P.tx[i] * sg * d; return mistura(y0 - .03 - .012 * Math.min(8, e - 1.85), altura(x, z), suave(2.2, 21, e));
  }
  const pistaY = (i, d) => { const e = Math.abs(d) - P.meia[i]; return e <= 0 ? P.y[i] + cam[i] * d : berma(i, d > 0 ? 1 : 0, e); };

  /* Onde pousa um pneu: o chão tal como está desenhado, que entre dois pontos da berma é uma faixa direita e não a curva exata do terreno. */
  const FORA = [.4, 1.12, 1.34, 1.85, 3.7], RESTO = [.1, .24, .42, .62, .82, 1];
  function chao(i, d) {
    const e = Math.abs(d) - P.meia[i]; if (e <= 1.85) return pistaY(i, d); const lado = d > 0 ? 1 : 0, fim = chega(i, lado ? 1 : -1) - P.meia[i]; let a = 1.85, b = 3.7, j = 0;
    while (e > b && j < RESTO.length) { a = b; b = mistura(3.7, fim, RESTO[j++]); } return mistura(berma(i, lado, a), berma(i, lado, b), Math.min(1, (e - a) / (b - a)));
  }

  /* Anéis: de 4 em 4 m nas retas e de 2 em 2 nas curvas apertadas. */
  const aneis = []; for (let i = 0; i < n;) { aneis.push(i); const m = Math.max(Math.abs(P.k[i]), Math.abs(P.k[(i + 2) % n])); i += i % 2 || m > .011 || i + 2 > n ? 1 : 2; } aneis.push(n);
  const grupo = new T.Group(), mat = material(P, V), atr = (g, nome, a, k, nz) => g.setAttribute(nome, new T.BufferAttribute(a, k, nz));
  const CRUZ = [-1, -.72, -.4, -.12, .12, .4, .72, 1];
  const NV = CRUZ.length + 2 * (FORA.length + RESTO.length), lat = FORA.length + RESTO.length, m = aneis.length, pos = new Float32Array(m * NV * 3), est = new Float32Array(m * NV * 4), ext = new Float32Array(m * NV * 2);
  for (let a = 0; a < m; a++) {
    const s = aneis[a] * P.ds, i = aneis[a] % n;
    for (let v = 0; v < NV; v++) {
      let d, y; const q = a * NV + v;
      if (v >= lat && v < lat + CRUZ.length) { d = CRUZ[v - lat] * P.meia[i]; y = P.y[i] + cam[i] * d; }
      else { const lado = v < lat ? 0 : 1, c = lado ? v - lat - CRUZ.length : lat - 1 - v, fim = chega(i, lado ? 1 : -1) - P.meia[i], e = c < FORA.length ? FORA[c] : mistura(3.7, fim, RESTO[c - FORA.length]); d = (lado ? 1 : -1) * (P.meia[i] + e); y = berma(i, lado, e) - (c === lat - 1 ? .5 : 0); }
      pos[q * 3] = P.x[i] - P.tz[i] * d; pos[q * 3 + 1] = y; pos[q * 3 + 2] = P.z[i] + P.tx[i] * d;
      est[q * 4] = d; est[q * 4 + 1] = s; est[q * 4 + 2] = P.linha[i]; est[q * 4 + 3] = P.meia[i]; ext[q * 2] = P.vi[i]; ext[q * 2 + 1] = kerb[d > 0 ? 1 : 0][i];
    }
  }
  const nor = new Int8Array(m * NV * 4);
  for (let a = 0; a < m; a++) for (let v = 0; v < NV; v++) {
    const q = a * NV + v, f = (a + 1 < m ? a + 1 : 1) * NV + v, t = (a > 0 ? a - 1 : m - 2) * NV + v, e = v > 0 ? q - 1 : q, r = v < NV - 1 ? q + 1 : q;
    const ax = pos[f * 3] - pos[t * 3], ay = pos[f * 3 + 1] - pos[t * 3 + 1], az = pos[f * 3 + 2] - pos[t * 3 + 2], bx = pos[r * 3] - pos[e * 3], by = pos[r * 3 + 1] - pos[e * 3 + 1], bz = pos[r * 3 + 2] - pos[e * 3 + 2];
    let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, g = ny < 0 ? -127 : 127; nor[q * 4] = nx / l * g; nor[q * 4 + 1] = ny / l * g; nor[q * 4 + 2] = nz / l * g;
  }
  const TROCO = 58, relva = [96, 116, 46];
  for (let a0 = 0; a0 < m - 1; a0 += TROCO) {
    const a1 = Math.min(m - 1, a0 + TROCO), nv = (a1 - a0 + 1) * NV, idx = new Uint16Array((a1 - a0) * (NV - 1) * 6), g = new T.BufferGeometry(), c = new Uint8Array(nv * 4); let k = 0;
    for (let q = 0; q < nv; q++) { c.set(relva, q * 4); c[q * 4 + 3] = 255; }
    for (let a = 0; a < a1 - a0; a++) for (let v = 0; v < NV - 1; v++) { const p = a * NV + v, r = p + 1, f = p + NV, d = f + 1; idx[k++] = p; idx[k++] = r; idx[k++] = d; idx[k++] = p; idx[k++] = d; idx[k++] = f; }
    atr(g, "position", pos.slice(a0 * NV * 3, (a1 + 1) * NV * 3), 3); atr(g, "normal", nor.slice(a0 * NV * 4, (a1 + 1) * NV * 4), 4, true); atr(g, "aPista", est.slice(a0 * NV * 4, (a1 + 1) * NV * 4), 4); atr(g, "aMais", ext.slice(a0 * NV * 2, (a1 + 1) * NV * 2), 2); atr(g, "aCor", c, 4, true);
    g.setIndex(new T.BufferAttribute(idx, 1)); const o = new T.Mesh(g, mat); o.renderOrder = 1; grupo.add(o);
  }

  /* ---------- O verde à volta e a grelha do terreno ---------- */
  const verde = new Uint8Array(D.vnx * D.vnz); { let q = 0; D.verde.replace(/([tmen])(\d*)/g, (_, c, k) => { for (let r = +k || 1; r--;) verde[q++] = "ntme".indexOf(c); }); }
  const verdeEm = (x, z) => { const i = Math.floor((x - D.vx0) / D.vcel), j = Math.floor((z - D.vz0) / D.vcel); return i < 0 || j < 0 || i >= D.vnx || j >= D.vnz ? 3 : verde[j * D.vnx + i]; };
  const recinto = solta(D.recinto), dentro = (x, z) => { let r = false; for (let i = 0, j = recinto.length - 1; i < recinto.length; j = i++) { const a = recinto[i], b = recinto[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
  const TOM = V.tons || [[150, 128, 88], [58, 72, 34], [84, 92, 46], [118, 120, 62]], serra = V.serra || (() => [104, 112, 54]); /* nada, árvores, mato, erva; e a cor dos montes ao longe, pela altura. Um quarto número diz quanto daquilo é cidade (0 a 1): o chão pinta-lhe os telhados */
  function tom(x, z, o, q, alto) { /* alto: a altura, se é um monte ao longe */
    let r = 0, g = 0, b = 0, k = 0, m = 0; const longe = alto !== undefined, p = longe ? 0 : 7;
    for (const [a, c] of [[0, 0], [p, p], [-p, p], [p, -p], [-p, -p]]) { const t = longe ? serra(alto, x, z) : dentro(x + a, z + c) ? relva : TOM[verdeEm(x + a, z + c)]; r += t[0]; g += t[1]; b += t[2]; m += t[3] || 0; k++; if (!p) break; }
    o[q] = r / k; o[q + 1] = g / k; o[q + 2] = b / k; o[q + 3] = 255 - (m ? 255 * m / k * suave(V.urbano, V.urbano + 160, Math.sqrt((x - D.cx) * (x - D.cx) + (z - D.cz) * (z - D.cz))) : 0);
  }
  const BL = 38; /* blocos de 38 × 38 quadrados, para só se desenhar o que se vê */
  for (let bj = 0; bj < NZ - 1; bj += BL) for (let bi = 0; bi < NX - 1; bi += BL) {
    const w = Math.min(BL, NX - 1 - bi) + 1, h = Math.min(BL, NZ - 1 - bj) + 1, p = new Float32Array(w * h * 3), no = new Int8Array(w * h * 4), c = new Uint8Array(w * h * 4), id = new Uint16Array((w - 1) * (h - 1) * 6), g = new T.BufferGeometry(); let k = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const gi = bi + i, gj = bj + j, q = gj * NX + gi, v = j * w + i, x = X0 + gi * CEL, z = Z0 + gj * CEL;
      p[v * 3] = x; p[v * 3 + 1] = GM[q]; p[v * 3 + 2] = z; const nx = G[q - (gi > 0 ? 1 : 0)] - G[q + (gi < NX - 1 ? 1 : 0)], nz = G[q - (gj > 0 ? NX : 0)] - G[q + (gj < NZ - 1 ? NX : 0)], l = Math.sqrt(nx * nx + nz * nz + 4 * CEL * CEL);
      no[v * 4] = nx / l * 127; no[v * 4 + 1] = 2 * CEL / l * 127; no[v * 4 + 2] = nz / l * 127; tom(x, z, c, v * 4);
    }
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + w, d = b + 1, e = a + 1; id[k++] = a; id[k++] = b; id[k++] = d; id[k++] = a; id[k++] = d; id[k++] = e; }
    atr(g, "position", p, 3); atr(g, "normal", no, 4, true); atr(g, "aCor", c, 4, true); atr(g, "aPista", fora(w * h), 4); atr(g, "aMais", new Float32Array(w * h * 2), 2); g.setIndex(new T.BufferAttribute(id, 1)); const o = new T.Mesh(g, mat); o.renderOrder = 2; grupo.add(o);
  }
  { /* longe: anéis até aos 24 km, só montes; o primeiro mete-se por baixo da grelha */
    const na = D.na, A = D.aneis.length, L = bytes(D.longe), p = new Float32Array(A * (na + 1) * 3), c = new Uint8Array(A * (na + 1) * 4), id = [], g = new T.BufferGeometry();
    for (let a = 0; a < A; a++) for (let j = 0; j <= na; j++) { const v = a * (na + 1) + j, an = j / na * 2 * Math.PI, f = L[a * na + j % na] / 255; p[v * 3] = D.cx + D.aneis[a] * Math.cos(an); p[v * 3 + 1] = f * f * 900 - (a === 0 ? 16 : a === 1 ? 7 : a === 2 ? 3 : 0); p[v * 3 + 2] = D.cz + D.aneis[a] * Math.sin(an); tom(p[v * 3], p[v * 3 + 2], c, v * 4, f * f * 900); }
    for (let a = 0; a < A - 1; a++) for (let j = 0; j < na; j++) { const v = a * (na + 1) + j, w = v + na + 1; id.push(v, v + 1, w + 1, v, w + 1, w); }
    atr(g, "position", p, 3); atr(g, "aCor", c, 4, true); atr(g, "aPista", fora(p.length / 3), 4); atr(g, "aMais", new Float32Array(p.length / 3 * 2), 2); g.setIndex(id); g.computeVertexNormals(); const o = new T.Mesh(g, mat); o.frustumCulled = false; o.renderOrder = 3; grupo.add(o);
  }
  function fora(k) { const o = new Float32Array(k * 4); for (let i = 0; i < k; i++) o[i * 4] = 999; return o; }
  mat.uniforms.uMapa.value = mapaDoChao(D, V.quadro);
  const longeDe = (x, z) => { const i = Math.round((x - X0) / CEL), j = Math.round((z - Z0) / CEL); return i < 0 || j < 0 || i >= NX || j >= NZ ? 1e9 : Math.sqrt(perto[j * NX + i]); }; /* metros até ao eixo da pista (até uns 80, ou até onde o mapa traz as árvores uma a uma) */
  return { grupo, mat, altura, berma, pistaY, chao, aneis, verde, dentro, chega, perto: longeDe };
}

/* ---------- O mapa do chão, visto de cima: vermelho gravilha, verde asfalto, azul relva ---------- */
function mapaDoChao(MAPA, QUADRO) {
  const E = 1 / .62, w = Math.round(QUADRO.w * E), h = Math.round(QUADRO.h * E), c = document.createElement("canvas"), x = c.getContext("2d"); c.width = w; c.height = h;
  const linha = (g, fecha) => { x.beginPath(); g.forEach((p, i) => x[i ? "lineTo" : "moveTo"]((p[0] - QUADRO.x) * E, (p[1] - QUADRO.z) * E)); if (fecha) x.closePath(); };
  const pinta = (l, cor) => { x.fillStyle = cor; l.forEach(g => { linha(solta(g), true); x.fill(); }); };
  x.fillStyle = "#000"; x.fillRect(0, 0, w, h); pinta([MAPA.recinto], "#000096");
  /* A ordem é a do mapa: dos maiores para os mais pequenos, e a gravilha por cima. */
  pinta(MAPA.parque, "#00ff00"); pinta(MAPA.relva, "#0000ff"); pinta(MAPA.asfalto, "#00ff00"); pinta(MAPA.brita, "#ff0000");
  x.lineJoin = x.lineCap = "round"; x.strokeStyle = "#00ff00";
  for (const g of MAPA.ruas) { x.lineWidth = g[0] * E; linha(solta(g, 1)); x.stroke(); }
  for (const g of MAPA.pistas) { x.lineWidth = Math.max(8, g[0]) * E; linha(solta(g, 1)); x.stroke(); }
  const t = new T.CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = T.ClampToEdgeWrapping || 1001; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; }; return t; /* o desenho já está na placa gráfica: solta-se a memória */
}

function material(P, V) {
  const QUADRO = V.quadro; return new T.ShaderMaterial({
    uniforms: Object.assign({}, U, { uMapa: { value: null }, uMapaT: { value: new T.Vector4(QUADRO.x, QUADRO.z, 1 / QUADRO.w, 1 / QUADRO.h) }, uGuia: { value: new T.Vector4(0, 0, 0, 0) }, uLonga: { value: P.L }, uGrelha: { value: new T.Vector2(P.grelha, P.polo) }, uTinta: { value: V.pintadas === false ? 0 : 1 }, uRelva: { value: new T.Vector3(...(V.relva || [1, 1, 1])) }, uSeca: { value: new T.Vector3(...(V.seca || [.2, .155, .07])) } }),
    vertexShader: /* glsl */`
      attribute vec4 aPista, aCor; attribute vec2 aMais; varying vec3 vP, vN; varying vec4 vS, vC; varying vec2 vM;
      void main() { vP = position; vN = normal; vC = aCor; vS = aPista; vM = aMais; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: LUZ + SOMBRA + /* glsl */`
      uniform sampler2D uMapa; uniform vec4 uMapaT, uGuia; uniform vec2 uGrelha; uniform float uLonga, uVel, uTinta; uniform vec3 uRelva, uSeca; /* uTinta: se as escapatórias de asfalto são pintadas; uRelva e uSeca: a cor da relva e das falhas dela */
      varying vec3 vP, vN; varying vec4 vS, vC; varying vec2 vM;
      float faixa(float x, float a, float b, float w) { return clamp((x - a) / w + .5, 0., 1.) - clamp((x - b) / w + .5, 0., 1.); } /* 1 entre a e b, com a beira do tamanho de um píxel */
      void main() {
        vec3 p = vP; vec2 u = p.xz; float longe = length(cameraPosition - p);
        vec4 n1 = texture2D(uRuido, u * .31), n2 = texture2D(uRuido, u * .043), n3 = texture2D(uRuido, u * .0071);
        float d = vS.x, ad = abs(d), e = ad - vS.w, s = vS.y, wd = fwidth(d) + 1e-4, ws = fwidth(s) + 1e-4, brilho = 0.; vec3 cor;
        float grao = mix(n1.r, .5, smoothstep(30., 160., longe)); if (ad < 900.) grao = mix(grao, texture2D(uRuido, vec2(d * 1.7, s * .035)).r, uVel); /* depressa, o grão do chão estica-se em riscos */
        if (e > -.02) { /* fora da pista */
          vec4 m = vec4(0.); vec2 q = (u - uMapaT.xy) * uMapaT.zw; if (q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.) m = texture2D(uMapa, q);
          float k = .5 + (n1.g - .5) * .5 + (n1.r - .5) * .16, br = smoothstep(k - .13, k + .13, m.r), as = smoothstep(.4, .6, m.g), re = smoothstep(k * .5 - .1, k * .5 + .16, m.b);
          float ex = fwidth(u.x) + fwidth(u.y); vec3 terra = clara(vC.rgb) * (.62 + .76 * n2.g) * (.8 + .4 * n3.b) * (.84 + .32 * grao); terra = mix(terra, vec3(.42, .31, .19), smoothstep(.55, .72, n3.b * .6 + n2.g * .4) * .45); terra *= .8 + .4 * smoothstep(.35, .65, texture2D(uRuido, u * .021).g);
          float tufo = texture2D(uRuido, u * .13).g; vec3 relva = mix(vec3(.036, .056, .016), vec3(.098, .108, .034), n2.g * .5 + n3.g * .2 + tufo * .3) * (.62 + .76 * mix(n1.r, .5, smoothstep(12., 90., longe))) * (.78 + .44 * smoothstep(.3, .7, tufo)); relva = mix(relva * uRelva, uSeca, smoothstep(.5, .66, n3.b * .5 + n2.b * .3 + tufo * .2) * .5);
          if (vC.a < .98) { /* a cidade vista ao longe: quarteirões de telhados com ruas pelo meio, que mais longe ainda ficam na cor média */
            vec2 g = vec2(u.x * .94 + u.y * .342, u.y * .94 - u.x * .342) / vec2(92., 44.), t = fract(g) * vec2(92., 44.) - 7., l = t / vec2(8.5, 18.5), id = floor(g) * 31. + floor(l), f = fract(l); float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453), h2 = fract(h * 57.31);
            vec3 c = h < .42 ? vec3(.36, .15, .085) : h < .66 ? vec3(.3, .29, .27) : h < .82 ? vec3(.56, .54, .5) : h < .92 ? vec3(.2, .12, .09) : vec3(.05, .08, .025); c *= (.75 + .5 * h2) * (f.y < .5 ? 1.1 : .8) * (f.x < .07 ? .4 : 1.); if (min(t.x, t.y) < 0.) c = vec3(.2, .19, .18);
            terra = mix(terra, mix(c, vec3(.28, .205, .155), smoothstep(2.5, 9., ex)) * (.8 + .4 * n3.g), 1. - vC.a);
          }
          vec3 brita = vec3(.47, .37, .245) * (.8 + .4 * grao) * (.9 + .2 * n2.g) * (.93 + .14 * n3.g), pav = vec3(.2, .195, .185) * (.84 + .32 * grao) * (.82 + .36 * n2.g);
          if (ad < 900.) brita *= .95 + .1 * sin(e * 9. + n2.g * 5.) * (1. - smoothstep(20., 60., longe)); /* a gravilha é penteada ao longo da pista */
          cor = mix(terra, relva, re); cor = mix(cor, pav, as); cor = mix(cor, brita, br);
          if (ad < 900.) {
            float asf = as * (1. - br) * uTinta, kb = vM.y; /* tinta verde atrás dos corretores e blocos verdes e brancos nas escapatórias de asfalto */
            float tinta = faixa(e, 1.3, 3.4, wd) * smoothstep(.45, .55, kb); vec3 vde = vec3(.016, .18, .075) * (.8 + .4 * grao);
            float bl = mod(s, 17.); tinta = max(tinta, asf * faixa(e, 1.6, 6.4, wd) * faixa(bl, 0., 11.5, ws)); cor = mix(cor, vde, tinta * .93);
            cor = mix(cor, vec3(.62), asf * faixa(e, 1.6, 6.4, wd) * faixa(bl, 12.4, 16.1, ws) * .9);
            cor = mix(cor, vec3(.016, .18, .075), asf * step(6.4, e) * faixa(mod(e - s * .35, 6.), 0., .5, wd + ws * .35) * .55);
            float zebra = faixa(e, -.02, 1.32, wd) * smoothstep(.4, .5, kb); if (zebra > 0.) { float r = clamp((abs(mod(s, 2.8) - 1.4) - .7) / ws + .5, 0., 1.); cor = mix(cor, mix(vec3(.56, .03, .014), vec3(.66, .64, .59), r) * (.86 + .24 * grao), zebra); brilho = zebra * .1; }
          }
        } else { /* a pista */
          vec4 r1 = texture2D(uRuido, vec2(d * .21, s * .0052)), r2 = texture2D(uRuido, vec2(d * .75, s * .021));
          cor = vec3(.078, .076, .075) * (.76 + .48 * grao) * (.84 + .32 * n2.g) * (.9 + .2 * r1.g);
          float g = d - vS.z; /* borracha ao longo da trajetória */
          float bor = exp(-g * g / 3.4) * (.34 + .3 * r2.g) + (exp(-pow(abs(g - .8), 2.) * 9.) + exp(-pow(abs(g + .8), 2.) * 9.)) * .2 * smoothstep(.35, .75, r2.r); cor *= 1. - bor * .72;
          cor = mix(cor, cor * 1.35, smoothstep(.93, .99, texture2D(uRuido, vec2(d * .035 + .3, s * .0011)).b) * .5);
          float junta = faixa(abs(mod(d + 3.6, 3.6) - 1.8), -.02, .02, wd); cor *= 1. - junta * .25;
          float br = faixa(ad, vS.w - .3, vS.w - .08, wd);
          float sm = s > uLonga * .5 ? s - uLonga : s; /* meta em xadrez; linha de partida e lugares da grelha */
          if (sm > -3. && sm < 3.) { float x = step(.5, fract(d / 1.2)), y = step(.5, fract((sm + 1.2) / 1.2)), c = abs(x - y); float f = faixa(sm, -1.2, 1.2, ws) * step(ad, vS.w - .3); cor = mix(cor, mix(vec3(.03), vec3(.75), mix(c, .5, clamp(max(wd, ws) - .4, 0., 1.))), f); }
          float sg = s - uGrelha.x; sg -= uLonga * floor(sg / uLonga + .5); br = max(br, faixa(sg, 1., 1.4, ws)); /* a linha de partida e, atrás dela, os vinte lugares */
          float t = (-.6 - sg) / 8., j = floor(t), a = fract(t) * 8.; if (j >= 0. && j < 20.) { float l = d - (mod(j, 2.) < .5 ? uGrelha.y : -uGrelha.y), al = abs(l); br = max(br, max(faixa(a, 0., .16, ws) * step(al, 1.35), faixa(a, 0., 1.5, ws) * faixa(al, 1.2, 1.35, wd))); }
          cor = mix(cor, vec3(.74, .735, .72) * (.8 + .3 * grao), br * .94);
          brilho = .05 + bor * .05;
          if (uGuia.w > 0.) { /* a linha de ajuda: verde a fundo, amarela a aliviar, vermelha a travar */
            float f = s - uGuia.x; if (f < -uLonga * .5) f += uLonga; float v = uGuia.y, al = faixa(abs(g), -1., .42, wd) * smoothstep(3., 12., f) * (1. - smoothstep(150., 230., f));
            if (al > 0.) { float q = (v * v - vM.x * vM.x) / (2. * max(f, 6.)); vec3 c = mix(vec3(.02, .62, .16), vec3(.95, .62, .02), smoothstep(5., 17., q)); c = mix(c, vec3(.95, .05, .02), smoothstep(19., 32., q));
              float ch = fract((s + abs(g) * 1.7) / 4.4), cv = mix(faixa(ch, .12, .6, ws / 4.4 + wd * .4), .48, smoothstep(.35, .9, ws / 4.4)); cor = mix(cor, c, al * cv * uGuia.w); }
          }
        }
        vec3 N = normalize(vN); vec2 sc = sombraCarro(p); float so = (1. - sombraGrande(u)) * (1. - sc.x), dif = max(dot(N, uSol), 0.), amb = 1. - max(.45 * sc.x, .8 * sc.y);
        vec3 luz = uCorSol * dif * so + mix(uSolo, uCeu, N.y * .5 + .5) * amb;
        vec3 c = cor * luz;
        if (brilho > 0.) { vec3 V = normalize(p - cameraPosition), R = reflect(V, N); float f = pow(1. - max(dot(-V, N), 0.), 5.); c += ceu(R) * f * brilho * 3. * amb + uCorSol * pow(max(dot(R, uSol), 0.), 24.) * brilho * .5 * so; }
        gl_FragColor = vec4(fim(neblina(c, p)), 1.);
      }`
  });
}
