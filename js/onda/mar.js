/* Onda gigante — o mar: a parede, o lábio que se atira, o tubo, a espuma e as costas da onda.
   A malha refaz-se a cada imagem com as mesmas contas da física (js/logic/onda.js): o que se vê é onde se surfa. Tudo está a andar com a onda;
   x é o caminho ao longo da crista, y para cima e z para a praia, com a crista em z = 0. A água sobe pela parede: os desenhos dela seguem uAnda. */
import * as T from "../vendor/three.js";
import { U, LUZ } from "./luz.js";
const B = SalaLogica.onda, lim = (v, a, b) => v < a ? a : v > b ? b : v, suave = (a, b, v) => { v = lim((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, G = 9.8;

/* ---------- Tabelas: para onde fica o ponto mais recuado de cada corte, e o caminho que a água já fez até cada altura ---------- */
const NP = 32, NF = B.NF, ZT = new Float64Array(NP + 1), LN = new Float64Array(B.YN.length);
for (let j = 0; j <= NP; j++) { const k = j * (NF + 1), top = B.topo(j / NP * 2); let l = 0; for (let i = 0; i <= NF; i++) { ZT[j] = Math.max(ZT[j], B.ZN[k + i]); if (i) l += 1 / NF / Math.sqrt(1 - .82 * lim(B.YN[k + i] / top, 0, 1)); LN[k + i] = l; } }
const recuo = p => { const u = lim(p, 0, 2) / 2 * NP, j = Math.min(NP - 1, Math.floor(u)); return ZT[j] + (ZT[j + 1] - ZT[j]) * (u - j); };

export function mar() {
  let P = B.onda(), xb = 0, Tub = 0, sobe = 1, H = P.H;
  const grupo = new T.Group();

  /* ---------- Onde está um ponto da parede ---------- */
  /* em(x, f): sítio, inclinação e normal na parede. f pode passar de 1, quando se voa por cima da crista. */
  function em(x, f, o = {}) {
    const e = B.estado(P, x, x - xb, sobe), p = e.p, Q = e.Q, h = e.h, g = lim(f, 0, 1); o.x = x; o.y = B.tab(B.YN, p, g) * Q; o.z = (recuo(p) - B.tab(B.ZN, p, g)) * Q; o.a = B.tab(B.ANG, p, g); o.Q = Q; o.h = h; o.p = p; o.L = B.tab(LN, p, g) * Q; return o;
  }

  /* ---------- As malhas ---------- */
  const NX = 132, FR = [], ZF = [0, 1.5, 4, 8, 14, 23, 36, 54, 80, 120, 190, 320, 600]; for (let i = 0; i <= 40; i++) { const t = i / 40; FR.push(t < .7 ? t / .7 * .62 : .62 + (t - .7) / .3 * .38); }
  const NFR = ZF.length - 1, N1 = NFR + FR.length, ZC = [600, 280, 130, 70, 40, 24, 14, 8, 4, 1.8, .6], NCU = 9, NLA = 14, N2 = ZC.length + NCU + NLA;
  function folha(linhas, mat, ordem, lado = 1) {
    const n = NX * linhas, g = new T.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), dad = new Float32Array(n * 4), idx = new Uint16Array((NX - 1) * (linhas - 1) * 6); let k = 0;
    for (let i = 0; i < NX - 1; i++) for (let j = 0; j < linhas - 1; j++) { const a = i * linhas + j, b = a + linhas; idx[k++] = a; idx[k++] = b; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b + 1; idx[k++] = a + 1; }
    const aP = new T.BufferAttribute(pos, 3), aN = new T.BufferAttribute(nor, 3), aD = new T.BufferAttribute(dad, 4); g.setAttribute("position", aP); g.setAttribute("normal", aN); g.setAttribute("aD", aD); g.setIndex(new T.BufferAttribute(idx, 1));
    const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = ordem; grupo.add(m);
    return { m, pos, nor, dad, linhas, pronto() { normais(pos, nor, linhas, lado); aP.needsUpdate = aN.needsUpdate = aD.needsUpdate = true; } };
  }
  function normais(p, n, L, lado) {
    for (let i = 0; i < NX; i++) { const a = Math.max(0, i - 1) * L, b = Math.min(NX - 1, i + 1) * L; for (let j = 0; j < L; j++) {
      const e = (a + j) * 3, d = (b + j) * 3, c = (i * L + Math.max(0, j - 1)) * 3, q = (i * L + Math.min(L - 1, j + 1)) * 3, ux = p[d] - p[e], uy = p[d + 1] - p[e + 1], uz = p[d + 2] - p[e + 2], vx = p[q] - p[c], vy = p[q + 1] - p[c + 1], vz = p[q + 2] - p[c + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = (Math.hypot(x, y, z) || 1) * lado, k = (i * L + j) * 3; n[k] = x / l; n[k + 1] = y / l; n[k + 2] = z / l; } }
  }
  /* aD: caminho da água, altura na parede (0 a 1), quantidade de espuma e quão fina é a água (0 a 1) */
  const vs = `attribute vec4 aD; varying vec3 vP, vN; varying vec4 vD; void main() { vP = position; vN = normal; vD = aD; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
  const agua = new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, vertexShader: vs, fragmentShader: LUZ + /* glsl */`varying vec3 vP, vN; varying vec4 vD;
    void main() {
      vec3 V = cameraPosition - vP; float d = length(V); V /= d; vec3 N = normalize(vN); bool tras = dot(N, V) < 0.; if (tras) N = -N;
      vec2 m = vec2(vP.x, vD.x - uAnda); float perto = 1. / (1. + d * .010), f = vD.y;
      vec3 X = normalize(vec3(1., 0., 0.) - N * N.x), Y = cross(N, X);
      vec4 a = texture2D(uRel, m * vec2(.021, .013)), b = texture2D(uRel, m * vec2(.083, .047) + vec2(uTempo * .012, 0.)), c = texture2D(uRel, m * vec2(.29, .19) - vec2(uTempo * .03, 0.));
      vec2 o = (a.rg - .5) * .75 + (b.rg - .5) * .85 * perto + (c.rg - .5) * .65 * perto * perto; vec3 n = normalize(N + (X * o.x + Y * o.y) * .62);
      float nv = max(dot(n, V), 0.), fr = .02 + .98 * pow(1. - nv, 5.); vec3 R = reflect(-V, n); vec3 mar2 = uFunda * 1.6 + uRasa * .10 * uHorizonte;
      vec3 refl = mix(mar2, ceuLiso(vec3(R.x, abs(R.y), R.z)), smoothstep(-.12, .10, R.y));
      /* a luz que atravessa a onda: mais em cima, onde ela é fina, e quando o sol está do outro lado */
      float contra = pow(max(dot(-V, normalize(uSol + vec3(0., .25, 0.))), 0.), 2.), difusa = .55 + .45 * dot(n, uSol), fina = vD.w;
      vec3 luz = uHorizonte * .55 + uZenite * .5 + uCorSol * .30 * max(difusa, 0.); vec3 corpo = uFunda * (1.2 + luz) + uRasa * luz * (.055 + .10 * smoothstep(.15, .9, f) + fina * (.34 + .9 * contra) + .05 * (a.a - .5));
      vec3 cor = mix(corpo, refl, fr * (tras ? .45 : 1.));
      cor += uCorSol * (pow(max(dot(R, uSol), 0.), 260.) * 5. + pow(max(dot(R, uSol), 0.), 38.) * .16) * (1. - .75 * uNuvens);
      /* rendas de espuma, que sobem com a água */
      vec2 e = m * vec2(.043, .016) + (a.rg - .5) * .16; float r1 = texture2D(uRel, e).b, r2 = texture2D(uRel, m * vec2(.15, .062) + (b.rg - .5) * .10).b, nu = texture2D(uRel, m * vec2(.017, .0045)).a, fio = texture2D(uRel, m * vec2(.11, .009)).a, q = vD.z;
      float esp = smoothstep(1.06 - q, 1.55 - q * .95, r1 * .34 + r2 * .22 * perto + nu * .62 + (fio - .45) * .42) * smoothstep(0., .12, q);
      esp = max(esp, smoothstep(.86, 1.25, q + (r2 - .5) * .5 + (nu - .5) * .4));
      vec3 branco = uHorizonte * .62 + uZenite * .22 + uCorSol * .24 * max(.35 + .65 * dot(n, uSol), 0.); cor = mix(cor, branco * (.72 + .28 * r2), esp * .93);
      gl_FragColor = vec4(revela(neblina(cor, vP)), 1.); }` });
  const frente = folha(N1, agua, 1), costas = folha(N2, agua, 2, -1);

  /* ---------- A espuma: um rolo de nuvens de água ---------- */
  const NE = 26, espuma = new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide,
    vertexShader: `uniform sampler2D uRel; uniform float uTempo, uH; attribute vec4 aD; varying vec3 vP, vN; varying vec4 vD; varying float vB; void main() { vec2 q = vec2(position.x - position.z * .6, position.y * .9 + position.z * .4) * .012 + vec2(uTempo * .03, -uTempo * .10); float a = texture2D(uRel, q).a, b = texture2D(uRel, q * 3.1 + vec2(0., -uTempo * .11)).a; vB = a * .5 + b * .5;
      vec3 p = position + normal * (vB - .46) * aD.w * 1.5; vP = p; vN = normal; vD = aD; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: LUZ + `varying vec3 vP, vN; varying vec4 vD; varying float vB; void main() { if (vD.z < .02) discard; vec2 q = vec2(vP.x - vP.z * .6, vP.y * 1.1 + vP.z * .45) * .034 + vec2(uTempo * .05, -uTempo * .22); vec4 a = texture2D(uRel, q), b = texture2D(uRel, q * 2.7 + vec2(.2, -uTempo * .2)), c = texture2D(uRel, q * 7. - vec2(0., uTempo * .5));
      float k = a.a * .42 + b.a * .34 + c.a * .24; if (k + vD.z * 1.2 < .74) discard; vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
      /* os novelos: bolhas de duas grandezas, vistas de longe como couve-flor; a luz bate-lhes por cima e o fundo entre elas fica escuro */
      #define BO(p, m) (1. - texture2D(uRel, p, m).b)
      vec2 e1 = q * 1.1 + (b.rg - .5) * .04, e2 = q * 2.9 + (c.rg - .5) * .05; float b1 = BO(e1, 2.6), b2 = BO(e2, 2.2); vec2 g = vec2(BO(e1 + vec2(.014, 0.), 2.6), BO(e1 + vec2(0., .014), 2.6)) - b1, h = vec2(BO(e2 + vec2(.014, 0.), 2.2), BO(e2 + vec2(0., .014), 2.2)) - b2;
      g = g * 2.6 + h * 1.7; N = normalize(N - vec3(g.x, g.y, g.y * -.5) * .9); float s = smoothstep(.25, .95, b1 * .55 + b2 * .33 + k * .25) * (.7 + .3 * smoothstep(.25, .6, vB)), so = max(dot(N, uSol) * .75 + .25, 0.), ce = .5 + .5 * N.y; vec3 l = uHorizonte * (.36 + .24 * ce) * (.76 + .30 * s) + uZenite * .26 + uCorSol * .30 * so * (.35 + .65 * s); gl_FragColor = vec4(revela(neblina(l, vP)), 1.); }` });
  const rolo = folha(NE, espuma, 3, -1);

  const xs = new Float32Array(NX);
  /* A onda nesta imagem. xo: onde está a câmara; ela fica sempre com mais pontos ao pé. */
  function anda(estadoDaOnda, xo) {
    P = B.onda(); H = P.H; xb = estadoDaOnda.xb; Tub = estadoDaOnda.T; sobe = estadoDaOnda.sobe; const V = P.V, TT = H / V;
    for (let i = 0; i < NX; i++) { const t = i / (NX - 1) * 2 - .55; xs[i] = xo + H * (t < 0 ? t * 5.2 : t * 1.35 + 5.2 * t * t + 9 * Math.pow(t, 6)); }
    for (let i = 0; i < NX; i++) {
      const x = xs[i], s = x - xb, u = -s / H, e = B.estado(P, x, s, sobe), p = e.p, Q = e.Q, h = e.h, zt = recuo(p), a0 = i * N1; let Lt = 0;
      const jp = lim(p, 0, 2) / 2 * NP, j = Math.min(NP - 1, Math.floor(jp)), w = jp - j, A = j * (NF + 1), C = A + NF + 1, le = (T1, f) => { const v = f * NF, k = Math.min(NF - 1, Math.floor(v)), b = v - k; return (T1[A + k] * (1 - b) + T1[A + k + 1] * b) * (1 - w) + (T1[C + k] * (1 - b) + T1[C + k + 1] * b) * w; };
      const zb = zt * Q, tub = B.em(P.tubo, lim(x, 0, P.L)), perto = suave(2.6, 0, s / H), roto = suave(0, .5, u);
      for (let r = 0; r < NFR; r++) { const z = ZF[NFR - r], k = a0 + r, o = z / (z + 60) * .9 * Math.sin((z + U.uAnda.value) * .021 + x * .004) * (1 + H * .02); frente.pos.set([x, -.02 * h * Math.min(1, z / 14) + o, zb + z], k * 3); frente.dad.set([-z, 0, .30 * perto + .45 * roto, 0], k * 4); }
      for (let r = 0; r < FR.length; r++) {
        const f = FR[r], k = a0 + NFR + r, y = le(B.YN, f) * Q, z = (zt - le(B.ZN, f)) * Q, l = Lt = le(LN, f) * Q; frente.pos.set([x, y, z], k * 3);
        const crista = suave(.80, 1, f) * suave(.62, 1, p); frente.dad.set([l, f, .27 * perto + .10 + .34 * suave(.3, 1, f) * perto + crista * (.42 - .22 * suave(1, 1.5, p)) + .10 * roto, suave(.55, 1, f) * (.30 + .70 * suave(.55, 1.25, p))], k * 4);
      }
      /* costas: descem devagar para o mar alto; por cima, a dobra do lábio; e o lábio a cair, como a água de uma mangueira */
      const b = lim(p - 1, 0, 1), f0 = 1 - .22 * b, gr = .05 * h * b, y0 = le(B.YN, f0) * Q + gr * .6, z0 = (zt - le(B.ZN, f0)) * Q, c0 = i * N2;
      for (let r = 0; r < ZC.length; r++) { const z = ZC[r] * (r ? H / 14 : 1), q = z / (H * 1.7), k = c0 + r; costas.pos.set([x, (y0 + .15 * h) / (1 + q * q * 1.4 + q * .35) - .15 * h, z0 - z], k * 3); costas.dad.set([Lt + z, .8 / (1 + q), .22 + .5 * roto + .35 * suave(.8, 1.1, p) / (1 + q * 3), .25 / (1 + q * 2)], k * 4); }
      let y1 = y0, z1 = z0; for (let r = 0; r < NCU; r++) { const f = f0 + (1 - f0) * (r + 1) / NCU, an = le(B.ANG, f), g = gr * (1 - .8 * (r + 1) / NCU) + .012 * h * (b > 0 ? 1 : 0), k = c0 + ZC.length + r; y1 = le(B.YN, f) * Q - Math.cos(an) * g; z1 = (zt - le(B.ZN, f)) * Q - Math.sin(an) * g; costas.pos.set([x, y1, z1], k * 3); costas.dad.set([Lt - (1 - f) * Q, .95, .40 + .22 * b, .55 + .35 * b], k * 4); }
      /* o lábio cai um pouco mais depressa do que uma pedra, para o tubo fechar perto de quem lá vai */ const tb = Math.max(0, 1.65 * u * H / (Math.max(.3, B.em(P.vel, lim(xb, 0, P.L))) * V)), vz = (.13 + .31 * tub) * V, cai = Math.sqrt(2 * Math.max(.1, y1) / G), ate = Math.min(tb * .9, cai * 1.02), fim = suave(0, 1, ate / cai);
      for (let r = 0; r < NLA; r++) { const q = (r + 1) / NLA, a = ate * q, k = c0 + ZC.length + NCU + r, gota = q * fim; costas.pos.set([x, Math.max(-.2, y1 - G * a * a / 2), z1 + vz * a], k * 3); costas.dad.set([Lt + a * V * .55, .95, .34 + .75 * gota * gota + .35 * suave(.75, 1, q) * lim(tb / TT * 2, 0, 1), .95 - .5 * gota], k * 4); }
      /* o rolo de espuma: nasce onde o lábio bate e, acabado o tubo, enche a parede toda */
      const cheio = suave(Tub - .1 * H, Tub + .75 * H, u * H), bate = suave(cai * .8, cai * 1.25, tb) * suave(.25, .6, tub), velho = 1 / (1 + Math.max(0, u - Tub / H) * .16), e0 = i * NE, zi = z1 + vz * ate;
      const alto = h * (cheio * (.86 * velho) + (1 - cheio) * bate * .20), larg = h * (cheio * 1.15 + (1 - cheio) * bate * .26), zc = cheio * (z0 - .1 * h) + (1 - cheio) * (zi - larg * .5), ha = cheio > .01 || bate > .02 ? 1 : 0;
      for (let r = 0; r < NE; r++) { const t = r / (NE - 1), q = t * Math.PI, k = e0 + r, fr = 1 - Math.cos(q); rolo.pos.set([x, ha ? Math.max(-.6, alto * Math.pow(Math.sin(q), .72) * (1.02 - .22 * t) - .3) : -9, zc + larg * fr * .5 + cheio * h * .30 * t * t], k * 3); rolo.dad.set([(1 - t) * 2.5 * h, t, ha ? Math.min(1, .15 + cheio * 1.2 + bate * .8) * Math.min(1, 6 * t) * Math.min(1, 9 * (1 - t) + .3) : 0, h * (.10 + .26 * cheio) * Math.sin(q)], k * 4); }
    }
    frente.pronto(); costas.pronto(); rolo.pronto();
  }
  return { grupo, em, anda, get xb() { return xb; }, larga() { for (const f of [frente, costas, rolo]) f.m.geometry.dispose(); agua.dispose(); espuma.dispose(); } };
}
