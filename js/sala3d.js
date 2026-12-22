/* Sala de Espera — a sala em 3D (WebGL, three.js servido pelo próprio site). Carregado por js/sala.js só quando é preciso.
   Uma sala de espera de estação: parede de azulejo, relógio, banco de ripas, janela com a hora verdadeira e a máquina das senhas.
   Só desenha quando alguma coisa muda. A câmara olha a direito para a parede, para a imagem parada (img/) bater certo com ela. */
import * as T from "./vendor/three.js";

const COBALTO = 0x1E4FA3, OCRE = 0xE0A526, NOITE = 0x14213D, CAL = 0xF3EEE4, MADEIRA = 0x9A6236;
const cor = h => new T.Color(h);
const mix = (a, b, t) => cor(a).lerp(cor(b), Math.max(0, Math.min(1, t)));
const suave = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

function tela(w, h, f) { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); return c; }
function textura(c, rx, ry) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rx) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); } return t; }
function mat(c, r, m, extra) { return new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r == null ? .6 : r, metalness: m || 0 }, extra)); }
/* Caixa com as arestas boleadas: apanha a luz nas esquinas. */
function caixa(w, h, d, r, material) {
  const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI); s.absarc(x, -y, r, 1.5 * Math.PI, 2 * Math.PI);
  const b = Math.min(r * .5, d * .2), g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -d / 2 + b);
  return new T.Mesh(g, material);
}

export function criar(canvas, G, op) {
  const P = op.painel, renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: !op.forcar, preserveDrawingBuffer: !!op.fotografia });
  renderer.toneMapping = T.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 60);
  const add = (m, x, y, z, pai) => { m.position.set(x || 0, y || 0, z || 0); m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); (pai || cena).add(m); return m; };

  /* ---------- Parede com janelas abertas (o sol entra por elas a sério) ---------- */
  const LP = 7, ALT = 3.95, forma = new T.Shape([[-LP, 0], [LP, 0], [LP, ALT], [-LP, ALT]].map(p => new T.Vector2(...p)));
  G.janelas.forEach(j => { const q = new T.Path(), w = j.w / 2; q.moveTo(j.x - w, j.y0); q.lineTo(j.x - w, j.y1); q.absarc(j.x, j.y1, w, Math.PI, 0, true); q.lineTo(j.x + w, j.y0); q.lineTo(j.x - w, j.y0); forma.holes.push(q); });
  const M = .25; /* lado do azulejo, em metros */
  const parede = textura(tela(1024, 1024, (c, W) => {
    const s = W / 8;
    for (let i = 0; i < 64; i++) P.liso(c, (i % 8) * s, Math.floor(i / 8) * s, s, (i * 7 + Math.floor(i / 8) * 3) % 5);
  }), 1 / (8 * M), 1 / (8 * M));
  const relevo = new T.CanvasTexture(tela(512, 512, (c, W) => { c.fillStyle = "#fff"; c.fillRect(0, 0, W, W); c.strokeStyle = "#555"; c.lineWidth = 3; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, W); c.moveTo(0, i * 64); c.lineTo(W, i * 64); c.stroke(); } }));
  relevo.wrapS = relevo.wrapT = T.RepeatWrapping; relevo.repeat.copy(parede.repeat); relevo.anisotropy = 8;
  const gParede = new T.ExtrudeGeometry(forma, { depth: .22, bevelEnabled: false, curveSegments: 20 }); gParede.translate(0, 0, -.22);
  const vidrado = mat(0xffffff, .22, 0, { map: parede, bumpMap: relevo, bumpScale: 1.2 });
  const pMesh = new T.Mesh(gParede, [vidrado, mat(CAL, .9)]); pMesh.castShadow = pMesh.receiveShadow = true; cena.add(pMesh);

  /* Faixas de azulejo pintado: rodapé e friso. */
  const faixa = (y, h, f) => { const t = textura(tela(256, 256, f), 2 * LP / h, 1); const m = new T.Mesh(new T.PlaneGeometry(2 * LP, h), mat(0xffffff, .25, 0, { map: t })); m.position.set(0, y, .006); m.receiveShadow = true; cena.add(m); };
  faixa(.375, .25, (c, W) => { c.fillStyle = "#F4F7FB"; c.fillRect(0, 0, W, W); c.strokeStyle = "#1E4FA3"; c.fillStyle = "#1E4FA3"; c.fillRect(0, 0, W, 20); c.fillRect(0, W - 20, W, 20); c.lineWidth = 17; c.beginPath(); c.arc(0, 128, 62, -1.57, 1.57); c.stroke(); c.beginPath(); c.arc(W, 128, 62, 1.57, 4.71); c.stroke(); c.fillStyle = "#E0A526"; c.beginPath(); c.arc(128, 128, 24, 0, 7); c.fill(); c.beginPath(); c.arc(0, 128, 24, 0, 7); c.arc(W, 128, 24, 0, 7); c.fill(); });
  { const rod = new T.Mesh(new T.BoxGeometry(2 * LP, .25, .03), mat(COBALTO, .3)); add(rod, 0, .125, .015); }
  faixa(3.375, .25, (c, W) => { c.fillStyle = "#1E4FA3"; c.fillRect(0, 0, W, W); c.fillStyle = "#F4F7FB"; for (let k = 0; k < 2; k++) { c.beginPath(); c.moveTo(k * 128, W - 26); c.quadraticCurveTo(k * 128 + 64, -40, k * 128 + 128, W - 26); c.fill(); } c.fillStyle = "#1E4FA3"; for (let k = 0; k < 2; k++) { c.beginPath(); c.arc(k * 128 + 64, 150, 25, 0, 7); c.fill(); } });
  add(caixa(2 * LP, .1, .16, .03, mat(CAL, .85)), 0, 3.56, .06);
  { const cal = new T.Mesh(new T.PlaneGeometry(2 * LP, .7), mat(CAL, .95)); add(cal, 0, 3.9, .008).castShadow = false; }

  /* ---------- Chão de mosaico hidráulico ---------- */
  const chaoT = textura(tela(512, 512, (c, W) => {
    const h = W / 2;
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * h, y = Math.floor(i / 2) * h, e = (i + Math.floor(i / 2)) % 2;
      c.save(); c.translate(x + h / 2, y + h / 2); c.fillStyle = e ? "#26365C" : "#DDE3EC"; c.fillRect(-h / 2, -h / 2, h, h);
      c.fillStyle = e ? "#DDE3EC" : "#26365C"; for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, -14); c.quadraticCurveTo(52, -58, 92, 0); c.quadraticCurveTo(52, 58, 0, 14); c.fill(); }
      c.fillStyle = "#C99A3A"; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); c.strokeStyle = "rgba(10,15,28,.35)"; c.lineWidth = 3; c.strokeRect(-h / 2, -h / 2, h, h); c.restore();
    }
  }), 2 * LP / .8, 6 / .8);
  const chao = new T.Mesh(new T.PlaneGeometry(2 * LP, 6), mat(0xffffff, .38, 0, { map: chaoT })); chao.rotation.x = -Math.PI / 2; chao.position.z = 3; chao.receiveShadow = true; cena.add(chao);

  /* ---------- Janelas: caixilho, parapeito e a rua ---------- */
  const branco = mat(0xF7F5EF, .45), pedra = mat(0xD8D2C6, .8);
  G.janelas.forEach(j => {
    const w = j.w / 2, g = new T.Group(); cena.add(g); g.position.set(j.x, 0, -.08);
    const arco = r => { const s = new T.Shape(); s.moveTo(-r, j.y0 - (r - w)); s.lineTo(-r, j.y1); s.absarc(0, j.y1, r, Math.PI, 0, true); s.lineTo(r, j.y0 - (r - w)); return s; };
    const aro = arco(w), f = arco(w - .05); f.closePath(); aro.holes.push(new T.Path(f.getPoints(20))); 
    add(new T.Mesh(new T.ExtrudeGeometry(aro, { depth: .06, bevelEnabled: false, curveSegments: 20 }), branco), 0, 0, 0, g);
    const mol = arco(w + .09); mol.holes.push(new T.Path(arco(w).getPoints(20))); add(new T.Mesh(new T.ExtrudeGeometry(mol, { depth: .05, bevelEnabled: false, curveSegments: 20 }), pedra), 0, 0, .08, g);
    add(new T.Mesh(new T.BoxGeometry(.035, j.y1 - j.y0 + w - .04, .04), branco), 0, (j.y0 + j.y1 + w) / 2, .03, g);
    [j.y0 + (j.y1 - j.y0) * .5, j.y1].forEach(y => add(new T.Mesh(new T.BoxGeometry(j.w - .06, .035, .04), branco), 0, y, .03, g));
    add(caixa(j.w + .3, .07, .3, .02, pedra), 0, j.y0 - .05, .16, g);
  });
  const ruaC = document.createElement("canvas"); ruaC.width = 1024; ruaC.height = 512; const ruaT = textura(ruaC);
  const rua = new T.Mesh(new T.PlaneGeometry(5.4, 2.7), new T.MeshBasicMaterial({ map: ruaT, toneMapped: false })); rua.position.set(-3.5, 2.2, -2.4); cena.add(rua);

  /* ---------- Moldura e painel do mês ---------- */
  const S = G.painel.s, px = G.painel.x - 3.5 * S, py = G.painel.y;
  const mold = mat(OCRE, .3), W7 = 7 * S, H6 = 6 * S, bd = .055;
  [[0, H6 / 2 + bd / 2, W7 + 2 * bd, bd], [0, -H6 / 2 - bd / 2, W7 + 2 * bd, bd]].forEach(b => add(caixa(b[2], b[3], .07, .012, mold), G.painel.x + b[0], py - H6 / 2 + b[1], .035));
  [-1, 1].forEach(s => add(caixa(bd, H6, .07, .012, mold), G.painel.x + s * (W7 / 2 + bd / 2), py - H6 / 2, .035));
  const PT = 144, paiC = document.createElement("canvas"); paiC.width = 7 * PT; paiC.height = 6 * PT; const paiT = textura(paiC);
  const paiM = new T.Mesh(new T.PlaneGeometry(W7, H6), mat(0xffffff, .2, 0, { map: paiT })); add(paiM, G.painel.x, py - H6 / 2, .02).castShadow = false;
  const novoC = tela(256, 256, () => {}), novoT = textura(novoC);
  const novo = caixa(S * .985, S * .985, .035, .008, mat(0xE8D9C4, .7)); { const f = new T.Mesh(new T.PlaneGeometry(S * .975, S * .975), mat(0xffffff, .18, 0, { map: novoT })); f.position.z = .0185; novo.add(f); } add(novo).visible = false;

  /* ---------- Relógio de estação ---------- */
  const R = G.relogio.r, rel = new T.Group(); add(rel, G.relogio.x, G.relogio.y, .02);
  { const aro = new T.Mesh(new T.TorusGeometry(R, .028, 14, 48), mat(NOITE, .3, .4)); add(aro, 0, 0, .05, rel);
    const cx = new T.Mesh(new T.CylinderGeometry(R, R, .07, 48), mat(NOITE, .4)); cx.rotation.x = Math.PI / 2; add(cx, 0, 0, .02, rel);
    const face = new T.Mesh(new T.CylinderGeometry(R - .015, R - .015, .01, 48), [mat(0xffffff), mat(0xffffff, .5, 0, { map: textura(tela(512, 512, op.mostrador)) }), mat(0xffffff)]); face.geometry.rotateY(Math.PI / 2); face.rotation.x = Math.PI / 2; face.position.z = .058; face.receiveShadow = true; rel.add(face); }
  const pont = (l, w, z, c) => { const g = new T.BoxGeometry(w, l, .008); g.translate(0, l * .38, 0); const m = new T.Mesh(g, mat(c, .4)); m.position.z = z; m.castShadow = true; rel.add(m); return m; };
  const pH = pont(R * .62, .026, .072, NOITE), pM = pont(R * .92, .018, .082, NOITE), pS = pont(R * .95, .007, .092, 0xB3261E);

  /* ---------- Banco de ripas ---------- */
  const banco = new T.Group(); add(banco, G.banco.x, 0, G.banco.z);
  const LB = G.banco.w, mad = [MADEIRA, 0xA56C3E, 0x8E5930].map(c => mat(c, .5)), ferro = mat(0x1B2745, .35, .5);
  for (let k = 0; k < 5; k++) add(caixa(LB, .035, .075, .012, mad[k % 3]), 0, .47 + (k === 0 ? -.012 : 0), .2 - k * .088, banco);
  for (let k = 0; k < 4; k++) { const r = add(caixa(LB, .075, .03, .012, mad[(k + 1) % 3]), 0, .6 + k * .092, -.215 - k * .02, banco); r.rotation.x = -.2; }
  [-1, 0, 1].forEach(s => {
    const c = new T.CatmullRomCurve3([[0, .98, -.31], [0, .62, -.25], [0, .45, -.2], [0, .43, .05], [0, .42, .2], [0, .3, .24], [0, 0, .2]].map(p => new T.Vector3(...p)));
    add(new T.Mesh(new T.TubeGeometry(c, 28, .02, 8), ferro), s * (LB / 2 - .1), 0, 0, banco);
    const d = new T.CatmullRomCurve3([[0, .43, -.16], [0, .22, -.2], [0, 0, -.28]].map(p => new T.Vector3(...p))); add(new T.Mesh(new T.TubeGeometry(d, 12, .02, 8), ferro), s * (LB / 2 - .1), 0, 0, banco);
    if (s) { const e = new T.CatmullRomCurve3([[0, .44, .2], [0, .66, .22], [0, .7, .05], [0, .68, -.24]].map(p => new T.Vector3(...p))); add(new T.Mesh(new T.TubeGeometry(e, 20, .018, 8), ferro), s * (LB / 2 - .1), 0, 0, banco); }
  });

  /* ---------- O que ficou em cima do banco: jornal, cartas e um pastel de nata ---------- */
  const objs = new T.Group(); banco.add(objs); objs.position.y = .492;
  { const jor = new T.Group(); add(jor, G.jornal, 0, .02, objs); jor.rotation.set(.62, .22, 0); jor.position.y = .1; jor.scale.setScalar(1.25);
    const t = textura(tela(384, 512, (c, W, H) => { c.fillStyle = "#EFEBDF"; c.fillRect(0, 0, W, H); c.fillStyle = "#14213D"; c.font = "900 54px Roboto,sans-serif"; c.textAlign = "center"; c.fillText("O Intervalo", W / 2, 62); c.fillRect(20, 80, W - 40, 4); const s = 30, x0 = 57, y0 = 102; c.strokeStyle = "#14213D"; for (let i = 0; i < 10; i++) { c.lineWidth = i % 3 ? 1.5 : 4.5; c.beginPath(); c.moveTo(x0 + i * s, y0); c.lineTo(x0 + i * s, y0 + 9 * s); c.moveTo(x0, y0 + i * s); c.lineTo(x0 + 9 * s, y0 + i * s); c.stroke(); } c.font = "700 23px Roboto,sans-serif"; "5,,,3,,7,,,1,,2,,,9,,,6,,,,8,1,,,4,,,3,,,,5,,2,,,,6,,,,,,8,,,,1,,7,,,,5,,,2,,,4,9,,,,8,,,6,,,7,,2,,,9,,1,,,3".split(",").slice(0, 81).forEach((n, i) => n && c.fillText(n, x0 + (i % 9 + .5) * s, y0 + Math.floor(i / 9) * s + 23)); c.fillStyle = "#8b8778"; for (let k = 0; k < 7; k++) c.fillRect(24 + (k % 2) * 176, 396 + Math.floor(k / 2) * 26, 150, 9); }));
    const lat = mat(0xDDD8C9, .9), fr = mat(0xffffff, .9, 0, { map: t }); add(new T.Mesh(new T.BoxGeometry(.24, .02, .32), [lat, lat, fr, lat, lat, lat]), 0, 0, 0, jor); }
  { const bar = new T.Group(); add(bar, G.cartas, 0, .06, objs); bar.scale.setScalar(1.35);
    const verso = mat(COBALTO, .4), lado = mat(0xffffff, .7);
    add(new T.Mesh(new T.BoxGeometry(.09, .05, .13), [lado, lado, verso, lado, lado, lado]), -.07, .025, -.03, bar).rotation.y = .2;
    [["A", "♠", NOITE], ["K", "♥", 0xB3261E], ["Q", "♦", 0xB3261E]].forEach((q, i) => { const t = textura(tela(180, 260, (c, W, H) => { c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); c.fillStyle = "#" + cor(q[2]).getHexString(); c.textAlign = "center"; c.font = "900 62px Roboto,sans-serif"; c.fillText(q[0], 38, 62); c.font = "150px serif"; c.fillText(q[1], W / 2, 200); })); const k = add(new T.Mesh(new T.BoxGeometry(.09, .003, .13), [lado, lado, mat(0xffffff, .5, 0, { map: t }), lado, lado, lado]), .05 + i * .035, .045 + i * .006, .02, bar); k.rotation.set(.75, 0, .12 - i * .22); }); }
  { const pra = new T.Group(); add(pra, G.nata, 0, .06, objs); pra.scale.setScalar(1.3);
    const v = (l) => l.map(p => new T.Vector2(...p));
    add(new T.Mesh(new T.LatheGeometry(v([[0, .004], [.06, .004], [.085, .014], [.115, .026], [.112, .03], [.08, .019], [0, .012]]), 40), mat(0xF7F8FB, .2)), 0, 0, 0, pra);
    const aro = new T.Mesh(new T.TorusGeometry(.107, .0028, 6, 48), mat(COBALTO, .3)); aro.rotation.x = Math.PI / 2; add(aro, 0, .029, 0, pra);
    const g = new T.LatheGeometry(v([[.036, 0], [.044, .012], [.054, .034], [.062, .052], [.058, .055], [.05, .046]]), 48), pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const a = Math.atan2(pos.getZ(i), pos.getX(i)), f = 1 + .025 * Math.sin(a * 24 + pos.getY(i) * 120); pos.setX(i, pos.getX(i) * f); pos.setZ(i, pos.getZ(i) * f); } g.computeVertexNormals();
    add(new T.Mesh(g, mat(0xD08F45, .65, 0, { side: T.DoubleSide })), 0, .014, 0, pra);
    const cr = new T.Mesh(new T.SphereGeometry(.053, 32, 12, 0, 6.284, 0, 1.2), mat(0xffffff, .28, 0, { map: textura(tela(256, 128, (c, W, H) => { c.fillStyle = "#F2BC45"; c.fillRect(0, 0, W, H); [[30, 40, 26], [90, 70, 20], [150, 30, 28], [205, 66, 22], [120, 12, 24], [240, 20, 18], [60, 96, 14], [180, 98, 16]].forEach(q => { const r = c.createRadialGradient(q[0], q[1], 2, q[0], q[1], q[2]); r.addColorStop(0, "#5B2A0C"); r.addColorStop(.6, "rgba(140,72,20,.8)"); r.addColorStop(1, "rgba(200,120,40,0)"); c.fillStyle = r; c.fillRect(0, 0, W, H); }); })) })); cr.scale.y = .32; add(cr, 0, .052, 0, pra); }

  /* ---------- Máquina das senhas ---------- */
  const mq = new T.Group(); add(mq, G.maquina.x, 0, G.maquina.z);
  const azul = mat(COBALTO, .25, .05);
  { const base = new T.Mesh(new T.CylinderGeometry(.21, .23, .05, 40), ferro); add(base, 0, .025, 0, mq); add(new T.Mesh(new T.CylinderGeometry(.035, .035, .86, 20), ferro), 0, .46, 0, mq);
    add(caixa(.46, .62, .3, .07, azul), 0, 1.17, 0, mq);
    add(caixa(.36, .17, .02, .02, mat(0xF4F7FB, .4)), 0, 1.33, .15, mq);
    const et = new T.Mesh(new T.PlaneGeometry(.33, .14), mat(0xffffff, .5, 0, { map: textura(tela(330, 140, (c, W, H) => { c.fillStyle = "#F4F7FB"; c.fillRect(0, 0, W, H); c.fillStyle = "#14213D"; c.textAlign = "center"; c.font = "900 62px Roboto,sans-serif"; c.fillText("Senhas", W / 2, 66); c.font = "500 31px Roboto,sans-serif"; c.fillText("Uma por dia", W / 2, 112); })) })); add(et, 0, 1.33, .1615, mq); et.castShadow = false;
    add(caixa(.3, .035, .03, .012, mat(0x0A0F1C, .5)), 0, 1.0, .15, mq); }
  const botao = new T.Mesh(new T.CylinderGeometry(.062, .066, .04, 36), mat(OCRE, .25, 0, { emissive: OCRE, emissiveIntensity: .15 })); botao.rotation.x = Math.PI / 2; add(botao, 0, 1.145, .165, mq);
  { const a = new T.Mesh(new T.TorusGeometry(.074, .012, 10, 36), mat(0xF4F7FB, .3)); add(a, 0, 1.145, .152, mq); }
  const papelC = tela(256, 384, () => {}), papelT = textura(papelC), papel = new T.Mesh(new T.PlaneGeometry(.23, .345, 1, 10), mat(0xffffff, .85, 0, { map: papelT, side: T.DoubleSide })); add(papel, 0, 1, .17, mq).visible = false;
  const pBase = papel.geometry.attributes.position.array.slice();

  /* ---------- Mostrador da senha, pendurado do teto ---------- */
  const led = new T.Group(); add(led, G.led.x, G.led.y, G.led.z);
  add(caixa(G.led.w + .08, G.led.h + .08, .1, .035, mat(NOITE, .35)), 0, 0, 0, led); [-1, 1].forEach(s => add(new T.Mesh(new T.CylinderGeometry(.009, .009, 1.4, 8), ferro), s * .2, .85, 0, led));
  const ledC = tela(512, 288, () => {}), ledT = textura(ledC), ledM = new T.Mesh(new T.PlaneGeometry(G.led.w, G.led.h), new T.MeshBasicMaterial({ map: ledT, toneMapped: false })); ledM.position.z = .0515; led.add(ledM);

  /* ---------- Candeeiros, vaso e porta (a porta só se vê em ecrãs largos) ---------- */
  const globos = [];
  G.candeeiros.forEach(x => { add(new T.Mesh(new T.CylinderGeometry(.008, .008, .9, 8), ferro), x, 3.56, .9); const m = mat(0xFFF4DC, .3, 0, { emissive: 0xFFD79A, emissiveIntensity: 0 }), g = new T.Mesh(new T.SphereGeometry(.13, 28, 20), m); g.position.set(x, 3.0, .9); cena.add(g); add(new T.Mesh(new T.CylinderGeometry(.05, .07, .06, 24), mat(0xB98A2E, .3, .7)), x, 3.13, .9); globos.push(m); });
  { const v = new T.Group(); add(v, G.vaso.x, 0, G.vaso.z); const barro = mat(0xB9603A, .8); add(new T.Mesh(new T.LatheGeometry([[0, 0], [.13, 0], [.19, .3], [.21, .3], [.21, .36], [.18, .36], [.17, .3], [0, .3]].map(p => new T.Vector2(...p)), 32), barro), 0, 0, 0, v);
    for (let k = 0; k < 13; k++) { const h = .5 + ((k * 37) % 11) / 18, s = new T.Shape(); s.moveTo(-.022, 0); s.quadraticCurveTo(-.05, h * .5, 0, h); s.quadraticCurveTo(.05, h * .5, .022, 0); const f = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .008, bevelEnabled: false, curveSegments: 10 }), mat(k % 3 ? 0x3F7A4A : 0x5C9A58, .55)); const a = k * 2.4; add(f, Math.cos(a) * .07, .3, Math.sin(a) * .07, v); f.rotation.order = "YXZ"; f.rotation.set(.07 + (k % 4) * .055, Math.PI / 2 - a, 0); } }
  { const d = new T.Group(); add(d, G.porta.x, 0, .03); const verde = mat(0x24573F, .4); add(caixa(1.16, 2.62, .1, .02, pedra), 0, 1.31, -.01, d); add(caixa(.96, 2.46, .1, .02, verde), 0, 1.24, .03, d);
    [[-.21, .62], [.21, .62]].forEach(q => add(caixa(.34, .82, .03, .02, mat(0x2C6A4D, .4)), q[0], q[1], .085, d));
    const vid = mat(0xDFE9F2, .15, 0, { emissive: 0xBFD4EA, emissiveIntensity: .25 }); [[-.21, 1.72], [.21, 1.72]].forEach(q => add(caixa(.34, 1.12, .02, .02, vid), q[0], q[1], .085, d)); add(new T.Mesh(new T.SphereGeometry(.036, 20, 14), mat(0xC9973A, .2, .8)), .41, 1.1, .14, d); }

  /* ---------- Um toque da época ---------- */
  const luzes = [];
  if (op.epoca === "natal") {
    const n = 34, larg = G.painel.s * 7 + .5, cs = [0xFFC24A, 0x6FA8FF, 0xFFF0CF, 0xE2574C], pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new T.Vector3(G.painel.x - larg / 2 + larg * t, py + .13 - Math.abs(Math.sin(t * Math.PI * 4)) * .1, .1)); }
    add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, .005, 5), mat(0x1F4030, .8)), 0, 0, 0);
    pts.forEach((p, i) => { const m = mat(cs[i % 4], .3, 0, { emissive: cs[i % 4], emissiveIntensity: 1.6 }); const b = new T.Mesh(new T.SphereGeometry(.018, 10, 8), m); b.position.copy(p); b.position.y -= .02; cena.add(b); luzes.push(m); });
  } else if (op.epoca === "santos") {
    const cs = [COBALTO, OCRE, 0xC8443A, 0x2F8A5B, 0xF4F7FB].map(c => mat(c, .8, 0, { side: T.DoubleSide }));
    [[-LP, 0], [0, LP]].forEach(q => { for (let i = 0; i < 28; i++) { const t = i / 27, s = new T.Shape([[-.07, 0], [.07, 0], [.07, -.2], [0, -.14], [-.07, -.2]].map(p => new T.Vector2(...p))), m = new T.Mesh(new T.ShapeGeometry(s), cs[i % 5]); add(m, q[0] + LP * t, 3.62 - Math.sin(t * Math.PI) * .3, .55); } });
  }

  /* ---------- Luz ---------- */
  const ceu = new T.HemisphereLight(0xffffff, 0x8a7a66, 1); cena.add(ceu);
  const sol = new T.DirectionalLight(0xffffff, 3); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5, near: .5, far: 20 }); sol.shadow.bias = -.0006; sol.shadow.normalBias = .02; sol.shadow.radius = 3; cena.add(sol, sol.target); sol.target.position.set(0, .8, 1);
  const frente = new T.DirectionalLight(0xffffff, 1); frente.castShadow = true; frente.shadow.mapSize.set(1024, 1024); Object.assign(frente.shadow.camera, { left: -6, right: 6, top: 5, bottom: -4, near: .5, far: 18 }); frente.shadow.bias = -.0008; frente.shadow.normalBias = .03; frente.shadow.radius = 7; frente.position.set(3.4, 5.6, 7.5); frente.target.position.set(0, 1.4, 0); cena.add(frente, frente.target);
  const lamp = G.candeeiros.map(x => { const l = new T.PointLight(0xFFC77A, 0, 9, 1.7); l.position.set(x, 2.95, 1.2); cena.add(l); return l; });
  { const e = new T.Scene(); e.add(new T.Mesh(new T.SphereGeometry(8, 16, 10), new T.MeshBasicMaterial({ color: 0x8C93A0, side: T.BackSide })));
    [[3, 4, 6, 3, 2], [-4, 3, 5, 2, 3]].forEach(q => { const m = new T.Mesh(new T.PlaneGeometry(q[3], q[4]), new T.MeshBasicMaterial({ color: new T.Color(5, 5, 5), side: T.DoubleSide })); m.position.set(q[0], q[1], q[2]); m.lookAt(0, 1, 0); e.add(m); });
    const pm = new T.PMREMGenerator(renderer); cena.environment = pm.fromScene(e, .05).texture; pm.dispose(); }

  /* ---------- Estado ---------- */
  let luzAntes = null, alvo = { x: 0, y: 0 }, atual = { x: 0, y: 0 }, anim = null, viva = true, pedido = 0, lentos = 0, medidos = 0, ultimo = 0;
  function luz(L) {
    /* L.d: 1 dia, 0 noite. L.g: 1 com o sol baixo. L.az: -1 manhã (nascente) a 1 tarde. L.h: altura do sol, 0 a 1. */
    luzAntes = L; const d = L.d, g = L.g;
    op.rua(ruaC, L); ruaT.needsUpdate = true;
    sol.color.copy(mix(0xFFF3DE, 0xFF9A4D, g)); sol.intensity = 6 * d * (.65 + .35 * g);
    /* Mais a pique do que a verdade, para a mancha de luz cair na parte do chão que se vê. */
    sol.position.set(-L.az * 3.2 + .3, 7.4 + 1.6 * L.h, -3.3 - 1.1 * g);
    ceu.color.copy(mix(0x5C78B8, 0xEAF1FF, d)); ceu.groundColor.copy(mix(0x3B2C22, 0xC2AC90, d)); ceu.intensity = .3 + 1.15 * d;
    frente.color.copy(mix(mix(0x8FA6DC, 0xFFFFFF, d).getHex(), 0xFFC792, g * .7 * d)); frente.intensity = .3 + 1.75 * d;
    const n = 1 - d; lamp.forEach(l => { l.intensity = (n * .95 + g * d * .35) * 7.5; }); globos.forEach(m => { m.emissiveIntensity = .15 + n * 2.1 + g * .7; });
    cena.environmentIntensity = .16 + .42 * d; cena.background = mix(0x0A0F1C, 0xBFD6F2, d);
    renderer.toneMappingExposure = .98 + .02 * n; renderer.shadowMap.needsUpdate = true; pede();
  }
  function relogio(t) { const s = t.getSeconds(), m = t.getMinutes() + s / 60, h = t.getHours() % 12 + m / 60; pS.rotation.z = -s * Math.PI / 30; pM.rotation.z = -m * Math.PI / 30; pH.rotation.z = -h * Math.PI / 6; const mn = Math.floor(m); if (relogio.m !== mn) { relogio.m = mn; renderer.shadowMap.needsUpdate = true; } pede(); }
  function desenhaPainel(salta, estado) { op.desenhaPainel(paiC.getContext("2d"), PT, salta, estado); paiT.needsUpdate = true; pede(); }
  function desenhaLed() { op.desenhaLed(ledC.getContext("2d"), 512, 288); ledT.needsUpdate = true; pede(); }
  function tamanho() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(op.fotografia ? 1 : devicePixelRatio || 1, lentos > 1 ? 1 : 2)); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = 2 * Math.atan(G.cam.h / 2 / G.cam.z) * 180 / Math.PI; cam.updateProjectionMatrix(); pede();
  }
  function pede() { if (viva && !pedido) pedido = requestAnimationFrame(quadro); }
  function quadro(t) {
    pedido = 0; if (!viva) return;
    const dt = Math.min(60, t - ultimo); let mexe = false;
    if (anim) { mexe = true; if (!anim.t0) anim.t0 = t; const k = (t - anim.t0) / anim.ms; anim.f(Math.min(1, k)); renderer.shadowMap.needsUpdate = true; if (k >= 1) { const f = anim.fim; anim = null; if (f) f(); } }
    const f = 1 - Math.pow(.004, dt / 1000); atual.x += (alvo.x - atual.x) * f; atual.y += (alvo.y - atual.y) * f;
    if (Math.abs(alvo.x - atual.x) + Math.abs(alvo.y - atual.y) > .002) mexe = true; else Object.assign(atual, alvo);
    cam.position.set(atual.x * .75, G.cam.y + atual.y * .3, G.cam.z); cam.lookAt(atual.x * .1, G.cam.y + atual.y * .04, 0);
    renderer.render(cena, cam);
    /* Aparelho lento: primeiro menos píxeis; se não chegar, volta-se à imagem parada. */
    if (mexe && ultimo && t - ultimo < 1000 && !op.forcar) { medidos++; if (t - ultimo > 45) lentos += .1; else lentos = Math.max(0, lentos - .05); if (lentos > 1 && !tamanho.menos) { tamanho.menos = true; tamanho(); } if (lentos > 3) { lentos = 0; op.lento(); return; } }
    ultimo = t; if (mexe) pede();
  }
  if (luzes.length && op.movimento()) { let k = 0; setInterval(() => { if (!viva || document.hidden) return; k++; luzes.forEach((m, i) => { m.emissiveIntensity = (i + k) % 4 ? 1.7 : .35; }); pede(); }, 900); }
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); viva = false; op.lento(); });

  function dobraPapel(k) { const a = papel.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const y = pBase[i * 3 + 1] - .1725, q = Math.max(0, -y - .03); a.setXYZ(i, pBase[i * 3], y * k, .5 * q * q * k + .02); } a.needsUpdate = true; papel.geometry.computeVertexNormals(); }
  const api = {
    luz, relogio, desenhaPainel, desenhaLed, tamanho, pede,
    semPonteiros() { pH.visible = pM.visible = pS.visible = false; pede(); },
    olhar(x, y) { alvo = { x, y }; pede(); },
    vida(v) { viva = v; if (v) { ultimo = 0; pede(); } },
    papel(sim) { papel.visible = sim; if (sim) { op.desenhaSenha(papelC.getContext("2d"), 256, 384); papelT.needsUpdate = true; dobraPapel(1); } renderer.shadowMap.needsUpdate = true; pede(); },
    tirar(fim) {
      op.desenhaSenha(papelC.getContext("2d"), 256, 384); papelT.needsUpdate = true;
      if (!op.movimento()) { api.papel(true); return fim(); }
      dobraPapel(.02); papel.visible = true;
      anim = { ms: 950, f: k => { botao.position.z = .165 - .022 * Math.sin(Math.min(1, k * 5) * Math.PI); const j = suave((k - .12) / .8); dobraPapel(Math.max(.02, (Math.floor(j * 9) + suave((j * 9) % 1)) / 9)); }, fim }; pede();
    },
    /* O azulejo de hoje voa do primeiro plano e assenta na parede. */
    assentar(lugar, desenha, bate, fim) {
      desenha(novoC.getContext("2d"), 256); novoT.needsUpdate = true;
      const x = px + (lugar % 7 + .5) * S, y = py - (Math.floor(lugar / 7) + .5) * S;
      if (!op.movimento()) { fim(); bate(); return; }
      novo.visible = true; let bateu = false;
      anim = { ms: 1500, f: k => { const a = suave(k / .45), b = suave((k - .5) / .32), z = 2.6 - 1.5 * a; novo.position.set(x * b + (1 - b) * x * .3, (1 - b) * (.7 + 1.0 * a) + y * b, z * (1 - b * b) + .045 * b); novo.rotation.set((1 - a) * 1.4 - (1 - b) * .12, (1 - a) * -2.4 + (1 - b) * .25, 0); if (b >= .99 && !bateu) { bateu = true; bate(); } if (bateu) novo.position.z = .045 + .018 * Math.sin((k - .82) / .18 * Math.PI) * (1 - k); }, fim() { novo.visible = false; fim(); renderer.shadowMap.needsUpdate = true; pede(); } }; pede();
    },
    fechar() { viva = false; renderer.dispose(); }
  };
  tamanho();
  return api;
}
