/* Dívida — o que se vê ao longe: o resto da freguesia e os montes à volta, com a fotografia aérea por cima; as casas em versão leve;
   e milhares de árvores em retrato (cada espécie é fotografada uma vez, ao carregar, e repetida sempre virada para quem vê). */
import * as T from "../vendor/tres.js";
import { LONGE_V, LONGE_F, CASAL_V, CASAL_F, RETRATO_V, RETRATO_F, ARVL_V, ARVL_F, ARVS_V, ARVS_F } from "./tinta.js";
import { geometria } from "./malha.js";
import { forma } from "./estrada.js";
import { ESPECIES, molde } from "./folhagem.js";

const junta = (W, g, mat, ordem) => { const o = new T.Mesh(g, mat); o.matrixAutoUpdate = false; if (ordem) o.renderOrder = ordem; W.cena.add(o); return o; };

/* O chão de longe (com a máscara dos azulejos que já lá estão a sério) e os montes. */
export function terrenos(M, W, D) {
  const g = forma(D.longe), m = M.tinta(LONGE_V, LONGE_F, { uFoto: { value: D.macro }, uMacroR: { value: D.R }, uMascara: { value: D.mascara }, uGrao: { value: new T.Vector4(.075, 1, 0, 0) } }, { def: { AZULEJOS: 1 } }), P = D.longe.atr.position[0], I = D.longe.i;
  /* um bocado por quarteirão, todos com os mesmos pontos */
  for (const [a, n] of D.longe.partes) { const q = new T.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setDrawRange(a, n); const b = new T.Box3(), v = new T.Vector3(); for (let i = a; i < a + n; i++) b.expandByPoint(v.fromArray(P, I[i] * 3)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new T.Sphere()); junta(W, q, m, 40); }
  junta(W, forma(D.montes), M.tinta(LONGE_V, LONGE_F, { uFoto: { value: D.fotoMontes }, uGrao: { value: new T.Vector4(.011, 1, 0, 0) } }), 41).frustumCulled = false;
}
/* As casas leves, aos quadrados; as que já estão a sério escondem-se pela máscara. */
export function casario(M, W, q, mascara) { const m = M.tinta(CASAL_V, CASAL_F, { uMascara: { value: mascara } }); for (const k of q) { const g = geometria(T, k); g.setAttribute("aTij", new T.BufferAttribute(k.t, 2)); junta(W, g, m); } }

/* Os retratos das árvores: uma folha de 4 x 3, cor e normal, e todas as árvores num só desenho. */
export function retratos(M, W, D) {
  const { tinta, r } = M, NC = 4, NL = 3, PX = D.lado || 256, nomes = Object.keys(ESPECIES), alvo = () => new T.WebGLRenderTarget(NC * PX, NL * PX, { format: T.RGBAFormat, type: T.UnsignedByteType, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: true, samples: 0 }), rc = alvo(), rn = alvo(), moldes = [];
  { const cena = new T.Scene(), u = { uFolhaC: { value: D.folhaC }, uFolhaN: { value: D.folhaN } }, mF = tinta(RETRATO_V, RETRATO_F, { ...u, uPasso: { value: new T.Vector2(0, 1) } }, { luz: false, side: T.DoubleSide }), mT = tinta(RETRATO_V, RETRATO_F, { ...u, uPasso: { value: new T.Vector2(0, 0) } }, { luz: false, side: T.DoubleSide }), gs = nomes.map(n => { const o = molde(n, 2, false); return [o.tronco.geometria(T), o.folhas.geometria(T)]; }), a = new T.Mesh(gs[0][0], mT), b = new T.Mesh(gs[0][1], mF); a.frustumCulled = b.frustumCulled = false; cena.add(a, b);
    for (const [q, rt] of [[0, rc], [1, rn]]) { r.setRenderTarget(rt); rt.scissorTest = false; r.setClearColor(q ? 0x8080ff : 0x000000, q ? .7 : 0); r.clear(true, true, false); mF.uniforms.uPasso.value.x = mT.uniforms.uPasso.value.x = q;
      nomes.forEach((n, i) => { const e = ESPECIES[n], x = i % NC, y = Math.floor(i / NC), cam = new T.OrthographicCamera(-e.raio * 1.3, e.raio * 1.3, e.alt * 1.1, 0, .1, 100); cam.position.set(0, 0, 50); cam.updateMatrixWorld(); a.geometry = gs[i][0]; b.geometry = gs[i][1]; rt.viewport.set(x * PX, y * PX, PX, PX); r.setRenderTarget(rt); r.render(cena, cam); if (!q) moldes[i] = new T.Vector4(x / NC, y / NL, 1 / NC, 1 / NL); }); rt.viewport.set(0, 0, NC * PX, NL * PX); }
    r.setRenderTarget(null); r.setClearColor(0, 1); for (const g of gs) { g[0].dispose(); g[1].dispose(); } mF.dispose(); mT.dispose(); while (moldes.length < 12) moldes.push(new T.Vector4()); }
  const L = D.lista, n = L.n, s = new Float32Array(n * 4), f = new Float32Array(n * 4), esp = D.nomes.map(k => nomes.indexOf(k)); for (let i = 0; i < n; i++) { const e = L.e[i] & 127, E = ESPECIES[D.nomes[e]], h = L.h[i] / 8 || E.alt; s.set([L.x[i], L.e[i] > 127 ? L.y[i] : D.altura(L.x[i], L.z[i]) - .04, L.z[i], h], i * 4); f.set([L.r[i] / 25 || E.raio * h / E.alt, esp[e], Math.abs(L.x[i] * 13.7 + L.z[i] * 7.3) % 1000 + 1000, L.h[i] > 72 ? 2 : 1], i * 4); }
  const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("aSit", new T.InstancedBufferAttribute(s, 4)); g.setAttribute("aFei", new T.InstancedBufferAttribute(f, 4)); g.instanceCount = n; g.boundingSphere = new T.Sphere(new T.Vector3(), 9e3);
  const m = junta(W, g, tinta(ARVL_V, ARVL_F, { uMolde: { value: moldes }, uCorta: D.corta, uRetC: { value: rc.texture }, uRetN: { value: rn.texture } }, { side: T.DoubleSide, alphaToCoverage: true }), 31); m.frustumCulled = false;
  const mS = tinta(ARVS_V, ARVS_F, { uMolde: { value: moldes }, uRetC: { value: rc.texture } }, { luz: false, side: T.DoubleSide }); mS.colorWrite = false; const S = new T.Mesh(g, mS); S.frustumCulled = false; S.matrixAutoUpdate = false; W.sombras.add(S); W.escolheS.push(q => { S.visible = q === 2; });
  return { rc, rn };
}
