/* Dívida — as árvores do mapa: de perto, ramo a ramo; a meia distância, um molde leve; ao longe, o retrato de cada espécie (longe.js).
   Em cada passo só entram as que estão à volta de quem passa. */
import * as T from "../vendor/tres.js";
import { MUNDO_V, MUNDO_F, FOLHA_V, FOLHA_F, FUNDO_V, FUNDO_F } from "./tinta.js";
import { acaso } from "./malha.js";
import { ESPECIES, molde, molderLeve } from "./folhagem.js";

const Q = 32, NV = 2; // lado dos quadrados onde se procuram; moldes diferentes de cada espécie, de perto
export const LEVE = 100; // até onde vai o molde leve (o dobro nas árvores altas)

/* D: { folhaC, folhaN, lista: { n, x, z, y, h, r, e }, nomes: espécies, altura } */
export function arvoredo(M, W, D) {
  const { tinta } = M, UF = { uFolhaC: { value: D.folhaC }, uFolhaN: { value: D.folhaN } }, INST = { INST: 1 }, dois = { side: T.DoubleSide };
  const mTronco = tinta(MUNDO_V, MUNDO_F, W.U2, { def: INST }), mFolha = tinta(FOLHA_V, FOLHA_F, UF, { def: INST, ...dois, alphaToCoverage: true }), mFolhaS = tinta(FOLHA_V, FOLHA_F, UF, { ...dois, alphaToCoverage: true });
  const fT = tinta(FUNDO_V, FUNDO_F, {}, { luz: false, def: INST, ...dois }), fF = tinta(FUNDO_V, FUNDO_F, { uFolhaC: UF.uFolhaC }, { luz: false, def: { INST: 1, RECORTE: 1 }, ...dois }), fFS = tinta(FUNDO_V, FUNDO_F, { uFolhaC: UF.uFolhaC }, { luz: false, def: { RECORTE: 1 }, ...dois }); for (const m of [fT, fF, fFS]) m.colorWrite = false;
  /* o que é fixo em cada árvore: rodada, larga, alta, tom, chão */
  const L = D.lista, S = new Float32Array(L.n * 8), malha = new Map(); let quantas = 0;
  for (let i = 0; i < L.n; i++) { if (L.e[i] > 127) continue; const e = ESPECIES[D.nomes[L.e[i]]], R = acaso(i * 7919 + 17), h = L.h[i] / 8 || e.alt, r = L.r[i] / 25 || e.raio * h / e.alt, g = R() * 6.283, sx = r / e.raio, q = .86 + .28 * R(); S.set([Math.cos(g) * sx, Math.sin(g) * sx, h / e.alt, q * (1 + (R() - .5) * .12), q, q * (1 + (R() - .5) * .12), D.altura(L.x[i], L.z[i]) - .04, Math.floor(R() * NV)], i * 8); const k = Math.floor(L.x[i] / Q) * 4096 + Math.floor(L.z[i] / Q); let l = malha.get(k); if (!l) malha.set(k, l = []); l.push(i); quantas++; }
  /* molhos: um por espécie, molde e serventia */
  const molhos = new Map(), formas = new Map(), forma = (e, v, leve) => { const k = e + ":" + (leve ? "l" : v); let f = formas.get(k); if (!f) { if (leve) f = [molderLeve(D.nomes[e], 1).geometria(T)]; else { const m = molde(D.nomes[e], v + 1, false); f = [m.tronco.geometria(T), m.folhas.geometria(T)]; } formas.set(k, f); } return f; };
  function molho(tipo, e, v) {
    const k = tipo + e * 4 + v; let g = molhos.get(k); if (g) return g; const leve = tipo === "l" || tipo === "s", sombra = tipo === "s" || tipo === "p", max = tipo === "l" ? 520 : tipo === "s" ? 200 : tipo === "p" ? 40 : 90, mat = new T.InstancedBufferAttribute(new Float32Array(max * 16), 16).setUsage(T.DynamicDrawUsage), tom = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage);
    const L = forma(e, v, leve).map((geo, i) => { const f = leve || i, q = sombra ? geo : geo.clone(); if (!sombra) q.setAttribute("aTom", tom); const m = new T.InstancedMesh(q, sombra ? f ? fF : fT : f ? mFolha : mTronco, 1); m.instanceMatrix = mat; m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; if (!sombra && f) m.renderOrder = 30; (sombra ? W.sombras : W.cena).add(m); return m; });
    molhos.set(k, g = { L, mat, tom, n: 0, max, tipo }); return g;
  }
  function mete(g, i) { if (g.n >= g.max) return; const e = g.mat.array, o = g.n * 16, s = i * 8, c = S[s], d = S[s + 1]; e[o] = c; e[o + 1] = 0; e[o + 2] = d; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = S[s + 2]; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = -d; e[o + 9] = 0; e[o + 10] = c; e[o + 11] = 0; e[o + 12] = L.x[i]; e[o + 13] = S[s + 6]; e[o + 14] = L.z[i]; e[o + 15] = 1; const t = g.tom.array, p = g.n * 4; t[p] = S[s + 3]; t[p + 1] = S[s + 4]; t[p + 2] = S[s + 5]; t[p + 3] = 1; g.n++; }
  const corta = { value: new T.Vector3(LEVE, 0, 0) }, dir = new T.Vector3(), ult = { x: 1e9, z: 1e9, dx: 0, dz: 0 }; let escala = 1;
  function atualiza(cam, forca, atras) {
    const px = cam.position.x, pz = cam.position.z; cam.getWorldDirection(dir); const dl = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / dl, dz = dir.z / dl; if (!forca && Math.hypot(px - ult.x, pz - ult.z) < 4 && dx * ult.dx + dz * ult.dz > .994) return; ult.x = px; ult.z = pz; ult.dx = dx; ult.dz = dz;
    const R0 = LEVE * escala, t = Math.tan(cam.fov * Math.PI / 360), ab = Math.min(1.5, Math.atan(t * Math.sqrt(1 + cam.aspect * cam.aspect)) + .16), ca = Math.cos(ab); corta.value.set(R0, px, pz); for (const g of molhos.values()) g.n = 0;
    const a = Math.floor((px - 2 * R0) / Q), b = Math.floor((px + 2 * R0) / Q), c = Math.floor((pz - 2 * R0) / Q), d = Math.floor((pz + 2 * R0) / Q);
    for (let I = a; I <= b; I++) for (let J = c; J <= d; J++) { const l = malha.get(I * 4096 + J); if (!l) continue; for (const i of l) {
      const x = L.x[i] - px, z = L.z[i] - pz, r = Math.hypot(x, z), e = L.e[i], E = ESPECIES[D.nomes[e]], alta = L.h[i] > 72; if (r > R0 * (alta ? 2 : 1)) continue; const v = S[i * 8 + 7], cr = L.r[i] / 25 + 2, ve = r < cr + 6 || x * dx + z * dz > r * ca - cr || atras && -(x * dx + z * dz) > r * .955 - cr /* o que cabe no retrovisor */;
      if (ve) mete(r < 46 * escala * (.6 + .4 * E.raio / 2.5) ? molho("c", e, v) : molho("l", e, 0), i); if (r < 30 + cr) mete(molho("p", e, v), i); if (r < 92) mete(molho("s", e, 0), i); } }
    for (const g of molhos.values()) { for (const m of g.L) m.count = g.n; if (!g.n) continue; g.mat.clearUpdateRanges(); g.mat.addUpdateRange(0, g.n * 16); g.mat.needsUpdate = true; if (g.tipo === "c" || g.tipo === "l") { g.tom.clearUpdateRanges(); g.tom.addUpdateRange(0, g.n * 4); g.tom.needsUpdate = true; } }
    for (const g of molhos.values()) if (g.tipo === "c" || g.tipo === "l") for (const m of g.L) m.visible = g.n > 0;
  }
  /* sombras: no quadro de perto o molde inteiro, no do meio o leve; no de longe servem os retratos */
  W.escolheS.push(q => { for (const g of molhos.values()) if (g.tipo === "p" || g.tipo === "s") for (const m of g.L) m.visible = g.n > 0 && (g.tipo === "p" ? q === 0 || q === 3 : q === 1); });
  return { atualiza, volta() { ult.x = 1e9; }, corta, mFolhaS, fFS, quantas, molhos, escala(v) { escala = v; ult.x = 1e9; } };
}
