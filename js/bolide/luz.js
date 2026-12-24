/* Bólide — a luz: o céu, o sol, a neblina e as cores finais, numa só conta partilhada por todos os materiais.
   Cada hora do dia é só um conjunto de números; o chão, as bancadas e o carro leem-nos todos daqui. */
import * as T from "../vendor/three.js";

const cor = (r, g, b) => new T.Vector3(r, g, b);
/* sol: altura e direção em graus (0 = este, 90 = sul). Cores em luz linear. */
export const HORAS = {
  dia: { sol: [38, 158], corSol: cor(3.5, 2.95, 2.1), ceu: cor(.42, .53, .76), solo: cor(.34, .27, .18), zenite: cor(.025, .15, .62), meio: cor(.12, .4, 1.0), horizonte: cor(.72, .93, 1.12), halo: cor(1.1, .86, .5), nuvem: .55, neblina: .9 },
  fim: { sol: [13, 196], corSol: cor(2.9, 1.62, .74), ceu: cor(.38, .43, .68), solo: cor(.27, .2, .155), zenite: cor(.06, .135, .4), meio: cor(.33, .39, .62), horizonte: cor(1.05, .64, .38), halo: cor(1.7, .82, .34), nuvem: .85, neblina: 1.2 }
};
export const horaDe = h => h >= 8 && h < 18 ? "dia" : "fim";

export const U = { /* os mesmos objetos em todos os materiais: muda-se aqui, muda em todos */
  uSol: { value: cor(0, 1, 0) }, uCorSol: { value: cor(1, 1, 1) }, uCeu: { value: cor(1, 1, 1) }, uSolo: { value: cor(1, 1, 1) }, uZenite: { value: cor(0, 0, 1) }, uMeio: { value: cor(0, 0, 1) }, uHorizonte: { value: cor(1, 1, 1) }, uHalo: { value: cor(1, 1, 1) },
  uNuvem: { value: 0 }, uNeblina: { value: 1 }, uTempo: { value: 0 },
  uRuido: { value: null }, uSombra: { value: null }, uSombraT: { value: new T.Vector4(0, 0, 1, 1) },
  uCarro: { value: new T.Vector4(0, 0, 1, 0) }, uCarroY: { value: 0 }, uVel: { value: 0 }
};
export function poeHora(id) {
  const h = HORAS[id] || HORAS.dia, a = h.sol[0] * Math.PI / 180, b = h.sol[1] * Math.PI / 180;
  U.uSol.value.set(Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b));
  for (const [u, k] of [["uCorSol", "corSol"], ["uCeu", "ceu"], ["uSolo", "solo"], ["uZenite", "zenite"], ["uMeio", "meio"], ["uHorizonte", "horizonte"], ["uHalo", "halo"]]) U[u].value.copy(h[k]);
  U.uNuvem.value = h.nuvem; U.uNeblina.value = h.neblina; return h;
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
uniform float uNuvem, uNeblina, uTempo;
uniform sampler2D uRuido;
vec3 ceu(vec3 d) { /* a cor do céu numa direção: serve à abóbada, aos reflexos e à neblina */
  float y = max(d.y, 0.), a = max(dot(d, uSol), 0.);
  vec3 c = mix(uHorizonte, uMeio, 1. - exp(-y * 5.5)); c = mix(c, uZenite, smoothstep(.12, .95, y));
  return c + uHalo * (pow(a, 5.) * .16 + pow(a, 48.) * .35);
}
vec3 neblina(vec3 c, vec3 p) {
  vec3 v = p - cameraPosition; float l = length(v); v /= l; float f = 1. - exp(-pow(l * .000165 * uNeblina, 1.12));
  vec3 h = normalize(vec3(v.x, .035, v.z)); return mix(c, ceu(h) * .92, f);
}
vec3 fim(vec3 c) { /* a cor final: contraste de película (escuros fundos, claros que não queimam), sombras frias, luz quente, e passagem para sRGB */
  c = max(c * .72, 0.); c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, 1.2), 0.) * mix(vec3(.98, 1., 1.05), vec3(1.035, 1., .95), smoothstep(.03, .6, l));
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
}
vec3 clara(vec3 c) { return c * c * (c * .305306011 + .682171111) + c * .012522878; } /* sRGB para linear */
`;
/* Sombra das coisas grandes no chão (desenhada uma vez) e do carro (calculada). */
export const SOMBRA = /* glsl */`
uniform sampler2D uSombra; uniform vec4 uSombraT, uCarro; uniform float uCarroY;
float caixa(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float sombraGrande(vec2 p) { vec2 u = (p - uSombraT.xy) * uSombraT.zw; return u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ? 0. : texture2D(uSombra, u).r; }
vec2 mancha(vec2 a, vec2 b, vec2 c) { /* x: o sol que o carro tapa; y: a luz do céu que não chega ao chão, por baixo dele e à volta de cada pneu. No referencial do carro: c é o ponto do chão; a e b, o que lhe faz sombra à altura da carroçaria e da asa de trás */
  float s = min(caixa(a - vec2(.1, 0.), vec2(2.5, .34), .25), caixa(a + vec2(.65, 0.), vec2(1.15, .78), .3)); s = min(s, caixa(a - vec2(2.42, 0.), vec2(.34, .96), .15));
  vec2 w = vec2(a.x, abs(a.y)); s = min(s, min(caixa(w - vec2(1.72, .83), vec2(.38, .17), .1), caixa(w - vec2(-1.72, .8), vec2(.38, .21), .1)));
  float d = 1. - smoothstep(-.16, .2, s); d = max(d, (1. - smoothstep(-.12, .3, caixa(b + vec2(2.25, 0.), vec2(.24, .5), .1))) * .85);
  w = vec2(c.x, abs(c.y)); float junto = 1. - smoothstep(-.35, .35, caixa(c + vec2(.25, 0.), vec2(2.35, .75), .4)), pneu = 1. - smoothstep(-.08, .3, min(caixa(w - vec2(1.72, .83), vec2(.2, .16), .1), caixa(w - vec2(-1.72, .8), vec2(.22, .2), .1)));
  return vec2(max(d * .92, max(junto, pneu) * .8), max(junto * .7, pneu));
}
vec2 sombraCarro(vec3 p) {
  vec2 q = p.xz - uCarro.xy; if (dot(q, q) > 60. || abs(p.y - uCarroY) > 3.) return vec2(0.); vec2 k = uSol.xz / max(uSol.y, .22), a = q + k * .3, b = q + k * .75, z = vec2(-uCarro.w, uCarro.z);
  return mancha(vec2(dot(a, uCarro.zw), dot(a, z)), vec2(dot(b, uCarro.zw), dot(b, z)), vec2(dot(q, uCarro.zw), dot(q, z)));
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
          vec2 q = d.xz / (d.y + .16); float n = texture2D(uRuido, q * .03 + uTempo * .00025).b * .56 + texture2D(uRuido, q * vec2(.1, .16) + uTempo * .0004).g * .3 + texture2D(uRuido, q * vec2(.31, .55)).g * .14;
          float v = smoothstep(.49, .67, n) * smoothstep(.015, .14, d.y) * uNuvem; c = mix(c, uCorSol * (.3 + .22 * pow(max(a, 0.), 3.)) + uCeu * .28, v * .8);
        }
        c += uCorSol * smoothstep(.99962, .99988, a) * 14.;
        gl_FragColor = vec4(fim(c), 1.);
      }`
  });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 50; return o;
}
