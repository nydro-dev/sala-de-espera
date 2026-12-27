/* Rali — a cena: junta a serra, o carro e o fantasma, move as câmaras e solta o pó, as pedras, a água e o nevoeiro.
   Só sabe desenhar: quem manda no tempo e no carro é o jogo.js. As câmaras não tremem, não mergulham e não saltam com o carro:
   seguem a estrada, com o horizonte sempre direito. Quem conduz não pode ficar enjoado. */
import * as T from "../vendor/three.js";
import { U, NOITE, AMBIENTES, poeAmbiente, texturas, ceu } from "./noite.js";
import { serra } from "./serra.js";
import { carro, larga as largaCarro, EIXO, VIA } from "./carro.js";

const lim = (v, a, b) => v < a ? a : v > b ? b : v, mist = (a, b, t) => a + (b - a) * t, PI2 = Math.PI * 2, volta = a => { a = (a + Math.PI) % PI2; return (a < 0 ? a + PI2 : a) - Math.PI; }, chega = (dt, k) => 1 - Math.exp(-dt * k);

export async function cena(tela) {
  const r = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: "high-performance", stencil: false, alpha: false }); r.autoClear = false; r.info.autoReset = false;
  let sem = 57; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; }, c = new T.Scene(), c2 = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .3, 900), cam2 = new T.PerspectiveCamera(60, 1, .03, 12); texturas(rnd); const semente = sem;
  const tela2 = (w, h) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const t = new T.CanvasTexture(cv); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return { cv, x: cv.getContext("2d"), t }; }, painel = tela2(256, 132), papel = tela2(192, 128);
  const eu = carro({ painel: painel.t, papel: papel.t }); c.add(eu.g); const fx = efeitos(rnd); c.add(fx.grupo); let fant = null, corF = null;
  let P = null, W = null, C = null, TV = [], tvA = -1, AM = null, modo = "longe", larg = 1, alt = 1, tempo = 0, dentro = false, dvx = 0, dvy = 0, tPainel = 0;
  const larga = g => g.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) q.material.dispose(); });
  const LG = SalaLogica.rali, CAM = { D: [6.7, 8.0], A: [2.75, 3.6], O: [.70, .35], F: [56, 76] }, NELE = { cabina: { x: -.36, y: 1.165, z: -.37, B: [.055, .0], F: [62, 86] }, capo: { x: .52, y: 1.20, z: 0, B: [.075, .11], F: [60, 84] } };

  /* ---------- Onde assenta o carro ----------
     Conta-se a estrada debaixo de cada eixo. No chão, o carro deita-se de um eixo ao outro. No ar segue como saiu da rampa e vai baixando o nariz.
     A cair, poisa primeiro o eixo que lá chega e o outro vem atrás; o nariz nunca baixa de repente: nenhuma roda entra pela terra, e nada muda de repente. */
  const curvaS = (a, s) => { const i = lim(Math.floor(s), 0, P.n - 2); return mist(a[i], a[i + 1], lim(s - i, 0, 1)); };
  function assenta(k, e, dt) {
    const s = e.s, rumo = curvaS(P.h, s), dh = volta(e.h - rumo), co = Math.cos(dh), si = Math.sin(dh), ar = Math.max(0, e.y - e.chao);
    const yf = k.yf = LG.altura(P, s + EIXO * co), yt = k.yt = LG.altura(P, s - EIXO * co), chao = k.mc = Math.atan((yf - yt) / (2 * EIXO)); if (k.m === undefined) { k.m = chao; k.wm = k.wo = 0; k.r = 0; }
    if (ar > .015) { const quer = Math.atan(lim(e.vy / Math.max(8, e.v), -.32, .32)) * .75; k.wm += ((quer - k.m) * 9 - k.wm * 6) * Math.min(dt, .03); k.m += k.wm * dt; k.wo = k.wm; }
    else { const o = k.m - (k.mcA === undefined ? chao : k.mcA), q = Math.exp(-dt * 15), z = (k.wo + 15 * o) * dt, m = Math.max(chao + (o + z) * q, k.m - 1.3 * dt); k.wo = (k.wo - 15 * z) * q; k.wm = dt > 0 ? lim((m - k.m) / dt, -.45, .45) : 0; k.m = m; } k.mcA = chao;
    const berma = lim((Math.abs(e.d) - P.meia[e.i] - .1) / .8, 0, 1); k.r = mist(k.r, Math.atan(-curvaS(P.sobe, s) * si) - Math.sign(e.d) * berma * .035, chega(dt, ar > .1 ? 3 : 13));
    const sm = EIXO * Math.sin(k.m), y = Math.max((yf + yt) / 2 + ar, yf - sm, yt + sm);
    k.g.position.set(e.x, y + .02, e.z); k.g.rotation.set(k.r, -e.h, k.m); /* tão atravessado como vai */
    /* molas: a carroçaria inclina-se nas curvas e agacha-se a cair; cada eixo estica-se até ao chão, enquanto lá chega */
    k.rola = mist(k.rola || 0, lim(e.ay * -.0026, -.07, .07), chega(dt, 13)); k.merg = mist(k.merg || 0, lim(e.ax * .0022, -.034, .024), chega(dt, 13)); if (e.queda > 1) k.mv = (k.mv || 0) - Math.min(1.3, e.queda * .13); k.mv = (k.mv || 0) + (-(k.mp || 0) * 230 - (k.mv || 0) * 22) * Math.min(dt, .03); k.mp = lim((k.mp || 0) + k.mv * Math.min(dt, .03), -.075, .04);
    k.ang = mist(k.ang || 0, rodas(e), chega(dt, 24)); k.move((e.v + e.ac * Math.max(0, 15 - e.v) * +(e.v > .3)) * dt, k.ang, k.rola, k.merg, lim(y + sm - yf, 0, .09), lim(y - sm - yt, 0, .09), k.mp, e.mao > .5); return ar;
  }

  /* O que vira com o volante mostra sempre o lado para onde viram as mãos de quem conduz. VOLANTE: o da cabina, em radianos a fundo, como no Bólide. As rodas da frente, sozinhas, apontam para onde o carro vai
     e a derrapar contraviram; mas só enquanto as mãos não pedem o contrário. O volante estava ligado a elas, e em quatro quintos do tempo a virar rodava ao contrário de quem conduzia. */
  const VOLANTE = 1.5, rodas = e => { const w = lim((e.v - 2) / 5, 0, 1), vai = Math.atan(e.beta + EIXO * e.r / Math.max(e.v, 4)) * w; return lim(e.vol * mist(.5, .16, w) + vai * (vai * e.vol < 0 ? Math.max(0, 1 - Math.abs(e.vol) / .3) : 1), -.62, .62); };

  /* ---------- Câmaras ---------- */
  const vis = { h: 0, hv: 0, w: 0, i: 0, iv: 0, q: 0, s: 0, sv: 0, y: 0, yv: 0, fov: 60, ok: false, olha: 0 }, alvo = new T.Vector3();
  /* Uma mola sem ressalto: chega a x sem saltos na velocidade nem oscilar. */
  const mola = (k, kv, x, w, dt) => { const d = vis[k] - x, e = Math.exp(-w * dt), t = (vis[kv] + w * d) * dt; vis[kv] = (vis[kv] - w * t) * e; vis[k] = x + (d + t) * e; };
  /* A altura da estrada sem os saltos: a média de um bocado para trás e para a frente */
  const solo = s => { let t = 0; for (let j = -4; j <= 4; j++) t += LG.altura(P, lim(s + j * 4, 0, P.L)); return t / 9; };
  function segue(e, dt, dentro) {
    const vai = e.h + volta(Math.atan2(e.vz, e.vx) - e.h) * lim((e.v - 3) / 8, 0, 1), L = 16 + e.v * .3, enc = Math.atan((solo(e.s + L) - solo(e.s - 6)) / (L + 6)); vis.w = vis.ok ? mist(vis.w, lim(e.ay / Math.max(e.v, 8), -2.4, 2.4), chega(dt, 7)) : 0; const quer = vai + vis.w * .17; /* a mola atrasa-se 0,17 s numa curva: olha-se já para onde o carro vai estar, e vê-se a saída */
    if (!vis.ok) { vis.h = vai; vis.q = quer; vis.i = enc; vis.y = e.chao; vis.hv = vis.iv = vis.s = vis.sv = vis.yv = vis.olha = 0; vis.ok = true; }
    /* uma pancada muda o rumo de repente: o que a guiar nunca se virava numa imagem (2,4 rad/s) entrega-se à câmara aos poucos */
    const virou = volta(quer - vis.q); vis.q = quer; vis.s = lim(vis.s + virou - lim(virou, -2.4 * dt, 2.4 * dt), -.9, .9); mola("s", "sv", 0, 5, dt);
    mola("h", "hv", vis.h + lim(volta(quer - vis.s - vis.h), -.8, .8), 12, dt); mola("i", "iv", enc, 4, dt);
    /* A altura também se atrasa. De longe não se nota; de dentro, numa rampa a 190 km/h, a câmara ficava debaixo da estrada: olha-se para a altura que ela vai ter daí a esse atraso. */
    const sa = dentro ? e.s + (e.vx * P.tx[e.i] + e.vz * P.tz[e.i]) * .2 : e.s; mola("y", "yv", mist(solo(sa), dentro ? LG.altura(P, sa) : e.chao, .55) + Math.max(0, e.y - e.chao) * .7, 9, dt);
    vis.olha = mist(vis.olha, lim(volta(curvaS(P.h, lim(e.s + 8 + e.v * .42, 0, P.L)) - vis.h), -.8, .8), chega(dt, 3.2));
  }
  function deLonge(e, dt) {
    const alto = larg < alt; segue(e, dt); const D = CAM.D[+alto], A = CAM.A[+alto], a = vis.h + vis.olha * .12, b = vis.h + vis.olha * .30, ci = Math.cos(vis.i), si = Math.sin(vis.i), M = 13;
    cam.position.set(e.x - Math.cos(a) * D * ci, vis.y + A - D * si, e.z - Math.sin(a) * D * ci); const g = W.chao(e.i > 6 ? e.i - 5 : 0, lim(e.d, -P.esq[e.i], P.dir[e.i])) + .7; const dg = cam.position.y - g; if (dg < .6) cam.position.y = dg > -.6 ? g + (dg + .6) ** 2 / 2.4 : g; /* nunca enterrada, e sem esquina quando a lomba a empurra */
    alvo.set(e.x + Math.cos(b) * M * ci, vis.y + CAM.O[+alto] + M * si, e.z + Math.sin(b) * M * ci); cam.up.set(0, 1, 0); cam.lookAt(alvo); fov(CAM.F[+alto] + 14 * lim((e.v - 12) / 42, 0, 1), dt, 1.5);
  }
  function noCarro(e, dt, q) {
    const alto = larg < alt; segue(e, dt, true); eu.g.updateMatrixWorld(true); cam.position.set(q.x, q.y, q.z).applyMatrix4(eu.g.matrixWorld); const g = e.chao - .35, dg = vis.y - g, vy = dg > .6 ? vis.y : dg > -.6 ? g + (dg + .6) ** 2 / 2.4 : g; /* no cimo de um salto, nunca rente ao chão */ cam.position.y = vy + q.y + (cam.position.y - eu.g.position.y - q.y); const b = mist(vis.h, e.h, .35) + vis.olha * .22, p = vis.i - q.B[+alto], k = Math.cos(p);
    eu.g.position.y += vy - e.y; alvo.set(Math.cos(b) * k, Math.sin(p), Math.sin(b) * k).add(cam.position); cam.up.set(0, 1, 0); cam.lookAt(alvo); fov(q.F[+alto] + 9 * lim((e.v - 12) / 42, 0, 1), dt, 1.5);
  }
  /* Televisão, para o menu: câmaras à beira da estrada, umas a seguir às outras */
  function televisao(e, dt) {
    let m = 0, mm = 1e9; TV.forEach((q, j) => { const f = q.i - e.s, p = f < 0 ? -f * 1.5 : f; if (p < mm) { mm = p; m = j; } }); const corta = m !== tvA; tvA = m; const q = TV[m]; cam.position.set(q.x, q.y, q.z); alvo.set(e.x, e.y + .75, e.z); cam.up.set(0, 1, 0); cam.lookAt(alvo); const l = cam.position.distanceTo(alvo), f = lim(2 * Math.atan((larg < alt ? 6.5 : 4.4) / l) * 57.3, 12, 66); if (corta) vis.fov = f; fov(f, dt, 5); vis.ok = false;
  }
  function fov(f, dt, k) { vis.fov = Math.abs(vis.fov - f) > 30 ? f : mist(vis.fov, f, chega(dt, k)); if (Math.abs(cam.fov - vis.fov) > .01) { cam.fov = vis.fov; cam.updateProjectionMatrix(); } }

  /* o mostrador e o caderno, na cabina */
  function mostrador(p) {
    const x = painel.x; x.fillStyle = "#05070c"; x.fillRect(0, 0, 256, 132); const n = Math.round(lim(p.cheio, 0, 1) * 16); for (let j = 0; j < 16; j++) { x.fillStyle = j < n ? j < 9 ? "#38e07b" : j < 13 ? "#ffd34d" : "#ff4a38" : "#1a2131"; x.fillRect(8 + j * 15, 8, 12, 14); } x.textBaseline = "middle"; x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "800 74px Jost, sans-serif"; x.fillText(p.mud, 50, 74); x.font = "700 54px Jost, sans-serif"; x.fillText(p.kmh, 162, 66); x.font = "600 18px Jost, sans-serif"; x.fillStyle = "#8b97ad"; x.fillText("km/h", 162, 100); x.fillStyle = "#ffd34d"; x.font = "700 20px Jost, sans-serif"; x.fillText(p.tempo, 162, 120); painel.t.needsUpdate = true;
  }
  function caderno(l) { const x = papel.x; x.fillStyle = "#F4EFDF"; x.fillRect(0, 0, 192, 128); x.strokeStyle = "#b9c6dd"; x.lineWidth = 1; for (let j = 1; j < 5; j++) { x.beginPath(); x.moveTo(0, j * 26); x.lineTo(192, j * 26); x.stroke(); } x.fillStyle = "#1c2748"; x.textBaseline = "middle"; x.textAlign = "left"; l.slice(0, 4).forEach((t, j) => { x.font = (j ? "600 " : "800 ") + "23px Jost, sans-serif"; x.globalAlpha = 1 - j * .18; x.fillText(t, 10, 18 + j * 29); }); x.globalAlpha = 1; papel.t.needsUpdate = true; }

  const noEcra = p => { alvo.set(p.x, p.y + 1.9, p.z); const l = alvo.distanceTo(cam.position); alvo.project(cam); return alvo.z > 1 || Math.abs(alvo.x) > 1.1 ? null : [(alvo.x * .5 + .5) * larg, (.5 - alvo.y * .5) * alt, l]; };
  let nev = 0, feixeM = 0, chove = 0, raio = 0, raioT = 4, quieto = false; try { quieto = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  /* quanto se está dentro de uma zona, a entrar e a sair aos poucos */
  const naZona = (s, nome) => P.zonas.reduce((v, q) => q.q === nome ? Math.max(v, lim((s - q.a + 45) / 60, 0, 1) * lim((q.b + 30 - s) / 60, 0, 1)) : v, 0);
  /* A chuva cai e a terra vai ficando molhada. Os relâmpagos são ao longe: um clarão manso de cada vez, nunca a piscar, e nenhum para quem pediu menos movimento. */
  function tempestade(ch, dt) {
    chove = mist(chove, ch, chega(dt, .9)); U.uMolha.value = mist(U.uMolha.value, ch > .4 ? 1 : 0, chega(dt, .25)); U.uEstrelas.value = AM.estrelas * (1 - .85 * chove); if (!AM.trovoada || quieto) return;
    raioT -= dt; if (raioT <= 0) { raioT = 7 + Math.random() * 7; raio = 1.1; const a = vis.h + (Math.random() - .5) * 1.5; U.uRelamp.value.set(Math.cos(a) * .97, .24, Math.sin(a) * .97, 0); if (api.trovao) api.trovao(1.2 + Math.random() * 1.6, .4 + .6 * chove); }
    raio = Math.max(0, raio - dt); const k = raio > .85 ? (1.1 - raio) / .25 : raio / .85; U.uRelamp.value.w = k * k * (3 - 2 * k) * (.55 + .45 * chove); U.uAmb.value.copy(AM.amb).multiplyScalar(1 + U.uRelamp.value.w * .7);
  }
  const api = {
    r, cam, CAM, eu, fx, vis, caderno, get W() { return W; }, get P() { return P; }, get modo() { return modo; }, get chuva() { return chove; }, get raio() { return U.uRelamp.value.w; }, trovao: null,
    async poe(p, passo) {
      if (W) { c.remove(W.grupo, C); larga(W.grupo); larga(C); U.uLetras.value.dispose(); } P = p; sem = semente; AM = poeAmbiente(p.id); nev = AM.nev[0]; C = ceu(rnd, p.id); W = await serra(P, rnd, passo); c.add(W.grupo, C); for (const g of [W.grupo, C]) g.traverse(q => { q.updateMatrix(); if (q.rotation.order !== "YXZ") q.matrixAutoUpdate = false; });
      TV = []; for (let i = 40, l = 0; i < P.n - 20; i += 95, l++) { let b = i; for (let j = i; j < Math.min(P.n - 20, i + 60); j += 5) if (Math.abs(P.k[j]) > Math.abs(P.k[b])) b = j; const s = P.k[b] > .004 ? -1 : P.k[b] < -.004 ? 1 : l % 2 ? 1 : -1, d = s * ((s > 0 ? P.dir : P.esq)[b] - .5), h = Math.max(P.y[b], W.chao(b, d)); TV.push({ i: b, x: P.x[b] - P.tz[b] * d, z: P.z[b] + P.tx[b] * d, y: h + 1 + (l % 3) * .7 }); } tvA = -1; vis.ok = false; fx.limpa(); eu.m = eu.mcA = undefined; chove = raio = 0; raioT = 4;
      eu.cabina(true); await r.compileAsync(c, cam).catch(() => 0); eu.cabina(modo === "cabina");
    },
    muda(m) { modo = m; vis.ok = false; tvA = -1; const d = m !== "longe"; if (d !== dentro) { dentro = d; (d ? c2 : c).add(eu.g); } eu.cabina(m === "cabina"); },
    salta() { vis.ok = false; eu.m = eu.mcA = undefined; eu.mp = eu.mv = 0; fx.limpa(); },
    tamanho(w, h, dpr) { larg = w; alt = h; r.setPixelRatio(dpr); r.setSize(w, h, false); cam.aspect = w / h; C.estrelas.uniforms.uPx.value = dpr * lim(Math.min(w, h) / 420, .9, 1.6); api.desvia(dvx, dvy); },
    desvia(x, y) { dvx = x; dvy = y; if (x || y) cam.setViewOffset(larg, alt, x * larg, y * alt, larg, alt); else cam.clearViewOffset(); cam.updateProjectionMatrix(); },
    fantasma(cor) { if (!cor) { if (fant) fant.g.visible = false; return; } if (!fant) { fant = carro({ fantasma: cor }); c.add(fant.g); } if (corF !== cor) { corF = cor; fant.uni.uCor.value.set(...cor); } fant.g.visible = true; },
    /* e: o carro já interpolado; g: o fantasma { e, forca } ou nada; p: o que mostra a cabina; tv: câmaras de televisão; lama: de 0 a 1 */
    desenha(e, dt, g, p, tv, lama = 0) {
      tempo += dt; U.uTempo.value = tempo; const ar = assenta(eu, e, dt), hh = e.h + e.beta * .2, z = naZona(e.s, "nevoa"), ch = naZona(e.s, "chuva"); tempestade(ch, dt); nev = mist(nev, mist(AM.nev[0], AM.nev[1], Math.max(z, ch)), chega(dt, 2.2)); U.uNev.value = nev;
      if (dentro && !tv) noCarro(e, dt, NELE[modo]);
      /* os faróis apontam para onde o carro aponta, mas não abanam com as molas; no ar baixam-se, para se ver onde se vai cair */
      feixeM = mist(feixeM, ar > .1 ? Math.min(eu.m, eu.mc) - .05 : eu.m, chega(dt, 7)); const cp = Math.cos(feixeM - .035), sp = Math.sin(feixeM - .035), y = eu.g.position.y; U.uFD.value.set(Math.cos(hh) * cp, sp, Math.sin(hh) * cp); U.uFL.value.set(-Math.sin(hh), 0, Math.cos(hh)); U.uFC.value.set(-Math.cos(hh) * sp, cp, -Math.sin(hh) * sp); U.uFP.value.set(e.x + Math.cos(hh) * 1.7, y + .95, e.z + Math.sin(hh) * 1.7); U.uRP.value.set(e.x - Math.cos(hh) * 2.35, y + .75, e.z - Math.sin(hh) * 2.35); U.uCarro.value.set(e.x, e.z, Math.cos(hh), Math.sin(hh)); U.uCarroY.value = y; U.uLama.value = lama;
      eu.trava = mist(eu.trava || 0, e.tr > .1 ? 1 : 0, chega(dt, 30)); eu.uni.uTrava.value = eu.trava; U.uRF.value = .20 + .72 * eu.trava;
      if (fant) { fant.g.visible = !!g; if (g) { assenta(fant, g.e, dt); fant.uni.uForca.value = g.forca; } }
      if (tv) televisao(e, dt); else if (!dentro) deLonge(e, dt); if (modo === "cabina") { eu.vira(eu.volA = mist(eu.volA || 0, e.vol * VOLANTE, chega(dt, 22))); eu.puxa(eu.mao = mist(eu.mao || 0, e.mao * .42, chega(dt, 26))); tPainel -= dt; if (p && tPainel <= 0) { tPainel = .08; mostrador(p); } }
      const fr = cam.getWorldDirection(alvo), fx0 = fr.x, fz0 = fr.z, fl = Math.hypot(fx0, fz0) || 1; W.anda(cam.position.x, cam.position.z, fx0 / fl, fz0 / fl, tempo, nev > .012 ? 150 : AM.longe || 215); fx.anda(e, eu, dt, cam, P, nev, ar, dentro && !tv); fx.chuva(chove, e);
      r.info.reset(); r.clear(); r.render(c, cam); if (dentro) { cam2.fov = cam.fov; cam2.aspect = cam.aspect; cam2.updateProjectionMatrix(); cam2.position.copy(cam.position); cam2.quaternion.copy(cam.quaternion); if (cam.view && cam.view.enabled) cam2.projectionMatrix.copy(cam2.projectionMatrix); r.clearDepth(); r.render(c2, cam2); }
    },
    sitio() { return fant && fant.g.visible ? noEcra(fant.g.position) : null; },
    fecha() { larga(c); larga(c2); largaCarro(); for (const k of ["uRel", "uFolhas", "uLetras"]) if (U[k].value) { U[k].value.dispose(); U[k].value = null; } painel.t.dispose(); papel.t.dispose(); r.dispose(); r.forceContextLoss(); }
  };
  return api;
}

/* ---------- Pó, pedras, água, faíscas, nevoeiro, marcas de pneus e o clarão das luzes do carro ---------- */
function efeitos(rnd) {
  const N = 380, grupo = new T.Group(), pos = new Float32Array(N * 12), dad = new Float32Array(N * 16), cor = new Float32Array(N * 16), rente = new Float32Array(N * 4), idx = new Uint16Array(N * 6), g = new T.BufferGeometry(), v = Array.from({ length: N }, () => ({ t: 1, d: 1 })); let prox = 0;
  for (let i = 0; i < N; i++) idx.set([0, 1, 2, 0, 2, 3].map(q => q + i * 4), i * 6); const aP = new T.BufferAttribute(pos, 3), aD = new T.BufferAttribute(dad, 4), aC = new T.BufferAttribute(cor, 4); g.setAttribute("position", aP); g.setAttribute("aD", aD); g.setAttribute("aK", aC); const aR = new T.BufferAttribute(rente, 1); g.setAttribute("aR", aR); g.setIndex(new T.BufferAttribute(idx, 1));
  /* aK.a: 0 pó e água, que a luz ilumina; 1 faísca, com luz própria; 2 nevoeiro, que só se vê aceso pelos faróis */
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: U,
    vertexShader: NOITE.replace("uniform sampler2D uRel;", "") + `attribute vec4 aD, aK; attribute float aR; varying vec4 vC, vD; void main() { vec3 q = position; float l = 0.; vec3 c = aK.rgb;
      if (aK.a < .5) c *= COR_FAROL * feixe(q) * .55 + uCorLua * .8 + uAmb * 1.4 + vec3(1., .07, .03) * uRF * 1.5 / (.7 + dot(q - uRP, q - uRP) * .4); else if (aK.a > 1.5) c *= COR_FAROL * feixe(q) * .5; for (int i = 0; i < LUZES; i++) { vec3 k = uPL[i].xyz - q; float d2 = dot(k, k), a = max(1. - d2 * uPL[i].w, 0.); if (aK.a < .5 || aK.a > 1.5) c += aK.rgb * uPC[i] * a * a * .5 / (1. + d2 * .06); }
      vC = vec4(c, aD.w); vD = vec4(aD.xy, aK.a, position.y + aD.y * aD.z - aR); /* o último: altura acima do chão, onde a nuvem se desfaz sem se ver o risco do corte */ vec4 p = viewMatrix * vec4(q, 1.); p.xy += aD.xy * aD.z; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform sampler2D uRel; varying vec4 vC, vD; void main() { float r = length(vD.xy), k = vD.z; if (k > .5 && k < 1.5) { gl_FragColor = vec4(vC.rgb * vC.a * (1. - smoothstep(.1, 1., r)), 0.); return; } float u = fract(k), n = texture2D(uRel, vD.xy * .15 + u * vec2(9.1, 5.7)).a, o = texture2D(uRel, vD.yx * .37 - u * vec2(3.3, 7.9)).a; float a = min((1. - smoothstep(.1, 1., r + (n - .5) * 1.1)) * vC.a * (.35 + 1.3 * o) * smoothstep(0., .45, vD.w), 1.); vec3 c = vC.rgb * (.8 + .3 * vD.y + .5 * (o - .5)); c = c / (1. + c); c = pow(c, vec3(.4545)); gl_FragColor = vec4(c * a, k > 1.5 ? 0. : a); }` });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 80; grupo.add(o);
  let chaoY = 0; /* o chão por baixo do carro quando cada partícula nasce */
  const solta = (x, y, z, vx, vy, vz, vida, a, b, f, c, s = 0, gr = 0) => { const q = v[prox]; prox = (prox + 1) % N; q.t = 0; q.d = vida; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.a = a; q.b = b; q.f = f; q.c = c; q.s = s; q.g = gr; q.e = rnd() * .4; q.c0 = chaoY; };
  /* marcas: tiras num rolo que se vai reescrevendo */
  const K = 700, mp = new Float32Array(K * 12), ma = new Float32Array(K * 8), mi = new Uint16Array(K * 6), mg = new T.BufferGeometry(), bP = new T.BufferAttribute(mp, 3), bA = new T.BufferAttribute(ma, 2); for (let i = 0; i < K; i++) mi.set([0, 1, 2, 0, 2, 3].map(q => q + i * 4), i * 6); mg.setAttribute("position", bP); mg.setAttribute("aM", bA); mg.setIndex(new T.BufferAttribute(mi, 1));
  const mm = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide, vertexShader: `attribute vec2 aM; varying vec2 vM; void main() { vM = aM; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 vM; void main() { gl_FragColor = vec4(.012, .009, .007, vM.y * (1. - smoothstep(.4, 1., abs(vM.x)))); }` });
  const mo = new T.Mesh(mg, mm); mo.frustumCulled = false; mo.renderOrder = 65; grupo.add(mo); let km = 0; const ult = [null, null, null, null], RD = [[EIXO, -VIA], [EIXO, VIA], [-EIXO, -VIA], [-EIXO, VIA]];
  /* a sombra por baixo do carro, que o prende ao chão (e se afasta dele num salto) */
  const sg = new T.PlaneGeometry(1, 1); const sm = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { uA: { value: 1 } }, vertexShader: `varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `uniform float uA; varying vec2 vU; void main() { vec2 q = max(abs(vU) - vec2(.52, .40), 0.) / vec2(.48, .60); gl_FragColor = vec4(0., 0., 0., uA * (1. - smoothstep(0., 1., length(q)))); }` }), so = new T.Mesh(sg, sm); so.rotation.order = "YZX"; so.renderOrder = 66; sg.rotateX(-Math.PI / 2); grupo.add(so);
  /* clarões: os farolins, vistos de trás, e os faróis, vistos de frente */
  const hp = new Float32Array(8 * 12), hq = new Float32Array(8 * 8), hc = new Float32Array(8 * 16), hi = new Uint16Array(8 * 6), hg = new T.BufferGeometry(); for (let i = 0; i < 8; i++) { hi.set([0, 1, 2, 0, 2, 3].map(q => q + i * 4), i * 6); hq.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8); } const hP = new T.BufferAttribute(hp, 3), hC = new T.BufferAttribute(hc, 4); hg.setAttribute("position", hP); hg.setAttribute("aQ", new T.BufferAttribute(hq, 2)); hg.setAttribute("aK", hC); hg.setIndex(new T.BufferAttribute(hi, 1));
  const hm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec2 aQ; attribute vec4 aK; varying vec2 vQ; varying vec3 vC; void main() { vQ = aQ; vC = aK.rgb; vec4 p = viewMatrix * vec4(position, 1.); p.xy += aQ * aK.a; p.z += .35; gl_Position = projectionMatrix * p; }`, fragmentShader: `varying vec2 vQ; varying vec3 vC; void main() { float r = length(vQ); gl_FragColor = vec4(vC * (pow(max(1. - r, 0.), 3.) * .6 + (1. - smoothstep(0., .12, r)) * .5 + max(0., 1. - abs(vQ.x)) * exp(-abs(vQ.y) * 60.) * .22), 1.); }` }), ho = new T.Mesh(hg, hm); ho.frustumCulled = false; ho.renderOrder = 95; grupo.add(ho); let nh = 0;
  const clarao = (x, y, z, r, a, b, c) => { if (nh >= 8) return; for (let j = 0; j < 4; j++) { hp.set([x, y, z], nh * 12 + j * 3); hc.set([a, b, c, r], nh * 16 + j * 4); } nh++; };
  const PO = { xisto: [.62, .44, .30], lua: [.5, .55, .62], planalto: [.70, .62, .50], montado: [.78, .42, .24], costa: [.80, .66, .46], vinhas: [.60, .48, .36] }, AGUA = [.55, .66, .78], FAISCA = [1.6, 1.0, .4]; let conta = 0, molhou = 0;
  /* a chuva: riscos numa caixa à volta da câmara, que dão a volta à caixa quando saem dela; veem-se onde os faróis lhes batem */
  const NC = 1500, LADO = 26, cb = new Float32Array(NC * 12), cq = new Float32Array(NC * 8), ci = new Uint16Array(NC * 6), cg = new T.BufferGeometry(); for (let i = 0; i < NC; i++) { const a = [rnd(), rnd(), rnd()]; for (let j = 0; j < 4; j++) cb.set(a, i * 12 + j * 3); cq.set([-1, 0, 1, 0, 1, 1, -1, 1], i * 8); ci.set([0, 1, 2, 0, 2, 3].map(q => q + i * 4), i * 6); } cg.setAttribute("position", new T.BufferAttribute(cb, 3)); cg.setAttribute("aQ", new T.BufferAttribute(cq, 2)); cg.setIndex(new T.BufferAttribute(ci, 1));
  const cm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: Object.assign({ uCai: { value: 0 }, uVento: { value: new T.Vector3() } }, U),
    vertexShader: NOITE.replace("uniform sampler2D uRel;", "") + `attribute vec2 aQ; uniform float uCai; uniform vec3 uVento; varying vec3 vC; varying vec2 vQ; void main() { vec3 L = vec3(${LADO}., 13., ${LADO}.), cai = vec3(2.2, -13., 1.1), q = fract(position + cai * uTempo / L - cameraPosition / L) * L - L * .5 + cameraPosition; vec3 risco = normalize(cai - uVento) * .62, v = normalize(q - cameraPosition), l = normalize(cross(risco, v)); float d = distance(q, cameraPosition);
      vC = (COR_FAROL * min(feixe(q), 2.4) * .62 + uCorLua * .5 + uAmb * 1.1) * smoothstep(1.2, 3.5, d) * (1. - smoothstep(9., 13., d)) * step(position.x * .97 + .01, uCai); for (int i = 0; i < LUZES; i++) { vec3 k = uPL[i].xyz - q; float d2 = dot(k, k), a = max(1. - d2 * uPL[i].w, 0.); vC += uPC[i] * a * a * .16; } vQ = aQ; gl_Position = projectionMatrix * viewMatrix * vec4(q + risco * aQ.y + l * aQ.x * (.0035 + d * .0011), 1.); }`,
    fragmentShader: `varying vec3 vC; varying vec2 vQ; void main() { gl_FragColor = vec4(vC * (1. - abs(vQ.x)) * sin(vQ.y * 3.14), 1.); }` });
  const co2 = new T.Mesh(cg, cm); co2.frustumCulled = false; co2.renderOrder = 85; co2.visible = false; grupo.add(co2);
  return {
    chuva(q, e) { co2.visible = q > .02; cm.uniforms.uCai.value = q; cm.uniforms.uVento.value.set(e.vx * .45, 0, e.vz * .45); },
    grupo, limpa() { for (const q of v) q.t = q.d; ma.fill(0); bA.needsUpdate = true; ult.fill(null); molhou = 0; },
    anda(e, eu, dt, cam, P, nev, ar, dentro) {
      const h = e.h, co = Math.cos(h), si = Math.sin(h), y = eu.g.position.y, F = (x, z) => [e.x + co * x - si * z, e.z + si * x + co * z], des = Math.max(0, e.desliza || 0), chao = ar < .07, terra = e.piso !== 1, solo = e.piso < 2; conta += dt; chaoY = e.chao;
      for (let j = 0; j < 4; j++) { const [rx, rz] = RD[j], [x, z] = F(rx, rz), fo = chao && e.piso < 4 && e.v > 3 ? terra ? .22 + des * .4 : des > .3 ? .35 * des : 0 : 0, u = ult[j], w = .11, yy = (j < 2 ? eu.yf : eu.yt) + .035; if (fo > .03 && u) { const l = Math.hypot(x - u.x, z - u.z); if (l > .7) { if (l < 4) { const dx = (x - u.x) / l, dz = (z - u.z) / l, i = km * 12, a = km * 8; mp.set([u.x + dz * w, u.y, u.z - dx * w, u.x - dz * w, u.y, u.z + dx * w, x - dz * w, yy, z + dx * w, x + dz * w, yy, z - dx * w], i); ma.set([-1, u.f, 1, u.f, 1, fo, -1, fo], a); km = (km + 1) % K; bP.needsUpdate = bA.needsUpdate = true; } ult[j] = { x, z, y: yy, f: fo }; } } else ult[j] = fo > .03 ? { x, z, y: yy, f: 0 } : null; }
      while (conta > .016) { conta -= .016; const ve = Math.min(1, e.v / 26), cp = PO[P.id];
        if (chao && terra && e.piso !== 4 && e.v > 3) { const q = .35 + des * .65; if (rnd() < .55 * ve + des) { const [x, z] = F(-1.75, (rnd() < .5 ? -1 : 1) * (.65 + rnd() * .3)); solta(x, y + .15, z, e.vx * .22 + (rnd() - .5) * 2.4, .7 + rnd() * 1.6, e.vz * .22 + (rnd() - .5) * 2.4, 1.1 + rnd() * 1.1, .3, 1.5 + rnd() * 1.2, .4 * ve * q, cp, 0, .15); } /* atravessado, as rodas de fora cavam: a de trás levanta uma nuvem para trás do nariz, a da frente atira terra para a luz dos faróis */ if (des > .25) { const l = e.beta < 0 ? -1 : 1, d = des * ve; if (rnd() < d * 1.3) { const [x, z] = F(-1.45 + rnd() * .3, l * (.75 + rnd() * .3)); solta(x, y + .12, z, e.vx * .34 - co * (1.5 + e.ac * 3) + (rnd() - .5) * 2, 1.4 + rnd() * 2.6, e.vz * .34 - si * (1.5 + e.ac * 3) + (rnd() - .5) * 2, .9 + rnd() * .9, .35, 1.5 + rnd() * 1.2, .7 * d, cp, 0, .1); } if (rnd() < d * .9) { const [x, z] = F(1.35, l * (.8 + rnd() * .2)); solta(x, y + .1, z, e.vx * .62 - si * l * rnd() * 2.5, .8 + rnd() * 1.6, e.vz * .62 + co * l * rnd() * 2.5, .45 + rnd() * .35, .14, .9 + rnd() * .7, .42 * d, cp, 0, -1.5); } } /* presas pelo travão de mão, as de trás lavram a terra */ if (e.mao > .5 && rnd() < ve * .9) { const [x, z] = F(-1.4, (rnd() < .5 ? -1 : 1) * (.7 + rnd() * .25)); solta(x, y + .1, z, e.vx * .45 + (rnd() - .5) * 2, 1.1 + rnd() * 1.8, e.vz * .45 + (rnd() - .5) * 2, 1 + rnd() * .8, .32, 1.7 + rnd() * 1.1, .55 * ve, cp, 0, .1); } /* as quatro rodas puxam e atiram pedras */ for (let k = 0; k < 1 + (des > .4); k++) if (rnd() < (e.ac * .5 + des) * ve) { const [x, z] = F(rnd() < .4 ? .9 : -1.6, (rnd() < .5 ? -1 : 1) * .8); solta(x, y + .1, z, e.vx * .35 - co * 3 + (rnd() - .5) * 4, 1.6 + rnd() * 3.2, e.vz * .35 - si * 3 + (rnd() - .5) * 4, .55, .028 + rnd() * .03, .03, 1, [cp[0] * .8, cp[1] * .8, cp[2] * .8], 0, -9.8); } }
        if (chao && e.piso === 1 && e.v > (e.mao > .5 ? 4 : 9) && rnd() < (e.mao > .5 ? 1.2 : .55) * ve) { const [x, z] = F(-1.7, (rnd() < .5 ? -1 : 1) * (.6 + rnd() * .3)); solta(x, y + .1, z, e.vx * .4 + (rnd() - .5) * 2, .7 + rnd() * 1.3, e.vz * .4 + (rnd() - .5) * 2, .5 + rnd() * .5, .2, 1.3 + rnd(), .13 * ve, AGUA, 0, -.8); }
        if (e.piso === 4 && e.v > 4) { molhou = .5; for (let k = 0; k < 7; k++) { const l = rnd() < .5 ? -1 : 1, [x, z] = F(1.2 - rnd() * 2, l * .95); solta(x, y + .1, z, e.vx * .55 - si * l * (2 + rnd() * 5) * ve, 1.8 + rnd() * 5 * ve, e.vz * .55 + co * l * (2 + rnd() * 5) * ve, .55 + rnd() * .5, .1, .5 + rnd() * .8, .5, AGUA, 0, -9.8); } }
        /* o nevoeiro passa aos farrapos pela frente dos faróis */
        if (nev > .009 && rnd() < .5 * Math.min(1, e.v / 12 + .2)) { const q = 9 + rnd() * 24; solta(e.x + co * q - si * (rnd() - .5) * 16, y + .3 + rnd() * 2.2, e.z + si * q + co * (rnd() - .5) * 16, .4, .05, .2, 1.5, 1.6 + rnd() * 1.6, 3 + rnd() * 2, .05 * Math.min(1, (nev - .008) * 90), [1, 1, 1], 2, 0); }
        else if (rnd() < .16) { const q = 5 + rnd() * 16; solta(e.x + co * q - si * (rnd() - .5) * 7, y + .4 + rnd() * 1.8, e.z + si * q + co * (rnd() - .5) * 7, rnd() - .5, rnd() * .4, rnd() - .5, .7, .014, .014, .8, [1.1, 1, .8], 2, 0); } /* bichinhos à luz */
      }
      if (e.bate > 2) for (let k = 0; k < Math.min(26, e.bate * 4); k++) { const l = e.d > 0 ? 1 : -1, [x, z] = F(rnd() * 3 - 1.5, l * .95); if (P.id === "xisto" || k % 2) solta(x, y + .2 + rnd() * .6, z, e.vx * .4 + (rnd() - .5) * 5, 1 + rnd() * 3, e.vz * .4 + (rnd() - .5) * 5, .7, .05, .05 + rnd() * .5, .8, PO[P.id], 0, -7); else solta(x, y + .3 + rnd() * .5, z, e.vx * .6 + (rnd() - .5) * 6, 1 + rnd() * 4, e.vz * .6 + (rnd() - .5) * 6, .3 + rnd() * .3, .03, .012, 1, FAISCA, 1, -9.8); }
      if (e.queda > 2.2) for (let k = 0; k < 16; k++) { const [rx, rz] = RD[k & 3], [x, z] = F(rx - .3, rz * 1.15), ve = Math.min(1, e.queda / 8), l = rz > 0 ? 1 : -1; solta(x, e.chao + .12, z, e.vx * .4 - si * l * (1 + rnd() * 2.5), .3 + rnd() * .9, e.vz * .4 + co * l * (1 + rnd() * 2.5), .7 + rnd() * .5, .22, 1.3 + rnd() * .8, .3 * ve, PO[P.id], 0, .1); }
      const cx = cam.position.x, cz = cam.position.z; let mexe = false; for (let i = 0; i < N; i++) {
        const q = v[i]; q.t += dt; const k = q.t / q.d; if (!(k < 1)) { if (dad[i * 16 + 2] !== 0) for (let j = 0; j < 4; j++) { dad[(i * 4 + j) * 4 + 2] = 0; dad[(i * 4 + j) * 4 + 3] = 0; mexe = true; } continue; } mexe = true;
        const ra = Math.exp(-dt * (q.s === 1 || q.g < -5 ? .6 : 1.9)); q.vx *= ra; q.vz *= ra; q.vy = q.vy * ra + q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < y - 3) q.t = q.d; const T0 = q.a + (q.b - q.a) * Math.sqrt(k), per = Math.hypot(q.x - cx, q.z - cz), al = q.f * (q.s === 1 ? 1 - k : Math.min(1, k * (q.s ? 4 : 9)) * (1 - k) * (q.s ? 1 : 1 - k * .5)) * (T0 > .15 ? lim((per - .8) / 2.6, 0, 1) : 1);
        for (let j = 0; j < 4; j++) { const a = i * 4 + j; pos[a * 3] = q.x; pos[a * 3 + 1] = q.y; pos[a * 3 + 2] = q.z; dad[a * 4] = j === 0 || j === 3 ? -1 : 1; dad[a * 4 + 1] = j < 2 ? -1 : 1; dad[a * 4 + 2] = T0; dad[a * 4 + 3] = al; rente[a] = q.s ? -99 : q.c0; cor[a * 4] = q.c[0]; cor[a * 4 + 1] = q.c[1]; cor[a * 4 + 2] = q.c[2]; cor[a * 4 + 3] = q.s + q.e; }
      } if (mexe) aP.needsUpdate = aD.needsUpdate = aC.needsUpdate = aR.needsUpdate = true; o.visible = mexe;
      so.position.set(e.x, (eu.yf + eu.yt) / 2 + .045, e.z); so.scale.set(4.9, 1, 2.35); so.rotation.set(eu.r, -h, eu.mc); sm.uniforms.uA.value = .82 / (1 + Math.max(0, ar) * 1.6);
      nh = 0; const vx = cx - e.x, vz = cz - e.z, l = Math.hypot(vx, vz) || 1, fr = (vx * co + vz * si) / l; if (!dentro) { if (fr < 0) for (const z of [-.65, .65]) { const [x, w] = F(-2.05, z), f = -fr * (.10 + .55 * (eu.trava || 0)); clarao(x, y + .74, w, .55 + .6 * (eu.trava || 0), f, f * .07, f * .03); } else for (const z of [-.45, -.15, .15, .45, -.6, .6]) { const f = Math.pow(fr, 9) * .42, [x, w] = F(2.0, z); if (f > .02) clarao(x, y + (Math.abs(z) > .5 ? .6 : .89), w, (.35 + 1.5 * f) * (.6 + l * .022), f, f * .93, f * .78); } } hg.setDrawRange(0, nh * 6); ho.visible = nh > 0; hP.needsUpdate = hC.needsUpdate = true;
    }
  };
}
