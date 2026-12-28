/* Dívida — o obreiro: corre à parte da página e levanta a freguesia aos bocados enquanto se conduz (casas, muros, postes, sebes, chão), para a imagem nunca parar.
   Recebe pedidos { t, … } e devolve colunas prontas para a placa gráfica. */
import "../logic/divida.js";
import { Malha, MAT, acaso, cor } from "./malha.js";
import { casa, escolhas } from "./casas.js";
import { OBRAS } from "./obras.js";
import { rua } from "./rua.js";
import { Folhagem, sebe, rede, vinha } from "./folhagem.js";
import { casaLeve } from "./leve.js";
import { Pinta, Decalques, Cabos, vidros } from "./fitas.js";
import { abre, relevo, azulejos, azulejo, chaoLonge, montes, TJ, AZ, MESA } from "./terra.js";

const MURADOS = new Set(["muro", "portao", "murete", "campas", "cabos"]), MARCOS = new Set(["igreja", "torre", "deposito"]), LAMPADAS = new Set(["candeeiro", "lampiao", "poste"]);
/* quanto cada pavimento se levanta do chão, para o que está em pé não ficar no ar nem enterrado */
const { NIVEL } = globalThis.SalaLogica.divida;
const PM = n => n === undefined || typeof n === "number" ? n : MAT[n], chave = (x, z) => Math.floor(x / TJ) + "," + Math.floor(z / TJ);
let G, altura, casas, lote, chaoB, chaoI, nivel; const folhas = new Map();

function prepara(d) {
  const D = abre(d.mapa); G = D.json("geral"); altura = relevo(D.bytes("alt"), G.alt); chaoB = d.chao; chaoI = azulejos(chaoB); nivel = G.classes.map(n => NIVEL[n] || 0);
  casas = D.json("casas"); lote = new Map(); const de = (x, z) => { const k = chave(x, z); let l = lote.get(k); if (!l) lote.set(k, l = { casas: [], muros: [], pontos: [], verdes: [], fios: [] }); return l; };
  for (const c of casas) { c.pm = PM(c.pm); c.tm = PM(c.tm); c.lajeM = PM(c.lajeM); for (const t of c.tel || []) t.m = PM(t.m); if (c.s !== "nada" && !MARCOS.has(c.s)) de(c.P[0][0], c.P[0][1]).casas.push(c); }
  const carros = [], estatuas = [], lamp = []; for (const o of D.json("rua")) {
    if (o.t === "carro") { carros.push([o.x, o.z, o.h, o.f, o.c]); continue; } if (o.t === "estatua") { estatuas.push(o); continue; }
    if (o.q !== undefined && o.t === "muro") { const c = casas[o.q]; if (c && c.s !== "pavilhao" && c.sd !== undefined) { const w = escolhas(c, acaso(c.sd * 7919 + 13)).cw; o.c = w[0] << 16 | w[1] << 8 | w[2]; } }
    const p = o.P ? o.P[0] : o.A || [o.x, o.z], verde = o.t === "sebe" || o.t === "rede" || o.t === "vinha";
    if (verde || o.t === "muro") for (const q of parte(o)) de(q.P[0][0], q.P[0][1])[verde ? "verdes" : "muros"].push(q); else de(p[0], p[1])[MURADOS.has(o.t) ? "muros" : "pontos"].push(o);
    if (LAMPADAS.has(o.t)) lamp.push(o);
  }
  for (const f of D.json("fios")) de(f[0][0], f[0][2]).fios.push(f);
  /* as lâmpadas todas, para os clarões da noite se verem ao longe */
  const luzes = rua(() => new Malha(), lamp, altura).luzes.map(l => [l.x, l.y, l.z]);
  /* pinturas e remendos da estrada: poucos, numa malha só */
  const pi = new Pinta(altura), P = D.json("pinta"); for (const z of P.zebra) pi.zebra(z[0], z[1], z[2]); for (const [w, ...L] of P.linha) pi.linha(L, w); for (const b of P.barra) pi.tira(b[0], b[1], b[2]); const dq = new Decalques(altura), Q = D.json("dec"); for (const r of Q.r) dq.remendo(r.P, r.w, r.c); for (const t of Q.t) dq.tampa(...t);
  return { t: "pronto", carros, estatuas, luzes, pinta: pi.colunas(), decal: dq.colunas(), longe: chaoLonge(G.R, altura), montes: montes(D.bytes("montes"), G.montes, G.R), azulejos: [...chaoI.keys()], tijolos: [...lote.keys()] };
}
/* linhas compridas partem-se, para cada bocado ficar no tijolo certo */
function parte(o) { const r = []; let P = [o.P[0]], l = 0; for (let i = 1; i < o.P.length; i++) { const a = o.P[i - 1], b = o.P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = o.t === "vinha" ? Math.ceil(d / 45) : d > 60 ? Math.ceil(d / 40) : 1; for (let k = 1; k <= n; k++) { const q = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; P.push(q); l += d / n; if (l > 40 && !(i === o.P.length - 1 && k === n)) { r.push({ ...o, P }); P = [q]; l = 0; } } } if (P.length > 1) r.push({ ...o, P }); return r; }
function classe(x, z) { const ix = Math.floor(x / AZ), iz = Math.floor(z / AZ), k = ix + "," + iz; let c = folhas.get(k); if (c === undefined) { const a = chaoI.get(k); c = a ? azulejo(chaoB, a).c : null; folhas.set(k, c); } if (!c) return 0; const v = c[Math.floor((z - iz * AZ) * 2) * 256 + Math.floor((x - ix * AZ) * 2)]; return v === 255 ? 0 : v; }

function tijolo(k) {
  const l = lote.get(k), m = new Malha(), fo = new Folhagem(), V = []; if (!l) return { t: "tijolo", k };
  for (const c of l.casas) if (OBRAS[c.s]) OBRAS[c.s](m, c); else casa(m, c);
  const muros = (x, z) => altura(x, z) + .12, em = () => m, chao = (x, z) => altura(x, z) + nivel[classe(x, z)]; rua(em, l.muros, muros); rua(em, l.pontos, chao, { vidros: V });
  let s = 5; for (const c of k) s = s * 31 + c.charCodeAt(0) | 0; const R = acaso(s); for (const o of l.verdes) if (o.t === "sebe") sebe(m, fo, o.P, muros, o.h, o.g, o.c, R); else if (o.t === "rede") rede(m, fo, o.P, altura, o.h, o.b || 0); else vinha(m, fo, o.P, altura, R);
  const cb = new Cabos(); for (const f of l.fios) cb.fio(...f);
  return { t: "tijolo", k, s: m.nv ? m.colunas() : null, f: fo.nv ? fo.colunas() : null, v: V.length ? vidros(V) : null, c: cb.nv ? cb.colunas() : null };
}
/* As casas todas em versão leve, aos quadrados de 512 m; cada ponto sabe de que tijolo é, para se esconder quando a casa a sério aparece. Os marcos (igreja, torres, depósitos) vão inteiros e ficam sempre. */
function leves() {
  const Q = new Map(), marcos = new Malha(); for (const c of casas) { if (c.s === "nada") continue; if (MARCOS.has(c.s)) { OBRAS[c.s](marcos, c); continue; } const x = c.P[0][0], z = c.P[0][1], k = Math.floor(x / 512) + "," + Math.floor(z / 512); let q = Q.get(k); if (!q) Q.set(k, q = { m: new Malha(), t: [] }); casaLeve(q.m, c); while (q.t.length < q.m.nv * 2) q.t.push(Math.floor(x / TJ) + MESA, Math.floor(z / TJ) + MESA); }
  return { t: "leves", q: [...Q.values()].map(q => ({ ...q.m.colunas(), t: new Uint8Array(q.t) })), marcos: marcos.nv ? marcos.colunas() : null };
}
function chao(k) { const a = chaoI.get(k), q = azulejo(chaoB, a); folhas.set(k, q.c); return { t: "chao", k, ...q, c: q.c.slice() }; }

const passa = (o, s = new Set()) => { if (o && typeof o === "object") { if (o.buffer instanceof ArrayBuffer) s.add(o.buffer); else if (o instanceof ArrayBuffer) s.add(o); else for (const k in o) passa(o[k], s); } return s; };
if (typeof self !== "undefined" && typeof self.postMessage === "function" && typeof window === "undefined") self.onmessage = e => { const d = e.data; let r; try { const t0 = performance.now(); r = d.t === "prepara" ? prepara(d) : d.t === "tijolo" ? tijolo(d.k) : d.t === "leves" ? leves() : chao(d.k); r.ms = performance.now() - t0; } catch (x) { r = { t: "erro", k: d.k, pedido: d.t, x: String(x && x.stack || x) }; } self.postMessage(r, [...passa(r)]); };
export { prepara, tijolo, leves, chao, cor };
