/* Sala de Espera — a vitrina: uma peça por jogo, que passa de bronze a prata, a ouro e a azulejo (desenhos em js/pecas.js).
   Quase tudo se tira do que os jogos já guardam (estatísticas, ranking, medalhas, Passaporte, estrelas), por isso conta também
   o que se fez antes de haver vitrina. Uma peça ganha não se perde, mesmo que o resultado saia do top 10.
   Guarda em sde:trofeus { v: { peça: [dia em que chegou a cada nível, "" se foi antes da vitrina] }, visto: { peça: nível }, du: [duelos com amigos ganhos],
   ep: { mês: lugar em que acabou a época com amigos (js/epoca.js) } }. */
(function () {
  "use strict";
  const { $, el, esc, fmtNum, store, sound, vibrate, toast, modal, daily, painel, pecas, gameById, motion } = Sala;
  const { NIVEIS } = pecas, num = v => Number.isFinite(+v) && +v > 0 ? +v : 0, obj = v => v && typeof v === "object" ? v : {};

  /* ---------- O que está guardado, lido uma vez por contagem ---------- */
  function le(T) {
    const st = obj(store.get("stats", {})), rk = obj(store.get("rank", {}));
    const lista = (g, d) => (Array.isArray(rk[g + ":" + d]) ? rk[g + ":" + d] : []).map(obj);
    /* O ranking é mais antigo do que as estatísticas: vale o maior dos dois. */
    const ganhos = (g, ...ds) => ds.reduce((s, d) => s + Math.max(num(obj(obj(st[g])[d]).won), d === "*" ? 0 : lista(g, d).filter(e => e.score > 0).length), 0);
    const extra = (g, campo) => Math.max(0, ...Object.keys(rk).filter(k => k.startsWith(g + ":")).flatMap(k => lista(g, k.slice(g.length + 1))).map(e => num(obj(e.extra)[campo])));
    /* A melhor medalha, seja em que pista for. */
    const medalha = l => Math.max(0, ...l.map(q => NIVEIS.indexOf(obj(q).medalha || "-")));
    const bo = obj(store.get("bolide", {})), ra = obj(store.get("rali", {})), og = obj(store.get("onda", {})), fu = obj(obj(store.get("fuga", {})).n), na = obj(store.get("nata", {})), du = obj(obj(store.get("duelos", {})).rivals), pn = obj(store.get("painel", {})), dv = obj(store.get("divida", {}));
    return {
      ganhos, extra, na, T,
      partidas: g => num(obj(obj(st[g])["*"]).won),
      bolide: medalha([bo, ...Object.values(obj(bo.pistas))]), rali: medalha(Object.values(obj(ra.trocos))), onda: medalha(Object.values(obj(og.ondas))),
      campeonato: Math.max(0, ...["facil", "medio", "dificil", "extremo"].map((n, k) => obj(bo.tacas)[n] === 1 ? k + 1 : 0)), /* o nível mais difícil em que se ganhou o título (js/logic/campeonato.js) */
      entregas: num(dv.aberto), ruas: Object.keys(obj(dv.ruas)).length,
      estrelas: Object.values(fu).reduce((s, q) => s + (Array.isArray(obj(q).e) ? q.e.slice(0, 3).filter(Boolean).length : 0), 0),
      bancas: lista("casino", "banca").length, concelhos: Sala.passaporte.conta(),
      dias: Object.keys(pn).filter(ds => pn[ds] && painel.completo(ds)).length,
      duelos: Object.values(du).reduce((s, x) => s + num(obj(x).w), 0) + T.du.length,
      epocas: Object.values(T.ep)
    };
  }

  /* ---------- As peças, prateleira a prateleira ----------
     metas: [o que se pede, quanto, como se conta]; a posição é o nível. Chegar a uma dá também as de baixo. */
  const conta = (f, l) => l.map(([t, n]) => [t, n, f]), partidas = id => conta(c => c.partidas(id), [["Ganhar uma partida", 1], ["Ganhar 5 partidas", 5], ["Ganhar 20 partidas", 20], ["Ganhar 50 partidas", 50]]);
  const ate = (id, l) => l.map((t, k) => [t, 1, c => c[id] > k ? 1 : 0]), medalhas = (id, onde) => ate(id, ["Medalha de bronze " + onde, "Medalha de prata", "Medalha de ouro", "Medalha de azulejo"]);
  const todos = k => c => PECAS.filter(p => p.conta).filter(p => nivel(c.T, p.id) >= k).length;
  const TODOS_SUDOKU = ["beginner", "easy", "medium", "hard", "evil", "dia"], TODOS_MINAS = ["beginner", "easy", "medium", "hard", "extreme", "dia"];
  const JOGOS = 16; /* quantas peças têm "conta" */
  const PECAS = [
    { id: "dia", nome: "Desafio do dia", metas: conta(c => c.dias, [["Completar o azulejo de um dia", 1], ["Completar 7 azulejos", 7], ["Completar 30 azulejos", 30], ["Completar 100 azulejos", 100]]) },
    { id: "casa", nome: "Taça da Sala", metas: [["Uma peça de cada jogo", JOGOS, todos(1)], ["Todos os jogos em prata", JOGOS, todos(2)], ["Todos os jogos em ouro", JOGOS, todos(3)], ["Todos os jogos em azulejo", JOGOS, todos(4)]] },
    { id: "duelos", nome: "Duelos", metas: conta(c => c.duelos, [["Ganhar um duelo", 1], ["Ganhar 5 duelos", 5], ["Ganhar 20 duelos", 20], ["Ganhar 50 duelos", 50]]) },
    { id: "epoca", nome: "Época", metas: [["Acabar um mês no pódio", 1, c => c.epocas.filter(p => p <= 3).length]].concat([["Ganhar uma época", 1], ["Ganhar 3 épocas", 3], ["Ganhar 6 épocas", 6]].map(([t, n]) => [t, n, c => c.epocas.filter(p => p === 1).length])) },
    { id: "divida", nome: "Dívida", conta: true, metas: [["Fazer a primeira entrega", 1, c => c.entregas], ["Acabar o primeiro ato", 3, c => c.entregas], ["Passar por 15 ruas de Delães", 15, c => c.ruas], ["Passar pelas 27 ruas", 27, c => c.ruas]] },
    { id: "bolide", nome: "Bólide", conta: true, metas: medalhas("bolide", "num circuito") },
    { id: "campeonato", nome: "Campeonato", metas: ate("campeonato", ["Ganhar o campeonato do Bólide", "Ganhar no Médio", "Ganhar no Difícil", "Ganhar no Extremo"]) },
    { id: "rali", nome: "Rali", conta: true, metas: medalhas("rali", "num troço") },
    { id: "onda", nome: "Onda gigante", conta: true, metas: medalhas("onda", "numa onda") },
    { id: "fuga", nome: "Fuga", conta: true, metas: conta(c => c.estrelas, [["Conseguir uma fuga", 1], ["Juntar 15 estrelas", 15], ["Juntar 35 estrelas", 35], ["Juntar 54 estrelas", 54]]) },
    { id: "sudoku", nome: "Sudoku", conta: true, metas: [["Resolver um Sudoku", 1, c => c.ganhos("sudoku", ...TODOS_SUDOKU)], ["Resolver um Difícil", 1, c => c.ganhos("sudoku", "hard")], ["Resolver um Diabólico", 1, c => c.ganhos("sudoku", "evil")], ["Resolver 10 Diabólicos", 10, c => c.ganhos("sudoku", "evil")]] },
    { id: "concelho", nome: "Concelhos", conta: true, metas: conta(c => c.concelhos, [["Descobrir um concelho", 1], ["Descobrir 30 concelhos", 30], ["Descobrir 150 concelhos", 150], ["Descobrir os 308", 308]]) },
    { id: "palavras", nome: "Palavras", conta: true, metas: conta(c => Math.max(c.partidas("palavras"), c.ganhos("palavras", "dia") + c.ganhos("palavras", "livre")), [["Acertar numa palavra", 1], ["Acertar em 10 palavras", 10], ["Acertar em 40 palavras", 40], ["Acertar em 100 palavras", 100]]) },
    { id: "sueca", nome: "Sueca", conta: true, metas: partidas("sueca") },
    { id: "bisca", nome: "Bisca", conta: true, metas: partidas("bisca") },
    { id: "domino", nome: "Dominó", conta: true, metas: partidas("domino") },
    { id: "minas", nome: "Minas", conta: true, metas: [["Limpar um campo", 1, c => c.ganhos("minas", ...TODOS_MINAS)], ["Limpar um Difícil", 1, c => c.ganhos("minas", "hard")], ["Limpar um Extremo", 1, c => c.ganhos("minas", "extreme")], ["Limpar 5 Extremos", 5, c => c.ganhos("minas", "extreme")]] },
    { id: "soli", nome: "Solitário", conta: true, metas: conta(c => Math.max(c.partidas("soli"), c.ganhos("soli", "d3")), [["Ganhar um jogo", 1], ["Ganhar 5 jogos", 5], ["Ganhar 20 jogos", 20], ["Ganhar 50 jogos", 50]]) },
    { id: "dobra", nome: "Dobra", conta: true, metas: conta(c => c.extra("dobra", "big"), [["Chegar à peça 256", 256], ["Chegar à peça 1024", 1024], ["Chegar à peça 2048", 2048], ["Chegar à peça 4096", 4096]]) },
    { id: "cobra", nome: "Elétrico", conta: true, metas: conta(c => c.extra("cobra", "len"), [["Levar 10 carruagens", 10], ["Levar 25 carruagens", 25], ["Levar 50 carruagens", 50], ["Levar 80 carruagens", 80]]) },
    { id: "nata", nome: "Pastel de Nata", conta: true, metas: [["Fazer 1000 pastéis", 1000, c => num(c.na.all)], ["Fazer um milhão de pastéis", 1e6, c => num(c.na.all)], ["Fundar um novo convento", 1, c => num(c.na.founded)], ["Ter 10 receitas do convento", 10, c => num(c.na.rec)]] },
    /* Uma peça só e sem níveis, fora da conta da Taça: na vitrina não se ganha nada por insistir no casino. */
    { id: "casino", nome: "Casino", unica: true, metas: [["Fechar uma banca", 1, c => c.bancas]] }
  ];
  const peca = id => PECAS.find(p => p.id === id);
  const cor = (p, n) => p.unica && n ? 3 : n, nomeNivel = (p, n) => !n ? "Por ganhar" : p.unica ? "Peça única" : NIVEIS[n];

  /* ---------- Guardar ---------- */
  function guardado() {
    const g = obj(store.get("trofeus", null)), v = {}, visto = {};
    PECAS.forEach(p => {
      const l = obj(g.v)[p.id]; if (Array.isArray(l) && l.length) v[p.id] = l.slice(0, p.metas.length).map(d => /^\d{4}-\d\d-\d\d$/.test(d) ? d : "");
      visto[p.id] = Math.min(p.metas.length, Math.floor(num(obj(g.visto)[p.id])));
    });
    return { v, visto, du: (Array.isArray(g.du) ? g.du : []).filter(Number.isInteger), ep: Object.fromEntries(Object.entries(obj(g.ep)).filter(([m, p]) => /^\d{4}-\d\d$/.test(m) && Number.isInteger(p) && p > 0)), novo: !g.v };
  }
  const nivel = (T, id) => (T.v[id] || []).length;
  const guarda = T => store.set("trofeus", { v: T.v, visto: T.visto, du: T.du, ep: T.ep });
  const porOrdem = () => PECAS.filter(p => p.id !== "casa").concat(peca("casa")); /* a Taça conta as outras: fica para o fim */

  /* Compara com o que se fez entretanto e guarda o que for novo. Devolve [{ p, n }], uma entrada por peça que subiu. */
  let aCair = new Set();
  function recolhe() {
    const T = guardado(), hoje = T.novo ? "" : daily.today(), novas = []; let mudou = T.novo;
    /* Os duelos com amigos saem da lista do servidor ao fim de 90 dias: guarda-se o número dos ganhos. */
    (Array.isArray(obj(store.get("amigos", null)).duelos) ? store.get("amigos").duelos : []).forEach(x => { if (x && x.r > 0 && Number.isInteger(x.id) && !T.du.includes(x.id)) { T.du.push(x.id); mudou = true; } });
    /* O mesmo com as épocas: o servidor só tem os últimos meses. Vale o melhor lugar que se viu de cada mês. */
    const ep = Sala.epoca ? Sala.epoca.lugares() : {}; for (const m in ep) if (!(T.ep[m] <= ep[m])) { T.ep[m] = ep[m]; mudou = true; }
    const c = le(T);
    porOrdem().forEach(p => {
      let n = p.metas.length; while (n && !(p.metas[n - 1][2](c) >= p.metas[n - 1][1])) n--;
      const antes = nivel(T, p.id); if (n <= antes) return;
      T.v[p.id] = (T.v[p.id] || []).concat(Array(n - antes).fill(hoje)); novas.push({ p, n }); mudou = true; if (!T.novo) aCair.add(p.id);
    });
    if (mudou) guarda(T);
    novas.primeira = T.novo; return novas;
  }
  const frase = ({ p, n }) => p.nome + (p.unica ? "" : " em " + NIVEIS[n].toLowerCase());

  /* ---------- No menu: a vitrina pendurada na parede ---------- */
  function menu() {
    const b = $("m-vitrina"); if (!b) return;
    const novas = recolhe(), T = guardado(), tem = PECAS.filter(p => nivel(T, p.id)).length, porVer = PECAS.filter(p => nivel(T, p.id) > T.visto[p.id]);
    /* À frente as que ainda não se viram, depois as mais valiosas; as que faltam ficam em sombra. */
    const l = PECAS.slice().sort((x, y) => porVer.includes(y) - porVer.includes(x) || cor(y, nivel(T, y.id)) - cor(x, nivel(T, x.id)));
    b.setAttribute("aria-label", "A tua vitrina, " + tem + " de " + PECAS.length + " peças" + (porVer.length ? ", " + porVer.length + (porVer.length === 1 ? " nova" : " novas") : ""));
    b.innerHTML = '<span class="vt-topo"><b>A tua vitrina</b>' + (porVer.length ? '<span class="chip yellow">' + porVer.length + (porVer.length === 1 ? " nova" : " novas") + "</span>" : "") + "<small>" + tem + " de " + PECAS.length + " peças</small></span>" +
      '<span class="vt-fila" style="--n:' + l.length + '">' + l.map(p => '<span class="vt-p' + (aCair.has(p.id) ? " cai" : "") + '">' + pecas.svg(p.id, cor(p, nivel(T, p.id))) + "</span>").join("") + "</span>";
    if (aCair.size) { sound.azulejo(); vibrate(20); }
    aCair = new Set();
    if (!novas.length) return;
    toast(novas.primeira ? "A tua vitrina já traz " + novas.length + (novas.length === 1 ? " peça" : " peças") + ", pelo que fizeste até aqui." : novas.length === 1 ? "Na vitrina: " + frase(novas[0]) + "." : novas.length + " peças novas na vitrina.", 4500, true);
  }

  /* ---------- No fim de um jogo (js/core.js): o que acabou de chegar à vitrina ---------- */
  function noFim() {
    const l = recolhe(); if (!l.length || l.primeira) return null;
    return el("div", { class: "vt-fim" }, l.slice(0, 2).map(x => "<div>" + pecas.svg(x.p.id, cor(x.p, x.n)) + "<span><small>Na tua vitrina</small><b>" + esc(frase(x)) + "</b></span></div>").join(""));
  }

  /* ---------- A janela ---------- */
  function abrir(qual) {
    recolhe();
    const T = guardado(), c = le(T), novas = PECAS.filter(p => nivel(T, p.id) > T.visto[p.id]).map(p => p.id);
    const falta = p => { const m = p.metas[nivel(T, p.id)]; return m ? Math.min(1, m[2](c) / m[1]) : -1; };
    let sel = peca(qual) || peca(novas[0]) || PECAS.filter(p => p.conta).sort((a, b) => falta(b) - falta(a))[0];
    const box = el("div", { class: "vt" }), movel = el("div", { class: "vt-movel" }), nota = el("div", { class: "vt-nota", "aria-live": "polite" });
    for (let k = 0; k < PECAS.length; k += 3) {
      const linha = el("div", { class: "vt-prateleira" });
      PECAS.slice(k, k + 3).forEach(p => {
        const n = nivel(T, p.id), b = el("button", { type: "button", class: "vt-b" + (novas.includes(p.id) ? " nova" : ""), "data-p": p.id }, pecas.svg(p.id, cor(p, n)) + "<span>" + esc(p.nome) + '<i class="sr">, ' + nomeNivel(p, n).toLowerCase() + (novas.includes(p.id) ? ", nova" : "") + "</i></span>");
        b.onclick = () => { sound.loica(); escolhe(p); }; linha.appendChild(b);
      });
      movel.appendChild(linha);
    }
    box.append(movel, nota);
    function escolhe(p) {
      sel = p; const n = nivel(T, p.id), m = p.metas[n];
      movel.querySelectorAll(".vt-b").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.p === p.id)));
      const v = m ? Math.min(m[1], Math.floor(m[2](c))) : 0;
      nota.innerHTML = "<h4>" + esc(p.nome) + '<span class="vt-n n' + cor(p, n) + '">' + esc(nomeNivel(p, n)) + "</span></h4>" +
        (m && m[1] > 1 ? '<p class="vt-conta"><i style="--p:' + (100 * v / m[1]).toFixed(1) + '%"></i>' + fmtNum(v) + " de " + fmtNum(m[1]) + "</p>" : "") +
        "<ol>" + p.metas.map((q, k) => '<li class="' + (k < n ? "feita" : k === n ? "vez" : "") + '"><i class="n' + cor(p, k + 1) + '"></i><span>' + esc(q[0]) + "</span><small>" + (k < n ? (T.v[p.id][k] ? esc(daily.label(T.v[p.id][k])) : "Feito") : "") + "</small></li>").join("") + "</ol>";
      const f = $("modal-foot").lastChild; if (f) f.textContent = destino(p)[0];
    }
    /* O botão leva ao jogo da peça escolhida. */
    const destino = p => p.id === "epoca" && Sala.amigos.lista().length ? ["Ver a época", () => Sala.epoca.abrir()] : p.id === "duelos" || p.id === "epoca" ? ["Ver amigos", () => Sala.amigos.mostrar()] : p.id === "campeonato" ? ["Jogar", () => Sala.corridas.campeonato()] : gameById(p.id) && gameById(p.id).ready ? ["Jogar", () => Sala.go(p.id)] : ["Fechar", () => {}];
    modal.open({ title: "A tua vitrina", body: box, className: "vt-m", actions: [{ label: "Partilhar", close: false, onClick: () => partilhar(T) }, { label: "Fechar", primary: true, onClick: () => { const f = destino(sel)[1]; setTimeout(f, 0); } }] });
    escolhe(sel);
    const b = movel.querySelector('[data-p="' + sel.id + '"]'); if (b && sel !== PECAS[0]) b.parentNode.scrollIntoView({ block: "nearest", behavior: motion() ? "smooth" : "auto" });
    PECAS.forEach(p => { T.visto[p.id] = nivel(T, p.id); }); guarda(T); menu();
  }

  /* ---------- Partilhar: a vitrina inteira numa imagem ---------- */
  function imagemSVG(T) {
    /* Três prateleiras: cabem sete peças em cada uma e, quando já não chega, encolhem para caberem mais. A última, se não encher, fica ao centro. */
    const n = PECAS.length, N = Math.max(7, Math.ceil(n / 3)), F = Math.ceil(n / N), L = 940, w = 889 / N, h = Math.round(w * 1.7), a = (w - 1) * 1.22, A = 40 + F * h, s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + L + '" height="' + A + '" viewBox="0 0 ' + L + " " + A + '">' + pecas.DEFS;
    let d = '<rect width="' + L + '" height="' + A + '" rx="14" fill="#4a2512"/><rect x="16" y="16" width="' + (L - 32) + '" height="' + (A - 32) + '" fill="#101c44"/>';
    PECAS.forEach((p, k) => { const f = Math.floor(k / N), x = L / 2 + (k % N - Math.min(N, n - f * N) / 2) * w; d += '<svg x="' + x.toFixed(1) + '" y="' + (f * h + h - 1 - a).toFixed(1) + '" width="' + (w - 1).toFixed(1) + '" height="' + a.toFixed(1) + '" viewBox="0 0 100 122">' + pecas.dentro(p.id, cor(p, nivel(T, p.id))) + "</svg>"; });
    for (let k = 0; k < F; k++) { const y = 20 + k * h + h - 22; d += '<rect x="16" y="' + y + '" width="' + (L - 32) + '" height="18" fill="#7a4422"/><rect x="16" y="' + y + '" width="' + (L - 32) + '" height="3" fill="#c98a55"/>'; }
    return s + d + "</svg>";
  }
  async function partilhar(T) {
    const W = 1080, c = el("canvas"); c.width = W; c.height = 1160; const x = c.getContext("2d"), tem = PECAS.filter(p => nivel(T, p.id)).length;
    try { await Promise.race([document.fonts.load("900 60px Jost"), new Promise(r => setTimeout(r, 900))]); } catch (e) {}
    x.fillStyle = "#14213D"; x.fillRect(0, 0, W, 1160); x.fillStyle = "#E0A526"; x.fillRect(0, 0, W, 14);
    x.fillStyle = "#EEF2F8"; x.font = "900 76px Jost,sans-serif"; x.fillText("A minha vitrina", 70, 126);
    x.fillStyle = "#A9B4C8"; x.font = "500 38px Jost,sans-serif"; x.fillText(tem + " de " + PECAS.length + " peças", 70, 184);
    try { const i = new Image(); i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(imagemSVG(T)); await i.decode(); x.drawImage(i, 70, 228 + Math.max(0, 774 - i.height) / 2, 940, i.height); } catch (e) {}
    x.fillStyle = "#8DB3F2"; x.font = "500 34px Jost,sans-serif"; x.fillText(Sala.SITE.replace(/^https:\/\//, "").replace(/\/$/, ""), 70, 1086);
    const blob = new Promise(r => { try { c.toBlob(r, "image/png"); } catch (e) { r(null); } });
    Sala.share({ title: "A minha vitrina", text: "A minha vitrina na Sala de Espera já tem " + tem + " de " + PECAS.length + " peças.\n" + Sala.SITE }, blob);
  }

  document.body.appendChild(el("div", { class: "vt-tintas", "aria-hidden": "true" }, '<svg width="0" height="0">' + pecas.DEFS + "</svg>"));
  if ($("m-vitrina")) $("m-vitrina").onclick = () => { sound.tap(); abrir(); };
  Sala.trofeus = { PECAS, recolhe, guardado, nivel, menu, noFim, abrir };
})();
