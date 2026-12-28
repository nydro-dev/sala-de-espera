/* Dívida — a noite na rua: os candeeiros mais perto iluminam a sério; os de longe deixam a poça de luz desenhada no chão; todos têm o clarão à volta da lâmpada. */
import * as T from "../vendor/tres.js";
import { CLARAO_V, CLARAO_F } from "./tinta.js";

/* lamp: [{ x, y, z }] à altura da lâmpada; chao(x, z): altura do chão */
export function noite(M, W, lamp, chao, { cor = [1, .79, .54], forca = 420, alcance = 30, quantas = 12 } = {}) {
  const U = M.U, n = lamp.length, g = new T.InstancedBufferGeometry(), q = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), aL = new Float32Array(n * 8), aC = new Float32Array(n * 8);
  lamp.forEach((l, i) => { const y = chao(l.x, l.z), h = l.y - y; aL.set([l.x, l.y - .04, l.z, 1.5], i * 4); aC.set([...cor, 0], i * 4); aL.set([l.x, y + .05, l.z, alcance * .62], (n + i) * 4); aC.set([...cor.map(c => c * forca), h], (n + i) * 4); });
  g.setAttribute("position", new T.BufferAttribute(q, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("aL", new T.InstancedBufferAttribute(aL, 4)); g.setAttribute("aC", new T.InstancedBufferAttribute(aC, 4)); g.instanceCount = n * 2; g.boundingSphere = new T.Sphere(new T.Vector3(), 1e6);
  const u = { uPerto: { value: new T.Vector4(0, 0, 0, 60) }, uAlc: { value: alcance } }, m = new T.Mesh(g, M.tinta(CLARAO_V, CLARAO_F, u, { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 56; m.visible = false; W.cena.add(m);
  const d = new Float32Array(n), foco = new T.Vector3(), f = new T.Vector3(); let ord = [], ox = 1e9, oz = 1e9;
  return {
    m, forca,
    /* cam: de onde se vê; liga: 0 de dia, 1 de noite. O foco fica um pouco à frente de quem olha. */
    atualiza(cam, liga) {
      m.visible = liga > 0; if (!liga) { U.uNPontos.value = 0; return; }
      cam.getWorldDirection(f); foco.set(cam.position.x + f.x * 22, 0, cam.position.z + f.z * 22); /* as que podem contar só se procuram de vez em quando */
      if (Math.hypot(foco.x - ox, foco.z - oz) > 12) { ox = foco.x; oz = foco.z; ord = []; for (let i = 0; i < n; i++) if (Math.hypot(lamp[i].x - ox, lamp[i].z - oz) < 125) ord.push(i); }
      for (const i of ord) d[i] = Math.hypot(lamp[i].x - foco.x, lamp[i].z - foco.z); ord.sort((a, b) => d[a] - d[b]); const N = ord.length; if (!N) { U.uNPontos.value = 0; u.uPerto.value.set(foco.x, 0, foco.z, 95); return; }
      const k = Math.min(quantas, N), R = Math.min(k < N ? d[ord[k]] : 1e3, 95); u.uPerto.value.set(foco.x, 0, foco.z, R); let c = 0;
      for (let i = 0; i < k; i++) { const l = lamp[ord[i]], t = Math.min(1, Math.max(0, (d[ord[i]] / R - .72) / .28)), p = 1 - t * t * (3 - 2 * t); if (p < .01) continue; U.uPontos.value[c * 2].set(l.x, l.y - .1, l.z, alcance); U.uPontos.value[c * 2 + 1].set(cor[0] * forca * p * liga, cor[1] * forca * p * liga, cor[2] * forca * p * liga, 1); c++; }
      U.uNPontos.value = c;
    }
  };
}
/* Os faróis de quem conduz: x, y, z e rumo h do carro */
export function farois(M, c, liga, forca = 150) { const F = M.U.uFarol.value, a = Math.cos(c.h), b = Math.sin(c.h); F[0].set(c.x + a * 1.78, c.y + .66, c.z + b * 1.78, 90); const i = c.pica || 0; F[1].set(a * Math.cos(i), Math.sin(i) - .035, b * Math.cos(i), liga ? 1 : 0); F[2].set(1 * forca, .90 * forca, .72 * forca, 0); }
