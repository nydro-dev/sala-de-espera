/* Bólide — a cena: junta o circuito, o carro e os fantasmas, move as câmaras (de longe, cabina e televisão) e desenha
   o pó, o fumo, as faíscas e as marcas de borracha. Só sabe desenhar: quem manda no tempo e no carro é o jogo.js. */
import * as T from "../vendor/three.js";
import { U, ruido, poeHora, abobada } from "./luz.js";
import { terreno } from "./terreno.js";
import { mundo } from "./mundo.js";
import { carro } from "./carro.js";

const lim = (v, a, b) => v < a ? a : v > b ? b : v, mist = (a, b, t) => a + (b - a) * t, PI2 = Math.PI * 2, volta = a => { a = (a + Math.PI) % PI2; return (a < 0 ? a + PI2 : a) - Math.PI; }, chega = (dt, k) => 1 - Math.exp(-dt * k);

export async function cena(tela, P, o = {}) {
  const passo = o.passo || (() => 0), r = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: "high-performance", stencil: false, alpha: false }); r.autoClear = false; r.info.autoReset = false;
  let sem = 20; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; }, c = new T.Scene(), c2 = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .4, 30000), cam2 = new T.PerspectiveCamera(60, 1, .03, 12);
  c.matrixWorldAutoUpdate = true; await passo("o asfalto"); U.uRuido.value = ruido(rnd); poeHora(o.hora || "dia"); const W = terreno(P); c.add(W.grupo, abobada());
  await passo("as bancadas"); const M = mundo(P, W, rnd); c.add(M.grupo);
  await passo("o carro"); const painel = document.createElement("canvas"), px = painel.getContext("2d"); painel.width = 256; painel.height = 160; const tp = new T.CanvasTexture(painel); tp.generateMipmaps = false; tp.minFilter = T.LinearFilter;
  const eu = carro({ painel: tp }), fant = []; eu.g.rotation.order = "YZX"; c.add(eu.g); const fx = efeitos(P, W, rnd); c.add(fx.grupo);
  W.grupo.traverse(q => { q.matrixAutoUpdate = false; }); M.grupo.traverse(q => { q.matrixAutoUpdate = false; });

  const CAM = { D: [5.2, 6.4], A: [1.62, 2.35], O: [.62, .2], F: [54, 78] }; /* câmara de longe, deitado e de pé: distância, altura, para que altura olha e abertura */
  let modo = "longe", larg = 1, alt = 1, tempo = 0, dentro = false, asa = false, dvx = 0, dvy = 0; const uG = W.mat.uniforms.uGuia.value;
  /* ---------- Onde assenta um carro ----------
     Em cima da pista chega a inclinação dela; à beira e fora dela conta o chão debaixo de cada roda, senão o carro ficava meio enterrado na relva.
     O carro não vibra nem salta, nem na relva: num ecrã de telemóvel isso lê-se como a imagem a tremer. */
  const chaoEm = (s, d) => { const q = s / P.ds, i = Math.floor(q), a = ((i % P.n) + P.n) % P.n; return mist(W.chao(a, d), W.chao((a + 1) % P.n, d), q - i); };
  function assenta(k, e, dt, abana) {
    const n = P.n, q = e.s / P.ds, i = Math.floor(q), t = q - i, a = ((i % n) + n) % n, b = (a + 1) % n, y = mist(W.pistaY(a, e.d), W.pistaY(b, e.d), t), sobe = mist(P.sobe[a], P.sobe[b], t), incl = mist(P.cam[a], P.cam[b], t), dh = e.h - Math.atan2(P.tz[a], P.tx[a]), co = Math.cos(dh), si = Math.sin(dh);
    const v = e.v, rola = Math.atan(incl * co - sobe * si), merg = Math.atan(sobe * co + incl * si), w = lim(Math.abs(e.d) + 2.2 - P.meia[a], 0, 1); let py = 0, pr = 0, pm = 0;
    if (w > 0) { const h = (x, z) => chaoEm(e.s + x * co - z * si, e.d + x * si + z * co), fe = h(1.72, -.8), fd = h(1.72, .8), te = h(-1.72, -.8), td = h(-1.72, .8); py = w * ((fe + fd + te + td) / 4 - y); pr = w * (Math.atan((fd + td - fe - te) / 3.2) - rola); pm = w * (Math.atan((fe + fd - te - td) / 6.88) - merg); }
    const g = chega(dt, abana ? 16 : 8); k.py = mist(k.py || 0, py, g); k.pr = mist(k.pr || 0, pr, g); k.pm = mist(k.pm || 0, pm, g); k.pc = mist(k.pc || 0, py, chega(dt, 3)); k.y = y + k.py;
    k.g.position.set(e.x, k.y, e.z); k.g.rotation.set(rola + k.pr, -e.h, merg + k.pm);
    /* um carro destes quase não se inclina: vê-se só um nada de fora, e nada na cabina, onde parecia que era a imagem a mergulhar nas travagens */
    k.rola = mist(k.rola || 0, lim(e.ay * -.0004, -.013, .013) * abana, chega(dt, 7)); k.merg = mist(k.merg || 0, lim(e.ax * .0003, -.010, .006) * abana, chega(dt, 7)); k.rdA = mist(k.rdA || 0, e.vol * mist(.3, .055, lim(v / 70, 0, 1)), chega(dt, 22)); k.move(v * dt, k.rdA, k.rola, k.merg, v, e.tr); return y + k.pc;
  }
  /* ---------- Asas móveis ----------
     Nas duas zonas do circuito a sério as asas abrem sozinhas, para o carro furar melhor o ar, e fecham mal se trava.
     É só para ver: não mexem com a velocidade nem com o tempo da volta. */
  const ZONAS = [[1372, 1675], [4584, P.L + 640]], naZona = s => ZONAS.some(([a, b]) => s > a && s < b || s + P.L < b);
  function asas(k, e, dt) { const zona = naZona(e.s); if (!zona) k.travou = false; else if (e.tr > .1 && k.asa > .5) k.travou = true; const abre = zona && !k.travou && e.v > 40 && e.tr < .1 && e.piso < 2; k.asa = lim((k.asa || 0) + (abre ? dt / .22 : -dt / .14), 0, 1); if (k.asa !== k.asaV) { k.asaV = k.asa; k.asas(k.asa * k.asa * (3 - 2 * k.asa)); } return abre; }
  /* ---------- Câmaras ---------- */
  const vis = { h: 0, hv: 0, i: 0, iv: 0, r: 0, rv: 0, y: 0, fov: 60, ok: false, olha: 0 }, alvo = new T.Vector3();
  /* Uma mola sem ressalto: chega a x sem saltos na velocidade nem oscilar. Tudo o que roda uma câmara passa por aqui. */
  const mola = (k, kv, x, w, dt) => { const d = vis[k] - x, e = Math.exp(-w * dt), t = (vis[kv] + w * d) * dt; vis[kv] = (vis[kv] - w * t) * e; vis[k] = x + (d + t) * e; };
  /* A pista é dada de 2 em 2 m. Quem a segue com uma câmara lê sempre entre dois pontos: aos degraus, a imagem tremia nas subidas e nas travagens. */
  const alturaEm = s => { const q = s / P.ds, i = Math.floor(q), a = ((i % P.n) + P.n) % P.n; return mist(P.y[a], P.y[(a + 1) % P.n], q - i); }, rumoEm = s => { const q = s / P.ds, i = Math.floor(q), a = ((i % P.n) + P.n) % P.n, b = (a + 1) % P.n; return Math.atan2(mist(P.tz[a], P.tz[b], q - i), mist(P.tx[a], P.tx[b], q - i)); };
  /* De longe: baixa e perto do carro. Segue para onde o carro vai (não para onde aponta), sobe e desce com a encosta e tem sempre o horizonte direito.
     Travar, acelerar, bermas e lombas não mexem com ela: quem conduz não pode ficar enjoado. */
  function deLonge(e, y, dt) {
    const alto = larg < alt, vai = e.h + volta(Math.atan2(e.vz, e.vx) - e.h) * lim((e.v - 3) / 12, 0, 1), L = 12 + e.v * .12, enc = Math.atan((alturaEm(e.s + L) - alturaEm(e.s - 4)) / (L + 4)), solo = alturaEm(e.s);
    if (!vis.ok) { vis.h = vai; vis.i = enc; vis.y = y - solo; vis.hv = vis.iv = vis.olha = 0; vis.ok = true; }
    mola("h", "hv", vis.h + lim(volta(vai + e.r * .05 - vis.h), -.6, .6), 11, dt); mola("i", "iv", enc, 5, dt); vis.y = mist(vis.y, y - solo, chega(dt, 6));
    vis.olha = mist(vis.olha, lim(volta(rumoEm(e.s + 9 + e.v * .3) - vis.h), -.7, .7), chega(dt, 3));
    const D = CAM.D[+alto], A = CAM.A[+alto], a = vis.h + vis.olha * .1, b = vis.h + vis.olha * .24, ci = Math.cos(vis.i), si = Math.sin(vis.i), yc = solo + vis.y, M = 14;
    cam.position.set(e.x - Math.cos(a) * D * ci, yc + A - D * si, e.z - Math.sin(a) * D * ci); alvo.set(e.x + Math.cos(b) * M * ci, yc + CAM.O[+alto] + M * si, e.z + Math.sin(b) * M * ci);
    cam.up.set(0, 1, 0); cam.lookAt(alvo); fov(CAM.F[+alto] + 5 * lim((e.v - 20) / 60, 0, 1), dt, 1.5);
  }
  /* Na cabina: os olhos vão no carro, mas a cabeça amortece o que a pista faz ao carro, como a de um piloto. */
  function daCabina(e, dt) {
    const alto = larg < alt, i = eu.g.rotation.z, x = eu.g.rotation.x; if (!vis.ok) { vis.i = i; vis.r = x; vis.iv = vis.rv = vis.olha = 0; vis.ok = true; }
    mola("i", "iv", i, 9, dt); mola("r", "rv", x, 9, dt); vis.olha = mist(vis.olha, lim(e.r * .2 + e.vol * .05, -.26, .26), chega(dt, 5));
    eu.g.updateMatrixWorld(true); cam.position.set(-.2, .815, 0).applyMatrix4(eu.g.matrixWorld); const b = e.h + vis.olha, p = vis.i - (alto ? .077 : .052), c = Math.cos(p);
    alvo.set(Math.cos(b) * c, Math.sin(p), Math.sin(b) * c).add(cam.position); cam.up.set(0, 1, 0); cam.lookAt(alvo); cam.rotateZ(-vis.r * .5); fov((alto ? 80 : 54) + 4 * lim((e.v - 20) / 60, 0, 1), dt, 1.5);
  }
  /* Televisão: câmaras à beira da pista, umas a seguir às outras, com o zoom a acompanhar o carro */
  const TV = []; { let u = 0; for (const [s, d, h] of [[40, -11.5, 6.5], [330, 12.5, 2.2], [668, -30, 5.5], [905, -34, 9], [1010, 16, 2], [1170, 18, 4], [1430, -11, 3], [1722, 14, 6.5], [1985, 17, 3.5], [2230, -24, 8], [2390, -16, 2.2], [2700, 17, 6], [2950, -26, 5], [3130, 14, 3], [3470, 19, 7], [3740, -28, 6], [4000, 15, 2.4], [4300, -30, 7], [4560, -12, 3]]) { const i = Math.round(s / P.ds) % P.n, dd = lim(d, -P.esq[i] + 1.4, P.dir[i] - 1.4); TV.push({ s, d: dd, i, h: h + (u++ % 2 ? .4 : 0) }); } } let tvA = -1;
  function televisao(e, y, dt) {
    let m = 0, mm = 1e9; TV.forEach((q, j) => { let f = q.s - e.s; f = ((f % P.L) + P.L) % P.L; if (f > P.L - 70) f -= P.L; const p = f < 0 ? -f * 1.6 : f; if (p < mm) { mm = p; m = j; } }); const corta = m !== tvA; tvA = m; const q = TV[m], i = q.i; cam.position.set(P.x[i] - P.tz[i] * q.d, W.pistaY(i, q.d) + q.h, P.z[i] + P.tx[i] * q.d); alvo.set(e.x + Math.cos(e.h) * 1, y + .7, e.z + Math.sin(e.h) * 1); cam.up.set(0, 1, 0); cam.lookAt(alvo);
    const l = cam.position.distanceTo(alvo), f = lim(2 * Math.atan((larg < alt ? 7.5 : 5) / l) * 57.3, 8, 62); if (corta) { vis.fov = f; } fov(f, dt, 6); vis.ok = false;
  }
  function fov(f, dt, k = 4) { vis.fov = Math.abs(vis.fov - f) > 30 ? f : mist(vis.fov, f, chega(dt, k)); if (Math.abs(cam.fov - vis.fov) > .01) { cam.fov = vis.fov; cam.updateProjectionMatrix(); } }

  /* ---------- Painel do volante ---------- */
  let tPainel = 0;
  function desenhaPainel(p) {
    const x = px; x.fillStyle = "#07090d"; x.fillRect(0, 0, 256, 160); const n = Math.round(p.luzes * 15); for (let j = 0; j < 15; j++) { x.fillStyle = j < n ? (p.luzes > .97 ? "#5aa2ff" : j < 5 ? "#2ee66b" : j < 10 ? "#ff4038" : "#4a8dff") : "#1b2130"; x.beginPath(); x.arc(16 + j * 16, 13, 6, 0, 7); x.fill(); }
    x.textBaseline = "middle"; x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "800 88px Jost, sans-serif"; x.fillText(p.mud, 128, 82); x.font = "700 34px Jost, sans-serif"; x.fillText(p.kmh, 45, 62); x.font = "600 15px Jost, sans-serif"; x.fillStyle = "#8b97ad"; x.fillText("km/h", 45, 86); x.fillText(p.nome, 211, 86); x.fillStyle = p.dif === null ? "#cfd6e4" : p.dif <= 0 ? "#38e07b" : "#ff5a4d"; x.font = "700 30px Jost, sans-serif"; x.fillText(p.dif === null ? "--" : p.difT, 211, 62);
    x.fillStyle = "#131927"; x.fillRect(12, 124, 232, 28); x.fillStyle = "#fff"; x.font = "700 24px Jost, sans-serif"; x.fillText(p.tempo, asa ? 178 : 128, 139); if (asa) { x.fillStyle = "#2ee66b"; x.fillRect(12, 124, 88, 28); x.fillStyle = "#04140a"; x.font = "800 25px Jost, sans-serif"; x.fillText("DRS", 56, 139); } tp.needsUpdate = true;
  }

  const api = {
    r, cam, CAM, W, M, P, eu, fx, get modo() { return modo; }, get asa() { return asa; }, /* asa: as asas do carro estão abertas */
    muda(m) { modo = m; vis.ok = false; tvA = -1; const d = m === "cabina"; if (d !== dentro) { dentro = d; (d ? c2 : c).add(eu.g); eu.cabina(d); } },
    salta() { vis.ok = false; fx.limpa(); },
    hora(h) { poeHora(h); M.hora(); },
    tamanho(w, h, dpr) { larg = w; alt = h; r.setPixelRatio(dpr); r.setSize(w, h, false); cam.aspect = w / h; api.desvia(dvx, dvy); },
    /* empurra a imagem para o lado (fração do ecrã), para o carro não ficar por trás do menu */
    desvia(x, y) { dvx = x; dvy = y; if (x || y) cam.setViewOffset(larg, alt, x * larg, y * alt, larg, alt); else cam.clearViewOffset(); cam.updateProjectionMatrix(); },
    guia(s, v, forca) { uG.set(s, v, 0, forca); },
    fantasma(j, cor) { let f = fant[j]; if (!cor) { if (f) f.g.visible = false; return; } if (!f || f.cor !== cor) { if (f) c.remove(f.g); f = fant[j] = carro({ fantasma: cor }); f.cor = cor; f.g.rotation.order = "YZX"; c.add(f.g); } f.g.visible = true; return f; },
    /* e: o carro já interpolado; gs: fantasmas [{ e, forca }]; p: o que mostra o painel do volante */
    desenha(e, dt, gs, p, soTV) {
      tempo += dt; U.uTempo.value = tempo; U.uVel.value = lim((e.v - 25) / 45, 0, .9); const y = assenta(eu, e, dt, dentro ? 0 : 1); asa = asas(eu, e, dt); U.uCarro.value.set(e.x, e.z, Math.cos(e.h), Math.sin(e.h)); U.uCarroY.value = eu.y; eu.mat.uniforms.uLuzes.value = e.tr > .1 ? (Math.sin(tempo * 38) > -.2 ? 1 : .2) : 0; for (let j = 0; j < fant.length; j++) if (fant[j]) { const g = gs && gs[j]; fant[j].g.visible = !!g; if (g) { assenta(fant[j], g.e, dt, .6); asas(fant[j], g.e, dt); fant[j].mat.uniforms.uForca.value = g.forca; } }
      fx.anda(e, eu, dt, cam); if (soTV) televisao(e, y, dt); else if (modo === "cabina") daCabina(e, dt); else deLonge(e, y, dt); if (dentro) { eu.vira(eu.volA = mist(eu.volA || 0, e.vol * 1.35, chega(dt, 20))); tPainel -= dt; if (p && tPainel <= 0) { tPainel = .07; desenhaPainel(p); } }
      r.info.reset(); r.clear(); r.render(c, cam); if (dentro) { cam2.fov = cam.fov; cam2.aspect = cam.aspect; cam2.updateProjectionMatrix(); cam2.position.copy(cam.position); cam2.quaternion.copy(cam.quaternion); r.clearDepth(); r.render(c2, cam2); }
    },
    /* onde se vê no ecrã, e a que distância, um ponto por cima do fantasma j */
    sitio(j) { const f = fant[j]; if (!f || !f.g.visible) return null; alvo.copy(f.g.position); alvo.y += 1.5; const l = alvo.distanceTo(cam.position); alvo.project(cam); return alvo.z > 1 || Math.abs(alvo.x) > 1.1 ? null : [(alvo.x * .5 + .5) * larg, (.5 - alvo.y * .5) * alt, l]; },
    async prepara() { eu.cabina(true); await r.compileAsync(c, cam).catch(() => 0); eu.cabina(dentro); },
    fecha() { c.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) { for (const k in q.material.uniforms || {}) { const v = q.material.uniforms[k].value; if (v && v.isTexture) v.dispose(); } q.material.dispose(); } }); c2.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) q.material.dispose(); }); tp.dispose(); r.dispose(); r.forceContextLoss(); }
  };
  return api;
}

/* ---------- Pó, fumo, faíscas e marcas de pneus ---------- */
function efeitos(P, W, rnd) {
  const N = 170, grupo = new T.Group(), pos = new Float32Array(N * 12), dad = new Float32Array(N * 16), cor = new Float32Array(N * 12), idx = new Uint16Array(N * 6), g = new T.BufferGeometry(), v = Array.from({ length: N }, () => ({ t: 1, d: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, f: 0, c: [1, 1, 1], g: 0, s: 0 })); let prox = 0;
  for (let i = 0; i < N; i++) idx.set([0, 1, 2, 0, 2, 3].map(q => q + i * 4), i * 6); const aP = new T.BufferAttribute(pos, 3), aD = new T.BufferAttribute(dad, 4), aC = new T.BufferAttribute(cor, 3); g.setAttribute("position", aP); g.setAttribute("aDado", aD); g.setAttribute("aCor", aC); g.setIndex(new T.BufferAttribute(idx, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `attribute vec4 aDado; attribute vec3 aCor; varying vec3 vC; varying vec4 vD; void main() { vC = aCor; vD = aDado; vec4 p = viewMatrix * vec4(position, 1.); p.xy += aDado.xy * abs(aDado.z); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform sampler2D uRuido; uniform vec3 uCorSol, uCeu; varying vec3 vC; varying vec4 vD; void main() { float r = length(vD.xy) * 1.0; if (vD.z < 0.) { gl_FragColor = vec4(1., .82, .45, vD.w * smoothstep(1., .1, r)); return; } float n = texture2D(uRuido, vD.xy * .16 + vC.rg * 3. + vD.z * .02).g; float a = smoothstep(1., .15, r + (n - .5) * .9) * vD.w; vec3 c = vC * (uCorSol * .38 + uCeu * .5); c = c / (1. + c * .5); gl_FragColor = vec4(pow(c, vec3(.4545)), a); }` });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 80; grupo.add(o);
  const solta = (x, y, z, vx, vy, vz, vida, a, b, f, c, s = 0, gr = 0) => { const q = v[prox]; prox = (prox + 1) % N; q.t = 0; q.d = vida; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.a = a; q.b = b; q.f = f; q.c = c; q.s = s; q.g = gr; };
  /* marcas: tiras de quatro pontos, num rolo que se vai reescrevendo */
  const K = 900, mp = new Float32Array(K * 12), ma = new Float32Array(K * 8), mi = new Uint16Array(K * 6), mg = new T.BufferGeometry(), bP = new T.BufferAttribute(mp, 3), bA = new T.BufferAttribute(ma, 2); for (let i = 0; i < K; i++) mi.set([0, 1, 2, 0, 2, 3].map(q => q + i * 4), i * 6); mg.setAttribute("position", bP); mg.setAttribute("aM", bA); mg.setIndex(new T.BufferAttribute(mi, 1));
  const mm = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide, vertexShader: `attribute vec2 aM; varying vec2 vM; void main() { vM = aM; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 vM; void main() { gl_FragColor = vec4(.03, .03, .035, vM.y * smoothstep(1., .55, abs(vM.x))); }` });
  const mo = new T.Mesh(mg, mm); mo.frustumCulled = false; mo.renderOrder = 70; grupo.add(mo); let km = 0; const ult = [null, null, null, null], RD = [[1.72, -.83, .14], [1.72, .83, .14], [-1.72, -.79, .19], [-1.72, .79, .19]], BRITA = [.82, .74, .6], TERRA = [.42, .36, .2], FUMO = [.86, .87, .9]; let conta = 0;
  return {
    grupo, limpa() { for (const q of v) q.t = q.d; ma.fill(0); bA.needsUpdate = true; ult.fill(null); },
    anda(e, eu, dt, cam) {
      const co = Math.cos(e.h), si = Math.sin(e.h), y = eu.y; conta += dt; const F = (x, z) => [e.x + co * x - si * z, e.z + si * x + co * z], des = Math.max(0, e.desliza || 0), bloq = e.tr > .9 && e.v > 18 && e.v < 62 ? .35 : 0, forca = e.piso < 2 ? Math.min(1, Math.max(des, bloq * .55)) : e.piso === 4 ? des : 0;
      for (let j = 0; j < 4; j++) { const [rx, rz, w] = RD[j], [x, z] = F(rx, rz), q = j < 2 ? Math.max(bloq * .5, des * .7) : des; const fo = forca > .12 && e.v > 6 ? Math.min(.62, q * .8) : 0, u = ult[j]; if (fo > .05 && u) { const l = Math.hypot(x - u.x, z - u.z); if (l > .5) { if (l < 4) { const dx = (x - u.x) / l, dz = (z - u.z) / l, i = km * 12, a = km * 8, yy = y + .012; mp.set([u.x + dz * w, u.y, u.z - dx * w, u.x - dz * w, u.y, u.z + dx * w, x - dz * w, yy, z + dx * w, x + dz * w, yy, z - dx * w], i); ma.set([-1, u.f, 1, u.f, 1, fo, -1, fo], a); km = (km + 1) % K; bP.needsUpdate = bA.needsUpdate = true; } ult[j] = { x, z, y: y + .012, f: fo }; } } else ult[j] = fo > .05 ? { x, z, y: y + .012, f: 0 } : null; }
      while (conta > .016) { conta -= .016; const ve = Math.min(1, e.v / 40);
        if (e.piso === 3 && e.v > 4) for (let k = 0; k < 2; k++) { const [x, z] = F(-1.7 + rnd() * .5, (rnd() < .5 ? -1 : 1) * (.6 + rnd() * .4)); solta(x, y + .12, z, e.vx * .35 + (rnd() - .5) * 5, 1.2 + rnd() * 2.6 * ve, e.vz * .35 + (rnd() - .5) * 5, .7 + rnd() * .7, .35, 2.1 + rnd() * 1.4, .55 * ve, BRITA, 0, -1.4); if (rnd() < .5) solta(x, y + .1, z, e.vx * .5 + (rnd() - .5) * 7, 2.5 + rnd() * 3.5, e.vz * .5 + (rnd() - .5) * 7, .6, .05, .06, .95, BRITA, 0, -9.8); }
        else if (e.piso === 2 && e.v > 5) { const [x, z] = F(-1.7, (rnd() < .5 ? -1 : 1) * .8); solta(x, y + .1, z, e.vx * .3 + (rnd() - .5) * 3, .8 + rnd() * 1.8, e.vz * .3 + (rnd() - .5) * 3, .5 + rnd() * .5, .25, 1.3 + rnd(), .34 * ve, TERRA, 0, -1.6); }
        else if ((des > .22 || bloq > 0) && e.v > 9 && rnd() < .3 + des) { const [x, z] = F(des > .22 ? -1.75 : 1.6, (rnd() < .5 ? -1 : 1) * .8); solta(x, y + .15, z, e.vx * .25 + (rnd() - .5) * 2, .5 + rnd(), e.vz * .25 + (rnd() - .5) * 2, .6 + rnd() * .6, .3, 1.7 + rnd() * 1.2, .1 + .3 * des, FUMO, 0, .5); }
        const co2 = P.lomba[Math.round(e.s / P.ds) % P.n] * e.v * e.v; if (e.piso < 2 && e.v > 55 && (co2 > 5.5 || e.piso === 1 && rnd() < .3) && rnd() < .75) for (let k = 0; k < 3; k++) { const [x, z] = F(-1.6, (rnd() - .5) * .6); solta(x, y + .05, z, e.vx * (.45 + rnd() * .3) + (rnd() - .5) * 6, .6 + rnd() * 2.8, e.vz * (.45 + rnd() * .3) + (rnd() - .5) * 6, .22 + rnd() * .3, .035, .015, 1, FUMO, 1, -9); } }
      const cx = cam.position.x, cz = cam.position.z; let mexe = false; for (let i = 0; i < N; i++) {
        const q = v[i]; q.t += dt; const k = q.t / q.d; if (k >= 1) { if (dad[i * 16 + 3] !== 0 || dad[i * 16 + 2] !== 0) for (let j = 0; j < 4; j++) { dad[(i * 4 + j) * 4 + 2] = 0; dad[(i * 4 + j) * 4 + 3] = 0; mexe = true; } continue; } mexe = true;
        const ar = Math.exp(-dt * (q.s ? .6 : 2.2)); q.vx *= ar; q.vz *= ar; q.vy = q.vy * ar + q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < y - 1.5) q.t = q.d; const T0 = q.a + (q.b - q.a) * Math.sqrt(k), per = Math.hypot(q.x - cx, q.z - cz), al = q.f * (q.s ? 1 - k : Math.min(1, k * 8) * (1 - k) * (1 - k)) * Math.min(1, per / 3);
        for (let j = 0; j < 4; j++) { const a = i * 4 + j; pos[a * 3] = q.x; pos[a * 3 + 1] = q.y; pos[a * 3 + 2] = q.z; dad[a * 4] = j === 0 || j === 3 ? -1 : 1; dad[a * 4 + 1] = j < 2 ? -1 : 1; dad[a * 4 + 2] = q.s ? -T0 : T0; dad[a * 4 + 3] = al; cor[a * 3] = q.c[0]; cor[a * 3 + 1] = q.c[1]; cor[a * 3 + 2] = q.c[2]; }
      } if (mexe) aP.needsUpdate = aD.needsUpdate = aC.needsUpdate = true; o.visible = mexe;
    }
  };
}
