/* Dívida — a freguesia a montar-se à volta de quem conduz: perto, o chão e as casas a sério, feitos no obreiro; ao longe, as versões leves.
   Cada bocado que chega esconde a sua versão leve no mesmo instante, por uma máscara. */
import * as T from "../vendor/tres.js";
import { geometria, Malha, MAT } from "./malha.js";
import { forma, tintasDeRua } from "./estrada.js";
import { abre, relevo, arvores, AZ, TJ, MESA } from "./terra.js";
import { arvoredo } from "./arvores.js";
import { relva } from "./relva.js";
import { terrenos, casario, retratos } from "./longe.js";
import { noite } from "./noite.js";
import { arma, estatica } from "./gente.js";

const N = 64; // lado das máscaras, em bocados
function solta() { this.array = null; }
/* depois de a placa ter os números, a página já não precisa deles */
const leve = g => { for (const k in g.attributes) { const a = g.attributes[k]; (a.data || a).onUpload(solta); } g.index.onUpload(solta); return g; };

/* D: { mapa, chao (ficheiros), tex (texturas), estatua: { J, u }, tela: tamanho do ecrã em pontos (Vector2, viva) } */
export async function cidade(M, W, D, avisa = async () => 0) {
  const P = abre(D.mapa), G = P.json("geral"), X = D.tex, altura = relevo(P.bytes("alt"), G.alt), R = new T.Vector4(G.R[0], G.R[1], 1 / (G.R[2] - G.R[0]), 1 / (G.R[3] - G.R[1])), lista = arvores(P.bytes("arv"), G.arv);
  const mascara = () => { const t = new T.DataTexture(new Uint8Array(N * N), N, N, T.RedFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }, maCasas = mascara(), maChao = mascara();

  /* ---------- Obreiro ---------- */
  const ob = new Worker(new URL("./obreiro.js", import.meta.url), { type: "module" }), chegou = []; let emVoo = 0, avaria = null, primeiro = null;
  ob.onmessage = e => { const d = e.data; if (d.t === "erro") { console.error("Dívida, obreiro:", d.pedido, d.k || "", d.x); avaria = d; } if (primeiro) { const p = primeiro; primeiro = null; if (d.t === "erro") p.nao(new Error(d.x)); else p.sim(d); return; } emVoo--; chegou.push(d); };
  ob.onerror = e => { avaria = e; if (primeiro) { primeiro.nao(e.error || new Error(e.message || "o obreiro não arrancou")); primeiro = null; } };
  const pede = (m, t = []) => new Promise((sim, nao) => { primeiro = { sim, nao }; ob.postMessage(m, t); }), mapa2 = D.mapa.slice(0);
  const O = await pede({ t: "prepara", mapa: mapa2, chao: D.chao }, [mapa2, D.chao]); await avisa(.3); const V = await pede({ t: "leves" }); await avisa(.55);

  /* ---------- Longe, e o que fica sempre ---------- */
  terrenos(M, W, { longe: O.longe, montes: O.montes, macro: X.macro, fotoMontes: X.montes, R, mascara: maChao }); casario(M, W, V.q, maCasas); if (V.marcos) W.poe(leve(geometria(T, V.marcos)), W.mMundo, W.mFundo);
  if (O.estatuas.length && D.estatua) { const m = new Malha(), v = (x, y, z) => new T.Vector3(x, y, z), J = D.estatua.J, pose = arma(J, { dir: { 5: v(.05, -1, -.2), 6: v(.42, -.75, .3), 7: v(.7, -.35, .35), 8: v(.42, .85, .02), 11: v(0, -1, -.05), 12: v(0, -1, .05), 13: v(0, -1, -.02), 14: v(0, -1, .02) } }).m; for (const o of O.estatuas) estatica(m, J, D.estatua.u, pose, { ...o, y: o.y === undefined ? altura(o.x, o.z) + .12 : o.y, nivel: 1, mat: [MAT.liso, 105, 0, 0] }); W.poe(leve(m.geometria(T)), W.mMundo, W.mFundo); }
  const TR = tintasDeRua(M, W, X.tampaC, X.tampaN, D.tela); W.poe(leve(forma(O.pinta)), TR.pinta[0], null, TR.pinta[1]); W.poe(leve(forma(O.decal)), TR.decal[0], null, TR.decal[1]);
  const AR = arvoredo(M, W, { folhaC: X.folhaC, folhaN: X.folhaN, lista, nomes: G.esp, altura }); await avisa(.7); retratos(M, W, { folhaC: X.folhaC, folhaN: X.folhaN, lista, nomes: G.esp, altura, corta: AR.corta });
  const mChao = W.tintaChao(G.classes, { macro: X.macro, mapa: X.mapa, fendas: X.fendas, R }), luzes = O.luzes.map(([x, y, z]) => ({ x, y, z })), NT = noite(M, W, luzes, altura); await avisa(.8);

  /* ---------- Perto ---------- */
  const junta = (L, m) => { L.push(m); return m; }, tira = o => { for (const m of o.L) { m.removeFromParent(); if (m.userData.sombra) m.userData.sombra.removeFromParent(); m.geometry.dispose(); } };
  const casas = { t: "tijolo", lado: TJ, dentro: 170, fora: 215, peso: 1, chaves: new Set(O.tijolos), tem: new Map(), ma: maCasas, poe(d) {
    const L = [], o = { L, g: null, gr: null, f: null }; if (d.s) { const g = leve(geometria(T, d.s)); o.g = g; o.gr = d.s.g; junta(L, W.poe(g, W.mMundo, W.mFundo)); } if (d.f) o.f = junta(L, W.poe(leve(geometria(T, d.f)), AR.mFolhaS, AR.fFS, 30)).userData.sombra; if (d.v) junta(L, W.poe(leve(forma(d.v)), TR.vidro[0], null, TR.vidro[1])); if (d.c) junta(L, W.poe(leve(forma(d.c)), TR.cabo[0], null, TR.cabo[1])); return o;
  } };
  const folhas = new Map(), chao = { t: "chao", lado: AZ, dentro: 330, fora: 400, peso: .45, chaves: new Set(O.azulejos), tem: new Map(), ma: maChao, poe(d, k) {
    const nv = d.v.byteLength / 20, F = new T.InterleavedBuffer(new Float32Array(d.v), 5), B = new T.InterleavedBuffer(new Int8Array(d.v), 20), g = new T.BufferGeometry(); g.setAttribute("position", new T.InterleavedBufferAttribute(F, 3, 0)); g.setAttribute("aCls", new T.InterleavedBufferAttribute(B, 4, 12)); g.setAttribute("normal", new T.InterleavedBufferAttribute(B, 4, 16, true)); g.setIndex(new T.BufferAttribute(d.i, 1));
    const c = d.caixa; g.boundingBox = new T.Box3(new T.Vector3(c[0], c[1], c[2]), new T.Vector3(c[3], c[4], c[5])); g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere()); folhas.set(k, d.c); return { L: [W.poe(leve(g), mChao, null, 20)], nv };
  }, larga: k => folhas.delete(k) }, rodas = [casas, chao];
  const dist = (r, ix, iz, x, z) => { const a = ix * r.lado, b = iz * r.lado, dx = Math.max(a - x, 0, x - a - r.lado), dz = Math.max(b - z, 0, z - b - r.lado); return Math.sqrt(dx * dx + dz * dz); }, par = k => { const i = k.indexOf(","); return [+k.slice(0, i), +k.slice(i + 1)]; };
  const marca = (r, ix, iz, v) => { r.ma.image.data[(iz + MESA) * N + ix + MESA] = v; r.ma.needsUpdate = true; };
  let fila = [], ox = 1e9, oz = 1e9, folga = 1;
  /* o que falta, do mais preciso para o menos; e o que já ficou para trás sai */
  function procura(x, z, fx, fz) {
    fila = []; for (const r of rodas) { const A = r.dentro * folga, B = r.fora * folga, a = Math.floor((x - A) / r.lado), b = Math.floor((x + A) / r.lado), c = Math.floor((z - A) / r.lado), d = Math.floor((z + A) / r.lado);
      for (let iz = c; iz <= d; iz++) for (let ix = a; ix <= b; ix++) { const k = ix + "," + iz; if (!r.chaves.has(k) || r.tem.has(k)) continue; const q = dist(r, ix, iz, x, z); if (q > A) continue; const vx = (ix + .5) * r.lado - x, vz = (iz + .5) * r.lado - z, l = Math.hypot(vx, vz) || 1; fila.push({ r, k, p: (q - 34 * (vx * fx + vz * fz) / l) * r.peso }); }
      for (const [k, o] of r.tem) { if (!o) continue; const [ix, iz] = par(k); if (dist(r, ix, iz, x, z) > B) { marca(r, ix, iz, 0); tira(o); r.tem.delete(k); if (r.larga) r.larga(k); } } }
    fila.sort((a, b) => b.p - a.p);
  }
  function anda(max) { while (emVoo < max && fila.length) { const { r, k } = fila.pop(); if (r.tem.has(k)) continue; r.tem.set(k, null); emVoo++; ob.postMessage({ t: r.t, k }); } }
  function assenta(n) { while (n-- > 0 && chegou.length) { const d = chegou.shift(), r = d.t === "chao" || d.pedido === "chao" ? chao : casas, [ix, iz] = par(d.k); if (d.t === "erro") { r.chaves.delete(d.k); r.tem.delete(d.k); continue; } const o = r.poe(d, d.k); o.ix = ix; o.iz = iz; r.tem.set(d.k, o); marca(r, ix, iz, 255); } }
  /* o que se desenha de cada bocado: grades e miudezas só perto; nas sombras só o que faz vulto */
  let cx = 0, cz = 0; W.escolheS.push(q => { for (const o of casas.tem.values()) { if (!o || !o.g) continue; const [a, b] = o.gr; if (q === 0 || q === 3) o.g.setDrawRange(0, a + b); else o.g.setDrawRange(a, b); if (o.f) o.f.visible = q < 2; } });
  W.escolheC.push(() => { for (const o of casas.tem.values()) { if (!o || !o.g) continue; const [a, b, c, e] = o.gr, d = dist(casas, o.ix, o.iz, cx, cz); if (d < 42 * folga) o.g.setDrawRange(0, a + b + c + e); else if (d < 96 * folga) o.g.setDrawRange(0, a + b + c); else o.g.setDrawRange(a, b + c); } });

  const classe = (x, z) => { const ix = Math.floor(x / AZ), iz = Math.floor(z / AZ), k = ix + "," + iz, c = folhas.get(k); return c ? c[Math.floor((z - iz * AZ) * 2) * 256 + Math.floor((x - ix * AZ) * 2)] : chao.chaves.has(k) ? -1 : 255; };
  const RV = relva(M, W, { folhaC: X.folhaC, folhaN: X.folhaN, macro: X.macro, mapa: X.mapa, R, altura, classe, nomes: G.classes }), frente = new T.Vector3();
  /* em cada quadro: no máximo um bocado novo, para a imagem não dar soluços */
  let comTras = false;
  function atualiza(cam, noiteLigada = 0, tudo = false, atras = false) {
    cx = cam.position.x; cz = cam.position.z; cam.getWorldDirection(frente); if (tudo || Math.hypot(cx - ox, cz - oz) > 6 || !fila.length && emVoo === 0) { if (tudo || Math.hypot(cx - ox, cz - oz) > 3) { ox = cx; oz = cz; procura(cx, cz, frente.x, frente.z); } } assenta(1); anda(2); if (atras !== comTras) { comTras = atras; AR.volta(); } AR.atualiza(cam, tudo, atras); RV.atualiza(cam, tudo); NT.atualiza(cam, noiteLigada);
  }
  /* antes de começar (ou depois de um salto): espera pelo que está à vista */
  async function espera(x, z, h, avisa = async () => 0, raio = 130) {
    procura(x, z, Math.cos(h), Math.sin(h)); ox = x; oz = z; const falta = () => { let n = 0; for (const r of rodas) for (const [k, o] of r.tem) if (!o) { const [ix, iz] = par(k); if (dist(r, ix, iz, x, z) < raio * (r === chao ? 1.5 : 1)) n++; } for (const f of fila) { const [ix, iz] = par(f.k); if (dist(f.r, ix, iz, x, z) < raio * (f.r === chao ? 1.5 : 1)) n++; } return n; }, tot = falta() || 1, t0 = performance.now();
    for (;;) { assenta(99); anda(4); const n = falta(); await avisa(1 - n / tot); if (!n || avaria && avaria.message) break; if (performance.now() - t0 > 60000) throw new Error("a freguesia demorou demasiado a montar"); await new Promise(r => setTimeout(r, 8)); }
  }
  return { G, altura, classe, luzes, carros: O.carros, AR, RV, NT, casas, chao, atualiza, espera, folga(v) { folga = v; ox = 1e9; AR.escala(v < .8 ? .8 : 1); }, conta: () => ({ casas: [...casas.tem.values()].filter(Boolean).length, chao: [...chao.tem.values()].filter(Boolean).length, fila: fila.length, emVoo }), larga() { ob.terminate(); } };
}
