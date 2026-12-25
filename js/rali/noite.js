/* Rali — a noite: a luz dos faróis, a lua, os candeeiros, o nevoeiro, o céu e as texturas, numa só conta partilhada por todos os materiais.
   Os faróis não são luzes do three.js: cada material calcula quanto deles lhe chega (farois()), que é mais leve e deixa desenhar o feixe. */
import * as T from "../vendor/three.js";

const cor = (r, g, b) => new T.Vector3(r, g, b);
/* O ambiente de cada troço, em luz linear. lua: altura e direção em graus; nev: nevoeiro fora e dentro das zonas dele (ou de chuva);
   longe: até onde se desenha, em metros (215 se não disser); mar: para que lado fica o mar, em graus; trovoada: relâmpagos ao longe. */
export const AMBIENTES = {
  xisto: { lua: [34, 300], corLua: cor(.105, .14, .22), amb: cor(.022, .032, .056), fundo: cor(.010, .013, .016), zenite: cor(.004, .009, .026), horizonte: cor(.022, .038, .075), corNev: cor(.014, .021, .038), nev: [.0042, .0042], estrelas: 1, terraA: cor(.37, .235, .135), terraB: cor(.20, .115, .062), matoA: cor(.105, .125, .042), matoB: cor(.15, .095, .045) },
  lua: { lua: [27, 150], corLua: cor(.085, .11, .155), amb: cor(.028, .038, .055), fundo: cor(.012, .016, .018), zenite: cor(.008, .014, .030), horizonte: cor(.040, .056, .085), corNev: cor(.030, .040, .056), nev: [.0065, .024], estrelas: .35, terraA: cor(.085, .088, .096), terraB: cor(.048, .050, .056), matoA: cor(.055, .115, .038), matoB: cor(.085, .075, .038) },
  planalto: { lua: [30, 62], corLua: cor(.20, .25, .36), amb: cor(.028, .040, .070), fundo: cor(.016, .020, .028), zenite: cor(.004, .010, .034), horizonte: cor(.030, .055, .115), corNev: cor(.022, .034, .062), nev: [.0017, .0017], longe: 330, estrelas: 1.25, terraA: cor(.40, .335, .255), terraB: cor(.235, .185, .135), matoA: cor(.165, .135, .070), matoB: cor(.115, .115, .060) },
  montado: { lua: [38, 250], corLua: cor(.13, .15, .20), amb: cor(.030, .036, .052), fundo: cor(.016, .015, .015), zenite: cor(.007, .010, .024), horizonte: cor(.050, .050, .070), corNev: cor(.026, .029, .042), nev: [.0024, .0070], longe: 290, estrelas: .55, trovoada: 1, terraA: cor(.50, .225, .105), terraB: cor(.27, .105, .048), matoA: cor(.26, .19, .075), matoB: cor(.17, .135, .055) },
  costa: { lua: [21, 118], corLua: cor(.20, .23, .30), amb: cor(.028, .040, .062), fundo: cor(.014, .018, .024), zenite: cor(.005, .011, .032), horizonte: cor(.040, .062, .105), corNev: cor(.024, .036, .058), nev: [.0020, .0020], longe: 320, estrelas: 1.05, mar: 170, terraA: cor(.52, .40, .25), terraB: cor(.33, .225, .13), matoA: cor(.12, .135, .065), matoB: cor(.23, .185, .10) },
  vinhas: { lua: [33, 215], corLua: cor(.15, .17, .22), amb: cor(.026, .032, .050), fundo: cor(.013, .014, .017), zenite: cor(.005, .008, .024), horizonte: cor(.034, .040, .068), corNev: cor(.018, .023, .038), nev: [.0030, .0030], longe: 260, estrelas: 1.1, terraA: cor(.36, .27, .185), terraB: cor(.19, .135, .092), matoA: cor(.16, .115, .055), matoB: cor(.12, .115, .045) }
};
export const LUZES = 5;
export const U = {
  uFP: { value: cor(0, 0, 0) }, uFD: { value: cor(1, 0, 0) }, uFL: { value: cor(0, 0, 1) }, uFC: { value: cor(0, 1, 0) }, uFF: { value: 1 }, /* faróis: sítio, frente, lado, cima e força */
  uRP: { value: cor(0, 0, 0) }, uRF: { value: .3 }, /* luzes de trás */
  uLua: { value: cor(0, 1, 0) }, uCorLua: { value: cor(0, 0, 0) }, uAmb: { value: cor(0, 0, 0) }, uFundo: { value: cor(0, 0, 0) }, uZenite: { value: cor(0, 0, 0) }, uHorizonte: { value: cor(0, 0, 0) }, uEstrelas: { value: 1 },
  uCorNev: { value: cor(0, 0, 0) }, uNev: { value: .004 }, uTempo: { value: 0 }, uTerraA: { value: cor(0, 0, 0) }, uTerraB: { value: cor(0, 0, 0) }, uMatoA: { value: cor(0, 0, 0) }, uMatoB: { value: cor(0, 0, 0) },
  uPL: { value: Array.from({ length: LUZES }, () => new T.Vector4(0, -999, 0, 1)) }, uPC: { value: Array.from({ length: LUZES }, () => cor(0, 0, 0)) }, /* os candeeiros, fogueiras e fachos mais perto */
  uRel: { value: null }, uFolhas: { value: null }, uLetras: { value: null }, uCarro: { value: new T.Vector4(0, 0, 1, 0) }, uCarroY: { value: 0 }, uLama: { value: 0 },
  uMar: { value: -999 }, uMolha: { value: 0 }, uRelamp: { value: new T.Vector4(1, 0, 0, 0) } /* altura do mar; quanto a terra está molhada; o relâmpago: para que lado e com que força */
};
export function poeAmbiente(id) {
  const a = AMBIENTES[id], e = a.lua[0] * Math.PI / 180, b = a.lua[1] * Math.PI / 180; U.uLua.value.set(Math.cos(e) * Math.cos(b), Math.sin(e), Math.cos(e) * Math.sin(b));
  for (const [u, k] of [["uCorLua", "corLua"], ["uAmb", "amb"], ["uFundo", "fundo"], ["uZenite", "zenite"], ["uHorizonte", "horizonte"], ["uCorNev", "corNev"], ["uTerraA", "terraA"], ["uTerraB", "terraB"], ["uMatoA", "matoA"], ["uMatoB", "matoB"]]) U[u].value.copy(a[k]);
  U.uEstrelas.value = a.estrelas; U.uNev.value = a.nev[0]; U.uMar.value = -999; U.uMolha.value = 0; U.uRelamp.value.w = 0; return a;
}

/* ---------- Contas partilhadas pelos shaders ---------- */
export const NOITE = /* glsl */`
#define LUZES ${LUZES}
uniform vec3 uFP, uFD, uFL, uFC, uRP, uLua, uCorLua, uAmb, uFundo, uZenite, uHorizonte, uCorNev;
uniform float uFF, uRF, uNev, uTempo, uEstrelas;
uniform vec4 uPL[LUZES]; uniform vec3 uPC[LUZES];
uniform sampler2D uRel;
/* O feixe: um clarão largo e baixo, dos faróis, e um jato comprido, dos quatro projetores do capô. */
float feixe(vec3 p) {
  vec3 v = p - uFP; float d = length(v); v /= d; float c = dot(v, uFD); if (c <= 0.) return 0.; float x = dot(v, uFL), y = dot(v, uFC);
  float largo = smoothstep(.50, .93, c) * exp(-y * y * 9.), longo = exp(-(x * x * 30. + (y + .012) * (y + .012) * 60.));
  return uFF * (largo * 3.4 / (1. + d * d * .010) + longo * 8. / (1. + d * d * .0011));
}
const vec3 COR_FAROL = vec3(1., .925, .78);
/* As luzes de trás só alumiam para trás: à frente está o carro a tapá-las. */
float tapado(vec3 p) { return 1. - smoothstep(-.2, 1.4, dot(p - uRP, uFD)); }
/* Toda a luz difusa que chega a um ponto. No chão os faróis batem rentes: a raiz dá-lhe a força que os olhos, habituados à noite, lhe veem. */
vec3 luz(vec3 p, vec3 n) {
  vec3 l = uFP - p; float q = max(dot(n, normalize(l)), 0.); vec3 c = COR_FAROL * feixe(p) * (sqrt(q) * .72 + q * .4);
  c += uCorLua * max(dot(n, uLua), 0.) + mix(uFundo, uAmb, n.y * .5 + .5);
  float d2;
  #ifndef SEM_TRAS
  l = uRP - p; d2 = dot(l, l); c += vec3(1., .05, .02) * uRF * max(dot(n, l) / sqrt(d2) * .6 + .4, 0.) / (.6 + d2 * .55) * tapado(p);
  #endif
  for (int i = 0; i < LUZES; i++) { l = uPL[i].xyz - p; d2 = dot(l, l); float a = max(1. - d2 * uPL[i].w, 0.); c += uPC[i] * a * a * (max(dot(n, l) / sqrt(d2 + .01), 0.) * .8 + .2) / (1. + d2 * .06); }
  return c;
}
/* O que volta direito ao carro: sinais, refletores, olhos de bicho. */
float devolve(vec3 p) { return feixe(p) * 2.6; }
vec3 ceuBase(vec3 d) { float y = max(d.y, 0.); vec3 c = mix(uHorizonte, uZenite, 1. - exp(-y * 4.2)); float a = max(dot(d, uLua), 0.); return c + uCorLua * (pow(a, 6.) * .10 + pow(a, 60.) * .35); }
/* A distância apaga tudo na cor da noite; o nevoeiro acende-se à frente dos faróis e à volta dos candeeiros. */
vec3 nevoa(vec3 c, vec3 p) {
  vec3 v = p - cameraPosition; float l = length(v); v /= l; float f = 1. - exp(-l * uNev);
  float a = max(dot(v, uFD), 0.), perto = min(l * .04, 1.); vec3 b = uCorNev + uCorLua * pow(max(dot(v, uLua), 0.), 4.) * .25;
  b += COR_FAROL * uFF * (pow(a, 7.) * .16 + pow(a, 40.) * .20) * perto * smoothstep(.0015, .022, uNev);
  for (int i = 0; i < LUZES; i++) { vec3 q = uPL[i].xyz - cameraPosition; float t = clamp(dot(q, v), 0., l); q -= v * t; b += uPC[i] * .12 * smoothstep(.003, .02, uNev) / (1. + dot(q, q) * .35); }
  return mix(c, b, f);
}
/* A cor final: contraste de película e passagem para sRGB. */
vec3 fim(vec3 c) { c = max(c * 1.12, 0.); c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 clara(vec3 c) { return c * c * (c * .305306011 + .682171111) + c * .012522878; }
`;

/* A água, vista de o na direção d, a t metros: o céu ao contrário, ondas miúdas e a estrada de prata da lua. */
export const AGUA = /* glsl */`
vec3 agua(vec3 o, vec3 d, float t) {
  vec2 p = o.xz + d.xz * t; vec4 a = texture2D(uRel, p * .011 + uTempo * vec2(.006, .004)), b = texture2D(uRel, p * .047 - uTempo * vec2(.011, -.008)); float liso = 1. / (1. + t * .006);
  vec3 n = normalize(vec3((a.r + b.r - 1.) * .55 * liso, 1., (a.g + b.g - 1.) * .55 * liso)), r = reflect(d, n); r.y = abs(r.y); float fr = .05 + .75 * pow(1. - max(dot(-d, n), 0.), 4.);
  vec3 c = vec3(.10, .17, .22) * (uAmb + uCorLua * .25) * (.6 + .8 * a.a) + ceuBase(r) * fr; float lado = max(dot(normalize(d.xz), normalize(uLua.xz)), 0.);
  float brilho = smoothstep(.36, .78, texture2D(uRel, p * vec2(.023, .019) + uTempo * vec2(.013, .021)).b * .55 + b.b * .6), foge = smoothstep(.0, .05, -d.y + .012);
  c += uCorLua * vec3(1.05, 1., .88) * (pow(lado, 900.) * 5. + pow(lado, 90.) * 2.2 + pow(lado, 14.) * .35) * mix(.75, brilho * 1.7, foge);
  return mix(c, uHorizonte, 1. - exp(-t * uNev * .35));
}
`;

/* ---------- Texturas, todas feitas aqui ---------- */
/* Pedras e terra: r e g são para onde se inclina a superfície, b a altura, a umas manchas largas. Repete-se sem costuras. */
function relevo(rnd) {
  const N = 256, h = new Float32Array(N * N), m = new Float32Array(N * N), camada = (o, p, f) => { const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = rnd(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * p / N, v = y * p / N, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % p, j1 = (j + 1) % p; o[y * N + x] += f * ((g[j * p + i] * (1 - s) + g[j * p + i1] * s) * (1 - t) + (g[j1 * p + i] * (1 - s) + g[j1 * p + i1] * s) * t); } };
  camada(h, 16, .5); camada(h, 32, .35); camada(h, 64, .3); camada(h, 128, .25); camada(m, 4, .5); camada(m, 8, .3); camada(m, 16, .2);
  for (let k = 0; k < 520; k++) { const r = 1.5 + rnd() * rnd() * 7, cx = rnd() * N, cy = rnd() * N, al = .35 + rnd() * .5, e = .7 + rnd() * .6; for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) { const q = (x * x * e + y * y / e) / (r * r); if (q < 1) { const i = ((Math.round(cy + y) + N) % N) * N + (Math.round(cx + x) + N) % N; h[i] = Math.max(h[i], .55 + al * Math.sqrt(1 - q) * r / 6); } } }
  const d = new Uint8Array(N * N * 4), c = v => Math.max(0, Math.min(255, v)); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]; d.set([c(128 - dx * 260), c(128 - dy * 260), c(h[i] * 150), c(m[i] * 255)], i * 4); }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/* Folhagem, em quatro quadrados: agulhas de pinheiro, folhas largas, feto e erva alta. */
function folhas(rnd) {
  const N = 256, cv = document.createElement("canvas"), x = cv.getContext("2d"); cv.width = cv.height = N * 2; const R = (a, b) => a + rnd() * (b - a), verde = (l, s = 0) => `rgb(${70 * l + 40 * s | 0},${95 * l + 12 * s | 0},${48 * l | 0})`;
  const quadro = (q, f) => { x.save(); x.beginPath(); x.rect((q % 2) * N, (q >> 1) * N, N, N); x.clip(); x.translate((q % 2) * N + N / 2, (q >> 1) * N + N / 2); f(); x.restore(); };
  /* a copa faz-se de tufos soltos, com buracos, para o contorno não parecer um disco */
  const tufos = (K, r0, r1, f) => { for (let k = 0; k < K; k++) { const a = k * 2.4 + R(-.4, .4), d = Math.sqrt((k + .5) / K) * r0; f(Math.cos(a) * d, Math.sin(a) * d * .82, r1 * R(.7, 1.25), a); } };
  quadro(0, () => tufos(15, 88, 30, (cx, cy, r) => { const l0 = R(.75, 1.5); for (let k = 0; k < 34; k++) { const b = R(0, 6.283), t = r * R(.7, 1.35), l = l0 * R(.7, 1.5) * (cy < 0 ? 1.15 : .85); x.strokeStyle = verde(l, rnd() * .5); x.lineWidth = R(1.5, 2.8); x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(cx + Math.cos(b) * t * .6, cy + Math.sin(b) * t * .5 - 3, cx + Math.cos(b) * t, cy + Math.sin(b) * t * .75); x.stroke(); } }));
  quadro(1, () => tufos(17, 90, 25, (cx, cy, r) => { const l0 = R(.7, 1.6); for (let k = 0; k < 26; k++) { const b = R(0, 6.283), d = Math.sqrt(rnd()) * r; x.save(); x.translate(cx + Math.cos(b) * d, cy + Math.sin(b) * d); x.rotate(R(0, 6.283)); x.fillStyle = verde(l0 * R(.65, 1.45), rnd() * .7); x.beginPath(); x.ellipse(0, 0, R(5, 10), R(2.5, 5), 0, 0, 6.283); x.fill(); x.restore(); } }));
  quadro(2, () => { x.translate(0, 118); for (let k = 0; k < 17; k++) { const a = -1.571 + (k / 16 - .5) * 2.7 + R(-.08, .08), L = R(120, 205); let px = 0, py = 0, b = a; x.strokeStyle = x.fillStyle = verde(R(1, 2.2), rnd() * .5); for (let j = 0; j < 26; j++) { const t = j / 26; b += (Math.cos(a) > 0 ? 1 : -1) * .028 * (1 + t * 2); const nx = px + Math.cos(b) * L / 26, ny = py + Math.sin(b) * L / 26; x.lineWidth = 2.4 * (1 - t) + .8; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); const w = 25 * Math.sin(Math.min(1, t * 1.25 + .12) * Math.PI) + 2; for (const l of [-1, 1]) { x.lineWidth = 3.6; x.beginPath(); x.moveTo(nx, ny); x.lineTo(nx + Math.cos(b + l * 1.15) * w, ny + Math.sin(b + l * 1.15) * w); x.stroke(); } px = nx; py = ny; } } });
  quadro(3, () => { x.translate(0, 124); for (let k = 0; k < 150; k++) { const a = R(-112, 112), h = R(70, 215) * (1 - Math.abs(a) / 190), c = R(-34, 34); x.strokeStyle = verde(R(.8, 2.1), R(.4, 1.6)); x.lineWidth = R(1.8, 4); x.beginPath(); x.moveTo(a, 2); x.quadraticCurveTo(a + c * .2, -h * .6, a + c, -h); x.stroke(); } });
  const t = new T.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 2; return t;
}
export function texturas(rnd) { U.uRel.value = relevo(rnd); U.uFolhas.value = folhas(rnd); }

/* ---------- O céu ----------
   Estrelas, a Via Láctea, a lua e, ao fundo, as serras com as aldeias acesas. Desenha-se no fim, só onde não há mais nada. */
export function ceu(rnd, id) {
  const A = AMBIENTES[id], mar = A.mar === undefined ? null : A.mar * Math.PI / 180, aoMar = a => { if (mar === null) return 0; const t = Math.max(0, Math.min(1, (Math.cos(a - mar) + .22) / .2)); return t * t * (3 - 2 * t); };
  const g = new T.Group(), m = new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, defines: mar === null ? {} : { MAR: 1 },
    vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); gl_Position = p.xyww; }`,
    fragmentShader: NOITE + AGUA + /* glsl */`varying vec3 vD; uniform float uMar; uniform vec4 uRelamp;
      void main() {
        vec3 d = normalize(vD), c = ceuBase(d); float a = dot(d, uLua);
        vec3 e = normalize(vec3(.55, .42, -.72)); float b = dot(d, e); vec2 q = vec2(atan(d.z, d.x) * 1.4, d.y * 2.); /* a faixa da Via Láctea */
        float v = exp(-b * b * 22.) * (texture2D(uRel, q * .35).a * .9 + texture2D(uRel, q * 1.1).a * .5 - .35) * smoothstep(.02, .4, d.y); c += vec3(.030, .036, .055) * max(v, 0.) * uEstrelas;
        vec2 w = d.xz / (max(d.y, 0.) + .2); float n = texture2D(uRel, w * .05 + uTempo * .0006).a * .7 + texture2D(uRel, w * .17 + uTempo * .001).a * .3; n = smoothstep(.50, .72, n) * smoothstep(.02, .2, d.y) * (1.3 - uEstrelas * .7);
        c = mix(c, uAmb * .9 + uCorLua * (.10 + .9 * pow(max(a, 0.), 14.)), clamp(n, 0., 1.) * .7);
        float r = length(cross(d, uLua)), disco = (1. - smoothstep(.0245, .0262, r)) * step(0., a); if (disco > 0.) { vec3 x = normalize(cross(uLua, vec3(0., 1., 0.))), y = cross(x, uLua); vec2 u = vec2(dot(d, x), dot(d, y)) * 12.; float k = texture2D(uRel, u * .9 + .3).a; c = mix(c, vec3(1.25, 1.2, 1.08) * (.62 + .5 * smoothstep(.3, .62, k)), disco * (1. - n * .5)); }
        if (uRelamp.w > 0.) { float k = pow(max(dot(normalize(vec3(d.x, d.y * 1.6, d.z)), uRelamp.xyz), 0.), 14.); c += vec3(.42, .46, .70) * uRelamp.w * k * (.35 + 1.3 * n) * smoothstep(-.02, .10, d.y); }
        #ifdef MAR
        if (d.y < 0.) c = agua(cameraPosition, d, min((cameraPosition.y - uMar) / max(-d.y, 1e-4), 9000.));
        #endif
        gl_FragColor = vec4(fim(nevoaCeu(c, d)), 1.);
      }`.replace("void main()", `vec3 nevoaCeu(vec3 c, vec3 d) { float k = smoothstep(.0045, .022, uNev); float a = max(dot(d, uFD), 0.); return mix(c, uCorNev + COR_FAROL * uFF * (pow(a, 7.) * .16 + pow(a, 40.) * .2), k * (1. - .55 * smoothstep(0., .8, d.y))); }
      void main()`) });
  const o = new T.Mesh(new T.SphereGeometry(1, 24, 16), m); o.frustumCulled = false; o.renderOrder = 60; g.add(o);
  /* estrelas */
  const N = 1500, p = [], c = []; for (let i = 0; i < N; i++) { const y = .02 + rnd() * .97, a = rnd() * 6.283, r = Math.sqrt(1 - y * y), f = Math.pow(rnd(), 5); p.push(r * Math.cos(a), y, r * Math.sin(a)); c.push(.25 + f * 1.4, rnd(), rnd()); }
  const gs = new T.BufferGeometry(); gs.setAttribute("position", new T.BufferAttribute(new Float32Array(p), 3)); gs.setAttribute("aE", new T.BufferAttribute(new Float32Array(c), 3));
  const ms = new T.ShaderMaterial({ uniforms: Object.assign({ uPx: { value: 1 } }, U), transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 aE; uniform float uPx, uTempo, uEstrelas, uNev; varying vec4 vC; void main() { vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); gl_Position = p.xyww; gl_PointSize = uPx * (1.1 + aE.x * 1.7); float t = .82 + .18 * sin(uTempo * (2. + aE.y * 5.) + aE.z * 40.); vC = vec4(mix(vec3(1., .82, .62), vec3(.72, .84, 1.), aE.y), aE.x * t * uEstrelas * smoothstep(.02, .22, position.y) * (1. - smoothstep(.004, .012, uNev))); }`,
    fragmentShader: `varying vec4 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb, vC.a * (1. - smoothstep(.1, 1., r))); }` });
  const s = new T.Points(gs, ms); s.frustumCulled = false; s.renderOrder = 61; g.add(s); g.estrelas = ms;
  /* três filas de serras, cada vez mais longe e mais claras */
  const P = [], I = [], C = []; const perfil = Array.from({ length: 3 }, () => { const f = [rnd() * 9, rnd() * 9, rnd() * 9, rnd() * 9]; return a => Math.sin(a * 3 + f[0]) * .4 + Math.sin(a * 7 + f[1]) * .25 + Math.sin(a * 17 + f[2]) * .1 + Math.sin(a * 41 + f[3]) * .035; });
  for (let k = 0; k < 3; k++) { const K = 180, b = P.length / 3, alto = [.10, .065, .04][2 - k] * ({ planalto: .55, montado: .32, costa: .7, vinhas: 1.7 }[id] || 1.15), t = .30 + .25 * k; for (let i = 0; i <= K; i++) { const a = i / K * Math.PI * 2, h0 = alto * (1 + .75 * perfil[k](a)), h = h0 + (-.35 - h0) * aoMar(a); P.push(Math.cos(a), -.35, Math.sin(a), Math.cos(a), h, Math.sin(a)); C.push(1 - t, 0, 0, 1 - t, 0, 0); if (i < K) { const q = b + i * 2; I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } } }
  /* um castelo no alto da Serra da Lua, com as muralhas iluminadas */
  if (id === "lua") { const a0 = 3.05, bloco = (a, w, y0, y1) => { const b = P.length / 3; for (const [u, y] of [[-w, y0], [-w, y1], [w, y0], [w, y1]]) { P.push(Math.cos(a + u), y, Math.sin(a + u)); C.push(.5, y === y0 ? .55 : .30, 0); } I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }; for (let j = 0; j < 15; j++) { const y = .128 + .022 * Math.sin(j * .6 + .4), a = a0 + (j - 7) * .017; bloco(a, .0088, y - .05, y + .008); for (let i = 0; i < 3; i++) bloco(a + (i - 1) * .006, .0018, y + .008, y + .0115); if (j % 4 === 1) { bloco(a, .0052, y - .05, y + .024); for (const i of [-1, 0, 1]) bloco(a + i * .0042, .0012, y + .024, y + .028); } } }
  const gm = new T.BufferGeometry(); gm.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); gm.setAttribute("aC", new T.BufferAttribute(new Float32Array(C), 3)); gm.setIndex(new T.BufferAttribute(new Uint16Array(I), 1));
  const mm = new T.Mesh(gm, new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, depthWrite: false, depthTest: true, transparent: true,
    vertexShader: `attribute vec3 aC; varying vec3 vC, vD; void main() { vC = aC; vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); gl_Position = p.xyww; }`,
    fragmentShader: NOITE + `varying vec3 vC, vD; void main() { vec3 d = normalize(vD); vec3 c = mix(uFundo * .5, ceuBase(vec3(d.x, .02, d.z)), 1. - vC.x) + vec3(1., .55, .18) * vC.y * .55; float k = smoothstep(.0045, .022, uNev); c = mix(c, uCorNev, k * .8); gl_FragColor = vec4(fim(c), 1. - k * .75); }` }));
  mm.frustumCulled = false; mm.renderOrder = 62; g.add(mm);
  /* aldeias ao longe */
  const pa = [], ca = []; for (let v = 0; v < 13; v++) { const a = rnd() * 6.283, barcos = aoMar(a) > .5, y = barcos ? -.010 - rnd() * .02 : -.03 + rnd() * .045, n = barcos ? 1 + rnd() * 2 | 0 : 6 + rnd() * 26 | 0; /* ao largo, em vez de aldeias, barcos de pesca */ for (let i = 0; i < n; i++) { const b = a + (rnd() - .5) * (rnd() < .5 ? .05 : .16); pa.push(Math.cos(b), y + (rnd() - .5) * .012, Math.sin(b)); ca.push(.2 + rnd() * .7, rnd(), 0); } }
  const ga = new T.BufferGeometry(); ga.setAttribute("position", new T.BufferAttribute(new Float32Array(pa), 3)); ga.setAttribute("aE", new T.BufferAttribute(new Float32Array(ca), 3));
  const ma = new T.ShaderMaterial({ uniforms: ms.uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec3 aE; uniform float uPx, uTempo, uNev; varying vec4 vC; void main() { vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); gl_Position = p.xyww; gl_PointSize = uPx * 2.2; vC = vec4(mix(vec3(1., .62, .25), vec3(1., .86, .62), aE.y), aE.x * (.8 + .2 * sin(uTempo * 3. + aE.y * 50.)) * (1. - smoothstep(.004, .012, uNev))); }`, fragmentShader: ms.fragmentShader });
  const pv = new T.Points(ga, ma); pv.frustumCulled = false; pv.renderOrder = 63; g.add(pv); return g;
}

/* Muitas cópias da mesma peça: o three.js da app não traz estas classes, mas o desenhador sabe o que fazer com os sinais delas. */
export function copias(base, n, extra) {
  const g = new T.BufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); g.isInstancedBufferGeometry = true; g.instanceCount = n;
  for (const k in extra) { const [a, t] = extra[k], b = new T.BufferAttribute(a, t); b.isInstancedBufferAttribute = true; b.meshPerAttribute = 1; g.setAttribute(k, b); } return g;
}
