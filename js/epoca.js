/* Sala de Espera — a época com amigos: uma tabela por mês, com os pontos de todos os jogos, e um vencedor no fim.
   As contas são do servidor (server/lib/epoca.js); quanto vale cada coisa está em js/logic/epoca.js. Aqui está o quadro de ardósia do menu,
   a janela e o aviso de quem ganhou. Só aparece a quem tem conta e amigos.
   Guarda em sde:epoca { de: alcunha, t, atual: última tabela do mês, fim: { mês: tabela fechada }, visto: [meses já anunciados] }. */
(function () {
  "use strict";
  const { $, el, esc, toast, modal, store, fmtNum, sound, vibrate, fx, daily, gameById, painel } = Sala, OL = Sala.online, E = SalaLogica.epoca;
  const DIAS = Object.keys(E.DIA), eu = () => (OL.conta() || {}).alcunha || "", mesDeHoje = () => daily.today().slice(0, 7);
  const nome = m => painel.nomeMes(+m.slice(0, 4), +m.slice(5)).split(" ")[0].toLowerCase(), plural = (n, um, varios) => fmtNum(n) + " " + (n === 1 ? um : varios), pts = n => plural(n, "ponto", "pontos");
  const amigos = () => OL.ligado() ? Sala.amigos.lista() : [];

  /* ---------- O que se sabe ---------- */
  const serve = r => !!(r && E.MES.test(r.mes) && Array.isArray(r.gente) && r.gente.length && r.gente.every(x => x && Number.isInteger(x.id) && Number.isFinite(x.pontos) && x.pos > 0 && x.dia && typeof x.dia === "object") && r.gente.some(x => x.eu));
  function S() {
    const s = store.get("epoca", null), o = s && s.de === eu() ? s : {}, fim = {};
    for (const m in o.fim || {}) if (serve(o.fim[m]) && o.fim[m].fechada) fim[m] = o.fim[m];
    return { de: eu(), t: +o.t || 0, atual: serve(o.atual) && o.atual.mes === mesDeHoje() ? o.atual : null, fim, visto: Array.isArray(o.visto) ? o.visto : [] };
  }
  const meu = r => r.gente.find(x => x.eu), venceu = r => r.gente.filter(x => x.pos === 1 && x.pontos > 0);
  const nomes = l => l.map(x => x.eu ? "tu" : x.alcunha).join(" e ");
  /* Ficou alguém atrás: um lugar no pódio sozinho não conta para a vitrina. */
  const lugar = r => { const x = meu(r); return x.pontos > 0 && r.gente.some(y => y.pos > x.pos) ? x.pos : 0; };
  /* Para a vitrina (js/trofeus.js): { mês: lugar } das épocas fechadas. */
  const lugares = () => { const f = S().fim, o = {}; for (const m in f) if (lugar(f[m])) o[m] = lugar(f[m]); return o; };

  async function busca(mes) {
    const quem = eu(), r = await OL.api("GET", "epoca?mes=" + mes, null, OL.sessao());
    if (quem !== eu() || !OL.ligado()) return { erro: "" };
    if (r.status === 401) { modal.close(true); OL.sessaoTerminou(); return { erro: "" }; }
    if (!r.ok || !serve(r.data)) return { erro: OL.erroDe(r, "O servidor não respondeu. Tenta daqui a pouco."), status: r.status };
    const s = S(); if (r.data.fechada) { s.fim[mes] = r.data; Object.keys(s.fim).sort().slice(0, -3).forEach(m => { delete s.fim[m]; }); } else if (mes === mesDeHoje()) { s.atual = r.data; s.t = Date.now(); }
    store.set("epoca", s); return { r: r.data };
  }
  /* Ao voltar ao menu: a tabela do mês, no máximo de meio em meio minuto, e o fim dos dois meses anteriores, uma vez. */
  let aBuscar = null;
  function atualiza(ja) {
    if (!amigos().length) { menu(); return Promise.resolve(); }
    const s = S(); if (aBuscar || (!ja && s.atual && Math.abs(Date.now() - s.t) < 30000)) return aBuscar || Promise.resolve();
    return aBuscar = (async () => {
      try {
        const hoje = daily.today(), a = await busca(mesDeHoje()); menu();
        if (!a.r) return;
        for (const k of [-2, -1]) { const m = E.soma(mesDeHoje(), k); if (m >= E.INICIO && E.fechada(m, hoje) && !S().fim[m] && !S().visto.includes(m)) await busca(m); }
        anuncia();
      } finally { aBuscar = null; }
    })();
  }

  /* ---------- O fim de uma época ---------- */
  function anuncia() {
    const s = S(), novas = Object.keys(s.fim).filter(m => !s.visto.includes(m)).sort(); if (!novas.length || $("v-menu").hidden || modal.isOpen) return;
    const r = s.fim[novas[novas.length - 1]], x = meu(r), v = venceu(r); s.visto = s.visto.concat(novas).slice(-24); store.set("epoca", s);
    if (Sala.trofeus) Sala.trofeus.menu(); /* as peças ganhas caem na vitrina */
    if (!v.length || r.gente.length < 2) return;
    if (x.pos === 1 && lugar(r)) {
      const b = el("div", { class: "result ep-ganhou" }, Sala.pecas.svg("epoca", 3) + '<p class="duel-head">Época de ' + nome(r.mes) + '</p><div class="big">' + fmtNum(x.pontos) + "<small>pts</small></div><p>" + (v.length > 1 ? "Empataste em primeiro com " + esc(nomes(v.filter(y => !y.eu))) + "." : "Ficaste à frente de " + plural(r.gente.length - 1, "amigo", "amigos") + ".") + "</p>");
      modal.open({ title: "Ganhaste a época", body: b, actions: [{ label: "Ver a tabela", onClick: () => { setTimeout(() => abrir(r.mes), 0); } }, { label: "Fechar", primary: true }] });
      sound.win(); vibrate([30, 60, 30, 60, 80]); fx.confetti();
    } else toast("A época de " + nome(r.mes) + " acabou. " + (v.length > 1 ? "Ganharam " : "Ganhou ") + nomes(v) + (x.pontos ? ", e ficaste em " + x.pos + ".º lugar." : "."), 6000, true);
  }

  /* ---------- No menu: a ardósia ---------- */
  function falta(m) {
    const n = E.dias(m) - +daily.today().slice(8); return n > 0 ? (n === 1 ? "Falta 1 dia" : "Faltam " + n + " dias") : "Acaba hoje";
  }
  function menu() {
    const b = $("m-epoca"); if (!b) return;
    const r = amigos().length ? S().atual : null; b.hidden = !r || r.gente.length < 2; if (b.hidden) return;
    /* Os três primeiros; quem não estiver entre eles vê-se a si no lugar do terceiro. */
    const x = meu(r), l = r.gente.slice(0, 3); if (!l.includes(x)) l[2] = x;
    const ha = r.gente[0].pontos > 0;
    b.setAttribute("aria-label", "Época de " + nome(r.mes) + ". " + falta(r.mes) + ". " + (ha ? "Estás em " + x.pos + ".º lugar de " + r.gente.length + ", com " + pts(x.pontos) : "Ainda ninguém tem pontos") + ". Ver a tabela");
    b.innerHTML = '<span class="ep-topo"><b>Época de ' + nome(r.mes) + "</b><small>" + falta(r.mes) + "</small></span>" +
      (ha ? '<span class="ep-fila">' + l.map(y => '<span class="ep-q' + (y.eu ? " eu" : "") + '"><em>' + (y.pontos ? y.pos + ".º" : "–") + "</em>" + Sala.amigos.azulejo(y.id) + "<span><b>" + esc(y.eu ? "Tu" : y.alcunha) + "</b><small>" + pts(y.pontos) + "</small></span></span>").join("") + "</span>"
        : '<span class="ep-vazia">O quadro está limpo. Quem marca o primeiro ponto?</span>');
  }

  /* ---------- A janela ---------- */
  const FONTES = [["dia", "Desafio e Fuga do dia"], ["duelos", "Duelos"], ["mesa", "Cartas e Dominó com amigos"], ["corridas", "Corridas com amigos"], ["outros", "Outros jogos"]];
  const soma = (x, f) => f === "dia" ? DIAS.reduce((s, g) => s + (Array.isArray(x.dia[g]) ? +x.dia[g][0] || 0 : 0), 0) : Array.isArray(x[f]) ? +x[f][0] || 0 : 0;
  const jogo = g => g === "fuga" ? "Fuga do dia" : gameById(g).name;
  /* De onde vieram os pontos de uma pessoa. */
  function contas(x) {
    const l = DIAS.filter(g => Array.isArray(x.dia[g])).map(g => [jogo(g), plural(x.dia[g][1], "ganho", "ganhos") + " em " + fmtNum(x.dia[g][2]), x.dia[g][0]]).sort((a, b) => b[2] - a[2]);
    if (x.duelos) l.push(["Duelos", plural(x.duelos[1], "ganho", "ganhos") + " em " + fmtNum(x.duelos[2]), x.duelos[0]]);
    if (x.mesa) l.push(["Cartas e Dominó", plural(x.mesa[1], "ganha", "ganhas") + " em " + fmtNum(x.mesa[2]), x.mesa[0]]);
    if (x.corridas) l.push(["Corridas de Bólide", plural(x.corridas[1], "ganha", "ganhas") + " em " + fmtNum(x.corridas[2]), x.corridas[0]]);
    if (x.outros) l.push(["Outros jogos", plural(x.outros[1], "vez", "vezes"), x.outros[0]]);
    return l.length ? "<ul>" + l.map(q => "<li><span>" + esc(q[0]) + "<small>" + q[1] + "</small></span><b>" + fmtNum(q[2]) + "</b></li>").join("") + "</ul>" : "<p>Ainda não jogou nada que conte este mês.</p>";
  }
  const degrau = x => '<div class="ep-d p' + x.pos + (x.eu ? " eu" : "") + '">' + Sala.amigos.azulejo(x.id, "g") + "<b>" + esc(x.eu ? "Tu" : x.alcunha) + "</b><span>" + fmtNum(x.pontos) + '</span><i aria-hidden="true">' + x.pos + "</i></div>";
  const REGRAS = '<details class="ep-regras"><summary>Como se ganham pontos</summary><ul>' +
    "<li><b>Desafio do dia e Fuga do dia:</b> de 5 a 10 por cada jogo ganho, conforme o resultado, e " + E.PERDEU + " se acabares sem ganhar.</li>" +
    "<li><b>Duelos com amigos:</b> " + E.DUELO.v + " por vitória, " + E.DUELO.e + " por empate e " + E.DUELO.d + " por derrota. Contam os três melhores de cada dia.</li>" +
    "<li><b>Sueca, Bisca e Dominó à mesa com amigos:</b> " + E.MESA.v + " por partida ganha e " + E.MESA.d + " por perdida. Também contam as três melhores de cada dia.</li>" +
    "<li><b>Corridas de Bólide com amigos:</b> " + E.CORRIDA.v + " por ficares à frente das outras pessoas e " + E.CORRIDA.d + " por acabares atrás. Contam as três melhores de cada dia.</li>" +
    "<li><b>Outros jogos do ranking online</b> (Sudoku, Minas, Solitário, Dobra, Bólide, Rali e Onda gigante): " + E.OUTRO + " por cada jogo diferente, uma vez por dia. No Bólide, no Rali e na Onda gigante, quando bates a tua melhor marca.</li></ul>" +
    "<p>O casino e os jogos contra o computador que não vão ao ranking não contam. Os pontos de cada um são os mesmos em todas as tabelas; tu vês a dos teus amigos. A época fecha no dia 2 do mês seguinte, para chegar o que ficou por enviar.</p></details>";
  /* O que ainda dá pontos hoje, com atalho. */
  function porFazer() {
    const l = DIAS.filter(g => { if (g === "fuga") { const f = store.get("fuga", null); return !(f && f.dia && f.dia.d === daily.today()); } const q = gameById(g); return !(q.dailyResult ? q.dailyResult() : daily.result(g)); });
    if (!l.length) return el("p", { class: "ep-hoje" }, "Já fizeste os jogos do dia. Os duelos e os outros jogos ainda dão pontos.");
    const d = el("div", { class: "ep-hoje" }, "<p>Hoje ainda podes ganhar até <b>" + l.length * 10 + " pontos</b> nos jogos do dia:</p>"), f = el("div", { class: "ep-atalhos" });
    l.forEach(g => { const b = el("button", { type: "button", class: "btn", "aria-label": "Jogar " + (g === "fuga" ? "a Fuga do dia" : gameById(g).name + " do dia") }, '<span class="am-ico">' + Sala.miniCartaz(g) + "</span>" + esc(g === "fuga" ? "Fuga" : gameById(g).name)); b.onclick = () => { sound.tap(); modal.close(true); Sala.go(g + "/dia"); }; f.appendChild(b); });
    d.appendChild(f); return d;
  }

  function abrir(qual) {
    let mes = qual || mesDeHoje(), aberto = null, vez = 0;
    const box = el("div", { class: "ep" }), nav = el("div", { class: "pn-nav" }), tit = el("h4", { "aria-live": "polite" }), corpo = el("div");
    const seta = (d, t) => el("button", { class: "icon-btn", type: "button", "aria-label": t }, '<svg viewBox="0 0 24 24"><path d="' + d + '"/></svg>'), ant = seta("M15 5l-7 7 7 7", "Mês anterior"), seg = seta("M9 5l7 7-7 7", "Mês seguinte");
    nav.append(ant, tit, seg); box.append(nav, corpo);
    ant.onclick = () => muda(-1); seg.onclick = () => muda(1);
    const muda = n => { mes = E.soma(mes, n); aberto = null; mostra(); };
    const tabela = () => { const s = S(); return s.fim[mes] || (mes === mesDeHoje() ? s.atual : null); };
    async function mostra() {
      const n = ++vez; let r = tabela(); desenha(r, "");
      if (r && r.fechada) return;
      const q = await busca(mes); if (n !== vez || !box.isConnected) return;
      desenha(q.r || r, q.erro || ""); menu();
    }
    function desenha(r, erro) {
      const atual = mes === mesDeHoje(), rola = $("modal-body").scrollTop;
      tit.textContent = painel.nomeMes(+mes.slice(0, 4), +mes.slice(5));
      seg.disabled = mes >= mesDeHoje(); ant.disabled = mes <= E.INICIO || !!(r && !r.anterior);
      corpo.innerHTML = "";
      if (!r) { corpo.innerHTML = '<p class="empty">' + (erro ? esc(erro) : "A carregar…") + "</p>"; return; }
      const v = venceu(r), x = meu(r), so = r.gente.length < 2;
      const frente = r.gente.filter(y => y.pos < x.pos).pop(), estado = r.fechada ? (v.length ? (v.length > 1 ? "Ganharam " : v[0].eu ? "Ganhaste " : "Ganhou ") + (v.length === 1 && v[0].eu ? "tu" : nomes(v)) + "." : "Ninguém marcou pontos.") : !atual ? "A fechar: a tabela fica certa no dia 2." : falta(mes) + ". " + (!v.length ? "Ainda ninguém tem pontos." : frente ? "Estás a " + pts(frente.pontos - x.pontos) + " de " + frente.alcunha + "." : v.length > 1 ? "Vais à frente, com empate." : "Vais à frente.");
      const lousa = el("div", { class: "ep-lousa" }, "<p>" + esc(estado) + "</p>"), top = r.gente.filter(y => y.pontos > 0).slice(0, 3);
      /* No pódio, o primeiro ao meio. */
      if (top.length) lousa.appendChild(el("div", { class: "ep-podio" }, [top[1], top[0], top[2]].filter(Boolean).map(degrau).join("")));
      corpo.appendChild(lousa);
      if (erro) corpo.appendChild(el("p", { class: "hint am-off" }, "Sem ligação: isto é o que se sabia da última vez."));
      if (so) { const b = el("button", { type: "button", class: "btn primary block" }, "Juntar amigos"); b.onclick = () => { modal.close(true); Sala.amigos.mostrar(); }; corpo.append(el("p", { class: "ep-so" }, "Esta tabela precisa de companhia: junta um amigo e começa a competir."), b); }
      else {
        const max = Math.max(1, r.gente[0].pontos), ol = el("ol", { class: "ep-l" });
        r.gente.forEach(y => {
          const li = el("li", { class: y.eu ? "eu" : false }), b = el("button", { type: "button", "aria-expanded": String(aberto === y.id), "aria-label": (y.pontos ? y.pos + ".º lugar, " : "") + (y.eu ? "tu" : y.alcunha) + ", " + pts(y.pontos) + ". De onde vêm" },
            '<em>' + (y.pontos ? y.pos + ".º" : "–") + '</em><span class="am-ico">' + Sala.amigos.azulejo(y.id) + '</span><span class="ep-n"><b>' + esc(y.eu ? "Tu" : y.alcunha) + '</b><i>' + FONTES.map(([f]) => { const n = soma(y, f); return n ? '<u class="' + f + '" style="width:' + (100 * n / max).toFixed(1) + '%"></u>' : ""; }).join("") + "</i></span><strong>" + fmtNum(y.pontos) + "</strong>");
          const d = el("div", { class: "ep-contas", hidden: aberto !== y.id }, contas(y));
          b.onclick = () => { sound.tap(); aberto = aberto === y.id ? null : y.id; ol.querySelectorAll("button").forEach((q, i) => { const s = r.gente[i].id === aberto; q.setAttribute("aria-expanded", String(s)); q.nextSibling.hidden = !s; }); };
          li.append(b, d); ol.appendChild(li);
        });
        corpo.appendChild(ol);
        corpo.appendChild(el("p", { class: "ep-leg" }, FONTES.filter(([f]) => r.gente.some(y => soma(y, f))).map(([f, t]) => '<span><i class="' + f + '"></i>' + t + "</span>").join("")));
      }
      if (atual) corpo.appendChild(porFazer());
      corpo.insertAdjacentHTML("beforeend", REGRAS);
      $("modal-body").scrollTop = rola;
    }
    modal.open({ title: "Época com amigos", body: box, className: "am-m ep-m", actions: [{ label: "Partilhar", close: false, onClick: () => { const r = tabela(); if (r) partilhar(r); } }, { label: "Fechar", primary: true }] });
    mostra();
  }

  /* A imagem leva só o meu lugar: as alcunhas dos amigos não saem daqui. Das origens dos pontos cabem três: vão as que deram mais. */
  function partilhar(r) {
    const x = meu(r), m = painel.nomeMes(+r.mes.slice(0, 4), +r.mes.slice(5)).toLowerCase(), de = r.gente.length, ganhei = r.fechada && x.pos === 1 && x.pontos > 0;
    const l = FONTES.map(([f, t]) => [t, soma(x, f)]).filter(q => q[1]).sort((a, b) => b[1] - a[1]).map(([t, n]) => t + ": " + pts(n));
    Sala.share({ title: "Época com amigos", sub: m.replace(/^./, c => c.toUpperCase()), big: x.pontos ? x.pos + ".º" : "–", unit: "de " + de, lines: [pts(x.pontos)].concat(l), text: (ganhei ? "Ganhei a época de " + m + " na Sala de Espera" : (r.fechada ? "Fiquei" : "Vou") + " em " + x.pos + ".º lugar, entre " + de + ", na época de " + m + " da Sala de Espera") + ", com " + pts(x.pontos) + ".\n" + Sala.SITE });
  }

  if ($("m-epoca")) $("m-epoca").onclick = () => { sound.tap(); abrir(); };
  Sala.epoca = { abrir, menu, atualiza, lugares, resumo: () => { const r = amigos().length && S().atual; return r && r.gente.length > 1 ? (meu(r).pontos ? "Estás em " + meu(r).pos + ".º lugar de " + r.gente.length : "Ainda não tens pontos") + ". " + falta(r.mes) + "." : ""; }, titulo: () => "Época de " + nome(mesDeHoje()) };
})();
