/* Dívida — as texturas: abre os pacotes de imagens e passa-os à placa gráfica, camada a camada, sem nunca as ter todas abertas ao mesmo tempo. */
import * as T from "../vendor/tres.js";
import { interiores } from "./montras.js";
import { letreiros } from "./estrada.js";
import { FOLHAS } from "./folhagem.js";
import { MATERIAIS } from "./malha.js";
import { abre } from "./terra.js";

const imagem = (u, tipo = "image/webp") => createImageBitmap(new Blob([u], { type: tipo }), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
const folhaDe = (l, a) => { const c = document.createElement("canvas"); c.width = l; c.height = a; return c.getContext("2d", { willReadFrequently: true }); };
const pontos = (x, im) => { x.globalCompositeOperation = "copy"; x.drawImage(im, 0, 0); im.close(); return x.getImageData(0, 0, x.canvas.width, x.canvas.height).data; };

/* Uma pilha de camadas do mesmo tamanho. alfa: a transparência vem numa imagem à parte (junta, o canvas estragava a cor por baixo dela). */
async function pilha(M, P, nomes, suf, { srgb = false, alfa = false, lado = 512, aniso = 8, avisa = () => 0 } = {}) {
  const { r, gl } = M, t = new T.DataArrayTexture(null, lado, lado, nomes.length); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.source.dataReady = false; t.needsUpdate = true; r.initTexture(t);
  const g = r.properties.get(t).__webglTexture, liga = () => { r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D_ARRAY, g); for (const k of ["UNPACK_FLIP_Y_WEBGL", "UNPACK_PREMULTIPLY_ALPHA_WEBGL"]) gl.pixelStorei(gl[k], false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }, x = alfa ? folhaDe(lado, lado) : null;
  for (let i = 0; i < nomes.length; i += 5) {
    const L = await Promise.all(nomes.slice(i, i + 5).map(async n => [await imagem(P.bytes(`${n}-${suf}`)), alfa ? await imagem(P.bytes(n + "-a")) : null])); liga();
    L.forEach(([c, a], j) => { if (!a) { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i + j, lado, lado, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); c.close(); return; } const d = pontos(x, c), e = pontos(x, a); for (let q = 0; q < d.length; q += 4) d[q + 3] = e[q]; gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i + j, lado, lado, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer)); });
    await avisa(L.length);
  }
  liga(); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); return t;
}
function foto(im, { srgb = false, repete = false, aniso = 4, formato } = {}) { const t = new T.Texture(im); t.flipY = false; if (srgb) t.colorSpace = T.SRGBColorSpace; if (formato) t.format = formato; if (repete) t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; if (im.close) im.close(); }; return t; }
/* cor e transparência juntas, para uma folha solta */
async function comAlfa(P, n, o) { const [c, a] = await Promise.all([imagem(P.bytes(n + "-c")), imagem(P.bytes(n + "-a"))]), x = folhaDe(c.width, c.height), w = c.width, h = c.height, d = pontos(x, c), e = pontos(x, a); for (let q = 0; q < d.length; q += 4) d[q + 3] = e[q]; const t = new T.DataTexture(new Uint8Array(d.buffer), w, h, T.RGBAFormat, T.UnsignedByteType); t.wrapS = t.wrapT = o.repete ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = o.aniso || 4; t.needsUpdate = true; return t; }

/* Um céu: a cúpula que se vê, o céu desfocado que ilumina (guardado com expoente à parte) e as contas da luz. */
export async function ceu(buf) {
  const P = abre(buf), c = P.json("info"), [a, e, k] = await Promise.all([imagem(P.bytes("atlas"), "image/png"), imagem(P.bytes("exp"), "image/png"), imagem(P.bytes("cupula"), "image/jpeg")]), w = a.width, h = a.height, x = folhaDe(w, h), A = pontos(x, a), E = pontos(x, e), H = new Uint16Array(w * h * 4);
  for (let i = 0; i < H.length; i += 4) { const f = 2 ** (E[i] - 128) / 255; for (let j = 0; j < 3; j++) H[i + j] = T.DataUtils.toHalfFloat(A[i + j] * f); H[i + 3] = 15360; }
  const t = new T.DataTexture(H, w, h, T.RGBAFormat, T.HalfFloatType); t.wrapS = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; c.atlas = t; const u = foto(k); u.wrapS = T.RepeatWrapping; u.minFilter = T.LinearFilter; u.generateMipmaps = false; c.cupula = u; c.larga = () => { t.dispose(); u.dispose(); }; return c;
}

/* Tudo o que o mundo precisa. B: { materiais, ramos, folhas, geralCor, geralMapa, montes } (ficheiros já lidos); avisa(parte): quanto já se fez. */
export async function texturas(M, B, avisa = async () => 0) {
  const PM = abre(B.materiais), PR = abre(B.ramos), PF = abre(B.folhas), tot = MATERIAIS.length * 2 + FOLHAS.length * 2 + 6; let n = 0; const mais = async k => { n += k; await avisa(Math.min(1, n / tot)); }, D = {};
  D.cor = await pilha(M, PM, MATERIAIS, "c", { srgb: true, avisa: mais }); D.nor = await pilha(M, PM, MATERIAIS, "n", { avisa: mais }); D.camadas = PM.json("info").camadas;
  D.folhaC = await pilha(M, PR, FOLHAS, "c", { alfa: true, aniso: 4, avisa: mais }); D.folhaN = await pilha(M, PR, FOLHAS, "n", { aniso: 4, avisa: mais });
  D.fendas = await comAlfa(PF, "fendas", { repete: true, aniso: 8 }); D.tampaC = await comAlfa(PF, "tampas", {}); D.tampaN = foto(await imagem(PF.bytes("tampas-n"))); await mais(3);
  const [gc, gm, mc] = await Promise.all([B.geralCor, B.geralMapa, B.montes].map(b => imagem(b, "image/jpeg"))); D.macro = foto(gc, { srgb: true }); D.mapa = foto(gm, { formato: T.RGFormat }); D.montes = foto(mc, { srgb: true });
  D.letreiros = letreiros(2048); const i = new T.CanvasTexture(interiores()); i.premultiplyAlpha = true; i.anisotropy = 4; i.generateMipmaps = true; i.minFilter = T.LinearMipmapLinearFilter; D.interiores = i; await mais(3); return D;
}
