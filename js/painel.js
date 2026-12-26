/* Sala de Espera — painel de azulejos (Fase A).
   Cada dia tem um azulejo próprio, desenhado a partir da data. Cada jogo do desafio do dia pinta uma parte:
   Palavras o centro, Solitário as folhas, Sudoku as margens, Minas os cantos e Concelhos o anel. Vitória leva ocre.
   Os azulejos do mesmo mês partilham motivos, para o painel ligar como uma parede a sério. */
(function () {
  "use strict";
  const { store, daily, rng, el, esc, gameById, modal, ui } = Sala;
  const PARTES = ["minas", "sudoku", "soli", "palavras"]; /* ordem de pintura */
  const TODAS = ["concelho", ...PARTES], ANEL = SalaLogica.concelho.INICIO; /* os Concelhos entraram nesse dia: antes, bastavam quatro para o azulejo ficar completo */
  const AZUL = "#1E4FA3", CLARO = "#8DADE0", AGUADA = "#CBDCF5", OCRE = "#E0A526", VIDRADO = "#FBFCFE";
  const p2 = n => String(n).padStart(2, "0");
  const data = (a, m, d) => a + "-" + p2(m) + "-" + p2(d);

  /* ---------- Dados: { "AAAA-MM-DD": { jogo: 1 jogado | 2 ganho } } ---------- */
  let D = null;
  const dados = () => D || (D = store.get("painel", {}));
  function marca(ds, jogo, ganhou) {
    if (!/^\d{4}-\d\d-\d\d$/.test(ds || "") || !TODAS.includes(jogo)) return false;
    const x = dados()[ds] || (dados()[ds] = {}), v = ganhou ? 2 : 1;
    if ((x[jogo] || 0) >= v) return false;
    x[jogo] = v; return true;
  }
  /* Junta o que os jogos têm guardado: resultado de hoje, o último dia de cada jogo e os melhores dias do ranking. */
  function recolher() {
    let mudou = false;
    const ult = store.get("daily", {});
    for (const g in ult) if (ult[g]) mudou = marca(ult[g].date, g, ult[g].won) || mudou;
    const pal = gameById("palavras"), r = pal && pal.dailyResult && pal.dailyResult();
    if (r) mudou = marca(r.date, "palavras", r.won) || mudou;
    if (!store.get("painelAntigo", false)) {
      const rk = store.get("rank", {});
      PARTES.forEach(g => (rk[g + ":dia"] || []).forEach(e => { mudou = marca(e.extra && e.extra.day, g, true) || mudou; }));
      store.set("painelAntigo", true);
    }
    if (mudou) store.set("painel", D);
    return mudou;
  }
  /* O resultado guarda-se logo que o jogo acaba, sem depender de se voltar ao menu. */
  const guardar = daily.save;
  daily.save = (g, r) => { guardar(g, r); if (r && marca(r.date, g, r.won)) store.set("painel", D); };
  const dia = ds => dados()[ds] || null;
  const partes = ds => { const x = dia(ds); return x ? TODAS.filter(g => x[g]).length : 0; };
  const completo = ds => { const x = dia(ds); return !!x && (ds < ANEL ? PARTES : TODAS).every(g => x[g]); };

  /* ---------- Motivos ----------
     Tudo num azulejo de 100 × 100, com o centro em 0,0. Cada motivo desenha um quarto e repete-se quatro vezes. */
  const volta = (x, f) => { for (let k = 0; k < 4; k++) { x.save(); x.rotate(k * Math.PI / 2); f(k); x.restore(); } };
  const cheio = (x, c, f) => { x.beginPath(); f(); x.fillStyle = c; x.fill(); };
  const traco = (x, c, w, f) => { x.beginPath(); f(); x.strokeStyle = c; x.lineWidth = w; x.stroke(); };
  const folha = (x, a, b, w) => { x.moveTo(a, 0); x.quadraticCurveTo((a + b) / 2, -w, b, 0); x.quadraticCurveTo((a + b) / 2, w, a, 0); };
  /* O anel passa por baixo dos outros motivos, à volta do centro. */
  const anel = (x, o) => { traco(x, o ? OCRE : AZUL, 2.6, () => x.arc(0, 0, 24.5, 0, 7)); for (let k = 0; k < 12; k++) cheio(x, k % 3 ? CLARO : o ? OCRE : AZUL, () => x.arc(Math.cos(k * Math.PI / 6) * 24.5, Math.sin(k * Math.PI / 6) * 24.5, k % 3 ? 2 : 3.6, 0, 7)); };
  const MOTIVO = {
    minas: [
      (x, o) => volta(x, () => { cheio(x, AGUADA, () => { x.moveTo(50, 50); x.arc(50, 50, 31, Math.PI, 1.5 * Math.PI); }); traco(x, AZUL, 4.5, () => x.arc(50, 50, 31, Math.PI, 1.5 * Math.PI)); cheio(x, o ? OCRE : CLARO, () => { x.moveTo(50, 50); x.arc(50, 50, 19, Math.PI, 1.5 * Math.PI); }); cheio(x, AZUL, () => { x.moveTo(50, 50); x.arc(50, 50, 9, Math.PI, 1.5 * Math.PI); }); }),
      (x, o) => volta(x, () => { cheio(x, AZUL, () => { x.moveTo(50, 16); x.quadraticCurveTo(42, 42, 16, 50); x.lineTo(50, 50); }); cheio(x, VIDRADO, () => { x.moveTo(50, 27); x.quadraticCurveTo(45, 45, 27, 50); x.lineTo(50, 50); }); cheio(x, o ? OCRE : CLARO, () => { x.moveTo(50, 50); x.arc(50, 50, 14, Math.PI, 1.5 * Math.PI); }); }),
      (x, o) => volta(x, () => { x.save(); x.translate(50, 50); [180, 225, 270].forEach(a => { x.save(); x.rotate(a * Math.PI / 180); cheio(x, AZUL, () => folha(x, 9, 36, 10)); cheio(x, CLARO, () => folha(x, 15, 30, 4)); x.restore(); }); cheio(x, o ? OCRE : AZUL, () => { x.moveTo(0, 0); x.arc(0, 0, 11, Math.PI, 1.5 * Math.PI); }); x.restore(); }),
      (x, o) => volta(x, () => { cheio(x, CLARO, () => { x.moveTo(50, 50); x.arc(50, 50, 34, Math.PI, 1.5 * Math.PI); }); cheio(x, VIDRADO, () => { x.moveTo(50, 50); x.arc(50, 50, 27, Math.PI, 1.5 * Math.PI); }); cheio(x, AZUL, () => { x.moveTo(50, 50); x.arc(50, 50, 21, Math.PI, 1.5 * Math.PI); }); cheio(x, o ? OCRE : VIDRADO, () => { x.moveTo(50, 50); x.arc(50, 50, 10, Math.PI, 1.5 * Math.PI); }); })
    ],
    sudoku: [
      (x, o) => volta(x, () => { cheio(x, AZUL, () => { x.moveTo(50, -14); x.lineTo(35, 0); x.lineTo(50, 14); }); cheio(x, o ? OCRE : VIDRADO, () => { x.moveTo(50, -6); x.lineTo(43, 0); x.lineTo(50, 6); }); }),
      (x, o) => volta(x, () => { cheio(x, AZUL, () => x.arc(50, 0, 14, Math.PI / 2, 1.5 * Math.PI)); cheio(x, VIDRADO, () => x.arc(50, 0, 9.5, Math.PI / 2, 1.5 * Math.PI)); cheio(x, o ? OCRE : CLARO, () => x.arc(50, 0, 6, Math.PI / 2, 1.5 * Math.PI)); }),
      (x, o) => volta(x, () => { [-1, 1].forEach(s => cheio(x, AZUL, () => x.arc(46, s * 7, 6, 0, 7))); cheio(x, AZUL, () => x.arc(37, 0, 6, 0, 7)); cheio(x, o ? OCRE : CLARO, () => x.arc(45, 0, 4.4, 0, 7)); }),
      (x, o) => volta(x, () => { traco(x, AZUL, 3.4, () => { x.moveTo(50, -17); x.quadraticCurveTo(33, 0, 50, 17); }); cheio(x, o ? OCRE : AZUL, () => { x.moveTo(50, -7); x.quadraticCurveTo(42, 0, 50, 7); }); })
    ],
    soli: [
      (x, o) => volta(x, () => { x.rotate(Math.PI / 4); cheio(x, AZUL, () => folha(x, 12, 41, 11)); cheio(x, o ? OCRE : CLARO, () => folha(x, 18, 35, 4.4)); }),
      (x, o) => volta(x, () => { x.rotate(Math.PI / 4); [-1, 1].forEach(s => { x.save(); x.translate(15, 0); x.rotate(s * .42); cheio(x, AZUL, () => folha(x, 0, 24, 7)); x.restore(); }); cheio(x, o ? OCRE : AZUL, () => x.arc(37, 0, 3.6, 0, 7)); }),
      /* espada (naipe), a apontar para o canto */
      (x, o) => volta(x, () => { x.rotate(Math.PI / 4); cheio(x, AZUL, () => { x.moveTo(42, 0); x.bezierCurveTo(33, -5, 26, -15, 20, -8); x.quadraticCurveTo(17, -3, 22, 0); x.quadraticCurveTo(17, 3, 20, 8); x.bezierCurveTo(26, 15, 33, 5, 42, 0); }); cheio(x, AZUL, () => { x.moveTo(24, 0); x.lineTo(13, -4); x.lineTo(13, 4); }); cheio(x, o ? OCRE : CLARO, () => x.arc(29, 0, 3.2, 0, 7)); }),
      (x, o) => volta(x, () => { x.rotate(Math.PI / 4); traco(x, AZUL, 3.4, () => folha(x, 13, 40, 13)); cheio(x, o ? OCRE : AZUL, () => folha(x, 20, 34, 5)); })
    ],
    palavras: [
      (x, o) => { for (let k = 0; k < 8; k++) { x.save(); x.rotate(k * Math.PI / 4); cheio(x, k % 2 ? CLARO : AZUL, () => folha(x, 3, 19, 6)); x.restore(); } cheio(x, o ? OCRE : VIDRADO, () => x.arc(0, 0, 5.4, 0, 7)); },
      (x, o) => { cheio(x, AZUL, () => { for (let k = 0; k < 16; k++) { const r = k % 2 ? 9 : 19, a = k * Math.PI / 8; x[k ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } }); cheio(x, o ? OCRE : CLARO, () => x.arc(0, 0, 6, 0, 7)); },
      (x, o) => { volta(x, () => cheio(x, AZUL, () => x.arc(9.5, 0, 8.6, 0, 7))); volta(x, () => cheio(x, AGUADA, () => x.arc(10, 0, 4, 0, 7))); cheio(x, o ? OCRE : AZUL, () => x.arc(0, 0, 5.6, 0, 7)); },
      (x, o) => { cheio(x, AZUL, () => x.arc(0, 0, 17, 0, 7)); cheio(x, VIDRADO, () => x.arc(0, 0, 12.5, 0, 7)); volta(x, () => cheio(x, AZUL, () => folha(x, 1, 12, 5))); cheio(x, o ? OCRE : CLARO, () => x.arc(0, 0, 4, 0, 7)); }
    ]
  };
  /* Dois motivos por parte e por mês, alternados em xadrez conforme o lugar no calendário. */
  const meses = {};
  function motivos(ds) {
    const [a, m, d] = ds.split("-").map(Number), k = a + "-" + m;
    const M = meses[k] || (meses[k] = (() => { const r = rng("sala-de-espera:painel:" + k), o = {}; PARTES.forEach(p => { const i = Math.floor(r() * 4), j = (i + 1 + Math.floor(r() * 3)) % 4; o[p] = [i, j]; }); return o; })());
    const lugar = d - 1 + coluna1(a, m), par = (lugar % 7 + Math.floor(lugar / 7)) % 2, o = {};
    PARTES.forEach((p, i) => { o[p] = M[p][i % 2 ? par : 0]; });
    return o;
  }
  const coluna1 = (a, m) => (new Date(a, m - 1, 1).getDay() + 6) % 7; /* semana a começar à segunda */
  const diasDe = (a, m) => new Date(a, m, 0).getDate();

  /* Só o contorno do motivo do centro, em castanho: pinta-se à parte e aproveita-se a silhueta. */
  const riscos = new Map();
  function risco(c, E) {
    let q = riscos.get(E);
    if (!q) { q = document.createElement("canvas"); q.width = q.height = 200; const x = q.getContext("2d"), f = document.createElement("canvas"); f.width = f.height = 200; const y = f.getContext("2d"); y.translate(100, 100); y.scale(2, 2); E.palavras(y, false, true);
      for (let k = 0; k < 12; k++) x.drawImage(f, Math.cos(k * Math.PI / 6) * 4.4, Math.sin(k * Math.PI / 6) * 4.4); x.globalCompositeOperation = "destination-out"; x.drawImage(f, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = "#5E4230"; x.fillRect(0, 0, 200, 200); riscos.set(E, q); }
    c.globalAlpha = .85; c.drawImage(q, -50, -50, 100, 100); c.globalAlpha = 1;
  }
  /* Desenha o azulejo do dia em x,y com lado s. "estado" troca o que está guardado (para testes e animações). */
  function azulejo(c, x, y, s, ds, estado) {
    const st = estado || dia(ds) || {}, M = motivos(ds), E = Sala.natal ? Sala.natal.especial(ds) : null, hoje = ds === daily.today(), n = TODAS.filter(p => st[p]).length;
    c.save(); c.beginPath(); c.rect(x, y, s, s); c.clip(); c.translate(x + s / 2, y + s / 2); c.scale(s / 100, s / 100);
    if (!n) {
      /* Por assentar: reboco com o risco do azulejo. */
      c.fillStyle = "#D9D3C7"; c.fillRect(-50, -50, 100, 100);
      const r = rng("reboco:" + ds); c.globalAlpha = .35;
      for (let k = 0; k < 9; k++) { c.fillStyle = k % 2 ? "#C6BEAF" : "#E8E3DA"; c.beginPath(); c.ellipse(r() * 100 - 50, r() * 100 - 50, 6 + r() * 16, 2 + r() * 3, r() * 3, 0, 7); c.fill(); }
      c.globalAlpha = 1; c.strokeStyle = "#BDB5A6"; c.lineWidth = 1.5; c.strokeRect(-49, -49, 98, 98);
      /* Datas especiais (js/natal.js): vê-se já o risco a carvão do que lá vai nascer. */
      if (E && !hoje && ds > daily.today()) risco(c, E);
    } else {
      const t = rng("vidrado:" + ds)();
      c.fillStyle = ["#FBFCFE", "#F6F9FD", "#F9FAF8"][Math.floor(t * 3)]; c.fillRect(-50, -50, 100, 100);
      if (st.concelho) anel(c, st.concelho === 2);
      PARTES.forEach(p => { if (st[p]) (E ? E[p] : MOTIVO[p][M[p]])(c, st[p] === 2); });
      c.strokeStyle = "rgba(20,33,61,.22)"; c.lineWidth = 1.6; c.strokeRect(-50, -50, 100, 100);
    }
    if (hoje && n < TODAS.length) {
      c.strokeStyle = n ? OCRE : "#C98A10"; c.lineWidth = 5; c.strokeRect(-46, -46, 92, 92);
      if (!n) { c.fillStyle = "#14213D"; c.font = '900 44px Jost,"Segoe UI",sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(+ds.slice(8)), 0, 3); }
    }
    c.restore();
  }
  /* Azulejo liso, para os lugares da parede que não são dias do mês. */
  function liso(c, x, y, s, k) {
    c.fillStyle = k % 3 ? "#EFF3F9" : "#F4F7FB"; c.fillRect(x, y, s, s);
    c.strokeStyle = "rgba(20,33,61,.16)"; c.lineWidth = Math.max(1, s * .016); c.strokeRect(x, y, s, s);
  }
  /* Painel de um mês: 7 colunas por 6 linhas. */
  function painel(c, x, y, s, a, m, opts) {
    const c1 = coluna1(a, m), n = diasDe(a, m);
    for (let k = 0; k < 42; k++) {
      const px = x + (k % 7) * s, py = y + Math.floor(k / 7) * s, d = k - c1 + 1;
      if (d < 1 || d > n) liso(c, px, py, s, k); else if (!(opts && opts.salta === data(a, m, d))) azulejo(c, px, py, s, data(a, m, d)); else azulejo(c, px, py, s, data(a, m, d), opts.estado || {});
    }
  }

  /* ---------- Janela do painel ---------- */
  const NOMES = { palavras: "Palavras, o centro", soli: "Solitário, as folhas", sudoku: "Sudoku, as margens", minas: "Minas, os cantos", concelho: "Concelhos, o anel" };
  const nomeMes = (a, m) => new Date(a, m - 1, 1).toLocaleDateString("pt-PT", { month: "long", year: "numeric" }).replace(/^./, c => c.toUpperCase());
  function contas(a, m) { let dias = 0, cheios = 0; for (let d = 1; d <= diasDe(a, m); d++) { const ds = data(a, m, d); if (partes(ds)) dias++; if (completo(ds)) cheios++; } return { dias, cheios }; }
  const resumo = r => !r.dias ? "Ainda sem azulejos." : r.dias + (r.dias === 1 ? " azulejo assente" : " azulejos assentes") + (r.cheios ? ", " + r.cheios + (r.cheios === 1 ? " completo" : " completos") : "") + ".";
  function abrir() {
    recolher();
    const hoje = daily.today().split("-").map(Number);
    let a = hoje[0], m = hoje[1];
    const chaves = Object.keys(dados()).sort(), pri = chaves[0] ? chaves[0].slice(0, 7) : daily.today().slice(0, 7);
    const box = el("div", { class: "pn" });
    const nav = el("div", { class: "pn-nav" }), ant = el("button", { class: "icon-btn", type: "button", "aria-label": "Mês anterior" }, '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'), seg = el("button", { class: "icon-btn", type: "button", "aria-label": "Mês seguinte" }, '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>'), tit = el("h4", { "aria-live": "polite" });
    nav.append(ant, tit, seg);
    const cv = el("canvas", { class: "pn-cv", width: 980, height: 840, role: "img" }), info = el("p", { class: "pn-info" });
    const leg = el("ul", { class: "pn-leg" });
    ["palavras", "concelho", "soli", "sudoku", "minas"].forEach(g => {
      const li = el("li"), mini = el("canvas", { width: 88, height: 88, "aria-hidden": "true" });
      li.append(mini, el("span", {}, esc(NOMES[g]))); leg.appendChild(li);
      li._g = g; li._c = mini;
    });
    const nota = el("p", { class: "pn-nota" }, "Cada jogo do desafio do dia pinta uma parte do azulejo. Se ganhares, leva ocre.");
    box.append(nav, cv, info, leg, nota);
    function desenha() {
      const ym = a + "-" + p2(m), r = contas(a, m);
      tit.textContent = nomeMes(a, m);
      const c = cv.getContext("2d"); c.clearRect(0, 0, 980, 840); painel(c, 0, 0, 140, a, m);
      info.textContent = resumo(r); cv.setAttribute("aria-label", "Painel de " + nomeMes(a, m) + ". " + resumo(r));
      ant.disabled = ym <= pri; seg.disabled = ym >= daily.today().slice(0, 7);
      const ref = data(a, m, 15);
      leg.querySelectorAll("li").forEach(li => azulejo(li._c.getContext("2d"), 0, 0, 88, ref, { [li._g]: 2 }));
    }
    ant.onclick = () => { if (--m < 1) { m = 12; a--; } desenha(); };
    seg.onclick = () => { if (++m > 12) { m = 1; a++; } desenha(); };
    /* Tocar num dia diz o que falta ou o que se fez. */
    cv.onclick = e => {
      const b = cv.getBoundingClientRect(), k = Math.floor((e.clientX - b.left) / b.width * 7) + 7 * Math.floor((e.clientY - b.top) / b.height * 6), d = k - coluna1(a, m) + 1;
      if (d < 1 || d > diasDe(a, m)) return;
      const ds = data(a, m, d), st = dia(ds), feitos = st ? ["concelho", "palavras", "sudoku", "minas", "soli"].filter(g => st[g]).map(g => gameById(g).name + (st[g] === 2 ? " (ganho)" : "")) : [];
      info.textContent = daily.long(ds).replace(/^./, c => c.toUpperCase()) + ": " + (feitos.length ? feitos.join(", ") + "." : ds > daily.today() ? "ainda por chegar." : ds === daily.today() ? "por jogar." : "sem azulejo.") + (Sala.natal && Sala.natal.especial(ds) ? " Azulejo especial: " + Sala.natal.especial(ds).nome + "." : "");
    };
    desenha();
    modal.open({ title: "O teu painel", body: box, actions: [{ label: "Partilhar painel", close: false, onClick: () => partilhar(a, m) }, { label: "Fechar", primary: true }] });
  }
  async function partilhar(a, m) {
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const x = c.getContext("2d");
    try { await Promise.race([document.fonts.load("900 60px Jost"), new Promise(r => setTimeout(r, 900))]); } catch (e) {}
    x.fillStyle = "#14213D"; x.fillRect(0, 0, 1080, 1350);
    const s = 138, px = (1080 - 7 * s) / 2, py = 236;
    x.fillStyle = "#EEF2F8"; x.font = "900 76px Jost,sans-serif"; x.fillText(nomeMes(a, m), px, 118);
    x.fillStyle = "#A9B4C8"; x.font = "400 36px Jost,sans-serif"; x.fillText(resumo(contas(a, m)), px, 178);
    x.fillStyle = OCRE; x.fillRect(px - 10, py - 10, 7 * s + 20, 6 * s + 20);
    painel(x, px, py, s, a, m);
    x.fillStyle = "#EEF2F8"; x.font = "900 44px Jost,sans-serif"; x.fillText("Sala de Espera", px, 1196);
    x.fillStyle = "#8DB3F2"; x.font = "500 34px Jost,sans-serif"; x.fillText(Sala.SITE.replace(/^https:\/\//, "").replace(/\/$/, ""), px, 1248);
    const blob = new Promise(r => { try { c.toBlob(r, "image/png"); } catch (e) { r(null); } });
    Sala.share({ title: "O meu painel", text: "O meu painel de azulejos de " + nomeMes(a, m).toLowerCase() + " na Sala de Espera. " + resumo(contas(a, m)) + "\n" + Sala.SITE }, blob);
  }

  Sala.painel = { esquece() { D = null; }, recolher, dia, partes, azulejo, painel, liso, abrir, coluna1, diasDe, data, PARTES, TODAS, completo, contas, resumo, nomeMes, marca };
})();
