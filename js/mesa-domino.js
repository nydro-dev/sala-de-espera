/* Sala de Espera — a mesa do Dominó: mármore, pedras de osso e a linha que dobra para caber no ecrã.
   Sala.mesaDomino.monta() responde ao mesmo que Sala.mesa.monta() (js/mesa.js), para servir ao jogo sozinho e às
   mesas com amigos (js/mesas.js). Não sabe quem decide as jogadas. Lugares: 0 és tu; com quatro, 1 à direita,
   2 à frente (parceiro) e 3 à esquerda; com dois, 1 à frente. */
(function () {
  "use strict";
  const { el, esc, sound, vibrate, motion, modal } = Sala, R = SalaLogica.domino, MS = Sala.mesa;
  const vezes = (n, f) => [...Array(n)].map((_, k) => f(k)).join(""), acaso = a => a[Math.random() * a.length | 0];
  const nome = p => p[0] === p[1] ? "duplo " + NUM[+p[0]] : NUM[+p[0]] + " e " + NUM[+p[1]], NUM = ["branco", "um", "dois", "três", "quatro", "cinco", "seis"];
  const pintas = n => n + (n === 1 ? " pinta" : " pintas"), certa = p => p[0] <= p[1] ? p : p[1] + p[0];

  /* ---------- Desenhos (originais) ---------- */
  const SITIOS = [[], [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const metade = (n, y) => SITIOS[n].map(k => { const X = 25 + (k % 3 - 1) * 12.5, Y = y + ((k / 3 | 0) - 1) * 12.5; return `<circle cx="${X}" cy="${Y + .7}" r="4.900" fill="#fff"/><circle cx="${X}" cy="${Y}" r="4.700" fill="#16203a"/><circle cx="${X + 1}" cy="${Y + 1.300}" r="2.900" fill="#33415f"/>`; }).join("");
  /* A pedra está sempre de pé, com o número menor em cima; a mesa é que a roda. */
  const face = p => `<svg viewBox="0 0 50 100" aria-hidden="true" focusable="false">${metade(+p[0], 25.5)}${metade(+p[1], 74.5)}<path d="M6 50H44" stroke="#8d7c5c" stroke-width="1.800"/><path d="M6 51.300H44" stroke="#fff" stroke-width="1"/><circle cx="25" cy="50" r="3.200" fill="#b9862a"/><circle cx="24.300" cy="49.300" r="1.500" fill="#f4dc9a"/></svg>`;
  const COSTAS = '<svg viewBox="0 0 50 100" aria-hidden="true" focusable="false"><rect x="5" y="5" width="40" height="90" rx="4" fill="none" stroke="#4b5a80" stroke-width="1.300"/><g transform="translate(25 50)" fill="#4b5a80"><path d="M0-15C5-9 5-5 0 0-5-5-5-9 0-15zM0 15C5 9 5 5 0 0-5 5-5 9 0 15zM-15 0C-9-5-5-5 0 0-5 5-9 5-15 0zM15 0C9-5 5-5 0 0 5 5 9 5 15 0z"/></g></svg>';
  const FALAS = [null,
    { passa: ["Passo.", "Bolas. Passo."], bate: ["Bati!", "E esta é a última!"], dupla: ["Lá vai a dupla."] },
    { passa: ["Passo, filho.", "Não tenho, passo."], bate: ["Já está!", "Acabei as minhas."], dupla: ["Uma dupla a menos."] },
    { passa: ["Passo.", "Hum… passo."], bate: ["Bati. Contem as pintas.", "Era o que eu dizia."], dupla: ["Dupla."] }];

  /* ---------- A linha ----------
     Mede-se em metades de pedra. Da primeira pedra, um braço cresce para a direita e desce quando chega à borda; o outro
     é o simétrico: cresce para a esquerda e sobe. As duplas ficam atravessadas, menos nos cantos. "lim" é a meia largura. */
  function braco(l, x, lim) {
    const s = []; let y = 0, d = 1, canto = false;
    for (const p of l) {
      const dupla = p[0] === p[1], c = dupla && !canto ? 1 : 2;
      if (!canto && (x * d + c > lim - 1) && s.length + x * d > 0) { s.push({ x: x + d * .5, y: y + .5, r: 0 }); x += d; y += 2; d = -d; canto = true; continue; }
      if (dupla && !canto) { s.push({ x: x + d * .5, y, r: 0 }); x += d; } else { s.push({ x: x + d, y, r: d > 0 ? -90 : 90 }); x += 2 * d; }
      canto = false;
    }
    return s;
  }
  /* Posição de cada pedra: centro e rotação, com o primeiro número da linha virado para a esquerda. */
  function dobra(linha, meio, lim) {
    const m = linha[meio], dm = m[0] === m[1], x0 = dm ? .5 : 1, out = [];
    braco(linha.slice(meio + 1), x0, lim).forEach((q, i) => { out[meio + 1 + i] = q; });
    out[meio] = { x: 0, y: 0, r: dm ? 0 : -90 };
    braco(linha.slice(0, meio).reverse(), x0, lim).forEach((q, i) => { out[meio - 1 - i] = { x: -q.x, y: -q.y, r: q.r }; });
    out.forEach((q, i) => { q.r += linha[i][0] <= linha[i][1] ? 0 : 180; });
    return out;
  }
  const caixa = l => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of l) { const h = q.r % 180 ? 1 : .5, v = 1.5 - h; a = Math.min(a, q.x - h); c = Math.max(c, q.x + h); b = Math.min(b, q.y - v); d = Math.max(d, q.y + v); } return [a, b, c, d]; };
  /* A dobra que deixa as pedras maiores e, entre iguais, a mais larga. A de antes mantém-se enquanto servir, para a linha não andar aos saltos. */
  function encaixa(linha, meio, w, h, max, antes) {
    const mede = lim => { const l = dobra(linha, meio, lim), [a, b, c, d] = caixa(l), u = Math.min(max, w / (c - a + .3), h / (d - b + .3)); return { l, lim, u, ox: -(a + c) / 2, oy: -(b + d) / 2 }; };
    let m = null; for (let lim = 4; lim <= 26; lim += .5) { const t = mede(lim); if (!m || t.u > m.u + .01 || lim <= 9 && t.u > m.u - .01) m = t; }
    if (antes) { const t = mede(antes); if (t.u > m.u * .86) return t; } return m;
  }

  /* ---------- A mesa ---------- */
  function monta(c, o) {
    const n = o.n, L = ["", "dir", "topo", "esq"], sitio = p => n === 2 ? p * 2 : p, outros = [...Array(n - 1)].map((_, i) => i + 1);
    const M = el("div", { class: "su-mesa do-mesa", id: "su-mesa" }), $m = q => M.querySelector(q);
    M.innerHTML = `<div class="do-conta" role="group"></div><div class="do-conta" role="group"></div><p class="su-convite" role="status" aria-live="polite"></p><p class="sr su-voz" role="log" aria-live="polite"></p><p class="sr do-pontas"></p><b class="do-monte" hidden></b><button class="btn primary su-dar" type="button" hidden>Dar as pedras</button>`;
    c.board.append(M);
    const barra = document.querySelector("#v-game .topbar"), temp = new Set();
    /* minhas e naLinha: elementos por pedra. area: onde a linha cabe. */
    let j = null, minhas = {}, naLinha = {}, alvos = [], W, H, T, B, pw = 44, area = null, lim = 0, vivo = true, escolhe = null, pegada = "", aVez = -1, gente = [], placar = [0, 0];
    const calmo = () => !motion();
    const esp = ms => new Promise(r => { const k = setTimeout(async () => { temp.delete(k); while (vivo && o.pausa && modal.isOpen) await new Promise(q => setTimeout(q, 200)); r(); }, calmo() ? Math.min(ms, 260) : ms); temp.add(k); });
    function pessoas(l) {
      gente.forEach(d => d && d.remove()); o.gente = l;
      gente = l.map((p, i) => { if (!p || !i) return null; const d = el("div", { class: "su-pessoa su-" + L[sitio(i)] + (p.cls ? " " + p.cls : "") }, p.s + "<span>" + esc(p.n) + "</span><i class=\"do-mao\"></i>"); M.append(d); return d; });
      vez(aVez); maos(); if (W) mede();
    }
    /* Quantas pedras tem cada um, de costas. */
    function maos() { outros.forEach(p => { const d = gente[p] && gente[p].querySelector(".do-mao"); if (d) { const k = j ? j.maos[p].length : 0; if (d.dataset.k !== String(k)) { d.dataset.k = k; d.innerHTML = vezes(k, () => "<u></u>") + (k ? '<span class="sr">' + k + (k === 1 ? " pedra" : " pedras") + "</span>" : ""); } } }); const m = $m(".do-monte"), k = j ? j.monte.length : 0; m.hidden = !k; if (k) m.innerHTML = `<i>${COSTAS}</i><span>${k} no monte</span>`; }

    const baixa = () => H < 500, larga = () => W >= 700;
    /* No telemóvel ao alto, toda a gente em cima e a linha com a largura inteira; nos outros, à volta da mesa. */
    function lugares() {
      if (baixa()) { const x = 32 + (parseFloat(getComputedStyle(barra).paddingLeft) || 16), l = { 1: [W - x, 110], 2: [W / 2, 30], 3: [x, 110] }; if (n === 2) l[1] = l[2]; return l; }
      const x = Math.max(56, W / 2 - 540), y = T + 40, l = larga() ? { 1: [W - x, H * .4], 2: [W / 2, y], 3: [x, H * .4] } : { 1: [W * .84, y + 8], 2: [W / 2, y], 3: [W * .16, y + 8] }; if (n === 2) l[1] = l[2]; return l;
    }
    function filas() { const k = j ? j.maos[0].length : 7, g = baixa() ? 4 : 6, cabe = f => Math.min((W - 20 - (baixa() ? 90 : 0)) / Math.ceil(k / f) - g, baixa() ? (f > 1 ? 24 : 38) : f > 2 ? 34 : larga() ? 54 : 46); let f = 1; while (f < 3 && cabe(f) < (baixa() ? 26 : 36) && cabe(f + 1) > cabe(f)) f++; pw = cabe(f); return { f, g, por: Math.ceil(k / f) }; }
    function mede() {
      W = M.clientWidth; H = M.clientHeight; T = barra.offsetHeight; B = parseFloat(getComputedStyle(M).paddingBottom) || 0; const bx = baixa(), { f, g } = filas();
      M.style.setProperty("--pw", pw + "px"); M.classList.toggle("baixa", bx);
      const topoMao = H - B - (bx ? 8 : 20) - f * pw * 2 - (f - 1) * g, alto = topoMao - (bx ? 38 : 48), l = lugares();
      outros.forEach(i => { if (gente[i]) { gente[i].style.left = l[i][0] + "px"; gente[i].style.top = l[i][1] + "px"; } });
      const lx = 32 + (parseFloat(getComputedStyle(barra).paddingLeft) || 16), ct = M.querySelectorAll(".do-conta"), pos = bx ? [[lx, 194], [W - lx, 194]] : larga() ? [[W / 2 - Math.min(230, W * .28), T + 34], [W / 2 + Math.min(230, W * .28), T + 34]] : n === 2 ? [[W * .16, T + 40], [W * .84, T + 40]] : [[W * .27, T + 158], [W * .73, T + 158]];
      pos.forEach((p, i) => { ct[i].style.left = p[0] + "px"; ct[i].style.top = p[1] + "px"; });
      /* A linha: o espaço que sobra, sem tocar nas pessoas. */
      const lado = bx ? lx + 48 : larga() ? Math.max(118, W / 2 - 470) : 12, cima = bx ? 74 : larga() ? T + 118 : T + (n === 2 ? 148 : 188);
      area = { x: W / 2, w: W - 2 * lado, y: (cima + alto - 10) / 2, h: Math.max(90, alto - 10 - cima) };
      const mt = $m(".do-monte"); mt.style.left = (bx ? lx : larga() ? 70 : W * .84) + "px"; mt.style.top = (bx ? 100 : larga() ? H * .4 : T + 106) + "px";
      M.style.setProperty("--alto", alto + "px"); $m(".su-convite").style.top = alto + "px"; $m(".su-dar").style.top = area.y - 24 + "px"; if (j) arruma();
    }
    const poe = (e, x, y, r, z, u) => { e.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) scale(${u / 50})`; e.style.zIndex = z; };
    function nova(p) { const e = el("button", { class: "do-pedra", type: "button", tabindex: "-1", "aria-hidden": "true" }, COSTAS); e.disabled = true; e.classList.add("costas"); if (p && p !== "?") mostra(e, p); M.append(e); return e; }
    function mostra(e, p) { p = certa(p); if (e.dataset.p === p) return e; e.dataset.p = p; e.classList.remove("costas"); e.innerHTML = face(p); e.setAttribute("aria-label", nome(p)); e.removeAttribute("aria-hidden"); return e; }
    const ordena = () => j.maos[0].sort((a, b) => a === "?" || b === "?" ? 0 : R.dupla(b) - R.dupla(a) || R.pts(b) - R.pts(a));
    /* A tua mão, em filas de pedras de pé. */
    function arruma() {
      const mao = j.maos[0].filter(p => minhas[p]), { f, g, por } = filas(), base = H - B - (baixa() ? 8 : 20); M.style.setProperty("--pw", pw + "px");
      mao.forEach((p, i) => { const q = i / por | 0, k = Math.min(por, mao.length - q * por); poe(minhas[p], W / 2 + (i % por - (k - 1) / 2) * (pw + g), base - pw - (f - 1 - q) * (pw * 2 + g) - (p === pegada ? 12 : 0), 0, 20 + i, pw); });
      linha(); maos();
    }
    /* A linha inteira; com uma pedra na mão que serve dos dois lados, abre também os dois sítios onde pode entrar. */
    function linha() {
      let l = j.linha, meio = j.meio, k = 0; const dois = alvos.length === 2;
      if (dois) { const [e, d] = R.pontas(j), p = pegada, a = p[1] === e ? p : p[1] + p[0], b = p[0] === d ? p : p[1] + p[0]; l = [a, ...l, b]; meio++; k = 1; }
      if (!l.length) return; const m = encaixa(l, meio, area.w, area.h, larga() ? 46 : baixa() ? 30 : 40, lim); if (!dois) lim = m.lim;
      m.l.forEach((q, i) => {
        const x = area.x + (q.x + m.ox) * m.u, y = area.y + (q.y + m.oy) * m.u, u = m.u * .965;
        if (dois && (!i || i === l.length - 1)) { const e = alvos[i ? 1 : 0]; poe(e, x, y, q.r, 40, u); return; }
        const e = naLinha[certa(l[i])]; if (e) poe(e, x, y, q.r, 5 + i - k, u);
      });
      /* O lado que se diz é o que se vê: a linha dobra nas bordas, e a ponta da direita acaba muitas vezes à esquerda. Uma por cima da outra, diz-se em cima e em baixo. */
      if (dois) { const e = m.l[0], d = m.l[l.length - 1], ao = Math.abs(d.x - e.x) >= 1, certo = ao ? d.x > e.x : d.y > e.y; alvos.forEach((a, i) => a.setAttribute("aria-label", "Pôr ao pé do " + NUM[+R.pontas(j)[i]] + ", " + (ao ? ["à esquerda", "à direita"] : ["em cima", "em baixo"])[+(certo === !!i)])); }
    }
    function fala(p, t) { const v = p ? gente[p] : M; if (!v || !t) return; const velha = v.querySelector(":scope > .su-fala"); if (velha) velha.remove(); const f = el("div", { class: "su-fala" + (p ? "" : " minha") }); f.textContent = t; v.append(f); setTimeout(() => f.remove(), p ? 1900 : 1500); }
    /* As personagens falam à maneira delas; os amigos só dizem que passam. */
    const diz = (p, q, t) => { const k = p ? MS.GENTE.indexOf(o.gente[p]) : -1; fala(p, k > 0 ? acaso(FALAS[k][q]) : t); };
    const convite = t => { const e = $m(".su-convite"); if (e.textContent !== t) e.textContent = t; }, voz = t => { $m(".su-voz").textContent = t; };
    function conta(pl) {
      if (pl) placar = pl;
      M.querySelectorAll(".do-conta").forEach((d, k) => { d.setAttribute("aria-label", o.lados[k] + ": " + placar[k] + " pontos em " + R.ATE); d.innerHTML = `<span>${o.lados[k]}</span><b>${placar[k]}</b><i><u style="width:${Math.min(100, placar[k] / R.ATE * 100)}%"></u></i>`; });
    }
    const vez = p => { aVez = p; gente.forEach((d, i) => d && d.classList.toggle("vez", i === p)); };
    const limpa = () => { M.querySelectorAll(".do-pedra,.do-abertas").forEach(e => e.remove()); minhas = {}; naLinha = {}; alvos = []; pegada = ""; lim = 0; };
    const dizPontas = () => { const e = R.pontas(j); $m(".do-pontas").textContent = e ? "Pontas: " + NUM[+e[0]] + " e " + NUM[+e[1]] + "." : ""; };
    /* Põe a mesa como está em "jj", sem animar. */
    function repoe(jj) {
      j = jj; limpa(); ordena(); M.classList.add("su-parada"); j.maos[0].forEach(p => { minhas[p] = nova(p); }); j.linha.forEach(p => { naLinha[certa(p)] = nova(p); }); dizPontas(); conta(); mede(); if (j.fim) abre(j);
      void M.offsetWidth; requestAnimationFrame(() => M.classList.remove("su-parada"));
    }
    /* Baralhar na mesa, de costas, e tirar cada um as suas. */
    async function distribui(jj) {
      $m(".su-dar").hidden = true; j = null; limpa(); conta(); convite(""); maos(); j = jj; ordena(); const t = [...Array(28)].map(() => nova()); mede();
      const espalha = () => t.forEach((e, i) => { const a = i * 2.4 + Math.random(), q = Math.sqrt((i + 1) / 28); poe(e, area.x + Math.cos(a) * q * Math.min(area.w * .38, 210), area.y + Math.sin(a) * q * Math.min(area.h * .4, 160), Math.random() * 360 | 0, 5 + (Math.random() * 20 | 0), Math.min(34, pw * .8)); });
      outros.forEach(p => { const d = gente[p] && gente[p].querySelector(".do-mao"); if (d) { d.innerHTML = ""; d.dataset.k = ""; } }); $m(".do-monte").hidden = true;
      if (!calmo()) { for (let k = 0; k < 3; k++) { espalha(); sound.pedra(.35); temp.add(setTimeout(() => sound.pedra(.25), 130)); await esp(k ? 330 : 60); if (!vivo) return; } }
      const l = lugares(); j.maos.forEach((m, p) => m.forEach((x, i) => { const e = t.pop(); if (!p) { minhas[x] = e; return; } poe(e, l[p][0], l[p][1] + 30, 0, 6, 8); e.style.opacity = 0; setTimeout(() => e.remove(), 500); }));
      t.forEach(e => { const m = $m(".do-monte"); poe(e, parseFloat(m.style.left), parseFloat(m.style.top), 0, 4, 12); e.style.opacity = 0; setTimeout(() => e.remove(), 500); });
      arruma(); await esp(480); if (!vivo) return; j.maos[0].forEach(x => mostra(minhas[x], x)); sound.pedra(.3); dizPontas();
      convite(j.quemDa ? "Sai " + o.gente[j.quemDa].n + (j.saida ? " com o " + nome(j.saida) + "." : ".") : j.saida ? "Sais tu com o " + nome(j.saida) + "." : "Sais tu."); await esp(1100);
    }
    const larga2 = () => { alvos.forEach(e => e.remove()); alvos = []; if (pegada && minhas[pegada]) minhas[pegada].setAttribute("aria-pressed", "false"); pegada = ""; };
    /* Espera que escolhas a jogada. "desiste" (opcional) é uma promessa que interrompe a espera e devolve null. */
    async function pede(desiste) {
      vez(0); const f = R.forcada(j);
      if (f) { convite(f === "+" ? "Não tens pedra que sirva. Vais ao monte." : "Não tens pedra que sirva. Passas."); await esp(f === "+" ? 700 : 1300); convite(""); return vivo ? f : null; }
      const l = R.jogadas(j), e = R.pontas(j), igual = e && e[0] === e[1]; convite(j.saida ? "Sais tu com o " + nome(j.saida) + "." : e ? "É a tua vez." : "Sais tu, com a pedra que quiseres.");
      const espera = new Promise(r => { escolhe = r; });
      j.maos[0].forEach(p => {
        const b = minhas[p], q = l.filter(x => x.slice(0, 2) === p); b.disabled = !q.length; b.tabIndex = q.length ? 0 : -1; b.classList.toggle("nao", !q.length); if (!q.length) return;
        b.onclick = () => {
          if (!escolhe) return; const era = pegada; larga2(); if (era === p) { arruma(); convite("É a tua vez."); return; }
          if (q.length === 1 || igual) return escolhe(igual && j.meio < j.linha.length / 2 ? q[0] : q[q.length - 1]);
          /* Serve dos dois lados: mostra os dois sítios. */
          pegada = p; b.setAttribute("aria-pressed", "true"); sound.tap(); convite("De que lado?");
          alvos = ["E", "D"].map((x, i) => { const a = el("button", { class: "do-alvo", type: "button" }); a.onclick = () => escolhe && escolhe(p + x); M.append(a); return a; }); arruma();
        };
      });
      const x = await Promise.race([espera, desiste || new Promise(() => {})]) || null; escolhe = null; if (!vivo) return null; larga2();
      j.maos[0].forEach(p => { const b = minhas[p]; if (b) { b.disabled = true; b.tabIndex = -1; b.classList.remove("nao"); b.onclick = null; b.removeAttribute("aria-pressed"); } });
      if (x) vibrate(8); else arruma(); convite(""); return x;
    }
    /* Uma jogada de quem tem a vez: pôr uma pedra, ir ao monte ou passar. */
    async function jogada(c, gravar) {
      const p = R.vez(j), quem = p ? o.gente[p].n : "Tu";
      if (c === "-") { R.joga(j, c); if (gravar) gravar(); diz(p, "passa", "Passo."); voz(quem + (p ? " passou." : " passaste.")); sound.tap(); await esp(650); return; }
      if (c === "+") {
        const ja = j.monte.length; R.joga(j, c); if (gravar) gravar(); sound.pedra(.3); if (p) { voz(quem + " foi ao monte."); maos(); await esp(380); return; }
        /* Com amigos, a pedra que tiraste só o servidor a diz ("saber"). */
        let x = j.maos[0][j.maos[0].length - 1]; if (x === "?") { x = await o.saber(ja); if (!vivo || !x) return; j.maos[0].splice(j.maos[0].indexOf("?"), 1, x); }
        const m = $m(".do-monte"), e = nova(); e.style.transition = "none"; poe(e, parseFloat(m.style.left), parseFloat(m.style.top), 0, 30, 22); void e.offsetWidth; e.style.transition = ""; minhas[x] = e; ordena(); mede(); voz("Tiraste " + nome(x) + "."); await esp(260); if (!vivo) return; mostra(e, x); await esp(260); return;
      }
      const x = c.slice(0, 2); let e = minhas[x];
      if (p) { const l = lugares()[p]; e = nova(x); e.style.transition = "none"; poe(e, l[0], l[1] + 24, 0, 45, 14); void e.offsetWidth; e.style.transition = ""; } else delete minhas[x];
      naLinha[x] = e; const r = R.joga(j, c); if (gravar) gravar(); mede(); dizPontas(); voz(quem + (p ? " jogou " : " jogaste ") + nome(x) + ". " + $m(".do-pontas").textContent);
      temp.add(setTimeout(() => sound.pedra(), calmo() ? 0 : 260)); if (r && r.fim.bateu) diz(p, "bate", "Bati!"); else if (p && R.dupla(x) && Math.random() < .3 && MS.GENTE.includes(o.gente[p])) diz(p, "dupla"); await esp(r ? 900 : 420);
    }
    /* Fim da mão: abrem-se as pedras que ficaram e contam-se as pintas de cada um. */
    function abre(jj) {
      M.querySelectorAll(".su-fala").forEach(e => e.remove());
      outros.forEach(p => { if (!gente[p]) return; const d = el("div", { class: "do-abertas" + (jj.maos[p].length ? "" : " vazia"), role: "note", "aria-label": o.gente[p].n + ": " + pintas(jj.fim.somas[p]) }, jj.maos[p].slice().sort().map(x => "<i>" + (x === "?" ? "" : face(certa(x))) + "</i>").join("") + "<b>" + jj.fim.somas[p] + "</b>"); gente[p].append(d); });
      if (jj.maos[0].length) { convite("Ficaste com " + pintas(jj.fim.somas[0]) + "."); }
    }
    async function fecho(jj) { j = jj; vez(-1); convite(""); if (!j.fim.bateu) { convite("Fechado."); voz("O jogo ficou fechado."); await esp(900); if (!vivo) return; } maos(); abre(j); sound.pedra(.4); await esp(1500); }
    function botao(t, f) { const b = $m(".su-dar"); b.hidden = !t; b.textContent = t || ""; b.onclick = f || null; }

    addEventListener("resize", mede); pessoas(o.gente); mede(); conta();
    return {
      M, pessoas, repoe, distribui, pede, jogada, convite, conta, vez, fala, esp, botao, trunfo() {}, mede, fecho, vivo: () => vivo,
      fim() { vivo = false; temp.forEach(clearTimeout); removeEventListener("resize", mede); M.remove(); }
    };
  }

  /* Janela do fim de uma mão. nomes: quem está em cada lugar (o 0 és tu). */
  function resultado(_, n, pts, _v, placar, extra, acoes, j, nomes) {
    const f = j.fim, nos = f.ganha === 0, um = n === 2, partida = Math.max(...placar) >= R.ATE, ganhei = placar[0] >= R.ATE, v = Math.max(...pts);
    if (partida && ganhei) { sound.win(); Sala.fx.confetti(); } else if (nos) sound.line();
    const quem = f.quem ? nomes[f.quem] + " bateu" : "Bateste", linhas = [["Placar", (um ? "tu " : "nós ") + placar[0] + (um ? ", adversário " : ", eles ") + placar[1]], ...f.somas.map((s, i) => [i ? esc(nomes[i]) : "Tu", s ? pintas(s) : "sem pedras"]), ...extra];
    modal.open({
      title: partida ? ganhei ? "A partida é " + (um ? "tua" : "nossa") : um ? "Perdeste a partida" : "A partida é deles" : f.ganha < 0 ? "Fechado e empatado" : nos ? um ? "Ganhaste a mão" : "Ganhámos a mão" : um ? "Perdeste a mão" : "Ganharam eles",
      body: '<div class="result"><div class="big">' + (v ? "+" : "") + v + "<small>" + (v === 1 ? "ponto" : "pontos") + "</small></div><p>" + (f.bateu ? esc(quem) + "." : f.ganha < 0 ? "Ninguém podia jogar, e as pintas são as mesmas dos dois lados. Ninguém marca." : "O jogo ficou fechado: ganha quem tem menos pintas.") + '</p><div class="breakdown">' + linhas.map(x => "<div><span>" + x[0] + "</span><span>" + x[1] + "</span></div>").join("") + "</div></div>",
      actions: acoes(partida)
    });
  }
  Sala.mesaDomino = { monta, resultado, face, dobra, caixa };
})();
