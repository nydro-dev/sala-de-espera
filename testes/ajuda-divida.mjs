/* A freguesia da Dívida aberta sem browser, como o jogo a abre na página: para medir o carro, o trânsito, a gente e as missões. */
import fs from "node:fs";
import zlib from "node:zlib";
import "../js/logic/divida.js";
import { abre, relevo, arvores, azulejos, azulejo, AZ } from "../js/divida/terra.js";
import { SITIOS } from "../js/divida/historia.js";
import { FICHEIROS } from "../js/divida/pacote.js";
const bruto = n => { const b = zlib.gunzipSync(fs.readFileSync("delaes/" + FICHEIROS[n][0])); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
export const B = globalThis.SalaLogica.divida, hip = Math.hypot;
const P = abre(bruto("mapa")), G = P.json("geral"), chao = bruto("chao"), indice = azulejos(chao), vistos = new Map();
/* que chão está debaixo de um ponto (de meio em meio metro) */
const classe = (x, z) => { const i = Math.floor(x / AZ), j = Math.floor(z / AZ), k = i + "," + j; let c = vistos.get(k); if (c === undefined) { const a = indice.get(k); vistos.set(k, c = a ? azulejo(chao, a).c : null); } return c ? c[Math.floor((z - j * AZ) * 2) * 256 + Math.floor((x - i * AZ) * 2)] : 255; };
export const M = B.mapa({ vias: P.json("vias"), casas: P.json("casas"), rua: P.json("rua"), arv: arvores(P.bytes("arv"), G.arv), esp: G.esp, jogo: G.jogo, R: G.R, altura: relevo(P.bytes("alt"), G.alt), classes: G.classes, classe });
/* onde para quem lá vai: na faixa ao pé de cada sítio da história */
export const onde = n => { const m = B.rua(...SITIOS[n], 60, 4), p = B.em(m.r, m.s, {}); return [p.x, p.z]; };
/* leva o carro de um sítio a outro com um condutor que não é perfeito */
export function guia(de, a, arte) { const q = B.caminho(...de, ...a), P = q.P.concat([a]), [p, n] = P, c = B.carro(p[0], p[1], Math.atan2(n[1] - p[1], n[0] - p[0])), e = {}; let k = 0; for (; k < 24000 && !(hip(c.x - a[0], c.z - a[1]) < 9 && c.v < 2); k++) { B.passo(c, B.piloto(c, P, e, arte)); B.parados(c); } return { c, t: k * B.DT, L: q.L }; }
/* a menor distância de um ponto a uma parede */
export function parede(X, Z, r) { let d = r; M.gp.perto(X, Z, r, g => { const dx = g.x1 - g.x0, dz = g.z1 - g.z0, k = Math.max(0, Math.min(1, ((X - g.x0) * dx + (Z - g.z0) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, hip(X - g.x0 - dx * k, Z - g.z0 - dz * k)); }); return d; }
