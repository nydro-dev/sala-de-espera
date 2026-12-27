/* Sala de Espera — Dívida, a parte sem ecrã: o mapa de Delães (js/data/delaes.js), o carro, as paredes, o trânsito, quem persegue,
   o caminho mais curto e as missões. Não toca no ecrã, no armazenamento nem no relógio; o acaso vem de fora (semente).
   Metros e segundos. O chão é o plano x (este), z (sul), e y para cima; o rumo h cresce para a direita. */
(function (raiz) {
  "use strict";
  const LG = raiz.SalaLogica = raiz.SalaLogica || {};
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, hip = Math.hypot, PI2 = Math.PI * 2;
  const giro = a => { a %= PI2; return a > Math.PI ? a - PI2 : a < -Math.PI ? a + PI2 : a; };
  const acaso = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const DT = 1 / 60;

  /* ---------- O mapa ----------
     Ruas: c é a classe (0 nacional, 1 principal, 2 rua, 3 serviço, 4 terra, 5 carreiro, 6 passeio), l a largura, P os pontos, S o caminho até cada um. */
  const CELA = 20; let M = null;
  function pontos(d) { const o = new Float32Array(d.length); let x = 0, z = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; z += d[i + 1]; o[i] = x / 10; o[i + 1] = z / 10; } return o; }
  const bytes = t => { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b; };
  class Grelha {
    constructor(t) { this.t = t; this.m = new Map(); }
    chave(i, j) { return (i + 4096) * 8192 + j + 4096; }
    poe(x0, z0, x1, z1, v) { const t = this.t; for (let i = Math.floor(Math.min(x0, x1) / t); i <= Math.floor(Math.max(x0, x1) / t); i++) for (let j = Math.floor(Math.min(z0, z1) / t); j <= Math.floor(Math.max(z0, z1) / t); j++) { const k = this.chave(i, j), l = this.m.get(k); if (l) l.push(v); else this.m.set(k, [v]); } }
    perto(x, z, r, f) { const t = this.t; for (let i = Math.floor((x - r) / t); i <= Math.floor((x + r) / t); i++) for (let j = Math.floor((z - r) / t); j <= Math.floor((z + r) / t); j++) { const l = this.m.get(this.chave(i, j)); if (l) for (const v of l) f(v); } }
  }
  function mapa() {
    if (M) return M; const D = raiz.SALA_DELAES, [x0, z0, NX, NZ, P] = D.g, H = new Float32Array(NX * NZ), b = new Int8Array(bytes(D.h).buffer);
    for (let j = 0, col = 0; j < NZ; j++) { col += D.hc[j]; let q = col; for (let i = 0; i < NX; i++) { q += b[j * NX + i]; H[j * NX + i] = D.h0 + q * .06; } }
    const chao = new Uint8Array(NX * NZ); { let n = 0; D.k.replace(/([a-i])([0-9a-f]+)\.|(\d)/g, (m, a, k, d) => { if (a) { const v = a.charCodeAt(0) - 97, f = n + parseInt(k, 16); chao.fill(v, n, f); n = f; } else chao[n++] = +d; return ""; }); }
    const ruas = D.r.map(([c, l, nome, f, a, b, d], i) => { const P = pontos(d), n = P.length / 2, S = new Float32Array(n); for (let k = 1; k < n; k++) S[k] = S[k - 1] + hip(P[k * 2] - P[k * 2 - 2], P[k * 2 + 1] - P[k * 2 - 1]); return { i, c, l: l / 10, nome: nome ? D.nomes[nome - 1] : "", so: !!(f & 1), pedra: !!(f & 2), rot: !!(f & 4), a, b, P, S, n, L: S[n - 1] }; });
    const nos = Array.from({ length: D.nn }, () => ({ x: 0, z: 0, s: [] })); for (const r of ruas) { const p = nos[r.a], q = nos[r.b]; p.x = r.P[0]; p.z = r.P[1]; q.x = r.P[r.n * 2 - 2]; q.z = r.P[r.n * 2 - 1]; p.s.push({ r, d: 1, vai: r.b }); q.s.push({ r, d: -1, vai: r.a }); }
    const casas = D.e.map(([t, f, d]) => ({ t, f, P: pontos(d) })), a = new Int16Array(bytes(D.a).buffer), arv = []; for (let i = 0; i < a.length; i += 3) arv.push([a[i] / 10, a[i + 1] / 10, a[i + 2] / 10]);
    const gr = new Grelha(CELA), gp = new Grelha(CELA), ga = new Grelha(CELA), jogo = pontos(D.jogo), limite = pontos(D.lim), muros = D.mu.map(([t, d]) => ({ t, P: pontos(d) }));
    for (const r of ruas) for (let k = 0; k < r.n - 1; k++) { const x0 = r.P[k * 2], z0 = r.P[k * 2 + 1], x1 = r.P[k * 2 + 2], z1 = r.P[k * 2 + 3]; gr.poe(x0, z0, x1, z1, { r, k, x0, z0, x1, z1 }); }
    const parede = (P, fecha, q) => { const n = P.length / 2; for (let k = 0; k < (fecha ? n : n - 1); k++) { const j = (k + 1) % n, x0 = P[k * 2], z0 = P[k * 2 + 1], x1 = P[j * 2], z1 = P[j * 2 + 1]; if (x0 !== x1 || z0 !== z1) gp.poe(x0, z0, x1, z1, { x0, z0, x1, z1, q }); } };
    for (const c of casas) parede(c.P, true, 1); for (const m of muros) parede(m.P, false, 2); parede(jogo, true, 3); for (const t of arv) if (t[2] > 4) ga.poe(t[0], t[1], t[0], t[1], t);
    M = { x0, z0, NX, NZ, P, H, chao, ruas, nos, casas, arv, muros, jogo, limite, gr, gp, ga, nomes: D.nomes, passadeiras: pontos(D.pas), paragens: pontos(D.par), rio: D.rio.map(([d, h]) => ({ P: pontos(d), h: h.map(v => v / 10) })) };
    /* as ruas que contam para "Conhecer Delães": com nome, de alcatrão, e pelo menos quarenta metros dentro da freguesia */
    const den = new Map(); for (const r of ruas) if (r.nome && r.c < 4) for (let s = 2; s < r.L; s += 4) { em(r, s, T); if (dentro(limite, T.x, T.z)) den.set(r.nome, (den.get(r.nome) || 0) + 4); } M.contam = [...den].filter(([, l]) => l >= 40).map(([n]) => n).sort((a, b) => a.localeCompare(b, "pt"));
    return M;
  }
  const T = {};
  function dentro(P, x, z) { let r = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if (P[i + 1] > z !== P[j + 1] > z && x < (P[j] - P[i]) * (z - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) r = !r; return r; }
  /* A altura do chão, pelos mesmos triângulos que se desenham. */
  function altura(x, z) { const m = M; let u = (x - m.x0) / m.P, v = (z - m.z0) / m.P, i = Math.floor(u), j = Math.floor(v); i = lim(i, 0, m.NX - 2); j = lim(j, 0, m.NZ - 2); u = lim(u - i, 0, 1); v = lim(v - j, 0, 1); const k = j * m.NX + i, a = m.H[k], b = m.H[k + 1], c = m.H[k + m.NX], d = m.H[k + m.NX + 1]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); }
  const terreno = (x, z) => M.chao[lim(Math.round((z - M.z0) / M.P), 0, M.NZ - 1) * M.NX + lim(Math.round((x - M.x0) / M.P), 0, M.NX - 1)];
  /* O ponto de uma rua a s metros do princípio, e para onde ela aponta. */
  function em(r, s, o) { s = lim(s, 0, r.L); let a = 0, b = r.n - 1; while (b - a > 1) { const m = a + b >> 1; if (r.S[m] <= s) a = m; else b = m; } const l = r.S[b] - r.S[a] || 1, t = (s - r.S[a]) / l, P = r.P; o.x = P[a * 2] + (P[b * 2] - P[a * 2]) * t; o.z = P[a * 2 + 1] + (P[b * 2 + 1] - P[a * 2 + 1]) * t; o.tx = (P[b * 2] - P[a * 2]) / l; o.tz = (P[b * 2 + 1] - P[a * 2 + 1]) / l; return o; }
  /* A rua mais perto: { r, s, d (distância ao eixo), fora (quanto se está fora dela; negativo dentro) } */
  function rua(x, z, raio = 30, max = 5) { let m = null, mf = 1e9; M.gr.perto(x, z, raio, g => { if (g.r.c > max) return; const dx = g.x1 - g.x0, dz = g.z1 - g.z0, l2 = dx * dx + dz * dz || 1, t = lim(((x - g.x0) * dx + (z - g.z0) * dz) / l2, 0, 1), d = hip(x - g.x0 - dx * t, z - g.z0 - dz * t), f = d - g.r.l / 2; if (f < mf) { mf = f; m = m || {}; m.r = g.r; m.k = g.k; m.t = t; m.d = d; m.fora = f; m.tx = dx; m.tz = dz; } }); if (m) { const l = hip(m.tx, m.tz) || 1; m.tx /= l; m.tz /= l; m.s = m.r.S[m.k] + l * m.t; } return m; }

  /* ---------- O caminho mais curto ----------
     Pelas ruas onde passam carros; contra a mão custa mais, mas é permitido, porque quem joga também pode. */
  const RAPIDA = [1, 1.05, 1.25, 2, 2.6, 9, 40];
  function caminho(x, z, X, Z, soAlcatrao) {
    const max = soAlcatrao ? 3 : 4, A = rua(x, z, 160, max), B = rua(X, Z, 160, max); if (!A || !B) return null; const n = M.nos.length, d = new Float64Array(n).fill(1e12), de = new Array(n), feito = new Uint8Array(n), fila = new Set();
    const poe = (i, v, q) => { if (v < d[i]) { d[i] = v; de[i] = q; fila.add(i); } }, w = r => RAPIDA[r.c];
    if (A.r === B.r) return { P: troco(A.r, A.s, B.s), L: Math.abs(A.s - B.s) };
    poe(A.r.a, A.s * w(A.r), null); poe(A.r.b, (A.r.L - A.s) * w(A.r), null);
    while (fila.size) { let u = -1; for (const i of fila) if (u < 0 || d[i] < d[u]) u = i; fila.delete(u); feito[u] = 1; if (feito[B.r.a] && feito[B.r.b]) break; for (const e of M.nos[u].s) if (e.r.c <= max && !feito[e.vai]) poe(e.vai, d[u] + e.r.L * w(e.r) * (e.r.so && e.d < 0 ? 3 : 1), { u, e }); }
    const pa = d[B.r.a] + B.s * w(B.r), pb = d[B.r.b] + (B.r.L - B.s) * w(B.r); if (Math.min(pa, pb) > 1e11) return null; let i = pa < pb ? B.r.a : B.r.b; const partes = [troco(B.r, pa < pb ? 0 : B.r.L, B.s)]; while (de[i]) { const { u, e } = de[i]; partes.push(e.d > 0 ? troco(e.r, 0, e.r.L) : troco(e.r, e.r.L, 0)); i = u; } partes.push(troco(A.r, A.s, i === A.r.a ? 0 : A.r.L));
    const P = []; for (const t of partes.reverse()) for (const q of t) if (!P.length || hip(P[P.length - 1][0] - q[0], P[P.length - 1][1] - q[1]) > .3) P.push(q); let L = 0; for (let k = 1; k < P.length; k++) L += hip(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); return { P, L };
  }
  function troco(r, a, b) { const o = [], p = em(r, a, {}), q = em(r, b, {}); o.push([p.x, p.z]); if (a < b) { for (let k = 0; k < r.n; k++) if (r.S[k] > a && r.S[k] < b) o.push([r.P[k * 2], r.P[k * 2 + 1]]); } else for (let k = r.n - 1; k >= 0; k--) if (r.S[k] < a && r.S[k] > b) o.push([r.P[k * 2], r.P[k * 2 + 1]]); o.push([q.x, q.z]); return o; }

  /* ---------- O carro ----------
     vl é a velocidade para a frente e vt para o lado (direita positiva). O nariz vai para onde o volante pede, e os pneus trazem a velocidade atrás dele:
     quanto menos agarram (travão de mão, terra), mais o carro escorrega. */
  const PISOS = { alcatrao: { lado: 9.2, segura: 9, trava: 10.5, puxa: 1, arrasta: 0 }, pedra: { lado: 8, segura: 7.5, trava: 9, puxa: .95, arrasta: .1 }, terra: { lado: 6.4, segura: 4.6, trava: 7, puxa: .8, arrasta: .3 }, erva: { lado: 5.2, segura: 3.8, trava: 6, puxa: .6, arrasta: 1.6 } };
  const RAIO = 1, FRENTE = 1.15, EIXO = 2.55;
  function carro(x, z, h, o) { return Object.assign({ x, z, h, y: altura(x, z), vx: 0, vz: 0, r: 0, v: 0, vl: 0, vt: 0, vol: 0, ac: 0, tr: 0, mao: 0, desliza: 0, piso: "alcatrao", dano: 0, bate: 0, bx: 0, bz: 0, rr: false, forca: 6.4, topo: 43 }, o); }
  function passo(c, m, dt = DT) {
    const q = rua(c.x, c.z, 12, 5), p = PISOS[c.piso = !q || q.fora > .9 ? terreno(c.x, c.z) === 4 || terreno(c.x, c.z) === 8 ? "pedra" : "erva" : q.r.c > 3 ? "terra" : q.r.pedra ? "pedra" : "alcatrao"]; c.bate = 0; c.rua = q && q.fora < 4 ? q.r : null;
    c.vol += lim(m.vol - c.vol, -7 * dt, 7 * dt); c.ac += lim(m.ac - c.ac, -9 * dt, 6 * dt); c.tr += lim(m.tr - c.tr, -12 * dt, 10 * dt); c.mao += lim((m.mao ? 1 : 0) - c.mao, -6 * dt, 12 * dt);
    let fx = Math.cos(c.h), fz = Math.sin(c.h), vl = c.vx * fx + c.vz * fz, vt = -c.vx * fz + c.vz * fx; const av = Math.abs(vl), incl = (altura(c.x + fx * 2, c.z + fz * 2) - altura(c.x - fx * 2, c.z - fz * 2)) / 4;
    /* parado a travar, engata a marcha atrás; para voltar para a frente, acelera-se */
    if (vl < .6 && m.tr > .3 && m.ac < .2) c.rr = true; else if (m.ac > .2 && vl > -.8 || vl > 1.5) c.rr = false;
    let a = 0; if (c.rr) { if (m.tr > .1) a -= Math.max(0, 4.2 * c.tr * (1 + vl / 8)); if (m.ac > .2) a += p.trava * c.ac; } else { a += c.forca * c.ac * p.puxa * Math.max(0, 1 - av / c.topo) * (1 - .8 * c.mao) * (av > 14 ? 14 / av * .55 + .45 : 1); if (c.tr > 0 && vl > 0) a -= Math.min(p.trava * c.tr, vl / dt); }
    a -= 9.8 * incl * .8 + Math.sign(vl) * (p.arrasta * Math.min(1, av / 3) + .0011 * vl * vl + (m.ac < .1 && !c.rr ? .7 * Math.min(1, av / 2) : .06)) + p.arrasta * vl * .09; if (c.mao > .1 && av > .2) a -= Math.sign(vl) * Math.min(4.2 * c.mao, av / dt);
    if (!m.ac && !m.tr && av < .25 && Math.abs(incl) < .25) { a = 0; vl *= 1 - 8 * dt; } vl += a * dt; if (vl < -8) vl = -8;
    const maxA = .56 / (1 + av * av / 260), quer = lim(vl * Math.tan(c.vol * maxA) / EIXO * (1 + .75 * c.mao * Math.min(1, av / 7)), -2.6, 2.6), prende = p.lado * (1 + .55 * c.mao) / Math.max(av, 3), rq = lim(quer, -prende, prende); c.r += (rq - c.r) * Math.min(1, (c.mao > .3 ? 5 : 9) * dt); c.h = giro(c.h + c.r * dt);
    /* o que os pneus conseguem trazer de lado, por segundo */
    const antes = c.r * dt, nl = vl * Math.cos(antes) + vt * Math.sin(antes); let nt = vt * Math.cos(antes) - vl * Math.sin(antes); const seg = p.segura * (1 - .8 * c.mao); let puxa = -nt * Math.min(1, seg * dt); const teto = p.lado * 1.7 * (1 - .55 * c.mao) * dt; puxa = lim(puxa, -teto, teto); nt += puxa; vl = nl; vt = nt; fx = Math.cos(c.h); fz = Math.sin(c.h);
    c.vx = vl * fx - vt * fz; c.vz = vl * fz + vt * fx; c.x += c.vx * dt; c.z += c.vz * dt; c.vl = vl; c.vt = vt; c.desliza = lim((Math.abs(vt) - .9) / 5, 0, 1); paredes(c); c.v = hip(c.vx, c.vz); c.y += (altura(c.x, c.z) - c.y) * Math.min(1, 18 * dt); return c;
  }
  /* Um empurrão de (nx, nz), a contar de um ponto do carro que está a "braco" metros à frente do meio. */
  function choca(c, nx, nz, fundo, braco, mole = .18) { c.x += nx * fundo; c.z += nz * fundo; const vn = c.vx * nx + c.vz * nz; if (vn >= 0) return 0; const f = -vn; c.vx += nx * f * (1 + mole); c.vz += nz * f * (1 + mole); const tx = -nz, tz = nx, vt = c.vx * tx + c.vz * tz; c.vx -= tx * vt * .04; c.vz -= tz * vt * .04; const lado = (Math.cos(c.h) * nz - Math.sin(c.h) * nx) * Math.sign(braco); c.r = lim(c.r + lado * Math.min(f, 9) * .16, -2.2, 2.2); if (f > c.bate) { c.bate = f; c.bx = c.x + Math.cos(c.h) * braco - nx; c.bz = c.z + Math.sin(c.h) * braco - nz; } return f; }
  function paredes(c) {
    for (const b of [FRENTE, -FRENTE]) {
      let x = c.x + Math.cos(c.h) * b, z = c.z + Math.sin(c.h) * b;
      M.gp.perto(x, z, RAIO, g => { const dx = g.x1 - g.x0, dz = g.z1 - g.z0, t = lim(((x - g.x0) * dx + (z - g.z0) * dz) / (dx * dx + dz * dz), 0, 1), ex = x - g.x0 - dx * t, ez = z - g.z0 - dz * t, d = hip(ex, ez); if (d < RAIO && d > 1e-6) { const f = choca(c, ex / d, ez / d, RAIO - d, b); if (g.q === 3) c.limite = 1; else if (f > 2.5) c.dano += f; x = c.x + Math.cos(c.h) * b; z = c.z + Math.sin(c.h) * b; } });
      M.ga.perto(x, z, RAIO + .4, t => { const ex = x - t[0], ez = z - t[1], d = hip(ex, ez), R = RAIO * .85 + .25; if (d < R && d > 1e-6) { const f = choca(c, ex / d, ez / d, R - d, b); if (f > 2.5) c.dano += f; x = c.x + Math.cos(c.h) * b; z = c.z + Math.sin(c.h) * b; } });
    }
  }
  /* Dois carros: cada um são dois círculos. Devolve a força da pancada. */
  function encontro(a, b, ma = 1, mb = 1) {
    if (hip(a.x - b.x, a.z - b.z) > 5) return 0; let forca = 0;
    for (const i of [FRENTE, -FRENTE]) for (const j of [FRENTE, -FRENTE]) { const ex = a.x + Math.cos(a.h) * i - b.x - Math.cos(b.h) * j, ez = a.z + Math.sin(a.h) * i - b.z - Math.sin(b.h) * j, d = hip(ex, ez), R = 1.9; if (d >= R || d < 1e-6) continue; const nx = ex / d, nz = ez / d, vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz, pa = mb / (ma + mb), pb = ma / (ma + mb), g = R - d; a.x += nx * g * pa; a.z += nz * g * pa; b.x -= nx * g * pb; b.z -= nz * g * pb; if (vn < 0) { const J = -vn * 1.25; a.vx += nx * J * pa; a.vz += nz * J * pa; b.vx -= nx * J * pb; b.vz -= nz * J * pb; a.r = lim((a.r || 0) + (Math.cos(a.h) * nz - Math.sin(a.h) * nx) * Math.sign(i) * -vn * .09 * pa, -2, 2); b.r = lim((b.r || 0) - (Math.cos(b.h) * nz - Math.sin(b.h) * nx) * Math.sign(j) * -vn * .09 * pb, -2, 2); forca = Math.max(forca, -vn); a.bx = b.bx = a.x - nx; a.bz = b.bz = a.z - nz; } }
    if (forca > a.bate) a.bate = forca; if (forca > 2.5) a.dano = (a.dano || 0) + forca; return forca;
  }
  /* Há parede entre dois pontos? Devolve até onde se vê (0 a 1). */
  function vista(x, z, X, Z) { let m = 1; const dx = X - x, dz = Z - z; M.gp.perto((x + X) / 2, (z + Z) / 2, Math.max(Math.abs(dx), Math.abs(dz)) / 2 + .1, g => { if (g.q === 3) return; const ex = g.x1 - g.x0, ez = g.z1 - g.z0, q = dx * ez - dz * ex; if (!q) return; const t = ((g.x0 - x) * ez - (g.z0 - z) * ex) / q, u = ((g.x0 - x) * dz - (g.z0 - z) * dx) / q; if (t > 0 && t < m && u >= 0 && u <= 1) m = t; }); return m; }

  /* ---------- Trânsito ----------
     Cada carro segue pela sua faixa a olhar para um ponto uns metros à frente, trava para quem lá estiver e escolhe ao acaso nos cruzamentos.
     Só existem à volta de quem joga: aparecem longe, ou fora da vista, e desaparecem quando ficam para trás. */
  const ANDA = [13.5, 12, 8.8, 5];
  function transito(n, semente) {
    const R = acaso(semente || 7), L = [], p = {}, q = {}; let espera = 0;
    const saidas = (no, veio) => M.nos[no].s.filter(e => e.r !== veio && e.r.c < 3 && !(e.r.so && e.d < 0) && e.r.L > 3);
    function nasce(j, primeiro) {
      for (let k = 0; k < 24; k++) {
        const a = R() * PI2, d = primeiro ? 40 + R() * 240 : 130 + R() * 170, m = rua(j.x + Math.cos(a) * d, j.z + Math.sin(a) * d, 25, 2); if (!m || m.r.L < 25 || !dentro(M.jogo, j.x + Math.cos(a) * d, j.z + Math.sin(a) * d)) continue; const dir = m.r.so || R() < .5 ? 1 : -1; em(m.r, m.s, p); const D = hip(p.x - j.x, p.z - j.z); if (D < (primeiro ? 35 : 110) || L.some(t => hip(t.x - p.x, t.z - p.z) < 18)) continue; if (!primeiro && D < 190 && ((p.x - j.x) * Math.cos(j.h) + (p.z - j.z) * Math.sin(j.h)) > 0 && vista(j.x, j.z, p.x, p.z) >= 1) continue;
        const o = faixa(m.r, dir), t = carro(p.x - p.tz * dir * o, p.z + p.tx * dir * o, Math.atan2(p.tz * dir, p.tx * dir)); Object.assign(t, { r: m.r, dir, s: m.s, vq: 6, cor: Math.floor(R() * 8), forma: R() < .22 ? 1 : 0, genio: .85 + R() * .3, parado: 0, preso: 0, velo: 0, yaw: 0, liga: 0 }); t.via = m.r; t.r = 0; t.vq = ANDA[m.r.c] * .6; escolhe(t); L.push(t); return;
      }
    }
    const faixa = (r, d) => r.so ? 0 : Math.min(r.l / 4, 1.8);
    function escolhe(t) { const no = t.dir > 0 ? t.via.b : t.via.a, l = saidas(no, t.via); t.seg = l.length ? l[Math.floor(R() * l.length)] : null; }
    /* o ponto da faixa d metros à frente, já a contar com a rua a seguir */
    function mira(t, d, o) { let r = t.via, s = t.s + t.dir * d, dir = t.dir; const falta = dir > 0 ? s - r.L : -s; if (falta > 0 && t.seg) { r = t.seg.r; dir = t.seg.d; s = dir > 0 ? falta : r.L - falta; } em(r, s, o); const f = faixa(r, dir); o.x -= o.tz * dir * f; o.z += o.tx * dir * f; o.dx = o.tx * dir; o.dz = o.tz * dir; return o; }
    return {
      L, acaso: R, enche(j, k = n) { while (L.length < k) { const a = L.length; nasce(j, true); if (L.length === a) break; } },
      anda(dt, j, outros) {
        espera -= dt; if (espera <= 0 && L.length < n) { espera = .5; nasce(j, false); }
        for (let i = L.length - 1; i >= 0; i--) {
          const t = L[i], D = hip(t.x - j.x, t.z - j.z); if (D > 340 || t.parado > 14 && D > 60) { L.splice(i, 1); continue; }
          if (t.parado > 0) { /* levou uma pancada: escorrega, para e fica com os quatro piscas */ t.parado += dt; const a = Math.max(0, 1 - 1.9 * dt); t.vx *= a; t.vz *= a; t.r = (t.r || 0) * Math.max(0, 1 - 2.5 * dt); t.h = giro(t.h + t.r * dt); t.x += t.vx * dt; t.z += t.vz * dt; t.bate = 0; paredes(t); t.v = hip(t.vx, t.vz); t.y = altura(t.x, t.z); t.trava = true; if (t.parado > 7 && t.v < .3 && t.leve) { const m = rua(t.x, t.z, 14, 2); if (m && m.r === t.via) { t.parado = 0; t.s = m.s; t.r = 0; } } continue; }
          const c = Math.cos(t.h), s = Math.sin(t.h), v = t.v; mira(t, 3.5 + v * .45, p); mira(t, 6 + v * 1.7, q); const vira = Math.abs(giro(Math.atan2(q.dz, q.dx) - t.h)); let alvo = ANDA[t.via.c] * t.genio / (1 + vira * 2.1); const falta = t.dir > 0 ? t.via.L - t.s : t.s; if (falta < 4 + v * 1.4 && t.seg && t.seg.r.c < t.via.c) alvo = Math.min(alvo, 3.2); if (!t.seg && falta < 12) alvo = Math.min(alvo, 2.5);
          /* quem vai à frente */
          let livre = 99; const olha = o => { if (o === t) return; const dx = o.x - t.x, dz = o.z - t.z, f = dx * c + dz * s, l = -dx * s + dz * c; if (f > 0 && f < 9 + v * 1.8 && Math.abs(l + f * 0) < 1.75) { const mesmo = Math.cos(o.h - t.h) > -.3 || o.v < 2; if (mesmo) livre = Math.min(livre, f - 5); } }; for (const o of L) olha(o); for (const o of outros) olha(o); if (livre < 90) alvo = Math.min(alvo, Math.max(0, livre * .7));
          t.preso = v < .4 && livre < 3 ? t.preso + dt : 0; if (t.preso > 9 && D > 45) { L.splice(i, 1); continue; } if (t.preso > 2.5 && t.preso - dt <= 2.5) t.buzina = true;
          const a = lim(alvo - v, -8.5 * dt, 2.6 * dt); t.trava = a < -1.2 * dt || alvo < .5; t.v = v + a; const e = giro(Math.atan2(p.z - t.z, p.x - t.x) - t.h), g = lim(e * 3.4, -2.2, 2.2) * Math.min(1, t.v / 2.5); t.h = giro(t.h + g * dt); t.vol = lim(e * 1.6, -1, 1); t.vx = Math.cos(t.h) * t.v; t.vz = Math.sin(t.h) * t.v; t.x += t.vx * dt; t.z += t.vz * dt; t.y = altura(t.x, t.z);
          em(t.via, t.s, q); t.s += t.dir * Math.max(.4 * t.v, (t.vx * q.tx + t.vz * q.tz) * t.dir) * dt; if (t.dir > 0 ? t.s >= t.via.L : t.s <= 0) { if (!t.seg) { /* beco: dá a volta */ if (D > 60) { L.splice(i, 1); continue; } t.dir = -t.dir; t.s = lim(t.s, .1, t.via.L - .1); } else { const x = t.dir > 0 ? t.s - t.via.L : -t.s; t.via = t.seg.r; t.dir = t.seg.d; t.s = t.dir > 0 ? x : t.via.L - x; } escolhe(t); }
          if (!dentro(M.jogo, t.x, t.z)) L.splice(i, 1);
        }
        /* pancadas entre eles e com os outros */
        for (const t of L) for (const o of outros) { if (o.fantasma) continue; const f = encontro(o, t, 1.15, 1); if (f > 1.2) { t.leve = f < 5; t.parado = t.parado > 0 ? Math.min(t.parado, 1) || .01 : .01; } }
      }
    };
  }

  /* ---------- Quem persegue ----------
     Conduz um carro igual ao de quem joga, com os mesmos comandos: vai pelas ruas até o ver, e depois direito a ele. */
  function perseguidor(x, z, h, o) {
    const c = carro(x, z, h, Object.assign({ forca: 7.2, topo: 40 }, o)); let rota = null, k = 0, tR = 0, preso = 0, foge = 0;
    c.t = 0; c.espera = 2.2; /* acende os faróis e só depois arranca */
    c.pensa = (j, dt) => {
      if (c.espera > 0) { c.espera -= dt; c.ve = true; return { vol: 0, ac: 0, tr: 1, mao: true }; }
      c.t += dt; const D = hip(j.x - c.x, j.z - c.z), cansa = lim((c.t - 25) / 60, 0, 1) /* com o tempo vai perdendo o rasto: quem foge bem acaba por escapar */, ve = D < 45 - 15 * cansa && vista(c.x, c.z, j.x, j.z) >= 1; let X, Z, v = 99; tR -= dt; c.ve = ve;
      if (ve) { const t = Math.min(1.1, D / 26); X = j.x + j.vx * t; Z = j.z + j.vz * t; rota = null; v = D < 9 ? Math.max(9, j.v + 4) : 34; }
      else { if (!rota || tR <= 0) { const q = caminho(c.x, c.z, j.x, j.z); rota = q && q.P; k = 0; tR = 1.4; } if (!rota) { X = j.x; Z = j.z; } else { const olha = 6 + c.v * .55; while (k < rota.length - 1 && hip(rota[k][0] - c.x, rota[k][1] - c.z) < olha) k++; X = rota[k][0]; Z = rota[k][1]; if (k) { /* o ponto da linha mesmo à distância de olhar */ const a = rota[k - 1], dx = X - a[0], dz = Z - a[1], l = hip(dx, dz) || 1; let t = l; while (t > 0 && hip(a[0] + dx * t / l - c.x, a[1] + dz * t / l - c.z) > olha) t -= 1; if (t > 0) { X = a[0] + dx * t / l; Z = a[1] + dz * t / l; } } const n = rota[Math.min(rota.length - 1, k + 1)], m = rota[Math.min(rota.length - 1, k + 3)], a1 = Math.atan2(n[1] - c.z, n[0] - c.x), a2 = Math.atan2(m[1] - n[1], m[0] - n[0]); v = lim(30 / (1 + 2.4 * Math.abs(giro(a2 - a1)) + 1.6 * Math.abs(giro(a1 - c.h))), 6, 30); } }
      const e = giro(Math.atan2(Z - c.z, X - c.x) - c.h); preso = c.v < 1.2 ? preso + dt : 0; if (preso > 1.1) { foge = 1; preso = 0; tR = 0; } if (foge > 0) { foge -= dt; return { vol: -Math.sign(e || 1), ac: 0, tr: 1, mao: false }; }
      v = Math.min(v, 34 / (1 + 2.2 * Math.abs(e))) * (1 - .56 * cansa); /* muito longe, acelera mais; muito perto, abranda um pouco: a perseguição quer-se renhida */ c.forca = D > 120 ? 9 : D < 25 ? 6 : 7.2; return { vol: lim(e * 2.1, -1, 1), ac: c.v < v ? 1 : 0, tr: c.v > v + 2 ? lim((c.v - v) / 6, 0, 1) : 0, mao: Math.abs(e) > 1.1 && c.v > 9 };
    };
    return c;
  }

  /* ---------- Missões ----------
     Uma missão é uma lista de passos. fala: mostra uma conversa e espera que ela acabe. vai: chegar a um sítio e parar (tempo: segundos para lá
     chegar; frágil: quanto a carga aguenta). foge: despistar quem persegue. O ecrã trata do que se vê; aqui decide-se o que acontece. */
  function missao(def) { return { def, i: -1, t: 0, falta: 0, dano0: 0, estado: "corre", perdeu: "", longe: 0, apanhado: 0, passo: null, novo: false }; }
  function segue(m, c) { m.i++; m.passo = m.def.passos[m.i] || null; m.t = 0; m.longe = m.apanhado = 0; m.novo = true; if (!m.passo) { m.estado = "feita"; return; } if (m.passo.fragil) m.dano0 = c.dano; if (m.passo.tempo) m.falta = m.passo.tempo; }
  const carga = (m, c) => { let f = 0; for (let i = m.i; i >= 0; i--) if (m.def.passos[i].fragil) { f = m.def.passos[i].fragil; break; } else if (m.def.passos[i].inteira === false) break; return f ? lim(1 - (c.dano - m.dano0) / f, 0, 1) : null; };
  function andaMissao(m, c, dt, mau) {
    const p = m.passo; if (!p || m.estado !== "corre" || p.t === "fala") return; m.t += dt; const q = carga(m, c); if (q === 0) { m.estado = "falhou"; m.perdeu = "A caixa partiu-se."; return; }
    if (p.tempo) { m.falta -= dt; if (m.falta <= 0) { m.falta = 0; m.estado = "falhou"; m.perdeu = "Chegaste tarde demais."; return; } }
    if (p.t === "vai") { if (hip(c.x - p.x, c.z - p.z) < (p.raio || 7) && c.v < 2.2) segue(m, c); }
    else if (p.t === "foge" && mau) { const D = hip(c.x - mau.x, c.z - mau.z); m.longe = D > 150 || D > 85 && !mau.ve ? m.longe + dt : Math.max(0, m.longe - dt * 2); /* apanhado: encostado e quase parado */ m.apanhado = D < 7 && c.v < 2.5 ? m.apanhado + dt : Math.max(0, m.apanhado - dt); if (m.longe >= (p.segundos || 6)) segue(m, c); else if (m.apanhado >= 2.6) { m.estado = "falhou"; m.perdeu = "Apanharam-te."; } }
  }
  /* Um biscate: levar uma encomenda a uma rua ao acaso, com tempo à justa. */
  function biscate(c, R) { const l = M.ruas.filter(r => r.c < 3 && r.nome && r.L > 30 && M.contam.includes(r.nome)), p = {}; for (let k = 0; k < 60; k++) { const r = l[Math.floor(R() * l.length)], s = r.L * (.25 + .5 * R()); em(r, s, p); if (!dentro(M.limite, p.x, p.z)) continue; const q = caminho(c.x, c.z, p.x, p.z, true); if (!q || q.L < 500) continue; const o = Math.min(r.l / 4, 1.6), tempo = Math.round((22 + q.L / 11.5) / 5) * 5; return { id: "biscate", nome: "Biscate", paga: Math.round((40 + q.L * .085) / 5) * 5, passos: [{ t: "vai", x: p.x - p.tz * o, z: p.z + p.tx * o, sitio: r.nome, txt: "Leva a encomenda", tempo, fragil: 70 }] }; } return null; }

  /* ---------- Um condutor de confiança, para os testes e para medir as missões ---------- */
  function piloto(c, rota, est, arte = 1) { est.k = est.k || 0; const olha = 5 + c.v * .5; while (est.k < rota.length - 1 && hip(rota[est.k][0] - c.x, rota[est.k][1] - c.z) < olha) est.k++; const a = rota[Math.max(0, est.k - 1)], b = rota[est.k], fim = rota[rota.length - 1], D = hip(fim[0] - c.x, fim[1] - c.z); let X = b[0], Z = b[1]; { const dx = X - a[0], dz = Z - a[1], l = hip(dx, dz) || 1; let t = l; while (t > 0 && hip(a[0] + dx * t / l - c.x, a[1] + dz * t / l - c.z) > olha) t -= .5; if (t > 0) { X = a[0] + dx * t / l; Z = a[1] + dz * t / l; } } const e = giro(Math.atan2(Z - c.z, X - c.x) - c.h); let v = 17 * arte / (1 + 2 * Math.abs(e)); for (let k = est.k, l = 0; k < rota.length - 2 && l < 35; k++) { const u = Math.atan2(rota[k + 1][1] - rota[k][1], rota[k + 1][0] - rota[k][0]), w = Math.atan2(rota[k + 2][1] - rota[k + 1][1], rota[k + 2][0] - rota[k + 1][0]); l += hip(rota[k + 1][0] - rota[k][0], rota[k + 1][1] - rota[k][1]); v = Math.min(v, 5 + 12 * arte / (1 + 2.5 * Math.abs(giro(w - u))) + l * .15); } if (D < 30) v = Math.min(v, D < 4 ? 0 : D * .5); est.preso = c.v < .5 && D > 7 ? (est.preso || 0) + DT : 0; if (est.preso > 1.5) est.re = 1.2; if (est.re > 0) { est.re -= DT; est.preso = 0; return { vol: -Math.sign(e || 1), ac: 0, tr: 1, mao: false }; } return { vol: lim(e * 2, -1, 1), ac: c.v < v ? 1 : 0, tr: c.v > v + 1 ? lim((c.v - v) / 4, .3, 1) : 0, mao: false }; }

  LG.divida = { DT, mapa, altura, terreno, em, rua, caminho, dentro, carro, passo, encontro, vista, transito, perseguidor, missao, segue, andaMissao, carga, biscate, piloto, acaso, giro };
})(globalThis);
