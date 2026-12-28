/* Dívida — a terra em números: relevo, azulejos do chão, chão de longe e montes. Só contas: corre no obreiro e na página. */
export const AZ = 128, TJ = 64; // lado dos azulejos do chão e dos tijolos das casas, em metros
export const MESA = 32; // os azulejos e tijolos contam-se a partir de -32

/* ---------- Ler os ficheiros ---------- */
/* "DLP1": índice em JSON e bocados a seguir */
export function abre(b) { const d = new DataView(b), n = d.getUint32(4, true), ix = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), o = 8 + n; return { bytes: k => new Uint8Array(b, o + ix[k][0], ix[k][1]), json: k => JSON.parse(new TextDecoder().decode(new Uint8Array(b, o + ix[k][0], ix[k][1]))), tem: k => k in ix, nomes: Object.keys(ix) }; }
/* colunas de 16 bits: bytes de baixo, bytes de cima, diferenças em zigue-zague */
function le16(u, o, n, f) { let v = 0; for (let i = 0; i < n; i++) { const z = u[o + i] | u[o + n + i] << 8; v += z >>> 1 ^ -(z & 1); f(i, v & 65535); } }

/* Altura do chão: grelha regular lida com uma curva quadrática (a mesma de quem fez os azulejos, para tudo assentar). */
export function relevo(u, j) {
  const H = new Float32Array(j.n), { x0, z0, p, nx, nz } = j; le16(u, 0, j.n, (i, v) => { H[i] = v / 50; });
  const altura = (x, z) => {
    let s = (x - x0) / p, t = (z - z0) / p; s = s < .51 ? .51 : s > nx - 1.51 ? nx - 1.51 : s; t = t < .51 ? .51 : t > nz - 1.51 ? nz - 1.51 : t; const i = Math.floor(s + .5), k = Math.floor(t + .5), a = s - i, b = t - k;
    const a0 = .5 * (.5 - a) * (.5 - a), a1 = .75 - a * a, a2 = .5 * (.5 + a) * (.5 + a), b0 = .5 * (.5 - b) * (.5 - b), b1 = .75 - b * b, b2 = .5 * (.5 + b) * (.5 + b), q = (k - 1) * nx + i - 1, r = q + nx, w = r + nx;
    return b0 * (a0 * H[q] + a1 * H[q + 1] + a2 * H[q + 2]) + b1 * (a0 * H[r] + a1 * H[r + 1] + a2 * H[r + 2]) + b2 * (a0 * H[w] + a1 * H[w + 1] + a2 * H[w + 2]);
  }; altura.H = H; return altura;
}

/* Árvores: { n, x, z, y, h, r, e } em colunas (e: espécie, +128 se só serve de retrato ao longe) */
export function arvores(u, n) { const x = new Float32Array(n), z = new Float32Array(n), y = new Float32Array(n), s = v => (v << 16 >> 16); le16(u, 0, n, (i, v) => { x[i] = s(v) * .15; }); le16(u, 2 * n, n, (i, v) => { z[i] = s(v) * .15; }); le16(u, 4 * n, n, (i, v) => { y[i] = s(v) / 10; }); return { n, x, z, y, h: u.slice(6 * n, 7 * n), r: u.slice(7 * n, 8 * n), e: u.slice(8 * n, 9 * n) }; }

/* ---------- Carros e pessoas ---------- */
/* Cada peça traz as colunas em diferenças, com os bytes de baixo e de cima à parte. Colunas: nome, bits, quantas vêm, quantas ficam, se é de 0 a 1. */
const FEITIO = { carro: [["position", 16, 3, 4], ["uv", 16, 2, 2], ["normal", 16, 3, 4, true], ["aCor", 8, 4, 4, true], ["aMat", 8, 4, 4]], gente: [["position", 16, 3, 4], ["normal", 8, 3, 4, true], ["aCor", 8, 4, 4, true], ["aMat", 8, 4, 4], ["aOsso", 8, 4, 4], ["aPeso", 8, 4, 4, true]] };
/* u: bytes do pacote; q: { nv, ni }; o: onde começa. Devolve { atr, i, o: onde acaba } */
export function peca(u, o, { nv, ni }, tipo) {
  const atr = {}; for (const [nome, bits, vem, fica, norma] of FEITIO[tipo]) { const com = nome === "position" || nome === "normal" || nome === "uv", a = bits === 16 ? new Int16Array(nv * fica) : com ? new Int8Array(nv * fica) : new Uint8Array(nv * fica); for (let c = 0; c < vem; c++) if (bits === 16) { le16(u, o, nv, (i, v) => { a[i * fica + c] = v; }); o += 2 * nv; } else { let v = 0; for (let i = 0; i < nv; i++) a[i * fica + c] = v = v + u[o + i] & 255; o += nv; } atr[nome] = [a, fica, !!norma]; }
  const grande = nv > 65535, I = grande ? new Uint32Array(ni) : new Uint16Array(ni); let topo = 0; for (let i = 0; i < ni; i++) { const e = topo - (u[o + i] | u[o + ni + i] << 8 | (grande ? u[o + 2 * ni + i] << 16 : 0)); I[i] = e; if (e >= topo) topo = e + 1; } return { atr, i: I, o: o + ni * (grande ? 3 : 2) };
}

/* ---------- Azulejos do chão ---------- */
/* Índice do ficheiro "DCH1": por azulejo o canto, quantos pontos e índices, a altura de base e onde começa. */
export function azulejos(b) { const d = new DataView(b), n = d.getUint32(4, true), M = new Map(); let o = 8 + n * 16; for (let i = 0; i < n; i++) { const k = 8 + i * 16, ix = d.getInt16(k, true), iz = d.getInt16(k + 2, true), nv = d.getUint32(k + 4, true), ni = d.getUint32(k + 8, true); M.set(ix + "," + iz, { ix, iz, nv, ni, y0: d.getFloat32(k + 12, true), o }); o += nv * 10 + ni * 2; } return M; }
/* Um azulejo pronto para a placa: 20 bytes por ponto (x, y, z reais; classe, distância à borda, face; normal) e a folha das classes de meio em meio metro. */
export function azulejo(b, a) {
  const u = new Uint8Array(b), { nv, ni, ix, iz, y0 } = a, buf = new ArrayBuffer(nv * 20), F = new Float32Array(buf), B = new Int8Array(buf); let o = a.o, x0 = 1e9, x1 = -1e9, ya = 1e9, yb = -1e9, z0 = 1e9, z1 = -1e9;
  le16(u, o, nv, (i, v) => { const x = (v - 8192) / 256 + ix * AZ; F[i * 5] = x; if (x < x0) x0 = x; if (x > x1) x1 = x; }); o += 2 * nv; le16(u, o, nv, (i, v) => { const y = y0 + v / 256; F[i * 5 + 1] = y; if (y < ya) ya = y; if (y > yb) yb = y; }); o += 2 * nv; le16(u, o, nv, (i, v) => { const z = (v - 8192) / 256 + iz * AZ; F[i * 5 + 2] = z; if (z < z0) z0 = z; if (z > z1) z1 = z; }); o += 2 * nv;
  let v = 0; for (let i = 0; i < nv; i++) { v = v + u[o + i] & 255; const q = i * 20 + 12; B[q] = v & 63; B[q + 2] = v & 64 ? 2 : v & 128 ? 1 : 0; } o += nv; v = 0; for (let i = 0; i < nv; i++) { v = v + u[o + i] & 255; B[i * 20 + 13] = v; } o += nv;
  let w = 0; v = 0; for (let i = 0; i < nv; i++) { v = v + u[o + i] & 255; w = w + u[o + nv + i] & 255; const q = i * 20 + 16, nx = v << 24 >> 24, nz = w << 24 >> 24; B[q] = nx; B[q + 2] = nz; B[q + 1] = Math.round(Math.sqrt(Math.max(0, 16129 - nx * nx - nz * nz))); } o += 2 * nv;
  const I = new Uint16Array(ni); let topo = 0; for (let i = 0; i < ni; i++) { const e = topo - (u[o + i] | u[o + ni + i] << 8); I[i] = e; if (e >= topo) topo = e + 1; }
  /* folha das classes: para plantar erva e saber o que se pisa */
  const N = 256, C = new Uint8Array(N * N).fill(255); for (let t = 0; t < ni; t += 3) { const p = I[t], q = I[t + 1], r = I[t + 2]; if (B[p * 20 + 14]) continue; const k = B[p * 20 + 12], ax = (F[p * 5] - ix * AZ) * 2 - .5, az = (F[p * 5 + 2] - iz * AZ) * 2 - .5, bx = (F[q * 5] - ix * AZ) * 2 - .5, bz = (F[q * 5 + 2] - iz * AZ) * 2 - .5, cx = (F[r * 5] - ix * AZ) * 2 - .5, cz = (F[r * 5 + 2] - iz * AZ) * 2 - .5, D = (bx - ax) * (cz - az) - (bz - az) * (cx - ax); if (Math.abs(D) < 1e-6) continue; const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), i1 = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx))), j0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), j1 = Math.min(N - 1, Math.floor(Math.max(az, bz, cz)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const s = ((i - ax) * (cz - az) - (j - az) * (cx - ax)) / D, h = ((bx - ax) * (j - az) - (bz - az) * (i - ax)) / D; if (s >= -1e-3 && h >= -1e-3 && s + h <= 1.001) C[j * N + i] = k; } }
  return { ix, iz, v: buf, i: I, c: C, caixa: [x0, ya, z0, x1, yb, z1] };
}

/* ---------- O chão de longe e os montes ---------- */
/* De 16 em 16 m, com os pontos de cada azulejo à parte, para um azulejo inteiro poder desaparecer quando o de perto chega. */
export function chaoLonge(R, altura) {
  const P = 16, x0 = Math.ceil(R[0] / P) * P, x1 = Math.floor(R[2] / P) * P, z0 = Math.ceil(R[1] / P) * P, z1 = Math.floor(R[3] / P) * P, p = [], n = [], t = [], I = [], L = [], partes = []; let nv = 0, de = "";
  for (let iz = Math.floor(z0 / AZ); iz * AZ < z1; iz++) for (let ix = Math.floor(x0 / AZ); ix * AZ < x1; ix++) L.push([ix, iz, (iz >> 3) * 64 + (ix >> 3)]); L.sort((a, b) => a[2] - b[2]);
  /* os índices vão por quarteirões de 8 × 8 azulejos, para a placa só tratar dos que se veem */
  for (const [ix, iz, q] of L) { if (q !== de) { de = q; partes.push([I.length, 0]); } const a = Math.max(x0, ix * AZ), b = Math.min(x1, (ix + 1) * AZ), c = Math.max(z0, iz * AZ), d = Math.min(z1, (iz + 1) * AZ), nx = (b - a) / P, nz = (d - c) / P;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = a + i * P, z = c + j * P, gx = (altura(x - 4, z) - altura(x + 4, z)) / 8, gz = (altura(x, z - 4) - altura(x, z + 4)) / 8, l = Math.hypot(gx, 1, gz); p.push(x, altura(x, z) - .03, z); n.push(gx / l * 127, 127 / l, gz / l * 127, 0); t.push(ix + MESA, iz + MESA); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = nv + j * (nx + 1) + i; I.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); } nv += (nx + 1) * (nz + 1); partes[partes.length - 1][1] = I.length - partes[partes.length - 1][0]; }
  return { partes, atr: { position: [new Float32Array(p), 3], normal: [new Int8Array(n), 4, true], aTij: [new Uint8Array(t), 2] }, i: new Uint32Array(I) };
}
export function montes(u, j, R) {
  const { n, p, x0, z0, h0 } = j, P = new Float32Array(n * n * 3), N = new Int8Array(n * n * 4), U = new Float32Array(n * n * 2), I = []; le16(u, 0, n * n, (i, v) => { P[i * 3 + 1] = h0 + v / 10; });
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const i = b * n + a, x = x0 + a * p, z = z0 + b * p, Y = (k, l) => P[(Math.min(n - 1, Math.max(0, b + l)) * n + Math.min(n - 1, Math.max(0, a + k))) * 3 + 1], gx = (Y(-1, 0) - Y(1, 0)) / (2 * p), gz = (Y(0, -1) - Y(0, 1)) / (2 * p), l = Math.hypot(gx, 1, gz); P[i * 3] = x; P[i * 3 + 2] = z; N.set([gx / l * 127, 127 / l, gz / l * 127, 0], i * 4); U[i * 2] = j.u[0] + j.u[1] * x + j.u[2] * z; U[i * 2 + 1] = j.v[0] + j.v[1] * x + j.v[2] * z;
    if (a < n - 1 && b < n - 1) { const cx = x + p / 2, cz = z + p / 2; if (cx > R[0] + 130 && cx < R[2] - 130 && cz > R[1] + 130 && cz < R[3] - 130) continue; I.push(i, i + n, i + 1, i + 1, i + n, i + n + 1); } }
  return { atr: { position: [P, 3], normal: [N, 4, true], uv: [U, 2] }, i: new Uint32Array(I) };
}
