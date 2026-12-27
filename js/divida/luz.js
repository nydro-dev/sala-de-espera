/* Dívida — a noite: as cores, a luz dos candeeiros (um mapa visto de cima, que ilumina ruas, casas e carros), os faróis de quem joga, a névoa e o céu.
   Todos os materiais do jogo juntam o texto LUZ ao seu. As contas fazem-se em luz linear e só no fim passam a cor de ecrã. */
import * as T from "../vendor/three.js";

export const U = {
  uTempo: { value: 0 }, uLuz: { value: null }, uRel: { value: null }, uLO: { value: new T.Vector4(0, 0, 1, 1) },
  uFP: { value: new T.Vector3() }, uFD: { value: new T.Vector3(1, 0, 0) }, uFL: { value: 1 }, uLua: { value: new T.Vector3(-.46, .62, -.63).normalize() }, uClarao: { value: 0 }
};

export const LUZ = /* glsl */`
uniform float uTempo, uFL, uClarao; uniform sampler2D uLuz, uRel; uniform vec4 uLO; uniform vec3 uFP, uFD, uLua;
vec3 clara(vec3 c) { return c * c * (.3 + .7 * c); }
/* a luz dos candeeiros num sítio; alt é a altura acima do chão */
vec3 lampada(vec2 p) { vec3 l = texture2D(uLuz, (p - uLO.xy) * uLO.zw).rgb; return l * l; }
vec3 candeeiros(vec3 p, float alt) { return lampada(p.xz) * 1.5 * (1. - smoothstep(2.5, 8.5, alt)); }
vec3 farois(vec3 p, vec3 n) { vec3 d = p - uFP; float q = length(d); d /= max(q, .01); float c = dot(d, uFD), f = smoothstep(.86, .985, c) + .22 * smoothstep(.5, .95, c); return vec3(1., .90, .70) * f * uFL * 9.5 / (1. + q * q * .0060) * (.30 + .70 * max(dot(n, -d), 0.)) * smoothstep(.4, 2.5, q); }
vec3 noite(vec3 n) { return vec3(.0125, .019, .038) * (.62 + .38 * n.y) + vec3(.024, .034, .058) * max(dot(n, uLua), 0.) + uClarao * vec3(.5, .55, .7); }
/* o céu: azul quase preto, com o clarão alaranjado das vilas do vale rente ao horizonte */
vec3 ceuBase(vec3 d) { float h = max(d.y, 0.); return mix(vec3(.026, .021, .024), vec3(.0035, .0055, .0145), 1. - exp(-h * 5.5)) + vec3(.030, .0145, .006) * exp(-h * 13.) * (.6 + .4 * d.x); }
vec3 neblina(vec3 c, vec3 p) { vec3 d = p - cameraPosition; float q = length(d); d /= max(q, .01); return mix(c, ceuBase(vec3(d.x, max(d.y, .012), d.z)), 1. - exp(-pow(q * .0021, 1.7))); }
vec3 revela(vec3 c) { c = c * 3.2; c = c * (1. + c * .10) / (1. + c); c = pow(min(c, 1.), vec3(.4545)); return mix(c, c * c * (3. - 2. * c), .45); }
`;

/* Relevo: ruído suave que se repete sem costuras, quatro tamanhos nos quatro canais. */
export function relevo() {
  const N = 256, d = new Uint8Array(N * N * 4); let s = 9173; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) { const o = new Float32Array(N * N); let a = 1, soma = 0; for (let g = [8, 16, 32, 64][c], k = 0; k < 3 && g <= 256; k++, g *= 2, a *= .5) { const v = Float32Array.from({ length: g * g }, R), e = N / g; soma += a; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / e, w = y / e, i = Math.floor(u), j = Math.floor(w); let f = u - i, h = w - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); const q = (a, b) => v[(j + b) % g * g + (i + a) % g]; o[y * N + x] += a * ((q(0, 0) * (1 - f) + q(1, 0) * f) * (1 - h) + (q(0, 1) * (1 - f) + q(1, 1) * f) * h); } } for (let i = 0; i < N * N; i++) d[i * 4 + c] = o[i] / soma * 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* O mapa de luz: cada candeeiro é uma mancha, mais branca nas estradas principais. */
export function mapaDeLuz(M, candeeiros) {
  const W = (M.NX - 1) * M.P, Hh = (M.NZ - 1) * M.P, N = 2048, cv = document.createElement("canvas"), x = cv.getContext("2d"); cv.width = cv.height = N; x.fillStyle = "#000"; x.fillRect(0, 0, N, N); x.globalCompositeOperation = "lighter";
  const kx = N / W, kz = N / Hh, faz = (c, r) => { const q = document.createElement("canvas"), g = q.getContext("2d"); q.width = q.height = 64; const a = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [t, v] of [[0, 1], [.12, .93], [.3, .62], [.55, .30], [.8, .09], [1, 0]]) a.addColorStop(t, `rgba(${c},${v})`); g.fillStyle = a; g.fillRect(0, 0, 64, 64); return { q, r }; };
  const T2 = [faz("188,196,220", 25), faz("236,168,84", 21)]; for (const c of candeeiros) { const { q, r } = T2[c.cor]; x.drawImage(q, (c.x - M.x0 - r) * kx, (c.z - M.z0 - r) * kz, 2 * r * kx, 2 * r * kz); }
  const t = new T.CanvasTexture(cv); t.flipY = false; t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.generateMipmaps = false; U.uLO.value.set(M.x0, M.z0, 1 / W, 1 / Hh); return t;
}

export const material = (vert, frag, o) => new T.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: vert, fragmentShader: LUZ + frag }, o));

export function ceu() {
  const m = material(`varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`, `varying vec3 vD;
    float grao(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() { vec3 d = normalize(vD), c = ceuBase(d); float h = max(d.y, .0);
      vec2 q = d.xz / (h + .16); float n = texture2D(uRel, q * .045 + uTempo * .0006).r * .6 + texture2D(uRel, q * .11 - uTempo * .0004).g * .4, nu = smoothstep(.46, .70, n) * smoothstep(.02, .22, h);
      float lu = dot(d, uLua); vec2 e = floor(d.xz / (h + .4) * 130.), f = fract(d.xz / (h + .4) * 130.) - .5; float s = grao(e); c += vec3(.7, .8, 1.) * step(.988, s) * smoothstep(.30, .0, length(f)) * (s - .985) * 60. * smoothstep(.08, .4, h) * (1. - nu);
      c += vec3(.9, .92, .86) * smoothstep(.99955, .99972, lu) * (.75 + .4 * texture2D(uRel, d.xy * 3.).g) * (1. - nu * .9) + vec3(.10, .12, .16) * pow(max(lu, 0.), 90.) * (1. - nu * .5) + vec3(.03, .036, .05) * pow(max(lu, 0.), 8.);
      c = mix(c, vec3(.013, .0135, .019) + vec3(.07, .08, .10) * pow(max(lu, 0.), 14.) + vec3(.02, .012, .006) * (1. - h), nu * .8) + uClarao * .3 * nu; gl_FragColor = vec4(revela(c), 1.); }`, { depthWrite: false, side: T.BackSide });
  const o = new T.Mesh(new T.SphereGeometry(10, 24, 16), m); o.frustumCulled = false; o.renderOrder = -5; return o;
}

/* Uma malha a crescer: posição, normal, cor com o número do material, e quatro números à escolha (aU). */
export class Malha {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  get k() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, c, m, a = 0, b = 0, d = 0, e = 0) { this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.c.push(c[0], c[1], c[2], m); this.u.push(a, b, d, e); }
  /* quatro cantos, à volta; a normal sai deles */
  quad(a, b, c, d, cor, m, u) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let x = e[1] * f[2] - e[2] * f[1], y = e[2] * f[0] - e[0] * f[2], z = e[0] * f[1] - e[1] * f[0]; const l = Math.hypot(x, y, z) || 1, k = this.k; x /= l; y /= l; z /= l; [a, b, c, d].forEach((q, i) => { const w = u ? u[i] : []; this.v(q[0], q[1], q[2], x, y, z, cor, m, w[0], w[1], w[2], w[3]); }); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  tri(a, b, c, cor, m, u) { this.quad(a, b, c, c, cor, m, u && [...u, u[2]]); this.i.length -= 3; }
  caixa(x, y, z, sx, sy, sz, cor, m, h = 0) { const c = Math.cos(h), s = Math.sin(h), P = (i, j, k) => [x + (i * sx * c - k * sz * s) / 2, y + j * sy / 2, z + (i * sx * s + k * sz * c) / 2], q = (...l) => this.quad(...l.map(t => P(...t)), cor, m); q([1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]); q([-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]); q([-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]); q([-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]); q([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]); q([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]); }
  /* um tubo pelos pontos dados, com um raio em cada um, fechado nas pontas; cada anel roda o mínimo em relação ao anterior, para não torcer. ax achata-o ou alonga-o em x */
  tubo(P, r, N, cor, m, ax = 1) {
    const k = this.k, n = P.length; let u = null; for (let a = 0; a < n; a++) { const p = P[a], e = P[Math.max(0, a - 1)], f = P[Math.min(n - 1, a + 1)]; let t = [f[0] - e[0], f[1] - e[1], f[2] - e[2]]; const l = Math.hypot(...t) || 1; t = t.map(v => v / l); if (!u) u = Math.abs(t[2]) > .9 ? [1, 0, 0] : [0, 0, 1]; const pr = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = u.map((v, i) => v - t[i] * pr); const w = Math.hypot(...u) || 1; u = u.map(v => v / w); const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]; for (let j = 0; j <= N; j++) { const q = j / N * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), d = [0, 1, 2].map(i => u[i] * c + v[i] * s), nx = d[0] / ax, nl = Math.hypot(nx, d[1], d[2]) || 1; this.v(p[0] + d[0] * r[a] * ax, p[1] + d[1] * r[a], p[2] + d[2] * r[a], nx / nl, d[1] / nl, d[2] / nl, cor, m, j / N, a); } }
    for (let a = 0; a < n - 1; a++) for (let j = 0; j < N; j++) { const g = k + a * (N + 1) + j; this.i.push(g, g + 1, g + N + 1, g + 1, g + N + 2, g + N + 1); }
    for (const a of [0, n - 1]) { const p = P[a], q = P[a ? n - 2 : 1], t = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], l = Math.hypot(...t) || 1, c = this.k; if (r[a] < .004) continue; this.v(p[0], p[1], p[2], t[0] / l, t[1] / l, t[2] / l, cor, m); for (let j = 0; j <= N; j++) { const b = (k + a * (N + 1) + j) * 3; this.v(this.p[b], this.p[b + 1], this.p[b + 2], t[0] / l, t[1] / l, t[2] / l, cor, m); } for (let j = 1; j <= N; j++) if (a) this.i.push(c, c + j, c + j + 1); else this.i.push(c, c + j + 1, c + j); }
  }
  /* o mesmo, a passar suavemente pelos pontos: braços, pernas, troncos e cabeças */
  cano(P, r, N, cor, m, ax = 1, V = 4) { const n = P.length, Q = [], R = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); for (let i = 0; i < n - 1; i++) for (let j = 0; j < V + (i === n - 2); j++) { const t = j / V, a = Math.max(0, i - 1), d = Math.min(n - 1, i + 2); Q.push([0, 1, 2].map(e => cr(P[a][e], P[i][e], P[i + 1][e], P[d][e], t))); R.push(Math.max(.002, cr(r[a], r[i], r[i + 1], r[d], t))); } this.tubo(Q, R, N, cor, m, ax); }
  geo() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("aN", new T.BufferAttribute(Int8Array.from(this.n, Math.round), 4, true)); g.setAttribute("aC", new T.BufferAttribute(Uint8Array.from(this.c, Math.round), 4)); g.setAttribute("aU", new T.BufferAttribute(new Float32Array(this.u), 4)); g.setIndex(new T.BufferAttribute(this.k > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g; }
}
