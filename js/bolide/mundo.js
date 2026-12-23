/* Bólide — o que está à volta da pista: muros, pneus, redes, bancadas, boxes, torre, ponte, socalcos, painéis, estacionamento
   e o mato dos montes (só do lado de fora: dentro do circuito não há árvores).
   Tudo o que é construído é feito de faces simples com um "padrão" que o shader desenha (chapa, vidro, público, pneus…). */
import * as T from "../vendor/three.js";
import MAPA from "../data/circuito-mapa.js";
import { U, LUZ } from "./luz.js";
import { solta, QUADRO } from "./terreno.js";

const LISO = 0, CHAPA = 1, VIDRO = 2, CADEIRAS = 3, PNEUS = 4, MURO = 5, RAIL = 6, BOXES = 7, PLACA = 8, SOLAR = 9, DEGRAU = 10, LUME = 11, SOMBRIO = 12, AGUA = 13;
const COR = { branco: [236, 234, 226], creme: [222, 210, 184], cinza: [150, 152, 154], escuro: [52, 54, 60], chapa: [126, 140, 160], vermelho: [190, 40, 34], verde: [22, 128, 70], azul: [44, 96, 176], ceu: [120, 170, 214], areia: [214, 200, 170], laranja: [226, 112, 32], preto: [28, 28, 30], azulejo: [30, 79, 163], ouro: [233, 174, 43] };
const LETRAS = [["SALA DE ESPERA", "#101B36", "#F6F4EC", 1], ["SUECA", "#17513F", "#F6F4EC"], ["PASTEL DE NATA", "#E9AE2B", "#101B36", 1], ["ELÉTRICO", "#F2C230", "#101B36"], ["CONCELHOS", "#1E4FA3", "#F6F4EC"], ["BISCA", "#C2452D", "#F6F4EC"], ["SUDOKU", "#F6F4EC", "#1E4FA3"], ["PALAVRAS", "#5D8BDC", "#101B36"], ["MINAS", "#101B36", "#E9AE2B"], ["DOBRA", "#C2452D", "#F6F4EC"], ["SOLITÁRIO", "#17513F", "#E9AE2B"], ["BÓLIDE", "#F6F4EC", "#C2452D", 1], ["CIRCUITO DO BARLAVENTO", "#1E4FA3", "#F6F4EC", 1], ["BARLAVENTO", "#F6F4EC", "#1E4FA3", 1]];

/* ---------- Obra: junta faces numa só malha ---------- */
export class Obra {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  /* a e b em baixo, c e d em cima, no sentido contrário ao dos ponteiros visto de fora; o = { u, v, w, h, sb, sc } (padrão em metros; sb e sc escurecem em baixo e em cima) */
  face(a, b, c, d, cor, pad = LISO, o = {}) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = d[0] - a[0], y2 = d[1] - a[1], z2 = d[2] - a[2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, k = this.p.length / 3; nx /= l; ny /= l; nz /= l;
    const u0 = o.u || 0, v0 = o.v || 0, u1 = u0 + (o.w === undefined ? Math.sqrt(x1 * x1 + y1 * y1 + z1 * z1) : o.w), v1 = v0 + (o.h === undefined ? Math.sqrt(x2 * x2 + y2 * y2 + z2 * z2) : o.h), sb = o.sb === undefined ? 1 : o.sb, sc = o.sc === undefined ? 1 : o.sc;
    this.p.push(...a, ...b, ...c, ...d); this.u.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let j = 0; j < 4; j++) { const s = j < 2 ? sb : sc; this.n.push(nx * 127, ny * 127, nz * 127, 0); this.c.push(cor[0] * s, cor[1] * s, cor[2] * s, pad); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this;
  }
  /* Uma caixa pousada em y, com o comprimento w na direção ang. */
  caixa(f, u0, u1, w0, w1, y0, y1, cor, pad = LISO, o = {}) {
    const A = o.a || {}; const t = o.topo || cor;
    this.face(f(u1, w0, y0), f(u0, w0, y0), f(u0, w0, y1), f(u1, w0, y1), cor, o.pm === undefined ? pad : o.pm, A).face(f(u0, w1, y0), f(u1, w1, y0), f(u1, w1, y1), f(u0, w1, y1), cor, o.pM === undefined ? pad : o.pM, A);
    this.face(f(u1, w1, y0), f(u1, w0, y0), f(u1, w0, y1), f(u1, w1, y1), cor, o.lados === undefined ? pad : o.lados, A).face(f(u0, w0, y0), f(u0, w1, y0), f(u0, w1, y1), f(u0, w0, y1), cor, o.lados === undefined ? pad : o.lados, A);
    if (o.topo !== null) this.face(f(u0, w1, y1), f(u1, w1, y1), f(u1, w0, y1), f(u0, w0, y1), t, o.pt || LISO); if (o.baixo) this.face(f(u0, w0, y0), f(u1, w0, y0), f(u1, w1, y0), f(u0, w1, y0), o.baixo, LISO, { sb: .5, sc: .5 }); return this;
  }
  coluna(x, y0, y1, z, r, cor, n = 6, pad = LISO, r1 = r) { for (let j = 0; j < n; j++) { const a = j / n * 6.2832, b = (j + 1) / n * 6.2832; this.face([x + r * Math.cos(b), y0, z + r * Math.sin(b)], [x + r * Math.cos(a), y0, z + r * Math.sin(a)], [x + r1 * Math.cos(a), y1, z + r1 * Math.sin(a)], [x + r1 * Math.cos(b), y1, z + r1 * Math.sin(b)], cor, pad); } return this; }
  /* Uma placa do atlas: a em baixo à esquerda e b em baixo à direita, para quem a lê. */
  placa(a, b, h, cel) { const c = [b[0], b[1] + h, b[2]], d = [a[0], a[1] + h, a[2]], [u, v, w, t] = CELULA(cel); return this.face(a, b, c, d, [255, 255, 255], PLACA, { u, v, w, h: t }); }
  malha(mat) {
    const g = new T.BufferGeometry(), m = this.p.length / 3; g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("normal", new T.BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute("aCor", new T.BufferAttribute(new Uint8Array(this.c.map(v => v > 255 ? 255 : v)), 4, true)); g.setAttribute("aUv", new T.BufferAttribute(new Float32Array(this.u), 2));
    g.setIndex(new T.BufferAttribute(m > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); this.p = this.n = this.c = this.u = this.i = null; return new T.Mesh(g, mat);
  }
}
const onde = (cx, cz, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return (u, w, y) => [cx + c * u - s * w, y, cz + s * u + c * w]; };

/* ---------- As placas ---------- */
const AT = 1024, CELULA = k => k < 100 ? [(k % 2) * .5, 1 - ((k >> 1) + 1) * 72 / AT, .5, 72 / AT] : [(k - 100) * 128 / AT, 0, 128 / AT, 160 / AT]; /* 100, 101, 102: 50, 100 e 150 m; 103: xadrez */
function placas() {
  const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = c.height = AT; x.fillStyle = "#101B36"; x.fillRect(0, 0, AT, AT); x.textAlign = "center"; x.textBaseline = "middle";
  LETRAS.forEach((l, k) => {
    const X = (k % 2) * 512, Y = (k >> 1) * 72; x.fillStyle = l[1]; x.fillRect(X, Y, 512, 72); x.fillStyle = l[2]; let t = 50; const fonte = q => l[3] ? q + "px Cartaz, Georgia, serif" : "800 " + q + "px Jost, sans-serif";
    x.font = fonte(t); while (x.measureText(l[0]).width > 420 && t > 20) x.font = fonte(t -= 2); x.fillText(l[0], X + 256, Y + 38);
    for (const s of [0, 1]) for (let j = 0; j < 2; j++) { const px = X + (s ? 512 - 36 : 0) + 18, py = Y + 18 + j * 36; x.save(); x.translate(px, py); x.globalAlpha = .85; x.beginPath(); for (let a = 0; a < 4; a++) { x.rotate(Math.PI / 2); x.moveTo(0, 0); x.quadraticCurveTo(9, -8, 15, 0); x.quadraticCurveTo(9, 8, 0, 0); } x.fill(); x.restore(); } /* um azulejo em cada ponta */
  });
  ["50", "100", "150"].forEach((t, k) => { const X = k * 128, Y = AT - 160; x.fillStyle = "#F6F4EC"; x.fillRect(X, Y, 128, 160); x.fillStyle = "#101B36"; x.font = "900 " + (t.length > 2 ? 66 : 84) + "px Jost, sans-serif"; x.fillText(t, X + 64, Y + 62); x.fillStyle = "#C2452D"; for (let j = 0; j <= k; j++) { x.beginPath(); x.moveTo(X, Y + 146 - j * 20); x.lineTo(X + 128, Y + 118 - j * 20); x.lineTo(X + 128, Y + 128 - j * 20); x.lineTo(X, Y + 156 - j * 20); x.fill(); } });
  x.fillStyle = "#F6F4EC"; x.fillRect(384, AT - 160, 128, 160); x.fillStyle = "#101B36"; for (let j = 0; j < 20; j++) for (let i = 0; i < 16; i++) if ((i + j) % 2) x.fillRect(384 + i * 8, AT - 160 + j * 8, 8, 8);
  const t = new T.CanvasTexture(c); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; }; return t;
}

/* ---------- O material das obras ---------- */
export function materialObra(tex) {
  return new T.ShaderMaterial({
    uniforms: Object.assign({}, U, { uPlacas: { value: tex } }), side: T.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 aCor; attribute vec2 aUv; varying vec3 vP, vN; varying vec4 vC; varying vec2 vU; void main() { vP = position; vN = normal; vC = aCor; vU = aUv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: LUZ + /* glsl */`
      uniform sampler2D uPlacas; varying vec3 vP, vN; varying vec4 vC; varying vec2 vU;
      float acaso(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float risco(float x, float a, float b, float w) { return clamp((x - a) / w + .5, 0., 1.) - clamp((x - b) / w + .5, 0., 1.); }
      void main() {
        int t = int(vC.a * 255. + .5); vec3 c = clara(vC.rgb), N = normalize(vN), brilhoCor = vec3(0.); if (!gl_FrontFacing) N = -N;
        vec2 u = vU, w = fwidth(u) + 1e-4; float bri = 0., rug = 1., direto = 1.;
        if (t == ${PLACA}) { if (gl_FrontFacing) { c = clara(texture2D(uPlacas, u).rgb) * .92; bri = .04; } else c = vec3(.09); }
        else if (t == ${CADEIRAS} || t == ${SOMBRIO}) { vec2 g = vec2(u.x / .56, u.y / .9), f = fract(g); float q = smoothstep(.3, .9, max(w.x / .56, w.y / .9)); c *= mix(step(.1, f.x) * (.35 + .65 * smoothstep(.0, .5, f.y)), .66, q); if (t == ${SOMBRIO}) direto = 0.; }
        else if (t == ${PNEUS}) { vec2 g = vec2(u.x / .64, u.y / .25), f = fract(g) - .5; float q = clamp(max(w.x / .64, w.y / .25), 0., 1.), topo = step(.74, u.y), r = sqrt(max(0., 1. - 4. * f.x * f.x)); vec3 p = vec3(.018, .018, .02) * mix(r * (1.2 - 3. * f.y * f.y), .62, smoothstep(.4, 1., q)) * 1.6; c = mix(p, c * mix(.55 + .45 * r, .85, smoothstep(.4, 1., q)), topo); bri = .05; }
        else if (t == ${RAIL}) { float v = u.y, o = .5 + .5 * cos((v - .3) * 20.9); if (v < .26 || v > .86) { if (abs(fract(u.x * .25) - .5) > .018 + w.x * .1 || v > .9) discard; c *= .55; } else { c *= .62 + .5 * o; bri = .22 * o; } }
        else if (t == ${MURO}) { float j = risco(abs(fract(u.x * .25) - .5) * 4., 0., .025, w.x); c *= (1. - .45 * j) * (.8 + .2 * smoothstep(0., .5, u.y)) * (.86 + .28 * texture2D(uRuido, u * vec2(.05, .4)).g); }
        else if (t == ${CHAPA}) { float o = abs(fract(u.x * 1.7) - .5) * 2., q = smoothstep(.3, .9, w.x * 1.7); c *= mix(.84 + .26 * smoothstep(.1, .6, o), 1., q) * (.9 + .2 * texture2D(uRuido, u * .021).g); bri = .34; rug = .3; }
        else if (t == ${VIDRO}) { vec2 g = vec2(u.x / 1.6, u.y / 3.3), f = fract(g); float cx = max(risco(f.x, 0., .07, w.x / 1.6), max(risco(f.y, 0., .16, w.y / 3.3), risco(f.y, .92, 1., w.y / 3.3))), a = acaso(floor(g)); c = mix(vec3(.02, .032, .045) * (.6 + .9 * a), c, cx); bri = .62 * (1. - cx); rug = 0.; }
        else if (t == ${BOXES}) { float f = fract(u.x / 7.6) * 7.6, p = risco(f, .7, 6.9, w.x) * step(u.y, 4.1), n = floor(u.x / 7.6); vec3 d = mix(vec3(.05, .052, .06), vec3(.2, .2, .21), smoothstep(3.9, .6, u.y)) + vec3(.4, .42, .44) * risco(u.y, 3.35, 3.5, w.y) * risco(f, 1.6, 6., w.x); d = mix(d, mod(n, 3.) < .5 ? vec3(.05, .13, .4) : mod(n, 3.) < 1.5 ? vec3(.45, .05, .04) : vec3(.4, .38, .33), risco(abs(f - 3.8), 1.7, 2.9, w.x) * step(u.y, 2.6) * .8); c = mix(c, d, p); direto = 1. - p; }
        else if (t == ${SOLAR}) { vec2 f = abs(fract(u / vec2(1.05, 1.75)) - .5); c = mix(vec3(.012, .03, .1), vec3(.2, .25, .33), max(risco(f.x, .465, .6, w.x), risco(f.y, .475, .6, w.y / 1.75)) * .7); bri = .8; rug = .1; }
        else if (t == ${DEGRAU}) { float f = fract(u.y / 1.7), q = smoothstep(.4, 1.1, w.y / 1.7); c *= mix(.58 + .42 * smoothstep(.0, .3, f), .87, q) * (.8 + .4 * texture2D(uRuido, u * .03).g); }
        else if (t == ${LUME}) { brilhoCor = c * 2.2; c *= .2; }
        else if (t == ${AGUA}) { vec2 q = vP.xz; N = normalize(vec3((texture2D(uRuido, q * .06 + uTempo * .004).g - .5) * .14, 1., (texture2D(uRuido, q.yx * .05 - uTempo * .005).g - .5) * .14)); bri = 1.; rug = 0.; }
        else c *= .9 + .2 * texture2D(uRuido, u * .07 + vP.xz * .03).g;
        vec3 o = c * (uCorSol * max(dot(N, uSol), 0.) * direto + mix(uSolo, uCeu, N.y * .5 + .5) * (direto < .5 ? .55 : 1.)) + brilhoCor;
        if (bri > 0.) { vec3 V = normalize(vP - cameraPosition), R = reflect(V, N); float f = .05 + .95 * pow(1. - max(dot(-V, N), 0.), 5.); R.y = abs(R.y); o += ceu(normalize(R + vec3(0., rug * .4, 0.))) * bri * mix(f, .3, rug) + uCorSol * pow(max(dot(R, uSol), 0.), mix(260., 14., rug)) * bri * direto * .7; }
        gl_FragColor = vec4(fim(neblina(o, vP)), 1.);
      }`
  });
}
/* O público: filas de pé, uma face por fila; cada quadrado de 56 cm é uma pessoa ou um lugar vazio. Ao longe fica a cor média. */
const materialGente = () => new T.ShaderMaterial({
  uniforms: U, side: T.DoubleSide, alphaToCoverage: true,
  vertexShader: `attribute vec4 aCor; attribute vec2 aUv; varying vec3 vP; varying vec2 vU; varying float vS; void main() { vP = position; vU = aUv; vS = aCor.a * 255.; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  fragmentShader: LUZ + /* glsl */`varying vec3 vP; varying vec2 vU; varying float vS;
    float acaso(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec3 roupa(float h) { return h < .3 ? vec3(.72, .71, .68) : h < .42 ? vec3(.52, .05, .045) : h < .54 ? vec3(.05, .12, .4) : h < .62 ? vec3(.74, .42, .04) : h < .69 ? vec3(.04, .24, .11) : h < .85 ? vec3(.05, .05, .07) : vec3(.28, .48, .7); }
    void main() {
      vec2 i = floor(vec2(vU.x / .56, vU.y / 4.)), f = vec2(fract(vU.x / .56) * .56 - .28, fract(vU.y / 4.) * 4.); float w = fwidth(vU.x) + 1e-3, wy = fwidth(vU.y) + 1e-3, h = acaso(i), h2 = acaso(i + 37.), cheio = step(h, .42 + .62 * (texture2D(uRuido, vec2(i.x * .021, i.y * .043)).b - .1));
      f.x += (h2 - .5) * .1; f.y -= .1 * h + .09 * max(0., sin(uTempo * (3. + 4. * h) + h2 * 40.)) * step(.8, h2 * .4 + h * .8);
      float om = .2 - max(0., f.y - .42) * .75, corpo = clamp((om - abs(f.x)) / w + .5, 0., 1.) * clamp((.6 - f.y) / wy + .5, 0., 1.), cab = clamp((.115 - length((f - vec2(0., .73)) * vec2(1., .88))) / max(w, wy) + .5, 0., 1.);
      float a = max(corpo, cab) * cheio, q = smoothstep(.12, .4, w); vec3 c = mix(roupa(h2) * (.6 + .5 * smoothstep(.1, .5, f.y)), mix(vec3(.5, .29, .19), vec3(.07, .045, .03), step(.76, f.y + f.x * .3 * (h - .5))) * (.6 + .7 * h), cab * step(.55, f.y));
      a = mix(a, .8 * smoothstep(1.05, .55, fract(vU.y / 4.) * 4.), q); c = mix(c, mix(roupa(texture2D(uRuido, vU * vec2(.11, .013)).g * 1.7 - .35), vec3(.2, .16, .16), .42) * .8, q); if (a < .06) discard;
      vec3 o = c * (uCorSol * (vS > .5 ? 0. : .55) + mix(uSolo, uCeu, .6) * (vS > .5 ? .8 : 1.)); gl_FragColor = vec4(fim(neblina(o, vP)), a);
    }`
});
/* Redes de proteção: fios que, ao longe, passam a um véu. */
const materialRede = () => new T.ShaderMaterial({
  uniforms: U, side: T.DoubleSide, transparent: true, depthWrite: false,
  vertexShader: `attribute vec2 aUv; varying vec3 vP; varying vec2 vU; void main() { vP = position; vU = aUv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  fragmentShader: LUZ + /* glsl */`varying vec3 vP; varying vec2 vU;
    void main() { vec2 u = vU, d = vec2(u.x + u.y, u.x - u.y) / .11, w = fwidth(d) + 1e-3, f = abs(fract(d) - .5), k = clamp((f - .5 + .07) / w + .5, 0., 1.); float q = smoothstep(.25, .8, max(w.x, w.y)), a = mix(max(k.x, k.y) * .8, .17, q), wy = fwidth(u.y) + 1e-3, wx = fwidth(u.x) + 1e-3;
      float cabo = clamp((.02 - abs(fract(u.y / .62) - .5) * .62) / wy + .5, 0., 1.) * min(1., .04 / wy), poste = clamp((.055 - abs(fract(u.x / 4.) - .5) * 4.) / wx + .5, 0., 1.) * min(1., .11 / wx); a = max(a, max(cabo * .7, poste)); vec3 c = mix(vec3(.2, .21, .22), vec3(.34, .35, .36), poste) * (uCorSol * .45 + uCeu * .6); gl_FragColor = vec4(fim(neblina(c, vP)), a); }`
});

/* ---------- Tudo no sítio ---------- */
export function mundo(P, W, rnd) {
  const n = P.n, M = P.M, D = globalThis.SALA_CIRCUITO, grupo = new T.Group(), mat = materialObra(placas()), rede = materialRede(), povo = materialGente(), alt = W.altura, S = s => ((Math.round(s / P.ds) % n) + n) % n;
  const ponto = (i, d, y) => [P.x[i] - P.tz[i] * d, y, P.z[i] + P.tx[i] * d], limite = (i, lado) => lado ? P.dir[i] : -P.esq[i], chao = (i, d) => W.pistaY(i, d), poe = o => { if (o.p.length) grupo.add(o.malha(mat)); };
  /* Um bloco de bancada: o plano das cadeiras e as filas de gente, da frente (w0, y0) para trás (w1, y1) */
  const bancos = (o, g, f, u0, u1, w0, w1, y0, y1, filas, cor, sombra, semente) => { o.face(f(u1, w0, y0), f(u0, w0, y0), f(u0, w1, y1), f(u1, w1, y1), cor, sombra ? SOMBRIO : CADEIRAS, { h: filas * .9 }); for (let j = 0; j < filas; j++) { const t = (j + .55) / filas, w = w0 + (w1 - w0) * t, y = y0 + (y1 - y0) * t; g.face(f(u1, w, y), f(u0, w, y), f(u0, w, y + 1.05), f(u1, w, y + 1.05), COR.branco, sombra ? 1 : 0, { u: semente * 97 + j * 13, v: (semente * 17 + j) * 4, h: 1.05 }); } };
  const senta = g => { if (g.p.length) { const m = g.malha(povo); m.renderOrder = 5; grupo.add(m); } };
  const rumo = i => Math.atan2(P.tz[i], P.tx[i]), somb = []; /* somb: polígonos e alturas que fazem sombra no chão */

  /* Muros, pneus e rails, de 4 em 4 m, em troços de 200 m */
  const tipos = [D.tipoE, D.tipoD], TROCO = 100, faixas = [COR.verde, COR.branco, COR.vermelho, COR.branco];
  for (let i0 = 0; i0 < n; i0 += TROCO) {
    const o = new Obra(), r = new Obra();
    for (const lado of [0, 1]) for (let i = i0; i < Math.min(n, i0 + TROCO); i += 2) {
      const k = (i + 2 > n ? 0 : i + 2) % n, t = +tipos[lado][Math.round(i * M / n) % M], sg = lado ? 1 : -1, a = limite(i, lado), b = limite(k, lado), run = Math.abs(a) - P.meia[i], ya = chao(i, a), yb = chao(k, b), s = i * P.ds, B = { u: s, w: 2 * P.ds };
      const f = (y0, y1, e0, e1, cor, pad, m = {}) => { const q = [ponto(i, a + sg * e0, ya + y0), ponto(k, b + sg * e0, yb + y0), ponto(k, b + sg * e1, yb + y1), ponto(i, a + sg * e1, ya + y1)]; if (lado) o.face(q[1], q[0], q[3], q[2], cor, pad, Object.assign({ u: s + 2 * P.ds, w: -2 * P.ds, v: Math.max(0, y0) }, m)); else o.face(q[0], q[1], q[2], q[3], cor, pad, Object.assign({}, B, { v: Math.max(0, y0) }, m)); };
      if (t === 3) { f(-.3, 1.1, 0, 0, COR.branco, MURO, { v: 0, sb: .9 }); f(1.1, 1.1, 0, .45, COR.vermelho, LISO); f(1.1, -.3, .45, .45, COR.branco, MURO); }
      else if (t === 1 || run > 17) { const c = faixas[(i >> 2) % 4]; f(-.3, 1.02, 0, 0, c, PNEUS, { v: 0, h: 1.02 }); f(1.02, 1.02, 0, .95, [c[0] * .8, c[1] * .8, c[2] * .8], LISO); f(1.02, -.4, .95, .95, COR.cinza, MURO); }
      else if (t === 2) { f(-.3, .98, 0, 0, COR.branco, MURO, { v: 0, sb: .85 }); f(.98, .98, 0, .3, COR.branco, LISO); f(.98, -.4, .3, .3, COR.creme, MURO); }
      else f(-.1, .9, .02, .02, [176, 180, 184], RAIL, { v: 0, h: .9 });
      if (!lado && t && run < 70) { const h = run < 17 ? .98 : 1.02, e = run < 17 ? .15 : .95; for (const [e0, y0, e1, y1] of [[e, h, e, 3.5], [e, 3.5, e - .5, 4.1]]) r.face(ponto(i, a + sg * e0, ya + y0), ponto(k, b + sg * e0, yb + y0), ponto(k, b + sg * e1, yb + y1), ponto(i, a + sg * e1, ya + y1), COR.cinza, 0, { u: s, w: 2 * P.ds, v: y0 }); }
    }
    poe(o); if (r.p.length) { const m = r.malha(rede); m.renderOrder = 60; grupo.add(m); }
  }

  /* Placas: por fora das curvas, na reta da meta e as distâncias antes das travagens */
  { const o = new Obra(); let q = 0; const l = LETRAS.length, prega = (s, lado, w, h, y, e, cel) => { const i = S(s - w / 2), k = S(s + w / 2), a = limite(i, lado), b = limite(k, lado), sg = lado ? 1 : -1; if (Math.abs(a - b) > 3) return; const A = ponto(i, a - sg * e, chao(i, a) + y), B = ponto(k, b - sg * e, chao(k, b) + y); if (lado) o.placa(B, A, h, cel); else o.placa(A, B, h, cel); };
    for (let s = -190; s < 560; s += 11) prega(s, 0, 8, .94, .03, .04, q++ % l);
    P.curvas.forEach(c => { const fora = c.lado > 0 ? 0 : 1; for (let s = c.a - 30; s < c.b + 50; s += 11.5) { const i = S(s), run = Math.abs(limite(i, fora)) - P.meia[i]; prega(s, fora, 9, 1.05, run > 17 ? 1.12 : .03, run > 17 ? -.8 : .04, q++ % l); } });
    for (const [a, lado] of [[640, 0], [950, 0], [1665, 1], [2275, 0], [2640, 1], [2985, 0], [3405, 1], [3965, 0]]) [150, 100, 50].forEach((m, j) => { const i = S(a - m), sg = lado ? 1 : -1, d = sg * Math.min(P.meia[i] + 5.5, Math.abs(limite(i, lado)) - .4), y = chao(i, d), A = ponto(i, d - .55, y + .55), B = ponto(i, d + .55, y + .55); o.placa(A, B, 1.35, 102 - j); o.coluna(...ponto(i, d, y - .2), y + .6, P.z[i] + P.tx[i] * d, .05, COR.escuro, 4); });
    poe(o); }

  bancada(); boxes(); torre(); ponte(); portico(); socalcos(); predios(); paineis(); agua(); postos();

  /* A bancada grande: cobertura de chapa inclinada sobre colunas brancas, 374 m ao longo da reta */
  function bancada() {
    const [cx, cz, L, B, ang] = MAPA.predios[0], f = onde(cx, cz, ang * Math.PI / 180), o = new Obra(), g = new Obra(), h = L / 2, y = alt(cx, cz) - .3, w0 = -B / 2, w1 = B / 2, cad = [[30, 79, 163], [226, 224, 216], [30, 79, 163], [194, 69, 45]];
    for (let j = 0; j < 17; j++) { /* blocos de cadeiras com escadas pelo meio */
      const a = -h + j * 22, b = a + 20.8; bancos(o, g, f, a, b, w0 + .6, 6.5, y + 2.3, y + 12.6, 17, cad[j % 4], true, j); o.face(f(b + 1.2, w0 + .6, y + 2.25), f(b, w0 + .6, y + 2.25), f(b, 6.5, y + 12.55), f(b + 1.2, 6.5, y + 12.55), [170, 168, 162], DEGRAU, { sb: .6, sc: .45 });
      o.face(f(b + .6, w0 - .8, y + 17.6), f(b + .6, 9.6, y + 14.2), f(b + .6, 9.6, y + 15), f(b + .6, w0 - .8, y + 18.4), COR.branco, LISO, { sb: .75, sc: .75 }); /* vigas brancas por baixo da cobertura */
    }
    o.face(f(h, w0, y), f(-h, w0, y), f(-h, w0, y + 2.9), f(h, w0, y + 2.9), COR.branco, MURO, { sb: .8 }); o.face(f(-h, 6.5, y + 12.6), f(h, 6.5, y + 12.6), f(h, 6.5, y + 15.2), f(-h, 6.5, y + 15.2), COR.escuro, VIDRO);
    o.face(f(h, 6.5, y + 12.6), f(-h, 6.5, y + 12.6), f(-h, 6.5, y + 15.2), f(h, 6.5, y + 15.2), [90, 96, 108], VIDRO); o.face(f(-h, 8, y - 1), f(h, 8, y - 1), f(h, 8, y + 12.6), f(-h, 8, y + 12.6), COR.branco, LISO, { sb: .8 });
    for (const u of [-h, h]) { const a = f(u, w0, y), b = f(u, 8, y), c = f(u, 8, y + 12.6), d = f(u, w0, y + 2.3); if (u < 0) o.face(a, b, c, d, COR.branco, LISO); else o.face(b, a, d, c, COR.branco, LISO); }
    const C = (u, w, d = 0) => f(u, w, y + 18.6 - (w - w0 + 1.5) * .155 + d); /* a cobertura desce para trás */
    o.face(C(-h - 3, w1 + 3), C(h + 3, w1 + 3), C(h + 3, w0 - 1.5), C(-h - 3, w0 - 1.5), COR.chapa, CHAPA); o.face(C(-h - 3, w0 - 1.5, -.7), C(h + 3, w0 - 1.5, -.7), C(h + 3, w1 + 3, -.7), C(-h - 3, w1 + 3, -.7), [206, 212, 222], LISO);
    o.face(C(h + 3, w0 - 1.5, -.7), C(-h - 3, w0 - 1.5, -.7), C(-h - 3, w0 - 1.5), C(h + 3, w0 - 1.5), COR.branco, LISO); o.face(C(-h - 3, w1 + 3, -.7), C(h + 3, w1 + 3, -.7), C(h + 3, w1 + 3), C(-h - 3, w1 + 3), COR.branco, LISO);
    for (const s of [-1, 1]) { const u = s * (h + 3), q = [C(u, w0 - 1.5, -.7), C(u, w1 + 3, -.7), C(u, w1 + 3), C(u, w0 - 1.5)]; if (s < 0) o.face(...q, COR.branco); else o.face(q[1], q[0], q[3], q[2], COR.branco); }
    for (let j = 0; j <= 16; j++) { const q = f(-h + 4 + j * (L - 8) / 16, w1 - .5, 0); o.coluna(q[0], y - 2, y + 15, q[2], .55, COR.branco, 8); }
    for (let j = 0; j < 5; j++) { const u = -120 + j * 60; o.placa(f(u + 15, w0 - 1.62, y + 17.2), f(u - 15, w0 - 1.62, y + 17.2), 2.1, [12, 0, 11, 0, 12][j]); }
    poe(o); senta(g); somb.push([[f(-h - 3, w0 - 1.5), f(h + 3, w0 - 1.5), f(h + 3, w1 + 3), f(-h - 3, w1 + 3)], 16.5, false], [[f(-h, w0), f(h, w0), f(h, 8), f(-h, 8)], 9, true]);
  }
  /* As boxes: portas em baixo, vidro em cima, cobertura clara; e os toldos no muro das boxes */
  function boxes() {
    const [cx, cz, L, B, ang] = MAPA.predios[1], f = onde(cx, cz, ang * Math.PI / 180), o = new Obra(), h = L / 2, y = alt(cx, cz) - .2, w = B / 2;
    o.caixa(f, -h, h, -w, w, y, y + 4.9, COR.creme, BOXES, { lados: LISO, topo: null }); o.caixa(f, -h + 2, h - 2, -w + 2.4, w - 2.4, y + 4.9, y + 9, COR.branco, VIDRO, { topo: null }); o.caixa(f, -h - 1, h + 1, -w - .6, w + .6, y + 4.7, y + 5.15, COR.branco, LISO, { topo: COR.areia, baixo: COR.branco });
    o.caixa(f, -h - 1.5, h + 1.5, -w - .4, w + .4, y + 9, y + 9.7, COR.branco, LISO, { topo: [206, 190, 158], baixo: [170, 164, 150] }); for (let j = 0; j < 12; j++) o.caixa(f, -h + 14 + j * 30, -h + 18 + j * 30, -2, 2, y + 9.7, y + 11.3, COR.cinza);
    for (let j = 0; j < 6; j++) { const u = -h + 34 + j * 60; o.placa(f(u - 11, w + .66, y + 5.35), f(u + 11, w + .66, y + 5.35), 1.5, [13, 6, 11, 4, 2, 13][j]); }
    for (let j = 0; j < 10; j++) { const i = S(20 + j * 34), g = onde(...((q) => [q[0], q[2]])(ponto(i, P.dir[i] + 1.5, 0)), rumo(i)), b = chao(i, P.dir[i]); o.caixa(g, -2.6, 2.6, -.5, 1, b + .9, b + 2, [COR.azulejo, COR.branco, COR.vermelho][j % 3], LISO, { topo: COR.escuro }); o.caixa(g, -2.8, 2.8, -.9, 1.4, b + 2.9, b + 3.05, COR.branco, LISO, { baixo: COR.cinza }); for (const u of [-2.6, 2.6]) o.caixa(g, u - .05, u + .05, .9, 1, b, b + 2.9, COR.escuro); }
    for (let j = 0; j < 16; j++) { const u = -h + 12 + j * 22 + rnd() * 3, v = -w - 22 - rnd() * 6, c = [COR.branco, COR.azulejo, COR.branco, COR.vermelho, COR.creme, COR.escuro][j % 6], q = f(u, v, 0), b = alt(q[0], q[2]); o.caixa(f, u, u + 15, v, v - 2.6, b + .6, b + 4, c, LISO, { topo: COR.branco }); o.caixa(f, u + 15.4, u + 17.8, v, v - 2.5, b + .4, b + 3.4, c, LISO); } /* camiões no parque das equipas */
    poe(o); somb.push([[f(-h - 1.5, -w), f(h + 1.5, -w), f(h + 1.5, w), f(-h - 1.5, w)], 9.6, true]);
  }
  /* A torre redonda, em anéis claros e vidro */
  function torre() {
    const [cx, cz, L] = MAPA.predios[2], o = new Obra(), y = alt(cx, cz) - .5, R = L / 2 - 1.5, N = 30, anel = (r, y0, y1, cor, pad, r1 = r, m) => { for (let j = 0; j < N; j++) { const a = j / N * 6.2832, b = (j + 1) / N * 6.2832; o.face([cx + r * Math.cos(b), y0, cz + r * Math.sin(b)], [cx + r * Math.cos(a), y0, cz + r * Math.sin(a)], [cx + r1 * Math.cos(a), y1, cz + r1 * Math.sin(a)], [cx + r1 * Math.cos(b), y1, cz + r1 * Math.sin(b)], cor, pad, Object.assign({ u: j * 6.2832 * r / N }, m)); } };
    anel(R - 3, y, y + 4, [150, 60, 48], LISO); let b = y + 4;
    for (let k = 0; k < 4; k++) { const r = R - (k === 3 ? 2.5 : 0); anel(r - 2, b, b, COR.cinza, LISO, r); anel(r, b, b + 1.25, COR.branco, CHAPA); anel(r, b + 1.25, b + 1.25, COR.branco, LISO, r - 1.6); anel(r - 1.6, b + 1.2, b + 3.9, COR.branco, VIDRO, r - 1.6, { v: .55, h: 2.7 }); b += 3.9; }
    anel(R - 1, b, b + .8, COR.branco, LISO); anel(R - 1, b + .8, b + 1.2, COR.creme, LISO, 0); anel(R - 3, b, b, COR.cinza, LISO, R - 1); o.coluna(cx, b, b + 9, cz, .12, COR.branco, 4); poe(o); somb.push([Array.from({ length: 16 }, (_, j) => [cx + R * Math.cos(j * .3927), 0, cz + R * Math.sin(j * .3927)]), 20, true]);
  }
  /* A ponte de lados brancos, à saída da curva 3 */
  function ponte() {
    const i = S(1066), o = new Obra(), a = rumo(i) + Math.PI / 2 + .12, f = onde(P.x[i], P.z[i], a), y = P.y[i] + 5.6, L = Math.max(P.esq[i], P.dir[i]) + 7; o.caixa(f, -L, L, -2.6, 2.6, y, y + .7, [196, 194, 188], LISO, { baixo: COR.cinza }); for (const w of [-2.6, 2.6]) o.caixa(f, -L, L, w - .1, w + .1, y, y + 2.3, COR.branco, LISO);
    o.placa(f(9, -2.72, y + .45), f(-9, -2.72, y + .45), 1.7, 13); o.placa(f(-9, 2.72, y + .45), f(9, 2.72, y + .45), 1.7, 12);
    for (const u of [-L + 1.5, L - 1.5]) { const q = f(u, 0, 0), b = alt(q[0], q[2]) - 1.5; o.caixa(f, u - 1.4, u + 1.4, -2.4, 2.4, b, y, COR.creme, LISO); } poe(o); somb.push([[f(-L, -2.6), f(L, -2.6), f(L, 2.6), f(-L, 2.6)], 6.4, false]);
  }
  /* O pórtico da meta, com as luzes viradas para quem chega */
  function portico() {
    const i = S(0), o = new Obra(), f = onde(P.x[i], P.z[i], rumo(i) + Math.PI / 2), y = P.y[i], e = -P.esq[i] - .8, d = P.dir[i] + 1.4; for (const u of [e, d]) o.caixa(f, u - .5, u + .5, -.5, .5, y - .6, y + 9.4, COR.vermelho, LISO); o.caixa(f, e, d, -.6, .6, y + 7, y + 9.4, COR.escuro, LISO, { baixo: COR.preto });
    /* quem chega vem do lado +w (o rumo da pista é −w neste referencial) */ o.placa(f(-10.6, .66, y + 7.15), f(10.6, .66, y + 7.15), 2.1, 12); o.placa(f(10.6, -.66, y + 7.15), f(-10.6, -.66, y + 7.15), 2.1, 0);
    for (const u of [-12.4, 12.4]) o.placa(f(u - 1.3, .67, y + 7.15), f(u + 1.3, .67, y + 7.15), 2.1, 103); for (let j = 0; j < 5; j++) o.caixa(f, -3.5 + j * 1.6, -2.4 + j * 1.6, .3, .8, y + 5.9, y + 7, COR.preto, LISO, { baixo: COR.preto });
    poe(o); somb.push([[f(e, -.6), f(d, -.6), f(d, .6), f(e, .6)], 8.2, false]);
  }
  /* Socalcos com público à volta do circuito: pintados de azul e branco na primeira curva, brancos no alto, vermelhos e brancos ao fundo */
  function socalcos() {
    let o = new Obra(), g = new Obra(), k = 0; MAPA.socalcos.slice().sort((a, b) => Math.atan2(a[1], a[0] - 200) - Math.atan2(b[1], b[0] - 200)).forEach(([cx, cz, L, B, ang]) => {
      let m = 1e9, q = 0; for (let i = 0; i < n; i += 4) { const e = (cx - P.x[i]) * (cx - P.x[i]) + (cz - P.z[i]) * (cz - P.z[i]); if (e < m) { m = e; q = i; } }
      let a = (ang + 90) * Math.PI / 180; if (-Math.sin(a) * (P.x[q] - cx) + Math.cos(a) * (P.z[q] - cz) > 0) a += Math.PI; /* w negativo é o lado da pista */
      const f = onde(cx, cz, a), h = L / 2 - .4, w0 = -B / 2, w1 = B / 2, p = f(0, w0), t = f(0, w1), y0 = Math.max(alt(p[0], p[2]), alt(cx, cz) - 2.4) + .5, y1 = Math.max(y0 + B * .27, alt(t[0], t[2]) + .8), azul = cz < -590, fundo = cz > 250;
      for (let j = 0; j < 4; j++) { const u0 = -h + j * L / 4, c = azul ? ((j + k) % 2 ? COR.branco : COR.ceu) : fundo ? (k % 2 ? COR.branco : [196, 66, 52]) : [232, 230, 224]; bancos(o, g, f, u0, u0 + L / 4 - 1.1, w0, w1, y0, y1, 11, c, false, k * 4 + j + 40); }
      o.face(f(h, w0, y0 - .06), f(-h, w0, y0 - .06), f(-h, w1, y1 - .06), f(h, w1, y1 - .06), [206, 202, 192], DEGRAU); o.face(f(h, w0, y0 - 3), f(-h, w0, y0 - 3), f(-h, w0, y0 + .9), f(h, w0, y0 + .9), azul ? COR.azul : COR.branco, LISO); o.face(f(-h, w1, y0 - 2), f(h, w1, y0 - 2), f(h, w1, y1 + 1.1), f(-h, w1, y1 + 1.1), COR.branco, LISO);
      for (const s of [-1, 1]) { const w = [f(s * h, w0, y0 - 3), f(s * h, w1, y0 - 3), f(s * h, w1, y1 + .5), f(s * h, w0, y0 + .5)]; if (s < 0) o.face(...w, COR.branco); else o.face(w[1], w[0], w[3], w[2], COR.branco); }
      somb.push([[f(-h, w1 - 1), f(h, w1 - 1), f(h, w1), f(-h, w1)], y1 - y0, true]); if (++k % 6 === 0) { poe(o); senta(g); o = new Obra(); g = new Obra(); }
    }); poe(o); senta(g);
  }
  function predios() {
    const o = new Obra(), alturas = { 5: 6.5, 6: 8.6, 9: 7, 12: 6.6, 13: 9.9, 15: 3.4 }; MAPA.predios.forEach((b, k) => { if (k < 3) return; const [cx, cz, L, B, ang] = b, f = onde(cx, cz, ang * Math.PI / 180), h = alturas[k] || 3.3, y = Math.min(alt(cx, cz), alt(...((q) => [q[0], q[2]])(f(L / 2, 0)))) - .4, vid = h > 5; o.caixa(f, -L / 2, L / 2, -B / 2, B / 2, y, y + h, COR.branco, vid ? VIDRO : LISO, { topo: null, a: { v: 0 } }); o.caixa(f, -L / 2 - .5, L / 2 + .5, -B / 2 - .5, B / 2 + .5, y + h, y + h + .6, vid ? COR.branco : [176, 92, 66], LISO, { topo: vid ? COR.areia : [168, 88, 62], baixo: COR.cinza }); somb.push([[f(-L / 2, -B / 2), f(L / 2, -B / 2), f(L / 2, B / 2), f(-L / 2, B / 2)], h, true]); }); poe(o);
  }
  /* Painéis solares a norte e carros no estacionamento */
  function paineis() {
    const o = new Obra(), dentro = (g, x, z) => { let r = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) if ((g[i][1] > z) !== (g[j][1] > z) && x < (g[j][0] - g[i][0]) * (z - g[i][1]) / (g[j][1] - g[i][1]) + g[i][0]) r = !r; return r; }, sol = solta(MAPA.solar), caixa = g => g.reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])], [1e9, 1e9, -1e9, -1e9]), [a, b, c, d] = caixa(sol);
    for (let z = b + 4; z < d; z += 7.5) { let x0 = null; for (let x = a; x <= c + 6; x += 6) { const e = x <= c && dentro(sol, x, z); if (e && x0 === null) x0 = x; else if ((!e || x - x0 > 40) && x0 !== null) { if (x - x0 > 8) { const y0 = alt(x0, z), y1 = alt(x - 6, z); o.face([x0, y0 + .7, z + 1.8], [x - 6, y1 + .7, z + 1.8], [x - 6, y1 + 2.5, z - 1.6], [x0, y0 + 2.5, z - 1.6], COR.azul, SOLAR); } x0 = e ? x : null; } } }
    poe(o); const e = new Obra(), cores = [[214, 214, 212], [60, 62, 66], [150, 154, 158], [30, 44, 80], [160, 30, 28], [236, 236, 232], [96, 100, 104], [40, 74, 60]], ang = MAPA.predios[0][4] * Math.PI / 180;
    MAPA.parque.forEach(g => { const p = solta(g), [x0, z0, x1, z1] = caixa(p); if ((x1 - x0) * (z1 - z0) < 6000 || x1 > 0) return; const f = onde((x0 + x1) / 2, (z0 + z1) / 2, ang), R = Math.hypot(x1 - x0, z1 - z0) / 2; for (let w = -R; w < R; w += 8.4) for (let u = -R; u < R; u += 2.75) { if (rnd() > .2) continue; const q = f(u, w, 0); if (!dentro(p, q[0], q[2])) continue; const y = alt(q[0], q[2]), c = cores[rnd() * cores.length | 0], k = onde(q[0], q[2], ang + Math.PI / 2); e.caixa(k, -2.1, 2.1, -.88, .88, y + .3, y + .95, c, LISO, { topo: c }); e.caixa(k, -1.3, .9, -.76, .76, y + .95, y + 1.5, COR.preto, LISO, { topo: c }); } }); poe(e);
  }
  function agua() { const o = new Obra(); MAPA.agua.forEach(g => { const p = solta(g), f = new T.Shape(); let y = 1e9; p.forEach((q, i) => { f[i ? "lineTo" : "moveTo"](q[0], -q[1]); y = Math.min(y, alt(q[0], q[1])); }); const s = new T.ShapeGeometry(f), a = s.attributes.position.array, k = o.p.length / 3; y += .35; for (let i = 0; i < a.length; i += 3) { o.p.push(a[i], y, -a[i + 1]); o.n.push(0, 127, 0, 0); o.c.push(18, 34, 48, AGUA); o.u.push(a[i], a[i + 1]); } for (const q of s.index.array) o.i.push(q + k); s.dispose(); }); poe(o); }
  /* Postos dos comissários, com o painel de luzes virado para quem chega */
  function postos() {
    const o = new Obra(); for (const [s, lado] of [[560, 0], [780, 0], [940, 0], [1180, 1], [1420, 0], [1660, 1], [1880, 1], [2130, 0], [2330, 0], [2560, 0], [2760, 1], [2960, 0], [3110, 0], [3300, 1], [3480, 1], [3660, 0], [3870, 0], [4080, 0], [4290, 0], [4500, 0]]) { const i = S(s), sg = lado ? 1 : -1, d = limite(i, lado) + sg * 2.4, y = chao(i, limite(i, lado)), q = ponto(i, d, 0), f = onde(q[0], q[2], rumo(i)); o.caixa(f, -1.3, 1.3, -.9, .9, y, y + 1.1, COR.laranja, LISO, { topo: null }); o.caixa(f, -1.3, 1.3, -.9, .9, y + 1.1, y + 2.3, COR.branco, VIDRO, { topo: null }); o.caixa(f, -1.6, 1.6, -1.2, 1.2, y + 2.3, y + 2.5, COR.branco, LISO, { baixo: COR.cinza }); o.caixa(f, 1.9, 2.1, -.75, .75, y + 1.2, y + 2.4, COR.preto, LISO, {}); o.face(f(1.88, -.62, y + 1.32), f(1.88, .62, y + 1.32), f(1.88, .62, y + 2.28), f(1.88, -.62, y + 2.28), [30, 210, 90], LUME); } poe(o);
  }

  const mato = vegetacao(P, W, rnd); grupo.add(mato);

  /* Sombras no chão das coisas grandes: desenham-se de cima, uma vez por hora do dia */
  const tela = document.createElement("canvas"), x = tela.getContext("2d"), E = .8; tela.width = Math.round(QUADRO.w * E); tela.height = Math.round(QUADRO.h * E); const ts = new T.CanvasTexture(tela); ts.flipY = false; ts.minFilter = ts.magFilter = T.LinearFilter; ts.generateMipmaps = false; U.uSombra.value = ts; U.uSombraT.value.set(QUADRO.x, QUADRO.z, 1 / QUADRO.w, 1 / QUADRO.h);
  function hora() {
    const s = U.uSol.value, kx = -s.x / s.y, kz = -s.z / s.y; x.fillStyle = "#000"; x.fillRect(0, 0, tela.width, tela.height); x.fillStyle = "#e6e6e6";
    const L = g => { x.beginPath(); g.forEach((q, i) => x[i ? "lineTo" : "moveTo"]((q[0] - QUADRO.x) * E, (q[1] - QUADRO.z) * E)); x.closePath(); x.fill(); }; for (const [g, h, solido] of somb) { const a = g.map(q => [q[0], q[2]]), b = a.map(q => [q[0] + kx * h, q[1] + kz * h]); L(b); if (solido) { L(a); for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; L([a[i], a[j], b[j], b[i]]); } } } ts.needsUpdate = true;
  }
  hora(); return { grupo, hora };
}

/* ---------- O mato: arbustos e árvores baixas sempre virados para a câmara, com o volume pintado pela luz ---------- */
function vegetacao(P, W, rnd) {
  const c = document.createElement("canvas"), x = c.getContext("2d"), Q = 128; c.width = Q * 4; c.height = Q * 2;
  /* vermelho: claridade; a transparência é o recorte. Quatro árvores em cima, quatro arbustos em baixo. */
  const bola = (X, Y, r, l) => { x.fillStyle = `rgb(${l},${l},${l})`; x.beginPath(); for (let j = 0; j <= 9; j++) { const a = j / 9 * 6.2832, q = r * (.78 + rnd() * .42); x[j ? "lineTo" : "moveTo"](X + q * Math.cos(a), Y + q * Math.sin(a)); } x.fill(); };
  const copa = (cx, cy, rx, ry, m, r0, r1) => { for (let k = 0; k < m; k++) { const a = rnd() * 6.2832, q = Math.sqrt(rnd()), px = cx + rx * q * Math.cos(a), py = cy + ry * q * Math.sin(a), v = (py - cy) / ry; bola(px, py, r0 + rnd() * (r1 - r0), Math.max(40, Math.min(255, 170 - v * 60 + (rnd() - .5) * 90 - (k < m * .4 ? 60 : 0)))); } };
  const tronco = (X, w, y0, y1) => { x.fillStyle = "rgb(70,70,70)"; x.fillRect(X - w / 2, y0, w, y1 - y0); };
  tronco(64, 6, 60, 126); copa(64, 44, 50, 17, 170, 3, 8); tronco(192, 8, 70, 126); copa(192, 58, 48, 38, 260, 3, 9); tronco(320, 5, 40, 126); copa(320, 44, 26, 38, 150, 3, 8); copa(312, 82, 20, 16, 50, 3, 7); tronco(448, 7, 80, 126); copa(448, 66, 38, 34, 190, 3, 8);
  copa(64, 214, 52, 34, 220, 3, 9); copa(192, 224, 56, 26, 200, 3, 8); copa(306, 226, 34, 24, 110, 3, 8); copa(346, 230, 26, 20, 80, 3, 7); copa(448, 208, 58, 42, 280, 3, 9);
  const t = new T.CanvasTexture(c); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; };
  const mat = new T.ShaderMaterial({
    uniforms: Object.assign({}, U, { uMato: { value: t } }), alphaToCoverage: true, side: T.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 aFolha; varying vec3 vP, vD; varying vec2 vU, vQ; varying float vT; void main() { vec2 q = aFolha.xy; float tipo = floor(aFolha.w), tom = fract(aFolha.w); vec3 a = position, d = cameraPosition - a; d.y = 0.; d = normalize(d); vec3 r = vec3(d.z, 0., -d.x); vD = d; vec3 p = a + r * q.x * aFolha.z + vec3(0., (q.y + .5) * aFolha.z, 0.); vP = p; vQ = q * 2.; vU = (vec2(mod(tipo, 4.), 1. - floor(tipo / 4.)) + q + .5) * vec2(.25, .5); vT = tom; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: LUZ + /* glsl */`uniform sampler2D uMato; varying vec3 vP, vD; varying vec2 vU, vQ; varying float vT;
      void main() { vec4 m = texture2D(uMato, vU); float a = clamp((m.a - .42) / max(fwidth(m.a), .02) + .5, 0., 1.); if (a < .1) discard; vec3 r = vec3(vD.z, 0., -vD.x), N = normalize(r * vQ.x * .9 + vec3(0., vQ.y * .7 + .35, 0.) + vD * .55); float l = m.r * m.r;
        vec3 c = mix(vec3(.045, .07, .022), vec3(.13, .135, .05), vT) * (.35 + 1.5 * l); vec3 o = c * (uCorSol * (max(dot(N, uSol), 0.) * .95 + .08) * (.35 + .9 * l) + mix(uSolo, uCeu, N.y * .5 + .5)); gl_FragColor = vec4(fim(neblina(o, vP)), a); }`
  });
  const D = MAPA, BL = 24, grupo = new T.Group(), blocos = {};
  const planta = (X, Z, tam, tipo, tom) => { const k = (Math.floor((X + 900) / 330)) + "," + Math.floor((Z + 1200) / 330), b = blocos[k] || (blocos[k] = []); b.push(X, W.altura(X, Z) - tam * .06, Z, tam, tipo + Math.min(.98, tom)); };
  for (let j = 0; j < D.vnz; j++) for (let i = 0; i < D.vnx; i++) {
    const t = W.verde[j * D.vnx + i]; if (!t) continue; const m = t === 1 ? 3 : t === 2 ? 2 : rnd() < .16 ? 1 : 0;
    for (let k = 0; k < m; k++) { const X = D.vx0 + (i + rnd()) * D.vcel, Z = D.vz0 + (j + rnd()) * D.vcel; if (W.dentro(X, Z) || W.perto(X, Z) < 80) continue; const arv = t === 1 ? rnd() < .72 : rnd() < .12; if (arv) planta(X, Z, 5.5 + rnd() * 4.5, rnd() * 4 | 0, rnd() * .6); else planta(X, Z, 1.8 + rnd() * 2.6, 4 + (rnd() * 4 | 0), .25 + rnd() * .75); }
  }
  /* a sebe por fora da vedação, entre a reta e o estacionamento */
  for (let s = 352; s < 640; s += 3.2) { const i = Math.round(s / P.ds) % P.n, d = -P.esq[i] - 6.5 - rnd() * 7; planta(P.x[i] - P.tz[i] * d, P.z[i] + P.tx[i] * d, 2.2 + rnd() * 2.4, 4 + (rnd() * 4 | 0), rnd() * .7); }
  for (const k in blocos) {
    const b = blocos[k], m = b.length / 5, p = new Float32Array(m * 12), f = new Float32Array(m * 16), id = new (m * 4 > 65535 ? Uint32Array : Uint16Array)(m * 6), g = new T.BufferGeometry();
    for (let i = 0; i < m; i++) { const [X, Y, Z, tam, tp] = [b[i * 5], b[i * 5 + 1], b[i * 5 + 2], b[i * 5 + 3], b[i * 5 + 4]], v = rnd() < .5 ? 1 : -1; [[-.5 * v, -.5], [.5 * v, -.5], [.5 * v, .5], [-.5 * v, .5]].forEach((q, j) => { p.set([X, Y, Z], (i * 4 + j) * 3); f.set([q[0], q[1], tam, tp], (i * 4 + j) * 4); }); id.set([0, 1, 2, 0, 2, 3].map(q => q + i * 4), i * 6); }
    g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("aFolha", new T.BufferAttribute(f, 4)); g.setIndex(new T.BufferAttribute(id, 1)); const o = new T.Mesh(g, mat); g.computeBoundingSphere(); g.boundingSphere.radius += 12; o.renderOrder = 4; grupo.add(o);
  }
  return grupo;
}
