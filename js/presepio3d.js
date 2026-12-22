/* Sala de Espera — o presépio do banco: figuras de barro pintado à maneira de Estremoz e de Barcelos, cabana de cortiça e musgo.
   Tudo é modelado aqui, sem ficheiros: cada peça é uma superfície calculada e a pintura (rostos, flores, debruns) faz-se numa
   folha única, para as figuras paradas se desenharem de uma só vez. Medidas em metros; cada figura olha para +z. */
import * as T from "./vendor/three.js";
import { costura, tela, textura, RELEVO } from "./sala3d.js";

const V3 = (x, y, z) => new T.Vector3(x, y, z), lim = (v, a, b) => Math.max(a, Math.min(b, v)), suave = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;
const sorte = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- Superfícies ---------- */
/* f(u,v,p) põe em p o ponto da superfície; u dá a volta (0,5 é a frente) e v sobe. As normais saem da própria função. */
function sup(f, nu, nv) {
  const P = [], N = [], C = [], I = [], a = V3(), b = V3(), c = V3(), d = V3(), e = 2e-3;
  for (let j = 0; j <= nv; j++) for (let k = 0; k <= nu; k++) {
    const u = k / nu, v = j / nv; f(u, v, a); P.push(a.x, a.y, a.z); f(u + e, v, b); f(u - e, v, c); b.sub(c); f(u, Math.min(1, v + e), c); f(u, Math.max(0, v - e), d); c.sub(d); b.cross(c);
    if (b.lengthSq() < 1e-22) b.set(0, v < .5 ? -1 : 1, 0); b.normalize(); N.push(b.x, b.y, b.z); C.push(u, v);
    if (j && k) { const q = j * (nu + 1) + k; I.push(q - nu - 2, q - nu - 1, q, q - nu - 2, q, q - 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute("uv", new T.BufferAttribute(new Float32Array(C), 2)); g.setIndex(I); return g;
}
/* Curva suave por pontos [x, y], para perfis: dado x, devolve y. */
function perfil(p) {
  return x => { let i = 0; while (i < p.length - 2 && x > p[i + 1][0]) i++; const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], h = c[0] - b[0], t = lim((x - b[0]) / h, 0, 1), m0 = (c[1] - a[1]) / Math.max(1e-6, c[0] - a[0]) * h, m1 = (d[1] - b[1]) / Math.max(1e-6, d[0] - b[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[1] + (t3 - t2) * m1; };
}
const esfera = (rx, ry, rz, nu, nv, f) => sup((u, v, p) => { const a = (u - .5) * TAU, b = v * Math.PI, s = Math.sin(b); p.set(Math.sin(a) * s * rx, -Math.cos(b) * ry, Math.cos(a) * s * rz); if (f) f(p, u, v); }, nu || 24, nv || 16);
/* Tubo por pontos, com a grossura a variar ao longo do caminho. */
function tubo(pts, raio, nu, nv, f) {
  const c = new T.CatmullRomCurve3(pts.map(q => V3(q[0], q[1], q[2]))), t = V3(), a = V3(), b = V3(), q = V3(), ref = V3(.31, .17, .93).normalize();
  const g = sup((u, v, p) => { const k = lim(v, 0, 1); c.getPoint(k, q); c.getTangent(k, t); a.crossVectors(ref, t).normalize(); b.crossVectors(t, a); const an = u * TAU, r = raio(k) * (f ? f(u, k) : 1); p.copy(q).addScaledVector(a, Math.cos(an) * r).addScaledVector(b, Math.sin(an) * r); }, nu || 12, nv || 14); return g;
}
const pau = (a, b, r, s, curva) => { const R = sorte(s), o = [0, 1, 2, 3].map(k => { const t = k / 3, m = k % 3 ? .004 * (curva == null ? 1 : curva) : 0; return [a[0] + (b[0] - a[0]) * t + (R() - .5) * m * 2, a[1] + (b[1] - a[1]) * t + (R() - .5) * m, a[2] + (b[2] - a[2]) * t + (R() - .5) * m * 2]; }), n1 = R() * 9; return tubo(o, t => r * (t < .012 || t > .988 ? .02 : 1) * (1 + .16 * Math.sin(t * 17 + n1) + .10 * Math.sin(t * 41 + n1 * 3)), 9, 22, (u, t) => 1 + .10 * Math.sin(u * TAU * 3 + t * 9 + n1)); };

/* ---------- Folha de pintura ---------- */
function folha(W, H) {
  const c = tela(W, H, x => { x.fillStyle = "#7A5238"; x.fillRect(0, 0, W, H); }), x = c.getContext("2d"), lisas = {}, Q = 8, topo = new Array(W / Q).fill(0);
  /* Arruma cada peça no sítio mais baixo onde cabe, para a folha chegar para todas. */
  const pinta = (w, h, f) => { const n = Math.ceil((w + 6) / Q); let X = 0, Y = 1e9; for (let i = 0; i + n <= topo.length; i++) { let m = 0; for (let k = i; k < i + n; k++) m = Math.max(m, topo[k]); if (m < Y) { Y = m; X = i; } } for (let k = X; k < X + n; k++) topo[k] = Y + h + 6; X = X * Q + 3; Y += 3; x.save(); x.translate(X, Y); x.beginPath(); x.rect(-3, -3, w + 6, h + 6); x.clip(); f(x, w, h); x.restore(); return [X / W, 1 - (Y + h) / H, w / W, h / H]; };
  return { c, pinta, lisa: cor => lisas[cor] || (lisas[cor] = pinta(14, 14, (x, w, h) => { x.fillStyle = cor; x.fillRect(-3, -3, w + 6, h + 6); })), cheia: () => Math.max(...topo) / H };
}
/* Fundo pincelado: a cor varia um pouco, como tinta dada à mão. */
function demao(x, w, h, cor, s) { x.fillStyle = cor; x.fillRect(-3, -3, w + 6, h + 6); const r = sorte(s || 5); for (let k = 0; k < w * h / 260; k++) { x.fillStyle = r() < .5 ? "rgba(255,240,215,.055)" : "rgba(30,10,0,.055)"; x.fillRect(r() * w - 6, r() * h - 8, 1.5 + r() * 4, 10 + r() * 26); } }
const ponto = (x, a, b, r, cor) => { x.fillStyle = cor; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
const flor = (x, a, b, r, cor, olho) => { for (let k = 0; k < 5; k++) ponto(x, a + Math.cos(k * TAU / 5 - 1.57) * r * .72, b + Math.sin(k * TAU / 5 - 1.57) * r * .72, r * .46, cor); ponto(x, a, b, r * .36, olho); };
const estrela = (x, a, b, r, cor) => { x.fillStyle = cor; x.beginPath(); for (let k = 0; k < 16; k++) { const q = k % 2 ? r * .36 : k % 4 ? r * .72 : r, t = k * TAU / 16 - 1.5708; x.lineTo(a + Math.cos(t) * q, b + Math.sin(t) * q); } x.fill(); };
const barra = (x, w, y, e, cor) => { x.fillStyle = cor; x.fillRect(-3, y, w + 6, e); };

/* Rosto numa folha que dá a volta à cabeça: a frente fica a meio. */
function rosto(o) {
  return (x, w, h) => {
    demao(x, w, h, o.pele, 3); const m = w / 2, y = h * (o.olhos || .47), e = w * .050, s = h / 128;
    [-1, 1].forEach(l => { const g = x.createRadialGradient(m + l * w * .086, y + h * .13, 1, m + l * w * .086, y + h * .13, w * .052); g.addColorStop(0, o.face || "rgba(214,72,58,.62)"); g.addColorStop(1, "rgba(214,72,58,0)"); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.save(); x.translate(m + l * e, y); x.lineCap = "round"; if (o.baixo) { x.strokeStyle = "#1E120C"; x.lineWidth = 2.6 * s; x.beginPath(); x.arc(0, -3 * s, 6.4 * s, .35, 2.8); x.stroke(); } else { x.fillStyle = "#FBF6EA"; x.beginPath(); x.ellipse(0, 0, 6.6 * s, 4.5 * s, 0, 0, 7); x.fill(); ponto(x, 0, .3 * s, 3.9 * s, "#1E120C"); ponto(x, 1.4 * s, -1.2 * s, 1.1 * s, "#fff"); x.strokeStyle = "#1E120C"; x.lineWidth = 2.1 * s; x.beginPath(); x.arc(0, 2.4 * s, 7.6 * s, 3.75, 5.67); x.stroke(); }
      x.strokeStyle = o.sobr || o.cabelo || "#3A2214"; x.lineWidth = 2.8 * s; x.beginPath(); x.arc(0, 4 * s, 15 * s, 4.15, 5.27); x.stroke(); x.restore(); });
    x.fillStyle = "#B5281F"; x.beginPath(); x.ellipse(m, y + h * .235, w * .020, h * .020, 0, 0, 7); x.fill();
    x.strokeStyle = "rgba(120,50,30,.55)"; x.lineWidth = 1.6 * s; x.beginPath(); x.arc(m, y + h * .10, w * .012, .4, 2.75); x.stroke();
    if (o.extra) o.extra(x, w, h, m, y);
  };
}

/* ---------- Oficina: cada peça leva a sua zona da folha; no fim juntam-se as que têm o mesmo material ---------- */
export function presepio(E) {
  const F = folha(2048, 1024), mapaT = textura(F.c);
  const mBarro = costura(new T.MeshPhysicalMaterial({ map: mapaT, roughness: .46, clearcoat: .5, clearcoatRoughness: .22, side: T.DoubleSide }), {}, { pars: RELEVO, normal_fragment_maps: "normal=relevo(normal,-vViewPosition,n3(vO*95.)*.00042+n3(vO*310.)*.00007,1.);" });
  const mOuro = costura(new T.MeshStandardMaterial({ color: 0xF0B948, metalness: 1, roughness: .27 }), {}, {});
  const mCortica = costura(new T.MeshStandardMaterial({ color: 0xffffff, roughness: .92 }), {}, { pars: RELEVO + "float gC;", map_fragment: `vec3 qc=vW*vec3(62.,62.,62.);float c1=n3(qc*vec3(.55,1.6,.55)+n3(qc*.4)*3.),c2=n3(qc*2.3+5.);gC=smoothstep(.22,.62,c1)*.75+c2*.25;diffuseColor.rgb=mix(vec3(.030,.016,.009),mix(vec3(.21,.115,.055),vec3(.36,.235,.13),c2),gC);`, normal_fragment_maps: "normal=relevo(normal,-vViewPosition,gC*.0042+n3(vW*420.)*.0004,1.);" });
  /* Um fio é igual dos dois lados: sem isto, os que se veem de trás ficavam pretos. */
  const mFios = costura(new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: T.DoubleSide }), {}, { normal_fragment_maps: "normal=normalize(vNormal);" });
  const mEstrela = new T.MeshStandardMaterial({ color: 0xF0B948, metalness: 1, roughness: .3, emissive: 0xFFB24A, emissiveIntensity: 1 }), mChama = new T.ShaderMaterial({ uniforms: { k: { value: 1 } }, vertexShader: "varying vec3 vN,vP;void main(){vN=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);vP=-m.xyz;gl_Position=projectionMatrix*m;}", fragmentShader: "uniform float k;varying vec3 vN,vP;void main(){float f=max(0.,dot(normalize(vN),normalize(vP)));gl_FragColor=vec4(mix(vec3(1.5,.30,.02),vec3(5.2,2.9,.95),smoothstep(.25,.95,f))*k,1.);}" });
  const mMusgo = costura(new T.MeshStandardMaterial({ color: 0xffffff, roughness: .95 }), {}, { pars: RELEVO + "float gM1;", map_fragment: `float m1=f3(vW*vec3(46.,46.,46.)),m2=n3(vW*210.);gM1=m1*.6+m2*.4;vec3 vd=mix(vec3(.018,.040,.010),vec3(.085,.145,.030),smoothstep(.25,.75,gM1));vd=mix(vd,vec3(.17,.155,.035),smoothstep(.60,.82,n3(vW*19.+3.))*.55);
      float cam=CAMINHO;vec3 ar=vec3(.42,.30,.165)*(.72+.45*n3(vW*380.));float ma=smoothstep(.030,.018,cam+(n3(vW*70.)-.5)*.016);diffuseColor.rgb=mix(vd,ar,ma);gM1=mix(gM1,.45+.05*m2,ma);diffuseColor.rgb*=.35+.65*vSo;`.replace("CAMINHO", "abs(vO.z-(.118+.022*sin(vO.x*9.+.6)))+smoothstep(.30,.10,vO.x+.42)*.08"), normal_fragment_maps: "normal=relevo(normal,-vViewPosition,gM1*.0052,1.);" }, s => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float so;varying float vSo;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSo=so;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSo;"); });

  const zona = (g, r) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, r[0] + lim(a.getX(i), 0, 1) * r[2], r[1] + lim(a.getY(i), 0, 1) * r[3]); return g; };
  const poe = (pai, m, x, y, z, rx, ry, rz) => { m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); pai.add(m); return m; };
  const barro = (pai, g, r, x, y, z, rx, ry, rz) => poe(pai, new T.Mesh(zona(g, typeof r === "string" ? F.lisa(r) : r), mBarro), x, y, z, rx, ry, rz);
  const ouro = (pai, g, x, y, z, rx, ry, rz) => poe(pai, new T.Mesh(g, mOuro), x, y, z, rx, ry, rz);
  const corti = (pai, g, x, y, z, rx, ry, rz) => poe(pai, new T.Mesh(g, mCortica), x, y, z, rx, ry, rz);
  /* Junta por material tudo o que está dentro de um grupo. */
  function funde(gr) {
    gr.updateMatrixWorld(true); const inv = new T.Matrix4().copy(gr.matrixWorld).invert(), por = new Map(), v = V3(), nm = new T.Matrix4(), fim = new T.Group(); fim.position.copy(gr.position); fim.rotation.copy(gr.rotation); fim.scale.copy(gr.scale);
    gr.traverse(o => { if (!o.isMesh) return; const m = nm.multiplyMatrices(inv, o.matrixWorld), g = o.geometry, k = o.material, s = por.get(k) || { P: [], N: [], U: [], C: [], S: [], I: [] }; por.set(k, s); const b = s.P.length / 3, A = g.attributes;
      for (let i = 0; i < A.position.count; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(m); s.P.push(v.x, v.y, v.z); v.fromBufferAttribute(A.normal, i).transformDirection(m); s.N.push(v.x, v.y, v.z); if (A.uv) s.U.push(A.uv.getX(i), A.uv.getY(i)); if (A.color) s.C.push(A.color.getX(i), A.color.getY(i), A.color.getZ(i)); if (A.so) s.S.push(A.so.getX(i)); }
      if (g.index) for (let i = 0; i < g.index.count; i++) s.I.push(b + g.index.getX(i)); else for (let i = 0; i < A.position.count; i++) s.I.push(b + i); g.dispose(); });
    por.forEach((s, k) => { const g = new T.BufferGeometry(), n = s.P.length / 3; g.setAttribute("position", new T.BufferAttribute(new Float32Array(s.P), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(s.N), 3)); if (s.U.length === n * 2) g.setAttribute("uv", new T.BufferAttribute(new Float32Array(s.U), 2)); if (s.C.length) g.setAttribute("color", new T.BufferAttribute(new Float32Array(s.C), 3)); if (s.S.length) g.setAttribute("so", new T.BufferAttribute(new Float32Array(s.S), 1)); g.setIndex(s.I); const m = new T.Mesh(g, k); m.castShadow = m.receiveShadow = true; fim.add(m); }); return fim;
  }
  /* Palhas, ervas e lã: muitos fios soltos numa malha com cor por vértice. fio(P, dir, comprimento, largura, cor) */
  function fios(lista) {
    const P = [], N = [], C = [], I = [], w = V3(), q = V3();
    lista.forEach(f => { const v = P.length / 3; w.crossVectors(f.d, f.l || V3(0, 0, 1)); if (w.lengthSq() < 1e-8) w.set(1, 0, 0); w.normalize().multiplyScalar(f.w); [[0, -1], [0, 1], [.55, -.8], [.55, .8], [1, 0]].forEach(([t, s]) => { q.copy(f.p).addScaledVector(f.d, f.c * t); q.y -= (f.cai || 0) * t * t * f.c; P.push(q.x + w.x * s, q.y + w.y * s, q.z + w.z * s); const n = f.n || V3(0, 1, .3).normalize(); N.push(n.x, n.y, n.z); const e = .55 + .45 * t; C.push(f.cor[0] * e, f.cor[1] * e, f.cor[2] * e); }); I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2, v + 2, v + 3, v + 4); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute("color", new T.BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); return new T.Mesh(g, mFios);
  }

  /* ---------- Figura em pé ---------- */
  const PELE = "#E9B892", ROSA = "rgba(214,72,58,.60)";
  function emPe(o) {
    const g = new T.Group(), R = perfil(o.saia || [[.006, .0445], [.02, .0432], [.05, .0395], [.10, .0335], [.135, .0292], [.158, .0305], [.172, .0275], [.184, .0165], [.192, .0098]]), pr = o.pregas || 9, fa = o.fase || 0;
    barro(g, sup((u, v, p) => { const a = (u - .5) * TAU, r = v < .02 ? v * 50 * .049 : v > .86 ? (1 - v) / .14 * .047 : .049; p.set(Math.sin(a) * r, v < .02 ? 0 : v > .86 ? .008 : (v - .02) / .84 * .008, Math.cos(a) * r * .92); }, 30, 8), o.base || "#3D6B46");
    const corpo = (R, folga, ab, y0, y1) => (u, v, p) => { const y = y0 + (y1 - y0) * v, q = 1 - lim(y / .125, 0, 1), a = ab ? ab(y) + u * (TAU - 2 * ab(y)) : (u - .5) * TAU, r = (R(y) + folga) * (1 + (.030 + .050 * q) * q * Math.cos(a * pr + fa + Math.sin(a * 2 + fa) * .8)); p.set(Math.sin(a) * r, y, Math.cos(a) * r * .80 - q * .002); };
    barro(g, sup(corpo(R, 0, null, .006, .192), 54, 22), F.pinta(420, 200, o.tunica));
    if (o.manto) { const M = perfil([[.010, .0530], [.03, .0505], [.07, .0445], [.115, .0385], [.145, .0368], [.163, .0350], [.176, .0270], [.186, .0185], [.194, .0135]]); barro(g, sup(corpo(M, 0, y => .62 - .22 * suave((y - .10) / .08) + (o.abre || 0), .012, .194), 52, 22), F.pinta(420, 200, o.manto)); }
    /* Cabeça, cabelo e barba */
    const c = new T.Group(); poe(g, c, 0, .2125, .001, o.inclina || .06, o.vira || 0, 0); c.scale.setScalar(1.14);
    barro(g, sup((u, v, p) => { const a = (u - .5) * TAU, r = .0088 + .002 * (1 - v); p.set(Math.sin(a) * r, .183 + v * .014, Math.cos(a) * r); }, 14, 3), o.pele || PELE);
    barro(c, esfera(.0186, .0226, .0192, 26, 16, p => { if (p.z > 0) p.x *= 1 - .10 * lim(-p.y / .02, 0, 1); }), F.pinta(256, 128, rosto({ pele: o.pele || PELE, face: o.face || ROSA, cabelo: o.corCabelo, sobr: o.sobr, baixo: o.baixo, olhos: o.olhos })));
    barro(c, esfera(.0027, .0034, .0032, 10, 8), o.pele || PELE, 0, -.0015, .0190);
    if (o.cabelo !== false) barro(c, sup((u, v, p) => { const ab = .18 + (o.testa || .80) * suave(v * 1.7), a = ab + u * (TAU - 2 * ab), b = v * 1.9, s = Math.sin(b), on = 1 + .035 * Math.sin(a * 11 + v * 5); p.set(Math.sin(a) * s * .0206 * on, Math.cos(b) * .0246, Math.cos(a) * s * .0212 * on); }, 30, 11), F.pinta(200, 90, (x, w, h) => { demao(x, w, h, o.corCabelo || "#4A2C18", 7); x.strokeStyle = "rgba(0,0,0,.28)"; x.lineWidth = 1.4; for (let k = 0; k < 40; k++) { x.beginPath(); x.moveTo(k * 5.2, 0); x.quadraticCurveTo(k * 5.2 + 5, h / 2, k * 5.2 - 2, h); x.stroke(); } }));
    if (o.barba) barro(c, sup((u, v, p) => { const a = (u - .5) * 2.7, b = v, r = .0200 + .0016 * Math.sin(a * 9 + v * 4) * (1 - v), l = o.barba; p.set(Math.sin(a) * r * (1 - .52 * (1 - b) * (1 - b)), -.0035 - (1 - b) * l * (1 - .42 * a * a * .5), Math.cos(a) * r * (1 - .10 * (1 - b)) + .0016 * Math.sin(b * 3.14)); }, 24, 10), F.pinta(120, 60, (x, w, h) => { demao(x, w, h, o.corBarba || o.corCabelo, 9); x.strokeStyle = o.fioBarba || "rgba(0,0,0,.25)"; x.lineWidth = 1.5; for (let k = 0; k < 26; k++) { x.beginPath(); x.moveTo(k * 5, -2); x.quadraticCurveTo(k * 5 + 4, h / 2, k * 4 + 12, h + 2); x.stroke(); } })), o.bigode !== false && [-1, 1].forEach(l => barro(c, tubo([[0, -.0062, .0196], [l * .0045, -.0074, .0199], [l * .0092, -.0064, .0178]], t => .0021 * (1 - t * .75), 8, 6), o.corBarba || o.corCabelo));
    /* Braços: do ombro à mão, com a manga a alargar */
    (o.bracos || []).forEach(b => { const s = b.lado, w = [s * .0268, .1625, .002], m = b.mao, co = b.cotovelo || [s * .043, .128, .010]; barro(g, tubo([w, [(w[0] + co[0]) / 2 + s * .004, (w[1] + co[1]) / 2 + .003, (w[2] + co[2]) / 2], co, [(co[0] + m[0]) / 2, (co[1] + m[1]) / 2 - .001, (co[2] + m[2]) / 2 + .002], m], t => (.0112 - .002 * Math.sin(t * 3.1) + .0022 * t * t) * (t > .97 ? .45 : 1), 12, 16), o.manga || "#8A5A2B"); const d = V3(m[0] - co[0], m[1] - co[1], m[2] - co[2]).normalize(); barro(g, tubo([[m[0] - d.x * .004, m[1] - d.y * .004, m[2] - d.z * .004], [m[0] + d.x * .002, m[1] + d.y * .002, m[2] + d.z * .002]], t => t < .06 || t > .94 ? .0068 : .0136, 14, 8), o.punho || "#E0A526"); barro(g, esfera(.0066, .0070, .0080, 12, 8), o.pele || PELE, m[0] + d.x * .0062, m[1] + d.y * .0062, m[2] + d.z * .0062); });
    if (o.mais) o.mais(g, c);
    return g;
  }
  const debrum = (x, w, h, cor, e) => { x.fillStyle = cor; x.fillRect(-3, -3, e + 3, h + 6); x.fillRect(w - e, -3, e + 3, h + 6); x.fillRect(-3, h - e, w + 6, e + 3); };
  const coroa = (r, h, n) => sup((u, v, p) => { const a = (u - .5) * TAU, k = Math.abs(((u * n) % 1 + 1) % 1 - .5) * 2, q = v < .5 ? v * 2 : 1 - (v - .5) * 2, y = q * h * (.52 + .48 * k), rr = r * (1 + q * .16) + (v < .5 ? .0011 : 0); p.set(Math.sin(a) * rr, y, Math.cos(a) * rr); }, n * 6, 6);

  const G = {};
  /* ---------- São José ---------- */
  G.jose = emPe({
    base: "#3D6B46", corCabelo: "#4A2C18", barba: .020, inclina: .26, vira: .10, baixo: true, olhos: .49, manga: "#A8672B", punho: "#E0A526", fase: 1.1,
    tunica: (x, w, h) => { demao(x, w, h, "#4F7A4C", 2); for (let k = 0; k < 22; k++) flor(x, 14 + k * 19.6, 32 + (k % 3) * 42, 6, "#F4EBD2", "#E0A526"); barra(x, w, h - 20, 9, "#E0A526"); barra(x, w, h - 7, 10, "#C2452D"); barra(x, w, 66, 9, "#5A3218"); },
    manto: (x, w, h) => { demao(x, w, h, "#8F5526", 4); const r = sorte(3); for (let k = 0; k < 60; k++) ponto(x, r() * w, 12 + r() * (h - 40), 2, "rgba(255,226,170,.35)"); debrum(x, w, h, "#E0A526", 11); },
    bracos: [{ lado: 1, mao: [.040, .132, .034], cotovelo: [.047, .126, .004] }, { lado: -1, mao: [-.010, .138, .034] }],
    mais(g) { corti(g, tubo([[.047, .006, .046], [.046, .10, .043], [.044, .19, .040], [.043, .232, .038], [.036, .247, .037], [.026, .240, .037]], t => .0031 * (1 - .2 * t) * (t > .985 ? .2 : 1), 9, 40)); }
  });
  /* ---------- Maria, de joelhos ---------- */
  G.maria = (() => {
    const g = new T.Group(), R = perfil([[.006, .042], [.03, .040], [.06, .0315], [.09, .0265], [.112, .0275], [.124, .0235], [.134, .0125], [.142, .0090]]), V = perfil([[.008, .0535], [.03, .0500], [.06, .0410], [.09, .0350], [.112, .0335], [.126, .0275], [.137, .0232], [.150, .0236], [.164, .0232], [.176, .0180], [.183, .0105], [.1865, .0004]]);
    const joelhos = (p, y, a) => { const q = 1 - lim(y / .085, 0, 1); if (p.z < 0) p.z *= 1 + 1.15 * q * q; p.z -= .010 * q; p.z += .010 * suave(y / .12); };
    barro(g, sup((u, v, p) => { const a = (u - .5) * TAU, r = v < .02 ? v * 50 * .053 : v > .86 ? (1 - v) / .14 * .051 : .053; p.set(Math.sin(a) * r, v < .02 ? 0 : v > .86 ? .008 : (v - .02) / .84 * .008, Math.cos(a) * r * 1.18 - .014); }, 30, 8), "#3D6B46");
    barro(g, sup((u, v, p) => { const y = .006 + v * .136, a = (u - .5) * TAU, q = 1 - lim(y / .08, 0, 1), r = R(y) * (1 + .05 * q * Math.cos(a * 8 + .5)); p.set(Math.sin(a) * r, y, Math.cos(a) * r * .88); joelhos(p, y, a); }, 48, 18), F.pinta(360, 170, (x, w, h) => { demao(x, w, h, "#D88C7E", 6); for (let k = 0; k < 20; k++) flor(x, 10 + k * 18.6, 60 + (k % 3) * 36, 5.4, "#FBF3E4", "#B5281F"); barra(x, w, h - 14, 8, "#E0A526"); barra(x, w, 52, 6, "#E0A526"); }));
    /* Véu e manto numa peça só, abertos à frente. */
    barro(g, sup((u, v, p) => { const y = .008 + v * .1785, ab = .50 + .62 * suave((y - .128) / .012) * (1 - suave((y - .170) / .010)) - .06 * suave((y - .08) / .04), a = ab + u * (TAU - 2 * ab), q = 1 - lim(y / .10, 0, 1), r = V(y) * (1 + .055 * q * Math.cos(a * 9 + Math.sin(a * 2))); p.set(Math.sin(a) * r, y, Math.cos(a) * r * (y > .13 ? .98 : .90)); joelhos(p, y, a); }, 60, 34), F.pinta(460, 230, (x, w, h) => { demao(x, w, h, "#1F55B0", 8); for (let j = 0; j < 6; j++) for (let k = 0; k < 12; k++) estrela(x, 30 + k * 36 + (j % 2) * 18, 40 + j * 30, 7, k % 3 === 1 ? "#F6E6B4" : "#E0A526"); debrum(x, w, h, "#F3E7C6", 15); debrum(x, w, h, "#E0A526", 8); }));
    const c = new T.Group(); poe(g, c, 0, .1612, .0098, .30, .0, 0); c.scale.setScalar(1.06);
    barro(g, sup((u, v, p) => { const a = (u - .5) * TAU, r = .0082; p.set(Math.sin(a) * r, .134 + v * .016, .008 + Math.cos(a) * r); }, 14, 3), PELE);
    barro(c, esfera(.0174, .0208, .0176, 30, 20, p => { if (p.z > 0) p.x *= 1 - .12 * lim(-p.y / .02, 0, 1); }), F.pinta(256, 128, rosto({ pele: "#EFC3A2", face: ROSA, cabelo: "#5A361E", baixo: true, olhos: .50, extra(x, w, h, m) { x.fillStyle = "#5A361E"; x.beginPath(); x.moveTo(m - w * .25, h); x.quadraticCurveTo(m - w * .16, h * .40, m, h * .22); x.quadraticCurveTo(m + w * .16, h * .40, m + w * .25, h); x.lineTo(w + 3, h + 3); x.lineTo(w + 3, -3); x.lineTo(-3, -3); x.lineTo(-3, h + 3); x.fill(); } })));
    barro(c, esfera(.0022, .0030, .0028, 10, 8), "#EFC3A2", 0, -.002, .0174);
    [-1, 1].forEach(s => { barro(g, tubo([[s * .024, .114, .010], [s * .036, .092, .018], [s * .026, .082, .034], [s * .006, .094, .046]], t => (.0098 - .0018 * Math.sin(t * 3.1)) * (t > .97 ? .45 : 1), 12, 16), "#D88C7E"); barro(g, tubo([[s * .0090, .0922, .0442], [s * .0046, .0948, .0468]], t => t < .06 || t > .94 ? .0050 : .0112, 14, 8), "#E0A526"); barro(g, esfera(.0040, .0100, .0052, 12, 10), "#EFC3A2", s * .0034, .1025, .0480, .25, 0, s * .12); });
    return g;
  })();

  /* ---------- Reis Magos ---------- */
  const rei = o => emPe(Object.assign({ inclina: .05, bracos: [{ lado: 1, mao: [.014, .126, .040] }, { lado: -1, mao: [-.014, .126, .040] }] }, o, { mais(g, c) { ouro(c, coroa(.0196, .0205, 8), 0, .0085, -.001, -.06); barro(c, esfera(.0185, .0120, .0185, 20, 10), o.gorro, 0, .0145, -.001); for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; barro(c, esfera(.0019, .0019, .0019, 6, 4), k % 2 ? "#B5281F" : "#1F55B0", Math.sin(a) * .0212, .0138, Math.cos(a) * .0212 - .001); } o.oferta(g); } }));
  G.belchior = rei({ base: "#7A4B2A", corCabelo: "#E9E4D8", corBarba: "#F1EDE2", fioBarba: "rgba(120,110,95,.35)", sobr: "#CFC7B6", barba: .034, manga: "#A3201A", punho: "#F6F0E0", gorro: "#A3201A", fase: .4,
    tunica: (x, w, h) => { demao(x, w, h, "#E9D9B2", 2); for (let k = 0; k < 24; k++) estrela(x, 9 + k * 17.6, 40 + (k % 3) * 42, 6.4, "#C98A1E"); barra(x, w, h - 16, 9, "#A3201A"); barra(x, w, 60, 9, "#C98A1E"); },
    manto: (x, w, h) => { demao(x, w, h, "#A3201A", 4); for (let j = 0; j < 4; j++) for (let k = 0; k < 10; k++) flor(x, 34 + k * 39 + (j % 2) * 19, 62 + j * 32, 7.6, "#E0A526", "#F6E6B4"); x.fillStyle = "#F6F0E0"; x.fillRect(-3, -3, w + 6, 44); debrum(x, w, h, "#F6F0E0", 18); for (let k = 0; k < 44; k++) { ponto(x, 6 + k * 9.6, 12 + (k % 2) * 17, 2.6, "#1E120C"); ponto(x, 8 + k * 9.6, h - 8, 2.4, "#1E120C"); } for (let k = 0; k < 16; k++) { ponto(x, 8, 56 + k * 9.6, 2.4, "#1E120C"); ponto(x, w - 8, 56 + k * 9.6, 2.4, "#1E120C"); } },
    oferta(g) { ouro(g, new T.BoxGeometry(.030, .013, .019), 0, .1290, .053); ouro(g, tubo([[-.0150, 0, 0], [.0150, 0, 0]], t => .0094 * (t < .02 || t > .98 ? .02 : 1), 20, 10), 0, .1355, .053); barro(g, new T.BoxGeometry(.0308, .003, .0196), "#7A4B2A", 0, .1352, .053); } });
  G.gaspar = rei({ base: "#7A4B2A", corCabelo: "#7A3E1A", barba: .017, manga: "#2F6B4A", punho: "#E0A526", gorro: "#2F6B4A", fase: 2.2,
    tunica: (x, w, h) => { demao(x, w, h, "#E3A83A", 2); for (let k = 0; k < 14; k++) { x.fillStyle = "#B5432A"; x.fillRect(8 + k * 30, 64, 9, h); } barra(x, w, h - 16, 9, "#F6E6B4"); barra(x, w, 58, 9, "#B5432A"); },
    manto: (x, w, h) => { demao(x, w, h, "#2F6B4A", 4); for (let j = 0; j < 5; j++) for (let k = 0; k < 13; k++) { x.save(); x.translate(26 + k * 31 + (j % 2) * 15, 36 + j * 32); x.rotate(.785); x.fillStyle = "#E0A526"; x.fillRect(-5, -5, 10, 10); x.fillStyle = "#F6E6B4"; x.fillRect(-2, -2, 4, 4); x.restore(); } debrum(x, w, h, "#E0A526", 13); for (let k = 0; k < 40; k++) ponto(x, 6 + k * 10.6, h - 6, 2.6, "#B5281F"); },
    oferta(g) { ouro(g, sup((u, v, p) => { const a = (u - .5) * TAU, r = perfil([[0, .0090], [.08, .0100], [.16, .0045], [.30, .0048], [.46, .0125], [.60, .0140], [.72, .0118], [.80, .0125], [.92, .0060], [1, .0006]])(v); p.set(Math.sin(a) * r, v * .037, Math.cos(a) * r); }, 24, 26), 0, .1165, .053); } });
  G.baltasar = rei({ base: "#7A4B2A", pele: "#5E3A25", face: "rgba(170,60,40,.38)", corCabelo: "#1C120D", barba: .013, manga: "#5B2A6E", punho: "#E0A526", gorro: "#F4EBD8", fase: 3.6,
    tunica: (x, w, h) => { demao(x, w, h, "#F0E6CF", 2); for (let k = 0; k < 18; k++) { x.fillStyle = k % 2 ? "#1F55B0" : "#E0A526"; x.beginPath(); x.moveTo(8 + k * 23.6, 90); x.lineTo(18 + k * 23.6, 112); x.lineTo(8 + k * 23.6, 134); x.lineTo(-2 + k * 23.6, 112); x.fill(); } barra(x, w, h - 16, 9, "#1F55B0"); barra(x, w, 60, 9, "#C98A1E"); },
    manto: (x, w, h) => { demao(x, w, h, "#5B2A6E", 4); for (let j = 0; j < 5; j++) for (let k = 0; k < 12; k++) estrela(x, 26 + k * 34 + (j % 2) * 17, 34 + j * 33, 8.4, "#E0A526"); debrum(x, w, h, "#E0A526", 13); barra(x, w, h - 20, 4, "#F6E6B4"); },
    oferta(g) { barro(g, sup((u, v, p) => { const a = (u - .5) * TAU, r = perfil([[0, .0070], [.10, .0088], [.35, .0132], [.60, .0108], [.72, .0062], [.84, .0074], [.90, .0072], [1, .0005]])(v); p.set(Math.sin(a) * r, v * .034, Math.cos(a) * r); }, 24, 22), F.pinta(120, 80, (x, w, h) => { demao(x, w, h, "#F4F1E8", 2); for (let k = 0; k < 6; k++) flor(x, 12 + k * 20, h * .62, 7, "#1F55B0", "#E0A526"); barra(x, w, 22, 5, "#1F55B0"); }), 0, .1175, .053); } });
  /* ---------- Pastor alentejano, de capote ---------- */
  G.pastor = emPe({ base: "#3D6B46", corCabelo: "#2A1A10", barba: 0, manga: "#5A3820", punho: "#A8642E", fase: .9, inclina: .02, vira: .12,
    tunica: (x, w, h) => { demao(x, w, h, "#F1E8D4", 2); x.fillStyle = "#39465E"; x.fillRect(-3, 104, w + 6, h); x.fillStyle = "#8C2A20"; x.fillRect(-3, 92, w + 6, 15); x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = 3; x.beginPath(); x.moveTo(w / 2, 108); x.lineTo(w / 2, h); x.stroke(); for (let k = 0; k < 4; k++) ponto(x, w / 2, 30 + k * 16, 3, "#39465E"); },
    manto: (x, w, h) => { demao(x, w, h, "#5A3820", 4); x.fillStyle = "#B06A30"; x.fillRect(-3, -3, w + 6, 46); const r = sorte(12); for (let k = 0; k < 420; k++) { x.strokeStyle = r() < .5 ? "rgba(255,210,150,.5)" : "rgba(80,34,10,.5)"; x.lineWidth = 1.4; const a = r() * w, b = r() * 46; x.beginPath(); x.moveTo(a, b); x.lineTo(a + r() * 5 - 2, b + 8); x.stroke(); } debrum(x, w, h, "#3E2512", 7); },
    bracos: [{ lado: 1, mao: [.040, .134, .034], cotovelo: [.047, .126, .004] }, { lado: -1, mao: [-.028, .116, .036], cotovelo: [-.044, .126, .006] }],
    mais(g, c) { corti(g, tubo([[.047, .006, .046], [.046, .10, .043], [.044, .20, .040], [.043, .236, .038]], t => .0030 * (t > .985 ? .2 : 1), 9, 30));
      barro(c, sup((u, v, p) => { const a = (u - .5) * TAU, r = perfil([[0, .0205], [.12, .0375], [.20, .0392], [.27, .0375], [.44, .0218], [.52, .0206], [.80, .0190], [.93, .0135], [1, .0004]])(v), y = perfil([[0, .0085], [.12, .0070], [.20, .0074], [.27, .0090], [.44, .0100], [.52, .0118], [.80, .0245], [.93, .0268], [1, .0262]])(v); p.set(Math.sin(a) * r, y + .0022 * Math.cos(a * 2) * (r > .024 ? 1 : 0), Math.cos(a) * r); }, 36, 26), F.pinta(160, 60, (x, w, h) => { demao(x, w, h, "#221A17", 3); barra(x, w, h * .36, 8, "#7E2419"); }), 0, 0, 0, -.10); } });

  /* ---------- Animais ---------- */
  const olho = (g, x, y, z, r) => { barro(g, esfera(r, r, r, 10, 8), "#17100C", x, y, z); };
  function quadrupede(o) {
    const g = new T.Group(), pelo = F.pinta(256, 128, (x, w, h) => { demao(x, w, h, o.cor, 11); if (o.manchas) o.manchas(x, w, h); });
    /* Corpo ao comprido em z, deitado, com as patas dobradas. */
    barro(g, esfera(.034, .036, .066, 26, 18, p => { p.y *= p.y < 0 ? .80 : 1 + .10 * Math.cos(p.z * 40); p.x *= 1 + .10 * Math.sin(p.z * 45 + 1.4); }), pelo, 0, .034, -.018);
    [[-1, .026], [1, .026], [-1, -.050], [1, -.050]].forEach(([s, z], i) => { barro(g, esfera(.013, .015, .024, 14, 10), pelo, s * .027, .015, z); barro(g, tubo([[s * .030, .010, z + .012], [s * .032, .0075, z + (i < 2 ? .036 : .030)], [s * .026, .0068, z + (i < 2 ? .052 : .044)]], t => .0066 - .001 * t, 10, 8), o.pata || o.cor); barro(g, esfera(.0066, .0056, .0074, 10, 8), o.casco || "#2B1E16", s * .026, .0066, z + (i < 2 ? .054 : .046)); });
    barro(g, tubo([[0, .040, .030], [0, .062, .046], [0, o.pesc || .082, .056]], t => (.0215 - .0055 * t) * (o.grosso || 1), 16, 12), pelo);
    const c = new T.Group(); poe(g, c, 0, (o.pesc || .082) + .008, .062, o.baixa || .22, o.vira || 0, 0); c.scale.setScalar(o.cabeca || 1);
    barro(c, sup((u, v, p) => { const a = u * TAU, z = -.016 + v * .054, r = perfil(o.focinho)(v); p.set(Math.cos(a) * r * .92, Math.sin(a) * r + o.queda * v * v, z); }, 22, 20), F.pinta(180, 128, o.cara));
    [-1, 1].forEach(s => { olho(c, s * o.olho[0], o.olho[1], o.olho[2], .0028); olho(c, s * .0045, o.venta[0], o.venta[1], .0016); o.orelha(c, s); });
    barro(g, tubo([[0, .046, -.080], [.012, .034, -.090], [.022, .014, -.080]], t => .0036 * (1 - .4 * t), 8, 10), o.cor); barro(g, esfera(.0052, .0052, .0085, 10, 8), o.cauda || "#2B1A10", .023, .010, -.076);
    if (o.mais) o.mais(g, c, pelo); return g;
  }
  G.vaca = quadrupede({ cor: "#9A4E22", pata: "#8A441D", pesc: .068, grosso: 1.22, cabeca: 1.16, focinho: [[0, .006], [.10, .0165], [.35, .0180], [.60, .0140], [.80, .0130], [.93, .0112], [1, .0004]], queda: -.008, olho: [.0150, .0052, .004], venta: [-.0065, .0372], vira: .35, baixa: .28,
    manchas: (x, w, h) => { const r = sorte(6); x.fillStyle = "#F0E2C8"; for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(r() * w, h * (.40 + r() * .4), 20 + r() * 18, 12 + r() * 10, r() * 3, 0, 7); x.fill(); } },
    cara: (x, w, h) => { demao(x, w, h, "#9A4E22", 3); x.fillStyle = "#F0E2C8"; x.beginPath(); x.moveTo(w * .19, h); x.lineTo(w * .31, h); x.lineTo(w * .28, 0); x.lineTo(w * .22, 0); x.fill(); x.fillRect(-3, -3, w + 6, h * .20); x.fillStyle = "#D9A58E"; x.fillRect(-3, -3, w + 6, h * .10); },
    orelha: (c, s) => { barro(c, esfera(.0110, .0046, .0060, 12, 8), "#8A441D", s * .0235, .0060, -.006, 0, s * .3, -s * .25); barro(c, tubo([[s * .009, .014, -.004], [s * .021, .020, -.003], [s * .026, .032, .003], [s * .021, .042, .006]], t => .0044 * (1 - t * .86), 10, 14), "#EADFC6"); } });
  G.burro = quadrupede({ cor: "#8B8178", pata: "#C9BFAF", pesc: .092, focinho: [[0, .006], [.10, .0150], [.32, .0160], [.60, .0122], [.80, .0118], [.93, .0104], [1, .0004]], queda: -.010, olho: [.0134, .0050, .005], venta: [-.0086, .0372], vira: -.42, baixa: .34, casco: "#3A2E26",
    manchas: (x, w, h) => { x.fillStyle = "#D9D0C0"; x.fillRect(-3, h * .74, w + 6, h); x.fillStyle = "#3F362F"; x.fillRect(w * .48, -3, w * .04, h * .55); },
    cara: (x, w, h) => { demao(x, w, h, "#8B8178", 3); x.fillStyle = "#EDE5D6"; x.fillRect(-3, -3, w + 6, h * .34); x.fillStyle = "#3F362F"; x.fillRect(w * .235, h * .5, w * .03, h * .5); },
    orelha: (c, s) => { barro(c, tubo([[s * .008, .012, -.008], [s * .013, .030, -.012], [s * .016, .050, -.010]], t => .0056 * Math.sin(.5 + t * 2.55), 10, 14), "#7C726A"); barro(c, tubo([[s * .0095, .017, -.0050], [s * .0135, .030, -.0084], [s * .0158, .044, -.0070]], t => .0034 * Math.sin(.3 + t * 2.7), 8, 10), "#E3C9B4"); },
    mais: (g, c) => { for (let k = 0; k < 7; k++) barro(g, esfera(.0026, .0085, .0050, 8, 6), "#3F362F", 0, .072 + k * .0062, .031 + k * .0050, -.5); } });
  function ovelha(s, preta) {
    const g = new T.Group(), r = sorte(s), la = preta ? "#3A2C24" : "#F2EBDB", f = [r() * 6, r() * 6, r() * 6];
    barro(g, esfera(.0235, .0205, .0325, 34, 24, p => { const n = V3().copy(p).normalize(), k = Math.sin(p.x * 430 + f[0]) * Math.sin(p.y * 460 + f[1]) * Math.sin(p.z * 400 + f[2]); p.addScaledVector(n, k * .0030); }), F.pinta(128, 64, (x, w, h) => { demao(x, w, h, la, s); for (let k = 0; k < 90; k++) { x.strokeStyle = preta ? "rgba(255,220,180,.16)" : "rgba(150,120,85,.30)"; x.lineWidth = 1.2; x.beginPath(); x.arc(r() * w, r() * h, 2.6, r() * 6, r() * 6 + 4); x.stroke(); } }), 0, .034, 0);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(q => barro(g, tubo([[q[0] * .011, .024, q[1] * .017], [q[0] * .0115, .0, q[1] * .018]], () => .0036, 8, 3), "#4A3426"));
    const c = new T.Group(); poe(g, c, 0, .046, .032, .35 + r() * .3, (r() - .5) * 1.2, 0); barro(c, esfera(.0088, .0095, .0145, 16, 12), preta ? "#241812" : "#E7D3B8", 0, 0, .006); barro(c, esfera(.0098, .0075, .0085, 14, 10), la, 0, .0065, -.002);
    [-1, 1].forEach(l => { barro(c, esfera(.0075, .0025, .0040, 10, 6), preta ? "#241812" : "#E7D3B8", l * .0125, .0020, -.001, 0, 0, -l * .45); olho(c, l * .0070, .0028, .0125, .0015); }); return g;
  }

  /* ---------- Menino, na manjedoura ---------- */
  G.menino = (() => {
    const g = new T.Group(), P2 = "#F0C6A6";
    barro(g, esfera(.0135, .0100, .0215, 18, 12), "#F7F1E4", 0, .006, -.006); /* panos */
    barro(g, tubo([[-.012, .010, -.004], [0, .0165, -.006], [.012, .010, -.004]], () => .0030, 8, 10), "#E0A526");
    const c = new T.Group(); poe(g, c, 0, .0145, .0245, 1.12, Math.PI, 0); /* deitado de costas: a cara para cima e o cabelo para longe do corpo */ barro(c, esfera(.0118, .0128, .0118, 24, 16), F.pinta(200, 100, rosto({ pele: P2, face: ROSA, cabelo: "#B0702E", extra(x, w, h, m) { x.fillStyle = "#B0702E"; x.beginPath(); x.moveTo(-3, h * .55); x.quadraticCurveTo(m - w * .20, h * .16, m, h * .20); x.quadraticCurveTo(m + w * .20, h * .16, w + 3, h * .55); x.lineTo(w + 3, -3); x.lineTo(-3, -3); x.fill(); } }))); barro(c, esfera(.0015, .0017, .0017, 8, 6), P2, 0, -.001, .0118);
    [-1, 1].forEach(s => { barro(g, tubo([[s * .011, .010, .010], [s * .021, .0165, .013], [s * .026, .0245, .018]], t => .0040 - .0009 * t, 10, 10), P2); barro(g, esfera(.0036, .0036, .0036, 10, 8), P2, s * .0265, .0262, .0190); barro(g, tubo([[s * .0055, .008, -.022], [s * .0080, .0115, -.034], [s * .0075, .0085, -.043]], t => .0046 - .0010 * t, 10, 10), P2); barro(g, esfera(.0038, .0062, .0040, 12, 10), P2, s * .0076, .0106, -.0440, .22, 0, -s * .16); });
    /* Resplendor de latão atrás da cabeça */
    for (let k = 0; k < 11; k++) { const a = (k / 10 - .5) * 4.1, l = k % 2 ? .0085 : .0135; ouro(g, tubo([[Math.sin(a) * .0125, .0150 + Math.cos(a) * .0085, .0330 + Math.cos(a) * .0090], [Math.sin(a) * (.0125 + l), .0150 + Math.cos(a) * (.0085 + l * .7), .0330 + Math.cos(a) * (.0090 + l * .72)]], t => .0010 * (1 - t * .8), 6, 3)); }
    return g;
  })();

  /* ---------- Assentar tudo no banco ---------- */
  const BASE = [-.36, .478, .402], K = 1.2, CAB = [-.035, -.020, .17], C = Math.cos(CAB[2]), SN = Math.sin(CAB[2]);
  /* Da cabana para a base de musgo. */
  const daCab = (x, z) => [CAB[0] + x * C + z * SN, CAB[1] - x * SN + z * C];
  const contorno = a => { const c = Math.cos(a), s = Math.sin(a), q = Math.pow(Math.pow(Math.abs(c), 3.2) + Math.pow(Math.abs(s), 3.2), -1 / 3.2); return q * (1 + .035 * Math.sin(a * 5 + 1) + .022 * Math.sin(a * 11 + 2.3) + .014 * Math.sin(a * 23)); };
  const MX2 = .43, MZ2 = .178, bossa = (x, z, a, b, r, h) => h * Math.exp(-((x - a) * (x - a) + (z - b) * (z - b)) / (r * r));
  function altura(x, z) { const an = Math.atan2(z / MZ2, x / MX2), ro = Math.hypot(x / MX2, z / MZ2) / contorno(an); if (ro >= 1) return 0; return (.013 + bossa(x, z, -.35, -.10, .10, .034) + bossa(x, z, .33, -.12, .11, .026) + bossa(x, z, -.20, -.16, .10, .012) + .0022 * Math.sin(x * 61 + 1) * Math.sin(z * 53)) * Math.pow(1 - Math.pow(ro, 7), .8); }

  function monta(E) {
    const { cen, U } = E, r = sorte(77), base = new T.Group(), tudo = new T.Group(); tudo.position.set(...BASE); tudo.scale.setScalar(K); cen.add(tudo);
    /* Lugares das figuras: [x, z, raio da sombra] na base, para o musgo escurecer debaixo delas. */
    const lugar = { maria: daCab(-.098, .058), jose: daCab(.118, .100), vaca: daCab(-.112, -.040), burro: daCab(.120, -.045), berco: daCab(0, .050), pastor: [-.342, .104] };
    const sombras = [[...lugar.maria, .052], [...lugar.jose, .052], [...lugar.vaca, .075], [...lugar.burro, .075], [...lugar.berco, .055], [...lugar.pastor, .050], [...daCab(0, -.08), .20]];

    /* Musgo */
    { const nr = 20, na = 104, P = [], S = [], I = [];
      for (let i = 0; i <= nr; i++) for (let k = 0; k <= na; k++) { const a = k / na * TAU, ro = Math.pow(i / nr, .85), q = contorno(a) * ro, x = Math.cos(a) * MX2 * q, z = Math.sin(a) * MZ2 * q; P.push(x, i === nr ? -.004 : altura(x, z), z); let so = 1; sombras.forEach(([a, b, c]) => { so *= 1 - .72 * Math.exp(-((x - a) * (x - a) + (z - b) * (z - b)) / (c * c * .62)); }); S.push(so); if (i && k) { const w = na + 1, d = i * w + k; I.push(d - w - 1, d, d - 1, d - w - 1, d - w, d); } }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("so", new T.BufferAttribute(new Float32Array(S), 1)); g.setIndex(I); g.computeVertexNormals(); poe(base, new T.Mesh(g, mMusgo)); }
    const f = [], cor = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), noCaminho = (x, z) => Math.abs(z - (.118 + .022 * Math.sin(x * 9 + .6))) < .026 && x > -.22;
    for (let k = 0; k < 3600; k++) { const a = r() * TAU, ro = k % 3 ? Math.sqrt(r()) : .93 + r() * .08, q = contorno(a) * ro, x = Math.cos(a) * MX2 * q, z = Math.sin(a) * MZ2 * q; if (noCaminho(x, z)) continue; let so = 1; sombras.forEach(([a, b, c]) => { so *= 1 - .75 * Math.exp(-((x - a) * (x - a) + (z - b) * (z - b)) / (c * c * .55)); }); if (so < .35) continue;
      const fo = ro > .9 ? .9 : .35; f.push({ p: V3(x, altura(x, z) - .001, z), d: V3((r() - .5) * .9 + Math.cos(a) * fo, .55 + r() * .5, (r() - .5) * .9 + Math.sin(a) * fo).normalize(), c: .007 + r() * .010, w: .0008 + r() * .0006, cai: ro > .9 ? .7 : .2, cor: cor([.035, .075, .016], [.17, .22, .05], r() * r()).map(v => v * (.5 + .5 * so)), n: V3((r() - .5) * .6, 1, .35 + r() * .3).normalize() }); }

    /* Cabana */
    const cab = new T.Group(); cab.position.set(CAB[0], .010, CAB[1]); cab.rotation.y = CAB[2]; base.add(cab);
    const barr = (a, b, q, s) => corti(cab, pau(a, b, q, s));
    barr([-.196, 0, .096], [-.190, .238, .092], .0092, 1); barr([.194, 0, .096], [.190, .238, .092], .0092, 2); barr([-.186, 0, -.118], [-.186, .238, -.118], .0085, 3); barr([.186, 0, -.118], [.186, .238, -.118], .0085, 4);
    barr([-.222, .236, .100], [.222, .238, .100], .0080, 5); barr([-.236, .214, .112], [.014, .358, .114], .0078, 6); barr([.236, .214, .112], [-.014, .358, .114], .0078, 7); barr([0, .345, .130], [0, .345, -.128], .0076, 8); barr([-.190, .165, .094], [-.128, .236, .098], .0052, 9); barr([.190, .165, .094], [.128, .236, .098], .0052, 10); barr([-.19, .238, .10], [-.19, .238, -.13], .0070, 11); barr([.19, .238, .10], [.19, .238, -.13], .0070, 12); barr([0, .240, .102], [0, .340, .108], .0055, 13);
    const rugoso = (x, y, z) => .0035 * Math.sin(x * 90 + Math.sin(z * 60) * 1.5) + .0030 * Math.sin(z * 118 + x * 40) + .0022 * Math.sin(x * 210 + z * 170 + y * 90);
    [-1, 1].forEach(s => { const g = new T.BoxGeometry(.292, .013, .268, 30, 1, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), b = .008 * Math.sin(z * 70 + s) + .005 * Math.sin(z * 160), l = .006 * Math.sin(x * 55 + 2 * s); p.setXYZ(i, x + (x * s > .14 ? b * s : 0), y + rugoso(x + s, y, z) + (y > 0 ? .002 : 0), z + (Math.abs(z) > .13 ? l * Math.sign(z) : 0)); } g.computeVertexNormals(); const m = corti(cab, g, s * .122, .293, -.004); m.rotation.z = -s * .528; });
    corti(cab, sup((u, v, p) => { const a = (u - .5) * 2, x = a * .192; p.set(x, v * (.236 + .112 * (1 - Math.abs(a))), -.126 + rugoso(x * 1.4, v, v * .3)); }, 40, 24));
    [-1, 1].forEach(s => { for (let k = 0; k < 4; k++) corti(cab, pau([s * .189, .030 + k * .030, .085], [s * .189, .032 + k * .030, -.122], .0052, 20 + k + s * 5)); });

    /* Palha no chão e na manjedoura */
    const palha = (p, d, c, t) => f.push({ p, d, c, w: .00075, cai: t || 0, cor: cor([.42, .26, .075], [.80, .60, .26], r()), n: V3((r() - .5) * .5, 1, .3 + r() * .4).normalize() });
    for (let k = 0; k < 520; k++) { const x = (r() - .5) * .38, z = -.115 + r() * .235, a = r() * TAU, q = daCab(x, z); palha(V3(q[0], .0125 + altura(...q) * .3 + r() * .008, q[1]), V3(Math.cos(a), (r() - .4) * .16, Math.sin(a)).normalize(), .022 + r() * .034, .1); }
    const ber = new T.Group(); ber.position.set(0, .004, .050); ber.rotation.y = .32; cab.add(ber);
    [-.036, .036].forEach((z, i) => { corti(ber, pau([-.030, .002, z], [.031, .060, z], .0042, 40 + i, .4)); corti(ber, pau([.030, .002, z + .003], [-.031, .060, z + .003], .0042, 42 + i, .4)); });
    [-1, 1].forEach(s => { const g = new T.BoxGeometry(.034, .0045, .094, 8, 1, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + rugoso(p.getX(i), 0, p.getZ(i)) * .22); g.computeVertexNormals(); corti(ber, g, s * .0175, .044, 0).rotation.z = s * .78; }); corti(ber, pau([0, .031, -.048], [0, .031, .048], .0036, 47, .3));
    const cb = Math.cos(CAB[2] + .32), sb = Math.sin(CAB[2] + .32), noBer = (x, y, z) => { const q = daCab(0, .050); return V3(q[0] + x * cb + z * sb, .014 + y, q[1] - x * sb + z * cb); };
    for (let k = 0; k < 260; k++) { const z = (r() - .5) * .092, x = (r() - .5) * .046, a = r() * TAU, b = r(); palha(noBer(x, .047 + r() * .009 + Math.abs(x) * .14, z), V3(Math.cos(a) * .8 + x * 14 * b, .10 + r() * .22, Math.sin(a) * .8 + z * 6 * b).normalize(), .014 + r() * .020, .55); }

    /* Figuras */
    const figura = (g, x, z, ry, y) => { g.position.set(x, y == null ? altura(x, z) - .002 : y, z); g.rotation.y = ry; base.add(g); return g; }, vira = CAB[2];
    figura(G.maria, ...lugar.maria, vira + .92, .0115); figura(G.jose, ...lugar.jose, vira - .40, .0115); figura(G.vaca, ...lugar.vaca, vira + .72, .011); figura(G.burro, ...lugar.burro, vira - .74, .011);
    figura(G.pastor, ...lugar.pastor, 1.05); [[-.232, .143, 1.9, 1, 0], [-.408, .056, .7, 2, 0], [-.390, -.014, 1.35, 3, 1], [-.268, .010, 1.15, 5, 0]].forEach(([x, z, a, s, p]) => figura(ovelha(s, p), x, z, a));

    /* Estrela no alto e lanterna pendurada */
    const est = new T.Group(); est.position.set(0, .425, .118); cab.add(est); ouro(cab, tubo([[0, .350, .116], [0, .384, .117], [0, .405, .117]], () => .0021, 8, 4));
    { const P = [], I = [], n = 8; P.push(0, 0, .011, 0, 0, -.011); for (let k = 0; k < n * 2; k++) { const q = k % 2 ? .0135 : k % 4 ? .030 : k === 8 ? .062 : .046, a = k * Math.PI / n; P.push(Math.sin(a) * q, Math.cos(a) * q, 0); } for (let k = 0; k < n * 2; k++) { const a = 2 + k, b = 2 + (k + 1) % (n * 2); I.push(0, b, a, 1, a, b); } const g0 = new T.BufferGeometry(); g0.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g0.setIndex(I); const g1 = g0.toNonIndexed(); g1.computeVertexNormals(); g1.setIndex([...Array(g1.attributes.position.count).keys()]); est.add(new T.Mesh(g1, mEstrela)); }
    const lan = new T.Group(); lan.position.set(.004, .262, .098); cab.add(lan); ouro(lan, tubo([[0, .030, 0], [0, .052, 0], [0, .074, 0]], () => .0011, 6, 4)); ouro(lan, sup((u, v, p) => { const a = (u - .5) * TAU, q = perfil([[0, .0004], [.10, .0105], [.45, .0150], [.55, .0150], [.62, .0060], [.85, .0040], [1, .0004]])(v); p.set(Math.sin(a) * q, .018 + v * .016, Math.cos(a) * q); }, 16, 14)); ouro(lan, sup((u, v, p) => { const a = (u - .5) * TAU, q = perfil([[0, .0004], [.2, .0120], [.8, .0125], [1, .0004]])(v); p.set(Math.sin(a) * q, -.016 + v * .007, Math.cos(a) * q); }, 16, 8)); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; ouro(lan, tubo([[Math.sin(a) * .0112, -.012, Math.cos(a) * .0112], [Math.sin(a) * .0122, .004, Math.cos(a) * .0122], [Math.sin(a) * .0118, .019, Math.cos(a) * .0118]], () => .0009, 5, 4)); }
    lan.add(new T.Mesh(esfera(.0074, .0140, .0074, 18, 14, p => { const q = p.y > 0 ? 1 - .80 * Math.pow(p.y / .014, 1.35) : 1; p.x *= q; p.z *= q; }), mChama));

    poe(base, fios(f)); mapaT.needsUpdate = true;
    const parado = funde(base); parado.traverse(o => { if (o.material === mFios) o.castShadow = false; if (o.material === mChama || o.material === mEstrela) o.castShadow = o.receiveShadow = false; }); tudo.add(parado);

    /* Os que mexem: o Menino e os três Reis. */
    const menino = funde(G.menino); { const q = noBer(0, .0530, .006); menino.position.copy(q); menino.rotation.set(0, CAB[2] + .32 + Math.PI, 0, "YXZ"); menino.rotateX(-.42); menino.scale.setScalar(1.42); } menino.name = "menino"; tudo.add(menino);
    const reis = ["gaspar", "belchior", "baltasar"].map(n => { const m = funde(G[n]); m.name = n; tudo.add(m); return m; });
    /* a: 0 a 8 de dezembro, ao fundo do banco; 1 a 6 de janeiro, junto da manjedoura; null esconde-os (fotografias). */
    const fim = [[.226, .048, -.70], [.322, .092, -.85], [.408, .034, -.95]], chao = .0035 / K;
    function poeReis(a, saltos) {
      reis.forEach(m => { m.visible = a != null; }); if (a == null) return;
      reis.forEach((m, k) => { const t = lim(a, 0, 1), chega = suave((t - .90) / .10), x0 = (1.34 - 1.12 * t) / K + k * .104, z0 = .066 + (k % 2 ? .020 : -.006), x = x0 + (fim[k][0] - x0) * chega, z = z0 + (fim[k][1] - z0) * chega, h = saltos ? Math.abs(Math.sin(saltos * Math.PI * 3 + k * .9)) * .016 * Math.sin(saltos * Math.PI) : 0;
        const y = altura(x, z); m.position.set(x, (y ? y - .001 : chao) + h, z); m.rotation.set(0, -.80 + (fim[k][2] + .80) * chega + (k - 1) * .10, saltos ? Math.sin(saltos * Math.PI * 6 + k) * .07 * Math.sin(saltos * Math.PI) : 0); });
    }
    const luzeiro = V3(...(() => { const q = daCab(.004, .112); return [BASE[0] + q[0] * K, BASE[1] + .250 * K, BASE[2] + q[1] * K]; })());
    const pesados = []; tudo.traverse(o => { if (o.isMesh && o.material !== mEstrela && o.material !== mChama) pesados.push(o); });
    return { menino, reis, pesados, poeReis, luzeiro, centro: V3(BASE[0] + CAB[0] * K, BASE[1] + .10 * K, BASE[2] + (CAB[1] + .05) * K) };
  }
  return { G, F, funde, ovelha, monta, mEstrela, mChama };
}
