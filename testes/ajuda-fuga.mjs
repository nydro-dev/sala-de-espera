/* O jogador automático da Fuga do hospital: procura, no espaço e no tempo, um caminho por onde ninguém o vê, e depois anda por ele com os mesmos comandos de quem joga.
   Os passos são de um quarto de segundo e meia casa: devagar anda uma, a correr duas. */
import "../js/logic/base.js";
import "../js/logic/fuga.js";
import "../js/data/fuga-niveis.js";
import "../js/logic/fuga-dia.js";
import "../js/data/fuga-dias.js";
export const F = globalThis.SalaLogica.fuga, { DT, ANDA, LIMIAR } = F, TQ = 15;
const perde = ({ log, ...o }) => structuredClone(o);
/* Um passo do robô. Na Fuga do dia (quando há log), com o comando arredondado como no ecrã, e a tomar nota dele. */
const passo = (S, k) => { if (!S.log) return F.passo(S, k); const D = globalThis.SalaLogica.fugaDia, c = D.escreve(k); S.log.push(c); return F.passo(S, D.comando(c, 0)); };

/* Onde vai estar cada um nos próximos n quartos de segundo, se ninguém der por mim. */
function futuro(S, n) {
  const c = perde(S), r = []; c.eu.esc = { tipo: "armario", p: { x: c.eu.x, z: c.eu.z }, de: { x: c.eu.x, z: c.eu.z }, t: 0 }; c.eu.vx = c.eu.vz = 0; if (c.fim) return r;
  for (let k = 0; k <= n; k++) { r.push({ gente: c.gente.map(g => ({ x: g.x, z: g.z, h: g.h, olhar: g.olhar, T: g.T, modo: g.modo, tipo: g.tipo, dorme: g.dorme })), camaras: c.semCamaras > 0 ? [] : c.camaras.map(g => ({ x: g.x, z: g.z, h: g.h, T: g.T, camara: true })), limpeza: c.limpeza.map(l => ({ x: l.x, z: l.z, carro: { ...l.carro } })), molhado: c.molhado.slice() }); for (let q = 0; q < TQ; q++) F.passo(c, { x: 0, z: 0 }); }
  return r;
}
/* Um caminho até alvo sem ser visto: lista de pontos, um por quarto de segundo. */
export function plano(S, alvo, { perto = .5, segundos = 75, folga = 0 } = {}) {
  const n = segundos * 4, fut = futuro(S, n), M = S.M, W = M.w * 2, H = M.h * 2, id = (a, b) => b * W + a, P = (a, b) => ({ x: a / 2, z: b / 2 }), pode = new Uint8Array(W * H);
  for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const p = P(a, b); let ok = 1; for (const [x, z] of [[.28, 0], [-.28, 0], [0, .28], [0, -.28], [.2, .2], [-.2, .2], [.2, -.2], [-.2, -.2]]) { const i = F.casa(M, p.x + x, p.z + z); if (i < 0 || M.solido[i] || M.c[i] === "x" && !S.cartao && !M.portas.find(q => q.i === i).solta) ok = 0; } if (M.brinquedos.some(t => Math.hypot(t.x - p.x, t.z - p.z) < .6)) ok = 0; pode[id(a, b)] = ok; }
  const T = { N: S.N, M: { ...M, portas: M.portas.map(p => ({ ...p, abre: 1 })) }, limpeza: [], eu: {}, gente: [], camaras: [] }, luz = new Float32Array(W * H).fill(-1);
  const visto = (a, b, t, corre) => { const f = fut[t], p = P(a, b), k = id(a, b); if (luz[k] < 0) luz[k] = Math.max(F.luzEm(S, p.x, p.z), F.luzEm(T, p.x, p.z)); T.limpeza = f.limpeza; T.eu = { x: p.x, z: p.z, vx: corre ? 4 : 1, vz: 0, corre, esc: null, bata: S.eu.bata, luz: luz[k] };
    for (const g of f.gente) { if (!g.F) { g.F = 1; g.T = { ...g.T, abre: g.T.abre + .3, ve: g.T.ve * 1.08 }; } const d = Math.hypot(g.x - p.x, g.z - p.z); if (d < 1 || corre && d < 4 || F.ve(T, g) > folga) return true; } for (const c of f.camaras) if (F.ve(T, c.F ? c : Object.assign(c, { F: 1, T: { ...c.T, abre: c.T.abre + .3, ve: c.T.ve * 1.08 } })) > folga) return true; for (const l of f.limpeza) if (Math.hypot(l.x - p.x, l.z - p.z) < .7 || Math.hypot(l.carro.x - p.x, l.carro.z - p.z) < .95) return true; const i = F.casa(M, p.x, p.z); return corre && f.molhado[i] > 0; };
  let a0 = 0, m = 9; for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) if (pode[id(a, b)]) { const p = P(a, b), d = Math.hypot(p.x - S.eu.x, p.z - S.eu.z); if (d < m) { m = d; a0 = id(a, b); } }
  const MOV = [[0, 0, 1, 0]]; for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) MOV.push([x, z, 1, 0], [2 * x, 2 * z, 1, 1]); for (const x of [1, -1]) for (const z of [1, -1]) MOV.push([x, z, 2, 0], [x, z, 1, 1]);
  const de = Array.from({ length: n + 3 }, () => null); de[0] = new Map([[a0, -1]]);
  for (let t = 0; t < n; t++) { if (!de[t]) continue; for (const k of de[t].keys()) {
    const a = k % W, b = k / W | 0, p = P(a, b); if (Math.hypot(p.x - alvo.x, p.z - alvo.z) < perto) { const r = []; let q = k, s = t; while (q >= 0) { r[s] = P(q % W, q / W | 0); const v = de[s].get(q); if (v === -1) break; for (let u = v.t + 1; u < s; u++) r[u] = null; q = v.k; s = v.t; } return r; }
    for (const [x, z, dt, corre] of MOV) { const c = a + x, d = b + z, j = id(c, d), t2 = t + dt; if (c < 0 || d < 0 || c >= W || d >= H || !pode[j] || t2 > n) continue; if (de[t2] && de[t2].has(j)) continue; if (Math.abs(x) + Math.abs(z) === 2 && (x && z ? !pode[id(a + x, b)] || !pode[id(a, b + z)] : !pode[id(a + x / 2, b + z / 2)])) continue; if (visto(c, d, t2, !!corre) || dt === 2 && visto(a, b, t + 1, false) || corre && visto(a, b, t, true)) continue; (de[t2] || (de[t2] = new Map())).set(j, { k, t }); }
  } }
  return null;
}
/* Anda pelo plano; ve recebe cada passo. */
export function segue(S, r, ve = () => {}) {
  for (let i = 1; i < r.length && !S.fim; i++) { let j = i; while (r[j] == null) j++; const p = r[j], tempo = (j - i + 1) * TQ, antes = r[i - 1] || p, corre = Math.hypot(p.x - antes.x, p.z - antes.z) / (j - i + 1) > .6; /* só corre onde o plano corria: os passos ouvem-se */ for (let q = 0; q < TQ && !S.fim; q++) { const falta = (tempo - q) * DT, dx = p.x - S.eu.x, dz = p.z - S.eu.z, d = Math.hypot(dx, dz), v = d / Math.max(falta, .06), f = d < .03 ? 0 : corre && v > ANDA * 1.15 ? 1 : (v >= ANDA ? LIMIAR * .9 : v / ANDA * LIMIAR * .7); passo(S, { x: d ? dx / d * f : 0, z: d ? dz / d * f : 0 }); ve(S); } }
}
const espera = (S, s, ve) => { for (let k = 0; k < s * 60 && !S.fim; k++) { passo(S, { x: 0, z: 0 }); ve(S); } };
/* Joga um nível pelo guião. Nas perseguições corre pelo caminho mais curto, sem esperar por nada. */
export function joga(N, { ve = () => {}, guiao = N.guiao, fala, log } = {}) {
  const S = Object.assign(F.nova(N), log && { log }), M = S.M, onde = c => c === "E" ? M.saida : c === "*" ? M.pastel : c === "k" ? M.cartao : c === "v" ? M.maquinas[0] : c === "q" ? M.quadros[0] : c === "i" ? M.interruptores[0] : c === "j" ? M.batas[0] : c === "u" ? M.elevadores.find(u => F.caminho(M, S.eu, u)) : c === "a" ? M.armarios[0] : c === "r" ? M.carros[0] : M.sitios[c];
  for (const m of guiao.matchAll(/([^\d!])(!?)(\d*)/g)) {
    const alvo = onde(m[1]); if (N.foge) { let n = 0; while (Math.hypot(S.eu.x - alvo.x, S.eu.z - alvo.z) > .55 && !S.fim && n++ < 7200) { const c = F.caminho(M, S.eu, alvo); let q = c[0]; for (const p of c.slice(0, 7)) { let ok = true; const d = Math.hypot(p.x - S.eu.x, p.z - S.eu.z); for (let t = 0; t <= d && ok; t += .15) for (const o of [0, .32, -.32]) { const i = F.casa(M, S.eu.x + (p.x - S.eu.x) / d * t - (p.z - S.eu.z) / d * o, S.eu.z + (p.z - S.eu.z) / d * t + (p.x - S.eu.x) / d * o); if (i < 0 || M.solido[i]) ok = false; } if (ok) q = p; } const d = Math.hypot(q.x - S.eu.x, q.z - S.eu.z) || 1; passo(S, { x: (q.x - S.eu.x) / d, z: (q.z - S.eu.z) / d }); ve(S); } continue; }
    let r = null; const ate = m[2] ? "uj".includes(m[1]) ? .55 : 1.15 : m[1] === "E" ? .3 : .55; for (let k = 0; k < 4 && !r && !S.fim; k++) { r = plano(S, alvo, { perto: ate }); if (!r) espera(S, 1.3, ve); } if (fala) fala(m[0] + ": " + (r ? r.length / 4 + " s" : "sem caminho")); if (!r) return S; segue(S, r, ve);
    if (m[2] && !S.fim) { const q = F.perto(S); if (fala) fala("  botão: " + (q && q.nome)); passo(S, { x: 0, z: 0, acao: true }); ve(S); } if (m[3]) espera(S, +m[3], ve);
  }
  return S;
}

/* Sempre a correr pelo caminho mais curto, sem olhar a nada: o cartão, se o houver, e a saída, pelo elevador quando não há outro caminho. */
export function aDireito(N) {
  const S = F.nova(N), M = S.M, anda = n => { for (let k = 0; k < n && !S.fim; k++) F.passo(S, { x: 0, z: 0 }); }, corre = (a, r) => { for (let n = 0; n < 3000 && !S.fim && Math.hypot(S.eu.x - a.x, S.eu.z - a.z) > r; n++) { const c = F.caminho(M, S.eu, a); if (!c) { F.passo(S, { x: 0, z: 0 }); continue; } const p = c[Math.min(c.length - 1, Math.hypot(c[0].x - S.eu.x, c[0].z - S.eu.z) < .3 ? 1 : 0)], d = Math.hypot(p.x - S.eu.x, p.z - S.eu.z) || 1; F.passo(S, { x: (p.x - S.eu.x) / d, z: (p.z - S.eu.z) / d }); } };
  const sobe = M.elevadores.find(u => F.caminho(M, S.eu, u)); if (sobe) { corre(sobe, .5); F.passo(S, { x: 0, z: 0, acao: true }); anda(130); }
  for (const a of [M.cartao, M.saida].filter(Boolean)) corre(a, .5); anda(900); return S;
}
/* Uma fuga sorteada (js/logic/fuga-dia.js) serve? Tem de ter tudo ao alcance, não apanhar quem está parado à partida, não ser de caras e fazer-se com as três estrelas.
   Devolve { casa: ms, guiao } ou { nao: porque não }. Os guiões tentados: sem nada, e com cada uma das ajudas (café, câmaras, luz, bata), logo de início ou só antes da saída. */
export function serve(N) {
  let S; try { S = F.nova(N); } catch (e) { return { nao: "mapa" }; } const M = S.M, porta = M.portas.filter(p => p.chave), vai = (a, b) => !!F.caminho(M, a, b), sobe = M.elevadores.find(u => vai(S.eu, u)), la = M.elevadores.find(u => u !== sobe);
  if (!M.saida || !M.pastel || M.elevadores.length === 2 && !sobe || porta.length && (!M.cartao || !vai(S.eu, M.cartao) || vai(S.eu, M.saida))) return { nao: "mapa" }; porta.forEach(p => { p.abre = 1; });
  const antes = p => vai(S.eu, p), chega = p => antes(p) || !!la && vai(la, p); if (![M.saida, M.pastel, ...Object.values(M.sitios), ...M.maquinas, ...M.quadros, ...M.interruptores, ...M.batas, ...M.portas].every(chega) || la && antes(M.saida)) return { nao: "sem caminho" };
  if (S.gente.some(g => Math.hypot(g.x - S.eu.x, g.z - S.eu.z) < 3)) return { nao: "à porta" }; const p = F.nova(N); for (let k = 0; k < 1500 && !p.fim; k++) F.passo(p, { x: 0, z: 0 }); if (p.vistos || p.fim) return { nao: "parado" };
  if (aDireito(N).fim === "fugiu") return { nao: "de caras" };
  const base = [], depois = []; (antes(M.pastel) ? base : depois).push("*"); if (M.cartao) base.push("k"); if (sobe) base.push("u!3"); const todos = [...base, ...depois, "E"], ajudas = [["v", M.maquinas], ["q", M.quadros], ["i", M.interruptores], ["j", M.batas]].filter(([, l]) => l.length).map(([c, l]) => [c + "!", antes(l[0]) || !sobe]);
  const guioes = [todos]; if (M.cartao) guioes.push([...todos].sort((a, b) => (b === "k") - (a === "k"))); for (const [a, cedo] of ajudas) { if (cedo) guioes.push([a, ...todos]); guioes.push([...todos.slice(0, -1), a, "E"]); }
  for (const g of guioes) { const r = joga(N, { guiao: g.join(""), log: [] }); if (r.fim === "fugiu" && r.pastel && !r.vistos) return r.t < 9 ? { nao: "curta" } : r.t > 75 ? { nao: "comprida" } : { casa: Math.round(r.t * 1000), guiao: g.join(""), S: r }; } return { nao: "robô" };
}
/* A Fuga do dia jogada pelo robô: o que se envia ao servidor. */
export function gravaDia(ds, o = {}) { const D = globalThis.SalaLogica.fugaDia, N = D.doDia(ds), q = serve(N), S = o.semPastel ? joga(N, { guiao: q.guiao.replace("*", ""), log: [] }) : q.S; return { S, log: S.log.join(""), ...D.pontos(S) }; }
