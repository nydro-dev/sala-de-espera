/* Onda gigante — a cena: junta o mar, o céu, a costa e quem surfa; trata das câmaras, dos salpicos e do rasto.
   Está tudo a andar com a onda. O ar, que em terra está parado, passa por ela para trás (−z), e leva consigo a água que salta. */
import * as T from "../vendor/three.js";
import { U, LUZ, poeAmbiente, textura, ceu } from "./luz.js";
import { mar } from "./mar.js";
import { lugar } from "./lugar.js";
import { surfista, mota, material, cor, TAM } from "./surfista.js";
const B = SalaLogica.onda, V3 = T.Vector3, lim = (v, a, b) => v < a ? a : v > b ? b : v, mist = (a, b, t) => a + (b - a) * t, chega = (dt, k) => 1 - Math.exp(-dt * k), suave = (a, b, v) => { v = lim((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, G = 9.8;

/* ---------- Salpicos ---------- */
function gotas(N) {
  const g = new T.BufferGeometry(), pos = new Float32Array(N * 3).fill(-999), dad = new Float32Array(N * 2), vel = new Float32Array(N * 3), vid = new Float32Array(N), dur = new Float32Array(N).fill(1), tam = new Float32Array(N), cai = new Float32Array(N); let k = 0;
  const aP = new T.BufferAttribute(pos, 3), aD = new T.BufferAttribute(dad, 2); g.setAttribute("position", aP); g.setAttribute("aD", aD);
  const m = new T.ShaderMaterial({ uniforms: Object.assign({ uPx: { value: 1 } }, U), transparent: true, depthWrite: false,
    vertexShader: `uniform float uPx; attribute vec2 aD; varying float vA; varying vec3 vP; varying vec2 vS; void main() { vP = position; vec4 p = viewMatrix * vec4(position, 1.); vA = aD.y * smoothstep(.6, 2.5, -p.z); vS = position.xz; gl_PointSize = clamp(aD.x * uPx / max(.3, -p.z), 0., 190. * uPx); gl_Position = projectionMatrix * p; }`,
    fragmentShader: LUZ + `varying float vA; varying vec3 vP; varying vec2 vS; void main() { vec2 q = gl_PointCoord - .5; float r = length(q) * 2., n = texture2D(uRel, gl_PointCoord * .16 + fract(vS * .37)).a, a = smoothstep(1., .25, r + (n - .4) * .7) * vA; if (a < .01) discard; vec3 c = uHorizonte * .72 + uZenite * .25 + uCorSol * (.16 + .10 * (.5 - q.y)); gl_FragColor = vec4(revela(neblina(c, vP)), a); }` });
  const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 7;
  return { o, m, poe(x, y, z, vx, vy, vz, t, r, peso) { const i = k; k = (k + 1) % N; pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); vid[i] = dur[i] = t; tam[i] = r; cai[i] = peso; },
    anda(dt, ar) { for (let i = 0; i < N; i++) { if (vid[i] <= 0) { if (dad[i * 2 + 1]) dad[i * 2 + 1] = 0; continue; } vid[i] -= dt; const j = i * 3, q = 1 - vid[i] / dur[i], a = chega(dt, 2.6 * (1 - cai[i] * .72)); vel[j] -= vel[j] * a; vel[j + 1] -= (vel[j + 1] + 1.2) * a * .7 + G * cai[i] * dt; vel[j + 2] += (ar - vel[j + 2]) * a; pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt; if (pos[j + 1] < -.5) vid[i] = 0; dad[i * 2] = tam[i] * (1 + q * (1.9 - cai[i])); dad[i * 2 + 1] = Math.max(0, Math.min(1, q * 12) * (1 - q) * (.46 + .42 * cai[i])); } aP.needsUpdate = aD.needsUpdate = true; },
    limpa() { vid.fill(0); dad.fill(0); aD.needsUpdate = true; }, larga() { g.dispose(); m.dispose(); } };
}

/* ---------- O rasto da prancha: uma fita branca que a água leva parede acima ---------- */
function rasto() {
  const N = 90, pts = [], g = new T.BufferGeometry(), pos = new Float32Array(N * 6), dad = new Float32Array(N * 6), ix = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const aP = new T.BufferAttribute(pos, 3), aD = new T.BufferAttribute(dad, 3); g.setAttribute("position", aP); g.setAttribute("aD", aD); g.setIndex(ix);
  const m = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `attribute vec3 aD; varying vec3 vP, vD; void main() { vP = position; vD = aD; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: LUZ + `varying vec3 vP, vD; void main() { float b = 1. - abs(vD.x), r = texture2D(uRel, vec2(vD.x * .11, vD.z * .045)).b, n = texture2D(uRel, vec2(vD.x * .06 + .3, vD.z * .021)).a; float a = smoothstep(.0, .9, b) * smoothstep(.95 - vD.y, 1.35 - vD.y, r * .5 + n * .5 + .28) * min(1., vD.y * 2.2); if (a < .01) discard; gl_FragColor = vec4(revela(neblina(uHorizonte * .72 + uZenite * .22 + uCorSol * .2, vP)), a * .62); }` });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 4; const q = {}; let cam = 0, junta = 0;
  return { o, limpa() { pts.length = 0; g.setDrawRange(0, 0); }, larga() { g.dispose(); m.dispose(); },
    anda(dt, M, P, e, forca) {
      cam += dt; for (const p of pts) { M.em(p.x, p.f, q); const y = lim(q.y / Math.max(.1, q.h), 0, 1); p.f += P.c * Math.sqrt(1 - .82 * y) / q.Q * dt; p.t += dt; p.w += dt * (.45 + p.k * .8); } while (pts.length && (pts[0].t > 2.6 || pts[0].f > 1.04)) pts.shift();
      junta += dt; if (forca > 0 && junta > .03) { junta = 0; pts.push({ x: e.x - .5 * Math.cos(e.ang), f: e.f, t: 0, w: .13, k: forca, ang: e.ang, l: cam * 9 }); if (pts.length >= N) pts.shift(); } else if (forca <= 0 && pts.length && pts[pts.length - 1].k) pts.push(Object.assign({}, pts[pts.length - 1], { k: 0 }));
      const n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; M.em(p.x, Math.min(1, p.f), q); let dx = b.x - a.x, du = (b.f - a.f) * q.Q; const l = Math.hypot(dx, du) || 1; dx /= l; du /= l; const up = Math.sin(q.a), uz = -Math.cos(q.a), v = p.k * Math.pow(Math.max(0, 1 - p.t / 2.6), 1.2); for (const s of [-1, 1]) { const j = (i * 2 + (s > 0 ? 1 : 0)) * 3, wx = -du * s * p.w, wq = dx * s * p.w; pos[j] = p.x + wx; pos[j + 1] = q.y + wq * up + Math.cos(q.a) * .09; pos[j + 2] = q.z + wq * uz + Math.sin(q.a) * .09; dad[j] = s; dad[j + 1] = v; dad[j + 2] = p.l; } }
      g.setDrawRange(0, Math.max(0, n - 1) * 6); aP.needsUpdate = aD.needsUpdate = true;
    } };
}

export async function cena(tela) {
  const r = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: "high-performance", stencil: false, alpha: false }), c = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .25, 4000); textura();
  const eu = surfista(false), outro = surfista(true), ski = mota(), got = gotas(1100), ras = rasto(), C = ceu(); outro.g.visible = false; let M = null, L = null, P = null, larg = 1, alt = 1, dvx = 0, dvy = 0, som = null;
  /* a sombra e o cabo do reboque */
  const sm = new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: `varying vec2 vU; void main() { vU = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 vU; void main() { gl_FragColor = vec4(0., .02, .05, .42 * smoothstep(1., .1, length(vU))); }`, side: T.DoubleSide }), sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); const sombra = new T.Mesh(sg, sm); sombra.matrixAutoUpdate = false; sombra.frustumCulled = false; sombra.renderOrder = 3;
  const cm = material({}); cm.uniforms.uCor.value = cor("#e9ae2b"); cm.uniforms.uCor2.value.x = -1; const cg = new T.CylinderGeometry(.03, .03, 1, 5), cabo = new T.Mesh(cg, cm); cabo.matrixAutoUpdate = false; cabo.frustumCulled = false; c.add(C, ras.o, sombra, eu.g, outro.g, ski.g, cabo, got.o);
  const a = {}, b = {}, F = new V3(), N = new V3(), pos = new V3(), alvo = new V3(), olho = new V3(), ve = new V3(), t1 = new V3(), t2 = new V3(), t3 = new V3(), mt = new T.Matrix4(), Y = new V3(0, 1, 0); let salta = true, tempo = 0, tv = 0, tubo = 0, aberto = 0, fov = 60, rec = 0;

  /* onde e como está quem surfa: o ponto na água, para onde aponta a prancha e a normal da água */
  function lugarDe(e, o, p) { M.em(e.x, e.f, o); const s = Math.sin(o.a), k = Math.cos(o.a), q = e.mt > 0 ? e.mt : 0, an = e.ang - (e.man === "cutback" ? 1.7 * Math.sin(Math.PI * q / .85) : e.man === "batida" || e.man === "rasgada" ? .55 * Math.sin(Math.PI * q / .5) : 0); /* a cauda foge: vê-se virar mais do que se vira */ p.set(o.x, o.y + k * .10, o.z + s * .10); F.set(Math.cos(an), Math.sin(an) * s, -Math.sin(an) * k); N.set(0, k, s); if (e.ar > 0) { p.y += e.ar; const q = lim(e.uq / P.V * 1.1, -.9, .9); F.set(.75, q, -.35 * Math.sign(q) * Math.abs(q) + .15); N.set(-q * .5, .9, .3).normalize(); if (e.giro > 0) F.applyAxisAngle(N, -6.2832 * e.giro); } }
  /* a altura da água num sítio qualquer: para a câmara nunca mergulhar */
  function agua(x, z) { M.em(x, 0, b); if (z >= b.z) return .3; let u = 0, v = 1; for (let i = 0; i < 12; i++) { const f = (u + v) / 2; M.em(x, f, b); if (b.z > z) u = f; else v = f; } return b.y; }

  function filma(dt, e, modo) {
    const H = P.H, pe = alt > larg, s = e.x - e.xb, h = Math.max(6, H * .9); tv = modo === "tv" ? 1 : 0; tubo = mist(tubo, e.dentro || s < -.02 * H && e.T > .5 * H && !e.caiu ? 1 : 0, salta ? 1 : chega(dt, e.dentro ? 2.6 : 3.4)); let f = pe ? 66 : 54;
    if (tv) { /* de um barco, à frente e do lado da praia: vê-se a onda toda */
      const q = tempo * .05; olho.set(pos.x + H * (.95 + .3 * Math.sin(q)) + 5, H * .24 + 2.2 + .8 * Math.sin(q * 2.3), a.z + H * (pe ? 1.25 : 1.0) + 7); alvo.set(pos.x - H * (pe ? .12 : .22), H * (pe ? .56 : .50), 0); f = pe ? 62 : 46;
    } else { /* atrás de quem surfa e do lado da praia; com a espuma em cima, abre-se para o lado, e vê-se o que aí vem */
      const perigo = 1 - suave(.25 * H, 1.5 * H, s), d = (6.4 + .17 * H) * (pe ? 1.22 : 1), g = mist(pe ? .60 : .50, 1.08, perigo) + (e.caiu ? .25 : 0), sobe = 1.3 + .045 * H + .06 * pos.y;
      t1.set(pos.x - d * Math.cos(g), pos.y + sobe, pos.z + d * Math.sin(g)); t2.set(pos.x + (pe ? .1 : 1.4) + .06 * H, pos.y + 1.3 + .05 * H, pos.z - .6);
      if (e.ar > 0) { /* afasta-se e baixa os olhos, para a onda não sair do ecrã */ const q = lim(e.ar / (.2 * H), 0, 1); t1.x -= q * d * .22; t1.z += q * d * .3; t1.y += q * 1.2; t2.y -= e.ar * .55 + q * .05 * H; } if (e.caiu) { /* a queda vê-se de fora, à frente e do lado da praia, com a espuma a passar por cima */ t1.set(pos.x + H * (pe ? .55 : .7) + 7, H * .22 + 4, a.z + H * (pe ? 1.55 : 1.25) + 9); t2.set(pos.x - H * .1, H * .30 + 1, a.z * .5); f = pe ? 60 : 48; }
      if (tubo > .01 && !e.caiu) { /* dentro do tubo, a seguir a quem surfa, com a saída ao fundo */ M.em(pos.x - (pe ? 6.2 : 5.4) - .06 * H, .30, b); t3.set(b.x, b.y + 1.5 + .035 * H, b.z + 1.5 + .03 * H); t1.lerp(t3, tubo); t2.lerp(t3.set(pos.x + 2.5, pos.y + 1.1 + .02 * H, pos.z + .9 + .03 * H), tubo); f = mist(f, pe ? 84 : 70, tubo); }
      olho.copy(t1); alvo.copy(t2);
    }
    const k = salta ? 1 : chega(dt, tv ? 3 : e.caiu ? 4.5 : 7.5), kx = salta ? 1 : chega(dt, tv ? 6 : e.caiu ? 9 : 16); /* ao longo da onda vai presa a quem surfa; para cima e para os lados, segue com calma */
    if (salta) { cam.position.copy(olho); ve.copy(alvo); } else { cam.position.x += e.dx || 0; ve.x += e.dx || 0; cam.position.x = mist(cam.position.x, olho.x, kx * .5); cam.position.y = mist(cam.position.y, olho.y, k); cam.position.z = mist(cam.position.z, olho.z, k); ve.x = mist(ve.x, alvo.x, kx * .5); ve.y = mist(ve.y, alvo.y, k); ve.z = mist(ve.z, alvo.z, k); }
    if (tubo < .5) { const y = agua(cam.position.x, cam.position.z) + 1.5; if (cam.position.y < y) cam.position.y = y; } fov = salta ? f : mist(fov, f, chega(dt, 4)); if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.lookAt(ve); cam.updateMatrixWorld(); U.uEscuro.value = tubo * .10; salta = false;
  }

  const rnd = (u = 1) => (Math.random() - .5) * 2 * u; let dv = 0;
  function salpica(dt, e, calmo) {
    const H = P.H, vento = AM.vento, ar = -P.c, vv = (calmo ? .4 : 1); dv += dt * 60; const n = Math.floor(dv); dv -= n; if (n > 6) return;
    for (let q = 0; q < n; q++) {
      /* a crista a desfazer-se ao vento */
      for (let j = 0; j < 2; j++) if (Math.random() < vento * vv) { const x = Math.max(e.xb - .5 * H, cam.position.x - H) + Math.random() * H * 4.5; M.em(x, 1, b); const cr = lim(b.p - .35, 0, 1) * 1.3; if (Math.random() < cr) got.poe(x, b.y + .2, b.z - .4, rnd(2), 1.5 + Math.random() * 3 + H * .05, ar * .3 - Math.random() * 4, .8 + Math.random() * 1.3, (500 + Math.random() * 1100) * (1 + H * .035), .06); }
      /* a frente da espuma, onde rebenta: rebentam nuvens */
      for (let j = 0; j < 4; j++) if (Math.random() < .8 * vv) { const w = Math.random(), u = e.T + (.15 + 2.2 * w * w) * H, x = e.xb - u, v = Math.random(); M.em(x, 0, b); got.poe(x + rnd(2), H * .8 * v, b.z + H * (.75 - .75 * v) * (.6 + .4 * Math.random()) * lim(u / H, .3, 1), 3 + rnd(3), 2 + Math.random() * 5 + H * .18, 9 + Math.random() * 8, .7 + Math.random() * .9, (1700 + Math.random() * 2600) * (1 + H * .035), .08); }
      if (e.T > .5 * H && Math.random() < .7 * vv) { const u = Math.random() * e.T, x = e.xb - .6 * H - u; M.em(x, 0, b); got.poe(x, .3, b.z + H * .25 + rnd(2), rnd(3), 2 + Math.random() * (3 + H * .22), 1 + Math.random() * 5, .6 + Math.random() * .7, 700 + Math.random() * 1100, .3); }
      /* a prancha: um leque de água para fora da curva, conforme a força com que vira */
      if (!e.ar && !e.caiu && e.r) { const fo = Math.abs(e.vira) * e.r / P.V, nn = fo > .25 ? Math.min(7, fo * 7) : Math.random() < .5 ? 1 : 0; for (let j = 0; j < nn; j++) { const sg = -Math.sign(e.vira || 1), s = Math.sin(a.a), k = Math.cos(a.a), an = e.ang, lx = -Math.sin(an) * sg, lq = Math.cos(an) * sg, v = (1.5 + Math.random() * 6) * Math.min(1.3, fo + .15) * (1 + H * .02), up = (1 + Math.random() * 4.5) * Math.min(1.2, fo + .15), at = -.2 - Math.random() * .9; got.poe(pos.x + Math.cos(an) * at, pos.y + Math.sin(an) * s * at + .1, pos.z - Math.sin(an) * k * at, e.ux * .55 + lx * v, up * k + lq * v * s + P.c * .3 * s, up * s - lq * v * k - P.c * .3 * k, .35 + Math.random() * .6, 70 + Math.random() * 210 * (.5 + fo), .6); } }
      if (e.mao && !e.ar && !e.caiu) for (let j = 0; j < 2; j++) got.poe(pos.x - 1.1 * Math.cos(e.ang), pos.y + .1, pos.z + rnd(.2), e.ux * .5 + rnd(1.4), 1 + Math.random() * 2.2, 1 + rnd(1.6), .25 + Math.random() * .3, 70 + Math.random() * 130, .6); /* a cauda enterrada */
      if (e.caiu && e.tq < 1.3) for (let j = 0; j < 4; j++) got.poe(pos.x + rnd(2), pos.y + rnd(1) + .4, pos.z + rnd(2), rnd(5), 3 + Math.random() * 7, 2 + rnd(5), .5 + Math.random() * .8, 400 + Math.random() * 1200, .35);
    }
  }
  /* o tubo a cuspir: quando se sai, um sopro de água vem atrás */
  function cospe(e) { for (let i = 0; i < 90; i++) { const x = e.xb - Math.random() * P.H * .6; M.em(x, .3 + Math.random() * .4, b); got.poe(x, b.y + 1 + rnd(1.5), b.z + 1.5 + rnd(1.5), P.V * (.8 + Math.random() * .7), 1 + rnd(2), 3 + rnd(3), .6 + Math.random() * .9, 500 + Math.random() * 1300, .1); } }
  function chapa(e, f) { M.em(e.x, .97, b); for (let i = 0; i < 26 + 30 * f; i++) got.poe(b.x + rnd(1), b.y + .2, b.z, e.ux * .4 + rnd(5 * f + 2), 2 + Math.random() * 7 * f, rnd(5) - 2, .4 + Math.random() * .7, 250 + Math.random() * 700, .4); }

  let AM = null;
  const api = {
    U, cam, r, c, get M() { return M; }, get pos() { return pos; }, got,
    async poe(id) { B.usa(id); P = B.onda(); AM = poeAmbiente(id); if (L) { c.remove(L.g); L.larga(); } if (!M) { M = mar(); c.add(M.grupo); } L = lugar(id); c.add(L.g); U.uH.value = P.H; got.limpa(); ras.limpa(); salta = true; M.anda({ xb: -10, T: 0, sobe: 1 }, 0); L.anda(0, 0, P.H); cam.position.set(-10, 9, 14); cam.lookAt(5, 4, 0); outro.g.visible = true; await r.compileAsync(c, cam).catch(() => 0); outro.g.visible = false; },
    tamanho(w, h, dpr) { larg = w; alt = h; r.setPixelRatio(dpr); r.setSize(w, h, false); cam.aspect = w / h; got.m.uniforms.uPx.value = dpr * h / 900; api.desvia(dvx, dvy); }, desvia(x, y) { dvx = x; dvy = y; if (x || y) cam.setViewOffset(larg, alt, x * larg, y * alt, larg, alt); else cam.clearViewOffset(); cam.updateProjectionMatrix(); },
    salta() { salta = true; got.limpa(); ras.limpa(); }, cospe, chapa,
    /* e: o estado de quem surfa (da física, entre dois passos) mais { sobe, reb (segundos até largar o cabo, ou desde então, negativo), caiu, tq, festa, dx }; g: o de um fantasma, ou nada; modo: "jogo" ou "tv" */
    desenha(e, dt, g, modo, calmo) {
      tempo += dt; U.uTempo.value = tempo % 600; U.uAnda.value = (U.uAnda.value + P.c * dt) % 100000; /* o ruído repete-se; o salto não se nota porque a textura é contínua */ M.anda(e, (modo === "tv" ? e.x + P.H * .3 : e.x) - (e.dentro ? 0 : P.H * .1)); lugarDe(e, a, pos); L.anda(cam.position.x, tempo, P.H * .5); L.terra(modo !== "tv"); C.position.copy(cam.position);
      const cai = e.caiu ? 1 : 0; if (cai) pos.y = Math.max(.2, pos.y - Math.min(pos.y * .8, e.tq * e.tq * 5)) + .3; eu.g.visible = !(cai && e.tq > 1.1); eu.move(dt, pos, F, N, { vira: e.vira, trava: e.mao && !e.ar, ar: e.ar > .05, agarra: e.giros > 0, cai, festa: e.festa, agacha: e.dentro ? 1 : lim(.25 + Math.abs(e.vira) * .45 + e.r / P.V * .28 + (e.reb > 0 ? .3 : 0), 0, 1) });
      const so = N.clone().normalize(); mt.makeBasis(t1.copy(F).multiplyScalar(1.75), so, t2.crossVectors(F, so).multiplyScalar(.85)); mt.setPosition(a.x + a.h * .01, a.y + Math.cos(a.a) * .06, a.z + Math.sin(a.a) * .06); sombra.matrix.copy(mt); sombra.visible = !cai;
      ras.anda(dt, M, P, e, e.ar || cai || e.reb > 0 ? 0 : lim(.45 + Math.abs(e.vira) * .5, 0, 1));
      /* a mota: puxa-o até à crista, larga-o e foge por trás da onda */
      const t = -e.reb; ski.g.visible = cabo.visible = e.reb !== undefined && t < 2 && !cai; if (ski.g.visible) { const x = pos.x + 9 - (t > 0 ? 0 : 0) + Math.max(0, t) * 13, rc = Math.max(0, t); M.em(x, 1, b); ski.g.position.set(x, b.y - .1 - rc * rc * 2.4, b.z - 1.4 - rc * (4 + rc * 7)); ski.g.rotation.set(0, .12 + Math.min(.9, rc * .8), .05); cabo.visible = t < 0; if (t < 0) { t1.copy(eu.J.me); t2.copy(ski.g.position).add(t3.set(-2, .8, 0)); ve2.subVectors(t2, t1); const l = ve2.length(); ve2.divideScalar(l); t3.crossVectors(ve2, Y).normalize(); mt.makeBasis(t3, ve2, N.crossVectors(t3, ve2)); mt.scale(new V3(1, l, 1)); mt.setPosition((t1.x + t2.x) / 2, (t1.y + t2.y) / 2, (t1.z + t2.z) / 2); cabo.matrix.copy(mt); } if (Math.random() < .8) got.poe(ski.g.position.x - 2.3, ski.g.position.y + .3, ski.g.position.z, rnd(1.5) - 2, 2 + Math.random() * 3, rnd(1.5), .4 + Math.random() * .4, 300 + Math.random() * 500, .4); }
      outro.g.visible = !!g; if (g) { const o2 = b2, p2 = pos2; lugarDe(g, o2, p2); outro.move(dt, p2, F, N, { vira: g.vira, trava: g.mao && !g.ar, ar: g.ar > .05, agarra: g.giros > 0, cai: 0, festa: 0, agacha: g.dentro ? 1 : .5 }); outro.poeForca(lim((Math.abs(g.x - e.x) - 1.5) / 5, .12, .8)); }
      filma(dt, e, modo); salpica(dt, e, calmo); got.anda(dt, -P.c); r.render(c, cam);
    },
    /* onde fica quem surfa (ou o fantasma) no ecrã, em píxeles da página, e a que distância */
    sitio(p = pos, sobe = 2.6) { t1.copy(p); t1.y += sobe; const d = t1.distanceTo(cam.position); t1.project(cam); return [(P.espelho ? 1 - (t1.x + 1) / 2 : (t1.x + 1) / 2) * larg, (1 - t1.y) / 2 * alt, t1.z < 1 ? d : -1]; }, get outro() { return pos2; },
    fecha() { L && L.larga(); M && M.larga(); eu.larga(); outro.larga(); ski.larga(); got.larga(); ras.larga(); C.geometry.dispose(); C.material.dispose(); sg.dispose(); sm.dispose(); cg.dispose(); cm.dispose(); if (U.uRel.value) { U.uRel.value.dispose(); U.uRel.value = null; } r.dispose(); r.forceContextLoss(); }
  };
  const b2 = {}, pos2 = new V3(), ve2 = new V3(); return api;
}
