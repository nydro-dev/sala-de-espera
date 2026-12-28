/* Dívida — a base do mundo: a cena que se vê, a cena que faz sombra, as tintas das paredes e do chão, e a luz de cada hora. */
import * as T from "../vendor/tres.js";
import { MUNDO_V, MUNDO_F, CHAO_V, CHAO_F, FUNDO_V, FUNDO_F } from "./tinta.js";
import { MATERIAIS, MAT } from "./malha.js";

/* Que material cobre cada classe de chão: camada e metros por repetição, segunda camada, cor (linear), quanto manda a fotografia aérea, aspereza, relevo, mistura da segunda, género. */
export const CHAO = {
  asf: ["asfalto", 4, "asfaltovelho", 4.3, [.112, .110, .107], .12, 1, 1.1, .34, 2], asf2: ["asfalto", 4, "asfaltovelho", 4.3, [.135, .132, .127], .15, 1, 1.1, .5, 2],
  cubo: ["cubos", 1.6, "cubos", 1.6, [.235, .225, .205], .3, 1, 1.2, 0, 3], base: ["relva", 2.2, "campo", 2.8, [.1, .1, .05], 1, 1, 1, .3, 1], caminho: ["saibro", 2.4, "gravilha", 2, [.32, .26, .18], .75, 1, 1, .4, 0], campo: ["relva", 2.2, "campo", 2.4, [.1, .1, .05], 1, 1, 1, .4, 1],
  pav: ["pave", 2, "pave", 2, [.31, .165, .125], .18, 1, 1, 0, 3], passeio: ["lajes", 2.4, "lajes", 2.4, [.34, .325, .295], .25, 1, 1, 0, 3], calc: ["calcada", 2, "calcada", 2, [.47, .445, .40], .3, 1.1, .8, 0, 3], laje: ["cimento", 3, "cimento", 3, [.40, .385, .36], .3, 1.2, 1, 0, 3], laje2: ["betao", 3, "cimento", 3, [.33, .32, .295], .35, 1, 1, .3, 3], lioz: ["lajes", 2.4, "lajes", 2.4, [.55, .50, .42], .2, .8, .6, 0, 3],
  relva: ["relva", 2.2, "campo", 2.4, [.09, .10, .04], .9, 1, 1, .3, 1], saibro: ["saibro", 2.4, "gravilha", 2, [.46, .35, .21], .55, 1, 1, .25, 0], terra: ["terra", 2.4, "saibro", 2.4, [.36, .27, .17], .85, 1.2, 1, .4, 0], terreno: ["relva", 2.2, "campo", 2.8, [.1, .1, .05], 1, 1, 1, .3, 1],
  rec1: ["cimento", 3, "cimento", 3, [.22, .38, .27], .4, 1.3, .6, 0, 0], rec2: ["cimento", 3, "cimento", 3, [.32, .34, .46], .4, 1.3, .6, 0, 0], ilha: ["granito", 1, "granito", 1, [.62, .60, .55], .1, 1, 1, 0, 3], ilharelva: ["relva", 2.2, "campo", 2.4, [.06, .11, .03], .4, 1, 1, .1, 1], lancil: ["granito", 1, "granito", 1, [.40, .385, .355], .1, 1, 1, 0, 3], terrac: ["saibro", 2.4, "terra", 2.4, [.4, .32, .2], .8, 1, 1, .4, 0],
  valeta: ["betao", 3, "cimento", 3, [.27, .262, .24], .3, 1, 1, .3, 3], berma: ["gravilha", 2, "saibro", 2.4, [.27, .235, .18], .6, 1, 1, .45, 0], sintet: ["relva", 1.1, "relva", 1.1, [.030, .055, .030], .7, .9, .25, 0, 5], agua: ["cimento", 3, "cimento", 3, [.020, .028, .020], 0, 1, 0, 0, 4], piso: ["cimento", 3, "cimento", 3, [.3, .3, .3], .92, 1.2, .4, 0, 0]
};

export function mundo(M, D) {
  const { U, tinta } = M, cena = new T.Scene(), sombras = new T.Scene(), U2 = { uCorA: { value: D.cor }, uNorA: { value: D.nor }, uMat: { value: MATERIAIS.map(n => { const c = D.camadas[n]; return new T.Vector4(1 / c.m, 1, c.nz > .15 ? .9 : 1.15, .04); }) } };
  while (U2.uMat.value.length < 32) U2.uMat.value.push(new T.Vector4(1, 1, 1, .04));
  U2.uLetreiros = { value: D.letreiros }; U2.uInteriores = { value: D.interiores };
  const mMundo = tinta(MUNDO_V, MUNDO_F, U2), mFundo = tinta(FUNDO_V, FUNDO_F, {}, { luz: false, side: T.DoubleSide }); mFundo.colorWrite = false; cena.matrixAutoUpdate = sombras.matrixAutoUpdate = false;
  /* quem quiser escolher o que entra em cada passagem inscreve-se aqui: sombras (0 a 2 do sol, 3 dos faróis) e imagem */
  const escolheS = [], escolheC = []; sombras.userData.escolhe = (q, c) => { for (const f of escolheS) f(q, c); }; cena.userData.escolhe = c => { for (const f of escolheC) f(c); };
  const poe = (g, mat, fundo = null, ordem = 0) => { const m = new T.Mesh(g, mat); m.matrixAutoUpdate = false; m.renderOrder = ordem; cena.add(m); if (fundo) { const s = new T.Mesh(g, fundo); s.matrixAutoUpdate = false; sombras.add(s); m.userData.sombra = s; } return m; };

  /* a tinta do chão: classes (nomes por ordem), a fotografia aérea, a folha da luz e dos pátios, as fendas do alcatrão */
  function tintaChao(nomes, { macro, mapa, fendas, R }) {
    const vec = []; for (const n of nomes) { const [a, ea, b, eb, cor, foto, rug, rel, mis, gen] = CHAO[n]; vec.push(new T.Vector4(MAT[a], ea, MAT[b], eb), new T.Vector4(...cor, foto), new T.Vector4(rug, rel, mis, gen)); } while (vec.length < 96) vec.push(new T.Vector4());
    return tinta(CHAO_V, CHAO_F, { uCorA: U2.uCorA, uNorA: U2.uNorA, uChao: { value: vec }, uMacro: { value: macro }, uChaoAO: { value: mapa }, uFendas: { value: fendas }, uMacroR: { value: R } });
  }
  /* a hora: posição e cor do sol, luz do céu, reflexos, neblina */
  function luz(c, o = {}) {
    const a = c.az * Math.PI / 180, e = c.el * Math.PI / 180, k = o.sol || 1; U.uSol.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); U.uSolCor.value.set(c.sol[0] * k, c.sol[1] * k, c.sol[2] * k); c.sh.forEach((v, i) => U.uSH.value[i].set(v[0], v[1], v[2])); U.uAtlas.value = c.atlas; U.uCupula.value = c.cupula; U.uCupulaK.value.set(c.escala, o.disco === undefined ? 1 : o.disco); U.uNoite.value = o.noite || 0; if (o.nevoa) U.uNevoa.value.set(...o.nevoa);
  }
  return { cena, sombras, U2, mMundo, mFundo, poe, tintaChao, luz, escolheS, escolheC };
}
