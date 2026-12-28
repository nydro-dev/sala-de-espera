/* Dívida — o desenho: junta a freguesia, o carro do Toni, o trânsito, as pessoas, a hora e a câmara. Não decide nada do jogo. */
import "../logic/divida.js";
import * as T from "../vendor/tres.js";
import { motor } from "./motor.js";
import { mundo } from "./mundo.js";
import { texturas, ceu } from "./texturas.js";
import { cidade } from "./cidade.js";
import { oficina, TINTAS } from "./carros.js";
import { cabina } from "./cabina.js";
import { turma, passageiro, sentado } from "./gente.js";
import { farois } from "./noite.js";
import { nelinho } from "./nelinho.js";
import { abre } from "./terra.js";
import { FUMO_V, FUMO_F, COLUNA_V, COLUNA_F } from "./tinta.js";

const lim = (v, a, b) => v < a ? a : v > b ? b : v, G = Math.PI / 180, giro = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
/* As horas do dia: força do sol, neblina (densidade, queda, base, luz), exposição */
export const HORAS = { tarde: { sol: 1.8, nevoa: [.00022, .012, 135, 1] }, ouro: { sol: 1.6, nevoa: [.0004, .012, 135, 1] }, fimtarde: { sol: 1.3, nevoa: [.00036, .012, 135, 1] }, noite: { noite: 1, sol: .8, exp: 1, nevoa: [.0003, .012, 135, 1] } };
const FEITIOS = ["moderno", "carrinha", "familiar", "furgao", "suv"], ROSTOS = ["velho", "velha", "moca", "homem", "mulher", "rapaz"], IDADE = { velho: .8, velha: .9, homem: .2 }, VERMELHO = [.29, .012, .013, .35];
/* quem aparece na história: corpo, roupa e jeito */
const PAPEL = { beto: { n: "homem", t1: [.16, .17, .20], t2: [.35, .36, .42], g: 3 }, homem: { n: "homem", t1: [.55, .6, .8], g: 1 }, mulher: { n: "mulher", g: 0 }, estranho: { n: "rapaz", t1: [.10, .10, .11], t2: [.2, .2, .22], g: 0 }, acena: { n: "moca", g: 1 }, mota: { n: "rapaz", t1: [.9, .5, .2], g: 2 } };

/* B: os ficheiros já lidos (pacote.js); o: { hora, sombra, amostras, guarda, vista(x0, z0, x1, z1) }; conta(parte, frase): quanto falta */
export async function cena(tela, B, o = {}, conta = async () => 0) {
  const M = motor(tela, { sombra: o.sombra || 2048, amostras: o.amostras === undefined ? 4 : o.amostras, guarda: o.guarda }), { r, U } = M, ecra = new T.Vector2(1, 1);
  await conta(0, "A misturar as tintas"); const tex = await texturas(M, { materiais: B.materiais, ramos: B.ramos, folhas: B.folhas, geralCor: new Uint8Array(B.cor), geralMapa: new Uint8Array(B.patios), montes: new Uint8Array(B.montes) }, p => conta(p * .45, "A misturar as tintas"));
  const W = mundo(M, tex), PG = abre(B.gente), PC = abre(B.carros), gen = n => ({ J: PG.json(n + ".json"), buf: PG.bytes(n).slice() /* desfaz-se no próprio sítio: cada um quer a sua cópia */ }), car = n => ({ J: PC.json(n + ".json"), buf: PC.bytes(n) }), es = gen("estatua");
  const V = await cidade(M, W, { mapa: B.mapa, chao: B.chao, tex, estatua: { J: es.J, u: es.buf }, tela: ecra }, p => conta(.45 + p * .3, "A levantar a freguesia")), { altura } = V;

  /* ---------- Horas ---------- */
  const ceus = {}; let hora = "", deDentro = false; /* lá dentro os olhos abrem-se um pouco mais */
  const expoe = v => { deDentro = v; M.fim.uCorF.value.x = (HORAS[hora].exp || 1.35) * (v ? 1.16 : 1); }; async function poeHora(n, buf) { if (!ceus[n]) ceus[n] = await ceu(buf || B["ceu-" + n]); hora = n; W.luz(ceus[n], HORAS[n]); expoe(deDentro); }
  await poeHora(o.hora || "fimtarde"); const eNoite = () => HORAS[hora].noite || 0;

  /* ---------- Carros e gente ---------- */
  await conta(.78, "A pôr os carros na rua"); const OF = oficina(M, W), tc = car("toni"), eu = OF.heroi(tc.J, tc.buf, VERMELHO), CB = cabina(M, W, eu, car("cabina"), tc.J.volante), FR = OF.frota(FEITIOS.map(car));
  /* o Toni: vinte e uma poses, das mãos todas para um lado às mãos todas para o outro */
  const tg = gen("toni"), VOL = tc.J.volante, mao = (a, g) => { const b = a - g, i = .42, R = .178; return [VOL[0] + Math.sin(i) * Math.sin(b) * R, VOL[1] + Math.cos(i) * Math.sin(b) * R, VOL[2] + Math.cos(b) * R]; }, poses = []; for (let i = -10; i <= 10; i++) { const g = i * 10 * G; poses.push(sentado(tg.J, { anca: [-.205, .525, -.355], costas: 17, maos: [mao(Math.PI * .90, g), mao(Math.PI * .10, g)], olha: i * 2.2, baixa: -4 }).m); }
  const toni = passageiro(M, tg.J, tg.buf, poses, .42); eu.g.add(toni.m); eu.sg.add(toni.s); toni.mostra(10);
  const TU = turma(M, W, Object.fromEntries(ROSTOS.map(n => [n, { ...gen(n), idoso: IDADE[n] || 0 }])));
  const NE = nelinho(M, W, gen("homem")); let fala = "", graca = 0;
  const e4 = new T.Euler(0, 0, 0, "YZX"), m4 = new T.Matrix4();
  /* assenta um carro da rua no chão; roda: ângulo das rodas (vai num canto da matriz que ela não usa) */
  function assenta(x, z, h, out, roda = 0) { const d = 1.3, c = Math.cos(h), s = Math.sin(h), y1 = altura(x + c * d, z + s * d), y2 = altura(x - c * d, z - s * d), y3 = altura(x - s * .7, z + c * .7), y4 = altura(x + s * .7, z - c * .7); e4.set(-Math.atan2(y3 - y4, 1.4), -h, Math.atan2(y1 - y2, 2 * d)); m4.makeRotationFromEuler(e4).setPosition(x, (y1 + y2 + y3 + y4) / 4 + .015, z); m4.toArray(out); out[3] = roda; return out; }
  const tinta = (c, f) => TINTAS[(f === 3 && c % 10 < 7 ? 0 : c * 7) % TINTAS.length], parados = V.carros.map(([x, z, h, f, c]) => ({ q: f, m: assenta(x, z, h, new Float32Array(16)), tom: [...tinta(c, f), .1 + (c % 7) * .09] })), rua = [], mau = { q: 2, m: new Float32Array(16), tom: [.010, .010, .012, .06], luz: [0, 0, 0, 0] }, soMau = [mau], NADA = [];

  /* ---------- Fumo, terra, faíscas ---------- */
  const FN = 90, fu = Array.from({ length: FN }, () => ({ t: 9, d: 1 })), fp = new Float32Array(FN * 3), fc = new Float32Array(FN * 4), gf = new T.BufferGeometry(); gf.setAttribute("position", new T.BufferAttribute(fp, 3).setUsage(T.DynamicDrawUsage)); gf.setAttribute("aC", new T.BufferAttribute(fc, 4).setUsage(T.DynamicDrawUsage)); let fk = 0, vivos = 0;
  const mf = M.tinta(FUMO_V, FUMO_F, { uPx: { value: 1 } }, { transparent: true, depthWrite: false }), fumo = new T.Points(gf, mf); fumo.frustumCulled = false; fumo.matrixAutoUpdate = false; fumo.renderOrder = 61; fumo.visible = false; W.cena.add(fumo);
  const larga = (tipo, x, y, z, vx, vy, vz, tam, dur, a) => { Object.assign(fu[fk = (fk + 1) % FN], { tipo, x, y, z, vx, vy, vz, tam, d: dur, a, t: 0, s: Math.random() }); vivos = 1; };
  function sopra(dt) { if (!vivos) return; vivos = 0; for (let i = 0; i < FN; i++) { const f = fu[i]; f.t += dt; const v = f.t < f.d; if (v) { vivos++; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.tipo === 2) f.vy -= 9.8 * dt; } const u = f.t / f.d; fp[i * 3] = v ? f.x : 0; fp[i * 3 + 1] = v ? f.y : -99; fp[i * 3 + 2] = v ? f.z : 0; fc[i * 4] = f.tipo || 0; fc[i * 4 + 1] = f.s || 0; fc[i * 4 + 2] = v ? f.tipo === 2 ? f.tam : f.tam + u * 1.7 : 0; fc[i * 4 + 3] = v ? f.a * (1 - u) : 0; } fumo.visible = vivos > 0; gf.attributes.position.needsUpdate = gf.attributes.aC.needsUpdate = true; }

  /* ---------- O sítio para onde ir ---------- */
  const cil = (() => { const P = [], Q = [], I = [], n = 28; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; for (const y of [0, 1]) { P.push(Math.cos(a), y, Math.sin(a)); Q.push(i / n, y); } if (i < n) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("uv", new T.BufferAttribute(new Float32Array(Q), 2)); g.setIndex(I); return g; })();
  const coluna = new T.Mesh(cil, M.tinta(COLUNA_V, COLUNA_F, {}, { transparent: true, depthWrite: false, side: T.DoubleSide })); coluna.visible = false; coluna.frustumCulled = false; coluna.renderOrder = 57; W.cena.add(coluna);

  /* ---------- Câmara ---------- */
  const camT = new T.PerspectiveCamera(9.6, 448 / 124, .3, 6000); let vezE = 0;
  const cam = new T.PerspectiveCamera(58, 1, .15, 12000), c = { x: 0, y: 0, z: 0, h: 0, d: 6, ok: false, fov: 58 }, alvo = new T.Vector3(), v = new T.Vector3(); let pe = false, desvX = 0, desvY = 0, larg = 1, alto = 1, dentro = false;
  const vista = o.vista || (() => 1), NV = SalaLogica.divida.NIVEL, NIV = V.G.classes.map(n => NV[n] || 0), nivel = (x, z) => NIV[V.classe(x, z)] || 0;
  /* o carro de quem joga: assenta roda a roda, inclina-se com as curvas e as travagens */
  const k = { vl: 0, pica: 0, rola: 0, roda: 0, mao: 0, y: null, r: [0, 0, 0, 0] }, estado = { x: 0, y: 0, z: 0, h: 0, pica: 0, rola: 0, vira: 0, mao: 0, roda: 0, luz: [0, 0, 0, 0], mola: [0, 0, 0, 0] };
  function poeEu(q, dt) {
    const fx = Math.cos(q.h), fz = Math.sin(q.h), vl = q.vl !== undefined ? q.vl : q.v || 0, ac = dt > 0 ? lim((vl - k.vl) / dt, -12, 8) : 0, s = 1 - Math.exp(-dt * 7), J = tc.J; k.vl = vl; k.pica += (ac * .0046 - k.pica) * s; k.rola += (lim((q.r || 0) * vl * .0062, -.075, .075) - k.rola) * s; k.roda += vl * dt / J.raio;
    const Y = []; for (let i = 0; i < 4; i++) { const [a, , b] = J.rodas[i >> 1], l = (i & 1 ? -1 : 1) * b, x = q.x + fx * a - fz * l, z = q.z + fz * a + fx * l, n = nivel(x, z); k.r[i] += (n - k.r[i]) * (k.y === null || dt === 0 ? 1 : 1 - Math.exp(-dt * 26)); Y.push(altura(x, z) + k.r[i]); }
    const fr = (Y[0] + Y[1]) / 2, tr = (Y[2] + Y[3]) / 2, di = (Y[0] + Y[2]) / 2, es = (Y[1] + Y[3]) / 2, a0 = J.rodas[0][0], a1 = J.rodas[1][0], sp = (fr - tr) / (a0 - a1), sr = (di - es) / (2 * J.rodas[0][2]), y = tr - sp * a1; k.y = y;
    const E = estado; E.x = q.x; E.z = q.z; E.h = q.h; E.y = y; E.pica = Math.atan(sp) + k.pica; E.rola = -Math.atan(sr) - k.rola; E.roda = k.roda; E.vira = q.delta !== undefined ? q.delta : (q.vol || 0) * .5; k.mao += ((q.vol || 0) * 1.72 - k.mao) * (dt ? 1 - Math.exp(-dt * 22) : 1); E.mao = k.mao; for (let i = 0; i < 4; i++) { const [a, , b] = J.rodas[i >> 1], l = (i & 1 ? -1 : 1) * b; E.mola[i] = lim(Y[i] - (y + sp * a + sr * l) - a * k.pica - l * k.rola, -.07, .08); }
    E.luz[0] = eNoite() || hora === "fimtarde" ? 1 : 0; E.luz[1] = q.tr > .1 && !q.rr || q.mao > .3 ? 1 : 0; E.luz[2] = q.pisca || 0; E.luz[3] = q.rr ? 1 : 0; eu.poe(E); eu.g.updateMatrixWorld(true); eu.sg.updateMatrixWorld(true); CB.poe(q, E, dt, ac, (q.r || 0) * vl); toni.mostra(k.mao / G / 10 + 10); eu.cor.uTom.value.w = lim(.35 + (q.dano || 0) / 220, 0, .8);
  }
  /* os olhos do Toni no carro, a que altura olham a doze metros e quanto abrem; ao alto chegam-se à frente, senão metade do ecrã era forro */
  const OLHO = [-.22, 1.18, -.355, .30, 56], OLHO_ALTO = [-.06, 1.19, -.355, -.42, 74];
  function camara(q, dt, est) {
    const sal = !c.ok, tras = est.tras ? Math.PI : 0, av = q.v || 0;
    if (dentro) { const [ox, oy, oz, ty, ab] = est.olho || (pe ? OLHO_ALTO : OLHO); v.set(ox, oy, oz).applyMatrix4(eu.g.matrixWorld); cam.position.copy(v); alvo.set(12 * Math.cos(tras), ty, oz + (q.vol || 0) * 1.6).applyMatrix4(eu.g.matrixWorld); c.fov = ab; c.ok = true; return; }
    const dir = av > 2 && !q.rr ? Math.atan2(q.vz, q.vx) : q.h, quer = giro(q.h + giro(dir - q.h) * .45) + tras, u = 1 - Math.exp(-dt * (3.2 + av * .12)); c.h = sal || est.tras !== c.tras ? quer : giro(c.h + giro(quer - c.h) * u); c.tras = est.tras; const D = (pe ? 6.6 : 5.5) + Math.min(1.6, av * .045), A = pe ? 2.5 : 1.95, fx = Math.cos(c.h), fz = Math.sin(c.h);
    /* uma casa pelo meio: a câmara chega-se à frente */
    let t = vista(q.x, q.z, q.x - fx * (D + .5), q.z - fz * (D + .5)); for (const s of [-.35, .35]) t = Math.min(t, vista(q.x, q.z, q.x - fx * D - fz * s, q.z - fz * D + fx * s)); const d = Math.max(1.6, t < 1 ? t * (D + .5) - .5 : D); c.d = sal ? d : d < c.d ? d : c.d + (d - c.d) * (1 - Math.exp(-dt * 3)); const x = q.x - fx * c.d, z = q.z - fz * c.d, sobe = c.d < 4 ? (4 - c.d) * .35 : 0, y = Math.max(k.y + A + sobe, altura(x, z) + nivel(x, z) + .9); c.y = sal ? y : c.y + (y - c.y) * (1 - Math.exp(-dt * 9)); c.x = x; c.z = z; c.ok = true;
    cam.position.set(x, c.y, z); alvo.set(q.x + fx * 5, k.y + (pe ? .9 : 1.05), q.z + fz * 5); const fv = (pe ? 66 : 54) + Math.min(9, av * .28); c.fov = sal ? fv : c.fov + (fv - c.fov) * (1 - Math.exp(-dt * 2.5));
  }
  const meio = (o, k, f) => { const a = o["a" + k]; return a === undefined ? o[k] : a + (o[k] - a) * f; };
  let tempo = 0, historia = [], povo = NADA; const todos = [];
  const api = {
    M, W, V, T, cam, r, eu, toni, cabina: CB, TU, FR, NE, parados, altura, assenta, tinta: tinta, hora: poeHora, get horaAtual() { return hora; }, ceus,
    tamanho(l, a, d) { larg = l; alto = a; pe = a > l; const w = Math.round(l * d), h = Math.round(a * d); r.setSize(w, h, false); M.tamanho(w, h); ecra.set(w, h); cam.aspect = l / a; mf.uniforms.uPx.value = h / (2 * Math.tan(cam.fov * G / 2)); cam.updateProjectionMatrix(); },
    salta() { c.ok = false; k.y = null; for (const f of fu) f.t = 99; vivos = 1; }, desvia(x, y) { desvX = x; desvY = y; }, longe(m) { V.folga(m < 450 ? .62 : m < 500 ? .8 : 1); }, fita(n) { CB.fita(n); }, dentro(v) { dentro = v; c.ok = false; cam.near = v ? .06 : .15; cam.updateProjectionMatrix(); },
    espera: (x, z, h, avisa, raio) => V.espera(x, z, h, avisa, raio),
    marca(p) { coluna.visible = !!p; if (p) { const R = p.raio || 2.2; coluna.scale.set(R, 22, R); coluna.position.set(p.x, altura(p.x, p.z) - .3, p.z); coluna.updateMatrixWorld(); } },
    /* um carro parado que levou um encosto: i é a ordem dele no mapa */
    mexe(i, x, z, h) { assenta(x, z, h, parados[i].m); },
    /* quem está na rua por causa da história: [{ q, x, z, h }] */
    pessoas(l) { const n = l.find(p => p.q === "nelinho"); NE.ve(!!n); if (n) NE.poe(n.x, altura(n.x, n.z) + nivel(n.x, n.z), n.z, n.h); historia = l.filter(p => p !== n).map(p => { const f = PAPEL[p.q] || PAPEL.homem; return { q: p.q, n: f.n, x: p.x, y: altura(p.x, p.z) + nivel(p.x, p.z), z: p.z, h: p.h, gesto: f.g || 0, f: Math.random(), t1: f.t1, t2: f.t2 }; }); }, 
    /* quem está a falar, e se acabou de dizer uma graça */
    fala(q, g) { fala = q || ""; if (g) graca = 2.2; },
    /* quem só passa: lista viva de { n, x, y, z, h, gesto, f, … } */
    povo(l) { povo = l; },
    poeiras(q, dt) { const fx = Math.cos(q.h), fz = Math.sin(q.h), terra = q.piso === "terra" || q.piso === "erva", n = terra ? lim(q.v / 9, 0, 1) * .55 : q.desliza > .12 ? q.desliza : 0; if (n > 0) for (const l of [-.65, .65]) if (Math.random() < n * dt * 34) { const a = terra ? -1.3 : 1.1; larga(terra ? 1 : 0, q.x + fx * a - fz * l, k.y + .12, q.z + fz * a + fx * l, q.vx * .18 + Math.random() - .5, .5 + Math.random() * .6, q.vz * .18 + Math.random() - .5, .7, terra ? 1.1 : .9, terra ? .32 : .22); } },
    faiscas(x, z, y, f) { for (let i = 0; i < Math.min(16, 3 + f * 1.3); i++) larga(2, x, y + .5, z, (Math.random() - .5) * 7, Math.random() * 3.5, (Math.random() - .5) * 7, .07, .25 + Math.random() * .35, 1); },
    /* est: { eu, trans, mau, fixa: [olho, alvo, abertura], tras } */
    desenha(est, dt, extra = {}) {
      const q = est.eu, lugar = dentro && !est.fixa; tempo += dt; if (CB.g.visible !== lugar) { CB.mostra(lugar); expoe(lugar); } const sig = Math.floor(tempo * 2.6) & 1, noi = eNoite(); if (q) { eu.g.visible = eu.sg.visible = true; poeEu(q, dt); } else eu.g.visible = eu.sg.visible = false; toni.cabeca(!dentro || !!est.fixa);
      if (est.fixa) { cam.position.set(...est.fixa[0]); alvo.set(...est.fixa[1]); c.ok = false; c.fov = est.fixa[2] || (pe ? 62 : 46); } else camara(q, dt, est);
      cam.up.set(0, 1, 0); if (dentro && !est.fixa) cam.up.applyQuaternion(eu.g.quaternion); cam.lookAt(alvo); cam.fov = c.fov; if (desvX || desvY) cam.setViewOffset(larg, alto, desvX * larg, desvY * alto, larg, alto); else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      /* os da rua: o desenho fica entre os dois últimos passos (f), para andarem lisos em qualquer ecrã */
      const L = est.trans || NADA, f = est.f === undefined ? 1 : est.f; rua.length = 0; for (const t of L) { const d = t._d || (t._d = { q: t.q || 0, m: new Float32Array(16), tom: [...tinta(t.cor, t.q || 0), .12 + (t.cor % 5) * .06], luz: [0, 0, 0, 0], a: 0 }); d.a = (d.a + (t.v || 0) * dt / .31) % 6.2832; assenta(meio(t, "x", f), meio(t, "z", f), t.ah === undefined ? t.h : t.ah + giro(t.h - t.ah) * f, d.m, d.a); d.luz[0] = noi || hora === "fimtarde" ? 1 : 0; d.luz[1] = t.trava ? 1 : 0; d.luz[2] = !sig ? 0 : t.parado > 0 ? 1 : (t.pisca || 0) * 2; rua.push(d); }
      if (est.mau) { mau.a = ((mau.a || 0) + (est.mau.v || 0) * dt / .31) % 6.2832; assenta(meio(est.mau, "x", f), meio(est.mau, "z", f), est.mau.ah === undefined ? est.mau.h : est.mau.ah + giro(est.mau.h - est.mau.ah) * f, mau.m, mau.a); mau.luz[0] = 1; mau.luz[1] = est.mau.tr > .1 ? 1 : 0; }
      /* pelo retrovisor vê-se quem vem atrás: a câmara dele sai pelo óculo */
      const tras = lugar && !o.semEspelho ? camT : null; if (tras) { camT.position.set(-1.92, 1.13, 0).applyMatrix4(eu.g.matrixWorld); camT.up.set(0, 1, 0).applyQuaternion(eu.g.quaternion); camT.lookAt(v.set(-14, .62, 0).applyMatrix4(eu.g.matrixWorld)); }
      FR.poe(cam, tras, parados, rua, est.mau ? soMau : NADA); todos.length = 0; for (const p of historia) { p.f += dt * .16; todos.push(p); } for (const p of povo) todos.push(p); TU.poe(todos, cam, !!tras, est.perto);
      graca -= dt; NE.anda(dt, q || est.olha, fala === "nelinho", graca > 0); farois(M, estado, noi && q ? 1 : 0); sopra(dt); V.atualiza(cam, noi, !!extra.tudo, !!tras); if (tras && (est.olho || ++vezE & 1)) { eu.g.visible = false; CB.atras(M.espelho(W.cena, camT)); eu.g.visible = true; } M.quadro(W.cena, W.sombras, cam, tempo, extra);
    },
    /* desenha uma vez tudo o que só aparece mais tarde (fumo, coluna de luz, carro preto, Nelinho), para o jogo não parar a meio à espera da placa */
    aquece(est) { const q = est.eu, d = 6, x = q.x + Math.cos(q.h) * d, z = q.z + Math.sin(q.h) * d; api.marca({ x, z, raio: 3 }); for (const t of [0, 1, 2]) larga(t, x, altura(x, z) + 1, z, 0, 0, 0, .5, 1, .3); api.desenha(Object.assign({ mau: { x: x + 2, z: z + 2, h: 0, v: 0, tr: 0 } }, est), 0, { tudo: true }); const p = new Uint8Array(4); M.gl.readPixels(0, 0, 1, 1, M.gl.RGBA, M.gl.UNSIGNED_BYTE, p); api.marca(null); api.salta(); },
    /* onde um ponto do mundo cai no ecrã, em píxeis; nulo se ficar atrás */
    noEcra(x, y, z) { v.set(x, y, z).project(cam); return v.z > 1 ? null : { x: (v.x + 1) / 2 * larg, y: (1 - v.y) / 2 * alto }; },
    larga() { V.larga(); CB.larga(); r.dispose(); r.forceContextLoss(); }
  };
  await conta(.86, "A ligar o motor"); return api;
}
