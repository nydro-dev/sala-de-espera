/* Onda gigante — a luz de cada sítio, o céu, as texturas de ruído e as contas que todos os materiais partilham.
   As cores estão em luz linear; no fim de cada shader, revela() passa-as para o ecrã. */
import * as T from "../vendor/three.js";
const cor = (r, g, b) => new T.Vector3(r, g, b), G = Math.PI / 180;

/* sol: altura e direção em graus (0 é para onde se surfa, 90 é a praia, 270 o mar alto); funda e rasa: a cor da água grossa e da que deixa passar a luz;
   nuvens: de 0 a 1; nev: neblina por metro; vento: quanto pó de água sai da crista. */
export const AMBIENTES = {
  enseada: { sol: [32, 305], corSol: cor(3.1, 2.75, 2.2), zenite: cor(.10, .27, .62), horizonte: cor(.62, .78, .92), funda: cor(.004, .060, .105), rasa: cor(.05, .50, .46), nuvens: .35, nev: .0011, vento: .35, terra: cor(.16, .19, .08), rocha: cor(.36, .30, .22) },
  laje: { sol: [52, 285], corSol: cor(3.5, 3.2, 2.7), zenite: cor(.06, .24, .68), horizonte: cor(.55, .80, .95), funda: cor(.002, .085, .130), rasa: cor(.04, .66, .60), nuvens: .22, nev: .0008, vento: .5, terra: cor(.12, .16, .07), rocha: cor(.17, .15, .14) },
  cabo: { sol: [24, 330], corSol: cor(1.7, 1.75, 1.75), zenite: cor(.20, .29, .40), horizonte: cor(.60, .67, .73), funda: cor(.008, .050, .062), rasa: cor(.07, .33, .28), nuvens: .85, nev: .0020, vento: .7, terra: cor(.13, .15, .08), rocha: cor(.24, .22, .20) },
  farol: { sol: [9, 318], corSol: cor(3.9, 1.95, .78), zenite: cor(.10, .15, .38), horizonte: cor(1.05, .56, .30), funda: cor(.007, .036, .068), rasa: cor(.16, .38, .27), nuvens: .55, nev: .0014, vento: .6, terra: cor(.12, .11, .07), rocha: cor(.30, .20, .14) },
  canhao: { sol: [20, 300], corSol: cor(1.55, 1.62, 1.70), zenite: cor(.10, .145, .20), horizonte: cor(.42, .48, .53), funda: cor(.006, .036, .046), rasa: cor(.05, .29, .25), nuvens: 1, nev: .0024, vento: 1, terra: cor(.09, .10, .07), rocha: cor(.19, .17, .16) }
};
export const U = {
  uSol: { value: cor(0, 1, 0) }, uCorSol: { value: cor(1, 1, 1) }, uZenite: { value: cor(0, 0, 0) }, uHorizonte: { value: cor(0, 0, 0) }, uFunda: { value: cor(0, 0, 0) }, uRasa: { value: cor(0, 0, 0) },
  uNuvens: { value: 0 }, uNev: { value: .001 }, uTempo: { value: 0 }, uAnda: { value: 0 }, uRel: { value: null }, uEscuro: { value: 0 }, uH: { value: 10 }, uEu: { value: cor(0, -99, 0) }
};
export function poeAmbiente(id) {
  const a = AMBIENTES[id], e = a.sol[0] * G, b = a.sol[1] * G; U.uSol.value.set(Math.cos(e) * Math.cos(b), Math.sin(e), Math.cos(e) * Math.sin(b));
  for (const [u, k] of [["uCorSol", "corSol"], ["uZenite", "zenite"], ["uHorizonte", "horizonte"], ["uFunda", "funda"], ["uRasa", "rasa"]]) U[u].value.copy(a[k]); U.uNuvens.value = a.nuvens; U.uNev.value = a.nev; return a;
}

export const LUZ = /* glsl */`
uniform vec3 uSol, uCorSol, uZenite, uHorizonte, uFunda, uRasa, uEu; uniform float uNuvens, uNev, uTempo, uAnda, uEscuro, uH; uniform sampler2D uRel;
vec3 ceuLiso(vec3 d) { float h = max(d.y, 0.); vec3 c = mix(uHorizonte, uZenite, 1. - exp(-h * 3.6)); float s = max(dot(d, uSol), 0.); return c + uCorSol * (pow(s, 6.) * .055 + pow(s, 40.) * .12) * (1. - .55 * uNuvens); }
vec3 neblina(vec3 c, vec3 p) { vec3 v = p - cameraPosition; float d = length(v), k = 1. - exp(-d * uNev - d * d * uNev * uNev * .35); vec3 q = normalize(v); q.y = max(q.y, 0.) * .5; return mix(c, ceuLiso(normalize(q + vec3(0., .01, 0.))), k); }
vec3 revela(vec3 c) { c *= 1. - .55 * uEscuro; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(.4545)); }
`;

/* Ruído que se repete sem costura. r e g: a inclinação de ondinhas; b: rendas de espuma; a: nuvens. */
export function textura(n = 256) {
  let sem = 91; const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647;
  const grelha = q => Float32Array.from({ length: q * q }, rnd), s = t => t * t * (3 - 2 * t);
  const oitava = (g, q, x, y) => { x *= q; y *= q; const i = Math.floor(x), j = Math.floor(y), a = s(x - i), b = s(y - j), f = (u, v) => g[(v % q) * q + u % q]; return (f(i, j) * (1 - a) + f(i + 1, j) * a) * (1 - b) + (f(i, j + 1) * (1 - a) + f(i + 1, j + 1) * a) * b; };
  const camadas = [4, 8, 16, 32, 64].map(q => [grelha(q), q]), ondas = [7, 13, 26, 52].map(q => [grelha(q), q]), alt = new Float32Array(n * n), nuv = new Float32Array(n * n), ren = new Float32Array(n * n);
  /* rendas: a distância à fronteira entre bolhas */
  const Q = 11, px = grelha(Q), py = grelha(Q), Q2 = 25, qx = grelha(Q2), qy = grelha(Q2);
  const bolhas = (q, gx, gy, x, y) => { x *= q; y *= q; const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const k = ((j + v + q) % q) * q + (i + u + q) % q, dx = i + u + gx[k] - x, dy = j + v + gy[k] - y, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, k = y * n + x; let t = 0, f = .5; for (const [g, q] of camadas) { t += oitava(g, q, u, v) * f; f *= .55; } nuv[k] = t / 1.05;
    t = 0; f = .5; for (const [g, q] of ondas) { t += (1 - Math.abs(oitava(g, q, u, v) * 2 - 1)) * f; f *= .52; } alt[k] = t;
    const w = nuv[k] * .05; ren[k] = 1 - Math.min(1, Math.min(bolhas(Q, px, py, u + w, v + w) * 2.6, bolhas(Q2, qx, qy, u + w, v) * 3.4 + .12));
  }
  const d = new Uint8Array(n * n * 4), b = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x, e = alt[y * n + (x + n - 1) % n], q = alt[y * n + (x + 1) % n], c = alt[((y + n - 1) % n) * n + x], z = alt[((y + 1) % n) * n + x]; d.set([b(.5 + (e - q) * 4.5), b(.5 + (c - z) * 4.5), b(ren[k]), b((nuv[k] - .2) * 1.55)], k * 4); }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.uRel.value = t; return t;
}

export function ceu() {
  const g = new T.SphereGeometry(1, 32, 20), m = new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 500., 1.); }`,
    fragmentShader: LUZ + `varying vec3 vD; void main() { vec3 d = normalize(vD); vec3 c = ceuLiso(d); float h = max(d.y, 0.) + .035; vec2 q = d.xz / h * .055 + uTempo * .0012;
      float a = texture2D(uRel, q).a * .62 + texture2D(uRel, q * 2.7 + .31).a * .27 + texture2D(uRel, q * 7.1).a * .11, l = texture2D(uRel, q + uSol.xz * .018).a;
      float k = smoothstep(.62 - .42 * uNuvens, .92 - .38 * uNuvens, a) * smoothstep(0., .10, d.y); float s = max(dot(d, uSol), 0.);
      vec3 claro = uHorizonte * .75 + uCorSol * (.13 + .30 * pow(s, 5.)), sombra = mix(uZenite, uHorizonte, .55) * .62; vec3 nv = mix(sombra, claro, clamp(.55 + (a - l) * 2.6, 0., 1.));
      c = mix(c, nv, k * .92); c += uCorSol * smoothstep(.9990, .9998, s) * 6. * (1. - k) * max(0., 1. - uNuvens * 1.3); gl_FragColor = vec4(revela(c), 1.); }` });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
