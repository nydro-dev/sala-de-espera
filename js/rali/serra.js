/* Rali — a serra: a estrada, os taludes, os muros, as árvores, as aldeias e as pessoas de um troço, feitos a partir dele com um sorteio
   que é sempre o mesmo. Divide-se em bocados de 80 m ao longo da estrada, para só se desenhar o que está perto.
   Tudo o que trava o carro está no limite que a física conhece (esq e dir): o que se vê é onde se bate. */
import * as T from "../vendor/three.js";
import { U, NOITE, copias } from "./noite.js";

const lim = (v, a, b) => v < a ? a : v > b ? b : v, mist = (a, b, t) => a + (b - a) * t, suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const LISO = 0, CASCA = 1, XISTO = 2, MUSGO = 3, GRANITO = 4, CAL = 5, TELHA = 6, LUZ = 7, REFLETOR = 8, LETRAS = 9, METAL = 10, NEVE = 11, JANELA = 12, SETA = 13, FITA = 14;
const BOCADO = 80;

/* ---------- Materiais ---------- */
const VERT = /* glsl */`
attribute vec3 aN; attribute vec4 aC; attribute vec2 aU;
#ifdef COPIA
attribute vec4 iP, iR;
#endif
uniform float uTempo; varying vec3 vP, vN; varying vec4 vC; varying vec2 vU;
void main() {
  vec3 p = position, n = aN; vC = aC; vU = aU;
  #ifdef COPIA
    #ifdef GENTE
      float salta = sin(uTempo * (5. + iR.w * 4.) + iR.w * 60.); p.y += max(salta, 0.) * .10; p.xz += vec2(0., sin(uTempo * 7. + iR.w * 30.) * .16) * aU.x; p.y += aU.x * (.10 * salta - .55 * step(iR.w, .35));
      if (aC.a < .5 / 255.) vC.rgb = .5 + .5 * cos(vec3(0., 2.1, 4.2) + iR.w * 41.);
    #endif
    p.y *= iR.z; p *= iP.w; p = vec3(p.x * iR.x - p.z * iR.y, p.y, p.x * iR.y + p.z * iR.x) + iP.xyz; n = vec3(n.x * iR.x - n.z * iR.y, n.y, n.x * iR.y + n.z * iR.x);
    #ifndef GENTE
      vC.rgb *= .75 + iR.w * .5;
    #endif
  #endif
  vP = p; vN = n; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const COISAS = NOITE + /* glsl */`
uniform sampler2D uLetras; varying vec3 vP, vN; varying vec4 vC; varying vec2 vU;
vec2 plano(vec3 p, vec3 n) { return abs(n.y) > .7 ? p.xz : vec2(abs(n.x) > abs(n.z) ? p.z : p.x, p.y); }
/* paredes de pedra solta: fiadas desencontradas; devolve a altura da pedra (0 na junta) e um acaso por pedra */
vec2 pedras(vec2 u, vec2 t) { u /= t; float l = floor(u.y); u.x += fract(sin(l * 12.7) * 43.7) * 3.; u.x *= .75 + .5 * fract(sin(l * 7.3) * 91.7); vec2 c = vec2(floor(u.x), l), f = fract(u); float a = min(min(f.x, 1. - f.x) * t.x, min(f.y, 1. - f.y) * t.y) / t.y; return vec2(smoothstep(.02, .22, a), fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5)); }
void main() {
  int m = int(vC.a * 255. + .5); vec3 n = normalize(vN), a = clara(vC.rgb), c; vec2 u = plano(vP, n); float luzinha = 0., dist = length(vP - cameraPosition);
  if (m == ${LUZ}) { gl_FragColor = vec4(fim(mix(a * 3.2, uCorNev, 1. - exp(-dist * uNev * .6))), 1.); return; }
  if (m == ${CASCA}) { vec4 r = texture2D(uRel, vec2(atan(vN.z, vN.x) * .55 + vP.x * .11, vP.y * .16)); a *= .45 + 1.1 * r.b; n = normalize(n + vec3((r.r - .5) * .9, 0., (r.r - .5) * .7)); }
  else if (m == ${XISTO} || m == ${MUSGO}) { vec2 q = pedras(u, m == ${XISTO} ? vec2(.52, .13) : vec2(.62, .34)); vec4 r = texture2D(uRel, u * .35); a *= (.45 + .75 * q.y) * mix(.22, 1., q.x) * (.7 + .6 * r.b); n = normalize(n + (r.rgb - .5) * .5); if (m == ${MUSGO}) a = mix(a, vec3(.035, .075, .018) * (.6 + r.b), smoothstep(.42, .62, r.a + n.y * .3)); }
  else if (m == ${GRANITO}) { vec4 r = texture2D(uRel, u * .16), s = texture2D(uRel, u * .9); a *= .55 + .5 * r.b + .35 * s.b; n = normalize(n + vec3(r.r - .5, r.g - .5, s.r - .5) * .9); a = mix(a, vec3(.13, .14, .05), smoothstep(.56, .68, r.a) * .5); }
  else if (m == ${CAL}) { vec4 r = texture2D(uRel, u * .12); a *= .72 + .42 * r.a - .12 * smoothstep(.45, .6, r.b); }
  else if (m == ${TELHA}) { vec2 q = pedras(vec2(vP.x + vP.z, vP.y * 1.6), vec2(.4, .22)); a *= (.5 + .7 * q.y) * mix(.4, 1., q.x); }
  else if (m == ${NEVE}) { vec4 r = texture2D(uRel, vP.xz * .1); n = normalize(n + vec3(r.r - .5, 0., r.g - .5) * .5); }
  else if (m == ${LETRAS}) { vec4 t = texture2D(uLetras, vU); a = clara(t.rgb); luzinha = .25; }
  else if (m == ${SETA}) { float s = fract(vU.x * 2. - abs(vU.y - .5) * 1.1); a = s < .5 ? vec3(.75, .72, .66) : vec3(.42, .015, .01); luzinha = 1.; }
  else if (m == ${FITA}) { a = fract((vU.x + vU.y * .06) * 1.6) < .5 ? vec3(.75) : vec3(.55, .02, .02); luzinha = .15; }
  vec3 l = luz(vP, n);
  if (m == ${METAL}) { vec3 v = normalize(cameraPosition - vP), r = reflect(-v, n); l += uCorLua * 5. * pow(max(dot(r, uLua), 0.), 24.) + vec3(feixe(vP)) * .35 * pow(max(dot(v, n) * .5 + .5, 0.), 6.); }
  c = a * l;
  if (m == ${REFLETOR}) luzinha = 1.6; if (luzinha > 0.) c += a * devolve(vP) * luzinha * smoothstep(-.05, .3, dot(n, normalize(cameraPosition - vP)));
  if (m == ${JANELA}) { vec2 f = abs(fract(vU * vec2(2., 2.)) - .5); float g = step(f.x, .43) * step(f.y, .43); c = a * (1.5 + .5 * sin(vP.x)) * (.25 + .75 * g) * (.75 + .25 * vU.y) + c * .1; }
  gl_FragColor = vec4(fim(nevoa(c, vP)), 1.);
}`;
/* Folhagem: cartões recortados. A luz não olha para onde o cartão está virado, senão ligavam e desligavam ao passar. */
const FOLHAGEM = NOITE + /* glsl */`
uniform sampler2D uFolhas; varying vec3 vP, vN; varying vec4 vC; varying vec2 vU;
void main() {
  vec4 t = texture2D(uFolhas, vU); float dist = length(vP - cameraPosition); if (t.a < mix(.42, .16, smoothstep(12., 90., dist))) discard;
  vec3 a = clara(t.rgb / max(t.a, .3)) * clara(vC.rgb) * 3.4; a = mix(vec3(dot(a, vec3(.3, .6, .1))), a, .78); vec3 l = luz(vP, normalize(vN)); l += COR_FAROL * feixe(vP) * .20; l = l / (1. + dot(l, vec3(.09)));
  gl_FragColor = vec4(fim(nevoa(a * l, vP)), 1.);
}`;
/* O chão. aS: metro da estrada, distância ao meio dela, meia largura e tipo (0 terra, 1 asfalto, 3 mato, 4 água); fora da estrada só conta o mato. */
const CHAO_V = `attribute vec3 aN; attribute vec4 aS; varying vec3 vP, vN; varying vec4 vS; void main() { vP = position; vN = aN; vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const CHAO_F = NOITE + /* glsl */`
uniform vec3 uTerraA, uTerraB, uMatoA, uMatoB; uniform float uNeve; varying vec3 vP, vN; varying vec4 vS;
void main() {
  vec2 x = vP.xz; vec4 g = texture2D(uRel, x * .035), r = texture2D(uRel, x * .23), f = texture2D(uRel, x * .83 + .3); vec3 n = normalize(vN); float q = abs(vS.y) - vS.z, dist = length(vP - cameraPosition), perto = (1. - smoothstep(5., 42., dist)) / (1. + .10 * length(vP - uFP));
  /* mato: erva seca, terra e pedra, conforme as manchas e a inclinação */
  vec3 mato = mix(uMatoA, uMatoB, smoothstep(.38, .62, g.a + (r.a - .5) * .5)) * (.45 + .9 * r.b); mato = mix(mato, uTerraB * (.6 + .8 * f.b), (1. - smoothstep(.62, .86, n.y))); mato = mix(mato, vec3(.62, .68, .80), uNeve * smoothstep(.52, .60, g.a * .7 + r.a * .3) * smoothstep(.6, .85, n.y));
  vec3 nm = normalize(n + vec3((r.r - .5) * .8 + (f.r - .5) * .5, 0., (r.g - .5) * .8 + (f.g - .5) * .5) * (.25 + .75 * perto)); vec3 c = mato, nf = nm; float brilho = 0.;
  if (q < 1.6 && vS.w < 9.) {
    float beira = q + (r.a - .5) * .9 + (f.b - .4) * .35;
    /* terra: dois rilheiros lisos onde passam as rodas, brita solta ao meio e nas beiras */
    float trilho = exp(-pow((abs(vS.y + sin(vS.x * .045) * .35) - .82) / .36, 2.)), solta = 1. - trilho * .75; vec3 t = mix(uTerraB, uTerraA, smoothstep(.2, .75, r.a * .5 + f.b * .55)) * (.60 + .75 * f.b * solta + .18 * trilho); t *= .82 + .4 * g.a;
    vec3 nt = normalize(n + vec3((f.r - .5) * 1.5 + (r.r - .5) * .9, 0., (f.g - .5) * 1.5 + (r.g - .5) * .9) * (.18 + .55 * solta) * (.12 + .88 * perto));
    float asf = vS.w > .5 && vS.w < 1.5 ? 1. : 0.;
    if (asf > .5) { /* asfalto molhado: escuro, remendado, com poças que espelham os candeeiros e a lua */
      float rem = smoothstep(.54, .56, g.a); t = mix(vec3(.050, .052, .058), vec3(.030, .031, .035), rem) * (.7 + .7 * f.b); nt = normalize(n + vec3(f.r - .5, 0., f.g - .5) * .28); brilho = .35 + .65 * smoothstep(.50, .62, r.a * .6 + g.a * .4); nt = normalize(mix(nt, n, brilho * .8));
      float risca = (1. - smoothstep(.06, .09, abs(abs(vS.y) - vS.z + .22))); t = mix(t, vec3(.42, .42, .40) * (.5 + .6 * f.b), risca * step(.34, r.b + .1)); beira = q + .1 + (r.a - .5) * .3;
    }
    float e = smoothstep(-.12, .22, beira); c = mix(t, mix(uTerraB * (.7 + .7 * f.b), mato, smoothstep(.3, 1.4, q + (r.a - .5))), e); nf = normalize(mix(nt, nm, e)); brilho *= 1. - e;
    if (vS.w > 3.5) { float a = 1. - smoothstep(.2, 1.2, q); c = mix(c, vec3(.02, .028, .03), a * .85); vec4 w = texture2D(uRel, x * .4 + vec2(uTempo * .22, uTempo * .13)); nf = normalize(mix(nf, vec3((w.r - .5) * .7, 1., (w.g - .5) * .7), a)); brilho = max(brilho, a * 1.2); }
  }
  vec3 l = luz(vP, nf), v = normalize(cameraPosition - vP), o = c * l;
  if (brilho > .01) { vec3 h = reflect(-v, nf); float fr = .05 + .75 * pow(1. - max(dot(v, nf), 0.), 4.); o += ceuBase(h) * fr * brilho + uCorLua * 9. * pow(max(dot(h, uLua), 0.), 60.) * brilho;
    for (int i = 0; i < LUZES; i++) { vec3 k = uPL[i].xyz - vP; float d2 = dot(k, k); o += uPC[i] * pow(max(dot(h, k / sqrt(d2)), 0.), 40.) * fr * brilho * 2.2 / (1. + d2 * .01); }
    vec3 k = uRP - vP; o += vec3(1., .05, .02) * uRF * pow(max(dot(h, normalize(k)), 0.), 14.) * brilho * .5 * tapado(vP); o += COR_FAROL * feixe(vP) * brilho * .05; }
  gl_FragColor = vec4(fim(nevoa(o, vP)), 1.);
}`;
/* Clarões: um ponto de luz visto de longe ou através do nevoeiro. aL: sítio e raio; aK: cor e maneira de piscar (0 fixa, 1 fogo, 2 máquina fotográfica, 3 pirilampo da eólica, 4 olhos). */
const HALO_V = NOITE.replace("uniform sampler2D uRel;", "") + /* glsl */`
attribute vec2 aQ; attribute vec4 iP, iR; varying vec2 vQ; varying vec4 vK;
void main() {
  vQ = aQ; vec3 c = iP.xyz; float d = length(c - cameraPosition), a = 1., r = iP.w; int m = int(iR.w); float f = fract(iR.w);
  if (m == 1) a = .75 + .25 * sin(uTempo * 17. + f * 90.) * sin(uTempo * 11.3 + f * 50.); else if (m == 2) { float t = fract(uTempo * (.23 + f * .3) + f * 9.); a = t < .045 ? 1. - t * 14. : 0.; r *= 1. + 2. * a; } else if (m == 3) a = smoothstep(.2, 1., sin(uTempo * 2.2 + f * 6.)); else if (m == 4) { a = min(feixe(c) * .9, 1.2) * step(.04, fract(uTempo * .21 + f)); }
  vK = vec4(iR.rgb, a * exp(-d * uNev * .75) * smoothstep(.5, 4., d)); vec4 p = viewMatrix * vec4(c, 1.); p.xy += aQ * r * (1. + smoothstep(.004, .02, uNev) * 1.2) * (.8 + d * .012); p.z += min(r, 1.); gl_Position = projectionMatrix * p;
}`;
const HALO_F = `varying vec2 vQ; varying vec4 vK; void main() { float r = length(vQ); if (r > 1. || vK.a <= 0.) discard; float a = pow(1. - r, 3.) * .55 + (1. - smoothstep(.04, .16, r)) * .9; gl_FragColor = vec4(vK.rgb * a * vK.a, 1.); }`;

/* ---------- Uma malha que se vai enchendo ---------- */
export class Malha {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  get cheia() { return this.i.length > 0; }
  v(x, y, z, nx, ny, nz, c, m, u = 0, w = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2], m); this.u.push(u, w); return this.p.length / 3 - 1; }
  /* quatro cantos, a, b, c, d, à volta; a normal sai deles */
  quad(a, b, c, d, cor, m, uv = [0, 0, 1, 0, 1, 1, 0, 1]) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l); const k = this.p.length / 3; [a, b, c, d].forEach((q, j) => this.v(q[0], q[1], q[2], n[0], n[1], n[2], cor, m, uv[j * 2], uv[j * 2 + 1])); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  /* caixa: meio da base, comprimento (ao longo de h), altura e largura */
  caixa(x, y, z, h, cx, cy, cz, cor, m, semTampa) {
    const c = Math.cos(h), s = Math.sin(h), P = (a, b, d) => [x + a * cx / 2 * c - d * cz / 2 * s, y + b * cy, z + a * cx / 2 * s + d * cz / 2 * c];
    this.quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), cor, m); this.quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), cor, m); this.quad(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), cor, m); this.quad(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), cor, m); if (!semTampa) this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), cor, m);
  }
  tubo(pts, raios, N, cor, m) { const k = this.p.length / 3; pts.forEach((q, a) => { const e = pts[Math.max(0, a - 1)], f = pts[Math.min(pts.length - 1, a + 1)], t = [f[0] - e[0], f[1] - e[1], f[2] - e[2]], l = Math.hypot(...t) || 1; t.forEach((_, j) => t[j] /= l); const u = Math.abs(t[1]) > .8 ? [1, 0, 0] : [0, 1, 0]; let b = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]; const w = Math.hypot(...b); b = b.map(o => o / w); const d = [b[1] * t[2] - b[2] * t[1], b[2] * t[0] - b[0] * t[2], b[0] * t[1] - b[1] * t[0]]; for (let j = 0; j <= N; j++) { const g = j / N * 6.2832, c = Math.cos(g), s = Math.sin(g), n = [0, 1, 2].map(o => b[o] * c + d[o] * s); this.v(q[0] + n[0] * raios[a], q[1] + n[1] * raios[a], q[2] + n[2] * raios[a], n[0], n[1], n[2], typeof cor[0] === "object" ? cor[a] : cor, m, j / N, a); } if (a) for (let j = 0; j < N; j++) { const g = k + (a - 1) * (N + 1) + j; this.i.push(g, g + N + 1, g + 1, g + 1, g + N + 1, g + N + 2); } }); }
  geo() { const g = new T.BufferGeometry(), n = this.p.length / 3; g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("aN", new T.BufferAttribute(new Int8Array(this.n.map(v => Math.round(lim(v, -1, 1) * 127))), 3, true)); g.setAttribute("aC", new T.BufferAttribute(new Uint8Array(this.c.map(v => lim(Math.round(v), 0, 255))), 4, true)); g.setAttribute("aU", new T.BufferAttribute(new Float32Array(this.u), 2)); g.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); return g; }
}

/* ---------- As peças que se repetem ---------- */
function pecas(rnd) {
  const R = (a, b) => a + rnd() * (b - a), P = {};
  const uvs = q => { const a = q % 2 * .5 + .004, b = 1 - (q >> 1) * .5 - .004, e = .492; return [a, b - e, a + e, b - e, a + e, b, a, b]; };
  /* um cartão de folhagem ao alto, virado a h e inclinado i */
  const cartao = (m, q, x, y, z, w, a, h, i, cor, n) => { const c = Math.cos(h), s = Math.sin(h), ci = Math.cos(i), si = Math.sin(i), k = m.p.length / 3, uv = uvs(q); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], j) => { const e = u * w / 2, f = v * a / 2; m.v(x + e * c - f * si * s, y + f * ci, z + e * s + f * si * c, n[0], n[1], n[2], cor, 0, uv[j * 2], uv[j * 2 + 1]); }); m.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const tufo = (m, q, x, y, z, w, a, K, cor) => { const h0 = R(0, 3); for (let j = 0; j < K; j++) cartao(m, q, x, y, z, w, a, h0 + j * Math.PI / K, R(-.15, .15), cor, [0, .8, 0]); };
  const arvore = (nome, f) => { const t = new Malha(), c = new Malha(); f(t, c); P[nome] = { tronco: t.geo(), copa: c.cheia ? c.geo() : null }; };
  /* pinheiro bravo: tronco alto e escuro, ramos secos e a copa lá em cima */
  for (let v = 0; v < 2; v++) arvore("pinheiro" + v, (t, c) => { const a = R(10, 13), tx = R(-.5, .5), tz = R(-.5, .5); t.tubo([[0, -.6, 0], [.02, .4, 0], [tx * .3, a * .4, tz * .3], [tx * .6, a * .75, tz * .6], [tx, a, tz]], [.34, .24, .19, .14, .06], 7, [92, 66, 50], CASCA); for (let j = 0; j < 4; j++) { const y = a * R(.38, .7), h = R(0, 6.28), l = R(.6, 1.6); t.tubo([[tx * y / a * .8, y, tz * y / a * .8], [tx * y / a + Math.cos(h) * l, y + R(-.1, .3), tz * y / a + Math.sin(h) * l]], [.05, .015], 3, [80, 62, 50], CASCA); } for (let j = 0; j < 9; j++) { const h = j * 2.4, r = R(.6, 2.3), y = a + R(-2.4, .9); cartao(c, 0, tx + Math.cos(h) * r, y, tz + Math.sin(h) * r, R(3, 4.4), R(2, 3), h + R(-.6, .6), R(-.9, .9), [120, 128, 104], [Math.cos(h) * .4, .5, Math.sin(h) * .4]); } });
  /* eucalipto: tronco claro, a descascar, muito direito */
  arvore("eucalipto", (t, c) => { const a = 15; t.tubo([[0, -.6, 0], [0, .5, 0], [.1, a * .4, .05], [.05, a * .8, .2], [.2, a, .2]], [.36, .25, .2, .13, .05], 7, [[120, 96, 78], [150, 130, 112], [196, 184, 166], [206, 198, 180], [200, 190, 170]], CASCA); for (let j = 0; j < 8; j++) { const h = j * 2.4, r = R(.4, 1.7), y = a * R(.62, 1.02); cartao(c, 1, Math.cos(h) * r, y, Math.sin(h) * r, R(2.2, 3.4), R(2.4, 3.8), h + R(-.5, .5), R(-.4, .4), [104, 122, 118], [Math.cos(h) * .4, .5, Math.sin(h) * .4]); } });
  /* carvalho velho, com ramos que passam por cima da estrada (para o lado de +x) */
  for (let v = 0; v < 2; v++) arvore("carvalho" + v, (t, c) => { const a = R(3.2, 4.2), cor = [86, 84, 62], ramo = (p, h, l, r, n) => { const q = [p[0] + Math.cos(h) * l * .5, p[1] + l * R(.3, .5), p[2] + Math.sin(h) * l * .5], f = [q[0] + Math.cos(h + R(-.4, .4)) * l * .6, q[1] + l * R(.05, .32), q[2] + Math.sin(h + R(-.4, .4)) * l * .6]; t.tubo([p, q, f], [r, r * .7, r * .35], 5, cor, CASCA); if (n) for (let j = 0; j < 2; j++) ramo(j ? f : q, h + R(-1, 1), l * .62, r * .5, n - 1); else for (let j = 0; j < 2; j++) cartao(c, 1, f[0] + R(-.5, .5), f[1] + R(-.2, .7), f[2] + R(-.5, .5), R(2.4, 3.5), R(1.9, 2.8), R(0, 3), R(-.8, .8), [116, 126, 86], [0, -.1, 0]); }; t.tubo([[0, -.7, 0], [.03, .3, .02], [.12, a * .5, 0], [.3, a, .1]], [.62, .42, .34, .28], 9, cor, CASCA); ramo([.3, a, .1], R(-.35, .35), 4.6, .22, 1); ramo([.2, a * .85, .1], R(1.6, 2.6), 3.2, .17, 1); ramo([.2, a * .9, 0], R(-2.6, -1.6), 3.2, .17, 1); });
  { const c = new Malha(); tufo(c, 2, 0, .42, 0, 1.6, 1.05, 3, [128, 128, 118]); P.feto = { copa: c.geo() }; }
  { const c = new Malha(); tufo(c, 3, 0, .34, 0, 1.25, .85, 2, [150, 128, 96]); P.erva = { copa: c.geo() }; }
  { const c = new Malha(); for (let j = 0; j < 5; j++) { const h = j * 1.256; cartao(c, 1, Math.cos(h) * .45, .55 + R(0, .35), Math.sin(h) * .45, 1.5, 1.35, h + 1.2, R(-.3, .3), [118, 122, 84], [Math.cos(h) * .5, .6, Math.sin(h) * .5]); } P.mato = { copa: c.geo() }; }
  for (let v = 0; v < 2; v++) { /* penedos: uma bola amolgada */ const t = new Malha(), N = 10, M = 6, f = Array.from({ length: 7 }, () => [R(-1, 1), R(-1, 1), R(-1, 1), R(.72, .95)]); for (let a = 0; a <= M; a++) for (let b = 0; b <= N; b++) { const e = a / M * Math.PI, g = b / N * 6.2832; let n = [Math.sin(e) * Math.cos(g), Math.cos(e), Math.sin(e) * Math.sin(g)], r = 1; for (const q of f) { const l = Math.hypot(q[0], q[1], q[2]), k = (n[0] * q[0] + n[1] * q[1] + n[2] * q[2]) / l; if (k > .01) r = Math.min(r, q[3] / k > 1 ? r : q[3] / k); } t.v(n[0] * r, n[1] * r * .78 + .3, n[2] * r, n[0], n[1], n[2], [150, 148, 142], GRANITO, 0, 0); if (a < M && b < N) { const k = a * (N + 1) + b; t.i.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } } P["penedo" + v] = { tronco: t.geo() }; }
  { /* gente: pernas, casaco (a cor sai do sorteio de cada um), cabeça e braços, que se levantam */
    const t = new Malha(), g = (y0, y1, a0, a1, b0, b1, cor, m, x = 0, br = 0) => { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let j = 0; j < 4; j++) { const e = q[j], f = q[(j + 1) % 4], k = t.p.length / 3, n = [e[0] + f[0], 0, e[1] + f[1]].map(o => o / 2); [[f, y0, a0, b0, 0], [e, y0, a0, b0, 0], [e, y1, a1, b1, br], [f, y1, a1, b1, br]].forEach(([o, y, a, b, u]) => t.v(o[0] * a, y, x + o[1] * b, n[0], .2, n[2], cor, m, u)); t.i.push(k, k + 1, k + 2, k, k + 2, k + 3); } const k = t.p.length / 3; q.forEach(e => t.v(e[0] * a1, y1, x + e[1] * b1, 0, 1, 0, cor, m, br)); t.i.push(k + 2, k + 1, k, k + 3, k + 2, k); };
    g(0, .85, .09, .11, .08, .1, [36, 40, 58], 1, -.11); g(0, .85, .09, .11, .08, .1, [36, 40, 58], 1, .11); g(.8, 1.45, .14, .15, .22, .25, [200, 200, 200], LISO); g(1.47, 1.78, .1, .1, .09, .09, [196, 150, 118], 1); g(1.7, 1.82, .115, .1, .105, .09, [60, 44, 36], 1); g(1.32, 1.98, .05, .045, .05, .045, [200, 200, 200], LISO, -.3, 1); g(1.32, 1.98, .05, .045, .05, .045, [200, 200, 200], LISO, .3, 1); P.pessoa = { tronco: t.geo() };
  }
  return P;
}

/* ---------- Letreiros ---------- */
function letreiros(nome) {
  const cv = document.createElement("canvas"), x = cv.getContext("2d"); cv.width = 1024; cv.height = 512; const faixa = (y, fundo, cor, t, f) => { x.fillStyle = fundo; x.fillRect(0, y, 1024, 128); x.fillStyle = cor; x.font = f; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 512, y + 68); };
  faixa(0, "#E9AE2B", "#101B36", "PARTIDA", "800 104px Jost, sans-serif"); faixa(128, "#C2452D", "#F6F4EC", "META", "800 108px Jost, sans-serif"); faixa(256, "#1E4FA3", "#F6F4EC", nome, "700 72px Jost, sans-serif"); faixa(384, "#F6F4EC", "#101B36", "SALA DE ESPERA", "800 78px Jost, sans-serif");
  const t = new T.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

/* ---------- O troço ---------- */
export async function serra(P, rnd, passo) {
  const id = P.id, n = P.n, G = new T.Group(), R = (a, b) => a + rnd() * (b - a), LG = SalaLogica.rali, planalto = id === "planalto", lua = id === "lua", xisto = id === "xisto";
  U.uLetras.value = letreiros(P.nome.toUpperCase()); const uNeve = { value: planalto ? 1 : 0 };
  const uni = U, mat = (v, f, o = {}) => new T.ShaderMaterial(Object.assign({ uniforms: uni, vertexShader: v, fragmentShader: f }, o));
  const mCoisas = mat(VERT, COISAS, { side: T.DoubleSide }), mCopias = mat(VERT, COISAS, { defines: { COPIA: 1 } }), mGente = mat(VERT, COISAS, { defines: { COPIA: 1, GENTE: 1 }, side: T.DoubleSide }), mFolhas = mat(VERT, FOLHAGEM, { defines: { COPIA: 1 }, side: T.DoubleSide }), mChao = mat(CHAO_V, CHAO_F, { uniforms: Object.assign({ uNeve }, U), side: T.DoubleSide }), mHalo = mat(HALO_V, HALO_F, { transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  /* ruídos em linha e no plano */
  const tab = Array.from({ length: 512 }, rnd), r1 = v => { const i = Math.floor(v), t = v - i, s = t * t * (3 - 2 * t); return mist(tab[i & 511], tab[(i + 1) & 511], s) * 2 - 1; }, r2 = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), h = (u, v) => tab[(u * 73 + v * 151 + ((u * v) & 63)) & 511]; return mist(mist(h(i, j), h(i + 1, j), s), mist(h(i, j + 1), h(i + 1, j + 1), s), t) * 2 - 1; };
  const naZona = (q, i) => LG.zona(P, q, i), folga = (q, i, m) => P.zonas.reduce((v, e) => e.q === q ? Math.max(v, suave(e.a - m, e.a, i) * suave(e.b + m, e.b, i)) : v, 0);
  /* de que lado está a encosta: positivo sobe, negativo desce */
  const enc = [new Float32Array(n), new Float32Array(n)]; for (let i = 0; i < n; i++) { const m = r1(i / 150 + 3) * 1.7 + r1(i / 47) * .35, b = lua ? .28 : xisto ? .12 : .05, e = planalto ? .34 : 1, v = folga("vila", i, 25), p = folga("ponte", i, 12); for (const l of [0, 1]) enc[l][i] = mist(lim((l ? -m : m) + b, -1, 1) * e, .02, v) * (1 - p) - 1.6 * p; }
  /* o ponto da estrada mais perto de qualquer sítio */
  const CEL = 24, balde = new Map(); for (let i = 0; i < n; i += 3) { const k = Math.floor(P.x[i] / CEL) + "," + Math.floor(P.z[i] / CEL); if (!balde.has(k)) balde.set(k, []); balde.get(k).push(i); }
  function perto(x, z, alcance = 5) { const a = Math.floor(x / CEL), b = Math.floor(z / CEL); let m = 1e9, i = -1; for (let e = 0; e <= alcance; e++) { for (let u = -e; u <= e; u++) for (let v = -e; v <= e; v++) { if (Math.max(Math.abs(u), Math.abs(v)) !== e) continue; const l = balde.get((a + u) + "," + (b + v)); if (l) for (const j of l) { const q = (x - P.x[j]) ** 2 + (z - P.z[j]) ** 2; if (q < m) { m = q; i = j; } } } if (i >= 0 && m < (e * CEL) ** 2) break; } if (i < 0) return null; for (const j of [i - 1, i + 1]) if (j >= 0 && j < n) { const q = (x - P.x[j]) ** 2 + (z - P.z[j]) ** 2; if (q < m) { m = q; i = j; } } const d = (z - P.z[i]) * P.tx[i] - (x - P.x[i]) * P.tz[i]; return { i, d: Math.abs(d) < Math.sqrt(m) * .7 ? Math.sign(d || 1) * Math.sqrt(m) : d, l: Math.sqrt(m) }; }
  /* a altura do chão fora da estrada: berma, valeta, talude ou ribanceira, e depois a serra */
  function altura(x, z, o) {
    const e = o || perto(x, z), { i, d } = e, l = d < 0 ? 0 : 1, li = (l ? P.dir : P.esq)[i], q = Math.abs(d) - li, u = enc[l][i]; let h = P.y[i]; if (q < -1.7) return h;
    h -= .16 * suave(-1.3, -.6, q) * suave(.2, -.4, q); if (q > -.3) { const w = q + .3; h += u > 0 ? u * (2.7 * suave(0, 2.1, w) + Math.max(0, w - 2.2) * .40) : u * Math.max(0, w - .3) * .62; h += r2(x / 7, z / 7) * .55 * suave(.2, 4, w) + r2(x / 23, z / 23) * 1.8 * suave(3, 16, w); if (w > 26) h -= Math.sign(u) * Math.max(0, w - 26) * .2 * Math.abs(u); } return h;
  }
  const em = (i, d) => [P.x[i] - P.tz[i] * d, P.z[i] + P.tx[i] * d], limite = (i, l) => (l ? P.dir : P.esq)[i];

  /* A fita da estrada, com a berma e o princípio dos taludes */
  await passo("a estrada"); const bocados = Math.ceil(n / BOCADO), B = Array.from({ length: bocados }, () => ({ coisas: new Malha(), g: new T.Group(), inst: {}, x: 0, z: 0 })), chaoGeo = (p, nn, s, i) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("aN", new T.BufferAttribute(new Int8Array(nn.map(v => Math.round(v * 127))), 3, true)); g.setAttribute("aS", new T.BufferAttribute(new Float32Array(s), 4)); g.setIndex(new T.BufferAttribute(p.length / 3 > 65535 ? new Uint32Array(i) : new Uint16Array(i), 1)); return g; };
  const linhas = []; for (let i = 0; i < n; i += 2) {
    const L = []; for (const l of [0, 1]) { const m = P.meia[i], b = limite(i, l), dentro = (l ? 1 : -1) * P.k[i] > 0 ? .86 / Math.max(1e-4, Math.abs(P.k[i])) : 1e9, lado = [0, m * .5, m, m + .7, b - .25, b + .7, b + 1.7, b + 3.2, b + 6].map(d => Math.min(d, dentro)); if (l) lado.slice(1).forEach(d => L.push(d)); else lado.reverse().forEach(d => L.push(-d)); }
    linhas.push(L.map((d, j) => { const [x, z] = em(i, d), a = Math.abs(d), dentro = a <= P.meia[i] + .01; let y = dentro ? P.y[i] + .035 * (1 - (a / P.meia[i]) ** 2) : altura(x, z, { i, d }); if (j === 0 || j === L.length - 1) y -= .9; return [x, y, z, d]; }));
  }
  for (let b = 0; b < bocados; b++) {
    const a0 = b * BOCADO / 2, a1 = Math.min(linhas.length - 1, a0 + BOCADO / 2), p = [], nn = [], s = [], ix = [], C = linhas[0].length; if (a1 <= a0) continue;
    for (let a = a0; a <= a1; a++) for (let c = 0; c < C; c++) { const v = linhas[a][c], e = linhas[Math.min(linhas.length - 1, a + 1)][c], f = linhas[Math.max(0, a - 1)][c], g = linhas[a][Math.min(C - 1, c + 1)], h = linhas[a][Math.max(0, c - 1)], x1 = e[0] - f[0], y1 = e[1] - f[1], z1 = e[2] - f[2], x2 = g[0] - h[0], y2 = g[1] - h[1], z2 = g[2] - h[2]; let q = [y2 * z1 - z2 * y1, z2 * x1 - x2 * z1, x2 * y1 - y2 * x1]; const l = Math.hypot(...q) || 1; if (q[1] < 0) q = q.map(o => -o); p.push(v[0], v[1], v[2]); nn.push(q[0] / l, q[1] / l, q[2] / l); s.push(a * 2, v[3], P.meia[Math.min(n - 1, a * 2)], P.chao[Math.min(n - 1, a * 2)]); if (a < a1 && c < C - 1) { const k = (a - a0) * C + c; ix.push(k, k + 1, k + C, k + 1, k + C + 1, k + C); } }
    B[b].g.add(new T.Mesh(chaoGeo(p, nn, s, ix), mChao)); const m = Math.min(n - 1, b * BOCADO + BOCADO / 2); B[b].x = P.x[m]; B[b].z = P.z[m];
  }
  /* A serra à volta, em quadrados de 60 m; passa por baixo da fita da estrada */
  await passo("a serra"); const LARGO = planalto ? 150 : 78, PASSO = 5, LAD = 12, quadros = new Set(); for (let i = 0; i < n; i += 12) for (let u = -LARGO; u <= LARGO; u += 30) for (let v = -LARGO; v <= LARGO; v += 30) if (u * u + v * v <= LARGO * LARGO) quadros.add(Math.floor((P.x[i] + u) / 60) + "," + Math.floor((P.z[i] + v) / 60));
  const Q = [], memo = new Map(), alt = (i, j) => { const k = i * 65536 + j; let h = memo.get(k); if (h === undefined) { const x = i * PASSO, z = j * PASSO, o = perto(x, z, 8); if (o) { h = altura(x, z, o); const q = o.l - limite(o.i, o.d < 0 ? 0 : 1); if (q < 5.5) h -= .55 + .5 * suave(2, -1, q); } else h = null; memo.set(k, h); } return h; };
  for (const k of quadros) { const [a, b] = k.split(",").map(Number), p = [], nn = [], s = [], ix = []; let ok = true; for (let j = 0; j <= LAD && ok; j++) for (let i = 0; i <= LAD; i++) { const u = a * LAD + i, v = b * LAD + j, h = alt(u, v); if (h === null) { ok = false; break; } const e = alt(u + 1, v), f = alt(u - 1, v), c = alt(u, v + 1), d = alt(u, v - 1), dx = ((e === null ? h : e) - (f === null ? h : f)) / (2 * PASSO), dz = ((c === null ? h : c) - (d === null ? h : d)) / (2 * PASSO), l = Math.hypot(dx, 1, dz); p.push(u * PASSO, h, v * PASSO); nn.push(-dx / l, 1 / l, -dz / l); s.push(0, 99, 1, 9); if (i < LAD && j < LAD) { const q = j * (LAD + 1) + i; ix.push(q, q + LAD + 1, q + 1, q + 1, q + LAD + 1, q + LAD + 2); } } if (!ok) continue; const o = new T.Mesh(chaoGeo(p, nn, s, ix), mChao); o.meio = [(a + .5) * 60, (b + .5) * 60]; Q.push(o); G.add(o); }

  /* ---------- O que está à beira da estrada ---------- */
  await passo("as aldeias"); const halos = [], luzes = [], de = i => B[Math.min(bocados - 1, Math.floor(i / BOCADO))].coisas, poe = (nome, i, x, y, z, esc, h, sy = 1, t = rnd()) => { const c = B[Math.min(bocados - 1, Math.max(0, Math.floor(i / BOCADO)))].inst; (c[nome] = c[nome] || []).push(x, y, z, esc, Math.cos(h), Math.sin(h), sy, t); };
  const halo = (x, y, z, r, c, modo) => halos.push(x, y, z, r, c[0], c[1], c[2], modo), candeia = (i, x, y, z, c, alcance, h = 1) => { luzes.push({ i, x, y, z, c, w: 1 / (alcance * alcance) }); if (h) halo(x, y, z, h, c.map(v => v * .4), 0); };
  const ocupado = [new Uint8Array(n), new Uint8Array(n)]; /* onde não cabem árvores à beira */
  const chaoEm = (i, d) => { const [x, z] = em(i, d); return [x, altura(x, z, { i, d }), z]; };
  /* uma parede ao longo da estrada: a cara para a estrada, o topo e as pontas */
  function parede(a, b, l, q, alto, grosso, cor, m) { const sg = l ? 1 : -1; for (let i = a; i < b; i += 2) { const j = Math.min(b, i + 2, n - 1), e = i, M = de(i), P0 = (k, d, y) => { const [x, z] = em(k, sg * (limite(k, l) + d)); return [x, P.y[k] + y, z]; }, u = [e / 2, 0, j / 2, 0, j / 2, 1, e / 2, 1]; const y0 = -.5, h0 = alto * (1 + .06 * r1(i * .7)), h1 = alto * (1 + .06 * r1(j * .7)); M.quad(P0(i, q, y0), P0(j, q, y0), P0(j, q, h1), P0(i, q, h0), cor, m, u); M.quad(P0(i, q, h0), P0(j, q, h1), P0(j, q + grosso, h1), P0(i, q + grosso, h0), cor, m, u); if (i === a || j >= b) { const k = i === a ? i : j; M.quad(P0(k, q, y0), P0(k, q + grosso, y0), P0(k, q + grosso, i === a ? h0 : h1), P0(k, q, i === a ? h0 : h1), cor, m); } } }
  function rail(a, b, l) { const sg = l ? 1 : -1; for (let i = a; i < b; i += 2) { const j = Math.min(b, i + 2, n - 1), M = de(i), p = (k, d, y) => { const [x, z] = em(k, sg * (limite(k, l) + d)); return [x, P.y[k] + y, z]; }; for (const [y0, y1, d0, d1] of [[.42, .52, .06, 0], [.52, .60, 0, .05], [.60, .70, .05, 0], [.70, .78, 0, .06]]) M.quad(p(i, d0, y0), p(j, d0, y0), p(j, d1, y1), p(i, d1, y1), [150, 156, 166], METAL); if (i % 4 === 0) { const q = p(i, .16, -.4); M.caixa(q[0], q[1], q[2], P.h[i], .1, 1.12, .12, [120, 124, 130], METAL); } if (i % 12 === 0) { const q = p(i, -.02, .57); M.caixa(q[0], q[1], q[2], P.h[i], .1, .09, .04, l ? [255, 170, 40] : [240, 240, 235], REFLETOR); } } }
  const curvas = P.notas.filter(t => t.tipo === "curva"), porFora = (i, l) => (l ? -1 : 1) * P.k[i] > .006;
  /* de 40 em 40 m, em cada lado, o que lá está; nunca fica uma beira vazia onde o carro pareça bater no nada */
  for (const l of [0, 1]) for (let a = 0; a < n - 1; a += 40) {
    const b = Math.min(n - 1, a + 40), m = a + 20 < n ? a + 20 : a; let u = 0, fora = false; for (let i = a; i < b; i += 4) { u += enc[l][i] / 10; fora = fora || porFora(i, l); }
    for (let i = a; i < b; i += 4) if (enc[l][i] < .28) ocupado[l][i] = 1;
    /* os bocados de talude tratam de si; o resto leva muro, rail, penedos ou fardos */
    let i0 = -1; const fecha = i => { if (i0 < 0) return; const e = i0; i0 = -1; if (i - e < 3) return; const q = tab[(a * 7 + l * 91) & 511]; if (naZona("ponte", m) || folga("ponte", e, 14) > 0) parede(e, i, l, .02, .85, .4, [128, 124, 112], MUSGO); else if (naZona("vila", (e + i) / 2 | 0)) parede(e, i, l, .02, .5, .35, xisto ? [122, 98, 78] : [210, 206, 196], xisto ? XISTO : CAL); else if (planalto) { if (fora && u < -.08 && q < .55) rail(e, i, l); else for (let k = e; k < i; k += 2) { const w = .55 + rnd() * .5, d = (l ? 1 : -1) * (limite(k, l) + w * .8), c = chaoEm(k, d); poe("penedo" + (rnd() * 2 | 0), k, c[0], c[1] - .15, c[2], w, R(0, 6.28), R(.8, 1.2)); } } else if (fora && u < -.15) rail(e, i, l); else parede(e, i, l, .02, lua ? R(.8, 1.15) : R(.55, .8), .45, xisto ? [128, 100, 78] : [112, 112, 100], xisto ? XISTO : MUSGO); };
    for (let i = a; i <= b; i += 2) { const precisa = enc[l][i] < .3 || folga("ponte", i, 14) > 0; if (precisa && i0 < 0) i0 = i; if ((!precisa || i >= b) && i0 >= 0) fecha(i); }
  }
  /* setas nas curvas apertadas, por fora, viradas a quem chega */
  for (const c of curvas) { if (c.n > 3) continue; const l = c.lado > 0 ? 0 : 1, sg = l ? 1 : -1, M0 = c.s + (c.fim - c.s) * .22, M1 = c.s + (c.fim - c.s) * .8, K = c.n === 1 ? 5 : 3; for (let j = 0; j < K; j++) { const i = Math.round(mist(M0, M1, j / (K - 1))), [x, z] = em(i, sg * (limite(i, l) + .75)), y = Math.max(P.y[i], altura(x, z, { i, d: sg * (limite(i, l) + .75) })) + .35, vira = P.h[i] + (c.lado > 0 ? -1 : 1) * .5, co = Math.cos(vira), si = Math.sin(vira), w = .62, px = -si * w, pz = co * w, M = de(i), e = c.lado > 0 ? -1 : 1; /* o quadro atravessado à estrada, a seta para dentro da curva */
    M.quad([x - px, y, z - pz], [x + px, y, z + pz], [x + px, y + .95, z + pz], [x - px, y + .95, z - pz], [255, 255, 255], SETA, e > 0 ? [1, 0, 0, 0, 0, 1, 1, 1] : [0, 0, 1, 0, 1, 1, 0, 1]); for (const o of [-.7, .7]) M.caixa(x + px * o + co * .05, y - 1.2, z + pz * o + si * .05, vira, .07, 1.3, .07, [110, 112, 118], METAL); ocupado[l].fill(1, Math.max(0, i - 4), i + 5); } }
  /* pilaretes com refletor; no planalto, os varões altos às riscas que marcam a estrada quando neva */
  for (let i = 18; i < n - 4; i += planalto ? 24 : 26) for (const l of [0, 1]) { if (naZona("vila", i) || naZona("ponte", i)) continue; const sg = l ? 1 : -1, d = sg * (P.meia[i] + 1.05), c = chaoEm(i, d), M = de(i), al = planalto ? 1.9 : .85; if (planalto) for (let k = 0; k < 6; k++) M.caixa(c[0], c[1] + k * al / 6 - .05, c[2], P.h[i], .07, al / 6, .07, k % 2 ? [190, 40, 26] : [235, 232, 222], LISO, k < 5); else M.caixa(c[0], c[1] - .1, c[2], P.h[i], .1, al + .1, .12, [228, 226, 216], LISO); M.caixa(c[0] - P.tx[i] * .07, c[1] + al * .72, c[2] - P.tz[i] * .07, P.h[i], .03, .13, .09, l ? [255, 60, 30] : [240, 240, 235], REFLETOR); }
  /* os pórticos da partida e da meta: insufláveis, com o letreiro ao alto */
  function portico(i, linha, cor) { const w = P.meia[i] + 1.3, M = de(i), h = P.h[i], c = Math.cos(h), s = Math.sin(h), y0 = P.y[i], [bx, bz] = em(i, 0), pt = (d, y, f = 0) => [bx - s * d + c * f, y0 + y, bz + c * d + s * f], arco = [[-w, -.4], [-w, 1.8], [-w, 3.6], [-w + .5, 4.6], [-w + 1.5, 5.1], [w - 1.5, 5.1], [w - .5, 4.6], [w, 3.6], [w, 1.8], [w, -.4]]; M.tubo(arco.map(([d, y]) => pt(d, y)), arco.map(() => .5), 12, cor, LISO); const v = 1 - linha * .25, u = [0, v - .25, 1, v - .25, 1, v, 0, v], a = 2.9; M.quad(pt(-a, 4.35, -.56), pt(a, 4.35, -.56), pt(a, 5.65, -.56), pt(-a, 5.65, -.56), [255, 255, 255], LETRAS, u); M.quad(pt(a, 4.35, .56), pt(-a, 4.35, .56), pt(-a, 5.65, .56), pt(a, 5.65, .56), [255, 255, 255], LETRAS, [0, 0, 1, 0, 1, .25, 0, .25]); for (const d of [-w, w]) { const q = pt(d * .8, 4.55, -.7); candeia(i, q[0], q[1], q[2], [1.9, 1.75, 1.4], 24, 1.1); } }
  portico(LG.PARTIDA + 2, 0, [30, 79, 163]); portico(Math.round(P.meta), 1, [194, 69, 45]);
  /* público: em cima dos taludes ou atrás da fita, com fachos e máquinas fotográficas */
  for (const g0 of P.gente.concat(LG.PARTIDA + 16, P.meta + 14)) for (const l of [0, 1]) { const sg = l ? 1 : -1, g = Math.min(n - 20, Math.round(g0)), K = 13 + rnd() * 12 | 0; if (enc[l][g] < -.7) continue; for (let k = 0; k < K; k++) { const i = Math.round(g + R(-13, 13)), d = sg * (limite(i, l) + 1.3 + rnd() * rnd() * 4), c = chaoEm(i, d), h = Math.atan2(P.z[i] - c[2], P.x[i] - c[0]); poe("pessoa", i, c[0], c[1] - .03, c[2], R(.9, 1.06), h + R(-.4, .4)); if (rnd() < .3) halo(c[0] + Math.cos(h) * .3, c[1] + 1.65, c[2] + Math.sin(h) * .3, .9, [1, 1, 1.1], 2 + rnd() * .99); }
    for (let i = g - 15; i < g + 15; i += 3) { const q = limite(i, l) + .85, a = chaoEm(i, sg * q), b = chaoEm(i + 3, sg * (limite(i + 3, l) + .85)), M = de(i); M.quad([a[0], a[1] + .82, a[2]], [b[0], b[1] + .82, b[2]], [b[0], b[1] + .92, b[2]], [a[0], a[1] + .92, a[2]], [255, 255, 255], FITA, [i, 0, i + 3, 0, i + 3, 1, i, 1]); M.caixa(a[0], a[1] - .2, a[2], P.h[i], .05, 1.15, .05, [170, 160, 140], LISO); }
    ocupado[l].fill(2, Math.max(0, g - 17), g + 17); const i = Math.round(g + R(-8, 8)), c = chaoEm(i, sg * (limite(i, l) + 1.6)); if (rnd() < .62) { halo(c[0], c[1] + 1.9, c[2], 1.7, [1.5, .16, .06], 1 + rnd() * .9); luzes.push({ i, x: c[0], y: c[1] + 1.9, z: c[2], c: [2.6, .22, .08], w: 1 / 484, fogo: rnd() }); } else { de(i).caixa(c[0], c[1] - .05, c[2], 0, .55, .8, .55, [90, 50, 30], METAL); halo(c[0], c[1] + 1.05, c[2], 1.5, [1.6, .72, .2], 1 + rnd() * .9); luzes.push({ i, x: c[0], y: c[1] + 1.3, z: c[2], c: [2.8, 1.2, .35], w: 1 / 400, fogo: rnd() }); } }
  /* casas */
  function casa(i, l, comp, fundo, alto, estilo) { const sg = l ? 1 : -1, d = sg * (limite(i, l) + .55 + fundo / 2), [x, z] = em(i, d), y = P.y[i] - .4, h = P.h[i], M = de(i), c = Math.cos(h), s = Math.sin(h), Pt = (a, yy, b) => [x + a * c - b * s, y + yy, z + a * s + b * c], par = estilo ? CAL : XISTO, cor = estilo ? [222, 216, 204] : [R(108, 138), R(84, 104), R(66, 82)]; M.caixa(x, y, z, h, comp, alto, fundo, cor, par, true); const t = alto + fundo * .34, A = comp / 2 + .25, F = fundo / 2 + .3, q = estilo ? [150, 78, 52] : [70, 66, 68]; M.quad(Pt(-A, alto - .1, F), Pt(A, alto - .1, F), Pt(A, t, 0), Pt(-A, t, 0), q, TELHA); M.quad(Pt(A, alto - .1, -F), Pt(-A, alto - .1, -F), Pt(-A, t, 0), Pt(A, t, 0), q, TELHA); for (const e of [-1, 1]) M.quad(Pt(e * comp / 2, alto, -fundo / 2), Pt(e * comp / 2, alto, fundo / 2), Pt(e * comp / 2, t - .15, 0), Pt(e * comp / 2, t - .15, 0), cor, par);
    const f = -sg * (fundo / 2 + .03), jan = (a, y0, w, al, mt, cr) => M.quad(Pt(a - w / 2, y0, f), Pt(a + w / 2, y0, f), Pt(a + w / 2, y0 + al, f), Pt(a - w / 2, y0 + al, f), cr, mt); const K = Math.max(1, Math.floor(comp / 2.6)); if (estilo) jan(0, .3, comp, .7, LISO, rnd() < .5 ? [34, 84, 160] : [214, 160, 40]); for (let k = 0; k < K; k++) { const a = (k + .5) / K * comp - comp / 2; if (k === (K >> 1)) { jan(a, .4, 1, 2.05, LISO, estilo ? [30, 70, 60] : [74, 44, 28]); if (rnd() < .8) { const o = Pt(a + .9, 2.7, f - sg * .25); candeia(i, o[0], o[1], o[2], [2.1, 1.25, .5], 17, .9); M.caixa(o[0], o[1] - .15, o[2], h, .16, .26, .16, [255, 200, 120], LUZ); } } else { const ac = rnd() < .55; jan(a, 1.35, .95, 1.1, ac ? JANELA : LISO, ac ? [255, R(150, 200), R(60, 110)] : [22, 26, 34]); } if (alto > 4.4) { const ac = rnd() < .4; jan(a, 3.6, .95, 1.1, ac ? JANELA : LISO, ac ? [255, R(150, 200), R(60, 110)] : [22, 26, 34]); } } ocupado[l].fill(2, Math.max(0, i - Math.ceil(comp / 2) - 2), i + Math.ceil(comp / 2) + 3); if (rnd() < .5) M.caixa(...Pt(comp * .3, t - .7, 0), h, .6, 1.3, .6, cor, par); }
  for (const e of P.zonas) if (e.q === "vila") for (const l of [0, 1]) for (let i = Math.round(e.a) + 4; i < e.b - 5;) { const c = R(6, 10); if (rnd() < .86 && Math.abs(P.k[Math.min(n - 1, Math.round(i + c / 2))]) * (l ? 1 : -1) * Math.sign(P.k[Math.min(n - 1, Math.round(i + c / 2))] || 1) < .5) casa(Math.min(n - 1, Math.round(i + c / 2)), l, c, R(5, 7), rnd() < .45 ? R(5, 5.8) : R(3, 3.6), lua); i += c + R(.6, 2.5); }
  /* eólicas no planalto, a piscar lá no alto */
  const eol = []; if (planalto) { const M = new Malha(); for (let k = 0; k < 9; k++) { const i = Math.round((k + .5) / 9 * n), sg = k % 2 ? 1 : -1, d = sg * R(75, 125), [x, z] = em(i, d), o = perto(x, z, 8); if (!o || o.l < 50) continue; const y = altura(x, z, o), h = R(0, 6.28), H = 62; M.tubo([[x, y - 2, z], [x, y + H, z]], [2.1, 1.15], 10, [205, 208, 212], LISO); M.caixa(x, y + H - .8, z, h, 7, 2.4, 2.4, [205, 208, 212], LISO); halo(x, y + H + 2.4, z, 5, [1.6, .06, .04], 3 + k * .1); eol.push({ x: x + Math.cos(h) * 4.4, y: y + H + .4, z: z + Math.sin(h) * 4.4, h, f: rnd() * 6 }); } const o = new T.Mesh(M.geo(), mCoisas); o.frustumCulled = false; G.add(o); const pa = new Malha(); for (let k = 0; k < 3; k++) { const a = k * 2.0944, c = Math.cos(a), s = Math.sin(a), q = (r, w) => [.1, r * c - w * s, r * s + w * c]; pa.quad(q(1, -.6), q(1, .9), q(24, .22), q(24, -.12), [215, 218, 222], LISO); } const gp = pa.geo(); for (const e of eol) { e.o = new T.Mesh(gp, mat(VERT.replace("vec3 p = position, n = aN;", "vec3 p = mat3(modelMatrix) * position + modelMatrix[3].xyz, n = mat3(modelMatrix) * aN;"), COISAS, { side: T.DoubleSide })); e.o.position.set(e.x, e.y, e.z); e.o.rotation.order = "YXZ"; G.add(e.o); } }

  /* ---------- Vegetação ---------- */
  await passo("as árvores"); const PC = pecas(rnd), alcance = planalto ? 60 : 44;
  for (let i = 4; i < n - 4; i += 1) for (const l of [0, 1]) {
    const sg = l ? 1 : -1, li = limite(i, l), vila = naZona("vila", i), ponte = naZona("ponte", i); if (ponte) continue;
    /* junto à berma: erva e fetos */
    if (!vila && rnd() < (planalto ? .4 : .75)) { const d = sg * (P.meia[i] + R(.65, 1.5)), c = chaoEm(i, d), f = lua && rnd() < .6; poe(f ? "feto" : "erva", i, c[0], c[1] - .04, c[2], R(.35, .75), R(0, 6.28), R(.7, 1.1)); }
    if (ocupado[l][i] < 2 && !vila && rnd() < (planalto ? .25 : .6)) { const d = sg * (li + 1 + rnd() * 5), c = chaoEm(i, d); poe(planalto ? rnd() < .6 ? "erva" : "mato" : lua ? rnd() < .75 ? "feto" : "mato" : rnd() < .5 ? "mato" : rnd() < .5 ? "feto" : "erva", i, c[0], c[1] - .08, c[2], R(.7, 1.5), R(0, 6.28), R(.8, 1.2)); }
    /* árvores */
    const K = planalto ? .05 : lua ? .16 : .34; if (rnd() < K) {
      const d = sg * (li + (vila ? 11 : 1.9) + Math.pow(rnd(), 1.4) * alcance), [x, z] = em(i, d), o = perto(x, z); if (!o || o.l < limite(o.i, o.d < 0 ? 0 : 1) + (vila ? 9 : 1.5) || naZona("vila", o.i) && o.l < 14) continue; if (ocupado[o.d < 0 ? 0 : 1][o.i] === 2 && o.l < 13) continue; const y = altura(x, z, o), perto1 = o.l < 13;
      if (planalto) poe("pinheiro" + (rnd() * 2 | 0), i, x, y - .1, z, R(.4, .62), R(0, 6.28), R(.8, 1)); else if (lua) poe("carvalho" + (rnd() * 2 | 0), i, x, y - .1, z, R(.95, 1.4), perto1 ? Math.atan2(P.z[o.i] - z, P.x[o.i] - x) + R(-.3, .3) : R(0, 6.28), R(.95, 1.25)); else poe(rnd() < .28 + .25 * r1(i / 90) ? "eucalipto" : "pinheiro" + (rnd() * 2 | 0), i, x, y - .1, z, R(.75, 1.15), R(0, 6.28), R(.9, 1.15));
    }
    if (rnd() < (planalto ? .11 : lua ? .035 : .012)) { const d = sg * (li + 2 + rnd() * alcance), [x, z] = em(i, d), o = perto(x, z); if (o && o.l > limite(o.i, o.d < 0 ? 0 : 1) + 1.8 && !naZona("vila", o.i) && ocupado[o.d < 0 ? 0 : 1][o.i] < 2) poe("penedo" + (rnd() * 2 | 0), i, x, altura(x, z, o) - .3, z, R(.5, planalto ? 2.9 : 1.6), R(0, 6.28), R(.7, 1.15)); }
    /* olhos de bichos, que só se veem quando os faróis lhes batem */
    if (rnd() < .012 && !vila) { const d = sg * (li + R(4, 16)), [x, z] = em(i, d), o = perto(x, z); if (o && o.l > 8) { const y = altura(x, z, o) + R(.3, .8), f = 4 + rnd() * .9, cor = rnd() < .5 ? [.5, 1.1, .45] : [1.1, .85, .35]; for (const e of [-.05, .05]) halo(x + P.tz[i] * e * 2, y, z - P.tx[i] * e * 2, .16, cor, f); } }
  }
  /* montar */
  await passo("a noite"); let tris = 0;
  for (const b of B) { if (b.coisas.cheia) b.g.add(new T.Mesh(b.coisas.geo(), mCoisas)); for (const nome in b.inst) { const a = b.inst[nome], k = a.length / 8, iP = new Float32Array(k * 4), iR = new Float32Array(k * 4); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let j = 0; j < k; j++) { iP.set(a.slice(j * 8, j * 8 + 4), j * 4); iR.set(a.slice(j * 8 + 4, j * 8 + 8), j * 4); x0 = Math.min(x0, a[j * 8]); x1 = Math.max(x1, a[j * 8]); y0 = Math.min(y0, a[j * 8 + 1]); y1 = Math.max(y1, a[j * 8 + 1]); z0 = Math.min(z0, a[j * 8 + 2]); z1 = Math.max(z1, a[j * 8 + 2]); } const e = /pinh|euca|carv/.test(nome) ? 16 : 4;
    for (const [q, m] of [["tronco", nome === "pessoa" ? mGente : mCopias], ["copa", mFolhas]]) if (PC[nome][q]) { const g = copias(PC[nome][q], k, { iP: [iP, 4], iR: [iR, 4] }), s = new T.SphereGeometry(1, 3, 2); s.computeBoundingSphere(); g.boundingSphere = s.boundingSphere; g.boundingSphere.center.set((x0 + x1) / 2, (y0 + y1) / 2 + e * .4, (z0 + z1) / 2); g.boundingSphere.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + e; tris += k * PC[nome][q].index.count / 3; b.g.add(new T.Mesh(g, m)); } } b.coisas = b.inst = null; G.add(b.g); }
  { const k = halos.length / 8, iP = new Float32Array(k * 4), iR = new Float32Array(k * 4); for (let j = 0; j < k; j++) { iP.set(halos.slice(j * 8, j * 8 + 4), j * 4); iR.set(halos.slice(j * 8 + 4, j * 8 + 8), j * 4); } const q = new T.BufferGeometry(); q.setAttribute("position", new T.BufferAttribute(new Float32Array(12), 3)); q.setAttribute("aQ", new T.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); q.setIndex(new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1)); const o = new T.Mesh(copias(q, k, { iP: [iP, 4], iR: [iR, 4] }), mHalo); o.frustumCulled = false; o.renderOrder = 90; G.add(o); }

  const tl = Array.from({ length: U.uPL.value.length }, () => null);
  return {
    grupo: G, luzes, tris, chao: (i, d) => { const [x, z] = em(i, d); return Math.abs(d) <= P.meia[i] ? P.y[i] : altura(x, z, { i, d }); }, encosta: enc,
    /* a cada imagem: que bocados se veem e que luzes contam. olha: onde está a câmara e para onde vai o carro */
    anda(x, z, fx, fz, tempo, longe) {
      const r = longe + 58; for (const b of B) { const u = b.x - x, v = b.z - z, d = u * u + v * v; b.g.visible = d < r * r && (u * fx + v * fz > -75 || d < 6400); } for (const o of Q) { const u = o.meio[0] - x, v = o.meio[1] - z, d = u * u + v * v; o.visible = d < r * r && (u * fx + v * fz > -70 || d < 4900); }
      const cx = x + fx * 14, cz = z + fz * 14, m = []; for (const q of luzes) { const d = (q.x - cx) ** 2 + (q.z - cz) ** 2; if (d < 6400) m.push([d, q]); } m.sort((a, b) => a[0] - b[0]); const corte = m.length > tl.length ? m[tl.length][0] : 6400;
      for (let j = 0; j < tl.length; j++) { const e = m[j], P4 = U.uPL.value[j], C = U.uPC.value[j]; if (!e) { P4.set(0, -999, 0, 1); C.set(0, 0, 0); continue; } const q = e[1], f = lim((corte - e[0]) / (corte * .35 + 1), 0, 1) * (q.fogo === undefined ? 1 : .78 + .22 * Math.sin(tempo * 17 + q.fogo * 90) * Math.sin(tempo * 11.3 + q.fogo * 50)); P4.set(q.x, q.y, q.z, q.w); C.set(q.c[0] * f, q.c[1] * f, q.c[2] * f); }
      for (const e of eol) { e.o.rotation.set(tempo * 1.3 + e.f, -e.h, 0); }
    }
  };
}
