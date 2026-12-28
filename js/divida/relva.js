/* Erva a sério perto de quem passa: tufos plantados aos quadrados de 3 m à volta da câmara, conforme o que há no chão. */
import * as T from "../vendor/tres.js";
import { FOLHA_F, RELVA_V } from "./tinta.js";
import { FOLHAS } from "./folhagem.js";

const Q = 3, POR = 60, RAIO = 33;
/* tufos por metro quadrado, altura mínima e máxima, quanto se levanta do chão, quanto varia com as manchas */
const PLANTA = { relva: [6.4, .07, .19, .10, .25], ilharelva: [6.4, .08, .22, .22, .25], base: [4.6, .13, .46, 0, .8], terreno: [4.2, .12, .42, .06, .8], campo: [4.8, .16, .55, .02, .7], caminho: [.5, .06, .2, 0, .9], terra: [1.1, .08, .3, .06, .9], saibro: [.35, .05, .16, .10, .9], terrac: [.8, .08, .26, 0, .9], passeio: [.05, .04, .11, .12, 1], cubo: [.08, .04, .1, .02, 1], berma: [.9, .06, .22, 0, .9] };
const mistura = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };

/* D: { folhaC, folhaN, macro, mapa, R (canto e escala dessas folhas), altura(x, z), classe(x, z), nomes } */
export function relva(M, W, D) {
  const n = 2 * Math.ceil(RAIO / Q) + 1, LUG = n * n, tot = LUG * POR, a = new Float32Array(tot * 4), b = new Float32Array(tot * 4), g = new T.InstancedBufferGeometry(), P = [], U = [], I = [];
  for (let k = 0; k < 2; k++) { const w = k * Math.PI / 2 + .3, c = Math.cos(w) / 2, s = Math.sin(w) / 2, o = k * 4; P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); U.push(0, 1, 1, 1, 1, 0, 0, 0); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("uv", new T.BufferAttribute(new Float32Array(U), 2)); g.setIndex(I);
  const A = new T.InstancedBufferAttribute(a, 4).setUsage(T.DynamicDrawUsage), B = new T.InstancedBufferAttribute(b, 4).setUsage(T.DynamicDrawUsage); g.setAttribute("aSit", A); g.setAttribute("aFei", B); g.instanceCount = tot;
  const mat = M.tinta(RELVA_V, FOLHA_F, { uFolhaC: { value: D.folhaC }, uFolhaN: { value: D.folhaN }, uMacro: { value: D.macro }, uChaoAO: { value: D.mapa }, uMacroR: { value: D.R }, uAlcance: { value: RAIO } }, { side: T.DoubleSide, alphaToCoverage: true, def: { CAMADA: FOLHAS.indexOf("erva") + ".0" } }), m = new T.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 28; W.cena.add(m);
  const tab = D.nomes.map(k => PLANTA[k]), dono = new Array(LUG).fill(""); let folga = false;
  /* devolve falso se o chão deste quadrado ainda não chegou */
  function semeia(i, j, l) {
    let s = mistura(i, j) || 1, k = l * POR * 4; const R = () => (s = Math.imul(s, 48271) >>> 0, (s >>> 8) / 16777216), fim = k + POR * 4; let ha = true;
    for (let q = 0; q < POR; q++) { const x = (i + R()) * Q, z = (j + R()) * Q, r1 = R(), r2 = R(), r3 = R(), c = D.classe(x, z); if (c < 0) { ha = false; break; } const t = tab[c]; if (!t) continue;
      const man = .5 + .5 * Math.sin(x * .31 + Math.sin(z * .23) * 2.1) * Math.sin(z * .37 + 1.3), lim = r1 * POR / (Q * Q) / (t[0] * (1 - t[4] * .6 * (1 - man))); if (lim > 1) continue; const alto = t[1] + (t[2] - t[1]) * Math.pow(r2, 1.7) * (1 - t[4] + t[4] * man * 1.5);
      a[k] = x; a[k + 1] = D.altura(x, z) + t[3] - .012; a[k + 2] = z; a[k + 3] = r3 * 6.283; b[k] = t[2] > .3 ? .42 + alto * (.5 + r1) : .5 + .35 * r1; b[k + 1] = alto; b[k + 2] = lim; b[k + 3] = t[2] > .3 && r2 > .55 ? .5 : 0; k += 4; }
    while (k < fim) { b[k] = b[k + 1] = 0; k += 4; } A.addUpdateRange(l * POR * 4, POR * 4); B.addUpdateRange(l * POR * 4, POR * 4); return ha;
  }
  let ci = 1e9, cj = 1e9; const mod = (v, q) => (v % q + q) % q;
  /* só muda o que entra na roda; por quadro no máximo uns tantos quadrados, para não dar soluços */
  function atualiza(cam, tudo) {
    const i0 = Math.floor(cam.position.x / Q), j0 = Math.floor(cam.position.z / Q), h = n >> 1; let feitos = 0; if (i0 === ci && j0 === cj && !tudo && !folga) return; let falta = false; folga = false; A.clearUpdateRanges(); B.clearUpdateRanges();
    for (let r = 0; r <= h && !falta; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di += Math.abs(dj) === r || di === r ? 1 : 2 * r || 1) { const i = i0 + di, j = j0 + dj, l = mod(j, n) * n + mod(i, n), k = i + "," + j; if (dono[l] === k) continue; if (feitos > 40 && !tudo) { falta = true; break; } if (semeia(i, j, l)) dono[l] = k; else { dono[l] = ""; folga = true; } feitos++; }
    if (feitos) { if (tudo) { A.clearUpdateRanges(); B.clearUpdateRanges(); } A.needsUpdate = B.needsUpdate = true; } if (!falta) { ci = i0; cj = j0; }
  }
  return { atualiza, m };
}
