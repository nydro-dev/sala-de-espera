/* Dívida — as tintas: os programas que a placa gráfica corre para cada coisa que se vê (paredes, chão, vidros, folhas, chapa dos carros, céu)
   e o que todos partilham: o sol com sombras, a luz do céu, os reflexos e a neblina. Tudo em unidades lineares; a exposição e a cor final são do motor.js. */

export const PRECISAO = "precision highp float;\nprecision highp int;\nprecision highp sampler2DArray;\nprecision highp sampler2DShadow;\n";

/* ---------- Luz ----------
   uSH: luz difusa do céu e do chão, em harmónicas esféricas; uAtlas: o céu já desfocado, seis níveis de aspereza empilhados;
   uSombra: quatro quadros de profundidade vistos do sol (três distâncias e, à noite, os faróis). */
export const LUZ = `
#define PI 3.14159265
uniform vec3 uSol, uSolCor, uCam, uSH[9];
uniform sampler2D uAtlas;
uniform sampler2DShadow uSombra;
uniform mat4 uMS[4];
uniform vec4 uCorte;        // até onde vai cada quadro, e o tamanho de um ponto da sombra
uniform vec4 uNevoa;        // densidade, queda com a altura, altura de base, luz
uniform vec4 uRuidoT;       // tempo
uniform vec4 uFarol[4];     // faróis de quem conduz: posição e alcance; direção e ligado; cor
uniform vec4 uPontos[24];   // candeeiros e faróis dos outros: posição e raio, cor e tipo
uniform int uNPontos;

vec3 irradia(vec3 n) {
  return max(vec3(0.), uSH[0] * .282095 + uSH[1] * (.488603 * n.y) + uSH[2] * (.488603 * n.z) + uSH[3] * (.488603 * n.x)
    + uSH[4] * (1.092548 * n.x * n.y) + uSH[5] * (1.092548 * n.y * n.z) + uSH[6] * (.315392 * (3. * n.z * n.z - 1.))
    + uSH[7] * (1.092548 * n.x * n.z) + uSH[8] * (.546274 * (n.x * n.x - n.y * n.y)));
}
vec2 paraCeu(vec3 d) { return vec2(atan(d.x, -d.z) / (2. * PI) + .5 + .5, acos(clamp(d.y, -1., 1.)) / PI); }
vec3 ceuNivel(vec2 u, float n) { return texture(uAtlas, vec2(u.x, (clamp(u.y, .004, .996) + n) / 6.)).rgb; }
vec3 ceuAspero(vec3 d, float rug) { vec2 u = paraCeu(d); float n = clamp(rug, 0., 1.) * 5., a = floor(n); return mix(ceuNivel(u, a), ceuNivel(u, min(a + 1., 5.)), n - a); }

/* Uma leitura de sombra que já mistura vizinhos: tenda de 5x5 com nove leituras. */
float sombraQuadro(vec3 p) {
  float N = uCorte.w; vec2 uv = p.xy * N, b = floor(uv + .5), f = uv + .5 - b; b = (b - .5) / N;
  vec3 wu = vec3(4. - 3. * f.x, 7., 1. + 3. * f.x), wv = vec3(4. - 3. * f.y, 7., 1. + 3. * f.y);
  vec3 u = vec3((3. - 2. * f.x) / wu.x - 2., (3. + f.x) / 7., f.x / wu.z + 2.) / N, v = vec3((3. - 2. * f.y) / wv.x - 2., (3. + f.y) / 7., f.y / wv.z + 2.) / N;
  float s = 0.;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) s += wu[i] * wv[j] * texture(uSombra, vec3(b + vec2(u[i], v[j]), p.z));
  return s / 144.;
}
float sombra(vec3 P, vec3 N, float dist) {
  int q = dist < uCorte.x ? 0 : dist < uCorte.y ? 1 : 2;
  if (dist > uCorte.z) return 1.;
  float passo = q == 0 ? .015 : q == 1 ? .05 : .16, nl = clamp(dot(N, uSol), 0., 1.);
  vec4 s = uMS[q] * vec4(P + N * passo * (2. - nl) + uSol * passo * .9, 1.);
  float v = sombraQuadro(s.xyz);
  return q == 2 ? mix(v, 1., smoothstep(uCorte.z * .82, uCorte.z, dist)) : v;
}
vec3 brdfCeu(float f0, float rug, float nv) { vec4 r = rug * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; vec2 k = vec2(-1.04, 1.04) * a + r.zw; return vec3(f0 * k.x + k.y); }
float brilho(vec3 N, vec3 V, vec3 L, float rug, float f0) {
  vec3 H = normalize(L + V); float a = max(rug * rug, .002), a2 = a * a, nh = max(dot(N, H), 0.), nl = max(dot(N, L), 0.), nv = max(dot(N, V), .001), vh = max(dot(V, H), 0.);
  float d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d) * (.5 / (mix(2. * nl * nv, nl + nv, a) + .0001)) * (f0 + (1. - f0) * pow(1. - vh, 5.));
}
/* Luzes da noite: os dois faróis de quem conduz (com o quadro de sombra deles) e as luzes à volta. */
vec3 luzesNoite(vec3 P, vec3 N, vec3 V, vec3 alb, float rug, float f0) {
  vec3 s = vec3(0.);
  if (uFarol[1].w > 0.) {
    vec3 L = uFarol[0].xyz - P; float d2 = dot(L, L), d = sqrt(d2); L /= d; float c = dot(-L, uFarol[1].xyz);
    if (c > .5 && d < uFarol[0].w) {
      vec4 q = uMS[3] * vec4(P + N * .04, 1.); q.xyz /= q.w; vec2 k = (q.xy - vec2(.5, .5)) * 4. - 1.;
      float feixe = exp(-k.x * k.x * 3.2) * smoothstep(.30, -.02, k.y) * (.35 + .65 * smoothstep(-.9, -.05, k.y));
      float so = all(lessThan(abs(k), vec2(.98))) ? sombraQuadro(q.xyz) : 1.; float nl = max(dot(N, L), 0.);
      s += uFarol[2].rgb * uFarol[1].w * feixe * so * nl / (1. + d2 * .012) * (alb / PI + brilho(N, V, L, rug, f0));
    }
  }
  for (int i = 0; i < uNPontos; i++) {
    vec4 a = uPontos[i * 2], c = uPontos[i * 2 + 1]; vec3 L = a.xyz - P; float d2 = dot(L, L); if (d2 > a.w * a.w) continue; float d = sqrt(d2); L /= d;
    float j = 1. - d2 / (a.w * a.w), nl = max(dot(N, L), 0.), cone = c.w > 0. ? smoothstep(.1, .75, L.y) : 1.; s += c.rgb * (j * j / (1. + d2) * nl * cone) * (alb / PI + brilho(N, V, L, max(rug, .25), f0));
  }
  return s;
}
vec3 iluminaCom(vec3 P, vec3 alb, vec3 N, vec3 Ng, vec3 V, float rug, float f0, float ao, float som, vec3 reflexo) {
  float nl = max(dot(N, uSol), 0.), nv = max(dot(N, V), .001);
  vec3 dir = uSolCor * (nl * som) * (alb / PI + brilho(N, V, uSol, rug, f0));
  vec3 aoc = max(vec3(ao), ((ao * (alb * 2.0404 - .3324) + (alb * -4.7951 + .6417)) * ao + (alb * 2.7552 + .6903)) * ao);
  vec3 amb = irradia(N) * alb / PI * aoc;
  float aoe = clamp(pow(nv + ao, exp2(-16. * rug - 1.)) - 1. + ao, 0., 1.);
  return dir + amb + reflexo * brdfCeu(f0, rug, nv) * aoe + luzesNoite(P, N, V, alb, rug, f0) * mix(ao, 1., .5);
}
vec3 ilumina(vec3 P, vec3 alb, vec3 N, vec3 Ng, vec3 V, float rug, float f0, float ao, float som) {
  vec3 R = reflect(-V, N); R = normalize(mix(R, N, rug * rug)); return iluminaCom(P, alb, N, Ng, V, rug, f0, ao, som, ceuAspero(R, rug));
}
/* Ar entre a câmara e as coisas: puxa para a cor do céu naquela direção. */
vec3 ar(vec3 c, vec3 P) {
  vec3 d = P - uCam; float l = length(d); d /= l; float h = max(uCam.y - uNevoa.z, 0.), k = uNevoa.x * exp(-h * uNevoa.y), dy = d.y * uNevoa.y;
  float t = abs(dy * l) > .0001 ? (1. - exp(-dy * l)) / dy : l; float f = 1. - exp(-k * t);
  vec3 cor = ceuNivel(paraCeu(normalize(vec3(d.x, max(d.y, .02) + .03, d.z))), 2.); return mix(c, cor * uNevoa.w, f);
}
vec3 ajustaNormal(vec3 N, vec3 P, vec2 uv, vec2 n) {
  vec3 a = dFdx(P), b = dFdy(P); vec2 s = dFdx(uv), t = dFdy(uv); vec3 bp = cross(b, N), ap = cross(N, a);
  vec3 T = bp * s.x + ap * t.x, B = bp * s.y + ap * t.y; float m = max(dot(T, T), dot(B, B)); m = m > 0. ? inversesqrt(m) : 0.;
  return normalize(N + (T * n.x + B * n.y) * m);
}
`;

/* ---------- Mundo parado: paredes, telhados, muros, mobiliário ----------
   aCor: cor (sRGB) e luz ambiente que lá chega; aMat: material (255 = liso), aspereza ou sujidade, género, um número ao acaso. */
export const MUNDO_V = `
in vec3 position; in vec3 normal; in vec2 uv; in vec4 aCor; in vec4 aMat;
#ifdef INST
in mat4 instanceMatrix; in vec4 aTom;
#endif
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vP; out vec3 vN; out vec2 vU; out vec4 vC; flat out vec4 vM; out float vD;
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; vC = vec4(pow(aCor.rgb, vec3(2.2)), aCor.a); vM = aMat;
#ifdef INST
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n; vC.rgb *= aTom.rgb;
#endif
  p = modelMatrix * p; vP = p.xyz; vN = mat3(modelMatrix) * n; vU = uv; vec4 q = viewMatrix * p; vD = -q.z; gl_Position = projectionMatrix * q;
}`;

export const MUNDO_F = `
uniform sampler2D uInteriores; uniform sampler2DArray uCorA, uNorA; uniform sampler2D uRuido, uCupula; uniform sampler2D uLetreiros; uniform vec4 uMat[32]; uniform vec2 uCupulaK; uniform float uNoite;
in vec3 vP; in vec3 vN; in vec2 vU; in vec4 vC; flat in vec4 vM; in float vD;
layout(location = 0) out vec4 o;
float acaso(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
/* O que um vidro reflete: o céu a sério e, junto ao horizonte, a silhueta de casas e árvores do outro lado da rua. */
vec3 ceuNitido(vec3 d) { vec2 u = paraCeu(d); return d.y > 0. ? pow(texture(uCupula, vec2(fract(u.x), u.y / .52)).rgb, vec3(2.2)) * uCupulaK.x : ceuNivel(u, 0.); }
vec3 reflexoRua(vec3 d, vec3 P) {
  float az = atan(d.x, -d.z), a = texture(uRuido, vec2(az * .35 + P.x * .004, P.z * .004)).r, b = texture(uRuido, vec2(az * 1.7, .37 + P.x * .002)).g, h = .10 + .26 * a + .05 * b;
  vec3 c = ceuNitido(d), s = irradia(vec3(-d.x, .2, -d.z)) * mix(vec3(.05, .065, .03), vec3(.16, .14, .12), step(.5, b)) * .8; s += uSolCor * .02 * max(dot(-d, uSol) + .3, 0.);
  return mix(s, c, smoothstep(h - .012, h + .012, d.y));
}
void main() {
  vec3 V = normalize(uCam - vP), N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 Ng = N; float dist = length(uCam - vP);
  int cam = int(vM.x + .5), gen = int(vM.z + .5); float ao = vC.a, som = 1., rug, f0 = .04; vec3 alb = vC.rgb, em = vec3(0.);
  if (gen == 1) {
    /* vidro de janela: quarto escuro com cortina, e a rua refletida */
    float sd = vM.w / 255.; vec3 cima = vec3(0., 1., 0.), T = normalize(cross(cima, N)); vec3 v = vec3(dot(-V, T), -V.y, -dot(-V, N));
    vec2 u = fract(vU); vec2 fundo = vU + v.xy / max(v.z, .12) * vec2(.5, .42) * .9; float par = step(0., fundo.x) * step(fundo.x, 1.);
    vec3 dentro = mix(vec3(.035, .032, .03), vec3(.10, .09, .075), fract(sd * 7.3)) * (.35 + .65 * smoothstep(1.5, -.2, fundo.y)) * mix(.45, 1., par);
    float cort = step(.35, fract(sd * 3.7)), ab = .16 + .5 * fract(sd * 11.1), w = min(u.x, 1. - u.x); float pr = sin(vU.x * 58. + sin(vU.x * 13. + sd * 40.) * 2.) * .5 + .5;
    float tem = cort * smoothstep(ab * .5 + .012, ab * .5 - .012, w); vec3 pano = mix(vec3(.62, .60, .55), vec3(.42, .36, .30), step(.7, fract(sd * 5.9))) * (.62 + .38 * pr);
    alb = mix(dentro, pano * .55, tem); vec3 luzIn = irradia(N) / PI * ao; float s0 = sombra(vP, N, vD); luzIn += uSolCor * max(dot(N, uSol), 0.) * s0 / PI * (tem * .5 + .05);
    vec3 c = alb * luzIn;
    if (uNoite > .01 && fract(sd * 13.7) < .42) c += mix(vec3(1., .62, .28), vec3(1., .82, .58), fract(sd * 23.)) * uNoite * (tem > .5 ? .55 * (.7 + .3 * pr) : .30 * par + .1) * (.5 + .5 * fract(sd * 31.));
    vec2 on = (texture(uRuido, vU * .11 + sd * 7.).rg - .5) * .02 + (vec2(fract(sd * 17.), fract(sd * 29.)) - .5) * .02; vec3 R = reflect(-V, normalize(N + T * on.x + cima * on.y));
    float nv = max(dot(N, V), .001), F = .075 + .925 * pow(1. - nv, 5.); c = c * (1. - F) + reflexoRua(R, vP) * F * mix(.5, 1., ao) + uSolCor * s0 * brilho(N, V, uSol, .06, .08) * .5;
    c += luzesNoite(vP, N, V, vec3(.02), .15, .08); o = vec4(ar(c, vP), 1.); return;
  }
  if (gen == 7) {
    /* montra: uma sala a sério atrás do vidro. A cor traz o tamanho dela, vM.y o género da loja. */
    float sd = vM.w / 255., tp = floor(vM.y + .5); vec3 cima = vec3(0., 1., 0.), T = normalize(cross(cima, N)), v = vec3(dot(-V, T), -V.y, max(dot(V, N), .02)); vec2 S = max(pow(vC.rg, vec2(1. / 2.2)) * vec2(16., 4.), vec2(1.)), p0 = vU * S;
    float px = max(length(dFdx(vP)), length(dFdy(vP))), tz = 3.4 / v.z, tx = (v.x > 0. ? S.x - p0.x : p0.x) / max(abs(v.x), .001), ty = (v.y > 0. ? S.y - p0.y : p0.y) / max(abs(v.y), .001), t = min(tz, min(tx, ty)); vec3 q = vec3(p0, 0.) + v * t;
    vec2 cela = vec2(mod(tp, 4.), floor(tp / 4.)) , cu; float lod = log2(max(px * 128. * (1. + t / max(dist, 1.)), 1.)); vec3 ca; float aberta = step(.25, fract(sd * 9.7)), lamp = 0.;
    if (t == ty) { if (v.y < 0.) { vec2 f = abs(fract(q.xz / .45) - .5); ca = mix(vec3(.30, .28, .25), vec3(.16), smoothstep(.485, .495, max(f.x, f.y)) * clamp(.02 / px, 0., 1.)); } else { vec2 f = abs(fract(q.xz / vec2(2.2, 1.7) + sd) - .5); lamp = step(f.x, .27) * step(f.y, .1); ca = vec3(.55); } }
    else { cu = vec2(fract((t == tz ? q.x : v.x > 0. ? 6. - q.z : q.z + 2.) / 4. + floor(sd * 8.) / 8.), clamp(q.y / 2.8, .01, .99)); cu = clamp(cu, vec2(.004), vec2(.996)); ca = pow(textureLod(uInteriores, vec2((cela.x + cu.x) / 4., 1. - (cela.y + 1. - cu.y) / 4.), min(lod, 5.)).rgb, vec3(2.2)) * (t == tz ? 1. : .8); }
    vec3 ceu = irradia(N) / PI, li = ceu * (.05 + .55 * exp(-q.z * .85)) + (irradia(cima) * .035 + vec3(uNoite) * .32) * aberta * vec3(1., .94, .82); vec3 c = ca * li + lamp * (irradia(cima) * .35 + uNoite * 1.6) * aberta * vec3(1., .95, .86);
    float t1 = .42 / v.z; vec3 q1 = vec3(p0, 0.) + v * t1; if (q1.x > 0. && q1.x < S.x && q1.y > 0. && q1.y < 2.8 && t1 < t) { vec2 cq = clamp(vec2(fract(q1.x / 4. + floor(sd * 8.) / 8.), q1.y / 2.8), vec2(.004), vec2(.996)); vec4 fr = textureLod(uInteriores, vec2((cela.x + cq.x) / 4., 1. - (cela.y + 3. - cq.y) / 4.), min(lod, 5.)); c = mix(c, pow(fr.rgb / max(fr.a, .01), vec3(2.2)) * (ceu * .55 + (irradia(cima) * .03 + vec3(uNoite) * .3) * aberta + uSolCor * max(dot(N, uSol), 0.) * .12), smoothstep(.3, .7, fr.a)); }
    float s0 = sombra(vP, N, vD), nv = max(dot(N, V), .001), F = .06 + .94 * pow(1. - nv, 5.); vec2 on = (vec2(fract(sd * 17.), fract(sd * 29.)) - .5) * .012; vec3 R = reflect(-V, normalize(N + T * on.x + cima * on.y));
    c = c * (1. - F) * vec3(.93, .97, .95) + reflexoRua(R, vP) * F * mix(.6, 1., ao) + uSolCor * s0 * brilho(N, V, uSol, .05, .08) * .4 + luzesNoite(vP, N, V, vec3(.02), .15, .08); o = vec4(ar(c, vP), 1.); return;
  }
  vec2 uv = vU;
  if (cam < 32) {
    vec4 k = uMat[cam]; uv *= k.x; vec3 t = texture(uCorA, vec3(uv, float(cam))).rgb; vec3 m = texture(uNorA, vec3(uv, float(cam))).rgb; alb *= t * 2.; rug = clamp(m.b * k.y, .05, 1.); f0 = k.w;
    vec2 n = (m.rg * 2. - 1.) * k.z; N = ajustaNormal(N, vP, uv, n);
    /* tempo: manchas largas, escorridos por baixo do que sobressai, humidade junto ao chão */
    float suj = vM.y / 255.; vec4 r = texture(uRuido, vU * vec2(.043, .043) + vM.w * .137), q = texture(uRuido, vec2(vU.x * .31 + vM.w * .07, vU.y * .021));
    float mancha = (r.r - .5) * .30, esc = smoothstep(.58, .95, q.b) * suj * (.3 + .7 * r.g); alb *= 1. + mancha * (.35 + suj); alb = mix(alb, alb * vec3(.60, .57, .51), esc * .6);
    if (gen == 2) { float pe = smoothstep(.75, .0, vU.y + (r.g - .5) * .7) * (.25 + suj); alb = mix(alb, alb * vec3(.50, .49, .42), clamp(pe, 0., .85)); ao *= .72 + .28 * smoothstep(0., .5, vU.y); }
  } else { rug = vM.y / 255.; if (gen == 4) { f0 = .55; } }
  if (gen == 3) { /* estore: réguas de quatro centímetros */ float y = fract(vU.y / .042), l = smoothstep(0., .16, y) * smoothstep(1., .80, y); alb *= .72 + .28 * l; N = normalize(N + vec3(0., (y - .5) * .55, 0.)); ao *= .85 + .15 * l; }
  if (gen == 5) em = vC.rgb * uNoite * 3.;
  if (gen == 6) { vec3 l = texture(uLetreiros, vU).rgb; alb *= l * .88; em = l * uNoite * .55 * step(vU.y, .375) * step(.35, fract(vM.w * .0371 + vU.x * 0. + floor(vU.x * 3.) * .37 + floor(vU.y * 21.33) * .61)); }
  som = dot(Ng, uSol) > -.05 ? sombra(vP, Ng, vD) : 0.;
  vec3 c = ilumina(vP, alb, N, Ng, V, rug, f0, ao, som) + em; o = vec4(ar(c, vP), 1.);
}`;

/* ---------- Chão ----------
   Cada triângulo tem uma classe (alcatrão, pavê, relva…); a fotografia aérea dá a cor larga e os materiais dão o grão. */
export const CHAO_V = `
in vec3 position; in vec3 normal; in vec4 aCls; // classe, distância à borda (1/21 m), 1 saia ou 2 face de lancil
uniform mat4 viewMatrix, projectionMatrix;
out vec3 vP; out vec3 vN; flat out float vK; out float vB; out float vD;
void main() { vP = position; vN = normal; vK = aCls.x + min(aCls.z, 1.) * .5; vB = aCls.y / 21.; vec4 q = viewMatrix * vec4(position, 1.); vD = -q.z; gl_Position = projectionMatrix * q; }`;

export const CHAO_F = `
uniform sampler2DArray uCorA, uNorA; uniform sampler2D uRuido, uMacro, uChaoAO, uFendas; uniform vec4 uMacroR, uChao[96]; uniform float uNoite, uMolhado;
in vec3 vP; in vec3 vN; flat in float vK; in float vB; in float vD;
layout(location = 0) out vec4 o;
void main() {
  vec3 V = normalize(uCam - vP), N = normalize(vN), Ng = N; vec2 p = vP.xz; float dist = length(uCam - vP); bool face = fract(vK) > .25; int k = int(vK + .01) * 3;
  vec4 A = uChao[k], B = uChao[k + 1], C = uChao[k + 2]; // A: camada, escala, camada 2, escala 2 | B: cor, quanto manda a fotografia | C: aspereza, relevo, mistura da segunda, género
  vec2 mu = (p - uMacroR.xy) * uMacroR.zw; vec3 mc = texture(uMacro, mu).rgb * .86, mr = mc; vec2 mp = texture(uChaoAO, mu).rg; float ao = mp.r;
  vec4 r1 = texture(uRuido, p * .0231), r2 = texture(uRuido, p * .097 + .3), r3 = texture(uRuido, p * .41 + .7); int gen = int(C.w + .5);
  vec2 ua = p / A.y; mat2 g = mat2(.819, .574, -.574, .819); vec2 ub = g * p / A.w; float m2 = clamp((r1.r * .6 + r2.g * .4 - (1. - C.z)) * 6., 0., 1.);
  float l1 = A.x, l2 = A.z; vec3 tin = B.rgb;
  float verde = 0.; if (gen == 1) { /* terreno: a fotografia aérea diz se é erva ou terra, e se está seca; a cor vem de três tons limpos, para não trazer o ruído dela */
    float v = (mc.g - mc.r) / (mc.g + mc.r + .01), lu = dot(mc, vec3(.3, .6, .1)); verde = smoothstep(-.055, .04, v + (r1.b - .5) * .05 + (r2.r - .5) * .06 + (r3.g - .5) * .04); m2 = 1. - verde; float seca = smoothstep(.055, .15, lu + (r1.g - .5) * .10 + (r2.b - .5) * .06);
    vec3 erva = mix(vec3(.040, .062, .016), vec3(.128, .118, .040), seca), chao = mix(vec3(.110, .092, .046), vec3(.225, .188, .100), smoothstep(.05, .20, lu)); mc = mix(chao, erva, verde) * clamp(.55 + lu * 3.6, .62, 1.35) * (1. + (r3.g - .5) * .85 + (r2.g - .5) * .6); /* tufos e manchas, para o campo não ser liso ao longe */
    /* pátios: onde a folha diz que é piso, cimento com a cor da fotografia */
    if (mp.g + (r3.r - .5) * .30 + (r2.g - .5) * .16 - .34 * smoothstep(1.7, .3, vB) > .5) { gen = 0; verde = 0.; m2 = 0.; l1 = r1.b > .5 ? 17. : 4.; ua = p / 3.; float s = smoothstep(.52, .8, r1.r * .5 + r3.g * .5); mc = mix(vec3(.30, .29, .265), mr, .72) * mix(vec3(1.), vec3(.62, .60, .54), s * .6); } }
  if (face) { ua = vec2(abs(N.x) > abs(N.z) ? p.y : p.x, vP.y) / A.y; ub = ua; m2 = 0.; }
  vec3 ta = texture(uCorA, vec3(ua, l1)).rgb, na = texture(uNorA, vec3(ua, l1)).rgb, tb = ta, nb = na; if (m2 > .004) { tb = texture(uCorA, vec3(ub, l2)).rgb; nb = texture(uNorA, vec3(ub, l2)).rgb; }
  /* de perto junta uma segunda leitura noutra escala, para não se ver a repetição */
  if (gen <= 2) { vec3 tc = texture(uCorA, vec3(g * p / (A.y * 2.7), l1)).rgb; ta = mix(ta, ta * tc * 2., .55); }
  vec3 t = mix(ta, tb, m2) * 2., n = mix(na, nb, m2); if (gen == 1) t = mix(vec3(dot(t, vec3(.33))), t, .35); vec3 alb = mix(tin, mc, B.w) * t; float rug = clamp(n.b * C.x, .08, 1.); vec2 nx = (n.rg * 2. - 1.) * C.y; if (m2 > .5) nx = nx * g;
  alb *= 1. + (r1.g - .5) * .22 + (r2.r - .5) * .16;
  if (gen == 2) { /* alcatrão: trilhos dos pneus mais lisos, óleo ao meio da faixa, terra e folhas junto ao lancil */
    float b = vB; float tr = exp(-pow((b - .95) / .34, 2.)) + exp(-pow((b - 2.55) / .34, 2.)), ol = exp(-pow((b - 1.75) / .42, 2.)); alb *= 1. - .07 * tr - .10 * ol * r2.g; rug -= .07 * tr;
    float beira = smoothstep(.75, .02, b + (r3.r - .5) * .5); alb = mix(alb, vec3(.105, .088, .066), beira * .62); rug = mix(rug, .95, beira); nx *= 1. + beira;
    /* fendas, pele de crocodilo, betume e óleo: a mesma folha lida em dois sítios, escolhida por manchas */
    vec4 f1 = texture(uFendas, p / 12.), f2 = texture(uFendas, (g * p + 3.7) / 15.5), fe = mix(f1, f2, step(.5, r1.b)); float lig = smoothstep(.36, .60, r1.r * .7 + r2.g * .3), fd = clamp(fe.r * 1.25, 0., 1.) * mix(.35, 1., lig);
    alb *= .84 + .32 * fe.a; alb *= 1. - .62 * fd; rug = mix(rug, 1., fd); alb = mix(alb, vec3(.030, .030, .031), fe.g * mix(.30, .72, smoothstep(.42, .62, r1.g))); rug = mix(rug, .66, fe.g); alb *= 1. - .55 * fe.b * step(.9, b); rug = mix(rug, .45, fe.b * .7);
  } else if (gen == 3) { /* pavimentos: juntas e cantos mais sujos, musgo onde há pouco sol */ float s = smoothstep(.52, .8, r1.r * .5 + r3.g * .5); alb = mix(alb, alb * vec3(.55, .53, .47), s * .55); alb = mix(alb, vec3(.075, .085, .035), smoothstep(.95, .45, ao) * smoothstep(.45, .7, r2.g) * .5); }
  else if (gen == 4) { /* água: quase parada, com rugas miúdas */ N = vec3(0., 1., 0.); vec4 o1 = texture(uRuido, p * .11 + uRuidoT.x * vec2(.006, .004)), o2 = texture(uRuido, p * .37 - uRuidoT.x * vec2(.011, .007)); nx = (o1.rg - .5) * .10 + (o2.gb - .5) * .06; alb = tin * (.7 + .6 * r1.g); rug = .07; }
  if (face) { alb *= .8 + .2 * r3.r; ao *= .8; }
  /* humidade: mais escuro e mais espelhado nas covas */
  if (uMolhado > 0.) { float cova = smoothstep(.50, .66, r1.r * .55 + r2.r * .45 + (gen == 2 ? .03 : -.06)) * uMolhado, hum = uMolhado * .7; alb *= 1. - .42 * max(cova, hum); rug = mix(rug, mix(rug * .62, .05, cova), uMolhado); nx *= 1. - cova * .96; }
  N = normalize(vec3(N.x + nx.x, N.y, N.z + nx.y)); if (face) N = Ng; else if (verde > .01) N = normalize(N + vec3(uSol.x, 0., uSol.z) * .30 * verde); /* a erva está de pé: apanha o sol baixo de frente */
  float so = sombra(vP, Ng, vD); vec3 c = ilumina(vP, alb, N, Ng, V, rug, .04, ao, so); o = vec4(ar(c, vP), 1.);
}`;

/* ---------- Pinturas na estrada, tampas, remendos: folhas finas por cima do chão ---------- */
export const PINTURA_V = `
in vec3 position; in vec2 uv; in vec4 aCor; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec2 vU; out vec4 vC; out float vD;
void main() { vP = position; vU = uv; vC = vec4(pow(aCor.rgb, vec3(2.2)), aCor.a); vec4 q = viewMatrix * vec4(position, 1.); vD = -q.z; q.z += .024 / max(6., vD); gl_Position = projectionMatrix * q; }`;
export const PINTURA_F = `
uniform sampler2DArray uCorA, uNorA; uniform sampler2D uRuido; in vec3 vP; in vec2 vU; in vec4 vC; in float vD; layout(location = 0) out vec4 o;
void main() { vec3 V = normalize(uCam - vP), N = vec3(0., 1., 0.); vec2 p = vP.xz; vec3 t = texture(uCorA, vec3(p / 4., 12.)).rgb, n = texture(uNorA, vec3(p / 4., 12.)).rgb; vec4 r = texture(uRuido, p * .53), s = texture(uRuido, p * .11);
  vec4 q = texture(uRuido, p * 2.3), w = texture(uRuido, p * .031 + .37); float gasto = smoothstep(.20, .62, t.g * 1.1 + (r.r - .5) * .75 + (s.g - .5) * .6 + (q.b - .5) * .5 + (w.r - .5) * .9 + vC.a * .5 - .16); vec2 e = min(vU, 1. - vU); float a = gasto * vC.a * smoothstep(300., 200., vD); if (a < .02) discard;
  vec3 alb = vC.rgb * (.62 + .62 * t) * mix(.62, 1.02, smoothstep(.25, .75, s.b * .55 + r.g * .45)) * vec3(1., .985, .95); N = normalize(N + vec3(n.r * 2. - 1., 0., n.g * 2. - 1.) * .35); vec3 c = ilumina(vP, alb, N, vec3(0., 1., 0.), V, .62, .04, 1., sombra(vP, vec3(0., 1., 0.), vD)); o = vec4(ar(c, vP), a); }`;

/* Remendos de alcatrão (género 0) e tampas de ferro (género 1) */
export const DECAL_V = `
in vec3 position; in vec4 aUv; in vec4 aDir; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec4 vU; flat out vec4 vG; out float vD;
void main() { vP = position; vU = aUv; vG = aDir; vec4 q = viewMatrix * vec4(position, 1.); vD = -q.z; q.z += .014 / max(6., vD); gl_Position = projectionMatrix * q; }`;
export const DECAL_F = `
uniform sampler2DArray uCorA, uNorA; uniform sampler2D uRuido, uTampaC, uTampaN; in vec3 vP; in vec4 vU; flat in vec4 vG; in float vD; layout(location = 0) out vec4 o;
void main() { vec3 V = normalize(uCam - vP), N = vec3(0., 1., 0.), alb; vec2 p = vP.xz; if (vD > 130.) discard; float a, rug, so = sombra(vP, N, vD); vec4 r = texture(uRuido, p * .53), s = texture(uRuido, p * .11);
  if (vG.x < .5) { /* aUv: ao comprido e à largura em metros, comprimento e largura */
    vec2 e = min(vU.xy, vU.zw - vU.xy); float d = min(e.x, e.y) + (r.r - .5) * .05; a = smoothstep(.0, .018, d) * smoothstep(130., 90., vD); if (a < .02) discard; vec3 t = texture(uCorA, vec3(p / 2.6, 0.)).rgb, n = texture(uNorA, vec3(p / 2.6, 0.)).rgb;
    alb = mix(vec3(.052, .051, .050), vec3(.130, .127, .122), vG.y) * t * 2. * (.86 + .28 * s.g); float cos = smoothstep(.055, .025, d) * step(.35, fract(vG.y * 7.3)); alb = mix(alb, vec3(.018), cos * .8); rug = mix(.92, .5, cos); N = normalize(N + vec3(n.r * 2. - 1., 0., n.g * 2. - 1.) * .8);
  } else { vec4 t = texture(uTampaC, vU.xy); a = t.a; if (a < .02) discard; vec3 n = texture(uTampaN, vU.xy).rgb * 2. - 1.; alb = pow(t.rgb, vec3(2.2)); alb = mix(alb, vec3(.09, .075, .055), smoothstep(.45, .75, r.r) * .35); rug = .58; a *= smoothstep(130., 90., vD); vec2 q = vec2(n.x * vG.z - n.y * vG.w, n.x * vG.w + n.y * vG.z); N = normalize(N + vec3(q.x, 0., q.y) * .9); }
  vec3 c = ilumina(vP, alb, N, vec3(0., 1., 0.), V, rug, .04, 1., so); o = vec4(ar(c, vP), a); }`;

/* ---------- Folhas ----------
   Cartões com fotografias de ramos; a luz atravessa-as. */
export const FOLHA_V = `
in vec3 position; in vec3 normal; in vec2 uv; in vec4 aCor; in vec4 aMat;
#ifdef INST
in mat4 instanceMatrix; in vec4 aTom;
#endif
uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uRuidoT; out vec3 vP; out vec3 vN; out vec2 vU; out vec4 vC; flat out float vM; out float vD;
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; vC = vec4(pow(aCor.rgb, vec3(2.2)), aCor.a); vM = aMat.x; float f = aMat.y / 255.;
#ifdef INST
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n; vC.rgb *= aTom.rgb;
#endif
  float t = uRuidoT.x; p.xz += vec2(sin(t * 1.3 + p.x * .7 + p.z * .3) + .5 * sin(t * 3.1 + p.z * 2.3 + p.y), cos(t * 1.1 + p.z * .6) + .5 * cos(t * 2.7 + p.x * 2.1)) * .022 * f;
  vP = p.xyz; vN = n; vU = uv; vec4 q = viewMatrix * p; vD = -q.z; gl_Position = projectionMatrix * q;
}`;
/* tufos de erva: cada um só com sítio, rumo e feitio */
export const RELVA_V = `
in vec3 position; in vec2 uv; in vec4 aSit; in vec4 aFei; // sítio e rumo; largura, altura, limite, metade da folha
uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uRuidoT, uMacroR; uniform sampler2D uMacro, uChaoAO; uniform vec3 uCam; uniform float uAlcance; out vec3 vP; out vec3 vN; out vec2 vU; out vec4 vC; flat out float vM; out float vD;
void main() {
  float d = length(aSit.xz - uCam.xz), k = smoothstep(uAlcance, uAlcance * .66, d), c = cos(aSit.w), s = sin(aSit.w); if (aFei.y * k < .004) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 mu = (aSit.xz - uMacroR.xy) * uMacroR.zw; vec3 mc = textureLod(uMacro, mu, 0.).rgb * .86; float ver = smoothstep(-.055, .04, (mc.g - mc.r) / (mc.g + mc.r + .01)), lu = dot(mc, vec3(.3, .6, .1)), seca = smoothstep(.055, .15, lu);
  if (aFei.z > .5 + .5 * ver || textureLod(uChaoAO, mu, 0.).g > .42) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 q2 = mat2(c, s, -s, c) * position.xz * aFei.x; vec3 p = aSit.xyz + vec3(q2.x, position.y * aFei.y * k, q2.y); float t = uRuidoT.x, alto = position.y * aFei.y;
  p.xz += vec2(sin(t * 1.7 + p.x * .9 + p.z * .4) + .4 * sin(t * 4.3 + p.z * 3.1), cos(t * 1.3 + p.z * .8)) * .11 * alto * position.y;
  /* a mesma cor do chão que têm por baixo, um pouco mais viva nas pontas; uma ou outra já em palha */
  float um = fract(aSit.w * 5.31), dois = fract(aSit.w * 13.7); vec3 cor = mix(mix(vec3(.110, .092, .046), vec3(.225, .188, .100), smoothstep(.05, .20, lu)), mix(vec3(.040, .062, .016), vec3(.128, .118, .040), seca), ver) * clamp(.55 + lu * 3.6, .62, 1.35); cor = mix(cor, vec3(.19, .155, .075), step(.86 - .25 * seca, um) * .6) * (.8 + .5 * dois);
  vC = vec4(cor * mix(.8, 1.45, position.y), mix(.30, .9, position.y)); vM = CAMADA; vP = p; vN = normalize(vec3(q2.x * .5, 1., q2.y * .5)); vU = vec2(uv.x, uv.y * .5 + aFei.w); vec4 q = viewMatrix * vec4(p, 1.); vD = -q.z; gl_Position = projectionMatrix * q;
}`;
export const FOLHA_F = `
uniform sampler2DArray uFolhaC, uFolhaN; in vec3 vP; in vec3 vN; in vec2 vU; in vec4 vC; flat in float vM; in float vD; layout(location = 0) out vec4 o;
void main() {
  vec4 t = texture(uFolhaC, vec3(vU, vM), -1.7); vec2 ts = vec2(textureSize(uFolhaC, 0).xy); vec2 dx = dFdx(vU * ts), dy = dFdy(vU * ts); float mip = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy))));
  float a = t.a * (1. + max(mip - 1.2, 0.) * .10); vec3 V = normalize(uCam - vP); a *= smoothstep(.06, .42, abs(dot(normalize(cross(dFdx(vP), dFdy(vP))), V))); a = (a - .5) / max(fwidth(a), .0001) + .5;
  if (vM > 14.5) a = 1.; else if (vM > 13.5) { vec2 g = floor(gl_FragCoord.xy); a = clamp(t.a * 1.15 + (fract(52.9829189 * fract(dot(g, vec2(.06711056, .00583715)))) - .5) * .25 * step(.02, t.a), 0., 1.); }
  if (a < .05) discard;
  vec3 N = normalize(vN), m = texture(uFolhaN, vec3(vU, vM), -1.).rgb; N = ajustaNormal(N, vP, vU, (m.rg * 2. - 1.) * 1.1); float bri = dot(t.rgb, vec3(.333)); vec3 alb = t.rgb * t.rgb * 2. * mix(.55, 1.35, smoothstep(.45, .85, bri)) * vC.rgb; float ao = vC.a * mix(.72, 1., smoothstep(.4, .75, bri)), tr = m.b;
  float som = sombra(vP, normalize(vN), vD), nl = dot(N, uSol), fr = vM > 12.5 && vM < 13.5 ? max(nl * .85 + .15, 0.) : max(nl * .7 + .3, 0.) * step(-.3, nl), atras = max(dot(-V, uSol), 0.); atras *= atras;
  vec3 c = uSolCor * som * alb / PI * fr + uSolCor * som * alb * vec3(1.25, 1.15, .55) / PI * tr * (.12 + 1.15 * atras) * (1. - max(nl, 0.) * .6);
  /* luz que se espalha dentro da copa: as folhas de baixo nunca ficam pretas */
  c += (irradia(N) * .75 + irradia(vec3(0., 1., 0.)) * .22 + uSolCor * uSol.y * vec3(.035, .045, .018)) * alb / PI * (.14 + .86 * ao * ao) * 1.2 + uSolCor * som * min(brilho(N, V, uSol, .55, .04), .05) * max(nl, 0.) * ao * ao; vec3 R = reflect(-V, N); c += ceuAspero(R, .6) * brdfCeu(.04, .6, max(dot(N, V), .05)) * ao * .42 + luzesNoite(vP, N, V, alb, .6, .04);
  o = vec4(ar(c, vP), clamp(a, 0., 1.));
}`;

/* ---------- Carros ----------
   Chapa pintada com verniz por cima, plásticos, borrachas, vidros. aMat.x: 0 chapa, 1 plástico, 2 borracha, 3 metal, 4 vidro, 5 farol, 6 luz vermelha, 7 pisca, 8 dentro, 9 luz branca de trás */
export const CARRO_V = `
in vec3 position; in vec3 normal; in vec2 uv; in vec4 aCor; in vec4 aMat;
#ifdef INST
in mat4 instanceMatrix; in vec4 aTom; in vec4 aLuz; uniform vec4 uRodas; // eixos da frente e de trás, raio, de que lado para fora
#endif
#ifdef RODA
uniform mat4 uNoCarro;
#endif
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uTom, uLuz;
out vec3 vP; out vec3 vN; out vec3 vL; out vec2 vU; out vec4 vC; flat out vec4 vM; flat out vec4 vT; flat out vec4 vZ; out float vD;
void main() {
  /* os pontos vêm em quartos de milímetro */
  vec4 p = vec4(position * 2.5e-4, 1.); vec3 n = normal; vL = p.xyz; vC = vec4(pow(aCor.rgb, vec3(2.2)), aCor.a); vM = aMat; vU = uv * .01;
#ifdef RODA
  vL = (uNoCarro * p).xyz; vC.a *= mix(1., .34, smoothstep(-.02, .24, vL.y - .285)); /* dentro da cava é escuro */
#endif
#ifdef INST
  { vec2 e = vec2(p.x > 0. ? uRodas.x : uRodas.y, uRodas.z), d = p.xy - e; if (dot(d, d) < uRodas.z * uRodas.z * 1.03 && abs(p.z) > uRodas.w) { float a = -instanceMatrix[0][3], c = cos(a), s = sin(a); p.xy = e + mat2(c, s, -s, c) * d; n.xy = mat2(c, s, -s, c) * n.xy; } }
  p.xyz = (instanceMatrix * p).xyz; p.w = 1.; n = mat3(instanceMatrix) * n; vT = aTom; vZ = aLuz;
#else
  p = modelMatrix * p; n = mat3(modelMatrix) * n; vT = uTom; vZ = uLuz;
#endif
  vP = p.xyz; vN = n; vec4 q = viewMatrix * p; vD = -q.z; gl_Position = projectionMatrix * q;
}`;
export const CARRO_F = `
uniform sampler2D uRuido, uCupula, uCarroT; uniform vec2 uCupulaK; uniform float uNoite; uniform samplerCube uProxima; uniform float uTemProxima;
#ifdef DENTRO
uniform sampler2D uAtras; uniform float uTemAtras;
#endif
in vec3 vP; in vec3 vN; in vec3 vL; in vec2 vU; in vec4 vC; flat in vec4 vM; flat in vec4 vT; flat in vec4 vZ; in float vD; layout(location = 0) out vec4 o;
vec3 ceuNitido(vec3 d) { vec2 u = paraCeu(d); return d.y > 0. ? pow(texture(uCupula, vec2(fract(u.x), u.y / .52)).rgb, vec3(2.2)) * uCupulaK.x : ceuNivel(u, 0.); }
vec3 envolta(vec3 d, float rug) {
  if (uTemProxima > .5) { vec3 c = textureLod(uProxima, d, rug * 6.).rgb; return rug < .3 && d.y > .25 ? mix(ceuNitido(d), c, .5 + .5 * smoothstep(.0, .02, abs(dot(c, vec3(.33)) - dot(ceuNitido(d), vec3(.33))))) : c; }
  float az = atan(d.x, -d.z), a = texture(uRuido, vec2(az * .35 + vP.x * .004, vP.z * .004)).r, h = .06 + .2 * a, s = .02 + rug * .5; vec3 c = rug < .15 ? ceuNitido(d) : ceuAspero(d, rug), e = irradia(vec3(-d.x, .2, -d.z)) * vec3(.05, .055, .04);
  vec3 ch = irradia(vec3(0., 1., 0.)) * .055 + uSolCor * uSol.y * .035; e = mix(e, ch, smoothstep(.02 + s, -.04 - s, d.y)); return mix(e, c, smoothstep(h - s, h + s, d.y));
}
void main() {
#ifdef DENTRO
  if (!gl_FrontFacing || vM.x > 7.5 && vM.x < 8.5) discard; /* visto lá de dentro, quem tapa é a cabina */
#endif
  vec3 V = normalize(uCam - vP), N = normalize(vN); if (!gl_FrontFacing) N = -N; int g = int(vM.x + .5); float ao = vC.a, som = sombra(vP, N, vD), nv = max(dot(N, V), .001); vec3 c, alb = vC.rgb; float al = 1.;
  vec4 r = texture(uRuido, vL.xz * .7 + vL.y * .3), pf = texture(uRuido, vL.xy * 1.9 + vL.z); float po = vT.a * (.35 + .65 * smoothstep(.75, .15, vL.y + (r.r - .5) * .5)) ; // pó e terra, mais em baixo
  if (g == 0) { vec3 cor = vT.rgb * alb; cor *= 1. + (r.r - .5) * .10; float baco = vM.y / 255. * smoothstep(.3, 1., N.y + (r.g - .5) * .4); cor = mix(cor, cor * 1.12 + vec3(.022, .016, .015), baco * .55); cor = mix(cor, vec3(.17, .145, .115), po * .38);
    float rv = mix(.045, .34, clamp(baco * .8 + po * .55, 0., 1.)), F = .04 + .96 * pow(1. - nv, 5.); c = iluminaCom(vP, cor, N, N, V, .42, .04, ao, som, vec3(0.)) * (1. - F); vec3 R = reflect(-V, N);
    c += envolta(R, rv) * F * mix(1., .55, baco) * ao + uSolCor * som * brilho(N, V, uSol, max(rv, .07), .04) * 1.1; }
  else if (g == 1) { alb = mix(alb, vec3(.17, .145, .115), po * .30); float rg = max(vM.y / 255., .2); vec3 R = reflect(-V, N); c = iluminaCom(vP, alb, N, N, V, rg, .04, ao, som, envolta(R, rg)); }
  else if (g == 2) { alb = mix(alb, vec3(.14, .12, .10), po * .5); c = iluminaCom(vP, alb, N, N, V, .88, .03, ao, som, vec3(.02) * irradia(N)); }
#ifdef DENTRO
  else if (g == 3 && vM.y < 16. && uTemAtras > .5) { /* os espelhos de fora: metade da mesma vista para trás, com o flanco do carro na beira de dentro */
    float t = clamp((abs(vL.z) - .833) / .144, 0., 1.), v = clamp((vL.y - .943) / .094, 0., 1.), k = smoothstep(.17, .13, t - (v - .5) * .05); c = mix(texture(uAtras, vec2(.5 - sign(vL.z) * .5 * (t - .10), .06 + .88 * v)).rgb * .82, vT.rgb * irradia(vec3(-.3, .5, sign(vL.z))) / PI * .8, k); }
#endif
  else if (g == 3) { float rg = max(vM.y / 255., .08); vec3 R = reflect(-V, N); vec3 f = mix(alb, vec3(1.), pow(1. - nv, 5.)); c = envolta(R, rg) * f * ao + uSolCor * som * brilho(N, V, uSol, rg, .8) * alb + alb * .15 * irradia(N) / PI * ao; }
  else if (g == 4) { vec3 R = reflect(-V, N); float F = .05 + .95 * pow(1. - nv, 5.); c = envolta(R, .03) * F + uSolCor * som * brilho(N, V, uSol, .05, .05); float t = .42 + .3 * po; c += vec3(.10, .09, .075) * po * irradia(N) * .3; al = clamp(max(F, t), 0., 1.); c = c / max(al, .01) * 1. + vec3(.004, .006, .005) * irradia(N); }
  else if (g == 5 || g == 9) { vec3 R = reflect(-V, N); float F = .06 + .94 * pow(1. - nv, 5.), est = .5 + .5 * sin(vU.x * 130.); vec3 fu = mix(vec3(.30, .31, .32), vec3(.62, .63, .64), est * .5 + .5 * pf.r); c = envolta(normalize(R + N * .3), .18) * fu * .62 + iluminaCom(vP, fu * .4, N, N, V, .3, .04, ao, som, vec3(0.)) * .5 + envolta(R, .03) * F; c += (g == 5 ? vec3(1., .86, .66) * vZ.x * 14. : vec3(1., .95, .9) * vZ.w * 5.) * (.5 + .5 * est); }
  else if (g == 6 || g == 7) { float est = .6 + .4 * sin(vU.x * 160.) * sin(vU.y * 160.); vec3 cl = g == 6 ? vec3(.42, .012, .012) : vec3(.75, .24, .02); vec3 R = reflect(-V, N); float F = .05 + .95 * pow(1. - nv, 5.); c = iluminaCom(vP, cl * est, N, N, V, .2, .04, ao, som, vec3(0.)) + envolta(R, .04) * F; float on = g == 6 ? vZ.y : abs(vZ.z) < 1.5 ? vZ.z : step(0., vZ.z * vL.z); /* piscas: 1 os quatro, 2 os da direita, -2 os da esquerda */ c += cl * on * 9. * est; }
  else { c = iluminaCom(vP, alb, N, N, V, .8, .03, ao * .55, som * .35, vec3(.01)); }
  o = vec4(ar(c, vP), al);
}`;

/* ---------- A cabina, para quem conduz ----------
   aMat.x: 20 mostradores, 21 tecido, 22 forro, 23 espelho, 24 plástico, 25 luz de aviso, 26 borracha, 27 metal, 28 alcatifa. aCor.a traz quanta luz entra pelas janelas até ali;
   o sol, esse, entra a direito: vê-se por contas se a linha até ele passa por uma das janelas (as medidas vêm de cabina.py). */
export const CABINA_V = `
in vec3 position; in vec3 normal; in vec2 uv; in vec4 aCor; in vec4 aMat; uniform mat4 modelMatrix, viewMatrix, projectionMatrix, uNoCarro;
out vec3 vP; out vec3 vN; out vec3 vL; out vec3 vNL; out vec2 vU; out vec4 vC; flat out vec4 vM; out float vD;
void main() { vec4 p = uNoCarro * vec4(position * 2.5e-4, 1.); vec3 n = mat3(uNoCarro) * normal; vL = p.xyz; vNL = n; vC = vec4(pow(aCor.rgb, vec3(2.2)), aCor.a); vM = aMat; vU = uv * 1e-4; p = modelMatrix * p; vP = p.xyz; vN = mat3(modelMatrix) * n; vec4 q = viewMatrix * p; vD = -q.z; gl_Position = projectionMatrix * q; }`;
export const JANELAS = `
float janelas(vec3 p, vec3 d) {
  float r = 0., n = d.x + 1.5512 * d.y, t = (2.4388 - p.x - 1.5512 * p.y) / n; vec3 q;
  if (n > 0. && t > 0.) { q = p + d * t; float w = mix(.628, .535, clamp((q.y - .95) / .37, 0., 1.)); r = smoothstep(.945, .962, q.y) * smoothstep(1.336, 1.318, q.y) * smoothstep(w + .006, w - .010, abs(q.z)); }
  float s = d.z < 0. ? -1. : 1.; n = s * d.z + .46477 * d.y; t = (1.1969 - s * p.z - .46477 * p.y) / n;
  if (n > 0. && t > 0.) { q = p + d * t; float a = .775 - (q.y - .938) * 1.915, b = -1.165 + (q.y - .938) * .33; r = max(r, smoothstep(.936, .950, q.y) * smoothstep(1.300, 1.284, q.y) * smoothstep(a + .008, a - .010, q.x) * smoothstep(b - .008, b + .010, q.x) * smoothstep(.040, .052, abs(q.x + .30))); }
  n = -d.x + .88101 * d.y; t = (2.4856 + p.x - .88101 * p.y) / n; if (n > 0. && t > 0.) { q = p + d * t; r = max(r, smoothstep(.985, 1., q.y) * smoothstep(1.312, 1.296, q.y) * smoothstep(.545, .525, abs(q.z))); }
  return r;
}`;
export const CABINA_F = `
uniform sampler2D uRuido, uQuadro, uAtras; uniform mat3 uParaCarro; uniform vec4 uPont, uAvisos; uniform float uNoite, uTemAtras;
in vec3 vP; in vec3 vN; in vec3 vL; in vec3 vNL; in vec2 vU; in vec4 vC; flat in vec4 vM; in float vD; layout(location = 0) out vec4 o;
${JANELAS}
float acaso(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
/* um ponteiro: do centro c, com o ângulo a contado de cima para a direita, comprimento l */
float ponteiro(vec2 p, vec2 c, float a, float l, float w) { p -= c; vec2 d = vec2(sin(a), -cos(a)); float x = dot(p, d), y = abs(dot(p, vec2(-d.y, d.x))), e = w * mix(1., .45, clamp(x / l, 0., 1.)); return smoothstep(e + .8, e - .8, y) * smoothstep(-l * .16 - 1., -l * .16 + 1., x) * smoothstep(l + 1., l - 1., x); }
void main() {
  vec3 V = normalize(uCam - vP), N = normalize(vN), NL = normalize(vNL); if (!gl_FrontFacing) { N = -N; NL = -NL; } int g = int(vM.x + .5); float ao = vC.a, rug = max(vM.y / 255., .06), f0 = .04; vec3 alb = vC.rgb, SC = uParaCarro * uSol, luz = vec3(0.);
  vec4 r = texture(uRuido, vL.xz * 2.1 + vL.y * 1.3);
  /* pó: numa coisa destas há sempre algum, no que está virado para cima */
  float po = smoothstep(.55, .95, NL.y) * (.35 + .65 * r.r);
  if (g == 24 || g == 26) { vec4 gr = texture(uRuido, (abs(NL.z) > .6 ? vL.xy : abs(NL.x) > .6 ? vL.zy : vL.xz) * 13.); alb *= .90 + .20 * gr.r; rug = clamp(rug + (gr.g - .5) * .18, .15, 1.); alb = mix(alb, vec3(.16, .15, .135), po * .16); }
  else if (g == 21) {
    vec2 q = abs(NL.z) > .55 ? vL.xy : abs(NL.x) > .55 ? vL.zy : vL.xz; float t = texture(uRuido, q * 19.).r; vec2 k = mat2(.819, .574, -.574, .819) * q * 30., c = floor(k), f = fract(k) - .5; float h = acaso(c), w = smoothstep(.10, .05, abs(f.y + (h - .5) * .5)) * smoothstep(.42, .34, abs(f.x)) * step(.42, h);
    vec3 risco = h < .60 ? vec3(.035, .20, .21) : h < .80 ? vec3(.30, .035, .085) : vec3(.36, .24, .035); alb = mix(alb * (.62 + .60 * t), risco * (.7 + .5 * t), w * .85); rug = .95; f0 = .02;
  } else if (g == 22) { alb *= .86 + .28 * texture(uRuido, vL.xz * 23.).r; rug = 1.; f0 = .02; } else if (g == 28) { alb *= .55 + .9 * texture(uRuido, vL.xz * 27.).g; rug = 1.; f0 = .01; }
  else if (g == 20) {
    vec4 q = texture(uQuadro, vU); alb = pow(q.rgb, vec3(2.2)); vec2 p = vU * 1024.; float m = 0.; vec3 cor = vec3(.72, .105, .015);
    if (vU.y < .4) {
      /* luzes de aviso: só se veem quando estão acesas */
      vec4 L = vec4(step(length(p - vec2(330., 62.)), 26.), step(length(p - vec2(694., 62.)), 26.), step(length(p - vec2(846., 330.)), 27.), 0.); float ha = L.x + L.y + L.z, on = dot(L.xyz, uAvisos.yzw); alb *= mix(1., .10 + .9 * on, ha); luz += alb * on * 2.6; q.a *= 1. - ha;
      vec2 so = vec2(3., 5.); float s = max(max(ponteiro(p - so, vec2(512., 226.), uPont.x, 138., 5.), ponteiro(p - so, vec2(846., 232.), uPont.y, 92., 4.)), max(ponteiro(p - so, vec2(178., 214.), uPont.z, 62., 3.5), ponteiro(p - so, vec2(178., 312.), uPont.w, 62., 3.5))); alb *= 1. - .55 * s;
      m = max(max(ponteiro(p, vec2(512., 226.), uPont.x, 138., 5.), ponteiro(p, vec2(846., 232.), uPont.y, 92., 4.)), max(ponteiro(p, vec2(178., 214.), uPont.z, 62., 3.5), ponteiro(p, vec2(178., 312.), uPont.w, 62., 3.5))); alb = mix(alb, cor, m);
      float b = min(min(length(p - vec2(512., 226.)) / 24., length(p - vec2(846., 232.)) / 17.), min(length(p - vec2(178., 214.)) / 12., length(p - vec2(178., 312.)) / 12.)); alb = mix(alb, vec3(.012), smoothstep(1.05, .95, b)); m *= smoothstep(.95, 1.05, b); rug = .08;
    } else rug = .30;
    luz += (mix(alb, vec3(1., .36, .05), .35) * q.a * .55 + cor * m * .5) * max(uAvisos.x * mix(.35, 1., uNoite), .16 * (1. - uNoite)) + (vU.y > .4 ? alb * q.a * .25 : vec3(0.));
  } else if (g == 25) { luz = alb * uAvisos.x * .05; }
  vec3 R = reflect(-V, N), RC = uParaCarro * R; float nv = max(dot(N, V), .001), lj = janelas(vL, RC);
  if (g == 23) { /* o espelho: o que vem atrás, visto pelo óculo */
    vec3 meio = (irradia(vec3(0., 1., 0.)) + uSolCor * max(uSol.y, 0.) * .10) * .030, c = RC.y > .015 ? ceuAspero(R, .12) : irradia(vec3(0., 1., 0.)) * .05 + uSolCor * uSol.y * .03;
    if (uTemAtras > .5) { /* o óculo recortado no espelho, com os encostos do banco de trás em baixo e o forro à volta */
      vec2 q = vec2(vU.x - .5, vU.y - .5), e = vec2(fwidth(vU.x), fwidth(vU.y)) + vec2(.004, .012); float w = mix(.462, .420, vU.y), h = .475, k = max(abs(q.x) - w, 0.) * 3.6; float d = length(max(vec2((abs(q.x) - w + .035) * 3.6, abs(q.y) - h + .12), 0.)) - .12;
      float v = smoothstep(e.y, -e.y, d), b = abs(abs(q.x) - .21); v *= 1. - smoothstep(.115 + e.x, .115 - e.x, b) * smoothstep(e.y, -e.y, q.y + .335 - .05 * sqrt(max(0., 1. - b * b / .0133))); c = mix(meio * (vU.y > .85 ? 1.7 : 1.), texture(uAtras, vec2(1. - vU.x, vU.y)).rgb * .80 + meio * .25, v); o = vec4(c, 1.); return; }
    o = vec4(mix(meio, c * .85, lj), 1.); return; }
  float entra = janelas(vL, SC), som = entra > 0. && uSol.y > 0. ? entra * sombra(vP + uSol * 2.6, uSol, vD) : 0., nl = max(dot(N, uSol), 0.);
  /* a luz de dentro: um pouco do céu e muito do que a rua ao sol devolve pelas janelas */
  vec3 ceu = irradia(vec3(0., 1., 0.)), rua = uSolCor * max(uSol.y, 0.) * vec3(.24, .215, .18), amb = mix(ceu * .75 + rua, irradia(N), .25) * (ao * 2.0 + .045);
  vec3 c = alb / PI * amb + uSolCor * som * nl * (alb / PI + brilho(N, V, uSol, max(rug, .2), f0)) + luzesNoite(vP, N, V, alb, max(rug, .3), f0) * min(1., ao * 1.8);
  vec3 F = brdfCeu(g == 27 ? .55 : f0, rug, nv); c += mix(ceuAspero(R, rug), (ceu * .35 + rua) / PI, g == 27 || g == 20 ? .2 : .62) * (g == 27 ? alb * 1.6 : vec3(1.)) * F * mix(lj, ao, smoothstep(.25, .8, rug)) * (g == 20 ? .75 : .8);
  { vec3 L = vec3(.50, .86, -.355) - vL; float d2 = dot(L, L); c += alb * vec3(1., .42, .10) * uAvisos.x * uNoite * .010 * max(dot(NL, L) / sqrt(d2) * .7 + .3, 0.) / (d2 + .02); } /* o clarão dos mostradores */
  o = vec4(c + luz, 1.);
}`;

/* ---------- O que voa e o que marca ---------- */
/* fumo dos pneus (0), terra (1) e faíscas (2): pontos sempre virados para quem vê */
export const FUMO_V = `
in vec3 position; in vec4 aC; uniform float uPx; uniform mat4 viewMatrix, projectionMatrix; out vec4 vC; out vec3 vP;
void main() { vec4 p = viewMatrix * vec4(position, 1.); vP = position; vC = aC; gl_PointSize = aC.a <= 0. ? 0. : clamp(aC.b * uPx / max(-p.z, .5), 1., 300.); gl_Position = projectionMatrix * p; }`;
export const FUMO_F = `
uniform sampler2D uRuido; in vec4 vC; in vec3 vP; layout(location = 0) out vec4 o;
void main() { vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; if (r > 1.) discard; if (vC.r > 1.5) { float a = smoothstep(1., .0, r); o = vec4(vec3(9., 4.2, 1.1) * a * vC.a, a * .5); return; }
  float n = texture(uRuido, q * .55 + vC.g).r, a = smoothstep(1., .15, r + (n - .5) * .9) * vC.a; vec3 alb = vC.r > .5 ? vec3(.30, .23, .15) : vec3(.55); vec3 c = alb * (irradia(normalize(vec3(q.x, .8 - q.y, .2))) / PI + uSolCor * (.05 + .06 * (1. - r)) ); o = vec4(ar(c, vP), a); }`;
/* o sítio para onde ir: um véu de luz que sobe do chão */
export const COLUNA_V = `in vec3 position; in vec2 uv; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec2 vU; out vec3 vP; void main() { vU = uv; vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;
export const COLUNA_F = `in vec2 vU; in vec3 vP; uniform float uNoite; layout(location = 0) out vec4 o;
void main() { float f = smoothstep(4., 14., length(vP.xz - uCam.xz)), a = pow(1. - vU.y, 2.4) * (.62 + .10 * sin(uRuidoT.x * 3.)) * (.25 + .75 * f) + smoothstep(.02, .0, vU.y) * .5; o = vec4(vec3(1., .62, .12) * mix(1.7, .9, uNoite), a * .62); }`;

/* ---------- Só profundidade, para as sombras ---------- */
export const FUNDO_V = `
in vec3 position; in vec2 uv; in vec4 aMat;
#ifdef INST
in mat4 instanceMatrix;
#endif
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec2 vU; flat out float vM;
void main() {
#ifdef CARRO
  vec4 p = vec4(position * 2.5e-4, 1.);
#else
  vec4 p = vec4(position, 1.);
#endif
#ifdef INST
  p = instanceMatrix * p;
#endif
  vU = uv; vM = aMat.x; gl_Position = projectionMatrix * viewMatrix * modelMatrix * p; }`;
export const FUNDO_F = `
#ifdef RECORTE
uniform sampler2DArray uFolhaC;
#endif
in vec2 vU; flat in float vM; layout(location = 0) out vec4 o;
void main() {
#ifdef RECORTE
  if (texture(uFolhaC, vec3(vU, vM), -.5).a < .42) discard;
#endif
  o = vec4(1.); }`;

/* ---------- Pessoas ----------
   aMat.x: 0 pele, 1 cabelo, 2 roupa de cima, 3 roupa de baixo, 4 calçado, 5 boina, 6 olhos. Os ossos de cada passo vêm numa textura: três colunas por osso, uma linha por instante. */
const OSSATURA = `
in vec3 position; in vec3 normal; in vec4 aCor; in vec4 aMat; in vec4 aOsso; in vec4 aPeso;
#ifdef INST
in vec4 aSit; in vec4 aPose; in vec4 aT1; in vec4 aT2;
#else
uniform vec4 aPose, aT1, aT2; uniform mat4 modelMatrix;
#endif
uniform highp sampler2D uPaleta; uniform mat4 viewMatrix, projectionMatrix;
vec4 osso(int c, int a, int b, float k) { return mix(texelFetch(uPaleta, ivec2(c, a), 0), texelFetch(uPaleta, ivec2(c, b), 0), k); }
void anda(out vec3 P, out vec3 N) {
  int a = int(aPose.x + .5), b = int(aPose.y + .5); vec4 x = vec4(0.), y = vec4(0.), z = vec4(0.);
  for (int i = 0; i < 4; i++) { float w = aPeso[i]; if (w < .004) continue; int c = int(aOsso[i] + .5) * 3; x += w * osso(c, a, b, aPose.z); y += w * osso(c + 1, a, b, aPose.z); z += w * osso(c + 2, a, b, aPose.z); }
  vec4 p = vec4(position * 2.5e-4, 1.); P = vec3(dot(x, p), dot(y, p), dot(z, p)) * aPose.w; N = vec3(dot(x.xyz, normal), dot(y.xyz, normal), dot(z.xyz, normal));
#ifdef INST
  float c = cos(aSit.w), s = sin(aSit.w); P = vec3(P.x * c - P.z * s, P.y, P.x * s + P.z * c) + aSit.xyz; N = vec3(N.x * c - N.z * s, N.y, N.x * s + N.z * c);
#else
  P = (modelMatrix * vec4(P, 1.)).xyz; N = mat3(modelMatrix) * N;
#endif
}`;
export const GENTE_V = OSSATURA + `
out vec3 vP; out vec3 vN; out vec3 vL; out vec4 vC; flat out float vM; flat out float vT; out float vD;
void main() { vec3 n; anda(vP, n); vT = 1.; vN = n; vL = position * 2.5e-4; vC = vec4(pow(aCor.rgb, vec3(2.2)), aCor.a); vM = aMat.x; if (vM > 1.5 && vM < 2.5) { vC.rgb *= aT1.rgb; vT = aT1.w; } else if (vM > 2.5 && vM < 3.5) { vC.rgb *= aT2.rgb; vT = aT2.w; } vec4 q = viewMatrix * vec4(vP, 1.); vD = -q.z; gl_Position = projectionMatrix * q; }`;
export const GENTE_S = OSSATURA + `
out vec2 vU; flat out float vM; void main() { vec3 p, n; anda(p, n); vU = vec2(0.); vM = 0.; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
export const GENTE_F = `
uniform sampler2D uRuido;
#ifdef ABRIGO
uniform float uAbrigo; /* quanta luz do céu chega a quem vai dentro de um carro */
#else
const float uAbrigo = 1.;
#endif
in vec3 vP; in vec3 vN; in vec3 vL; in vec4 vC; flat in float vM; flat in float vT; in float vD; layout(location = 0) out vec4 o;
void main() {
  int t = int(vM + .5); vec3 N = normalize(vN), V = normalize(uCam - vP), alb = vC.rgb; float rug = .85, f0 = .035, ao = vC.a * uAbrigo, som = sombra(vP, N, vD); if (dot(N, V) < 0.) N = normalize(N - V * dot(N, V) * 1.02);
  if (t == 2 || t == 3 || t == 5) { vec2 u = vec2(vL.x + vL.z, vL.y); vec3 a = texture(uRuido, u * vec2(2.1, 3.7)).rgb + texture(uRuido, u * vec2(6.3, 9.1) + .3).rgb * .5 - .75; N = normalize(N + (a - dot(a, N) * N) * .30 * smoothstep(40., 6., vD)); alb *= .93 + .14 * texture(uRuido, u * 21.).a; rug = .93; f0 = .025; vec2 m = vec2(abs(vL.z) + (abs(vL.z) > .19 ? vL.x : 0.), vL.y); float w = max(fwidth(m.y), .0008);
    if (vT > 1.5 && vT < 2.5) { vec2 q = abs(fract(m / .062) - .5), k = smoothstep(.17 + w * 8., .17 - w * 8., q), l = smoothstep(.47 - w * 8., .47 + w * 8., q); alb = mix(alb * mix(vec3(1.), vec3(.42, .46, .55), (k.x + k.y) * .5), vec3(.50, .12, .09), max(l.x, l.y) * .5 * step(w, .02)); } else if (vT > 2.5 && vT < 3.5) alb *= mix(1., .32, smoothstep(.25 - w * 9., .25 + w * 9., abs(fract(m.y / .055) - .5))); else if (vT > 3.5 && vT < 4.5) { vec2 q = fract(m / .034 + vec2(0., .5 * floor(m.x / .034))) - .5; alb = mix(alb, vec3(.62, .55, .52), smoothstep(.27, .20, length(q)) * smoothstep(.012, .004, w)); } else if (vT > 4.5) alb *= mix(vec3(1.), vec3(1.7, 1.6, 1.45), .55 * smoothstep(.07, .0, abs(abs(vL.z) - .12)) * smoothstep(.45, .75, vL.y) * step(vL.x, 9.)) * (.86 + .28 * texture(uRuido, vL.xy * vec2(9., 1.3)).a); }
  else if (t == 1) { vec2 u = vec2(atan(vL.z, vL.x - .05) * 2.2, vL.y * .9); float r = texture(uRuido, u).g, r2 = texture(uRuido, u * vec2(3.1, 1.3)).g; alb *= .45 + 1.1 * r * r2 * 1.6; N = normalize(N + normalize(vec3(-vL.z, 0., vL.x - .05)) * (r2 - .5) * 1.1); rug = .52; f0 = .045; } else if (t == 0) { rug = .56; f0 = .028; } else if (t == 6) { rug = .12; f0 = .04; } else rug = .6;
  vec3 c = ilumina(vP, alb, N, N, V, rug, f0, ao, som);
  if (t == 0) { /* a luz entra um pouco na pele: a passagem para a sombra fica quente */ float nl = dot(N, uSol); c += uSolCor * som * alb / PI * vec3(.20, .07, .04) * max(0., smoothstep(-.35, .25, nl) - max(nl, 0.)); }
  if (t == 2 || t == 3 || t == 5) c += alb * irradia(N) / PI * .22 * pow(1. - max(dot(N, V), 0.), 3.) * ao;
  o = vec4(ar(c, vP), 1.);
}`;

/* fios: fitas sempre com pelo menos meio ponto de largura, mais transparentes quanto mais finos deviam ser */
export const CABO_V = `
in vec3 position; in vec3 aRumo; in vec2 aLado; uniform mat4 viewMatrix, projectionMatrix; uniform vec2 uTela; out vec3 vP; out float vA;
void main() { vP = position; vec4 a = viewMatrix * vec4(position, 1.), b = projectionMatrix * a, c = projectionMatrix * (viewMatrix * vec4(position + aRumo * .5, 1.)); vec2 d = (c.xy / max(c.w, .01) - b.xy / max(b.w, .01)) * uTela; float l = length(d); d = l > .0001 ? d / l : vec2(1., 0.);
  float px = aLado.y * projectionMatrix[1][1] * uTela.y / max(b.w, .05), q = max(px, .62); vA = min(1., px / q * 1.15); b.xy += vec2(-d.y, d.x) * aLado.x * q / uTela * b.w; gl_Position = b; }`;
export const CABO_F = `
in vec3 vP; in float vA; layout(location = 0) out vec4 o;
void main() { o = vec4(ar(vec3(.012) * irradia(vec3(0., 1., 0.)) + uSolCor * .004, vP), vA); }`;
/* a sombra macia por baixo de um carro: aquilo que nem o sol nem o céu alcançam */
export const DEBAIXO_V = `
in vec2 position; uniform vec4 uCaixa;
#ifdef INST
in mat4 instanceMatrix;
#endif
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec2 vU; out float vD;
void main() { vU = position * (uCaixa.zw + .75); vec4 p = vec4(vU.x + uCaixa.x, .03, vU.y, 1.);
#ifdef INST
  p = instanceMatrix * p;
#else
  p = modelMatrix * p;
#endif
  vec4 q = viewMatrix * p; vD = -q.z; q.z += .03 / max(4., vD); gl_Position = projectionMatrix * q; }`;
export const DEBAIXO_F = `
uniform vec4 uCaixa; in vec2 vU; in float vD; layout(location = 0) out vec4 o;
void main() { vec2 d = abs(vU) - uCaixa.zw + .30; float s = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .30, k = smoothstep(.62, -.10, s), f = smoothstep(.0, -.55, s); float a = 1. - .42 * k * k - .40 * f; a = mix(a, 1., smoothstep(90., 150., vD)); o = vec4(a, a, a, 1.); }`;

/* ---------- Ao longe ----------
   O chão e os montes com a fotografia aérea por cima; as casas leves, com as janelas desenhadas aqui e não na malha; e as árvores em retrato, sempre viradas para quem vê. */
export const LONGE_V = `
in vec3 position; in vec3 normal; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec3 vN; out vec2 vU; out float vD;
#ifdef AZULEJOS
in vec2 aTij; uniform highp sampler2D uMascara; uniform vec4 uMacroR;
#else
in vec2 uv;
#endif
void main() {
#ifdef AZULEJOS
  if (texelFetch(uMascara, ivec2(aTij + .5), 0).r > .5) { gl_Position = vec4(2., 2., 2., 1.); return; } vU = (position.xz - uMacroR.xy) * uMacroR.zw;
#else
  vU = uv;
#endif
  vP = position; vN = normal; vec4 q = viewMatrix * vec4(position, 1.); vD = -q.z; gl_Position = projectionMatrix * q; }`;
export const LONGE_F = `
uniform sampler2D uFoto, uRuido; uniform vec4 uGrao; in vec3 vP; in vec3 vN; in vec2 vU; in float vD; layout(location = 0) out vec4 o;
void main() {
  vec3 a = texture(uFoto, vU).rgb, N = normalize(vN), V = normalize(uCam - vP); float l = dot(a, vec3(.3, .6, .1)), verde = smoothstep(.0, .035, a.g - max(a.r, a.b) * .93);
  vec4 r = texture(uRuido, vP.xz * uGrao.x), r2 = texture(uRuido, vP.xz * uGrao.x * .23); a *= .62 + .76 * mix(r.g, r2.r, .4); a = mix(a, a * vec3(.96, 1.06, .82), verde);
  /* mata: escura na fotografia; as copas partem a luz */
  float mata = verde * smoothstep(.060, .028, l); N = normalize(N + vec3(r.r - .5, 0., r.b - .5) * mix(.25, 1.5, mata));
  o = vec4(ar(ilumina(vP, a * uGrao.y, N, N, V, 1., .012, mix(1., .62 + .38 * r.g, mata), sombra(vP, normalize(vN), vD)), vP), 1.);
}`;
export const CASAL_V = `
in vec3 position; in vec3 normal; in vec2 uv; in vec4 aCor; in vec4 aMat; in vec2 aTij; uniform highp sampler2D uMascara; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec3 vN; out vec2 vU; out vec4 vC; flat out vec4 vM; out float vD;
void main() { if (texelFetch(uMascara, ivec2(aTij + .5), 0).r > .5) { gl_Position = vec4(2., 2., 2., 1.); return; } vP = position; vN = normal; vU = uv; vC = vec4(pow(aCor.rgb, vec3(2.2)), aCor.a); vM = aMat; vec4 q = viewMatrix * vec4(position, 1.); vD = -q.z; gl_Position = projectionMatrix * q; }`;
/* aMat.x: 0 parede de casa, 1 parede cega, 2 pavilhão, 3 telha, 4 chapa, 5 laje, 6 prédio com varandas; y vãos ao comprido, z andares, w ao acaso */
export const CASAL_F = `
uniform sampler2D uRuido; uniform float uNoite; in vec3 vP; in vec3 vN; in vec2 vU; in vec4 vC; flat in vec4 vM; in float vD; layout(location = 0) out vec4 o;
float faixa(float x, float a, float b, float w) { return clamp((x - a) / w + .5, 0., 1.) * clamp((b - x) / w + .5, 0., 1.); }
float ac(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
void main() {
  int t = int(vM.x + .5); vec3 alb = vC.rgb, N = normalize(vN), V = normalize(uCam - vP); float rug = .92, ao = vC.a, som = sombra(vP, N, vD), vid = 0., luz = 0.; vec4 r = texture(uRuido, vec2(vP.x + vP.z, vP.y * 1.7) * .06 + vM.w * .013);
  if (t < 3 || t == 6) {
    alb *= .86 + .24 * r.r; vec2 w = max(fwidth(vU), vec2(.0001)), c = floor(vU), f = vU - c; float h = ac(vec3(c, vM.w)), g = ac(vec3(c.yx + 7., vM.w + 3.)), ha = step(0., vU.y) * step(vU.y, vM.z);
    if (t == 0 || t == 6) {
      float porta = h > .66 && c.y > .5 || t == 6 && h > .3 ? 1. : 0., gar = c.y < .5 && h < .26 && vM.y > 1.5 && t == 0 ? 1. : 0., cego = h > .26 && h < .36 && t == 0 ? 0. : 1.;
      vec4 q = gar > .5 ? vec4(.10, .90, .0, .74) : vec4(.30, .70, porta > .5 ? .04 : .31, .77); float j = faixa(f.x, q.x, q.y, w.x) * faixa(f.y, q.z, q.w, w.y) * ha * cego, m = faixa(f.x, q.x - .04, q.y + .04, w.x) * faixa(f.y, q.z - .045, q.w + .04, w.y) * ha * cego - j;
      float est = gar > .5 ? 1. : g < .3 ? 0. : g < .72 ? .25 + .4 * h : 1., e = j * smoothstep(-w.y, w.y, f.y - mix(q.w, q.z, est)); vec3 cor = gar > .5 ? mix(vec3(.62), vec3(.10, .07, .05), step(.5, fract(vM.w * .37))) : mix(vec3(.60, .59, .55), vec3(.20, .13, .08), step(.8, fract(vM.w * .173)));
      alb = mix(alb, mix(vec3(.36, .35, .32), vec3(.72), step(.5, fract(vM.w * .61))), m * .8); alb = mix(alb, cor, e); vid = j - e; luz = step(g, .5) * step(.55, fract(h * 13.7));
      /* varandas: a laje e a guarda, e a sombra que fazem na parede */
      if (porta > .5 || t == 6) { float v = faixa(f.y, .0, .30, w.y) * faixa(f.x, .04, .96, w.x) * ha * step(.5, c.y); alb = mix(alb, t == 6 ? vec3(.55) : vec3(.42), v * .55); vid *= 1. - v * .5; ao *= 1. - .3 * v; }
    } else if (t == 2) { float q = .5 + .5 * sin(vU.x * 60.); alb *= mix(1., .9 + .2 * q, clamp(.02 / w.x, 0., 1.)); vid = faixa(vU.y, vM.z * .74, vM.z * .86, w.y) * faixa(f.x, .08, .92, w.x) * step(.45, fract(vM.w * .31)); float p = faixa(f.x, .15, .85, w.x) * faixa(vU.y, 0., vM.z * .55, w.y) * step(.72, h); alb = mix(alb, vec3(.30, .33, .36), p); }
    ao *= mix(1., .62, smoothstep(vM.z - .16, vM.z, vU.y) * step(vU.y, vM.z + .01)) * mix(.72, 1., smoothstep(0., .5, vU.y));
  } else if (t == 3) { alb *= .72 + .5 * r.g * .7 + .3 * r.r * .6; float w = fwidth(vU.y); alb *= mix(1., .82 + .36 * smoothstep(.1, .5, fract(vU.y * 2.6)), clamp(.10 / max(w, .001) - .15, 0., 1.)); }
  else if (t == 4) { alb *= .82 + .3 * r.r; rug = .6; } else alb *= .75 + .4 * r.g;
  vec3 c = ilumina(vP, alb, N, N, V, rug, .035, ao, som);
  if (vid > .003) { vec3 R = reflect(-V, N); c = mix(c, vec3(.012, .013, .015) * irradia(N) + ceuAspero(R, .12) * brdfCeu(.055, .12, max(dot(N, V), .05)) * 1.3 + uSolCor * som * brilho(N, V, uSol, .2, .05) * max(dot(N, uSol), 0.) + luz * uNoite * vec3(1., .66, .32) * .5, vid); }
  o = vec4(ar(c, vP), 1.);
}`;
/* o retrato de cada espécie, tirado uma vez: primeiro a cor, depois a normal com a luz que lá chega */
export const RETRATO_V = `
in vec3 position; in vec3 normal; in vec2 uv; in vec4 aCor; in vec4 aMat; uniform mat4 viewMatrix, projectionMatrix; out vec3 vN; out vec2 vU; out vec4 vC; flat out float vM;
void main() { vN = normal; vU = uv; vC = vec4(pow(aCor.rgb, vec3(2.2)), aCor.a); vM = aMat.x; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
export const RETRATO_F = `
uniform sampler2DArray uFolhaC, uFolhaN; uniform vec2 uPasso; in vec3 vN; in vec2 vU; in vec4 vC; flat in float vM; layout(location = 0) out vec4 o;
void main() {
  vec4 t = vec4(.7, .7, .7, 1.); vec3 N = normalize(vN); if (uPasso.y > .5) { t = texture(uFolhaC, vec3(vU, vM), -1.); if (t.a < .5) discard; if (N.z < 0. && !gl_FrontFacing) N.z = -N.z * .3; }
  o = uPasso.x < .5 ? vec4(sqrt(clamp(t.rgb * t.rgb * 2. * vC.rgb, 0., 1.)), 1.) : vec4(N * .5 + .5, vC.a);
}`;
/* uCorta: até onde há árvores a sério, e à volta de que ponto */
export const ARVL_V = `
in vec2 position; in vec4 aSit; in vec4 aFei; uniform vec4 uMolde[12]; uniform vec3 uCorta; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uCam; out vec3 vP; out vec3 vE; out vec3 vF; out vec2 vU; out vec4 vC; out float vD;
void main() {
  vec3 d = aSit.xyz - uCam; float l = length(d.xz); if (length(aSit.xz - uCorta.yz) < uCorta.x * aFei.w) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 m = uMolde[int(aFei.y + .5)]; vF = vec3(-d.x, 0., -d.z) / l; vE = vec3(vF.z, 0., -vF.x); float s = fract(aFei.z * 7.13) < .5 ? 1. : -1.;
  vP = aSit.xyz + vE * (position.x * aFei.x * 1.3) + vec3(0., position.y * aSit.w * 1.1, 0.); vE *= s; vU = m.xy + vec2(position.x * s * .5 + .5, position.y) * m.zw;
  float q = .80 + .42 * fract(aFei.z * 3.71), a = fract(aFei.z * 11.3) - .5; vC = vec4(q * (1. + a * .22), q, q * (1. - a * .2), mix(aFei.w > 1.5 ? .35 : .72, 1., smoothstep(.05, .75, position.y)));
  vec4 p = viewMatrix * vec4(vP, 1.); vD = -p.z; gl_Position = projectionMatrix * p;
}`;
/* a sombra das árvores de longe: o retrato virado para o sol */
export const ARVS_V = `
in vec2 position; in vec4 aSit; in vec4 aFei; uniform vec4 uMolde[12]; uniform vec3 uSol; uniform mat4 viewMatrix, projectionMatrix; out vec2 vU;
void main() { vec4 m = uMolde[int(aFei.y + .5)]; vec2 f = normalize(uSol.xz + vec2(.0001, 0.)); vec3 p = aSit.xyz + vec3(f.y, 0., -f.x) * (position.x * aFei.x * 1.3) + vec3(0., position.y * aSit.w * 1.1, 0.); vU = m.xy + vec2(position.x * .5 + .5, position.y) * m.zw; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
export const ARVS_F = `uniform sampler2D uRetC; in vec2 vU; layout(location = 0) out vec4 o; void main() { if (texture(uRetC, vU).a < .42) discard; o = vec4(1.); }`;
export const ARVL_F = `
uniform sampler2D uRetC, uRetN; in vec3 vP; in vec3 vE; in vec3 vF; in vec2 vU; in vec4 vC; in float vD; layout(location = 0) out vec4 o;
void main() {
  vec4 t = texture(uRetC, vU, -.6); vec2 ts = vec2(textureSize(uRetC, 0)), dx = dFdx(vU * ts), dy = dFdy(vU * ts); float mip = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))), a = t.a * (1. + max(mip - .6, 0.) * .16);
  a = (a - .5) / max(fwidth(a), .0001) + .5; if (a < .05) discard; vec4 n = texture(uRetN, vU, -.6); vec3 m = n.xyz * 2. - 1., N = normalize(vE * m.x + vec3(0., m.y, 0.) + vF * m.z), V = normalize(uCam - vP), alb = t.rgb * t.rgb / max(t.a * t.a, .1) * vC.rgb; float ao = n.a * vC.a;
  float nl = dot(N, uSol), fr = max(nl * .72 + .28, 0.), atras = max(dot(-V, uSol), 0.), som = sombra(vP, vec3(0., 1., 0.), vD); atras *= atras;
  vec3 c = uSolCor * alb / PI * som * (fr * mix(.35, 1., ao * ao) + vec3(1.25, 1.15, .55) * (.12 + .5 * atras) * (1. - max(nl, 0.) * .6) * ao);
  c += (irradia(N) * .75 + irradia(vec3(0., 1., 0.)) * .22 + uSolCor * uSol.y * vec3(.035, .045, .018)) * alb / PI * (.2 + .8 * ao) * 1.2; o = vec4(ar(c, vP), clamp(a, 0., 1.));
}`;

/* ---------- Céu ---------- */
export const CEU_V = `in vec3 position; uniform mat4 uInv; out vec3 vR; void main() { vec4 a = uInv * vec4(position.xy, 1., 1.); vR = a.xyz / a.w; gl_Position = vec4(position.xy, 1., 1.); }`;
export const CEU_F = `
uniform sampler2D uCupula; uniform vec2 uCupulaK; in vec3 vR; layout(location = 0) out vec4 o;
void main() { vec3 d = normalize(vR - uCam); vec2 u = paraCeu(d); vec3 c = pow(texture(uCupula, vec2(u.x, clamp(u.y, 0., .515) / .52)).rgb, vec3(2.2)) * uCupulaK.x;
  float s = max(dot(d, uSol), 0.); c += uSolCor * (pow(s, 6000.) * 60. + pow(s, 700.) * .5 + pow(s, 60.) * .035) * uCupulaK.y; vec3 h = ceuNivel(paraCeu(normalize(vec3(d.x, .05, d.z))), 2.) * uNevoa.w; o = vec4(mix(c, h, smoothstep(.09, -.01, d.y) * .75), 1.); }`;
/* ---------- Vidro fino, que se vê dos dois lados (paragens) ---------- */
export const VIDRO_V = `
in vec3 position; in vec3 normal; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec3 vN; out float vD;
void main() { vP = position; vN = normal; vec4 q = viewMatrix * vec4(position, 1.); vD = -q.z; gl_Position = projectionMatrix * q; }`;
export const VIDRO_F = `
uniform sampler2D uRuido, uCupula; uniform vec2 uCupulaK; in vec3 vP; in vec3 vN; in float vD; layout(location = 0) out vec4 o;
void main() { vec3 V = normalize(uCam - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N; vec3 R = reflect(-V, N); float nv = max(dot(N, V), .001), F = .09 + .91 * pow(1. - nv, 5.), a = clamp(F + .07, 0., 1.);
  vec2 az = vec2(atan(R.x, -R.z) / (2. * PI) + 1., acos(clamp(R.y, -1., 1.)) / PI); vec3 ceu = R.y > .06 ? pow(texture(uCupula, vec2(fract(az.x), az.y / .52)).rgb, vec3(2.2)) * uCupulaK.x : irradia(N) * vec3(.10, .10, .085);
  float som = sombra(vP, N, vD); vec3 c = ceu * F + irradia(N) * vec3(.012, .017, .016) + uSolCor * som * brilho(N, V, uSol, .06, .08) * .4; o = vec4(ar(c / a, vP), a); }`;
/* ---------- Clarões e poças de luz dos candeeiros ---------- */
export const CLARAO_V = `
in vec3 position; in vec4 aL; in vec4 aC; uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uPerto; out vec2 vQ; out vec4 vC; flat out float vR; out vec3 vP;
void main() { vQ = position.xy; vC = aC; vR = aL.w; float d = distance(aL.xz, uPerto.xz);
  if (aC.w > 0.) { float k = smoothstep(uPerto.w * .72, uPerto.w, d); vC.rgb *= k; if (k < .01) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 p = aL.xyz + vec3(position.x, 0., position.y) * aL.w; vP = p; vec4 q = viewMatrix * vec4(p, 1.); q.z += min(1.4, -q.z * .03); gl_Position = projectionMatrix * q; return; }
  vec4 q = viewMatrix * vec4(aL.xyz, 1.); float s = aL.w * (1. + max(-q.z - 30., 0.) * .006); vP = aL.xyz; q.xy += position.xy * s; q.z += .5; gl_Position = projectionMatrix * q; }`;
export const CLARAO_F = `
uniform float uAlc; in vec2 vQ; in vec4 vC; flat in float vR; in vec3 vP; layout(location = 0) out vec4 o;
void main() { float r = length(vQ); if (r > 1.) discard; vec3 c;
  if (vC.w > 0.) { float x = r * vR, d2 = x * x + vC.w * vC.w, j = max(1. - d2 / (uAlc * uAlc), 0.), nl = vC.w / sqrt(d2); c = vC.rgb * (j * j / (1. + d2) * nl * smoothstep(.1, .75, nl)) * .11 / PI * smoothstep(1., .8, r); }
  else c = vC.rgb * (exp(-r * r * 90.) * 9. + exp(-r * 7.) * .75 * (1. - r) + .05 * (1. - r) * (1. - r));
  float b = exp(-length(vP - uCam) * uNevoa.x * 1.6); o = vec4(c * b, 1.); }`;
