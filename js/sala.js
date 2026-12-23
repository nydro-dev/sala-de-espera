/* Sala de Espera — a sala do menu: senha do desafio do dia, painel de azulejos, relógio e hora do dia.
   Mostra logo uma imagem parada da sala (img/); se o aparelho aguentar, troca-a pela sala em 3D (js/sala3d.js).
   As duas usam a mesma câmara, por isso os botões e o que se desenha por cima ficam no mesmo sítio. */
(function () {
  "use strict";
  const { $, el, esc, store, settings, setSetting, sound, vibrate, toast, motion, daily, painel, natal } = Sala;
  /* Medidas em metros, iguais às de js/sala3d.js. "olho" é a câmara em repouso: mais larga nos ecrãs largos. */
  const G = {
    natal: false, /* na época do Natal, os ecrãs largos veem também a grinalda e o banco */
    olho(razao) {
      /* Mais alta do que larga (telemóvel): vê-se a mesma largura da sala e mais parede em cima e em baixo. */
      if (razao < 1) return { o: [1.12, 1.5, 2.95], a: [.21, 1.5, 0], fov: Math.atan(Math.tan(43.5 * Math.PI / 360) / razao) * 360 / Math.PI };
      let l = Math.max(0, Math.min(1, (razao - 1) / .9)); l = l * l * (3 - 2 * l); const m = (a, b) => a + (b - a) * l;
      if (G.natal) return { o: [m(1.12, 1.02), m(1.5, 1.52), m(2.95, 3.2)], a: [m(.21, .2), m(1.5, 1.425), 0], fov: m(43.5, 41.4) };
      return { o: [m(1.12, 1.02), m(1.5, 1.42), m(2.95, 2.75)], a: [m(.21, .2), 1.5, 0], fov: m(43.5, 33.5) };
    },
    s: .15, painel: { x: -.525, y: 1.91 }, relogio: { x: .87, y: 2.06, r: .168 }, maquina: { x: .87, y: 1.33 }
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

  const F = (w, s) => w + " " + s + 'px Jost,"Segoe UI",sans-serif';
  const diaNum = () => SalaLogica.palavras.dayNumber(daily.today());
  const senhaDe = n => "A" + String(((n % 1000) + 1000) % 1000).padStart(3, "0"), numero = () => senhaDe(diaNum());
  /* Antes de se tirar a senha, a máquina mostra a de ontem. */
  const mostrada = () => senhaDe(diaNum() - (tirada() ? 0 : 1));
  function senha(c, W, H) {
    c.fillStyle = "#FFFDF6"; c.fillRect(0, 0, W, H); c.fillStyle = "#1E4FA3"; c.fillRect(0, H - 34, W, 34); c.textAlign = "center"; c.fillStyle = "#14213D"; c.font = F(500, 30); c.fillText("A tua senha", W / 2, 150); c.font = F(900, 84); c.fillText(numero(), W / 2, 238); c.font = F(500, 28); c.fillText(daily.label(daily.today()), W / 2, 300);
  }

  /* ---------- Projeção: metros da sala para o ecrã ---------- */
  let caixa = null, cv3 = null, faces = {}, botoes = {}, cena = null, aCarregar = false, luz = null, visivel = false, relT = 0, entrou = false;
  function proj(x, y, z) {
    const w = caixa.clientWidth, h = caixa.clientHeight, { o, a, fov } = G.olho(w / h), n = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, x3 = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], pt = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const f = n(a.map((v, i) => v - o[i])), d = n(x3(f, [0, 1, 0])), c = x3(d, f), v = [x - o[0], y - o[1], z - o[2]], k = h / 2 / Math.tan(fov * Math.PI / 360) / pt(v, f);
    return { x: w / 2 + pt(v, d) * k, y: h / 2 - pt(v, c) * k };
  }
  /* Assenta uma tela num retângulo da sala, em perspetiva (homografia por quatro cantos). */
  function assentaTela(cv, q) {
    const [p0, p1, p2, p3] = q.map(v => proj(...v)), W = cv.width, H = cv.height, dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, sx = p0.x - p1.x + p2.x - p3.x, sy = p0.y - p1.y + p2.y - p3.y, D = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / D, h = (dx1 * sy - sx * dy1) / D;
    cv.style.width = W + "px"; cv.style.height = H + "px";
    cv.style.transform = "matrix3d(" + [(p1.x - p0.x + g * p1.x) / W, (p1.y - p0.y + g * p1.y) / W, 0, g / W, (p3.x - p0.x + h * p3.x) / H, (p3.y - p0.y + h * p3.y) / H, 0, h / H, 0, 0, 1, 0, p0.x, p0.y, 0, 1].map(v => +v.toFixed(8)).join(",") + ")";
  }
  const plano = (x, y, w, h, z, z2) => [[x, y, z], [x + w, y, z], [x + w, y - h, z2 == null ? z : z2], [x, y - h, z2 == null ? z : z2]];
  const agora = () => Sala.agora ? Sala.agora() : new Date(); /* os testes trocam a hora */

  const tirada = () => store.get("senha", "") === daily.today();
  const hojeEstado = () => Object.assign({}, painel.dia(daily.today()) || {});
  let vistoSalta = null; /* estado antigo do azulejo de hoje, enquanto o novo não assenta */
  function pintaPainel(c, s, x0, y0) { const [a, m] = daily.today().split("-").map(Number); painel.painel(c, x0 || 0, y0 || 0, s, a, m, vistoSalta ? { salta: daily.today(), estado: vistoSalta } : null); }

  /* Quais os lugares do mês com azulejo: null fora do mês, true assente, false só argamassa. */
  function vidrados() {
    const [a, m] = daily.today().split("-").map(Number), c1 = painel.coluna1(a, m), n = painel.diasDe(a, m);
    return Array.from({ length: 42 }, (_, k) => { const d = k - c1 + 1; if (d < 1 || d > n) return null; const ds = painel.data(a, m, d); return ds === daily.today() && vistoSalta ? painel.TODAS.some(p => vistoSalta[p]) : painel.partes(ds) > 0; });
  }

  /* Sem 3D: a fotografia traz o painel em branco, o relógio sem ponteiros e os tambores vazios.
     Desenha-se por cima, a multiplicar, para a luz e as sombras da fotografia continuarem a ver-se. */
  function desenha2d() {
    if (!caixa || cena || !caixa.clientWidth || !luz) return;
    const s = 96, P = faces.painel, c = P.getContext("2d"), v = vidrados(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, P.width, P.height); pintaPainel(c, s);
    v.forEach((g, k) => { if (g) return; const x = k % 7 * s, y = Math.floor(k / 7) * s; c.save(); c.beginPath(); c.rect(x, y, s, s); c.clip(); c.globalCompositeOperation = "multiply"; c.fillStyle = g === null ? "#1A3788" : "#77684F"; c.fillRect(x, y, s, s); if (g === false) { c.strokeStyle = "rgba(40,28,14,.42)"; c.lineWidth = 3; for (let i = -s; i < 2 * s; i += 8) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i - 28, y + s); c.stroke(); } } c.restore(); });
    const [, , dd] = daily.today().split("-").map(Number), [a, m] = daily.today().split("-").map(Number), h = painel.coluna1(a, m) + dd - 1; if (v[h] === false) { c.strokeStyle = "#E0A526"; c.lineWidth = 5; c.strokeRect(h % 7 * s + 4, Math.floor(h / 7) * s + 4, s - 8, s - 8); }
    assentaTela(P, plano(G.painel.x, G.painel.y, 7 * G.s, 6 * G.s, .001));
    const R = faces.relogio, q = R.getContext("2d"), t = agora(), min = t.getMinutes(), hh = t.getHours() % 12 + min / 60, W = R.width, r = G.relogio.r; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, W, W); q.translate(W / 2, W / 2); q.fillStyle = "#0A1226";
    [[hh * Math.PI / 6, .56, .078], [min * Math.PI / 30, .84, .052]].forEach(p => { q.save(); q.rotate(p[0]); const l = W / 2 * p[1], e = W / 2 * p[2] / 2; q.beginPath(); q.moveTo(-e, l * .17); q.lineTo(e, l * .17); q.lineTo(e * 1.4, -l * .62); q.lineTo(0, -l); q.lineTo(-e * 1.4, -l * .62); q.fill(); q.restore(); }); q.beginPath(); q.arc(0, 0, W * .025, 0, 7); q.fill();
    assentaTela(R, plano(G.relogio.x - r, G.relogio.y + r, 2 * r, 2 * r, .028));
    const N = faces.numero, n = N.getContext("2d"), L = N.width / 4; n.clearRect(0, 0, N.width, N.height); n.textAlign = "center"; n.textBaseline = "middle"; n.font = F(900, N.height * .62); mostrada().split("").forEach((d, k) => { n.fillStyle = k ? "#14213D" : "#1E4FA3"; n.fillText(d, L * (k + .5), N.height * .53); });
    assentaTela(N, plano(G.maquina.x - .093, G.maquina.y + .078, .186, .086, .2095));
    const T = faces.talao; T.hidden = !tirada(); if (!T.hidden) { senha(T.getContext("2d"), T.width, T.height); assentaTela(T, plano(G.maquina.x - .064, G.maquina.y - .101, .128, .095, .212, .30)); }
  }
  function poeBotoes() {
    const alvo = (b, x0, x1, y0, y1, z, f) => { f = f || 0; const p = [[x0, y0, f], [x1, y0, f], [x1, y1, f], [x0, y1, f], [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]].map(q => proj(...q)), X = p.map(q => q.x), Y = p.map(q => q.y), l = Math.max(2, Math.min(...X)), t = Math.max(2, Math.min(...Y)), d = Math.min(caixa.clientWidth - 2, Math.max(...X)), e = Math.min(caixa.clientHeight - 2, Math.max(...Y)); b.style.cssText = "left:" + l.toFixed(1) + "px;top:" + t.toFixed(1) + "px;width:" + (d - l).toFixed(1) + "px;height:" + (e - t).toFixed(1) + "px"; return { l, t, d, e }; };
    if (G.natal) alvo(botoes.presepio, -.93, Math.min(1.1, 1.36 - 1.12 * natal.estado(agora()).reis), .47, 1.0, .5, .34);
    alvo(botoes.painel, G.painel.x, G.painel.x + 7 * G.s, G.painel.y - 6 * G.s, G.painel.y, .03);
    const q = alvo(botoes.maquina, G.maquina.x - .2, G.maquina.x + .25, G.maquina.y - .38, G.maquina.y + .4, .2), w = botoes.dica.offsetWidth || 130, meio = (q.l + q.d) / 2, x = Math.max(8, Math.min(caixa.clientWidth - w - 8, meio - w / 2));
    botoes.dica.style.left = x + "px"; botoes.dica.style.top = Math.min(caixa.clientHeight - 56, q.e + (G.natal ? -3 : 6)) + "px"; /* no Natal, mais acima: os Reis passam por baixo */ botoes.dica.style.setProperty("--bico", (meio - x) + "px");
  }
  function rotulos() {
    botoes.maquina.setAttribute("aria-label", tirada() ? "A tua senha de hoje, " + numero() : "Tirar a senha de hoje"); botoes.dica.hidden = tirada();
    if (G.natal && !perto()) botoes.presepio.setAttribute("aria-label", "Ver o presépio. " + natal.frase(agora()));
    const r = painel.contas(...daily.today().split("-").map(Number)); botoes.painel.setAttribute("aria-label", "O teu painel do mês. " + painel.resumo(r));
  }
  function monta() {
    caixa = $("m-sala"); if (!caixa || cv3) return !!caixa;
    caixa.innerHTML = '<picture><source media="(min-width:' + LARGO + 'px)" data-l><img alt="" data-e></picture>';
    [["painel", 672, 576], ["relogio", 256, 256], ["numero", 256, 118], ["talao", 256, 384]].forEach(q => { const c = faces[q[0]] = el("canvas", { class: "sl3-f sl3-f-" + q[0], "aria-hidden": "true" }); c.width = q[1]; c.height = q[2]; caixa.appendChild(c); });
    cv3 = el("canvas", { class: "sl3-3d", "aria-hidden": "true" }); caixa.append(cv3);
    const b = (id, rot, f) => { const n = el("button", { class: "sl3-b sl3-b-" + id, type: "button", "aria-label": rot }); n.onclick = f; caixa.appendChild(n); botoes[id] = n; };
    b("painel", "O teu painel do mês", () => { sound.tap(); painel.abrir(); });
    b("maquina", "Tirar a senha de hoje", () => { if (tirada()) { const d = $("m-daily"); d.scrollIntoView({ behavior: motion() ? "smooth" : "auto", block: "center" }); const f = d.querySelector(".dg"); if (f) f.focus({ preventScroll: true }); } else tirar(); });
    b("presepio", "Ver o presépio", verPresepio); botoes.presepio.hidden = true; botoes.legenda = el("p", { class: "sl3-leg", "aria-live": "polite" }); caixa.appendChild(botoes.legenda);
    botoes.dica = el("span", { class: "sl3-dica", "aria-hidden": "true" }, "Tira a tua senha"); caixa.appendChild(botoes.dica);
    /* Espreitar: o rato no PC, arrastar de lado no telemóvel. */
    let x0 = null;
    caixa.addEventListener("pointerdown", e => { x0 = e.clientX; if (cena) cena.acorda(); });
    caixa.addEventListener("pointermove", e => { if (!cena || !motion()) return; const q = caixa.getBoundingClientRect(); if (e.pointerType === "mouse") cena.olhar((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2); else if (x0 != null) cena.olhar(Math.max(-1.3, Math.min(1.3, (x0 - e.clientX) / 110)), 0); });
    ["pointerleave", "pointerup", "pointercancel"].forEach(n => caixa.addEventListener(n, () => { x0 = null; if (cena) cena.olhar(0, 0); }));
    new ResizeObserver(() => { if (!caixa.clientWidth) return; poeBotoes(); desenha2d(); if (cena) cena.tamanho(); }).observe(caixa);
    new IntersectionObserver(l => { visivel = l[l.length - 1].isIntersecting && !$("v-menu").hidden; vida(); }).observe(caixa);
    document.addEventListener("visibilitychange", vida);
    return true;
  }
  function vida() { const v = visivel && !document.hidden; if (!v) cala(); if (cena) cena.vida(v); clearInterval(relT); if (v) { tique(); relT = setInterval(tique, 1000); } }
  let segundos = 0;
  function tique() {
    /* À meia-noite, ou ao voltar à app noutro dia: senha nova, desafio novo e o painel no dia certo. */
    const d = daily.today(), outro = tique.d && tique.d !== d; tique.d = d; if (outro && !fimTirar && !perto() && !(cena && cena.ocupada())) { Sala.redesenhaDesafio(); tique.m = -1; return mostrar(); } if (outro) tique.d = "antes";
    const m = agora().getMinutes(); if (m !== tique.m) { tique.m = m; if (epocaMudou()) return mostrar(); atualizaLuz(); if (!cena) desenha2d(); novidades(); }
    if (!cena) return;
    if (motion()) { cena.pede(); if (luz.fase === "noite" && ++segundos % 80 === 25) cena.passaComboio(); }
  }
  function atualizaLuz() {
    const t = agora(), antes = luz && luz.fase; luz = luzDe(t);
    if (antes !== luz.fase || !caixa.dataset.fase) { caixa.dataset.fase = luz.fase; fotografia(); }
    if (cena) cena.luz(luz);
    if (cena && !motion()) cena.pede();
  }

  /* A fotografia da sala. No Natal há outras e, por cima delas, os Reis e o Menino, em folhas transparentes do mesmo tamanho. */
  function poeFoto(q, nome) { q.querySelector("[data-l]").srcset = "img/" + nome.replace("sala-", "sala-larga-") + ".webp"; q.querySelector("[data-e]").src = "img/" + nome + ".webp"; }
  function fotografia() {
    const q = caixa.querySelector("picture:not(.sl3-n)"), f = luz.fase, img = q.querySelector("[data-e]"), tira = () => caixa.querySelectorAll(".sl3-n").forEach(n => n.remove());
    tira(); img.onerror = null; if (!G.natal) return poeFoto(q, "sala-" + f);
    /* Sem rede e sem as fotografias de Natal guardadas, fica a sala do costume. */
    img.onerror = () => { img.onerror = null; tira(); if (podeIr()) poeFoto(q, "sala-" + f); else { semFotos = true; mostrar(); } };
    const e = natal.estado(agora()); caixa.dataset.natal = e.n; poeFoto(q, "natal/sala-" + f);
    ["reis-" + e.posto].concat(e.menino ? "menino" : []).forEach(n => { const p = q.cloneNode(true); p.className = "sl3-n"; p.querySelector("[data-e]").onerror = () => p.remove(); poeFoto(p, "natal/sala-" + f + "-" + n); q.after(p); });
  }

  /* ---------- Natal (js/natal.js): presépio no banco, luzes e novidades de cada dia ---------- */
  let calaMusica = null, legendaT = 0, depois = null, semFotos = false, querVer = 0;
  const cala = () => { if (calaMusica) { calaMusica(); calaMusica = null; } }, perto = () => caixa.classList.contains("perto");
  const epocaMudou = () => (natal.epoca(agora()) && !semFotos) !== G.natal;
  function legenda(t) { clearTimeout(legendaT); if (t) botoes.legenda.textContent = t; botoes.legenda.classList.toggle("ve", !!t); }
  const diz = t => { legenda(t); legendaT = setTimeout(() => legenda(""), 6500); }; /* sem sair do sítio */
  function longe() { caixa.classList.remove("perto"); legenda(""); rotulos(); const f = depois; depois = null; setTimeout(f || assenta, 60); }
  function verPresepio() {
    if (perto()) { cala(); if (cena) cena.saiDoPresepio(); legenda(""); return; }
    if (!fimTirar && !querVer && !vaiVer()) sound.tap(); /* o toque ouve-se já e deixa o iPhone tocar a música daqui a pouco */
  }
  /* Com a câmara ainda a entrar, ou com novidades do dia por mostrar, o toque fica guardado e cumpre-se logo a seguir. */
  function vaiVer() {
    querVer = 0; if (perto() || fimTirar || !visivel) return false;
    if (cena && (cena.ocupada() || novidades())) { querVer = setTimeout(vaiVer, 150); return false; }
    cala(); calaMusica = natal.musica(); aproxima(false, natal.frase(agora())); return true;
  }
  function aproxima(nascer, frase, fim) {
    if (!cena || !cena.presepio(nascer, () => { longe(); if (fim) fim(); }, () => legenda(""))) return diz(frase);
    legenda(""); botoes.legenda.textContent = ""; caixa.classList.add("perto"); botoes.presepio.setAttribute("aria-label", "Voltar à sala"); legendaT = setTimeout(() => legenda(frase), nascer ? 3600 : 900);
  }
  /* O que já se viu esta época em 3D: o último dia mostrado e se o Menino já tinha chegado. Quem abre a sala
     pela primeira vez no próprio dia de Natal também o vê chegar. */
  const vistoNatal = t => { const v = store.get("natal", null), n = natal.estado(t).n; return v && v.epoca === t.getFullYear() - (t.getMonth() ? 0 : 1) ? v : n === 25 ? { n, menino: false } : null; };
  const guardaNatal = (t, n, menino) => store.set("natal", { epoca: t.getFullYear() - (t.getMonth() ? 0 : 1), n, menino });
  /* Uma vez por dia os Reis andam mais um pouco; na noite de 24 para 25 o Menino chega à manjedoura.
     Devolve true se pôs a sala a mexer. */
  function novidades() {
    if (!G.natal || !visivel) return;
    const t = agora(), e = natal.estado(t), v = vistoNatal(t), pronto = () => { guardaNatal(t, e.n, e.menino); poeBotoes(); rotulos(); };
    /* A fotografia mostra logo o dia de hoje; só conta como visto o que se viu na sala em 3D. */
    if (!cena) { if (+caixa.dataset.natal !== e.n) { fotografia(); poeBotoes(); rotulos(); } return; }
    if (!v || !motion()) { if (!v || v.n !== e.n || v.menino !== e.menino) { pronto(); diz(natal.frase(t)); } if (!cena.ocupada()) cena.estadoNatal(e); return; }
    if ((v.n === e.n && v.menino === e.menino) || fimTirar || vistoSalta || cena.ocupada()) return;
    const anda = () => { if (!cena || !cena.caminham(natal.estadoDe(v.n).reis, e.reis, pronto)) return false; diz(natal.frase(t)); return true; };
    if (!e.menino || v.menino) return anda();
    aproxima(true, natal.frase(t), () => { guardaNatal(t, v.n, true); setTimeout(anda, 400); }); return true;
  }

  /* ---------- 3D: só se o aparelho aguentar ---------- */
  const modo = () => settings.sala3d || "auto";
  function podeIr() {
    if (modo() === "nao") return false; if (modo() === "sim") return true;
    const lenta = store.get("sala3dLenta", false); /* "natal": só não aguentou a sala enfeitada; depois dos Reis volta a tentar */
    if (lenta === true || (lenta && G.natal) || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.connection && navigator.connection.saveData)) return false;
    try { return !!window.WebGL2RenderingContext; } catch (e) { return false; }
  }
  /* Sem 3D não há voo: o azulejo aparece logo no sítio. */
  function semVoo() { if (vistoSalta) { vistoSalta = null; store.set("painelVisto", { ds: daily.today(), st: hojeEstado() }); } }
  function parar3d() {
    cala(); if (perto()) longe();
    if (cena) { semVoo(); try { cena.fechar(); } catch (e) {} cena = null; }
    caixa.classList.remove("tem3d", "espera"); const n = cv3.cloneNode(); n.removeAttribute("style"); cv3.replaceWith(n); cv3 = n; if (G.natal && luz) fotografia(); desenha2d(); if (fimTirar) fimTirar();
  }
  async function carrega3d() {
    if (cena || aCarregar || !podeIr()) return; aCarregar = true; let c = null; const saiu = () => modo() === "nao" || $("v-menu").hidden; /* desligou-se a sala, ou saiu-se do menu: escondida não tem tamanho nem imagem, e ao voltar carrega-se outra vez */
    try {
      const [M, N] = await Promise.all(["js/sala3d.js"].concat(G.natal ? "js/natal3d.js" : []).map((f, i) => import(new URL(f, document.baseURI).href).catch(e => { if (!i) throw e; }))); try { await Promise.all([document.fonts.load("900 60px Jost"), document.fonts.load("500 60px Jost"), document.fonts.load("700 60px Jost")]); } catch (e) {}
      if (saiu()) throw 0; cv3.style.display = "block";
      c = M.criar(cv3, G, { forcar: modo() === "sim", natal: N, movimento: motion, poeira: innerWidth < LARGO ? 220 : 420, desenhaSenha: (x, w, h) => senha(x, w, h), desenhaPainel: (x, s) => pintaPainel(x, s), vidrados, assentou() { vistoSalta = null; },
        hora: () => { const t = new Date(agora()); if (!motion()) t.setSeconds(0, 0); return t; },
        lento: () => { if (modo() !== "sim") store.set("sala3dLenta", G.natal ? "natal" : true); parar3d(); }, perdeu: parar3d });
      if (N) { const v = vistoNatal(agora()), e = natal.estado(agora()); c.estadoNatal(motion() && v ? { menino: e.menino && v.menino, reis: natal.estadoDe(v.n).reis } : e); }
      c.luz(luz); c.desenhaPainel(); await c.prepara();
      if (saiu()) throw 0;
      c.papel(tirada()); c.poeNumero(mostrada()); if (!c.prova()) throw 0;
      cena = c; tique.m = -1;
      /* Entrada: do escuro para a sala, uma vez por visita, se a imagem parada ainda não apareceu. */
      if (motion() && !vistoSalta && caixa.classList.contains("espera")) cena.entrar(5.2);
      cena.vida(visivel && !document.hidden); tique();
      requestAnimationFrame(() => requestAnimationFrame(() => { if (cena === c) { caixa.classList.add("tem3d"); caixa.classList.remove("espera"); setTimeout(assenta, 700); setTimeout(() => cena === c && novidades(), motion() ? 5600 : 0); } })); vida();
    } catch (e) { if (e) console.warn("Sala em 3D indisponível:", e.message); if (c) try { c.fechar(); } catch (x) {} cena = null; semVoo(); parar3d(); } finally { aCarregar = false; }
  }

  /* ---------- Senha e azulejo de hoje ---------- */
  let fimTirar = null;
  function tirar() {
    if (fimTirar || tirada()) return; if (perto()) { depois = tirar; return verPresepio(); } vibrate(20); sound.tap();
    fimTirar = () => { fimTirar = null; store.set("senha", daily.today()); if (!cena) desenha2d(); rotulos(); Sala.redesenhaDesafio(true); };
    botoes.dica.hidden = true;
    if (!cena) { sound.senha(); setTimeout(() => fimTirar && fimTirar(), motion() ? 350 : 0); return; }
    const q = caixa.getBoundingClientRect(); if (q.top < 0 || q.bottom > innerHeight) caixa.scrollIntoView({ behavior: motion() ? "smooth" : "auto", block: "center" });
    cena.tirar(numero(), () => fimTirar && fimTirar(), n => { if (n === 1) { sound.tap(); vibrate(15); } else sound.senha(); });
  }
  function assenta() {
    if (!vistoSalta || !cena || !visivel || fimTirar || cena.ocupada()) return;
    const st = hojeEstado(), [a, m, d] = daily.today().split("-").map(Number), fim = () => { vistoSalta = null; store.set("painelVisto", { ds: daily.today(), st }); cena && cena.desenhaPainel(); rotulos(); };
    const bate = () => { sound.azulejo(); vibrate(25); if (painel.completo(daily.today())) { Sala.fx.confetti(); toast("Azulejo de hoje completo."); } };
    cena.assentar(painel.coluna1(a, m) + d - 1, (c, W) => painel.azulejo(c, 0, 0, W, daily.today(), st), bate, fim);
  }
  function mostrar() {
    if (!monta()) return; visivel = true;
    if (epocaMudou()) { G.natal = !G.natal; caixa.classList.toggle("natal", G.natal); botoes.presepio.hidden = !G.natal; delete caixa.dataset.fase; if (cena) parar3d(); }
    painel.recolher();
    const v = store.get("painelVisto", null), st = hojeEstado(), antes = v && v.ds === daily.today() ? v.st : {};
    vistoSalta = painel.TODAS.some(p => (st[p] || 0) > (antes[p] || 0)) ? antes : null;
    if (Object.keys(st).length && !tirada()) store.set("senha", daily.today());
    if (!podeIr()) semVoo();
    atualizaLuz(); poeBotoes(); rotulos(); desenha2d(); try { document.fonts.ready.then(desenha2d); } catch (e) {}
    if (cena) { cena.desenhaPainel(); if (!fimTirar) { cena.papel(tirada()); cena.poeNumero(mostrada()); } setTimeout(assenta, 450); setTimeout(novidades, vistoSalta ? 6800 : 900); } else if (podeIr()) { if (!entrou && motion() && !vistoSalta) { caixa.classList.add("espera"); setTimeout(() => caixa.classList.remove("espera"), 3500); } (window.requestIdleCallback || (f => setTimeout(f, 200)))(carrega3d, { timeout: 800 }); }
    entrou = true;
    vida();
  }
  function esconder() { visivel = false; if (caixa) vida(); }
  function mudaModo(v) { setSetting("sala3d", v); store.set("sala3dLenta", false); if (!caixa) return; if (v === "nao") parar3d(); else if (!cena && !$("v-menu").hidden) carrega3d(); }

  Sala.sala = { G, mostrar, esconder, tirar, tirada, numero, mudaModo, modo, luzDe, senha, get em3d() { return !!cena; } };
})();
