/* Sala de Espera — a sala do menu: senha do desafio do dia, painel de azulejos, relógio e hora do dia.
   Mostra logo uma imagem parada da sala (img/); se o aparelho aguentar, troca-a pela sala em 3D (js/sala3d.js).
   As duas usam a mesma câmara, por isso os botões e o que se desenha por cima ficam no mesmo sítio. */
(function () {
  "use strict";
  const { $, el, esc, store, settings, setSetting, sound, vibrate, toast, motion, daily, painel } = Sala;
  const G = {
    cam: { y: 1.6, z: 7, h: 4 },
    painel: { x: 0, y: 2.86, s: .25 }, relogio: { x: 0, y: 3.17, r: .2 },
    janelas: [{ x: -1.74, w: .86, y0: 1.2, y1: 2.35 }, { x: -3.5, w: .86, y0: 1.2, y1: 2.35 }],
    banco: { x: 0, z: .75, w: 2.3 }, jornal: -.72, cartas: .02, nata: .7,
    maquina: { x: 1.72, z: .55 }, led: { x: 1.74, y: 2.45, z: .35, w: .62, h: .35 },
    candeeiros: [-1.16, 1.16], vaso: { x: -1.86, z: .35 }, porta: { x: 3.45 }
  };
  const LARGO = 700; /* a partir desta largura de janela, a sala é panorâmica */

  /* ---------- Hora do dia: posição aproximada do sol em Portugal, pela hora do aparelho ---------- */
  const verao = t => t.getTimezoneOffset() < new Date(t.getFullYear(), 0, 1).getTimezoneOffset();
  function luzDe(t) {
    const N = Math.floor((t - new Date(t.getFullYear(), 0, 0)) / 864e5), dec = -23.44 * Math.cos(2 * Math.PI * (N + 10) / 365) * Math.PI / 180, lat = 39.6 * Math.PI / 180;
    const h = t.getHours() + t.getMinutes() / 60 - 12.55 - (verao(t) ? 1 : 0), H = h * Math.PI / 12;
    const alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H)) * 180 / Math.PI;
    const lim = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
    return { alt, d: lim(alt, -6, 7), g: lim(alt, -7, 0) * (1 - lim(alt, 4, 20)), h: lim(alt, 0, 65), az: Math.max(-1, Math.min(1, h / 6)), fase: alt < -2 ? "noite" : alt < 9 ? "fim" : "dia" };
  }
  const epocaDe = t => { const m = t.getMonth() + 1, d = t.getDate(); return m === 12 || (m === 1 && d <= 6) ? "natal" : m === 6 ? "santos" : null; };

  /* ---------- Desenhos em 2D usados na sala ---------- */
  const F = (w, s) => w + " " + s + 'px Roboto,"Segoe UI",sans-serif';
  function mostrador(c, W) {
    c.fillStyle = "#FBFBF7"; c.fillRect(0, 0, W, W); c.translate(W / 2, W / 2);
    for (let k = 0; k < 60; k++) { c.save(); c.rotate(k * Math.PI / 30); c.fillStyle = "#14213D"; const g = k % 5 === 0; c.fillRect(g ? -7 : -2.5, -W * .47, g ? 14 : 5, g ? 44 : 18); c.restore(); }
    c.fillStyle = "#1E4FA3"; c.font = F(900, 42); c.textAlign = "center"; c.fillText("Sala", 0, 110);
  }
  function mist(a, b, t) { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, t)))).join(",") + ")"; }
  /* A rua lá fora: telhados, colina e rio, com a luz da hora. */
  function rua(cv, L) {
    const c = cv.getContext("2d"), W = cv.width, H = cv.height, r = Sala.rng("sala-de-espera:rua"), d = L.d, g = L.g, tom = (dia, noite) => mist(noite, dia, d);
    const s = c.createLinearGradient(0, 0, 0, H * .72);
    s.addColorStop(0, tom("#5B9BE0", "#070C1B")); s.addColorStop(.55, g > .35 ? mist("#1A2348", "#F0A06A", d * g + .15) : tom("#A9D0F5", "#141F40")); s.addColorStop(1, g > .2 ? mist("#3A2F55", "#FFC98A", d) : tom("#E3F0FB", "#24305A"));
    c.fillStyle = s; c.fillRect(0, 0, W, H);
    if (d < .5) { c.fillStyle = "#fff"; for (let k = 0; k < 130; k++) { c.globalAlpha = (1 - 2 * d) * (.25 + r() * .75); c.fillRect(r() * W, r() * H * .55, r() < .12 ? 3 : 1.6, r() < .12 ? 3 : 1.6); } c.globalAlpha = 1 - d; c.fillStyle = "#F6F1DC"; c.beginPath(); c.arc(W * .735, H * .2, 19, 0, 7); c.fill(); c.globalAlpha = 1; }
    else { c.fillStyle = "#fff"; for (let k = 0; k < 9; k++) { const x = r() * W, y = H * (.1 + r() * .3); c.globalAlpha = .3 + r() * .35; for (let j = 0; j < 5; j++) { c.beginPath(); c.ellipse(x + j * 24 - 48, y + r() * 10, 34, 8 + r() * 9, 0, 0, 7); c.fill(); } } c.globalAlpha = 1; }
    if (g > .3 && d > .2) { const y = H * .56, x = W * .71, q = c.createRadialGradient(x, y, 6, x, y, 190); q.addColorStop(0, "rgba(255,240,205,1)"); q.addColorStop(.13, "rgba(255,205,130,.85)"); q.addColorStop(1, "rgba(255,160,90,0)"); c.fillStyle = q; c.fillRect(0, 0, W, H); }
    c.fillStyle = tom("#8FB0B8", "#141C38"); c.beginPath(); c.moveTo(0, H * .6); for (let k = 0; k <= 16; k++) c.lineTo(k * W / 16, H * (.575 - .05 * Math.sin(k * .9) - .02 * Math.sin(k * 2.3))); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    for (let f = 0; f < 3; f++) { let x = -20; const y0 = H * (.62 + f * .12); while (x < W) { const w = 42 + r() * 40, h = 34 + r() * 44, y = y0 - h * .45; const par = ["#F4EFE4", "#F0D9A8", "#E9C3B0", "#D5E2EE", "#FBFAF6"][Math.floor(r() * 5)];
      c.fillStyle = mist(par, "#18213F", 1 - d * (g > .4 ? .86 : 1)); c.fillRect(x, y, w, H); c.fillStyle = mist(["#C4633C", "#B4552F", "#D07A4B"][Math.floor(r() * 3)], "#1E1B30", 1 - d); c.beginPath(); c.moveTo(x - 4, y + 1); c.lineTo(x + w * .2, y - 15); c.lineTo(x + w * .8, y - 15); c.lineTo(x + w + 4, y + 1); c.fill();
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const acesa = r() < .45; c.fillStyle = d < .55 && acesa ? "#FFCE73" : tom("#5F7490", "#0D142A"); c.fillRect(x + w * (.2 + i * .38), y + 10 + j * 24, w * .19, 13); } x += w + 1; } }
  }
  const numero = ds => "A" + String(SalaLogica.palavras.dayNumber(ds || daily.today()) % 1000).padStart(3, "0");
  let porJogar = 4;
  function led(c, W, H) {
    c.fillStyle = "#060A14"; c.fillRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "alphabetic"; const n = tirada() ? numero() : "Senha";
    c.fillStyle = "#FFB938"; c.font = F(900, tirada() ? 172 : 132); c.fillText(n, W / 2, H * .6); c.fillStyle = "#8DB3F2"; c.font = F(500, 50); c.fillText(!tirada() ? "Tira a tua" : porJogar ? porJogar + " por jogar" : "Tudo jogado", W / 2, H * .87);
  }
  function senha(c, W, H) {
    c.fillStyle = "#FFFDF6"; c.fillRect(0, 0, W, H); c.fillStyle = "#1E4FA3"; c.fillRect(0, H - 34, W, 34); c.textAlign = "center"; c.fillStyle = "#14213D"; c.font = F(500, 30); c.fillText("A tua senha", W / 2, 150); c.font = F(900, 84); c.fillText(numero(), W / 2, 238); c.font = F(500, 28); c.fillText(daily.label(daily.today()), W / 2, 300);
  }

  /* ---------- Projeção: metros da sala para a caixa no ecrã ---------- */
  let caixa = null, cv3 = null, cv2 = null, botoes = {}, cena = null, aCarregar = false, luz = null, visivel = false, relT = 0, luzMin = -1, epoca = null;
  function proj(x, y, z) { const w = caixa.clientWidth, h = caixa.clientHeight, k = h / G.cam.h * G.cam.z / (G.cam.z - (z || 0)); return { x: w / 2 + x * k, y: h / 2 - (y - G.cam.y) * k, k }; }
  const agora = () => Sala.agora ? Sala.agora() : new Date(); /* os testes trocam a hora */

  const tirada = () => store.get("senha", "") === daily.today();
  const hojeEstado = () => Object.assign({}, painel.dia(daily.today()) || {});
  let vistoSalta = null; /* estado antigo do azulejo de hoje, enquanto o novo não assenta */
  function pintaPainel(c, s, x0, y0) { const [a, m] = daily.today().split("-").map(Number); painel.painel(c, x0 || 0, y0 || 0, s, a, m, vistoSalta ? { salta: daily.today(), estado: vistoSalta } : null); }

  /* Por cima da imagem parada: painel do mês, ponteiros e mostrador. */
  function desenha2d() {
    if (!caixa || cena || !caixa.clientWidth) return;
    const r = Math.min(2, devicePixelRatio || 1), w = caixa.clientWidth, h = caixa.clientHeight; if (cv2.width !== Math.round(w * r)) { cv2.width = Math.round(w * r); cv2.height = Math.round(h * r); }
    const c = cv2.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
    let p = proj(G.painel.x - 3.5 * G.painel.s, G.painel.y, .02); pintaPainel(c, G.painel.s * p.k, p.x, p.y);
    const esc2 = luz.fase === "noite" ? .3 : luz.fase === "fim" ? .14 : .04; c.fillStyle = "rgba(12,16,36," + esc2 + ")"; c.fillRect(p.x, p.y, 7 * G.painel.s * p.k, 6 * G.painel.s * p.k);
    const t = agora(), m = t.getMinutes(), hh = t.getHours() % 12 + m / 60; p = proj(G.relogio.x, G.relogio.y, .1);
    [[hh * Math.PI / 6, .56, .026], [m * Math.PI / 30, .8, .018]].forEach(q => { c.save(); c.translate(p.x, p.y); c.rotate(q[0]); c.fillStyle = "#14213D"; c.fillRect(-q[2] * p.k / 2, -G.relogio.r * q[1] * p.k, q[2] * p.k, G.relogio.r * (q[1] + .1) * p.k); c.restore(); });
    p = proj(G.led.x - G.led.w / 2, G.led.y + G.led.h / 2, G.led.z + .05); c.save(); c.translate(p.x, p.y); c.scale(G.led.w * p.k / 512, G.led.h * p.k / 288); led(c, 512, 288); c.restore();
  }
  function poeBotoes() {
    const alvo = (b, x, y, z, w, h) => { const p = proj(x, y, z), W = Math.max(40, w * p.k), H = Math.max(40, h * p.k); b.style.cssText = "left:" + (p.x - W / 2).toFixed(1) + "px;top:" + (p.y - H / 2).toFixed(1) + "px;width:" + W.toFixed(1) + "px;height:" + H.toFixed(1) + "px"; };
    alvo(botoes.maquina, G.maquina.x, 1.0, G.maquina.z, .56, 1.2); alvo(botoes.painel, G.painel.x, G.painel.y - 3 * G.painel.s, 0, 7 * G.painel.s + .1, 6 * G.painel.s + .1);
    alvo(botoes.jornal, G.jornal, .62, G.banco.z, .4, .36); alvo(botoes.cartas, G.cartas, .6, G.banco.z, .4, .36); alvo(botoes.nata, G.nata, .6, G.banco.z, .4, .36);
    const p = proj(G.maquina.x, 1.56, G.maquina.z); botoes.dica.style.right = Math.max(6, caixa.clientWidth - p.x - 42) + "px"; botoes.dica.style.top = (p.y - 42) + "px";
  }
  function rotulos() {
    botoes.maquina.setAttribute("aria-label", tirada() ? "A tua senha de hoje, " + numero() : "Tirar a senha de hoje"); botoes.dica.hidden = tirada();
    const r = painel.contas(...daily.today().split("-").map(Number)); botoes.painel.setAttribute("aria-label", "O teu painel do mês. " + painel.resumo(r));
  }
  function monta() {
    caixa = $("m-sala"); if (!caixa || cv2) return !!caixa;
    caixa.innerHTML = '<picture><source media="(min-width:' + LARGO + 'px)" data-l><img alt="" data-e></picture>';
    cv2 = el("canvas", { class: "sl3-2d", "aria-hidden": "true" }); cv3 = el("canvas", { class: "sl3-3d", "aria-hidden": "true" }); caixa.append(cv2, cv3);
    const b = (id, rot, f) => { const n = el("button", { class: "sl3-b", type: "button", "aria-label": rot }); n.onclick = f; caixa.appendChild(n); botoes[id] = n; };
    b("painel", "O teu painel do mês", () => { sound.tap(); painel.abrir(); });
    b("jornal", "Jornal no banco: abrir o Sudoku", () => { sound.tap(); Sala.go("sudoku"); });
    b("cartas", "Baralho no banco: abrir o Solitário", () => { sound.tap(); Sala.go("soli"); });
    b("nata", "Prato no banco: abrir o Pastel de Nata", () => { sound.tap(); Sala.go("nata"); });
    b("maquina", "Tirar a senha de hoje", () => { if (tirada()) { const d = $("m-daily"); d.scrollIntoView({ behavior: motion() ? "smooth" : "auto", block: "center" }); const f = d.querySelector(".dg"); if (f) f.focus({ preventScroll: true }); } else tirar(); });
    botoes.dica = el("span", { class: "sl3-dica", "aria-hidden": "true" }, "Tira a tua senha"); caixa.appendChild(botoes.dica);
    /* Espreitar: o rato no PC, arrastar de lado no telemóvel. */
    let x0 = null;
    caixa.addEventListener("pointerdown", e => { x0 = e.clientX; });
    caixa.addEventListener("pointermove", e => { if (!cena || !motion()) return; const q = caixa.getBoundingClientRect(); if (e.pointerType === "mouse") cena.olhar((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2); else if (x0 != null) cena.olhar(Math.max(-1.3, Math.min(1.3, (x0 - e.clientX) / 110)), 0); });
    ["pointerleave", "pointerup", "pointercancel"].forEach(n => caixa.addEventListener(n, () => { x0 = null; if (cena) cena.olhar(0, 0); }));
    new ResizeObserver(() => { if (!caixa.clientWidth) return; poeBotoes(); desenha2d(); if (cena) cena.tamanho(); }).observe(caixa);
    new IntersectionObserver(l => { visivel = l[0].isIntersecting && !$("v-menu").hidden; vida(); }).observe(caixa);
    document.addEventListener("visibilitychange", vida);
    return true;
  }
  function vida() { const v = visivel && !document.hidden; if (cena) cena.vida(v); clearInterval(relT); if (v) { tique(); relT = setInterval(tique, 1000); } }
  function tique() {
    const t = agora(), m = t.getMinutes(); if (cena) { if (motion() || m !== tique.m) { const q = new Date(t); if (!motion()) q.setSeconds(0); cena.relogio(q); } }
    if (m !== tique.m) { tique.m = m; atualizaLuz(); if (!cena) desenha2d(); }
  }
  function atualizaLuz() {
    const t = agora(), antes = luz && luz.fase; luz = luzDe(t);
    if (antes !== luz.fase || !caixa.dataset.fase) { caixa.dataset.fase = luz.fase; const q = caixa.querySelector("picture"); q.querySelector("[data-l]").srcset = "img/sala-larga-" + luz.fase + ".webp"; q.querySelector("[data-e]").src = "img/sala-" + luz.fase + ".webp"; }
    if (cena) cena.luz(luz);
  }

  /* ---------- 3D: só se o aparelho aguentar ---------- */
  const modo = () => settings.sala3d || "auto";
  function podeIr() {
    if (modo() === "nao") return false; if (modo() === "sim") return true;
    if (store.get("sala3dLenta", false) || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.connection && navigator.connection.saveData)) return false;
    try { return !!window.WebGL2RenderingContext; } catch (e) { return false; }
  }
  /* Sem 3D não há voo: o azulejo aparece logo no sítio. */
  function semVoo() { if (vistoSalta) { vistoSalta = null; store.set("painelVisto", { ds: daily.today(), st: hojeEstado() }); } }
  function parar3d() { if (cena) semVoo(); if (cena) { try { cena.fechar(); } catch (e) {} cena = null; } caixa.classList.remove("tem3d"); const n = cv3.cloneNode(); cv3.replaceWith(n); cv3 = n; desenha2d(); }
  async function carrega3d() {
    if (cena || aCarregar || !podeIr()) return; aCarregar = true;
    try {
      const M = await import(new URL("js/sala3d.js", document.baseURI).href); try { await document.fonts.load("900 60px Roboto"); } catch (e) {}
      cv3.style.display = "block"; epoca = epocaDe(agora());
      const c = M.criar(cv3, G, { painel, forcar: modo() === "sim", fotografia: Sala.fotografia, movimento: motion, epoca: Sala.fotografia ? null : epoca, rua, mostrador, desenhaLed: led, desenhaSenha: senha, desenhaPainel: (x, s) => pintaPainel(x, s), lento: () => { if (modo() !== "sim") store.set("sala3dLenta", true); parar3d(); } });
      if (modo() === "nao") { c.fechar(); return; }
      cena = c; c.luz(luz); c.desenhaPainel(); c.desenhaLed(); c.papel(tirada()); tique.m = -1; tique();
      requestAnimationFrame(() => requestAnimationFrame(() => { if (cena === c) { caixa.classList.add("tem3d"); setTimeout(assenta, 500); } })); vida();
    } catch (e) { cena = null; semVoo(); parar3d(); } finally { aCarregar = false; }
  }

  /* ---------- Senha e azulejo de hoje ---------- */
  let aTirar = false;
  function tirar() {
    if (aTirar || tirada()) return; aTirar = true; vibrate(20); sound.senha();
    const fim = () => { aTirar = false; store.set("senha", daily.today()); if (cena) cena.desenhaLed(); else desenha2d(); rotulos(); Sala.redesenhaDesafio(true); };
    botoes.dica.hidden = true;
    if (cena) cena.tirar(fim); else setTimeout(fim, motion() ? 350 : 0);
  }
  function assenta() {
    if (!vistoSalta || !cena || !visivel) return;
    const st = hojeEstado(), [a, m, d] = daily.today().split("-").map(Number), fim = () => { vistoSalta = null; store.set("painelVisto", { ds: daily.today(), st }); cena && cena.desenhaPainel(); rotulos(); };
    const bate = () => { sound.azulejo(); vibrate(25); if (painel.partes(daily.today()) === 4) { Sala.fx.confetti(); toast("Azulejo de hoje completo."); } };
    cena.assentar(painel.coluna1(a, m) + d - 1, (c, W) => painel.azulejo(c, 0, 0, W, daily.today(), st), bate, fim);
  }
  function mostrar(falta) {
    porJogar = falta; if (!monta()) return; visivel = true;
    painel.recolher();
    const v = store.get("painelVisto", null), st = hojeEstado(), antes = v && v.ds === daily.today() ? v.st : {};
    vistoSalta = painel.PARTES.some(p => (st[p] || 0) > (antes[p] || 0)) ? antes : null;
    if (Object.keys(st).length && !tirada()) store.set("senha", daily.today());
    if (!podeIr()) semVoo();
    atualizaLuz(); poeBotoes(); rotulos(); desenha2d(); try { document.fonts.ready.then(desenha2d); } catch (e) {}
    if (cena) { cena.desenhaPainel(); cena.desenhaLed(); cena.papel(tirada()); setTimeout(assenta, 450); } else if (podeIr()) (window.requestIdleCallback || (f => setTimeout(f, 200)))(carrega3d, { timeout: 1500 });
    vida();
  }
  function esconder() { visivel = false; if (caixa) vida(); }
  function mudaModo(v) { setSetting("sala3d", v); store.set("sala3dLenta", false); if (!caixa) return; if (v === "nao") parar3d(); else if (!cena && !$("v-menu").hidden) carrega3d(); }

  Sala.sala = { G, mostrar, esconder, tirar, tirada, numero, mudaModo, modo, luzDe, rua, mostrador, get em3d() { return !!cena; } };
})();
