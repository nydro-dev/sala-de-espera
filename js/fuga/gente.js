/* Fuga do hospital — as pessoas: quem foge, quem está de serviço e a Dona Amélia da limpeza. São bonecos de cabeça grande, para se lerem bem vistos de cima.
   O corpo é uma malha e cada braço e cada perna outra; quem os mexe é move(), com a distância andada, para os pés não patinarem. */
import * as T from "../vendor/three.js";
import { obra, em } from "./obra.js";

const PELES = ["#E8B58F", "#C98A5E", "#8A5A3C", "#F0C6A4"], TAU = Math.PI * 2;
const ROUPA = {
  eu: { tronco: "#D2432E", mangas: "#D2432E", calcas: "#22335F", sapatos: "#F6F4EC", cabelo: "#3a2416", pele: 0, capuz: true },
  enfermagem: { tronco: "#1f9a92", mangas: "#1f9a92", calcas: "#1b857e", sapatos: "#F6F4EC", cabelo: "#2a1a12", pele: 1, carrapito: true, cracha: true },
  seguranca: { tronco: "#22335F", mangas: "#22335F", calcas: "#1a2542", sapatos: "#10131c", cabelo: "#1d1410", pele: 2, bone: true, lanterna: true, cinto: true },
  medico: { tronco: "#F2F5FA", mangas: "#F2F5FA", calcas: "#44516B", sapatos: "#3a2416", cabelo: "#8a8f98", pele: 3, bata: true },
  disfarce: { tronco: "#F2F5FA", mangas: "#F2F5FA", calcas: "#22335F", sapatos: "#F6F4EC", cabelo: "#3a2416", pele: 0, capuz: true, corCapuz: "#D2432E", bata: true }, /* quem foge, de bata branca vestida */
  limpeza: { tronco: "#7a4b9a", mangas: "#7a4b9a", calcas: "#4d3165", sapatos: "#F6F4EC", cabelo: "#c9cbd2", pele: 0, carrapito: true, avental: true }
};
/* Olha para +x. Os pés ficam em y = 0. */
export function pessoa(tipo, mat, vulto, quem = 0) {
  const R = Object.assign({}, ROUPA[tipo]), g = new T.Group(), b = obra(), pele = PELES[(R.pele + quem) % PELES.length]; if (quem && !R.capuz) R.cabelo = ["#2a1a12", "#6b3d1c", "#c9a15a", "#1d1410"][quem % 4];
  const perfil = [[0, 0], [.17, .01], [.2, .1], [.19, .28], [.16, .42], [.09, .5], [0, .52]].map(([x, y]) => new T.Vector2(x, y)), tronco = new T.LatheGeometry(perfil, 14);
  b.poe(tronco, em(0, .42, 0, 0, 0, 0, .86, 1, 1.12), R.tronco); if (R.bata || R.avental) b.poe(new T.CylinderGeometry(.19, .24, .3, 14), em(0, .42, 0, 0, 0, 0, .9, 1, 1.1), R.bata ? R.tronco : "#e9e2f2");
  if (R.cinto) b.tubo(.185, .185, .05, em(0, .52, 0, 0, 0, 0, .9, 1, 1.12), "#0d1120", 14); if (R.cracha) b.caixa(.02, .09, .07, em(.165, .74, .07), "#F6F4EC", .008);
  b.tubo(.06, .07, .1, em(0, .95, 0), pele, 10); b.bola(.215, em(0, 1.15, 0), pele, 18);
  for (const s of [-1, 1]) { b.bola(.024, em(.198, 1.165, .075 * s), "#1a1420", 8); b.bola(.032, em(0, 1.14, .212 * s), pele, 8); } b.bola(.026, em(.218, 1.12, 0), pele, 8);
  if (R.capuz) { b.poe(new T.SphereGeometry(.245, 18, 12, 0, TAU, 0, 1.75), em(-.035, 1.165, 0, 0, 0, .42), R.corCapuz || R.tronco); b.bola(.12, em(.05, 1.29, 0, 0, 0, 0, 1, .5, 1.3), R.cabelo, 10); b.caixa(.15, .3, .27, em(-.22, .72, 0), "#E9AE2B", .05); b.caixa(.04, .12, .2, em(-.3, .66, 0), "#b57f10", .02); }
  else { b.poe(new T.SphereGeometry(.232, 18, 12, 0, TAU, 0, 1.6), em(-.03, 1.17, 0, 0, 0, .38), R.cabelo); if (R.carrapito) b.bola(.095, em(-.19, 1.3, 0), R.cabelo, 10); if (R.bone) { b.tubo(.235, .24, .1, em(-.01, 1.3, 0), "#1a2542", 18); b.tubo(.245, .235, .03, em(-.01, 1.355, 0), "#22335F", 18); b.caixa(.17, .025, .3, em(.25, 1.265, 0, 0, 0, -.12), "#0d1120", .012); b.caixa(.02, .06, .07, em(.226, 1.315, 0), "#E9AE2B", .008); } }
  const membro = f => { const o = obra(); f(o); return o.malha(); };
  const perna = membro(o => { o.tubo(.082, .066, .36, em(0, -.2, 0), R.calcas, 10); o.caixa(.21, .09, .12, em(.035, -.415, 0), R.sapatos, .04); });
  const braco = membro(o => { o.bola(.078, em(0, 0, 0), R.mangas, 10); o.tubo(.07, .055, .27, em(0, -.14, 0), R.mangas, 10); o.bola(.058, em(0, -.3, 0), pele, 10); }), bracoL = R.lanterna && membro(o => { o.bola(.078, em(0, 0, 0), R.mangas, 10); o.tubo(.07, .055, .27, em(0, -.14, 0), R.mangas, 10); o.bola(.058, em(0, -.3, 0), pele, 10); o.tubo(.03, .03, .2, em(0, -.4, 0), "#11151f", 10); o.tubo(.055, .035, .07, em(0, -.52, 0), "#11151f", 12); o.tubo(.046, .046, .012, em(0, -.558, 0), "#fff6cf", 12, 3); });
  const corpo = new T.Group(), partes = {}, malhas = [], junta = (nome, geo, x, y, z, pai) => { const s = new T.Group(); s.position.set(x, y, z); const m = new T.Mesh(geo, mat); m.renderOrder = 6; s.add(m); malhas.push(m); if (vulto) { const v = new T.Mesh(geo, vulto); v.renderOrder = 5; s.add(v); malhas.push(v); } pai.add(s); partes[nome] = s; return s; };
  g.add(corpo); junta("tronco", b.malha(), 0, 0, 0, corpo); junta("pe", perna, 0, .46, .095, g); junta("pd", perna, 0, .46, -.095, g); junta("be", braco, 0, .84, .235, corpo); junta("bd", bracoL || braco, 0, .84, -.235, corpo); malhas.forEach(m => { m.frustumCulled = false; });
  const est = { baixo: 0, corre: 0, anda: 0, cai: 0, festa: 0, senta: 0 }; let t = Math.random() * 9;
  /* v: velocidade; passo: metros andados; o: { agacha, corre, cai, festa, empurra, desliza } */
  function move(dt, v, passo, o = {}) {
    t += dt; const k = (n, x, r = 10) => { est[n] += (x - est[n]) * (1 - Math.exp(-dt * r)); return est[n]; }, a = k("anda", Math.min(1, v / 1.1)), c = k("corre", o.corre ? 1 : 0), d = k("baixo", o.agacha ? 1 : 0), q = k("cai", o.cai ? 1 : 0, o.cai ? 9 : 5), f = k("festa", o.festa ? 1 : 0), z = k("mola", o.desliza || 0) || 0, e = k("senta", o.dorme ? 1 : 0, 5);
    const w = passo * Math.PI / (.42 + .3 * c), s = Math.sin(w) * a * (1 - z), am = .55 + .55 * c, alt = Math.abs(Math.cos(w)) * a * (.025 + .05 * c) * (1 - z);
    partes.pe.rotation.z = s * am - d * .25 * (1 - a) + z * .5; partes.pd.rotation.z = -s * am + d * .25 * (1 - a) - z * .35; corpo.position.y = alt - d * .07 + Math.sin(t * 2.2) * .006; corpo.rotation.z = -d * .2 - c * .2 + z * .3; corpo.rotation.x = Math.sin(w) * .05 * a;
    partes.be.rotation.z = -s * am * 1.1 + c * .5 + f * 2.7; partes.bd.rotation.z = R.lanterna ? 1.25 + s * .08 : s * am * 1.1 + c * .5 + f * 2.7; partes.be.rotation.x = -.12 - f * .35 - z * 1.1 - q * 1.2; partes.bd.rotation.x = R.lanterna ? 0 : .12 + f * .35 + z * 1.1 + q * 1.2;
    if (o.empurra) { partes.be.rotation.z = partes.bd.rotation.z = 1.15; } if (o.caca) { partes.be.rotation.z = 1.5 + s * .2; if (!R.lanterna) partes.bd.rotation.z = 1.5 - s * .2; }
    if (e > .01) { partes.pe.rotation.z += e * 1.35; partes.pd.rotation.z += e * 1.35; corpo.rotation.z += e * (-.3 + Math.sin(t * 1.5) * .05); partes.be.rotation.z += e * .7; partes.bd.rotation.z += e * (R.lanterna ? -.6 : .7); } /* a dormir sentado, a cabecear */
    g.rotation.z = q * 1.45; g.position.y = e * .02 + q * .16 + f * Math.abs(Math.sin(t * 9)) * .14;
  }
  est.mola = 0; return { g, move, partes, fora() { malhas.forEach(m => m.geometry.dispose()); } };
}
/* O carro da limpeza, com o balde, a esfregona e a placa do chão molhado; e o carro da roupa, onde se cabe lá dentro. */
export function carroLimpeza() {
  const o = obra(); o.caixa(.95, .1, .56, em(0, .2, 0), "#d9dde6", .04); for (const x of [-.36, .36]) for (const z of [-.2, .2]) o.tubo(.075, .075, .05, em(x, .08, z, Math.PI / 2), "#1a2030", 12);
  o.caixa(.42, .62, .5, em(-.2, .56, 0), "#1E4FA3", .06); o.caixa(.36, .05, .44, em(-.2, .89, 0), "#5d8bdc", .02); o.tubo(.2, .16, .3, em(.24, .4, 0), "#E9AE2B", 16); o.tubo(.17, .17, .02, em(.24, .54, 0), "#a9cdf5", 16); o.tubo(.018, .018, 1.15, em(.3, .95, .1, .1, 0, -.12), "#b98a4e", 8); o.tubo(.03, .1, .2, em(.24, .46, .05), "#eceff5", 10);
  for (const [x, c] of [[-.3, "#C2452D"], [-.18, "#2f8a63"], [-.06, "#eceff5"]]) { o.tubo(.045, .05, .18, em(x, 1, .08), c, 10); o.tubo(.015, .02, .07, em(x, 1.12, .08), "#22335F", 8); } o.caixa(.04, .4, .28, em(-.43, .62, 0), "#E9AE2B", .015); return o.malha();
}
export function carroRoupa(cheio) {
  const o = obra(), c = "#c7d3e6"; for (const x of [-.36, .36]) for (const z of [-.24, .24]) o.tubo(.07, .07, .05, em(x, .07, z, Math.PI / 2), "#1a2030", 12); o.caixa(1, .06, .72, em(0, .17, 0), "#7f8ba5", .02);
  for (const s of [-1, 1]) { o.caixa(1, .62, .05, em(0, .5, .335 * s), c, .02); o.caixa(.05, .62, .7, em(.475 * s, .5, 0), c, .02); o.caixa(1.04, .05, .07, em(0, .82, .335 * s), "#1E4FA3", .02); o.caixa(.07, .05, .74, em(.485 * s, .82, 0), "#1E4FA3", .02); }
  const y = cheio ? .8 : .7; for (const [x, z, r, q] of [[-.22, -.1, .24, "#f4f7fc"], [.15, .1, .26, "#e2e9f5"], [.24, -.14, .2, "#cfe0f7"], [-.12, .16, .21, "#eef2f9"], [0, -.04, .22, "#ffffff"]]) o.bola(r, em(x, y, z, 0, x * 4, z * 3, 1, .55, 1), q, 10); return o.malha();
}

/* Os brinquedos que apitam, a bata no cabide e a cabina do elevador. */
export function brinquedo(k) {
  const o = obra(); if (k === 0) { o.bola(.17, em(0, .13, 0, 0, 0, 0, 1.15, .75, .9), "#FFD34D", 14); o.bola(.115, em(.12, .3, 0), "#FFD34D", 12); o.caixa(.09, .035, .1, em(.24, .285, 0), "#E8782B", .015); for (const s of [-1, 1]) { o.bola(.02, em(.2, .335, .055 * s), "#141c33", 8); o.bola(.08, em(-.02, .16, .13 * s, 0, 0, 0, 1.2, .7, .4), "#f2b92f", 8); } }
  else if (k === 1) { o.bola(.17, em(0, .17, 0), "#E5484D", 16); o.tubo(.173, .173, .05, em(0, .17, 0), "#F6F4EC", 18); o.bola(.05, em(0, .325, 0, 0, 0, 0, 1, .4, 1), "#F6F4EC", 8); }
  else { o.bola(.14, em(-.02, .14, 0), "#7fc0ff", 14); o.bola(.12, em(.1, .3, 0), "#a5d4ff", 14); for (const s of [-1, 1]) { o.bola(.055, em(.08, .4, .09 * s), "#5d8bdc", 8); o.bola(.018, em(.205, .325, .045 * s), "#141c33", 8); o.bola(.05, em(.1, .1, .11 * s), "#5d8bdc", 8); } o.bola(.05, em(.205, .28, 0), "#F6F4EC", 8); }
  return o.malha();
}
export function bataNoCabide() { const o = obra(); o.poe(new T.CylinderGeometry(.13, .25, .78, 14), em(0, .88, 0, 0, 0, 0, .75, 1, 1.1), "#F6F8FC"); for (const s of [-1, 1]) o.tubo(.06, .07, .5, em(0, .98, .25 * s, .22 * -s), "#e6ebf4", 10); o.caixa(.03, .7, .02, em(.17, .86, 0, 0, 0, .1), "#c3cde0", .005); o.tubo(.03, .03, .03, em(.13, 1.12, .07, 0, 0, Math.PI / 2), "#2f8a63", 8); return o.malha(); }
export function cabina() { const o = obra(), h = 1.62; for (const s of [-1, 1]) { o.caixa(.98, h, .06, em(0, h / 2, .46 * s), "#9fb2d6", .02); o.caixa(.06, h, .98, em(.46 * s, h / 2, 0), "#8ca2cf", .02); o.caixa(.47, h - .16, .03, em(.24 * s, h / 2, .5), "#c9d6ee", .015); } o.caixa(1, .06, 1, em(0, h, 0), "#5b6b90", .02); o.caixa(.5, .05, .5, em(0, h + .04, 0), "#ffd98a", .02, 3); o.caixa(1.02, .09, 1.02, em(0, .2, 0), "#E9AE2B", .02); return o.malha(); }
