/* Dívida — pessoas: corpos com esqueleto, vestidos e pintados de fora (dados/gente); aqui dão-se-lhes os gestos (andar, esperar, estar sentado, conduzir) e desenham-se muitos de uma vez. */
import * as T from "../vendor/tres.js";
import { GENTE_V, GENTE_F, GENTE_S, FUNDO_F } from "./tinta.js";
import { forma } from "./estrada.js";
import { peca } from "./terra.js";

export const OSSO = Object.fromEntries(["bacia", "lombar", "peito", "pescoco", "cabeca", "bracoE", "bracoD", "anteE", "anteD", "maoE", "maoD", "coxaE", "coxaD", "pernaE", "pernaD", "peE", "peD", "dedosE", "dedosD"].map((n, i) => [n, i]));
const PAI = [-1, 0, 1, 2, 3, 2, 2, 5, 6, 7, 8, 0, 0, 11, 12, 13, 14, 15, 16], NO = 19, G = Math.PI / 180, V = (x, y, z) => new T.Vector3(x, y, z), Z = V(0, 0, 1), Y = V(0, 1, 0), X = V(1, 0, 0), lim = (v, a, b) => v < a ? a : v > b ? b : v;
const eixo = (a, g) => new T.Quaternion().setFromAxisAngle(a, g * G), vezes = (...q) => q.reduce((a, b) => a.multiply(b), new T.Quaternion());

/* Arma o esqueleto. p.loc: rotações da bacia, lombar, peito, pescoço e cabeça em relação ao anterior; p.dir: para onde aponta cada osso dos braços e pernas (no referencial do peito ou da bacia); p.fim: mãos, pés e dedos. Devolve 19 x 3 linhas de 4. */
export function arma(J, p, chao = true) {
  const H = J.H.map(v => V(...v)), P = [], Q = [], out = new Float32Array(NO * 12), rep = J.T.map((t, i) => V(...t).sub(H[i]).normalize());
  for (let b = 0; b < NO; b++) {
    const a = PAI[b], qa = a < 0 ? new T.Quaternion() : Q[a]; P[b] = a < 0 ? H[b].clone().add(p.sobe || V(0, 0, 0)) : H[b].clone().sub(H[a]).applyQuaternion(qa).add(P[a]);
    if (b < 5) Q[b] = qa.clone().multiply(p.loc && p.loc[b] || new T.Quaternion()); else if (p.dir && p.dir[b]) { const base = b < 9 ? Q[2] : Q[0]; Q[b] = base.clone().multiply(new T.Quaternion().setFromUnitVectors(rep[b], p.dir[b].clone().normalize())); if (p.torce && p.torce[b]) Q[b].multiply(new T.Quaternion().setFromAxisAngle(rep[b], p.torce[b])); } else Q[b] = qa.clone();
    if (p.abs && p.abs[b]) Q[b] = Q[0].clone().multiply(p.abs[b]); if (p.fim && p.fim[b]) Q[b].multiply(p.fim[b]);
  }
  /* assenta no chão: o ponto mais baixo dos pés fica a zero */
  let baixo = 0; if (chao) { baixo = 1e9; for (const [pe, de] of [[15, 17], [16, 18]]) { const cal = V(H[pe].x - .055, 0, H[pe].z).sub(H[pe]).applyQuaternion(Q[pe]).add(P[pe]), bola = V(H[de].x, 0, H[de].z).sub(H[pe]).applyQuaternion(Q[pe]).add(P[pe]), ponta = V(H[de].x + .055, 0, H[de].z).sub(H[de]).applyQuaternion(Q[de]).add(P[de]); baixo = Math.min(baixo, cal.y, bola.y, ponta.y); } }
  const m = new T.Matrix4(), t = V(0, 0, 0); for (let b = 0; b < NO; b++) { m.makeRotationFromQuaternion(Q[b]); t.copy(H[b]).applyQuaternion(Q[b]); const e = m.elements, x = P[b].x - t.x, y = P[b].y - t.y - baixo, z = P[b].z - t.z; out.set([e[0], e[4], e[8], x, e[1], e[5], e[9], y, e[2], e[6], e[10], z], b * 12); }
  return { m: out, P, Q, baixo };
}
const curva = (T_, f) => { f = (f % 1 + 1) % 1 * 10; const i = Math.floor(f), k = f - i, a = T_[(i + 9) % 10], b = T_[i % 10], c = T_[(i + 1) % 10], d = T_[(i + 2) % 10]; return b + .5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a))); };
/* ângulos de quem anda, de 10 em 10% da passada, a começar no calcanhar que pousa */
const ANCA = [28, 25, 16, 6, -4, -11, -4, 12, 25, 30], JOELHO = [5, 17, 15, 8, 5, 11, 36, 60, 46, 16], TORN = [0, -5, 3, 8, 10, 2, -17, -6, 1, 3];
export function andar(J, f, o = {}) {
  const k = o.vivo || 1, dir = {}, abs = {}, fim = {}, c = Math.cos(f * 2 * Math.PI), idoso = o.idoso || 0; for (const [s, q] of [[-1, 0], [1, 1]]) {
    const g = f + q * .5, an = curva(ANCA, g) * k * (1 - idoso * .3) + idoso * 6, jo = curva(JOELHO, g) * (1 - idoso * .15) + idoso * 8, to = curva(TORN, g), a = an * G, b = (an - jo) * G, pe = an - jo + to, cs = Math.cos(g * 2 * Math.PI), om = (-cs * 19 + 1) * k * (1 - idoso * .45) * G, co = om + (20 + 9 * -cs + idoso * 14) * G;
    dir[11 + q] = V(Math.sin(a), -Math.cos(a), s * .035); dir[13 + q] = V(Math.sin(b), -Math.cos(b), s * .02); abs[15 + q] = eixo(Z, pe * (pe < 0 ? 1 : .85)); fim[17 + q] = eixo(Z, lim(-pe - 4, 0, 28)); dir[5 + q] = V(Math.sin(om), -Math.cos(om), s * .13); dir[7 + q] = V(Math.sin(co), -Math.cos(co), s * .02); fim[9 + q] = eixo(X, s * 8);
  }
  return arma(J, { dir, abs, fim, loc: [vezes(eixo(Y, -5 * c * k), eixo(Z, -2), eixo(X, 2.2 * Math.sin(f * 2 * Math.PI))), vezes(eixo(Y, 4 * c * k), eixo(Z, -2 - idoso * 7)), vezes(eixo(Y, 5 * c * k), eixo(Z, -idoso * 9)), eixo(Z, 2 + idoso * 6), vezes(eixo(Y, -3 * c * k), eixo(Z, 2 + idoso * 5))] });
}
/* parado: 0 braços caídos, 1 mão na anca, 2 a olhar para o telemóvel, 3 braços cruzados à frente */
export function parado(J, f, tipo = 0, o = {}) {
  const w = Math.sin(f * 2 * Math.PI), id = o.idoso || 0, dir = {}, fim = {}, abs = {}, peso = .045; for (const [s, q] of [[-1, 0], [1, 1]]) { dir[11 + q] = V(.02 + id * .1, -1, s * .07 - peso); dir[13 + q] = V(-.05 - id * .12, -1, s * .05 - peso); abs[15 + q] = eixo(Y, -s * 9); dir[5 + q] = V(-.03 - .01 * w, -1, s * .16); dir[7 + q] = V(.24, -1, s * .03); }
  if (tipo === 1) { dir[6] = V(-.30, -.86, .62); dir[8] = V(.42, -.42, -.66); } if (tipo === 2) { dir[6] = V(.16, -1, .17); dir[8] = V(.86, .34, -.36); fim[10] = eixo(Z, 14); } if (tipo === 3) { dir[5] = V(.34, -.92, -.12); dir[6] = V(.34, -.92, .12); dir[7] = V(.52, .16, .86); dir[8] = V(.60, .05, -.84); }
  const olha = tipo === 2 ? 3 * w : 16 * Math.sin(f * 2 * Math.PI + 1) + 5 * Math.sin(f * 4 * Math.PI);
  return arma(J, { dir, abs, fim, loc: [vezes(eixo(X, -1.5 - .4 * w), eixo(Y, 2 * w)), vezes(eixo(X, 1.6), eixo(Z, -1 - id * 7 + .3 * w)), eixo(Z, -id * 9 + .4 * w), eixo(Z, tipo === 2 ? -14 : id * 6), vezes(eixo(Y, olha), eixo(Z, tipo === 2 ? -18 : id * 5))] });
}
/* braço até um sítio: dobra o cotovelo para baixo e para fora */
function alcanca(S, W, a, b, rumo) { const d = W.clone().sub(S), l = Math.min(d.length(), (a + b) * .995); d.normalize(); const x = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - x * x)), n = rumo.clone().addScaledVector(d, -rumo.dot(d)).normalize(), E = S.clone().addScaledVector(d, x).addScaledVector(n, h); return [E.clone().sub(S), S.clone().addScaledVector(d, l).sub(E)]; }
/* sentado. o.anca: onde fica a bacia; o.costas: inclinação para trás; o.maos: sítios das mãos (E, D); o.olha: para onde vira a cabeça */
export function sentado(J, o) {
  const cs = o.costas === undefined ? 14 : o.costas, dir = {}, abs = {}, fim = {}, loc = [eixo(Z, cs * .9), eixo(Z, cs * .15), eixo(Z, -cs * .35), eixo(Z, -cs * .35), vezes(eixo(Y, -(o.olha || 0)), eixo(Z, -cs * .30 - (o.baixa || 0)))], anca = V(...o.anca), sobe = anca.clone().sub(V(...J.H[0])), co = o.coxa === undefined ? 84 : o.coxa, jo = o.joelho === undefined ? 50 : o.joelho;
  for (const [s, q] of [[-1, 0], [1, 1]]) { const a = (co - cs * .9 + (q ? -1 : 2)) * G, b = (co - jo - cs * .9 + (q ? 6 : 0)) * G; dir[11 + q] = V(Math.sin(a), -Math.cos(a), s * (o.abre === undefined ? .10 : o.abre)); dir[13 + q] = V(Math.sin(b), -Math.cos(b), s * .02); abs[15 + q] = vezes(eixo(Z, -cs * .9), eixo(Z, o.pe === undefined ? 22 : o.pe)); dir[5 + q] = V(.25, -1, s * .16); dir[7 + q] = V(1, -.25, -s * .10); }
  let r = arma(J, { loc, dir, abs, fim, sobe }, false); if (o.maos) { const inv = r.Q[2].clone().invert(); for (const q of [0, 1]) { const s = q ? 1 : -1, S = r.P[5 + q], L = b => V(...J.T[b]).sub(V(...J.H[b])).length(), mao = V(...J.T[9 + q]).sub(V(...J.H[9 + q])).length() * .62, M = V(...o.maos[q]), para = M.clone().sub(S).normalize(), W = M.clone().addScaledVector(V(para.x * .8, para.y * .8 + .18, para.z * .4 - s * .10).normalize(), -mao), [a, b] = alcanca(S, W, L(5 + q), L(7 + q), V(-.35, -1, s * .55)); dir[5 + q] = a.applyQuaternion(inv); dir[7 + q] = b.applyQuaternion(inv); }
    r = arma(J, { loc, dir, abs, fim, sobe }, false); for (const q of [0, 1]) { const w = r.P[9 + q], alvo = V(...o.maos[q]).sub(w).normalize(), rep = V(...J.T[9 + q]).sub(V(...J.H[9 + q])).normalize().applyQuaternion(r.Q[7 + q]); fim[9 + q] = r.Q[7 + q].clone().invert().multiply(new T.Quaternion().setFromUnitVectors(rep, alvo)).multiply(r.Q[7 + q]); } r = arma(J, { loc, dir, abs, fim, sobe }, false); }
  return r;
}

export function modeloGente(J, u) { let o = 0; return J.niveis.map(p => { const k = peca(u, o, p, "gente"); o = k.o; const g = forma(k); g.boundingSphere = new T.Sphere(V(0, .9, 0), 1.6); return g; }); }
/* Os instantes de todos numa só textura. L: { nome: { J, buf, idoso } } */
export const PASSOS = 32, ESPERA = 12, GESTOS = 4;
export function turma(M, W, L, max = 40) {
  const nomes = Object.keys(L), POR = PASSOS + ESPERA * GESTOS + 24, w = NO * 3, d = new Float32Array(w * POR * nomes.length * 4), linha = {}, poe = (l, m) => d.set(m, l * w * 4);
  nomes.forEach((n, i) => { const o = L[n], b = i * POR; linha[n] = b; for (let f = 0; f < PASSOS; f++) poe(b + f, andar(o.J, f / PASSOS, o).m); for (let g = 0; g < GESTOS; g++) for (let f = 0; f < ESPERA; f++) poe(b + PASSOS + g * ESPERA + f, parado(o.J, f / ESPERA, g, o).m); if (o.poses) o.poses.forEach((m, k) => poe(b + PASSOS + ESPERA * GESTOS + k, m)); });
  const tx = new T.DataTexture(d, w, POR * nomes.length, T.RGBAFormat, T.FloatType); tx.needsUpdate = true; const u = { uPaleta: { value: tx } }, def = { INST: 1 }, mat = M.tinta(GENTE_V, GENTE_F, u, { def, side: T.DoubleSide }), matS = M.tinta(GENTE_S, FUNDO_F, u, { def, luz: false, side: T.DoubleSide }); matS.colorWrite = false;
  const grupos = {}, CORTE = [16, 48, 210]; for (const n of nomes) { const gs = modeloGente(L[n].J, L[n].buf); grupos[n] = gs.map((g, k) => { const q = new T.InstancedBufferGeometry(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(g.index); q.boundingSphere = new T.Sphere(V(0, 0, 0), 9e3); const at = {}; for (const a of ["aSit", "aPose", "aT1", "aT2"]) { at[a] = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage); q.setAttribute(a, at[a]); } q.instanceCount = 0; const m = new T.Mesh(q, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; W.cena.add(m); /* a sombra faz-se com o corpo do nível a seguir, que chega bem */ const g2 = gs[Math.min(2, k + 1)], qs = new T.InstancedBufferGeometry(); for (const a in g2.attributes) qs.setAttribute(a, g2.attributes[a]); qs.setIndex(g2.index); qs.boundingSphere = q.boundingSphere; for (const a in at) qs.setAttribute(a, at[a]); qs.instanceCount = 0; const s = new T.Mesh(qs, matS); s.frustumCulled = false; s.matrixAutoUpdate = false; if (k < 2) W.sombras.add(s); return { q, qs, at, m, s }; }); }
  /* l: { n: quem, x, y, z, h, gesto: "anda" | 0..3 | "pose", f: instante (0 a 1, ou número da pose), e: escala, t1, t2: cor da roupa } */
  function poeTodos(l, cam, atras, perto = 0) {
    for (const n of nomes) for (const g of grupos[n]) g.q.instanceCount = 0; const dir = cam.getWorldDirection(V(0, 0, 0)); for (const p of l) { const dx = p.x - cam.position.x, dz = p.z - cam.position.z, dd = Math.hypot(dx, dz); if (dd > CORTE[2] || dd < perto || dd > 14 && dx * dir.x + dz * dir.z < -4 && !atras) continue; const k = dd < CORTE[0] ? 0 : dd < CORTE[1] ? 1 : 2, g = grupos[p.n][k], i = g.q.instanceCount; if (i >= max) continue; g.q.instanceCount = i + 1; let a, b, t = 0; const o = linha[p.n];
      if (p.gesto === "pose") a = b = o + PASSOS + ESPERA * GESTOS + p.f; else { const N = p.gesto === "anda" ? PASSOS : ESPERA, B = p.gesto === "anda" ? o : o + PASSOS + (p.gesto || 0) * ESPERA, f = ((p.f || 0) % 1 + 1) % 1 * N, j = Math.floor(f); a = B + j % N; b = B + (j + 1) % N; t = f - j; }
      g.at.aSit.array.set([p.x, p.y, p.z, p.h || 0], i * 4); g.at.aPose.array.set([a, b, t, p.e || 1], i * 4); g.at.aT1.array.set([...(p.t1 || [1, 1, 1]), p.p1 || 1], i * 4); g.at.aT2.array.set([...(p.t2 || [1, 1, 1]), p.p2 || 1], i * 4); }
    for (const n of nomes) for (const g of grupos[n]) { const v = g.q.instanceCount > 0; g.qs.instanceCount = g.q.instanceCount; g.m.visible = g.s.visible = v; if (v) for (const a in g.at) g.at[a].needsUpdate = true; }
  }
  return { poe: poeTodos, grupos, linha, tx, nomes };
}
/* Uma pessoa só, presa a outra coisa (o Toni no carro). poses: matrizes já armadas; mostra(a, b, k) mistura duas. */
export function passageiro(M, J, buf, poses, abrigo) {
  const w = NO * 3, d = new Float32Array(w * poses.length * 4); poses.forEach((m, i) => d.set(m, i * w * 4)); const tx = new T.DataTexture(d, w, poses.length, T.RGBAFormat, T.FloatType); tx.needsUpdate = true; const u = { uPaleta: { value: tx }, aPose: { value: new T.Vector4(0, 0, 0, 1) }, aT1: { value: new T.Vector4(1, 1, 1, 1) }, aT2: { value: new T.Vector4(1, 1, 1, 1) } }, g = modeloGente(J, buf), mat = M.tinta(GENTE_V, GENTE_F, abrigo ? Object.assign({ uAbrigo: { value: abrigo } }, u) : u, { side: T.DoubleSide, def: abrigo ? { ABRIGO: 1 } : {} }), matS = M.tinta(GENTE_S, FUNDO_F, u, { luz: false, side: T.DoubleSide }), m = new T.Mesh(g[0], mat), s = new T.Mesh(g[1], matS); m.frustumCulled = s.frustumCulled = false; matS.colorWrite = false;
  /* o mesmo corpo sem cabeça nem pescoço, para quando se vê pelos olhos dele */
  const todo = g[0].index, os = g[0].attributes.aOsso.array, pe = g[0].attributes.aPeso.array, alto = i => { let v = 0; for (let k = 0; k < 4; k++) if (os[i * 4 + k] === 4 || os[i * 4 + k] === 3) v += pe[i * 4 + k]; return v > 90; }, I = []; for (let i = 0; i < todo.array.length; i += 3) if (!alto(todo.array[i]) && !alto(todo.array[i + 1]) && !alto(todo.array[i + 2])) I.push(todo.array[i], todo.array[i + 1], todo.array[i + 2]); const sem = new T.BufferAttribute(new todo.array.constructor(I), 1);
  return { m, s, u, g, pose(i, p) { d.set(p, i * w * 4); tx.needsUpdate = true; }, cabeca(v) { const i = v ? todo : sem; if (g[0].index !== i) g[0].setIndex(i); }, mostra(f) { const a = Math.floor(lim(f, 0, poses.length - 1.0001)); u.aPose.value.set(a, Math.min(a + 1, poses.length - 1), lim(f, 0, poses.length - 1) - a, 1); } };
}

/* Congela uma pessoa numa pose e mete-a na malha do mundo (estátuas): custa o mesmo que uma parede. */
export function estatica(malha, J, buf, pose, o) {
  const g = modeloGente(J, buf)[o.nivel || 0], p = g.attributes.position.array, n = g.attributes.normal.array, os = g.attributes.aOsso.array, pe = g.attributes.aPeso.array, c = g.attributes.aCor.array, m = pose, e = (o.e || 1), C = Math.cos(o.h || 0), S = Math.sin(o.h || 0), b = malha.nv, nv = p.length / 4;
  for (let i = 0; i < nv; i++) { let x = 0, y = 0, z = 0, a = 0, d = 0, f = 0; const X = p[i * 4] / 4000, Yy = p[i * 4 + 1] / 4000, Zz = p[i * 4 + 2] / 4000, nx = n[i * 4], ny = n[i * 4 + 1], nz = n[i * 4 + 2]; for (let k = 0; k < 4; k++) { const w = pe[i * 4 + k] / 255; if (!w) continue; const q = os[i * 4 + k] * 12; x += w * (m[q] * X + m[q + 1] * Yy + m[q + 2] * Zz + m[q + 3]); y += w * (m[q + 4] * X + m[q + 5] * Yy + m[q + 6] * Zz + m[q + 7]); z += w * (m[q + 8] * X + m[q + 9] * Yy + m[q + 10] * Zz + m[q + 11]); a += w * (m[q] * nx + m[q + 1] * ny + m[q + 2] * nz); d += w * (m[q + 4] * nx + m[q + 5] * ny + m[q + 6] * nz); f += w * (m[q + 8] * nx + m[q + 9] * ny + m[q + 10] * nz); }
    const l = Math.hypot(a, d, f) || 1; malha.ponto(o.x + (x * C - z * S) * e, o.y + y * e, o.z + (x * S + z * C) * e, (a * C - f * S) / l, d / l, (a * S + f * C) / l, 0, 0, o.cor || [c[i * 4], c[i * 4 + 1], c[i * 4 + 2]], c[i * 4 + 3] / 255, o.mat); }
  for (const i of g.index.array) malha.i.push(b + i);
}
