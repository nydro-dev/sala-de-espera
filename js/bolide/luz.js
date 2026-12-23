/* Bólide — a luz: o céu, o sol, a neblina e as cores finais, numa só conta partilhada por todos os materiais.
   Cada hora do dia é só um conjunto de números; o chão, as bancadas e o carro leem-nos todos daqui. */
import * as T from "../vendor/three.js";

const cor = (r, g, b) => new T.Vector3(r, g, b);
/* sol: altura e direção em graus (0 = este, 90 = sul). Cores em luz linear. */
export const HORAS = {
  dia: { sol: [47, 62], corSol: cor(3.05, 2.8, 2.4), ceu: cor(.52, .74, 1.12), solo: cor(.36, .32, .24), zenite: cor(.075, .235, .66), meio: cor(.22, .47, .92), horizonte: cor(.66, .82, .98), halo: cor(1, .86, .62), nuvem: .55, neblina: 1, noite: 0 },
  fim: { sol: [15, 118], corSol: cor(3.5, 2.05, .98), ceu: cor(.44, .5, .78), solo: cor(.32, .24, .19), zenite: cor(.075, .16, .45), meio: cor(.36, .42, .66), horizonte: cor(1.12, .68, .4), halo: cor(1.7, .82, .34), nuvem: .8, neblina: 1.25, noite: 0 },
  noite: { sol: [64, 40], corSol: cor(1.7, 1.78, 1.95), ceu: cor(.17, .21, .33), solo: cor(.12, .12, .14), zenite: cor(.004, .008, .026), meio: cor(.009, .018, .05), horizonte: cor(.05, .066, .115), halo: cor(.05, .06, .09), nuvem: .1, neblina: 1.1, noite: 1 }
};
export const horaDe = h => h >= 21 || h < 6 ? "noite" : h >= 18 || h < 8 ? "fim" : "dia";

export const U = { /* os mesmos objetos em todos os materiais: muda-se aqui, muda em todos */
  uSol: { value: cor(0, 1, 0) }, uCorSol: { value: cor(1, 1, 1) }, uCeu: { value: cor(1, 1, 1) }, uSolo: { value: cor(1, 1, 1) }, uZenite: { value: cor(0, 0, 1) }, uMeio: { value: cor(0, 0, 1) }, uHorizonte: { value: cor(1, 1, 1) }, uHalo: { value: cor(1, 1, 1) },
  uNuvem: { value: 0 }, uNeblina: { value: 1 }, uNoite: { value: 0 }, uTempo: { value: 0 }, uExpo: { value: 1 },
  uRuido: { value: null }, uSombra: { value: null }, uSombraT: { value: new T.Vector4(0, 0, 1, 1) },
  uCarro: { value: new T.Vector4(0, 0, 1, 0) }, uCarroY: { value: 0 }
};
export function poeHora(id) {
  const h = HORAS[id] || HORAS.dia, a = h.sol[0] * Math.PI / 180, b = h.sol[1] * Math.PI / 180;
  U.uSol.value.set(Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b));
  for (const [u, k] of [["uCorSol", "corSol"], ["uCeu", "ceu"], ["uSolo", "solo"], ["uZenite", "zenite"], ["uMeio", "meio"], ["uHorizonte", "horizonte"], ["uHalo", "halo"]]) U[u].value.copy(h[k]);
  U.uNuvem.value = h.nuvem; U.uNeblina.value = h.neblina; U.uNoite.value = h.noite; U.uExpo.value = h.noite ? 1.15 : 1; return h;
}

/* Ruído que se repete sem costuras: r grão fino, g manchas médias, b manchas grandes, a riscos. */
export function ruido(rnd) {
  const N = 256, d = new Uint8Array(N * N * 4), camada = p => { const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = rnd(); return (x, y) => { const u = x * p / N, v = y * p / N, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % p, j1 = (j + 1) % p; return (g[j * p + i] * (1 - s) + g[j * p + i1] * s) * (1 - t) + (g[j1 * p + i] * (1 - s) + g[j1 * p + i1] * s) * t; }; };
  const a = camada(64), b = camada(32), c = camada(16), e = camada(8), f = camada(4), h = camada(128);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, br = rnd();
    d[i] = 255 * (br * .6 + h(x, y) * .4); d[i + 1] = 255 * (a(x, y) * .3 + b(x, y) * .4 + c(x, y) * .3); d[i + 2] = 255 * (c(x, y) * .3 + e(x, y) * .4 + f(x, y) * .3); d[i + 3] = 255 * (h(x, (y * 4) % N) * .5 + a((x * 2) % N, y) * .5);
  }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* ---------- Contas partilhadas pelos shaders ---------- */
export const LUZ = /* glsl */`
uniform vec3 uSol, uCorSol, uCeu, uSolo, uZenite, uMeio, uHorizonte, uHalo;
uniform float uNuvem, uNeblina, uNoite, uTempo, uExpo;
uniform sampler2D uRuido;
vec3 ceu(vec3 d) { /* a cor do céu numa direção: serve à abóbada, aos reflexos e à neblina */
  float y = max(d.y, 0.), a = max(dot(d, uSol), 0.);
  vec3 c = mix(uHorizonte, uMeio, 1. - exp(-y * 5.5)); c = mix(c, uZenite, smoothstep(.12, .95, y));
  return c + uHalo * (pow(a, 5.) * .16 + pow(a, 48.) * .35) * (1. - uNoite);
}
vec3 neblina(vec3 c, vec3 p) {
  vec3 v = p - cameraPosition; float l = length(v); v /= l; float f = 1. - exp(-pow(l * .000165 * uNeblina, 1.12));
  vec3 h = normalize(vec3(v.x, .035, v.z)); return mix(c, ceu(h) * mix(.9, .8, uNoite), f);
}
vec3 fim(vec3 c) { /* curva suave nas luzes altas e passagem para sRGB */
  c *= uExpo; c = c * (1. + c * .1) / (1. + c * .62) * 1.04; c = max(c, 0.);
  float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.12);
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
}
vec3 clara(vec3 c) { return c * c * (c * .305306011 + .682171111) + c * .012522878; } /* sRGB para linear */
`;
/* Sombra das coisas grandes no chão (desenhada uma vez) e do carro (calculada). */
export const SOMBRA = /* glsl */`
uniform sampler2D uSombra; uniform vec4 uSombraT, uCarro; uniform float uCarroY;
float caixa(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float sombraGrande(vec2 p) { vec2 u = (p - uSombraT.xy) * uSombraT.zw; return u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ? 0. : texture2D(uSombra, u).r; }
float sombraCarro(vec3 p) {
  vec2 q = p.xz - uCarro.xy; if (dot(q, q) > 60. || abs(p.y - uCarroY) > 3.) return 0.;
  vec2 k = uSol.xz / max(uSol.y, .22), a = q + k * .3; a = vec2(dot(a, uCarro.zw), dot(a, vec2(-uCarro.w, uCarro.z))); vec2 b = q + k * .75; b = vec2(dot(b, uCarro.zw), dot(b, vec2(-uCarro.w, uCarro.z)));
  float s = min(caixa(a - vec2(.1, 0.), vec2(2.5, .34), .25), caixa(a + vec2(.65, 0.), vec2(1.15, .78), .3)); s = min(s, caixa(a - vec2(2.42, 0.), vec2(.34, .96), .15));
  vec2 w = vec2(a.x, abs(a.y)); s = min(s, min(caixa(w - vec2(1.72, .83), vec2(.38, .17), .1), caixa(w - vec2(-1.72, .8), vec2(.38, .21), .1)));
  float d = 1. - smoothstep(-.16, .2, s); d = max(d, (1. - smoothstep(-.12, .3, caixa(b + vec2(2.25, 0.), vec2(.24, .5), .1))) * .85);
  vec2 c = vec2(dot(q, uCarro.zw), dot(q, vec2(-uCarro.w, uCarro.z))); float junto = 1. - smoothstep(-.35, .35, caixa(c + vec2(.2, 0.), vec2(2.4, .75), .4)); /* por baixo do carro nunca entra luz */
  return max(d * .92, junto * .8);
}
`;

/* A abóbada do céu: desenha-se no fim, só onde não há mais nada. */
export function abobada() {
  const g = new T.SphereGeometry(1, 24, 14), m = new T.ShaderMaterial({
    uniforms: U, side: T.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); gl_Position = p.xyww; }`,
    fragmentShader: LUZ + /* glsl */`varying vec3 vD;
      void main() {
        vec3 d = normalize(vD); vec3 c = ceu(d); float a = dot(d, uSol);
        if (d.y > .01) { /* nuvens finas e altas, a andar devagar */
          vec2 q = d.xz / (d.y + .16); float n = texture2D(uRuido, q * .035 + uTempo * .00025).b * .6 + texture2D(uRuido, q * vec2(.11, .19) + uTempo * .0004).g * .3 + texture2D(uRuido, q * vec2(.33, .62)).g * .12;
          float v = smoothstep(.5, .78, n) * smoothstep(.01, .16, d.y) * uNuvem; c = mix(c, uCorSol * (.3 + .22 * pow(max(a, 0.), 3.)) + uCeu * .28, v * .8);
        }
        c += uCorSol * smoothstep(.99962, .99988, a) * 14. * (1. - uNoite);
        if (uNoite > .5) { vec2 q = floor(d.xz / (d.y + 1.) * 260.); float e = fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); c += step(.9965, e) * smoothstep(.05, .3, d.y) * (.2 + .8 * fract(e * 971.)) * vec3(.7, .75, .9); }
        gl_FragColor = vec4(fim(c), 1.);
      }`
  });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 50; return o;
}
