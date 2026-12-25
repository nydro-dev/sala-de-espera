/* Fuga do hospital — as peças: juntam-se formas simples numa só malha, com a cor em cada ponto, para o hospital inteiro se desenhar de uma vez.
   tipo diz ao desenho (cena.js) o que cada peça é: 0 pintada, 1 chão, 2 parede de azulejo, 3 com luz própria, 4 cimo das paredes. */
import * as T from "../vendor/three.js";

export const hex = c => typeof c === "string" ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255) : c;
const M = new T.Matrix4(), O = new T.Object3D();
/* Lugar e jeito de uma peça: x, y, z, voltas em cada eixo e tamanho. */
export const em = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.set(sx, sy, sz); O.updateMatrix(); return O.matrix.clone(); };

export function obra() {
  const P = [], N = [], C = [], K = [], I = [];
  const eu = {
    poe(g, m, cor, tipo = 0) {
      const p = g.attributes.position.array, n = g.attributes.normal.array, b = P.length / 3, e = (m || M).elements, q = hex(cor);
      /* as normais só ficam certas com tamanhos iguais nos três eixos ou quase: chega para isto */
      const s0 = Math.hypot(e[0], e[1], e[2]) || 1, s1 = Math.hypot(e[4], e[5], e[6]) || 1, s2 = Math.hypot(e[8], e[9], e[10]) || 1;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2], a = n[i] / s0 / s0, d = n[i + 1] / s1 / s1, f = n[i + 2] / s2 / s2;
        P.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
        const u = e[0] * a + e[4] * d + e[8] * f, v = e[1] * a + e[5] * d + e[9] * f, w = e[2] * a + e[6] * d + e[10] * f, l = Math.hypot(u, v, w) || 1; N.push(u / l, v / l, w / l); C.push(q[0], q[1], q[2]); K.push(tipo);
      }
      if (g.index) for (const i of g.index.array) I.push(b + i); else for (let i = 0; i < p.length / 3; i++) I.push(b + i); return eu;
    },
    /* Quatro cantos, no sentido contrário ao dos ponteiros do relógio, vistos do lado da normal. */
    face(a, b, c, d, n, cor, tipo = 0) { const k = P.length / 3, q = hex(cor); for (const v of [a, b, c, d]) { P.push(...v); N.push(...n); C.push(...q); K.push(tipo); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); return eu; },
    caixa(w, h, d, m, cor, r = .03, tipo = 0) { return eu.poe(redonda(w, h, d, r), m, cor, tipo); },
    bola(r, m, cor, n = 12, tipo = 0) { return eu.poe(esfera(n), m.clone().scale(new T.Vector3(r, r, r)), cor, tipo); },
    tubo(a, b, h, m, cor, n = 12, tipo = 0) { return eu.poe(new T.CylinderGeometry(a, b, h, n), m, cor, tipo); },
    malha() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute("cor", new T.BufferAttribute(new Float32Array(C), 3)); g.setAttribute("tipo", new T.BufferAttribute(new Float32Array(K), 1)); g.setIndex(new T.BufferAttribute(new Uint32Array(I), 1)); return g; }
  };
  return eu;
}
const esferas = {}, esfera = n => esferas[n] || (esferas[n] = new T.SphereGeometry(1, n, Math.max(6, n * .7 | 0)));
/* Caixa de arestas boleadas: a luz apanha-lhes o canto e deixam de parecer cubos. */
const caixas = {};
function redonda(w, h, d, r) {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01); const k = [w, h, d, r].map(v => v.toFixed(3)).join(); if (caixas[k]) return caixas[k];
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position.array, n = g.attributes.normal.array, L = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.length; i += 3) { const v = [0, 1, 2].map(j => { const s = Math.round((p[i + j] + .5) * 3); return s === 0 ? -L[j] : s === 3 ? L[j] : (s === 1 ? -1 : 1) * (L[j] - r); }), a = v.map((x, j) => Math.max(-L[j] + r, Math.min(L[j] - r, x))), q = v.map((x, j) => x - a[j]), l = Math.hypot(...q) || 1; for (let j = 0; j < 3; j++) { p[i + j] = a[j] + q[j] / l * r; n[i + j] = q[j] / l; } }
  return caixas[k] = g;
}
