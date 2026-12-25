/* Fuga do hospital — as regras, sem ecrã: o mapa, quem anda nele, o que cada um vê e ouve, e o que acontece a cada passo (60 por segundo).
   Um metro é uma casa do mapa; x cresce para a direita e z para baixo. Os ângulos são em radianos, a partir da direita, no sentido dos ponteiros do relógio.
   O mesmo nível com os mesmos comandos dá sempre a mesma fuga: não há sorte, nem relógio, nem Math.random.
   js/fuga/cena.js desenha isto, js/fuga/jogo.js dá-lhe os comandos e testes/fuga.teste.mjs joga os níveis sozinho. */
(function (G) {
  "use strict";
  const L = G.SalaLogica || (G.SalaLogica = {}), DT = 1 / 60, PI2 = Math.PI * 2;
  const ANDA = 2.1, CORRE = 4.2, NO_CARRO = 1.65, RAIO = .27, APANHA = .62, LIMIAR = .62, VIAGEM = 1.7; /* LIMIAR: daqui para cima, o comando é correr */
  /* Quem está de serviço. abre: abertura do olhar; ve: até onde vê com luz; ronda, busca e caca: a velocidade de cada estado (m/s). */
  const TIPOS = {
    enfermagem: { abre: 1.3, ve: 5, ronda: 1.35, busca: 2, caca: 3.5 },
    seguranca: { abre: .95, ve: 7, ronda: 1.5, busca: 2.3, caca: 3.7 },
    medico: { abre: 1.15, ve: 4.2, ronda: 1.9, busca: 2.1, caca: 3.4 }
  };
  const ALTOS = "#avq", BAIXOS = "bdcpm", CAMARA = { abre: .8, ve: 6.5 };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, volta = a => { a = (a + Math.PI) % PI2; return (a < 0 ? a + PI2 : a) - Math.PI; };
  /* Contas próprias, só com + − × ÷ e raiz quadrada: Math.sin e companhia dão a última casa diferente de browser para browser, e o servidor tem de poder repetir uma fuga igualzinha. */
  const MEIO = Math.PI / 2, hip = (a, b) => Math.sqrt(a * a + b * b);
  function sen(a) { a = volta(a); if (a > MEIO) a = Math.PI - a; else if (a < -MEIO) a = -Math.PI - a; const q = a * a; return a * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156)))))); }
  const cosn = a => sen(a + MEIO);
  function ang(z, x) { const a = Math.abs(x), b = Math.abs(z), m = Math.max(a, b); if (!m) return 0; let t = Math.min(a, b) / m, r = 0; if (t > .41421356) { t = (t - 1) / (t + 1); r = Math.PI / 4; } const q = t * t; r += t * (1 - q * (1 / 3 - q * (1 / 5 - q * (1 / 7 - q * (1 / 9 - q * (1 / 11 - q / 13)))))); if (b > a) r = MEIO - r; if (x < 0) r = Math.PI - r; return z < 0 ? -r : r; }
  /* Quanto se aproxima do fim, num passo, o que tende para ele com a pressa g: 1 − e^(−g·DT). */
  const suave = g => { const x = g * DT; let s = 0, t = 1; for (let i = 1; i < 14; i++) { t *= -x / i; s -= t; } return s; }, S1 = suave(1.2), S2 = suave(1.5), S8 = suave(8), S14 = suave(14), S15 = suave(15), S20 = suave(20);
  const dist = (a, b) => hip(a.x - b.x, a.z - b.z);

  /* ---------- O mapa ----------
     # parede   % vidro (vê-se através)   + porta automática   x porta com cartão   E saída
     b cadeiras   d balcão   c maca   p planta   m mesa: baixos, só tapam quem anda agachado
     a armário (esconde)   v máquina de café (faz barulho)   q quadro das câmaras   i interruptor (no chão, ao pé da parede)
     o candeeiro   O candeeiro que o interruptor apaga   k cartão   * pastel de nata   r carro da roupa   @ partida
     t brinquedo que apita se o pisarem   u elevador (dois por mapa, um leva ao outro)   j bata branca
     As outras maiúsculas são sítios com nome, usados nas rondas. */
  function mapa(N) {
    const ls = N.mapa, w = ls[0].length, h = ls.length, M = { w, h, c: [], alto: new Uint8Array(w * h), baixo: new Uint8Array(w * h), solido: new Uint8Array(w * h), portas: [], armarios: [], maquinas: [], quadros: [], interruptores: [], luzes: [], carros: [], brinquedos: [], elevadores: [], batas: [], sitios: {}, partida: null, saida: null, cartao: null, pastel: null };
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      const ch = ls[z][x], i = z * w + x, p = { x: x + .5, z: z + .5, i }; M.c.push(ch);
      if (ALTOS.includes(ch)) M.alto[i] = M.solido[i] = 1; else if (BAIXOS.includes(ch)) M.baixo[i] = M.solido[i] = 1; else if (ch === "%" || ch === " ") M.solido[i] = 1;
      if (ch === "+" || ch === "x") M.portas.push(Object.assign(p, { abre: 0, chave: ch === "x", solta: false, lado: ls[z][x - 1] === "#" || ls[z][x - 1] === "%" || ls[z][x - 1] === ch ? "x" : "z" }));
      else if (ch === "a") M.armarios.push(p); else if (ch === "v") M.maquinas.push(Object.assign(p, { espera: 0, cai: 0 })); else if (ch === "q") M.quadros.push(p); else if (ch === "i") M.interruptores.push(p);
      else if (ch === "o" || ch === "O") M.luzes.push(Object.assign(p, { r: N.alcance || 5.5, troca: ch === "O", acesa: true })); else if (ch === "r") M.carros.push(p); else if (ch === "t") M.brinquedos.push(Object.assign(p, { espera: 0 })); else if (ch === "u") M.elevadores.push(p); else if (ch === "j") M.batas.push(p); else if (ch === "@") M.partida = p; else if (ch === "E") M.saida = p; else if (ch === "k") M.cartao = p; else if (ch === "*") M.pastel = p;
      else if (/[A-Z]/.test(ch)) M.sitios[ch] = p;
    }
    return M;
  }

  /* Uma rota escreve-se com os sítios e, a seguir a cada um, os segundos que lá se fica: "A2B" vai de A a B e fica 2 s em A. */
  const rota = (M, r) => [...r.matchAll(/([A-Z])(\d*)/g)].map(m => { const s = M.sitios[m[1]]; if (!s) throw new Error("Falta o sítio " + m[1]); return { x: s.x, z: s.z, pausa: +m[2] || 0 }; });
  function nova(N) {
    const M = mapa(N), S = { N, M, t: 0, fim: "", ev: [], vistos: 0, cartao: false, pastel: false, semCamaras: 0, alarme: 0, trancada: false, avisou: -9, molhado: new Float32Array(M.w * M.h), perigo: 0,
      eu: { x: M.partida.x, z: M.partida.z, vx: 0, vz: 0, h: -Math.PI / 2, corre: false, esc: null, passo: 0, desliza: 0, forca: 0, luz: 1, bata: null }, gente: [], camaras: [], limpeza: [] };
    M.carros.forEach((c, k) => { S.M.carros[k] = { x: c.x, z: c.z, h: 0 }; });
    for (const g of N.gente || []) {
      const r = rota(M, g.rota), a = r[0], o = { x: a.x, z: a.z, h: g.olha != null ? g.olha * Math.PI / 180 : r[1] ? ang(r[1].z - a.z, r[1].x - a.x) : Math.PI / 2, rota: r, i: r.length > 1 && !a.pausa ? 1 : 0, pausa: a.pausa, vv: 0, passo: 0, cam: null, tcam: 0 };
      if (g.tipo === "limpeza") { o.carro = { x: a.x + cosn(o.h) * .85, z: a.z + sen(o.h) * .85 }; S.limpeza.push(o); continue; }
      Object.assign(o, { tipo: g.tipo || "enfermagem", T: Object.assign({}, TIPOS[g.tipo || "enfermagem"], g.muda), base: o.h, varre: (g.varre || 0) * Math.PI / 180, ritmo: g.ritmo || .8, modo: "ronda", susto: 0, alvo: null, viu: -9, para: 0, olhar: 0, teimoso: !!g.teimoso, cai: 0, atras: g.atras || 0, dorme: !!g.dorme });
      if (o.teimoso) { o.modo = "caca"; o.susto = 1; o.para = g.atraso || 1; o.alvo = { x: S.eu.x, z: S.eu.z }; } S.gente.push(o);
    }
    for (const c of N.camaras || []) { const s = M.sitios[c.em]; S.camaras.push({ x: s.x, z: s.z, base: c.olha * Math.PI / 180, varre: (c.varre || 0) * Math.PI / 180, ritmo: c.ritmo || .55, h: c.olha * Math.PI / 180, susto: 0, T: Object.assign({}, CAMARA, c.muda), viu: -9 }); }
    S.eu.luz = luzEm(S, S.eu.x, S.eu.z); return S;
  }

  /* ---------- Ver ---------- */
  const casa = (M, x, z) => { const a = Math.floor(x), b = Math.floor(z); return a < 0 || b < 0 || a >= M.w || b >= M.h ? -1 : b * M.w + a; };
  const portaDe = (M, i) => M.portas.find(p => p.i === i), fechada = (M, i) => { const c = M.c[i]; return (c === "+" || c === "x") && portaDe(M, i).abre < .5; };
  /* Um raio pelo mapa: a que distância bate no primeiro obstáculo alto e no primeiro baixo. A casa de onde parte não conta. */
  function raio(M, x, z, dx, dz, max, carros) {
    let a = Math.floor(x), b = Math.floor(z), baixo = Infinity; const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = Math.abs(1 / (dx || 1e-9)), iz = Math.abs(1 / (dz || 1e-9));
    let tx = (dx > 0 ? a + 1 - x : x - a) * ix, tz = (dz > 0 ? b + 1 - z : z - b) * iz, t = 0, alto = max;
    while (t < max) {
      if (tx < tz) { t = tx; tx += ix; a += sx; } else { t = tz; tz += iz; b += sz; } if (t >= max) break; if (a < 0 || b < 0 || a >= M.w || b >= M.h) { alto = t; break; }
      const i = b * M.w + a; if (M.alto[i] || fechada(M, i)) { alto = t; break; } if (M.baixo[i] && baixo === Infinity) baixo = t;
    }
    if (carros) for (const l of carros) { const c = l.carro, ox = c.x - x, oz = c.z - z, m = ox * dx + oz * dz, d2 = ox * ox + oz * oz - m * m, R = .5; if (m > 0 && d2 < R * R) { const q = m - Math.sqrt(R * R - d2); if (q < alto && q > .05) alto = q; } }
    return { alto, baixo };
  }
  const livre = (M, a, b) => { const d = hip(b.x - a.x, b.z - a.z); return d < .01 || raio(M, a.x, a.z, (b.x - a.x) / d, (b.z - a.z) / d, d).alto >= d - .02; };
  /* A luz num ponto, de 0 a 1 ou mais: cada candeeiro aceso que o alcança. No escuro vê-se metade. */
  function luzEm(S, x, z) { let l = S.N.ambiente == null ? .12 : S.N.ambiente; for (const c of S.M.luzes) if (c.acesa) { const d = hip(c.x - x, c.z - z); if (d < c.r && livre(S.M, c, { x, z })) { const k = 1 - d / c.r; l += k * k * 1.6; } } return l; }
  const alcance = (S, T) => T.ve * (.48 + .52 * lim((S.eu.luz - .14) / .3, 0, 1));
  /* De bata branca, passa-se por médico: só os médicos, que se conhecem todos, não se deixam enganar. Mas ninguém de bata anda a correr, e de perto vê-se que não é sua. */
  const PERTO_BATA = 1.5, enganado = (S, g) => !!S.eu.bata && g.tipo !== "medico" && g.modo !== "caca";
  /* Vê-me? 0 se não; senão, a pressa com que dá por mim (por segundo). */
  function ve(S, g) {
    const e = S.eu, dx = e.x - g.x, dz = e.z - g.z, d = hip(dx, dz), R = alcance(S, g.T); if (g.dorme || e.esc && e.esc.tipo !== "carro" || d > R) return 0;
    if (enganado(S, g) && d > PERTO_BATA && !e.corre) return 0;
    const mexe = hip(e.vx, e.vz) > .25; if (e.esc && !mexe) return 0; /* o carro da roupa, parado, é só um carro da roupa */
    const h = g.h + (g.olhar || 0); if (d > .75 && Math.abs(volta(ang(dz, dx) - h)) > g.T.abre / 2) return 0;
    const r = raio(S.M, g.x, g.z, dx / (d || 1), dz / (d || 1), d, S.limpeza); if (r.alto < d - .05) return 0; if (!g.camara && !e.corre && r.baixo < d - .3 && d > 1.4) return 0;
    return (e.esc ? .45 : 1) * (e.corre ? 1.5 : 1) / (.22 + .85 * d / R);
  }

  /* ---------- Andar ---------- */
  /* Empurra um círculo para fora do que é sólido. */
  function encosta(S, o, r, porta) {
    const M = S.M; for (let v = 0; v < 2; v++) for (let b = Math.floor(o.z - r); b <= Math.floor(o.z + r); b++) for (let a = Math.floor(o.x - r); a <= Math.floor(o.x + r); a++) {
      if (a < 0 || b < 0 || a >= M.w || b >= M.h) { o.x = lim(o.x, r, M.w - r); o.z = lim(o.z, r, M.h - r); continue; } const i = b * M.w + a; if (!M.solido[i] && !(porta && fechada(M, i))) continue;
      const px = lim(o.x, a, a + 1), pz = lim(o.z, b, b + 1), dx = o.x - px, dz = o.z - pz, d = hip(dx, dz); if (d >= r) continue;
      if (d > 1e-6) { const n = r - d; o.x += dx / d * n; o.z += dz / d * n; if (o.vx != null) { const q = (o.vx * dx + o.vz * dz) / d; if (q < 0) { o.vx -= q * dx / d; o.vz -= q * dz / d; } } }
      else { const e = o.x - a, w = a + 1 - o.x, n = o.z - b, s = b + 1 - o.z, m = Math.min(e, w, n, s); if (m === e) o.x = a - r; else if (m === w) o.x = a + 1 + r; else if (m === n) o.z = b - r; else o.z = b + 1 + r; }
    }
  }
  /* O caminho mais curto entre dois pontos, casa a casa, sem cortar esquinas; devolve os pontos por onde passar, ou null. */
  const FEITOS = new WeakMap(), VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function caminho(M, de, para) {
    const w = M.w, passa = i => i >= 0 && !M.solido[i] && !(M.c[i] === "x" && portaDe(M, i).abre < .5), a = casa(M, de.x, de.z); let b = casa(M, para.x, para.z);
    if (!passa(b)) { let m = -1, md = 9; for (const [x, z] of VIZ) { const i = casa(M, para.x + x, para.z + z); if (passa(i)) { const d = hip(i % w + .5 - de.x, (i / w | 0) + .5 - de.z) * .01 + hip(x, z); if (d < md) { md = d; m = i; } } } if (m < 0) return null; b = m; }
    /* A conta do fim para o princípio só depende de onde se vai e das portas de cartão já abertas: fica guardada, que muita gente vai muitas vezes ao mesmo sítio. */
    let solta = 0; for (const p of M.portas) if (p.chave) solta = solta * 2 + (p.abre < .5 ? 0 : 1); let m = FEITOS.get(M); if (!m || m.solta !== solta || m.size > 60) { FEITOS.set(M, m = new Map()); m.solta = solta; } let F = m.get(b);
    if (!F) {
      const D = new Float32Array(w * M.h).fill(1e9), V = new Int32Array(w * M.h).fill(-1), fila = [b]; D[b] = 0; m.set(b, F = { D, V });
      for (let k = 0; k < fila.length; k++) { const i = fila[k], x = i % w, z = i / w | 0; for (const [dx, dz] of VIZ) { const j = casa(M, x + dx + .5, z + dz + .5); if (!passa(j)) continue; if (dx && dz && (!passa(z * w + x + dx) || !passa((z + dz) * w + x))) continue; const d = D[i] + (dx && dz ? 1.4142 : 1); if (d < D[j] - 1e-4) { D[j] = d; V[j] = i; fila.push(j); } } }
    } const { D, V } = F;
    if (a < 0 || D[a] > 1e8) return null; const r = []; for (let i = a; i !== b;) { i = V[i]; r.push({ x: i % w + .5, z: (i / w | 0) + .5 }); } if (!r.length || passa(casa(M, para.x, para.z))) r.push({ x: para.x, z: para.z }); return r;
  }
  /* Uma pessoa a direito até p, sem roçar em nada? Vê-se com três linhas paralelas. */
  function desimpedido(M, a, p) { const d = hip(p.x - a.x, p.z - a.z); if (d < .05) return true; const dx = (p.x - a.x) / d, dz = (p.z - a.z) / d; for (const o of [0, .3, -.3]) for (let t = 0; t <= d; t += .2) { const i = casa(M, a.x + dx * t - dz * o, a.z + dz * t + dx * o); if (i < 0 || M.solido[i] || M.c[i] === "x" && portaDe(M, i).abre < .5) return false; } return true; }
  /* Leva g até p, à velocidade v. Devolve true quando chega. */
  function vai(S, g, p, v, gira) {
    if (hip(p.x - g.x, p.z - g.z) < .12) { g.vv = 0; return true; }
    if (!g.cam || g.tcam <= 0 || hip(g.para2.x - p.x, g.para2.z - p.z) > .6) { g.cam = caminho(S.M, g, p); g.tcam = .5; g.para2 = { x: p.x, z: p.z }; } g.tcam -= DT;
    if (!g.cam || !g.cam.length) { g.vv = 0; return true; } while (g.cam.length > 1 && (hip(g.cam[0].x - g.x, g.cam[0].z - g.z) < .15 || desimpedido(S.M, g, g.cam[1]))) g.cam.shift();
    const q = g.cam[0], h = ang(q.z - g.z, q.x - g.x), d = hip(q.x - g.x, q.z - g.z), dh = volta(h - g.h); g.h = volta(g.h + lim(dh, -gira * DT, gira * DT));
    const k = Math.abs(dh) > 1.2 ? .12 : 1; g.vv += lim(v * k - g.vv, -9 * DT, 6 * DT); const n = Math.min(d, g.vv * DT); g.x += (q.x - g.x) / d * n; g.z += (q.z - g.z) / d * n; g.passo += n; encosta(S, g, .24); if (d < .13 && g.cam.length === 1) { g.cam = null; return hip(p.x - g.x, p.z - g.z) < .7; } return false;
  }

  /* ---------- Barulho ---------- */
  function barulho(S, x, z, r, tipo) {
    S.ev.push({ e: "barulho", x, z, r, tipo });
    for (const g of S.gente) { if (g.modo === "caca" || g.cai > 0 || g.teimoso) continue; const d = hip(g.x - x, g.z - z); if (d > r * (livre(S.M, g, { x, z }) ? 1 : .7)) continue; if (g.dorme) { g.dorme = false; g.para = 1; g.modo = "curioso"; S.ev.push({ e: "acorda", x: g.x, z: g.z }); } if (g.modo !== "curioso") { g.para = .55; S.ev.push({ e: "ouviu", x: g.x, z: g.z }); } g.modo = "curioso"; g.alvo = { x, z }; g.olha = 0; g.cam = null; }
  }

  /* ---------- Quem está de serviço ---------- */
  function daCaca(S, g) { if (g.modo !== "caca") { S.vistos++; S.ev.push({ e: "visto", x: g.x, z: g.z }); g.para = .42; for (const o of S.gente) if (o !== g && o.modo !== "caca" && !o.cai && dist(o, g) < 6.5) { o.dorme = false; o.modo = "curioso"; o.alvo = { x: S.eu.x, z: S.eu.z }; o.para = .7; o.olha = 0; o.cam = null; } } g.modo = "caca"; g.alvo = { x: S.eu.x, z: S.eu.z }; g.susto = 1; }
  function pessoa(S, g) {
    const e = S.eu, T = g.T; if (g.dorme) { g.vv = 0; if (!e.esc && dist(g, e) < .8) { g.dorme = false; g.para = .9; g.modo = "curioso"; g.alvo = { x: e.x, z: e.z }; S.ev.push({ e: "acorda", x: g.x, z: g.z }); } return; } /* a dormir só se acorda com barulho, ou com um encontrão */
    const v = ve(S, g); if (g.cai > 0) { g.cai -= DT; g.vv = 0; if (g.cai <= 0) { g.cai = 0; g.para = .15; } return; }
    if (v) { g.viu = S.t; if (g.modo === "caca") g.alvo = { x: e.x, z: e.z }; else { g.susto = Math.min(1, g.susto + v * DT); if (g.susto >= 1) daCaca(S, g); } } else if (g.modo !== "caca") g.susto = Math.max(0, g.susto - DT * .45);
    if (g.para > 0) { g.para -= DT; g.vv = 0; if (g.alvo) g.h = volta(g.h + lim(volta(ang(g.alvo.z - g.z, g.alvo.x - g.x) - g.h), -7 * DT, 7 * DT)); return; }
    if (g.modo !== "caca") g.olhar *= .9;
    if (g.modo === "caca") {
      g.olhar = 0; if (g.teimoso || S.t - g.viu < 1.1 && !e.esc) g.alvo = { x: e.x, z: e.z }; if (e.esc && e.esc.tipo !== "elevador" && !e.esc.visto && S.t - g.viu < .35) e.esc.visto = true; /* quem me vê a entrar no armário não se deixa enganar */
      /* nas perseguições, quem vem atrás aperta quando fica longe e abranda um nada quando está quase: é sempre à justa */
      const perto = hip(e.x - g.x, e.z - g.z), i = casa(S.M, g.x, g.z); if (i >= 0 && S.molhado[i] > 0 && g.vv > 2.6) { g.cai = 1.5; g.cam = null; S.ev.push({ e: "tombo", x: g.x, z: g.z }); return; }
      if (perto < APANHA + (e.esc ? .55 : 0) && (!e.esc || e.esc.visto || g.teimoso) && (e.esc || livre(S.M, g, e))) { S.fim = "apanhado"; S.por = g; S.ev.push({ e: "apanhado" }); return; }
      if (vai(S, g, e.esc && e.esc.visto ? e : g.alvo, g.teimoso ? T.caca + lim((perto - 2) * .45, -.3, .8) : T.caca, 9) && !g.teimoso && S.t - g.viu > .5) { g.modo = "procura"; g.para = 0; g.olha = 0; g.base2 = g.h; g.susto = .5; S.ev.push({ e: "perdeu", x: g.x, z: g.z }); }
    } else if (g.modo === "curioso") {
      if (g.susto > .3 && v) { g.alvo = { x: e.x, z: e.z }; } if (vai(S, g, g.alvo, T.busca, 6)) { g.modo = "procura"; g.olha = 0; g.base2 = g.h; }
    } else if (g.modo === "procura") { g.vv = 0; g.olha += DT; g.h = volta(g.base2 + sen(g.olha * 2.1) * 1.5); if (g.olha > 3.2) { g.modo = "ronda"; g.cam = null; g.pausa = 0; g.alvo = null; S.ev.push({ e: "desistiu", x: g.x, z: g.z }); } }
    else {
      if (g.susto > .4 && v) { g.modo = "curioso"; g.alvo = { x: e.x, z: e.z }; g.para = .6; g.cam = null; S.ev.push({ e: "ouviu", x: g.x, z: g.z }); return; }
      const p = g.rota[g.i]; if (g.rota.length === 1) { if (vai(S, g, p, T.ronda, 4)) { const h = g.base + sen(S.t * g.ritmo) * g.varre; g.h = volta(g.h + lim(volta(h - g.h), -3 * DT, 3 * DT)); } return; }
      if (g.pausa > 0) { g.pausa -= DT; g.vv = 0; g.olhar = sen(g.pausa * 2.2) * .5; if (g.pausa <= 0) g.i = (g.i + 1) % g.rota.length; return; }
      if (vai(S, g, p, T.ronda, 3.6)) { if (p.pausa) g.pausa = p.pausa; else g.i = (g.i + 1) % g.rota.length; }
    }
  }
  function camara(S, c) {
    if (S.semCamaras > 0) { c.susto = 0; return; } c.camara = true; const v = ve(S, c);
    if (v) { c.viu = S.t; c.susto = Math.min(1, c.susto + v * .8 * DT); c.h = volta(c.h + lim(volta(ang(S.eu.z - c.z, S.eu.x - c.x) - c.h), -.7 * DT, .7 * DT)); /* fica a olhar para quem se mexe */
      if (c.susto >= 1 && S.alarme <= 0) { S.alarme = 5; S.vistos++; S.ev.push({ e: "alarme", x: c.x, z: c.z }); S.gente.filter(g => g.modo !== "caca" && !g.dorme).sort((a, b) => dist(a, S.eu) - dist(b, S.eu)).slice(0, 2).forEach(g => { g.modo = "curioso"; g.alvo = { x: S.eu.x, z: S.eu.z }; g.para = .4; g.cam = null; }); }
    } else { c.susto = Math.max(0, c.susto - DT * .5); if (S.t - c.viu > 1) { const h = c.base + sen(S.t * c.ritmo) * c.varre; c.h = volta(c.h + lim(volta(h - c.h), -1.2 * DT, 1.2 * DT)); } }
  }
  /* Quem limpa não faz queixa de ninguém: empurra o carro, tapa a vista e deixa o chão molhado. */
  function limpa(S, l) {
    const p = l.rota[l.i]; if (l.pausa > 0) { l.pausa -= DT; l.vv = 0; if (l.pausa <= 0) l.i = (l.i + 1) % l.rota.length; } else if (vai(S, l, p, .95, 2.2)) { if (p.pausa) l.pausa = p.pausa; else l.i = (l.i + 1) % l.rota.length; }
    l.carro.x = l.x + cosn(l.h) * .85; l.carro.z = l.z + sen(l.h) * .85; const i = casa(S.M, l.x - cosn(l.h) * .5, l.z - sen(l.h) * .5); if (i >= 0 && !S.M.solido[i] && l.vv > .2) S.molhado[i] = 11;
  }

  /* ---------- O que se pode fazer aqui (o botão) ---------- */
  function perto(S) {
    const e = S.eu, M = S.M, q = (l, r) => l.find(p => hip(p.x - e.x, p.z - e.z) < r); let p;
    if (e.esc) return e.esc.tipo === "elevador" ? null : { que: "sair", nome: "Sair", p: e }; if (M.elevadores.length > 1 && (p = q(M.elevadores, .9))) return { que: "elevador", nome: "Elevador", p }; if (!e.bata && (p = q(M.batas, .9))) return { que: "bata", nome: "Vestir a bata", p }; if ((p = q(M.carros, .85))) return { que: "carro", nome: "Esconder", p }; if ((p = q(M.armarios, 1.25))) return { que: "armario", nome: "Esconder", p };
    if ((p = q(M.maquinas, 1.35)) && p.espera <= 0) return { que: "maquina", nome: "Tirar café", p }; if ((p = q(M.quadros, 1.35)) && S.semCamaras <= 0) return { que: "quadro", nome: "Desligar câmaras", p };
    if ((p = q(M.interruptores, .95))) return { que: "luz", nome: M.luzes.some(l => l.troca && l.acesa) ? "Apagar a luz" : "Acender a luz", p }; return null;
  }
  function faz(S) {
    const e = S.eu, M = S.M, a = perto(S); if (!a) return; S.ev.push({ e: a.que, x: a.p.x, z: a.p.z });
    if (a.que === "sair") sai(S, null); else if (a.que === "carro") { e.esc = { tipo: "carro", c: a.p, visto: false }; e.x = a.p.x; e.z = a.p.z; e.vx = e.vz = 0; e.corre = false; }
    else if (a.que === "armario") { e.esc = { tipo: "armario", p: a.p, visto: false, de: { x: e.x, z: e.z }, t: 0 }; e.x = a.p.x; e.z = a.p.z; e.vx = e.vz = 0; e.corre = false; }
    else if (a.que === "elevador") { e.esc = { tipo: "elevador", p: a.p, para: M.elevadores.find(p => p !== a.p), visto: false, t: 0 }; e.x = a.p.x; e.z = a.p.z; e.vx = e.vz = 0; e.corre = false; }
    else if (a.que === "bata") e.bata = a.p;
    else if (a.que === "maquina") { a.p.espera = 7; a.p.cai = 1.1; } else if (a.que === "quadro") S.semCamaras = S.N.semCamaras || 12;
    else if (a.que === "luz") for (const l of S.M.luzes) if (l.troca) l.acesa = !l.acesa;
  }
  function sai(S) { const e = S.eu, x = e.esc; if (x.tipo === "armario") { e.x = x.de.x; e.z = x.de.z; } e.esc = null; e.vx = e.vz = 0; }

  /* ---------- Um passo ----------
     k: { x, z } de -1 a 1 (a força diz se anda ou corre) e acao (true só no passo em que se carrega). */
  function passo(S, k) {
    if (S.fim) return S; S.ev.length = 0; S.t += DT; const e = S.eu, M = S.M; let f = hip(k.x, k.z), dx = 0, dz = 0; if (f > .12) { dx = k.x / f; dz = k.z / f; f = Math.min(1, f); } else f = 0; e.forca = f; if (k.acao) faz(S);
    if (e.esc && e.esc.tipo === "armario") { e.esc.t += DT; if (f > .3 && e.esc.t > .45) { e.esc.quer = (e.esc.quer || 0) + DT; if (e.esc.quer > .12) { S.ev.push({ e: "sair", x: e.x, z: e.z }); sai(S); } } }
    else if (e.esc && e.esc.tipo === "elevador") { /* a porta fecha, sobe-se, e ao chegar há sempre aquele "plim" */
      const l = e.esc; l.t += DT; if (l.t >= VIAGEM / 2 && !l.meio) { l.meio = true; e.x = l.para.x; e.z = l.para.z; S.ev.push({ e: "andar", x: e.x, z: e.z }); } if (l.t >= VIAGEM) { e.esc = null; S.ev.push({ e: "plim", x: e.x, z: e.z }); barulho(S, e.x, e.z, 4.5, "elevador"); }
    } else {
      const i = casa(M, e.x, e.z), agua = i >= 0 && S.molhado[i] > 0 && !e.esc; e.corre = f > LIMIAR && !e.esc; const v = e.esc ? Math.min(1, f / LIMIAR) * NO_CARRO : e.corre ? CORRE : Math.min(1, f / (LIMIAR * .7)) * ANDA, m = agua ? S2 : f ? S15 : S20;
      const antes = hip(e.vx, e.vz); e.vx += (dx * v - e.vx) * m; e.vz += (dz * v - e.vz) * m; e.desliza = agua && antes > 2.5 ? Math.min(1, e.desliza + DT * 5) : Math.max(0, e.desliza - DT * 5); if (e.desliza > .1 && !e.deslizou) S.ev.push({ e: "desliza", x: e.x, z: e.z }); e.deslizou = e.desliza > .1;
      e.x += e.vx * DT; e.z += e.vz * DT; encosta(S, e, RAIO, true); for (const l of S.limpeza) for (const [c, r] of [[l.carro, .5], [l, .25]]) { const a = e.x - c.x, b = e.z - c.z, d = hip(a, b), n = r + RAIO; if (d < n && d > 1e-4) { e.x += a / d * (n - d); e.z += b / d * (n - d); } } encosta(S, e, RAIO, true);
      const n = hip(e.vx, e.vz); if (n > .2) e.h = volta(e.h + volta(ang(e.vz, e.vx) - e.h) * S14); if (e.esc) { e.esc.c.x = e.x; e.esc.c.z = e.z; e.esc.c.h = e.h; }
      const p0 = Math.floor(e.passo / (e.corre ? 1.15 : .7)); e.passo += n * DT; if (Math.floor(e.passo / (e.corre ? 1.15 : .7)) !== p0 && n > .4 && e.desliza < .3) { S.ev.push({ e: "passo", corre: e.corre, carro: !!e.esc }); if (e.corre) barulho(S, e.x, e.z, 3.4, "passos"); }
    }
    if (S.limpeza.length) for (let i = 0; i < S.molhado.length; i++) if (S.molhado[i] > 0) S.molhado[i] -= DT; if (S.semCamaras > 0 && (S.semCamaras -= DT) <= 0) S.ev.push({ e: "camaras" }); if (S.alarme > 0) S.alarme -= DT;
    for (const m of M.maquinas) { if (m.espera > 0) m.espera -= DT; if (m.cai > 0 && (m.cai -= DT) <= 0) { m.cai = 0; barulho(S, m.x, m.z, S.N.cafe || 9, "cafe"); } }
    for (const b of M.brinquedos) { if (b.espera > 0) b.espera -= DT; else if (!e.esc && hip(b.x - e.x, b.z - e.z) < .4) { b.espera = 1.6; S.ev.push({ e: "apita", x: b.x, z: b.z }); barulho(S, b.x, b.z, S.N.apito || 7, "brinquedo"); } }
    for (const p of M.portas) { const ao = o => hip(o.x - p.x, o.z - p.z) < 1.35; if (p.chave && !p.solta) { if (S.cartao && ao(e)) { p.solta = true; for (const o of M.portas) if (o.chave && hip(o.x - p.x, o.z - p.z) < 1.2) o.solta = true; S.ev.push({ e: "destranca", x: p.x, z: p.z }); } continue; } const abre = p.chave || ao(e) || S.gente.some(ao) || S.limpeza.some(l => ao(l) || ao(l.carro)); if (abre && p.abre === 0) S.ev.push({ e: "porta", x: p.x, z: p.z }); p.abre = lim(p.abre + (abre ? 4.5 : -2) * DT, 0, 1); }
    if (M.cartao && !S.cartao && dist(M.cartao, e) < .7 && !e.esc) { S.cartao = true; S.ev.push({ e: "cartao", x: M.cartao.x, z: M.cartao.z }); } if (M.pastel && !S.pastel && dist(M.pastel, e) < .7 && !e.esc) { S.pastel = true; S.ev.push({ e: "pastel", x: M.pastel.x, z: M.pastel.z }); }
    e.luz = luzEm(S, e.x, e.z); for (const l of S.limpeza) limpa(S, l); for (const g of S.gente) { pessoa(S, g); if (S.fim) return S; } for (const c of S.camaras) camara(S, c);
    for (let i = 1; i < S.gente.length; i++) for (let j = 0; j < i; j++) { const a = S.gente[i], b = S.gente[j], x = a.x - b.x || .01, z = a.z - b.z, d = hip(x, z); if (d < .55) { const n = (.55 - d) * .5 / d; a.x += x * n; a.z += z * n; b.x -= x * n; b.z -= z * n; encosta(S, a, .24); encosta(S, b, .24); } } /* dois a correr não vão um dentro do outro */
    let q = 0; for (const g of S.gente) { const d = dist(g, e); q = Math.max(q, g.modo === "caca" ? 1 : Math.max(g.susto * .9, g.modo === "curioso" ? .45 : 0, (g.dorme || enganado(S, g) ? .25 : .5) * lim(1 - (d - 1) / 4, 0, 1))); } for (const c of S.camaras) q = Math.max(q, c.susto * .8); S.perigo += (q - S.perigo) * (q > S.perigo ? S8 : S1);
    /* Com alguém atrás de ti, a saída não abre: primeiro despista-se quem vem. Só nas perseguições é que se sai a correr. */
    S.trancada = !S.N.foge && S.gente.some(g => g.modo === "caca"); const naSaida = hip(e.x - M.saida.x, e.z - M.saida.z) < .62 && !(e.esc && e.esc.tipo !== "carro"); if (naSaida && S.trancada && !(S.t - S.avisou < 2)) { S.avisou = S.t; S.ev.push({ e: "trancada", x: M.saida.x, z: M.saida.z }); }
    if (naSaida && !S.trancada) { S.fim = "fugiu"; S.ev.push({ e: "fugiu" }); } return S;
  }
  /* As três estrelas: sair, trazer o pastel e ninguém dar por nada (nas perseguições, sair depressa). */
  const estrelas = S => [S.fim === "fugiu", S.pastel, S.N.foge ? S.t <= S.N.foge : S.vistos === 0];

  L.fuga = { VIAGEM, enganado, DT, ANDA, CORRE, LIMIAR, RAIO, TIPOS, mapa, nova, passo, perto, raio, livre, luzEm, alcance, ve, caminho, casa, estrelas, volta, NIVEIS: [] };
})(typeof globalThis !== "undefined" ? globalThis : self);
