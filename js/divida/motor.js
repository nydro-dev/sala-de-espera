/* Dívida — o motor de desenho: a placa gráfica, os quadros de sombra, a imagem em luz verdadeira (HDR com arestas suaves), o sombreado de contacto,
   o clarão das luzes fortes e a cor final. Não sabe nada de Delães: recebe cenas já montadas. */
import * as T from "../vendor/tres.js";
import { PRECISAO, LUZ, CEU_V, CEU_F } from "./tinta.js";

const lim = (v, a, b) => v < a ? a : v > b ? b : v;

const FIM_V = "in vec3 position; out vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }";
/* Sombreado de contacto: quanto céu tapam as coisas à volta de cada ponto, a partir da profundidade. */
const CONTACTO_F = `
uniform highp sampler2D uFundo; uniform vec4 uProj; uniform vec2 uPx; uniform float uRaio; in vec2 vU; layout(location = 0) out vec4 o;
float z(vec2 u) { float d = texture(uFundo, u).r; return uProj.z / (d * 2. - 1. + uProj.w); }
vec3 lugar(vec2 u) { float d = z(u); return vec3((u * 2. - 1.) * uProj.xy * d, d); }
void main() {
  vec3 P = lugar(vU); if (P.z > 90.) { o = vec4(1., 1., 0., 1.); return; }
  vec3 a = lugar(vU + vec2(uPx.x, 0.)) - P, b = P - lugar(vU - vec2(uPx.x, 0.)), c = lugar(vU + vec2(0., uPx.y)) - P, d = P - lugar(vU - vec2(0., uPx.y));
  vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d)); if (dot(N, P) > 0.) N = -N;
  vec2 q = floor(gl_FragCoord.xy); float g = fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))) * 6.2831853; float R = uRaio * (1. + P.z * .035), tela = lim2(R / (P.z * uProj.y * 2.)), s = 0., w = 0.;
  for (int i = 0; i < 11; i++) { float f = (float(i) + .5) / 11., an = g + float(i) * 2.399963; vec2 u = vU + vec2(cos(an) * uProj.y / uProj.x, sin(an)) * tela * f; vec3 v = lugar(u) - P; float l2 = dot(v, v), nv = dot(v, N) - .012 * P.z * .3; float k = max(0., nv) / sqrt(l2 + .0001) * smoothstep(1., .0, l2 / (R * R)); s += k; w += 1.; }
  o = vec4(clamp(1. - s / w * 1.9, .32, 1.), clamp(P.z / 90., 0., 1.), 0., 1.);
}`.replace("void main", "float lim2(float v) { return clamp(v, .004, .16); }\nvoid main");
const SUAVE_F = `uniform sampler2D uT; uniform vec2 uD; in vec2 vU; layout(location = 0) out vec4 o;
void main() { vec4 c = texture(uT, vU); float s = c.r, w = 1.; for (int i = 1; i < 4; i++) for (int j = -1; j < 2; j += 2) { vec4 t = texture(uT, vU + uD * float(i * j)); float k = exp(-abs(t.g - c.g) * 900. * (1. - c.g * .8)) * (1. - float(i) * .18); s += t.r * k; w += k; } o = vec4(s / w, c.g, 0., 1.); }`;
/* Clarão: a imagem encolhida em passos e somada de volta, muito ao de leve. */
const DESCE_F = `uniform sampler2D uT; uniform vec2 uPx; uniform float uPrimeiro; in vec2 vU; layout(location = 0) out vec4 o;
vec3 l(vec2 d) { vec3 c = texture(uT, vU + d * uPx).rgb; return uPrimeiro > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .12) : c; }
void main() { vec3 c = l(vec2(0.)) * .125 + (l(vec2(-2., 2.)) + l(vec2(2., 2.)) + l(vec2(-2., -2.)) + l(vec2(2., -2.))) * .03125 + (l(vec2(0., 2.)) + l(vec2(-2., 0.)) + l(vec2(2., 0.)) + l(vec2(0., -2.))) * .0625 + (l(vec2(-1., 1.)) + l(vec2(1., 1.)) + l(vec2(-1., -1.)) + l(vec2(1., -1.))) * .125; o = vec4(min(c, vec3(60.)), 1.); }`;
const SOBE_F = `uniform sampler2D uT; uniform vec2 uPx; in vec2 vU; layout(location = 0) out vec4 o;
void main() { vec3 c = texture(uT, vU).rgb * 4.; for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) if (i != 0 || j != 0) c += texture(uT, vU + vec2(i, j) * uPx).rgb * (i == 0 || j == 0 ? 2. : 1.); o = vec4(c / 16., 1.); }`;
/* A cor final: exposição, clarão, curva de película (AgX), ajuste de cor, cantos mais escuros e um grão que não se nota. */
const FINAL_F = `
uniform sampler2D uImg, uClarao, uContacto; uniform vec4 uCorF, uGrau; uniform vec3 uSombraCor, uLuzCor; uniform vec2 uPx; uniform float uAO, uT; in vec2 vU; layout(location = 0) out vec4 o;
vec3 agx(vec3 c) {
  c = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * c;
  c = clamp((log2(max(c, vec3(1e-10))) + 12.47393) / 16.5, 0., 1.); vec3 a = c * c, b = a * a; c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232;
  return c;
}
vec3 agxFim(vec3 c) { c = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * c; return pow(max(c, vec3(0.)), vec3(2.2)); }
void main() {
  vec3 c = texture(uImg, vU).rgb;
  /* nitidez leve, para compensar quando se desenha com menos pontos */
  vec3 n = texture(uImg, vU + vec2(0., uPx.y)).rgb, s = texture(uImg, vU - vec2(0., uPx.y)).rgb, e = texture(uImg, vU + vec2(uPx.x, 0.)).rgb, w = texture(uImg, vU - vec2(uPx.x, 0.)).rgb; vec3 mi = min(min(n, s), min(e, w)), ma = max(max(n, s), max(e, w));
  c = clamp(c + (c * 4. - n - s - e - w) * uGrau.w, min(mi, c), max(ma, c));
  float ao = mix(1., texture(uContacto, vU).r, uAO), l = dot(c, vec3(.2126, .7152, .0722)) * uCorF.x; c *= mix(ao, 1., smoothstep(.25, 1.6, l) * .75);
  c = mix(c, texture(uClarao, vU).rgb / 6., uCorF.y); c *= uCorF.x; vec2 d = vU - .5; c *= 1. - dot(d, d) * uCorF.z;
  c = agx(c); float y = dot(c, vec3(.2126, .7152, .0722)); c = pow(max(c, vec3(0.)), vec3(uGrau.x)) * uGrau.y; float y2 = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(y2), c, uGrau.z); c += uSombraCor * (1. - smoothstep(0., .55, y)) + uLuzCor * smoothstep(.45, 1., y);
  c = agxFim(c); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  float g = fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - .5; o = vec4(c + g * uCorF.w, 1.);
}`;

/* Ruído que se repete sem costura: manchas largas, manchas médias, células ao acaso, grão. */
function fazRuido() {
  const n = 256, d = new Uint8Array(n * n * 4); let s = 7; const R = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const grelha = k => { const g = new Float32Array(k * k); for (let i = 0; i < g.length; i++) g[i] = R(); return (x, y) => { const u = x * k / n, v = y * k / n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), z = (I, J) => g[(J % k) * k + I % k]; return (z(i, j) * (1 - p) + z(i + 1, j) * p) * (1 - q) + (z(i, j + 1) * (1 - p) + z(i + 1, j + 1) * p) * q; }; };
  const c = [4, 8, 16, 32, 64, 128].map(grelha), m = [8, 16, 32, 64].map(grelha), z = [16, 64].map(grelha);
  const poe = (k, f) => { let a = 1e9, b = -1e9; const v = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = v[y * n + x] = f(x, y); a = Math.min(a, q); b = Math.max(b, q); } for (let i = 0; i < v.length; i++) d[i * 4 + k] = (v[i] - a) / (b - a) * 255; };
  poe(0, (x, y) => c.reduce((s, f, i) => s + f(x, y) * .55 ** i, 0)); poe(1, (x, y) => m.reduce((s, f, i) => s + f(x, y) * .6 ** i, 0)); poe(2, (x, y) => z[0](x, y) * .6 + z[1](x, y) * .4); poe(3, () => R());
  const t = new T.DataTexture(d, n, n, T.RGBAFormat, T.UnsignedByteType); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export function motor(tela, opc = {}) {
  const r = new T.WebGLRenderer({ canvas: tela, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opc.guarda });
  r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.autoClear = false; r.info.autoReset = false; r.setPixelRatio(1);
  const gl = r.getContext(), QS = opc.sombra || 2048, ruido = fazRuido(), amostras = opc.amostras === undefined ? 4 : opc.amostras;
  const v3 = () => new T.Vector3(), v4 = (...a) => new T.Vector4(...a);
  /* o que é igual para todas as tintas */
  const U = {
    uSol: { value: v3() }, uSolCor: { value: v3() }, uCam: { value: v3() }, uSH: { value: Array.from({ length: 9 }, v3) }, uAtlas: { value: null }, uCupula: { value: null }, uCupulaK: { value: new T.Vector2(1, 1) },
    uSombra: { value: null }, uMS: { value: Array.from({ length: 4 }, () => new T.Matrix4()) }, uCorte: { value: v4(16, 62, 210, QS * 2) }, uNevoa: { value: v4(.0006, .012, 135, 1) }, uRuidoT: { value: v4() }, uRuido: { value: ruido },
    uFarol: { value: [v4(0, 0, 0, 90), v4(1, 0, 0, 0), v4(), v4()] }, uPontos: { value: Array.from({ length: 24 }, () => v4()) }, uNPontos: { value: 0 }, uNoite: { value: 0 }, uMolhado: { value: 0 }
  };
  const tinta = (vs, fs, u = {}, o = {}) => { const { def = {}, luz = true, ...resto } = o; return new T.RawShaderMaterial(Object.assign({ glslVersion: T.GLSL3, vertexShader: PRECISAO + vs, fragmentShader: PRECISAO + (luz ? LUZ : "") + fs, uniforms: Object.assign({}, U, u), defines: def }, resto)); };

  /* ---------- Quadros de sombra ---------- */
  const alvoS = new T.WebGLRenderTarget(QS * 2, QS * 2, { depthBuffer: true, stencilBuffer: false, format: T.RedFormat, type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  alvoS.depthTexture = new T.DepthTexture(QS * 2, QS * 2, T.UnsignedIntType); alvoS.depthTexture.compareFunction = T.LessEqualCompare; alvoS.depthTexture.minFilter = alvoS.depthTexture.magFilter = T.LinearFilter; U.uSombra.value = alvoS.depthTexture;
  const cSol = [0, 1, 2].map(() => new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)), cFarol = new T.PerspectiveCamera(62, 1.35, .3, 70), lado = [[0, 0], [1, 0], [0, 1], [1, 1]], cantos = Array.from({ length: 8 }, v3), meio = v3(), cima = v3(), dir = v3(), eD = v3(), eC = v3();
  const viesM = lado.map(([i, j]) => new T.Matrix4().set(.25, 0, 0, .25 + i * .5, 0, .25, 0, .25 + j * .5, 0, 0, .5, .5, 0, 0, 0, 1));
  function poeQuadro(q, cam, perto, longe, distSol) {
    /* a esfera que envolve o bocado de vista entre perto e longe; assim o quadro não muda de tamanho ao virar */
    const t = Math.tan(cam.fov * Math.PI / 360), k = Math.sqrt(1 + t * t * (1 + cam.aspect * cam.aspect)) , a = perto, b = longe; let c = (a + b) / 2 * k * k; c = Math.min(c, b); const raio = Math.max(Math.hypot(b - c, b * t * Math.sqrt(1 + cam.aspect * cam.aspect)), Math.hypot(c - a, a * t * Math.sqrt(1 + cam.aspect * cam.aspect)));
    cam.getWorldDirection(dir); meio.copy(cam.position).addScaledVector(dir, c); const o = cSol[q], s = U.uSol.value; cima.set(0, 1, 0); if (Math.abs(s.y) > .98) cima.set(1, 0, 0); eD.crossVectors(cima, s).normalize(); eC.crossVectors(s, eD);
    const px = 2 * raio / QS, x = Math.round(meio.dot(eD) / px) * px, y = Math.round(meio.dot(eC) / px) * px, z = meio.dot(s); meio.set(0, 0, 0).addScaledVector(eD, x).addScaledVector(eC, y).addScaledVector(s, z);
    o.left = -raio; o.right = raio; o.top = raio; o.bottom = -raio; o.near = 0; o.far = distSol + raio * 1.5; o.position.copy(meio).addScaledVector(s, distSol); o.up.copy(eC); o.lookAt(meio); o.updateProjectionMatrix(); o.updateMatrixWorld(); U.uMS.value[q].multiplyMatrices(viesM[q], o.projectionMatrix).multiply(o.matrixWorldInverse); o._raio = raio;
  }
  function desenhaQuadro(q, cena, cam) { r.setRenderTarget(alvoS); alvoS.viewport.set(lado[q][0] * QS, lado[q][1] * QS, QS, QS); alvoS.scissor.copy(alvoS.viewport); alvoS.scissorTest = true; r.setRenderTarget(alvoS); r.clear(false, true, false); r.render(cena, cam); }
  let vez = 0; const feito = [null, null, null];
  /* perto todos os quadros; longe à vez, porque lá quase nada muda */
  function sombras(cena, cam, tudo) {
    const C = U.uCorte.value, d = [[.2, C.x + .6, 60], [C.x - 1, C.y + 2, 110], [C.y - 4, C.z, 190]]; vez++;
    for (let q = 0; q < 3; q++) { if (!tudo && q === 1 && vez % 2 || !tudo && q === 2 && vez % 6 !== 1) continue; poeQuadro(q, cam, d[q][0], d[q][1], d[q][2]); cena.userData.quadro = q; if (cena.userData.escolhe) cena.userData.escolhe(q, cSol[q]); desenhaQuadro(q, cena, cSol[q]); feito[q] = true; }
    if (U.uFarol.value[1].w > 0) { const F = U.uFarol.value; cFarol.position.set(F[0].x, F[0].y, F[0].z); cFarol.up.set(0, 1, 0); cFarol.lookAt(F[0].x + F[1].x, F[0].y + F[1].y, F[0].z + F[1].z); cFarol.updateMatrixWorld(); cFarol.updateProjectionMatrix(); U.uMS.value[3].multiplyMatrices(viesM[3], cFarol.projectionMatrix).multiply(cFarol.matrixWorldInverse); if (cena.userData.escolhe) cena.userData.escolhe(3, cFarol); desenhaQuadro(3, cena, cFarol); }
    alvoS.scissorTest = false;
  }

  /* ---------- Imagem ---------- */
  const tri = new T.BufferGeometry(); tri.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const camF = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), cenaF = new T.Scene(), folha = new T.Mesh(tri); folha.frustumCulled = false; cenaF.add(folha);
  const passe = (m, alvo) => { folha.material = m; r.setRenderTarget(alvo); r.render(cenaF, camF); };
  const simples = (fs, u) => tinta(FIM_V, fs, u, { luz: false, depthTest: false, depthWrite: false });
  const mAO = simples(CONTACTO_F, { uFundo: { value: null }, uProj: { value: v4() }, uPx: { value: new T.Vector2() }, uRaio: { value: .75 } }), mSuave = simples(SUAVE_F, { uT: { value: null }, uD: { value: new T.Vector2() } }), mDesce = simples(DESCE_F, { uT: { value: null }, uPx: { value: new T.Vector2() }, uPrimeiro: { value: 0 } }), mSobe = simples(SOBE_F, { uT: { value: null }, uPx: { value: new T.Vector2() } }); mSobe.blending = T.AdditiveBlending; mSobe.transparent = true;
  const mFim = simples(FINAL_F, { uImg: { value: null }, uClarao: { value: null }, uContacto: { value: null }, uCorF: { value: v4(1, .08, .38, .012) }, uGrau: { value: v4(1.34, 1, 1.25, .12) }, uSombraCor: { value: v3() }, uLuzCor: { value: v3() }, uPx: { value: new T.Vector2() }, uAO: { value: 1 }, uT: { value: 0 } });
  const mCeu = tinta(CEU_V, CEU_F, { uInv: { value: new T.Matrix4() } }, { depthWrite: false }); mCeu.depthFunc = T.LessEqualDepth; const ceu = new T.Mesh(tri, mCeu); ceu.frustumCulled = false; ceu.renderOrder = 50;
  const hdr = { format: T.RGBAFormat, type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, stencilBuffer: false, generateMipmaps: false }; let W = 0, H = 0, img = null, ao1 = null, ao2 = null, cl = [];
  function tamanho(w, h) {
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === W && h === H) return; W = w; H = h; for (const a of [img, ao1, ao2, ...cl]) if (a) { if (a.depthTexture) a.depthTexture.dispose(); a.dispose(); }
    img = new T.WebGLRenderTarget(w, h, Object.assign({ samples: amostras, depthBuffer: true }, hdr)); img.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); img.depthTexture.minFilter = img.depthTexture.magFilter = T.NearestFilter;
    const m = { format: T.RGBAFormat, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }, a = w + 1 >> 1, b = h + 1 >> 1; ao1 = new T.WebGLRenderTarget(a, b, m); ao2 = new T.WebGLRenderTarget(a, b, m); cl = []; let x = w, y = h; for (let i = 0; i < 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); cl.push(new T.WebGLRenderTarget(x, y, Object.assign({ depthBuffer: false }, hdr))); }
  }
  const inv = new T.Matrix4();
  function quadro(cena, cenaS, cam, t = 0, o = {}) {
    r.info.reset(); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); U.uRuidoT.value.x = t; if (!o.semSombras) sombras(cenaS, cam, o.tudo);
    if (!ceu.parent) cena.add(ceu); inv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); mCeu.uniforms.uInv.value.copy(inv);
    if (cena.userData.escolhe) cena.userData.escolhe(cam); r.setRenderTarget(img); r.setClearColor(0, 1); r.clear(true, true, false); r.render(cena, cam);
    const p = cam.projectionMatrix.elements; mAO.uniforms.uProj.value.set(1 / p[0], 1 / p[5], p[14], p[10]);
    if (o.contacto !== false) { mAO.uniforms.uFundo.value = img.depthTexture; mAO.uniforms.uPx.value.set(1 / W, 1 / H); passe(mAO, ao1); mSuave.uniforms.uT.value = ao1.texture; mSuave.uniforms.uD.value.set(1.35 / ao1.width, 0); passe(mSuave, ao2); mSuave.uniforms.uT.value = ao2.texture; mSuave.uniforms.uD.value.set(0, 1.35 / ao1.height); passe(mSuave, ao1); }
    let fonte = img; for (let i = 0; i < cl.length; i++) { mDesce.uniforms.uT.value = fonte.texture; mDesce.uniforms.uPx.value.set(1 / fonte.width, 1 / fonte.height); mDesce.uniforms.uPrimeiro.value = i ? 0 : 1; passe(mDesce, cl[i]); fonte = cl[i]; }
    for (let i = cl.length - 1; i > 0; i--) { mSobe.uniforms.uT.value = cl[i].texture; mSobe.uniforms.uPx.value.set(1 / cl[i].width, 1 / cl[i].height); passe(mSobe, cl[i - 1]); }
    const f = mFim.uniforms; f.uImg.value = img.texture; f.uClarao.value = cl[0].texture; f.uContacto.value = ao1.texture; f.uPx.value.set(1 / W, 1 / H); f.uT.value = t % 10 * 60; f.uAO.value = o.contacto === false ? 0 : 1; passe(mFim, null);
  }
  /* o retrovisor: a rua vista para trás, num alvo pequeno; serve o quadro de sombra largo, que é o que chega lá atrás */
  let alvoE = null; const inv2 = new T.Matrix4(), corte = v4();
  function espelho(cena, cam) {
    if (!alvoE) alvoE = new T.WebGLRenderTarget(448, 124, Object.assign({ samples: amostras, depthBuffer: true }, hdr));
    cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); inv2.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); mCeu.uniforms.uInv.value.copy(inv2); if (!ceu.parent) cena.add(ceu); corte.copy(U.uCorte.value); U.uCorte.value.set(0, 0, corte.z, corte.w);
    if (cena.userData.escolhe) cena.userData.escolhe(cam); r.setRenderTarget(alvoE); r.setClearColor(0, 1); r.clear(true, true, false); r.render(cena, cam); U.uCorte.value.copy(corte); return alvoE.texture;
  }
  return { r, gl, T, U, tinta, tamanho, quadro, espelho, sombras, fim: mFim.uniforms, contacto: mAO.uniforms, get larg() { return W; }, get alto() { return H; }, get img() { return img; }, cSol, ruido, alvoS };
}
