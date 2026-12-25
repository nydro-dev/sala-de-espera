/* Onda gigante — quem surfa: um corpo de fato de borracha e colete, com os pés na prancha, a mota de água que o larga e o rasto.
   O corpo é uma dúzia de peças esticadas entre juntas; as juntas calculam-se a cada imagem a partir do que ele está a fazer. */
import * as T from "../vendor/three.js";
import { U, LUZ } from "./luz.js";
const V3 = T.Vector3, lim = (v, a, b) => v < a ? a : v > b ? b : v, mist = (a, b, t) => a + (b - a) * t, chega = (dt, k) => 1 - Math.exp(-dt * k);
const TAM = 1.35; /* um pouco maior do que a vida, para se ver ao pé de uma onda destas */

const material = extra => new T.ShaderMaterial(Object.assign({ uniforms: Object.assign({ uCor: { value: new V3(1, 1, 1) }, uCor2: { value: new V3(1, 1, 1) }, uBrilho: { value: .3 }, uForca: { value: 0 } }, U),
  vertexShader: `varying vec3 vP, vN, vL; void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vL = position; vN = mat3(modelMatrix) * (normal / vec3(dot(modelMatrix[0].xyz, modelMatrix[0].xyz), dot(modelMatrix[1].xyz, modelMatrix[1].xyz), dot(modelMatrix[2].xyz, modelMatrix[2].xyz))); gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: LUZ + `uniform vec3 uCor, uCor2; uniform float uBrilho, uForca; varying vec3 vP, vN, vL; void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vP), c = uCor; if (uCor2.x >= 0. && abs(vL.z) < .055) c = uCor2; float d = max(dot(N, uSol), 0.), fr = pow(1. - max(dot(N, V), 0.), 3.); vec3 l = c * (uHorizonte * (.42 + .30 * N.y) + uZenite * .35 + uCorSol * .42 * d) + ceuLiso(reflect(-V, N)) * fr * uBrilho + uCorSol * pow(max(dot(reflect(-V, N), uSol), 0.), 40.) * uBrilho * .7;
    if (uForca > 0.) { gl_FragColor = vec4(revela(c * (.7 + 1.6 * fr)), uForca * (.35 + .65 * fr)); return; } gl_FragColor = vec4(revela(neblina(l, vP)), 1.); }` }, extra));
const cor = h => { const c = new T.Color(h); return new V3(c.r, c.g, c.b); };

/* A prancha: comprida e fina, bicuda, com o bico levantado. Ao longo de x, com o convés para y. */
function prancha() {
  const g = new T.BufferGeometry(), N = 18, M = 8, p = [], ix = []; for (let i = 0; i <= N; i++) { const t = i / N, x = (t - .46) * 2.15, w = .235 * Math.pow(Math.sin(Math.PI * Math.min(1, .10 + t * .90)), .62) * (t > .55 ? 1 - Math.pow((t - .55) / .45, 2.2) * .92 : .82 + .33 * t), y = .20 * Math.pow(Math.max(0, t - .55) / .45, 2.2) + .035 * Math.pow(Math.max(0, .25 - t) / .25, 2); for (let j = 0; j < M; j++) { const a = j / M * 2 * Math.PI; p.push(x, y + Math.sin(a) * .034, Math.cos(a) * Math.max(.004, w)); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; ix.push(a, b, a + M, b, b + M, a + M); } g.setAttribute("position", new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export function surfista(fantasma) {
  const g = new T.Group(), mats = [], mat = (c, b = .3, c2 = null) => { const m = material(fantasma ? { transparent: true, depthWrite: false } : { side: T.DoubleSide }); m.uniforms.uCor.value = fantasma ? cor("#ff9ad5") : cor(c); m.uniforms.uCor2.value = c2 && !fantasma ? cor(c2) : new V3(-1, 0, 0); m.uniforms.uBrilho.value = b; m.uniforms.uForca.value = fantasma ? .8 : 0; mats.push(m); return m; };
  const fato = mat("#141a26", .45), pele = mat("#c08457", .12), colete = mat("#e9812b", .15), casco = mat("#f4f1e6", .5), tab = mat("#f3efe2", .6, "#1E4FA3"), risca = mat("#e9ae2b", .3);
  const cil = new T.CylinderGeometry(1, .82, 1, 10, 1), bola = new T.SphereGeometry(1, 14, 10), pr = prancha(); const peca = (geo, m) => { const o = new T.Mesh(geo, m); o.matrixAutoUpdate = false; o.frustumCulled = false; o.renderOrder = fantasma ? 6 : 1; g.add(o); return o; };
  const OSSOS = [["pe", "je", .070, fato], ["je", "ae", .102, fato], ["pd", "jd", .070, fato], ["jd", "ad", .102, fato], ["oe", "ce", .058, fato], ["ce", "me", .048, fato], ["od", "cd", .058, fato], ["cd", "md", .048, fato], ["pt", "ca", .060, fato]].map(([a, b, r, m]) => ({ a, b, r, o: peca(cil, m) }));
  const BOLAS = [["je", .076, fato], ["jd", .076, fato], ["ce", .054, fato], ["cd", .054, fato], ["oe", .078, fato], ["od", .078, fato], ["me", .052, pele], ["md", .052, pele], ["pe", .07, pele], ["pd", .07, pele], ["ae", .108, fato], ["ad", .108, fato]].map(([a, r, m]) => ({ a, r, o: peca(bola, m) }));
  const tronco = peca(bola, colete), bacia = peca(bola, fato), cinta = peca(bola, risca), ombros = peca(bola, colete), cabeca = peca(bola, pele), cabelo = peca(bola, casco), tabua = peca(pr, tab);
  const J = {}; for (const k of ["pe", "pd", "je", "jd", "ae", "ad", "oe", "od", "ce", "cd", "me", "md", "ba", "pt", "ca"]) J[k] = new V3();
  const F = new V3(1, 0, 0), N = new V3(0, 1, 0), S = new V3(0, 0, 1), C = new V3(0, 1, 0), t1 = new V3(), t2 = new V3(), t3 = new V3(), m = new T.Matrix4(), m2 = new T.Matrix4(), Y = new V3(0, 1, 0);
  const est = { baixo: .4, vira: 0, trava: 0, ar: 0, cai: 0, festa: 0, t: 0, rola: 0 };
  /* uma peça comprida entre dois pontos */
  function osso(o, a, b, r) { t1.subVectors(b, a); const l = t1.length() || .001; t1.divideScalar(l); t2.set(0, 0, 1).addScaledVector(t1, -t1.z); if (t2.lengthSq() < .01) t2.set(1, 0, 0); t2.normalize(); t3.crossVectors(t1, t2); m.makeBasis(t2, t1, t3); m.scale(t3.set(r, l * 1.03, r)); m.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); o.matrix.copy(m); }
  function meio(o, a, b, l, para) { t1.subVectors(b, a); const d = Math.min(l * .999, t1.length()), h = Math.sqrt(Math.max(0, l * l - d * d)) / 2; t2.copy(para).addScaledVector(t1, -para.dot(t1) / Math.max(.0001, t1.lengthSq())).normalize(); return o.addVectors(a, b).multiplyScalar(.5).addScaledVector(t2, h); } /* o joelho ou o cotovelo */
  /* pos: os pés; frente e cima: para onde vai a prancha e a água por baixo; e: { vira, trava, ar, cai, festa, agacha, sobe } */
  function move(dt, pos, frente, cima, e) {
    est.t += dt; est.baixo = mist(est.baixo, e.cai ? .2 : e.agacha, chega(dt, 9)); est.vira = mist(est.vira, e.vira, chega(dt, 11)); est.trava = mist(est.trava, e.trava ? 1 : 0, chega(dt, 7)); est.ar = mist(est.ar, e.ar ? 1 : 0, chega(dt, 9)); est.cai = mist(est.cai, e.cai ? 1 : 0, chega(dt, 5)); est.festa = mist(est.festa, e.festa ? 1 : 0, chega(dt, 5)); if (e.cai) est.rola += dt * 7; else est.rola = 0;
    const v = est.vira, b = est.baixo, w = est.t;
    F.copy(frente).normalize(); N.copy(cima).addScaledVector(F, -cima.dot(F)).normalize(); S.crossVectors(F, N); /* S: a direita da prancha */ if (est.trava > .01) { /* a travar, o peso vai para trás e o bico levanta */ const q = est.trava * .24; F.multiplyScalar(Math.cos(q)).addScaledVector(N, Math.sin(q)); N.crossVectors(S, F).normalize(); }
    const roda = -v * .62 * (1 - est.ar * .5) + Math.sin(est.rola) * est.cai; N.multiplyScalar(Math.cos(roda)).addScaledVector(S, -Math.sin(roda)); S.crossVectors(F, N);
    m.makeBasis(F, N, S); m.scale(t3.set(TAM, TAM, TAM)); m.setPosition(pos); tabua.matrix.copy(m); m2.copy(m); if (est.cai > .3) { tabua.matrix.setPosition(pos.x + est.rola * .5, pos.y + Math.sin(est.rola) * 1.2, pos.z + est.rola * .4); }
    /* o corpo equilibra-se entre a prancha e o chão da gente, e deita-se para dentro da curva */
    C.copy(N).multiplyScalar(.42).addScaledVector(Y, .74).addScaledVector(S, v * -.30 * (1 - est.ar)).normalize(); if (est.cai > .01) C.applyAxisAngle(F, est.rola * est.cai);
    const L = (o, x, y, z) => o.copy(pos).addScaledVector(F, x * TAM).addScaledVector(C, y * TAM).addScaledVector(S, z * TAM), K = (o, x, z) => o.copy(pos).addScaledVector(F, x * TAM).addScaledVector(N, .07 * TAM).addScaledVector(S, z * TAM);
    K(J.pe, .34, .02); K(J.pd, -.40, -.02); const alt = mist(.80, .44, b), bal = Math.sin(w * 2.3) * .012; /* de lado na prancha: o peito para S (a direita), as costas para o outro lado */
    const tr = est.trava; L(J.ba, -.06 + .05 * v - .22 * tr, alt + bal, -.10 - .06 * b); L(J.pt, .10 + .06 * b - .26 * tr, alt + mist(.50, .40, b) + bal, .10 + .16 * b); L(J.ca, .20 + .06 * b - .22 * tr, alt + mist(.79, .66, b) + bal, .14 + .18 * b);
    L(t3, .10 - .22 * tr, alt - .02, -.10); J.ae.copy(t3); L(t3, -.18 - .22 * tr, alt - .02, -.12); J.ad.copy(t3); const jo = t3.copy(S).multiplyScalar(.9).addScaledVector(F, .35), jf = new V3().copy(jo); meio(J.je, J.pe, J.ae, .90 * TAM, jf); jf.addScaledVector(F, -.7); meio(J.jd, J.pd, J.ad, .90 * TAM, jf);
    L(J.oe, .27 + .05 * b - .25 * tr, alt + mist(.60, .50, b), .10 + .14 * b); L(J.od, -.08 + .05 * b - .25 * tr, alt + mist(.60, .50, b), .10 + .16 * b);
    /* braços: o da frente aponta o caminho; o de trás equilibra. */
    const fe = est.festa; L(J.me, .72 - .10 * v, alt + mist(.62, .46, b) + .10 * Math.sin(w * 1.9) - .20 * v + fe * .55 + .16 * tr, .28 + .18 * v); L(J.md, -.58 + .06 * v, alt + mist(.66, .56, b) + .10 * Math.sin(w * 2.1 + 1) + .22 * v + fe * .5, .06 - .28 * v);
    if (est.ar > .01) { L(t3, .12, .10, .22); J.me.lerp(t3, est.ar * (e.agarra ? 1 : .25)); L(t3, -.45, alt + .95, -.20); J.md.lerp(t3, est.ar); } if (est.cai > .01) { L(t3, .6, alt + .9, .4); J.me.lerp(t3, est.cai); L(t3, -.6, alt + .9, -.4); J.md.lerp(t3, est.cai); }
    jf.copy(C).multiplyScalar(-1).addScaledVector(S, .2); meio(J.ce, J.oe, J.me, .60 * TAM, jf); meio(J.cd, J.od, J.md, .60 * TAM, jf);
    for (const q of OSSOS) osso(q.o, J[q.a], J[q.b], q.r * TAM); for (const q of BOLAS) { m.makeScale(q.r * TAM, q.r * TAM, q.r * TAM); m.setPosition(J[q.a]); q.o.matrix.copy(m); }
    const elipse = (o, a, c, rx, ry, rz) => { t1.subVectors(c, a).normalize(); t2.copy(F).addScaledVector(t1, -F.dot(t1)).normalize(); t3.crossVectors(t2, t1); m.makeBasis(t2, t1, t3); m.scale(new V3(rx * TAM, ry * TAM, rz * TAM)); m.setPosition((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); o.matrix.copy(m); };
    const peito = J.ba.clone().lerp(J.pt, .22); elipse(tronco, peito, J.pt, .180, .290, .150); elipse(ombros, J.od, J.oe, .115, .235, .118); elipse(bacia, J.ad, J.ae, .13, .21, .135); elipse(cinta, peito, J.pt.clone().lerp(J.ba, .35), .179, .035, .150); const pc = J.ca.clone().addScaledVector(C, .1); elipse(cabeca, J.ca, pc, .098, .128, .112); elipse(cabelo, J.ca.clone().addScaledVector(C, .06 * TAM).addScaledVector(F, -.02), pc.addScaledVector(C, .06 * TAM), .113, .100, .125);
  }
  return { g, move, J, mats, poeForca(v) { mats.forEach(q => { q.uniforms.uForca.value = v; }); }, poeCor(c) { mats.forEach(q => q.uniforms.uCor.value.set(...c)); }, larga() { cil.dispose(); bola.dispose(); pr.dispose(); mats.forEach(q => q.dispose()); } };
}

/* A mota de água, com quem a guia. Ao longo de x. */
export function mota() {
  const g = new T.Group(), casco = material({}), azul = material({}), preto = material({}), pele = material({}); casco.uniforms.uCor.value = cor("#f4f1e6"); azul.uniforms.uCor.value = cor("#C2452D"); preto.uniforms.uCor.value = cor("#141a26"); pele.uniforms.uCor.value = cor("#c08457"); for (const q of [casco, azul, preto, pele]) q.uniforms.uCor2.value.x = -1;
  const poe = (geo, mt, x, y, z, sx, sy, sz, rz = 0) => { const o = new T.Mesh(geo, mt); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.z = rz; g.add(o); }, b = new T.SphereGeometry(1, 16, 10), c = new T.CylinderGeometry(1, 1, 1, 10), k = new T.BoxGeometry(1, 1, 1);
  poe(b, casco, 0, .25, 0, 1.75, .38, .58); poe(b, azul, .35, .48, 0, 1.15, .30, .42); poe(k, preto, -.45, .74, 0, 1.0, .16, .34); poe(k, preto, .48, .95, 0, .08, .08, .82); poe(c, preto, .5, .82, 0, .07, .3, .07, .3);
  poe(b, azul, -.32, 1.22, 0, .20, .36, .25, -.25); poe(b, pele, -.18, 1.70, 0, .14, .17, .14); poe(b, casco, -.20, 1.76, 0, .155, .14, .155); for (const s of [-1, 1]) { poe(c, preto, .08, 1.18, s * .30, .055, .62, .055, 1.05); poe(c, preto, -.22, .84, s * .26, .08, .5, .08, 1.2); }
  g.scale.setScalar(TAM); return { g, larga() { b.dispose(); c.dispose(); k.dispose(); for (const q of [casco, azul, preto, pele]) q.dispose(); } };
}
export { TAM, material, cor };
