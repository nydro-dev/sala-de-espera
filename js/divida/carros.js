/* Carros: o do Toni, sempre no ecrã, e os da rua. As formas vêm feitas de fora (dados/carros); aqui só se põem no sítio. */
import * as T from "../vendor/tres.js";
import { CARRO_V, CARRO_F, FUNDO_V, FUNDO_F, DEBAIXO_V, DEBAIXO_F } from "./tinta.js";
import { forma } from "./estrada.js";
import { peca } from "./terra.js";

/* desfaz o ficheiro: { nome da peça: forma pronta para a placa } */
export function modelo(J, u) { const r = {}; let o = 0; for (const p of J.partes) { const k = peca(u, o, p, "carro"); o = k.o; const g = forma(k); g.boundingSphere = new T.Sphere(new T.Vector3(0, .7, 0), 3.2); r[p.k] = g; } return r; }
const APAGADO = [0, 0, 0, 0];
export function oficina(M, W) {
  const U = Object.assign({ uCupula: M.U.uCupula, uCupulaK: M.U.uCupulaK, uProxima: { value: null }, uTemProxima: { value: 0 }, uAtras: { value: null }, uTemAtras: { value: 0 } }, W.U2);
  const tinta = (def, u, vidro) => M.tinta(CARRO_V, CARRO_F, Object.assign({}, U, u), { def, side: T.DoubleSide, transparent: !!vidro, depthWrite: !vidro }), fundo = def => M.tinta(FUNDO_V, FUNDO_F, {}, { def: Object.assign({ CARRO: 1 }, def), luz: false, side: T.DoubleSide });
  const mF = fundo({}), poeca = (g, m) => { const o = new T.Mesh(g, m); o.frustumCulled = false; return o; };
  /* mancha escura no chão, por baixo de cada carro */
  const quadrado = new T.BufferGeometry(); quadrado.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), 2)); quadrado.setIndex([0, 1, 2, 0, 2, 3]); quadrado.boundingSphere = new T.Sphere(new T.Vector3(), 3);
  const mancha = (J, def) => { const a = J.comp || [-1.87, 1.86], w = (J.rodas[0][2] + J.raio * .33); return M.tinta(DEBAIXO_V, DEBAIXO_F, { uCaixa: { value: new T.Vector4((a[0] + a[1]) / 2, 0, (a[1] - a[0]) / 2, w) } }, { def, luz: false, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor }); };
  /* o carro de quem joga: rodas que rolam e viram, volante que segue as mãos */
  function heroi(J, buf, tom) {
    const f = modelo(J, buf), cor = { uTom: { value: new T.Vector4(...tom) }, uLuz: { value: new T.Vector4(0, 0, 0, 0) } }, g = new T.Group(), sg = new T.Group(), corpo = poeca(f.corpo, tinta({}, cor)), porDentro = tinta({ DENTRO: 1 }, cor), porFora = corpo.material, vidros = poeca(f.vidros, tinta({}, cor, true)); vidros.renderOrder = 60; g.add(corpo, vidros); sg.add(poeca(f.sombra, mF)); const mc = poeca(quadrado, mancha(J, {})); mc.renderOrder = 25; g.add(mc);
    const vol = new T.Group(), roda = poeca(f.volante, corpo.material), incl = .42; vol.position.set(...J.volante); vol.add(roda); g.add(vol);
    const rodas = [];
    for (let i = 0; i < 4; i++) { const [x, y, z] = J.rodas[i >> 1], s = i & 1 ? -1 : 1, no = { value: new T.Matrix4() }, m = poeca(f.roda, tinta({ RODA: 1 }, Object.assign({ uNoCarro: no }, cor))), k = new T.Mesh(f.rodasombra, mF); k.frustumCulled = false; k.matrixAutoUpdate = m.matrixAutoUpdate = false; g.add(m); sg.add(k); rodas.push({ m, k, no, x, y, z: z * s, s, a: 0 }); }
    W.cena.add(g); W.sombras.add(sg); const e = new T.Euler(0, 0, 0, "YZX"), q = new T.Quaternion(), q2 = new T.Quaternion(), p = new T.Vector3(), um = new T.Vector3(1, 1, 1), X = new T.Vector3(Math.cos(incl), -Math.sin(incl), 0) /* do condutor para o tablier: volta positiva é para a direita de quem conduz */, Y = new T.Vector3(0, 1, 0), Zz = new T.Vector3(0, 0, 1);
    /* c: posição, rumo, inclinações; vira: ângulo das rodas (direita positivo); mao: volta do volante; rola: rotação das rodas */
    return { g, sg, cor, f, vol, roda, atras: { uAtras: U.uAtras, uTemAtras: U.uTemAtras }, dentro(v) { corpo.material = v ? porDentro : porFora; roda.visible = !v; }, poe(c) {
      g.position.set(c.x, c.y, c.z); g.rotation.set(c.rola || 0, -c.h, c.pica || 0, "YZX"); sg.position.copy(g.position); sg.rotation.copy(g.rotation); if (c.luz) cor.uLuz.value.set(...c.luz); q.setFromAxisAngle(X, c.mao || 0); roda.quaternion.copy(q);
      rodas.forEach((r, i) => { p.set(r.x, r.y + (c.mola ? c.mola[i] : 0), r.z); q.setFromAxisAngle(Y, (i < 2 ? -(c.vira || 0) : 0) + (r.s < 0 ? Math.PI : 0)); q2.setFromAxisAngle(Zz, -(c.roda || 0) * r.s); q.multiply(q2); r.m.matrix.compose(p, q, um); r.k.matrix.copy(r.m.matrix); r.no.value.copy(r.m.matrix); r.m.matrixWorldNeedsUpdate = r.k.matrixWorldNeedsUpdate = true; });
    } };
  }
  /* a frota: um molho por feitio e por distância; em cada quadro só entram os que se veem */
  const mIF = fundo({ INST: 1 }), CORTE = [13, 34, 80, 420];
  function frota(modelos, max = 72) {
    const F = modelos.map(({ J, buf }) => { const g = modelo(J, buf), ro = { uRodas: { value: new T.Vector4(J.rodas[0][0], J.rodas[1][0], J.raio, J.rodas[0][2] - J.raio * .42) } }, mI = tinta({ INST: 1 }, ro), mIV = tinta({ INST: 1 }, ro, true), molho = (geo, mat, onde, ordem, cor) => { const o = new T.InstancedMesh(cor ? geo.clone() : geo, mat, max); o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.frustumCulled = false; o.matrixAutoUpdate = false; o.count = 0; o.visible = false; if (ordem) o.renderOrder = ordem; if (cor) for (const k of ["aTom", "aLuz"]) o.geometry.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage)); onde.add(o); return o; };
      return { perto: molho(g.perto, mI, W.cena, 0, 1), vidros: molho(g.vidros, mIV, W.cena, 59, 1), meio: molho(g.meio, mI, W.cena, 0, 1), longe: molho(g.longe, mI, W.cena, 0, 1), mini: molho(g.mini, mI, W.cena, 0, 1), s0: molho(g.longe, mIF, W.sombras), s1: molho(g.mini, mIF, W.sombras), mancha: molho(quadrado, mancha(J, { INST: 1 }), W.cena, 25) }; });
    const fr = new T.Frustum(), fr2 = new T.Frustum(), pm = new T.Matrix4(), sf = new T.Sphere(new T.Vector3(), 3.4);
    W.escolheS.push(q => { for (const f of F) { f.s0.visible = f.s0.count > 0 && q !== 2; f.s1.visible = f.s1.count > 0 && q !== 0; } });
    /* listas de { q: feitio, m: matriz de 16, tom: [r,g,b,pó], luz: [médios, travão, pisca, marcha atrás] } */
    /* tras: a câmara do retrovisor, ou nada */
    return { F, poe(cam, tras, ...listas) {
      pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); if (tras) { tras.updateMatrixWorld(); fr2.setFromProjectionMatrix(pm.multiplyMatrices(tras.projectionMatrix, tras.matrixWorldInverse)); } for (const f of F) for (const k in f) f[k].count = 0; const px = cam.position.x, pz = cam.position.z;
      const mete = (o, c, vista) => { if (o.count >= max) return; const i = o.count++; o.instanceMatrix.array.set(c.m, i * 16); if (vista) { o.geometry.attributes.aTom.array.set(c.tom, i * 4); o.geometry.attributes.aLuz.array.set(c.luz || APAGADO, i * 4); } };
      for (const l of listas) for (const c of l) { const x = c.m[12] - px, z = c.m[14] - pz, d = Math.sqrt(x * x + z * z); if (d > CORTE[3]) continue; const f = F[c.q]; if (d < 26) mete(f.s0, c); if (d < 150) mete(f.s1, c); sf.center.set(c.m[12], c.m[13] + .8, c.m[14]); if (!fr.intersectsSphere(sf) && !(tras && fr2.intersectsSphere(sf))) continue; if (d < 140) mete(f.mancha, c); if (d < CORTE[0]) { mete(f.perto, c, true); mete(f.vidros, c, true); } else mete(d < CORTE[1] ? f.meio : d < CORTE[2] ? f.longe : f.mini, c, true); }
      for (const f of F) for (const k in f) { const o = f[k], n = o.count; o.visible = n > 0; if (!n) continue; o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, n * 16); o.instanceMatrix.needsUpdate = true; for (const a of ["aTom", "aLuz"]) { const v = o.geometry.attributes[a]; if (v) { v.clearUpdateRanges(); v.addUpdateRange(0, n * 4); v.needsUpdate = true; } } }
    } };
  }
  return { heroi, frota, U, tinta, fundo, mF };
}
/* cores de carros como as que se veem nas ruas: muito branco, cinzento e preto, algum azul e vermelho; valores em luz (não em sRGB) */
export const TINTAS = [[.80, .80, .78], [.74, .75, .75], [.42, .43, .45], [.30, .31, .33], [.16, .17, .185], [.055, .058, .065], [.018, .018, .021], [.013, .014, .018], [.030, .048, .105], [.045, .085, .19], [.22, .012, .014], [.14, .010, .014], [.26, .235, .19], [.045, .070, .052], [.34, .36, .37], [.52, .53, .54]];
