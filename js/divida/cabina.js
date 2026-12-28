/* Dívida — o carro do Toni visto do lugar de quem conduz: tablier de 1996, mostradores que mexem, rádio-cassetes, retrovisor, o terço e o galo de Barcelos.
   As formas vêm feitas (cabina.py); aqui pintam-se os mostradores, põe-se tudo no carro e faz-se andar os ponteiros. */
import * as T from "../vendor/tres.js";
import { CABINA_V, CABINA_F } from "./tinta.js";
import { modelo } from "./carros.js";

const G = Math.PI / 180, lim = (v, a, b) => v < a ? a : v > b ? b : v;
/* de quilómetros por hora e de rotações para o ângulo do ponteiro, contado de cima para a direita */
export const ANGULO = { vel: v => (lim(v, 0, 200) / 200 * 250 - 125) * G, rot: r => (lim(r, 0, 7000) / 7000 * 240 - 120) * G };
export const NOMES = { guitarra: "GUITARRA", concertina: "CONCERTINA", noturno: "NOTURNO", sem: "" };

/* Uma folha de 1024 por 1024: em cima os mostradores (410 de altura), depois o rádio (420 a 706) e o aquecimento (717 a 942). O que fica opaco acende-se de noite. */
export function mostradores(fita = "guitarra") {
  const c = document.createElement("canvas"); c.width = c.height = 1024; const g = c.getContext("2d"), L = "600 ", F = "px Jost, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; const luz = c.cloneNode(), h = luz.getContext("2d"); h.textAlign = "center"; h.textBaseline = "middle"; h.fillStyle = "#000"; h.fillRect(0, 0, 1024, 1024);
  /* cada coisa que se acende desenha-se nas duas folhas: a cor e a luz */
  const nas2 = f => { f(g, false); f(h, true); }, cor = (q, l, v = "#fff") => l ? v : q;
  g.fillStyle = "#0b0b0d"; g.fillRect(0, 0, 1024, 410); const arco = (q, x, y, r, a, b, w, k) => { q.strokeStyle = k; q.lineWidth = w; q.beginPath(); q.arc(x, y, r, (a - 90) * G, (b - 90) * G); q.stroke(); };
  const prato = (x, y, r) => { const d = g.createRadialGradient(x, y, r * .2, x, y, r); d.addColorStop(0, "#17171a"); d.addColorStop(1, "#0e0e10"); g.fillStyle = d; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); arco(g, x, y, r + 2, 0, 360, 3, "#2c2c30"); };
  const riscos = (x, y, r, a, b, n, por, k, l0, l1, c0) => nas2((q, l) => { for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n - 90) * G, m = i % por === 0; q.strokeStyle = cor(c0 && i / n >= c0 ? "#e2301c" : k, l); q.lineWidth = m ? 5 : 2.6; q.beginPath(); q.moveTo(x + Math.cos(t) * r, y + Math.sin(t) * r); q.lineTo(x + Math.cos(t) * (r - (m ? l0 : l1)), y + Math.sin(t) * (r - (m ? l0 : l1))); q.stroke(); } });
  const numeros = (x, y, r, a, b, l, tam) => nas2((q, z) => { q.font = L + tam + F; l.forEach((t, i) => { const w = (a + (b - a) * i / (l.length - 1) - 90) * G; q.fillStyle = cor("#ece9df", z); q.fillText(t, x + Math.cos(w) * r, y + Math.sin(w) * r); }); }), escreve = (t, x, y, tam, k = "#ece9df") => nas2((q, z) => { q.font = L + tam + F; q.fillStyle = cor(k, z); q.fillText(t, x, y); });
  prato(512, 226, 182); riscos(512, 226, 172, -125, 125, 40, 4, "#ece9df", 20, 11); numeros(512, 226, 126, -125, 125, ["0", "20", "40", "60", "80", "100", "120", "140", "160", "180", "200"], 27); escreve("km/h", 512, 300, 21); g.fillStyle = "#050506"; g.fillRect(446, 330, 132, 30); escreve("187 402", 512, 346, 25);
  prato(846, 232, 132); riscos(846, 232, 123, -120, 120, 14, 2, "#ece9df", 17, 10, 6 / 7); numeros(846, 232, 88, -120, 120, ["0", "1", "2", "3", "4", "5", "6", "7"], 24); escreve("rpm × 1000", 846, 290, 15);
  prato(178, 232, 132); for (const [y, a, b] of [[214, "½", ""], [312, "", ""]]) { riscos(178, y, 76, -48, 48, 4, 2, "#ece9df", 13, 8); if (a) escreve(a, 178, y - 48, 17); } escreve("0", 112, 190, 20, "#e2301c"); escreve("1", 244, 190, 20); escreve("F", 112, 288, 18, "#6db4ff"); escreve("Q", 244, 288, 18, "#e2301c");
  /* a bomba de gasolina e o termómetro */
  nas2((q, z) => { q.fillStyle = q.strokeStyle = cor("#ece9df", z); q.lineWidth = 2.5; q.fillRect(171, 224, 11, 15); q.strokeRect(182.500, 227, 4, 9); q.fillRect(176, 318, 3, 13); q.beginPath(); q.arc(177.500, 333, 4, 0, 7); q.fill(); });
  /* piscas e travão de mão: apagados quase não se veem */
  nas2((q, z) => { q.fillStyle = cor("#35d04a", z); for (const [x, s] of [[330, -1], [694, 1]]) { q.beginPath(); q.moveTo(x + 20 * s, 62); q.lineTo(x, 44); q.lineTo(x, 54); q.lineTo(x - 17 * s, 54); q.lineTo(x - 17 * s, 70); q.lineTo(x, 70); q.lineTo(x, 80); q.fill(); } q.strokeStyle = q.fillStyle = cor("#ff3322", z); q.lineWidth = 3.5; q.beginPath(); q.arc(846, 330, 14, 0, 7); q.stroke(); q.font = L + 21 + F; q.fillText("P", 846, 331.500); q.beginPath(); q.arc(846, 330, 21, 2.4, 3.9); q.moveTo(846 + 21 * Math.cos(-.75), 330 + 21 * Math.sin(-.75)); q.arc(846, 330, 21, -.75, .75); q.stroke(); });
  /* rádio-cassetes: 0,181 por 0,050 metros */
  g.fillStyle = "#101013"; g.fillRect(0, 420, 1024, 286); g.fillStyle = "#1a1a1e"; g.fillRect(150, 440, 724, 100); g.fillStyle = "#060607"; g.beginPath(); g.roundRect(196, 452, 420, 60, 8); g.fill(); g.strokeStyle = "#34343a"; g.lineWidth = 3; g.stroke(); g.fillStyle = "#232328"; g.fillRect(206, 480, 400, 5); g.fillStyle = "#1d1d21"; g.beginPath(); g.roundRect(640, 452, 206, 60, 6); g.fill(); g.fillStyle = "#0a120c"; g.fillRect(648, 459, 190, 46);
  escreve("CASSETE AUTO-REVERSE", 406, 527, 15, "#a9a9ad"); if (fita) nas2((q, z) => { q.font = L + (fita.length > 8 ? 25 : 28) + F; q.fillStyle = cor("#ffab3d", z, "#fff"); q.fillText(NOMES[fita] || "", 743, 483); });
  const tecla = (x, y, w, a, t, tam = 20) => { g.fillStyle = "#26262b"; g.beginPath(); g.roundRect(x, y, w, a, 6); g.fill(); g.strokeStyle = "#0a0a0c"; g.lineWidth = 3; g.stroke(); g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(x + 4, y + 3, w - 8, 5); escreve(t, x + w / 2, y + a / 2 + 2, tam, "#d9d7cf"); };
  ["1", "2", "3", "4", "5", "6"].forEach((t, i) => tecla(196 + i * 70, 566, 62, 46, t, 25)); [["AM", 640], ["FM", 710], ["◀◀", 780]].forEach(([t, x]) => tecla(x, 566, 64, 46, t, 20)); [["LOUD", 196, 132], ["SCAN", 336, 132], ["MONO", 476, 132]].forEach(([t, x, w]) => tecla(x, 630, w, 42, t, 18)); tecla(640, 630, 100, 42, "▶", 20); tecla(748, 630, 96, 42, "EJECT", 18); escreve("VOL", 77, 652, 17, "#b9b7af"); escreve("SINT.", 947, 652, 17, "#b9b7af");
  /* aquecimento: três botões rodam por cima destes desenhos */
  g.fillStyle = "#1b1b1e"; g.fillRect(0, 717, 1024, 225); for (const [x, a, b] of [[172, "#3f8cff", "#ff4a30"], [512, "#ece9df", "#ece9df"], [852, "#ece9df", "#ece9df"]]) nas2((q, z) => { for (let i = 0; i < 11; i++) { const t = (-135 + 27 * i - 90) * G, u = i / 10; q.fillStyle = cor(u < .5 ? a : b, z); q.beginPath(); q.arc(x + Math.cos(t) * 96, 822 + Math.sin(t) * 96, 3 + u * 4, 0, 7); q.fill(); } }); numeros(512, 822, 78, -60, 60, ["1", "2", "3"], 0); escreve("0", 440, 905, 22); escreve("4", 584, 905, 22); escreve("PÉS", 780, 905, 17); escreve("VIDRO", 928, 905, 17);
  /* junta a luz como transparência ao contrário: opaco quer dizer que se acende */
  const A = g.getImageData(0, 0, 1024, 1024), B = h.getImageData(0, 0, 1024, 1024).data; for (let i = 0; i < B.length; i += 4) A.data[i + 3] = B[i]; return A;
}

/* eu: o carro (carros.js); P: { J, buf } da cabina; ecra: atualizações da textura */
export function cabina(M, W, eu, P, volante, fita) {
  const f = modelo(P.J, P.buf), tx = new T.DataTexture(null, 1024, 1024), pinta = q => { const A = mostradores(q); tx.image = { data: new Uint8Array(A.data.buffer), width: 1024, height: 1024 }; tx.needsUpdate = true; }; tx.generateMipmaps = true; tx.minFilter = T.LinearMipmapLinearFilter; tx.magFilter = T.LinearFilter; tx.anisotropy = 8; let agora = null, quer = fita || "guitarra";
  const U = { uQuadro: { value: tx }, ...eu.atras, uParaCarro: { value: new T.Matrix3() }, uPont: { value: new T.Vector4() }, uAvisos: { value: new T.Vector4() }, uRuido: W.U2.uRuido || M.U.uRuido }, tinta = no => M.tinta(CABINA_V, CABINA_F, Object.assign({ uNoCarro: no }, U), { side: T.DoubleSide });
  const g = new T.Group(), no = () => ({ value: new T.Matrix4() }), nC = no(), nV = no(), nT = no(), malha = (geo, n) => { const o = new T.Mesh(geo, tinta(n)); o.frustumCulled = false; g.add(o); return o; }; malha(f.cabina, nC); malha(f.cabvol, nV); malha(f.terco, nT); g.visible = false; eu.g.add(g);
  const X = new T.Vector3(Math.cos(.42), -Math.sin(.42), 0), q = new T.Quaternion(), um = new T.Vector3(1, 1, 1), pV = new T.Vector3(...volante), pT = new T.Vector3(...P.J.terco), e = new T.Euler(), m4 = new T.Matrix4(), pend = { a: 0, b: 0, va: 0, vb: 0 }; let vel = 0, rpm = 850;
  /* só se pinta o que se vai ver; e outra vez quando a letra da aplicação chegar */
  const mete = () => { if (g.visible && agora !== quer) pinta(agora = quer); }; if (document.fonts) document.fonts.load("600 30px Jost").then(() => { agora = null; mete(); }, () => {});
  return { g, U, pend, fita(n) { quer = n; mete(); }, get cassete() { return quer; },
    mostra(v) { g.visible = v; mete(); eu.dentro(v); },
    /* c: o carro do jogo; E: como está assente (posição, inclinações, volta do volante, luzes); ax, az: acelerações para a frente e para a direita */
    poe(c, E, dt, ax, az) {
      if (!g.visible) return; m4.copy(eu.g.matrixWorld).invert(); U.uParaCarro.value.setFromMatrix4(m4); q.setFromAxisAngle(X, E.mao || 0); nV.value.compose(pV, q, um);
      /* o terço é um pêndulo de catorze centímetros: fica para trás quando se acelera e foge para fora nas curvas */
      const D = pend; for (let n = Math.ceil(dt / .012), i = 0; i < n; i++) { const h = dt / n; D.va += (-(9.8 * Math.sin(D.a + E.pica) + ax * Math.cos(D.a)) / .14 - D.va * 1.5) * h; D.a = lim(D.a + D.va * h, -1.2, 1.2); D.vb += (-(9.8 * Math.sin(D.b - E.rola) + az * Math.cos(D.b)) / .14 - D.vb * 1.5) * h; D.b = lim(D.b + D.vb * h, -1.2, 1.2); } e.set(-D.b, 0, D.a); q.setFromEuler(e); nT.value.compose(pT, q, um);
      const s = 1 - Math.exp(-dt * 9); vel += ((c.v || 0) * 3.6 - vel) * (dt ? s : 1); rpm += ((c.rpm || 850) - rpm) * (dt ? s : 1); U.uPont.value.set(ANGULO.vel(vel), ANGULO.rot(rpm), -.52, .06); const p = E.luz[2] || 0; U.uAvisos.value.set(E.luz[0], p === 1 || p === -2 ? 1 : 0, p === 1 || p === 2 ? 1 : 0, c.mao > .3 ? 1 : 0);
    },
    atras(t) { U.uAtras.value = t; U.uTemAtras.value = 1; }, larga() { tx.dispose(); } };
}
