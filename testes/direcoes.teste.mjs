/* Nos jogos de conduzir, tudo o que mostra um lado tem de concordar com a estrada e com as mãos de quem joga: os comandos, o volante desenhado, as rodas, a imagem, as setas e o que diz o navegador.
   Rui, 27/12/2026, sobre o Rali: "the steering wheel goes the opposite way it's supposed to go" e "the arrows are also sometimes pointing backwards instead of forwards".
   As placas à beira da estrada, de frente e por trás, e o mapa do Rali estão em rali.teste.mjs; o aviso de quem vem ao lado, no Bólide, em corrida.teste.mjs. Direita é sempre mais do que zero. */
import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";
import { semPintar } from "./ajuda-bolide.mjs";
import "../js/data/rali.js";
import "../js/logic/rali.js";
import "../js/logic/base.js";
import "../js/logic/sueca.js";
import "../js/logic/domino.js";
import { frases } from "../js/rali/navegador.js";
import { sinal } from "../js/rali/mapa.js";
import { inclinacao, ajudado } from "../js/volante.js";
import "../js/data/circuito-barlavento.js";
import "../js/data/circuito-linha.js";
import "../js/data/circuito-tropico.js";
import "../js/logic/bolide.js";
import { fita, contorno } from "../js/bolide/fita.js";
const B = globalThis.SalaLogica.rali, TROCOS = ["xisto", "lua", "planalto", "montado", "costa", "vinhas"], R = Math.PI / 180;

/* O que diz um telemóvel virado ecra graus (90: o topo ficou à esquerda), com o ecrã levantado levanta graus (0: pousado na mesa; 90: a direito) e rodado roda graus para a direita, como um volante. */
function pose(ecra, levanta, roda) {
  const s = Math.sin(levanta * R), x = -Math.sin(roda * R) * s, y = Math.cos(roda * R) * s, z = Math.cos(levanta * R), c = Math.cos(ecra * R), k = Math.sin(ecra * R), X = x * c + y * k, Y = y * c - x * k; /* para onde fica o céu: primeiro visto do ecrã, depois do telemóvel */
  return z < 0 ? { beta: 180 - Math.asin(Y) / R, gamma: Math.atan2(X, -z) / R } : { beta: Math.asin(Y) / R, gamma: Math.atan2(-X, z) / R };
}

test("rodar o telemóvel para um lado vira para esse lado, de pé, deitado para os dois lados e de cabeça para baixo, e também quando o aparelho diz o ecrã ao contrário", () => {
  const RODA = [-40, -15, -4, 4, 15, 40], LEVANTA = [30, 45, 65, 90, 115], certo = (graus, ecra, diz) => { for (const l of LEVANTA) for (const r of RODA) { const g = graus(pose(ecra, l, r)); assert.ok(g * r > 0 && Math.abs(g) <= Math.abs(r) + 1e-6, `${diz}, ecrã a ${ecra}, levantado ${l}, rodado ${r}: deu ${g}`); } };
  for (const ecra of [0, 90, -90, 180]) certo(inclinacao(() => ecra), ecra, "ângulo certo");
  for (const ecra of [90, -90]) { const g = inclinacao(() => -ecra); for (let k = 0; k < 15; k++) g(pose(ecra, 50, 3)); certo(g, ecra, "ângulo trocado"); } /* a gravidade corrige-o num quarto de segundo */
  try { /* o Safari 16.4 trocava screen.orientation.angle; window.orientation está certo em todo o lado, e manda */
    for (const ecra of [90, -90]) { globalThis.window = { orientation: ecra }; globalThis.screen = { orientation: { angle: ecra > 0 ? 270 : 90 } }; certo(inclinacao(), ecra, "Safari 16.4"); globalThis.window = {}; globalThis.screen = { orientation: { angle: ecra > 0 ? 90 : 270 } }; certo(inclinacao(), ecra, "só com o ângulo novo"); }
  } finally { delete globalThis.window; delete globalThis.screen; }
});

test("a mão que o jogo dá a virar puxa o volante para o sítio certo, mas nunca contra quem conduz", () => {
  for (let v = -1; v <= 1.0001; v += .02) for (let d = -1; d <= 1.0001; d += .1) { const x = ajudado(v, d); assert.ok(Math.abs(v) < .2 || x * v >= 0, `${v} e ${d} deu ${x}`); assert.ok(x >= Math.min(v, d) - 1e-9 && x <= Math.max(v, d) + 1e-9 && Math.abs(ajudado(v + .001, d) - x) < .01, `${v} e ${d}`); }
  assert.ok(Math.abs(ajudado(.5, .8) - .62) < 1e-9 && ajudado(0, -1) < -.3);
});

test("as setas do navegador apontam sempre para a frente ou para o lado, nunca para trás, e o que ele diz é para o lado da curva", () => {
  const riscos = t => [...t.matchAll(/d="M([^"]+)"/g)].map(m => m[1].split("L").map(q => q.split(" ").map(Number))); let curvas = 0, ditas = 0;
  for (const id of TROCOS) { const P = B.usa(id);
    for (const n of P.notas) { if (n.tipo !== "curva") continue; curvas++; const onde = `${id}, a seta dos ${n.s} m`, [l, bico] = riscos(sinal(n)), f = l.at(-1), dx = f[0] - l.at(-2)[0], dy = f[1] - l.at(-2)[1];
      for (let i = 1; i < l.length; i++) assert.ok(l[i][1] <= l[i - 1][1] + .11, onde + " volta para trás"); assert.ok(l[0][1] - l[1][1] > 5, onde + " não parte de quem conduz"); assert.ok((f[0] - l[0][0]) * n.lado > 3 && dx * n.lado > 1, onde + " é para o outro lado");
      for (const q of [bico[0], bico[2]]) assert.ok((q[0] - f[0]) * dx + (q[1] - f[1]) * dy < -1, onde + " tem o bico ao contrário"); assert.deepEqual(bico[1], f, onde); }
    for (const f of frases(P)) { const lados = (f.texto.match(/direita|esquerda/gi) || []).map(t => /direita/i.test(t) ? 1 : -1); ditas += lados.length; assert.deepEqual(lados, P.notas.slice(f.de, f.ate + 1).filter(n => n.tipo === "curva").map(n => n.lado), `${id}: "${f.texto}"`); } }
  assert.ok(curvas > 100 && ditas === curvas, curvas + " curvas, " + ditas + " ditas");
});

/* Dois circuitos correm-se no sentido dos ponteiros do relógio e o do Trópico ao contrário. Um desenho ao espelho trocava-os. */
const CIRCUITOS = { barlavento: 1, linha: 1, tropico: -1 };
test("o mapa de cada circuito do Bólide vira para o mesmo lado que a pista, no botão, no menu e no canto do ecrã", () => {
  const curto = a => Math.atan2(Math.sin(a), Math.cos(a)), roda = l => Math.sign(l.reduce((t, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return t + x * v - u * y; }, 0)); /* no ecrã, com o y para baixo: mais do que zero é o sentido dos ponteiros do relógio */
  for (const [id, sentido] of Object.entries(CIRCUITOS)) {
    const P = globalThis.SalaLogica.bolide.usa(id), rumo = i => Math.atan2(P.tz[i % P.n], P.tx[i % P.n]), volta = Array.from({ length: P.n }, (_, i) => curto(rumo(i + 1) - rumo(i))).reduce((a, b) => a + b, 0); assert.ok(Math.abs(volta - sentido * 2 * Math.PI) < .01, `${id}: a volta roda ${volta}`);
    const pontos = o => { const f = fita(P, { larg: 118, alt: 54, ...o }); return Array.from({ length: 200 }, (_, k) => f.ponto(P.L * k / 200)); }, botao = contorno(globalThis.SALA_CIRCUITOS[id], 64, 40).match(/ d="M([^"]+)Z"/)[1].split("L").map(q => q.split(" ").map(Number));
    for (const [onde, l] of [["botão", botao], ["menu", pontos({ margem: 7 })], ["canto", pontos({ pe: 0, inclina: .72, exagero: 3.5, margem: 6 })]]) assert.equal(roda(l), sentido, `${id}, o desenho do ${onde}`);
    /* e, visto a direito, curva a curva: onde a pista vira a sério, o desenho vira para lá */
    const f = fita(P, { larg: 900, alt: 900, pe: 0, inclina: 1, exagero: 0 }); let curvas = 0; for (let i = 0; i < P.n; i += 5) { const g = curto(rumo(i + 15) - rumo(i)); if (Math.abs(g) < .3) continue; curvas++; const [a, b, c, d] = [0, 1, 15, 16].map(j => f.ponto((i + j) * P.ds)), h = curto(Math.atan2(d[1] - c[1], d[0] - c[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])); assert.ok(h * g > 0 && Math.abs(h - g) < .25, `${id}, aos ${i * P.ds} m: a pista vira ${g} e o mapa ${h}`); }
    assert.ok(curvas > 60, `${id}: ${curvas}`);
  }
});

/* ---------- No browser, com os dois jogos ---------- */
let A; const abertas = []; before(async () => { A = await arranca(); }); after(() => A.fim()); afterEach(async () => { for (const c of abertas.splice(0)) await c.close(); });
async function abre(jogo, K) {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { ["seenHelp:" + jogo]: true } }); abertas.push(c); await semPintar(p);
  await p.evaluate(jogo => { window.J = () => Sala.gameById(jogo).jogo()._; location.hash = "#/" + jogo; }, jogo); await p.locator(`.${K}[data-modo="menu"]`).waitFor({ timeout: 90000 }); return { p, erros };
}

/* Vira-se para cada lado de todas as maneiras que há. O que se pede ao carro tem de ser para esse lado. */
const maneiras = async ([K, poses]) => {
  const { parte, usa, pede, avanca } = J(), l = [], T = document.querySelector(`.${K}-toque`), ate = f => new Promise((ok, mal) => { let k = 0; const g = () => f() ? ok() : ++k > 600 ? mal(new Error("não chegou: " + f)) : requestAnimationFrame(g); g(); });
  const vira = (como, lado) => { for (let k = 0; k < 30; k++) pede(); const { vol } = pede(); l.push([como, lado, vol * lado > .15, vol]); }, dedo = (t, x, y) => T.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: "touch", clientX: x, clientY: y, bubbles: true })), meio = s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  parte(); avanca(K === "ra" ? 300 : 560, K === "ra" ? .8 : 0); avanca(0, 0);
  for (const lado of [-1, 1]) {
    for (const mao of ["esquerda", "direita"]) for (const ajuda of ["manual", "normal"]) {
      usa({ volante: "polegar", mao, ajuda }); let [x, y] = meio(`.${K}-leme`); dedo("pointerdown", x, y); dedo("pointermove", x + 45 * lado, y); vira(`polegar, volante à ${mao}, ${ajuda}`, lado); dedo("pointerup", x, y);
      usa({ volante: "botoes" }); [x, y] = meio(`.${K}-setas .` + (lado > 0 ? "d" : "e")); dedo("pointerdown", x, y); vira(`botões, volante à ${mao}, ${ajuda}`, lado); dedo("pointerup", x, y);
    }
    for (const code of lado > 0 ? ["ArrowRight", "KeyD"] : ["ArrowLeft", "KeyA"]) { dispatchEvent(new KeyboardEvent("keydown", { code })); vira(code, lado); dispatchEvent(new KeyboardEvent("keyup", { code })); }
    await ate(() => Math.abs(pede().vol) < .2); const botoes = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes = [lado, 0]; navigator.getGamepads = () => [{ connected: true, axes, buttons: botoes }]; dispatchEvent(new Event("gamepadconnected"));
    await ate(() => Math.abs(pede().vol) > .5); vira("manche", lado); axes[0] = 0; await ate(() => Math.abs(pede().vol) < .2); botoes[lado > 0 ? 15 : 14].value = 1; await ate(() => Math.abs(pede().vol) > .5); vira("cruz do comando", lado); botoes[14].value = botoes[15].value = 0; await ate(() => Math.abs(pede().vol) < .2);
  }
  let q = 0; DeviceOrientationEvent.requestPermission = async () => "granted"; usa({ volante: "inclinar", ajuda: "manual" }); parte(); await ate(() => ++q > 3); for (let k = 0; k < 40; k++) pede(); /* como num iPhone, que pergunta primeiro */
  for (const [ecra, roda, beta, gamma] of poses) { Object.defineProperty(window, "orientation", { value: ecra, configurable: true }); dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta, gamma })); vira(`inclinar com o ecrã a ${ecra}`, Math.sign(roda)); }
  usa({ volante: "polegar" }); J().menu(); return l;
};
const POSES = [0, 90, -90].flatMap(e => [-25, 25].map(r => { const { beta, gamma } = pose(e, 50, r); return [e, r, beta, gamma]; }));

/* Com o volante para cada lado, numa reta e nas três câmaras: o carro vira para lá, o que estava em frente foge no ecrã para o lado contrário, as rodas da frente apontam para lá, e o cimo do volante da cabina anda para lá no ecrã. */
const imagem = K => {
  const { s, P } = J(), rali = K === "ra", L = SalaLogica[rali ? "rali" : "bolide"], f = [], V = new s.cam.position.constructor(), curto = a => Math.atan2(Math.sin(a), Math.cos(a)), { render } = s.r; s.r.render = () => {}; let volante = null; s.eu.g.traverse(o => { if (o.v && o.v.isMesh) volante = o.v; });
  let reta = 0; if (rali) { let menos = 1e9; for (let i = 60; i < P.n - 180; i += 5) { let t = 0; for (let j = 0; j < 100; j += 5) t += Math.abs(curto(P.h[i + j + 5] - P.h[i + j])); if (t < menos) { menos = t; reta = i; } } }
  for (const cam of rali ? ["longe", "capo", "cabina"] : ["longe", "halo", "cabina"]) for (const lado of [-1, 1]) {
    const c = rali ? L.novo(reta, 0, 20) : L.lancado(), anda = (n, vol) => { for (let k = 0; k < n; k++) { L.passo(c, L.comando(vol, .5, 0)); rali ? s.desenha(c, 1 / 60, null, null, false, 0) : s.desenha(c, 1 / 60, [], null); } s.eu.g.updateMatrixWorld(true); s.cam.updateMatrixWorld(); };
    s.muda(cam); if (s.salta) s.salta(); anda(30, 0); const h = c.h, x = c.x + Math.cos(h) * 120, z = c.z + Math.sin(h) * 120, y = s.eu.g.position.y + 1, frente = () => V.set(x, y, z).project(s.cam).x, cimo = () => volante.localToWorld(V.set(0, .17, 0)).project(s.cam).x - volante.localToWorld(V.set(0, 0, 0)).project(s.cam).x, antes = frente(), topo = cimo();
    anda(30, .6 * lado); const diz = (o, v) => { if (!(v * lado > 0)) f.push(`${cam}, para a ${lado > 0 ? "direita" : "esquerda"}: ${o} (${v.toFixed(3)})`); };
    diz("o carro", curto(c.h - h) - .02 * lado); diz("a imagem", antes - frente() - .05 * lado); if (cam === "cabina") diz("o volante", cimo() - topo - .02 * lado);
    for (const q of s.eu.rodas.slice(0, 2)) { V.set(1, 0, 0).transformDirection((q.q || q.eixo).matrixWorld); const para = V.x * Math.cos(c.h) + V.z * Math.sin(c.h); diz("as rodas da frente", (V.z * Math.cos(c.h) - V.x * Math.sin(c.h)) * Math.sign(para)); }
  } s.r.render = render; return f;
};

test("no Rali, vira-se para o lado que se pede de todas as maneiras, e o carro, o volante, as rodas e a imagem vão para lá; e em passagens inteiras nada roda contra as mãos nem a seta grande contra a curva", async () => {
  const { p, erros } = await abre("rali", "ra"), l = await p.evaluate(maneiras, ["ra", POSES]); assert.ok(l.length >= 30); assert.deepEqual(l.filter(x => !x[2]), []); assert.deepEqual(await p.evaluate(imagem, "ra"), []);
  for (const id of ["xisto", "vinhas"]) {
    if (id !== "xisto") { await p.locator(`[data-troco="${id}"]`).click(); await p.locator(`.ra[data-modo="menu"] [data-troco="${id}"][aria-checked="true"]`).waitFor({ timeout: 90000 }); }
    const r = await p.evaluate(async () => {
      const { s, P, parte, menu, usa } = J(), L = SalaLogica.rali, o = { firme: 0, volante: 0, rodas: 0, curva: 0, seta: 0, tarde: [], caderno: 0, linhas: 0 }; s.r.render = () => {}; let vol = null, mao = 0; s.eu.g.traverse(q => { if (q.v && q.v.isMesh) vol = q.v; });
      /* uma passagem inteira na cabina: sempre que as mãos viram a sério, durante mais de um sétimo de segundo, o volante e as rodas da frente estão desse lado */
      s.muda("cabina"); s.salta(); const c = L.partida(); for (let k = 0; !c.ms && k < 14000; k++) { L.passo(c, L.piloto(c, .9)); s.desenha(c, 1 / 60, null, null, false, 0); mao = Math.abs(c.vol) > .3 ? mao + 1 : 0; if (mao > 8) { o.firme++; if (vol.rotation.x * c.vol <= 0) o.volante++; if (s.eu.rodas[0].q.rotation.y * c.vol > .004) o.rodas++; } }
      /* outra, com o que se vê no ecrã: enquanto a estrada vira a sério, a seta grande é para esse lado; quando uma curva apertada começa, já lá está; e a primeira linha do caderno diz o mesmo */
      const seta = () => { const d = document.querySelector(".ra-notas .a path"); if (!d) return 0; const q = d.getAttribute("d").match(/-?[\d.]+/g).map(Number); return Math.sign(q.at(-2) - q[0]); }, lado = n => n && n.tipo === "curva" ? n.lado : 0; let j = 0;
      const escreve = s.caderno; s.caderno = q => { const t = (q[0] || "").match(/^(?:Gancho )?([DE])/); if (t) { o.linhas++; if (seta() !== (t[1] === "D" ? 1 : -1)) o.caderno++; } return escreve(q); };
      usa({ camara: "longe" }); s.muda("longe"); parte(); const cur = P.notas.filter(n => n.tipo === "curva"); for (let k = 0; k < 5000; k++) {
        J().avanca(2, .9); if (J().modo !== "corre") break; const { C } = J(), i = C.i, vira = P.h[Math.min(P.n - 1, i + 6)] - P.h[Math.max(0, i - 6)], g = Math.atan2(Math.sin(vira), Math.cos(vira));
        if (Math.abs(g) > .28 && cur.some(n => C.s >= n.s && C.s <= n.fim)) { o.curva++; if (seta() !== Math.sign(g)) o.seta++; } while (j < cur.length && C.s >= cur[j].s) { if (cur[j].n <= 3 && seta() !== lado(cur[j])) o.tarde.push(cur[j].s); j++; }
      } s.caderno = escreve; menu(); return o;
    });
    const diz = id + ": " + JSON.stringify(r); assert.ok(r.firme > 900 && r.curva > 300 && r.linhas > 15, diz); assert.deepEqual([r.volante, r.rodas, r.caderno, r.tarde], [0, 0, 0, []], diz); assert.ok(r.seta < r.curva * .01, diz); /* só entre duas curvas coladas a seta passa à seguinte um instante antes */
  }
  assert.deepEqual(erros, []);
});

/* As divisas da linha de travagem, vistas de cima com a frente do carro para cima: as riscas da metade esquerda sobem para o meio e as da direita descem. */
const divisas = () => {
  const { s, P } = J(), L = 64, H = 64, gl = s.r.getContext(), px = new Uint8Array(L * H * 4), cam = s.cam.clone(), c = SalaLogica.bolide.lancado(); s.muda("longe"); s.desenha(c, 1 / 60, [], null); s.guia(c.s, c.v, 1);
  const i = (Math.round((c.s + 45) / P.ds) % P.n + P.n) % P.n, d = P.linha[i], x = P.x[i] - P.tz[i] * d, z = P.z[i] + P.tx[i] * d, y = s.W.pistaY(i, d); cam.clearViewOffset(); cam.aspect = 1; cam.near = 1; cam.far = 60; cam.fov = 2 * Math.atan(1.1 / 20) / Math.PI * 180; cam.position.set(x, y + 20, z); cam.up.set(P.tx[i], 0, P.tz[i]); cam.lookAt(x, y, z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  window.pinta = true; s.r.setRenderTarget(null); s.r.setViewport(0, 0, L / s.r.getPixelRatio(), H / s.r.getPixelRatio()); s.r.clear(); s.r.render(s.eu.g.parent, cam); gl.readPixels(0, 0, L, H, gl.RGBA, gl.UNSIGNED_BYTE, px); window.pinta = false;
  let v = 0, t = 0; const G = (i, j) => px[((H - 1 - j) * L + i) * 4 + 1]; for (let j = 4; j < H - 4; j++) for (let i = 4; i < L - 4; i++) { const dx = G(i + 1, j) - G(i - 1, j), dy = G(i, j + 1) - G(i, j - 1); v += (i < L / 2 ? 1 : -1) * dx * dy; t += dx * dx + dy * dy; } return { v: v / (t || 1), t };
};
/* As rodas da frente de um adversário (o computador ou um amigo) viram para o lado que ele pede: vistos de cima, o que muda no carro dele de um lado para o outro é o que muda no de quem joga, que se confirma em imagem(). 1: muda igual; −1: muda ao contrário. */
const adversario = async () => {
  const { s } = J(), L = 96, gl = s.r.getContext(), cam = s.cam.clone(), R = 1 / s.r.getPixelRatio(); s.muda("longe"); await s.corrida([{ id: "casa", curto: "" }]); cam.clearViewOffset(); cam.aspect = 1; cam.near = 1; cam.far = 60; cam.fov = 2 * Math.atan(1.25 / 12) / Math.PI * 180;
  const tira = (outro, lado) => {
    const c = SalaLogica.bolide.lancado(), px = new Uint8Array(L * L * 4); c.v = 1; c.vol = lado; for (let k = 0; k < 2; k++) s.desenha(c, 1, [], null, false, [outro ? c : null]); const y = s.eu.g.position.y, x = c.x + Math.cos(c.h) * 1.7, z = c.z + Math.sin(c.h) * 1.7; cam.position.set(x, y + 12, z); cam.up.set(Math.cos(c.h), 0, Math.sin(c.h)); cam.lookAt(x, y, z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    s.eu.g.visible = !outro; window.pinta = true; s.r.setRenderTarget(null); s.r.setViewport(0, 0, L * R, L * R); s.r.clear(); s.r.render(s.eu.g.parent, cam); gl.readPixels(0, 0, L, L, gl.RGBA, gl.UNSIGNED_BYTE, px); window.pinta = false; s.eu.g.visible = true; return px;
  }, [a, b, c, d] = [[false, 1], [false, -1], [true, 1], [true, -1]].map(q => tira(...q)); let eu = 0, ele = 0, juntos = 0; for (let i = 0; i < a.length; i++) { const u = a[i] - b[i], v = c[i] - d[i]; eu += u * u; ele += v * v; juntos += u * v; } await s.corrida(null); return { eu, ele, igual: juntos / Math.sqrt(eu * ele || 1) };
};
/* O que vai escrito num carro do Bólide (o nome nos flancos e na asa de trás, a senha nos lados e em cima do bico) lê-se a direito de qualquer lado que se olhe, nunca ao espelho, e a forma de um lado é o espelho da do outro.
   O carro desenha-se sozinho e sem luz: cada ponto diz em que sítio do letreiro está, se tem tinta e de que é feito. As palavras de prova só têm tinta no princípio. */
const letreiros = async () => {
  const T = await import("/js/vendor/three.js"), { carro } = await import("/js/bolide/carro.js"), { adversarios, EQUIPAS } = await import("/js/bolide/rivais.js"), prova = Object.assign(EQUIPAS.maximo, { senha: "7.", equipa: "MM       .", tipo: "800 $px Jost, sans-serif" }), curto = "MM       .";
  const L = 640, H = 300, r = new T.WebGLRenderer(), alvo = new T.WebGLRenderTarget(L, H), cam = new T.OrthographicCamera(-L / 200, L / 200, H / 200, -H / 200, .1, 30), olho = new T.PerspectiveCamera(30, 1, .1, 50), o = {}; r.setClearColor(0, 0); olho.position.set(0, 1, 9); olho.lookAt(0, 0, 0);
  const mostra = mat => { let f = mat.fragmentShader; for (const [a, b] of [["float uSelo;", "float uSelo; vec3 visto = vec3(0.);"], ["c = mix(c, vec3(.96, .93, .84), m.g);", "if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) visto = vec3(q, .3 + .7 * m.r); $&"], ["c = mix(uViva, vec3(.006, .011, .04), texture2D(uLetra, ASA).r);", "visto = vec3(vU.x, 1. - vU.y, .3 + .7 * texture2D(uLetra, ASA).r); $&"], ["gl_FragColor = vec4(fim(neblina(o, vP)), uAlfa);", "gl_FragColor = vec4(visto, float(m + 1) / 16.);"]]) { if (!f.includes(a)) throw new Error("o desenho do carro mudou: " + a); f = f.replace(a, b); } mat.fragmentShader = f; mat.needsUpdate = true; };
  const eu = carro(); eu.pinta({ ...prova, curto }); mostra(eu.mat); mostra(eu.matR); const eles = adversarios([{ id: "maximo", curto }]); mostra(eles.graus[0].o.material); eles.carros[0].g.position.set(0, 0, 0); eles.carros[0].g.rotation.set(0, 0, 0); eles.grupo.children.at(-1).material.visible = false;
  for (const [quem, g, alt] of [["quem joga", eu.g], ["adversário ao pé", eles.grupo, 5000], ["adversário a meio", eles.grupo, 200], ["adversário ao longe", eles.grupo, 20]]) {
    const cena = new T.Scene(), v = {}; cena.add(g); if (alt) eles.desenha(olho, alt, 0);
    for (const [n, x, y, z] of [["direita", 0, .4, 9], ["esquerda", 0, .4, -9], ["trás", -9, .6, 0], ["frente", 9, 7, 0], ["cima", 0, 9, 0]]) {
      const b = v[n] = new Uint8Array(L * H * 4), q = [0, 0, 0, 0]; cam.up.set(n === "cima" ? 1 : 0, n === "cima" ? 0 : 1, 0); cam.position.set(x, y, z); cam.lookAt(0, n === "frente" || n === "cima" ? 0 : y, 0); r.setRenderTarget(alvo); r.clear(); r.render(cena, cam); r.readRenderTargetPixels(alvo, 0, 0, L, H, b);
      for (let j = 0; j < H - 1; j++) for (let i = 0; i < L - 1; i++) { const k = (j * L + i) * 4, d = k + 4, c = k + L * 4; if (b[k + 2] < 50 || b[d + 2] < 50 || b[c + 2] < 50) continue; /* para a direita e para baixo, no ecrã, e nas palavras */
        const xx = b[d] - b[k], xy = b[d + 1] - b[k + 1], yx = b[k] - b[c], yy = b[k + 1] - b[c + 1]; q[xx * yy - xy * yx > 0 ? 0 : 1]++; const t = Math.max(0, b[k + 2] - 77); q[2] += t; q[3] += t * b[k] / 255; }
      o[`${quem}, ${n}`] = [q[0] + q[1], (q[0] - q[1]) / (q[0] + q[1]), q[3] / q[2]];
    }
    let mal = 0, t = 0; for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const a = v.direita[(j * L + i) * 4 + 3], b = v.esquerda[(j * L + L - 1 - i) * 4 + 3]; if (a) { t++; if (a !== b) mal++; } } o[`${quem}, os dois lados`] = mal / t; cena.remove(g);
  } r.dispose(); alvo.dispose(); return o;
};
test("o que vai escrito nos carros do Bólide nunca se vê ao espelho, de lado nenhum, e os dois lados do carro são iguais", async () => {
  const { p, c, erros } = await pagina(A.b, A.url); abertas.push(c); const o = await p.evaluate(letreiros), n = Object.keys(o); assert.equal(n.length, 24);
  for (const k of n) { const diz = k + ": " + JSON.stringify(o[k]); if (k.endsWith("os dois lados")) { assert.ok(o[k] < (/longe|meio/.test(k) ? .08 : .02), diz); continue; } const [letras, direito, tinta] = o[k]; assert.ok(letras > 1000 && direito > .6, "ao espelho, " + diz); if (/direita|esquerda|trás/.test(k)) assert.ok(tinta < .45, "as palavras começam do outro lado, " + diz); }
  assert.deepEqual(erros, []);
});

test("no Bólide, vira-se para o lado que se pede de todas as maneiras, e o carro, o volante, as rodas e a imagem vão para lá; a linha de travagem aponta para a frente, nos três circuitos; e as rodas dos adversários viram para onde eles viram", async () => {
  const { p, erros } = await abre("bolide", "bo"), l = await p.evaluate(maneiras, ["bo", POSES]); assert.ok(l.length >= 30); assert.deepEqual(l.filter(x => !x[2]), []);
  assert.deepEqual(await p.evaluate(imagem, "bo"), []); const q = await p.evaluate(adversario); assert.ok(q.eu > 1e5 && q.ele > 1e5 && q.igual > .5, "as rodas de um adversário: " + JSON.stringify(q));
  for (const id of Object.keys(CIRCUITOS)) { if (await p.evaluate(() => J().P.id) !== id) { await p.evaluate(id => J().mudaPista(id), id); await p.waitForFunction(id => J().P.id === id && J().modo === "menu", id, { timeout: 90000 }); } const d = await p.evaluate(divisas); assert.ok(d.t > 1e4 && d.v > .05, `as divisas da linha, em ${id}: ` + JSON.stringify(d)); }
  assert.deepEqual(erros, []);
});

/* O carro do Rali, sozinho e sem luz: cada ponto diz só de que é feito. Uma jante tapada, um farol metido na carroçaria ou um buraco veem-se logo, e um lado tem de ser o espelho do outro. */
const doCarro = async () => {
  const T = await import("/js/vendor/three.js"), { carro, larga, EIXO, RODA } = await import("/js/rali/carro.js"), k = carro(), L = 440, H = 170, r = new T.WebGLRenderer(), alvo = new T.WebGLRenderTarget(L, H), cena = new T.Scene(), cam = new T.OrthographicCamera(-L / 200, L / 200, H / 100, 0, .1, 20), v = {}, o = {};
  const antes = k.mat.fragmentShader; k.mat.fragmentShader = antes.replace(/gl_FragColor = vec4\(fim[^;]+;/, "gl_FragColor = vec4(float(m) / 10., 0., 0., 1.);"); if (antes === k.mat.fragmentShader) throw new Error("o desenho do carro mudou"); cena.add(k.g); r.setClearColor(0, 0);
  for (const [n, x, z] of [["direita", 0, 9], ["esquerda", 0, -9], ["frente", 9, 0], ["tras", -9, 0]]) { const b = new Uint8Array(L * H * 4); cam.position.set(x, 0, z); cam.lookAt(0, 0, 0); r.setRenderTarget(alvo); r.clear(); r.render(cena, cam); r.readRenderTargetPixels(alvo, 0, 0, L, H, b); v[n] = Array.from({ length: L * H }, (_, i) => b[i * 4 + 3] ? Math.round(b[i * 4] / 25.5) : -1); }
  /* o que há num bocado: a: ao longo da imagem, para a direita de quem olha, e y: altura, em metros */
  const conta = (n, dentro, m) => { let q = 0, t = 0; for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) if (dentro((i + .5 - L / 2) / 100, (j + .5) / 100)) { t++; if (m.includes(v[n][j * L + i])) q++; } return q / t; }, [PINTURA, , VIDRO, TRAS, FAROL, BORRACHA, JANTE, DECALQUE] = [0, 1, 2, 3, 4, 5, 6, 7];
  o.espelho = v.direita.filter((m, i) => m !== v.esquerda[i - i % L + L - 1 - i % L]).length / v.direita.filter(m => m >= 0).length;
  for (const n of ["direita", "esquerda"]) for (const e of [EIXO, -EIXO]) { const a = n === "direita" ? e : -e, d = R => (x, y) => Math.hypot(x - a, y - RODA) < R; o[`${n}, roda ${e > 0 ? "da frente" : "de trás"}`] = [conta(n, d(.24), [JANTE]), conta(n, d(RODA - .01), [PINTURA, VIDRO, DECALQUE])]; }
  for (const s of [-1, 1]) { o["farolim " + s] = conta("tras", (a, y) => a * s > .43 && a * s < .87 && y > .675 && y < .79, [TRAS]); o["farol " + s] = conta("frente", (a, y) => a * s > .43 && a * s < .80 && y > .51 && y < .62, [FAROL]); }
  for (const n of ["frente", "tras"]) o["buracos, " + n] = conta(n, (a, y) => Math.abs(a) < .8 && y > .45 && y < .66, [BORRACHA, JANTE]); r.dispose(); alvo.dispose(); larga(); return o;
};
test("o carro do Rali é igual dos dois lados: as quatro jantes veem-se inteiras, e os faróis e farolins também", async () => {
  const { p, c, erros } = await pagina(A.b, A.url); abertas.push(c); const o = await p.evaluate(doCarro), diz = JSON.stringify(o); assert.ok(o.espelho < .015, "os dois lados: " + diz);
  for (const n in o) if (n.includes("roda")) assert.ok(o[n][0] > .4 && o[n][1] === 0, n + ": " + diz); else if (n.includes("farol")) assert.ok(o[n] > .97, n + ": " + diz); else if (n.includes("buracos")) assert.equal(o[n], 0, n + ": " + diz); assert.deepEqual(erros, []);
});

test("no dominó, o lado que se diz de cada ponta da linha é aquele onde ela se vê, mesmo quando a linha dá a volta à mesa", async () => {
  /* Quem ouve o ecrã em vez de o ver escolhe por aqui. Mãos jogadas até haver uma pedra que serve dos dois lados: a linha dobra nas bordas, e a ponta da direita acaba muitas vezes à esquerda. */
  const { domino: D, rng } = globalThis.SalaLogica, casos = [], NUM = ["branco", "um", "dois", "três", "quatro", "cinco", "seis"]; let trocadas = 0;
  for (let s = 1; casos.length < 8; s++) { const r = rng("lados" + s), j = D.dar(-1, r, s % 2 ? 4 : 2); while (!j.fim) { const e = D.pontas(j), x = j.linha.length > 7 && !D.vez(j) && e[0] !== e[1] && j.maos[0].find(x => x.includes(e[0]) && x.includes(e[1])); if (x) { casos.push([j, x]); break; } D.joga(j, D.simples(j, r)); } }
  const { p, c, erros } = await pagina(A.b, A.url, { largura: 375, parado: true, guardado: { "seenHelp:domino": true } }); abertas.push(c);
  for (const [j, x] of casos) {
    await p.evaluate(S => { localStorage.setItem("sde:domino", JSON.stringify(S)); location.hash = "#/domino"; }, { placar: [0, 0], quemDa: j.quemDa, j, fim: false, tempo: 0, n: j.maos.length }); await p.locator(`.do-pedra[data-p="${[...x].sort().join("")}"]:not(:disabled)`).click();
    const [e, d] = await p.locator(".do-alvo").evaluateAll(l => l.map(e => { const [x, y] = e.style.transform.match(/-?[\d.]+/g).map(Number); return { diz: e.getAttribute("aria-label"), x, y }; })); if (d.x < e.x) trocadas++;
    assert.deepEqual([e, d].map(q => q.diz.split(", ")[0]), D.pontas(j).map(n => "Pôr ao pé do " + NUM[n]));
    for (const [q, o] of [[e, d], [d, e]]) { const lado = q.diz.split(", ")[1]; assert.ok({ "à direita": q.x > o.x + 5, "à esquerda": q.x < o.x - 5, "em baixo": q.y > o.y + 5, "em cima": q.y < o.y - 5 }[lado], j.linha.join(" ") + ": " + JSON.stringify([e, d])); }
    await p.evaluate(() => { location.hash = ""; }); await p.locator("#v-menu").waitFor({ state: "visible" });
  } assert.ok(trocadas > 1, "sem linhas dobradas isto não prova nada"); assert.deepEqual(erros, []);
});

test("a seta no tejadilho do elétrico aponta para onde ele vai, nos quatro sentidos", async () => {
  const jogo = { snake: [[10, 5], [10, 4], [10, 3]], dir: [0, 1], apple: [2, 2], gold: null, grow: 0, score: 0, apples: 0, golds: 0, time: 12, state: "pause", speed: "normal", mode: "paredes", seed: "0001" }, { p, c, erros } = await pagina(A.b, A.url, { guardado: { cobra: jogo, "seenHelp:cobra": true } }); abertas.push(c);
  await p.evaluate(() => { /* os riscos do pantógrafo desenham-se uma vez, num carimbo; vê-se onde ficam de cada vez que o carimbo vai para o ecrã */
    const G = CanvasRenderingContext2D.prototype, carimbos = new Map(), { beginPath, stroke, drawImage } = G; for (const k of ["moveTo", "lineTo"]) { const f = G[k]; G[k] = function (x, y) { (this.riscos ||= []).push(new DOMPoint(x, y).matrixTransform(this.getTransform())); return f.call(this, x, y); }; }
    G.beginPath = function () { this.riscos = []; return beginPath.call(this); }; G.stroke = function (...a) { if (this.strokeStyle === "#22283c" && this.riscos.length > 4) carimbos.set(this.canvas, this.riscos.slice()); return stroke.apply(this, a); };
    G.drawImage = function (i, ...a) { if (carimbos.has(i)) { const m = this.getTransform(), [x, y, l, h] = a, v = (X, Y) => { const q = new DOMPoint(x + X * l / i.width, y + Y * h / i.height).matrixTransform(m); return [q.x, q.y]; }, o = v(0, 0), f = v(i.width, 0); window.eletrico = { vai: [f[0] - o[0], f[1] - o[1]], seta: carimbos.get(i).map(q => v(q.x, q.y)) }; } return drawImage.call(this, i, ...a); };
    location.hash = "#/cobra";
  }); await p.locator("#v-game").waitFor({ state: "visible" });
  for (const [tecla, x, y] of [["ArrowRight", 1, 0], ["ArrowDown", 0, 1], ["ArrowLeft", -1, 0], ["ArrowUp", 0, -1]]) {
    await p.keyboard.press(tecla); await p.waitForFunction(([x, y]) => { const e = window.eletrico; return e && (e.vai[0] * x + e.vai[1] * y) / Math.hypot(...e.vai) > .99; }, [x, y]);
    const r = await p.evaluate(([x, y]) => { const s = window.eletrico.seta.map(([a, b]) => [a * x + b * y, a * y - b * x]), d = s.map(q => q[0]), larga = v => { const l = s.filter(q => Math.abs(q[0] - v) < 1).map(q => q[1]); return Math.max(...l) - Math.min(...l); }; return { longa: Math.max(...d) - Math.min(...d), bico: larga(Math.max(...d)), base: larga(Math.min(...d)) }; }, [x, y]);
    assert.ok(r.longa > 3 && r.bico < r.base * .3, tecla + ": " + JSON.stringify(r));
  } assert.deepEqual(erros, []);
});
