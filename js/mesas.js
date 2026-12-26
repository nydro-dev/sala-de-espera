/* Sala de Espera — mesas de Sueca, Bisca e Dominó com amigos (Sala.mesas).
   Pôr a mesa, chamar amigos ou mandar o código, esperar que se sentem e jogar. A mesa é a de js/mesa.js; o servidor
   (functions/api/mesas.js) baralha, confirma cada carta, joga pelas personagens e por quem se ausenta, e a cada um só
   manda as cartas que pode ver. O aparelho pergunta por novidades com um pedido que fica à espera delas. */
(function () {
  "use strict";
  const { el, esc, toast, modal, store, copyText, sound, vibrate, gameById, stats: ST } = Sala, OL = Sala.online, L = SalaLogica.mesa, MS = Sala.mesa, desenho = jogo => jogo === "domino" ? Sala.mesaDomino : MS, aoJogo = jogo => jogo === "domino" ? "ao Dominó" : "à " + gameById(jogo).name;
  const FRASES = ["Boa!", "Bem jogado!", "Que sorte…", "Ai, ai, ai.", "Então, essa carta?", "Desculpa!", "Mais uma?", "Até à próxima!"]; /* só o número vai ao servidor */
  const FALA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H11l-5 4v-4H4z"/></svg>', LIVRE = '<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#0c3529"/><circle cx="50" cy="50" r="46" fill="none" stroke="#F6F4EC" stroke-width="4" stroke-dasharray="9 8" opacity=".7"/></svg>';
  const pede = (corpo, m) => OL.api(m || "POST", m ? "mesas?" + corpo : "mesas", m ? null : corpo, OL.sessao());
  const codigoEm = t => { const m = /MESA-?[0-9A-Z]{7}(?![0-9A-Z])/i.exec(String(t)); return m ? m[0].toUpperCase() : null; };
  const linkDe = c => Sala.SITE + "#/mesa/" + c, nomeJogo = id => gameById(id).name, vai = (jogo, id) => Sala.go(jogo + "/m" + id);
  const falhou = r => { if (r.status === 401) { modal.close(true); OL.sessaoTerminou(); return; } toast(OL.erroDe(r, "O servidor não respondeu. Tenta daqui a pouco."), 4500); };
  const lista = l => l.length > 1 ? l.slice(0, -1).join(", ") + " e " + l[l.length - 1] : l[0] || "";

  /* ---------- Na janela "Amigos" ---------- */
  function linhas(ms, linha, botao, fecho) {
    return ms.filter(x => gameById(x.jogo)).sort((a, b) => a.sentado - b.sentado).map(x => linha(Sala.miniCartaz(x.jogo), x.sentado ? nomeJogo(x.jogo) + (x.minha ? "" : " de " + x.de) : x.de + " chama-te",
      x.sentado ? x.aJogar ? "A jogar" : "À espera de começar" : nomeJogo(x.jogo) + (x.jogo !== "sueca" ? x.n === 2 ? " a dois" : " a quatro" : ""),
      fecho(b => { b.disabled = true; pede({ acao: x.sentado ? "sair" : "recusar", id: x.id }).then(r => { if (!r.ok) falhou(r); Sala.amigos.atualiza(true); }); }, x.sentado ? "Sair da mesa de " + nomeJogo(x.jogo) : "Recusar a mesa de " + x.de),
      botao(x.sentado ? "Voltar" : "Sentar-me", () => { modal.close(true); x.sentado ? vai(x.jogo, x.id) : senta({ id: x.id }); }, "primary p", (x.sentado ? "Voltar à mesa de " : "Sentar-me à mesa de ") + nomeJogo(x.jogo))));
  }
  async function senta(q) {
    const r = await pede(Object.assign({ acao: "entrar" }, q)); if (!r.ok) { falhou(r); Sala.amigos.atualiza(true); return; }
    modal.close(true); vai(r.data.jogo, r.data.id); Sala.amigos.atualiza(true);
  }

  /* ---------- Pôr a mesa ---------- */
  const MESAS = [["sueca", 4, "Sueca", "A pares"], ["bisca", 2, "Bisca a dois", "Um contra um"], ["bisca", 4, "Bisca a quatro", "A pares"], ["domino", 4, "Dominó a quatro", "A pares"], ["domino", 2, "Dominó a dois", "Um contra um"]];
  function nova(jogo) {
    if (!OL.ATIVO || !OL.ligado()) return Sala.amigos.mostrar();
    const amigos = Sala.amigos.lista(), quem = new Set(), box = el("div", { class: "am" }), gr = el("div", { class: "am-jogos", role: "group", "aria-label": "Jogo" });
    let k = Math.max(0, MESAS.findIndex(x => x[0] === jogo)), a1 = false;
    MESAS.forEach((x, i) => { const b = el("button", { type: "button", "aria-pressed": String(i === k) }, '<span class="am-ico">' + Sala.miniCartaz(x[0]) + "</span>" + x[2]); b.onclick = () => { k = i; sound.tap(); [...gr.children].forEach(y => y.setAttribute("aria-pressed", String(y === b))); }; gr.append(b); });
    box.append(el("p", {}, "Cada um joga no seu aparelho, ao mesmo tempo. Os lugares que ficarem livres são para as personagens da casa."), gr);
    if (amigos.length) { box.append(el("h4", { class: "am-h" }, "Quem chamas?")); const u = el("ul", { class: "am-l" }); Sala.amigos.escolha(u, amigos, quem); box.append(u); }
    box.append(el("p", { class: "hint" }, "Na mesa tens um link para mandar a quem quiseres. É a maneira mais rápida: a app não manda avisos para o telemóvel."));
    modal.open({ title: "Jogar com amigos", body: box, className: "am-m", actions: [{ label: "Cancelar" }, { label: "Pôr a mesa", primary: true, close: false, onClick: () => {
      if (a1) return; a1 = true; const [g, n] = MESAS[k];
      pede({ acao: "criar", jogo: g, n, para: [...quem] }).then(r => { a1 = false; if (!r.ok) return falhou(r); modal.close(true); vai(g, r.data.id); Sala.amigos.atualiza(true); });
    } }] });
  }
  /* Bisca e Dominó: a dois, a quatro ou com amigos. */
  function jogadores(id, so) {
    const box = el("div", { class: "am" }, so.jogadores() && "<p>Mudar de mesa começa uma partida nova.</p>");
    [[2, "A dois", "Contra o Avelino"], [4, "A quatro", "Com a Dona Graça, contra o Zé Manel e o Avelino"], [0, "Com amigos", "Cada um no seu aparelho"]].forEach(([n, t, s]) => {
      const b = el("button", { type: "button", class: "ms-op" }, "<b>" + t + "</b><small>" + s + (n === so.jogadores() ? " · a mesa de agora" : "") + "</small>");
      b.onclick = () => { modal.close(true); if (!n) return nova(id); if (n === so.jogadores()) return; so.troca(n); dispatchEvent(new Event("hashchange")); }; box.append(b);
    });
    modal.open({ title: "Jogadores", body: box });
  }

  /* ---------- Convite por link ou código ---------- */
  async function convite(t) {
    let c; try { c = codigoEm(decodeURIComponent(t)); } catch (e) {} /* link cortado: não abre nenhuma mesa */ if (!OL.ATIVO) return Sala.amigos.mostrar();
    const r = c ? await OL.api("GET", "mesas?codigo=" + c) : { ok: false, status: 404, data: {} };
    if (!r.ok) { modal.open({ title: "Mesa", body: "<p>" + esc(OL.erroDe(r, "Esta mesa já fechou.")) + "</p>", actions: [{ label: "Fechar", primary: true }] }); return; }
    const d = r.data, dentro = OL.ligado(), fora = Sala.needPass(), nome = nomeJogo(d.jogo);
    const box = el("div", { class: "am am-cartaz" }, '<div class="ms-cartaz">' + Sala.cartazInteiro(d.jogo) + "</div><p><b>" + esc(d.de) + "</b> tem um lugar para ti numa mesa de " + nome + (d.comecou ? ". O jogo já começou: ficas no lugar de uma das personagens." : ".") + "</p>" +
      (dentro ? "" : '<p class="bk-note">Precisas de uma conta: uma alcunha e uma palavra-passe, sem email.</p>') +
      (fora ? '<p class="bk-note">Se tens a Sala de Espera instalada, copia o código, abre a app, toca em <b>Amigos</b> e escreve-o lá.</p><div class="duel-code">' + c + "</div>" : ""));
    const depois = f => () => { store.set("mesas:convite", { c, em: Date.now() }); setTimeout(f, 0); }, acoes = [];
    if (fora) acoes.push({ label: "Copiar código", close: false, onClick: () => { copyText(c, "Código copiado. Abre a app e toca em Amigos."); } });
    if (dentro) acoes.push({ label: "Sentar-me", primary: true, close: false, onClick: () => { senta({ codigo: c }); } }); else acoes.push({ label: "Já tenho conta", onClick: depois(OL.showLogin) }, { label: "Criar conta", primary: true, onClick: depois(OL.showJoin) });
    modal.open({ title: "Mesa de " + nome, body: box, className: "am-m", actions: acoes });
  }
  /* Entrou-se numa conta: senta-se à mesa que ficou à espera. */
  function entrou() { const p = store.get("mesas:convite", null); store.del("mesas:convite"); if (!p || Date.now() - p.em > 12 * 36e5) return false; senta({ codigo: p.c }); return true; }
  function partilha(d) {
    const link = linkDe(d.codigo), texto = "Anda jogar " + aoJogo(d.jogo) + " comigo na Sala de Espera:\n" + link + "\nNa app instalada: Amigos e escreve " + d.codigo;
    if (navigator.share) navigator.share({ text: texto }).catch(() => {}); else copyText(texto, "Convite copiado. Cola-o numa mensagem.");
  }
  function chama(id, sentados) {
    const l = Sala.amigos.lista().filter(a => !sentados.includes(a.id)), quem = new Set(); if (!l.length) return toast("Não tens mais amigos na lista. Manda o convite por link.", 4000);
    const box = el("div", { class: "am" }, "<p>A mesa aparece-lhes em <b>Amigos</b>, na próxima vez que abrirem a app.</p>"), u = el("ul", { class: "am-l" }); Sala.amigos.escolha(u, l, quem); box.append(u);
    modal.open({ title: "Chamar amigos", body: box, className: "am-m", actions: [{ label: "Cancelar" }, { label: "Chamar", primary: true, close: false, onClick: () => { if (!quem.size) return void toast("Escolhe pelo menos um amigo."); pede({ acao: "chamar", id, para: [...quem] }).then(r => { if (!r.ok) return falhou(r); modal.close(true); toast("Chamados. Manda também o link, para verem logo."); }); } }] });
  }

  /* ---------- A mesa ligada ao servidor ---------- */
  function online(c, jogo, id) {
    const R = L.REGRAS[jogo], ATE = L.ate(R), D = desenho(jogo); let T = null, d = null, vivo = true, j = null, mao = 0, mostrada = 0, recebido = 0, chaveGente = "", falaK = null, aPedir = false, regressa = true, segundos = 0, falhas = 0, acorda = [];
    const eu = () => d.lugares[0], mudou = () => new Promise(r => acorda.push(r)), toca = () => { const a = acorda; acorda = []; a.forEach(f => f()); };
    const nomeDe = s => s.b ? MS.GENTE[s.b].n : s.n, resto = () => d.prazo == null ? null : Math.ceil((d.prazo - (performance.now() - recebido)) / 1000);
    const pessoa = s => !s ? { n: "Livre", s: LIVRE, cls: "livre" } : s.b ? MS.GENTE[s.b] : { n: s.n, s: Sala.amigos.azulejo(s.id), cls: "amigo" + (s.a ? " fora" : "") };

    function recebe(n) {
      if (!vivo || !n || !n.id || (d && n.v <= d.v)) return; d = n; recebido = performance.now(); falhas = 0;
      if (!T) { T = D.monta(c, { R, n: d.n, gente: d.lugares.map((s, i) => i ? pessoa(s) : null), lados: MS.lados(d.n), saber }); T.conta(d.antes); botaoFrases(); falaK = d.fala ? d.fala.k : 0; }
      const k = JSON.stringify(d.lugares.map(s => s && [s.id, s.b, s.n, s.a])); if (k !== chaveGente) { chaveGente = k; T.pessoas(d.lugares.map((s, i) => i ? pessoa(s) : null)); }
      if (d.fala && d.fala.k !== falaK) { falaK = d.fala.k; if (d.fala.p) { T.fala(d.fala.p, FRASES[d.fala.f]); sound.tap(); } }
      espera(); if (eu().a && regressa) manda("voltar"); regressa = false; toca();
    }
    async function manda(acao, x) { const r = await pede(Object.assign({ acao, id }, x)); if (!vivo) return r; if (r.ok) recebe(r.data); else if (r.status === 401 || r.status === 403 || r.status === 404) fechou(r); return r; }
    function fechou(r) {
      if (!vivo) return; vivo = false; toca(); if (r.status === 401) { OL.sessaoTerminou(); Sala.go(""); return; }
      Sala.go(""); setTimeout(() => modal.open({ title: "Mesa", body: "<p>" + esc(OL.erroDe(r, "Esta mesa já fechou.")) + "</p>", actions: [{ label: "Fechar", primary: true }] }), 80); Sala.amigos.atualiza(true);
    }
    /* Pergunta por novidades; o servidor só responde quando as há (ou ao fim de uns segundos). Com a app fora do ecrã, para. */
    const visivel = () => new Promise(r => { if (!document.hidden) return r(); const f = () => { if (!document.hidden || !vivo) { document.removeEventListener("visibilitychange", f); r(); } }; document.addEventListener("visibilitychange", f); });
    async function pergunta() {
      let parado = 0;
      while (vivo) {
        if (document.hidden) { regressa = true; await visivel(); if (!vivo) return; if (d && eu().a) { regressa = false; manda("voltar"); } }
        const t0 = performance.now(), v = d ? d.v : 0, r = await pede("id=" + id + "&v=" + v, "GET"); if (!vivo) return;
        if (r.ok) { if (falhas) { falhas = 0; toca(); } recebe(r.data); }
        else if (r.status === 401 || r.status === 403 || r.status === 404) return fechou(r);
        else { falhas++; if (T) T.convite("Sem ligação. A tentar outra vez…"); await new Promise(q => setTimeout(q, Math.min(8000, 1500 * falhas))); }
        /* Mesa esquecida, com o computador a jogar por ti: ao fim de uns minutos pergunta-se menos vezes. */
        parado = d && eu().a ? parado + performance.now() - t0 : 0; if (parado > 3e5) await new Promise(q => setTimeout(q, 20000)); else if (performance.now() - t0 < 250) await new Promise(q => setTimeout(q, 250));
      }
    }

    /* À espera de começar: quem está, como chamar os outros e quem faz par com quem. */
    let painel = null;
    function espera() {
      T.M.classList.toggle("ms-espera", !d.jogada); if (d.jogada) { if (painel) painel.remove(); painel = null; return; }
      const cheia = d.lugares.every(Boolean), par = d.lugares[2], dono = d.lugares.find(s => s && s.dono);
      if (!painel) { painel = el("section", { class: "ms-painel", "aria-label": "Mesa à espera" }); T.M.append(painel); } painel.innerHTML = "";
      const bt = (t, f, cls) => { const b = el("button", { type: "button", class: "btn " + (cls || "") }, t); b.onclick = () => f(b); return b; };
      painel.append(el("p", { class: "ms-cod" }, "Código da mesa <b>" + d.codigo + "</b>"));
      if (!cheia) { const f = el("div", { class: "ms-dois" }); f.append(bt("Mandar convite", () => partilha(d)), bt("Chamar amigos", () => chama(id, d.lugares.filter(s => s && s.id).map(s => s.id)))); painel.append(f); }
      if (d.n === 4) { const f = el("div", { class: "ms-par" }, "<span>" + (par ? "Fazes par com <b>" + esc(par.n) + "</b>." : "O teu par é quem ficar à tua frente.") + "</span>"); if (d.dono && d.lugares.filter(Boolean).length > 1) f.append(bt("Trocar pares", b => { b.disabled = true; manda("rodar"); }, "p")); painel.append(f); }
      if (d.dono) painel.append(bt("Começar", b => { b.disabled = true; manda("comecar").then(r => { if (!r.ok && vivo) { b.disabled = false; if (r.status !== 403 && r.status !== 404) falhou(r); } }); }, "primary block"), el("p", { class: "ms-nota" }, cheia ? "Estão todos." : "Podes começar já: os lugares livres ficam para as personagens, e quem chegar depois senta-se no lugar delas."));
      else painel.append(el("p", { class: "ms-nota" }, "À espera que " + esc(dono ? dono.n : "quem pôs a mesa") + " comece."));
    }

    /* ---------- O jogo ---------- */
    const janelaAberta = () => modal.isOpen && !!document.querySelector("#modal .result");
    const refaz = s => { j = L.refaz(R, d.jogada.ini, s); T.repoe(j); };
    async function anda() {
      while (vivo) {
        if (!d || !d.jogada) { await mudou(); continue; }
        if (d.mao !== mao) {
          const s = d.jogada.saidas; if (janelaAberta()) modal.close(true); mao = d.mao; T.botao(""); T.conta(d.antes); if (Math.max(...d.antes) === 0) segundos = 0;
          if (s.length < d.n * 2) { j = L.refaz(R, d.jogada.ini, []); await T.distribui(j); } else refaz(s); continue;
        }
        const s = d.jogada.saidas;
        /* O servidor é que manda: se a mesa daqui não bate certo com a dele, ou ficou muito para trás, refaz-se. */
        if (j.saidas.length > s.length || j.maos[0].includes("?") || j.saidas.some((x, i) => x !== s[i])) { refaz(s); continue; }
        if (s.length - j.saidas.length > 2 * d.n) refaz(s.slice(0, s.length - 2));
        if (j.saidas.length < s.length) { const p = R.vez(j); T.vez(p); T.convite(""); if (p) await T.esp(480); if (vivo) await T.jogada(s[j.saidas.length]); continue; }
        if (L.terminou(R, j)) { if (d.fim) { if (mostrada !== mao) await acaba(); else convida(); } await mudou(); continue; }
        const p = R.vez(j), k = j.saidas.length, a = eu().a; T.botao(a ? "Voltar a jogar" : "", () => manda("voltar"));
        if (p === 0 && !a) {
          const x = await T.pede((async () => { while (vivo && d.mao === mao && d.jogada.saidas.length === k && !eu().a) await mudou(); return null; })()); if (!vivo) return; if (!x) continue;
          aPedir = true; await Promise.all([T.jogada(x), envia(x, k)]); aPedir = false; continue;
        }
        T.vez(p); T.convite(a ? "O computador está a jogar por ti." : "Vez de " + nomeDe(d.lugares[p]) + "."); await mudou();
      }
    }
    /* Entrega a carta. Sem rede, insiste; se o servidor a recusar, vai buscar a mesa como ela está. */
    async function envia(carta, k) {
      while (vivo && d.mao === mao && d.jogada.saidas.length === k) {
        const r = await pede({ acao: "jogar", id, mao, k, carta }); if (!vivo) return; if (r.ok) return recebe(r.data);
        if (r.status && r.status < 500 && r.status !== 429) { if ([401, 403, 404].includes(r.status)) return fechou(r); const q = await pede("id=" + id + "&v=0", "GET"); if (vivo && q.ok) recebe(q.data); return; }
        T.convite("Sem ligação. A tentar outra vez…"); await new Promise(q => setTimeout(q, 1500));
      }
    }
    /* A carta que tirei quando havia "k" no monte. Se o servidor já conta esta jogada e não a diz, a mesa daqui está errada. */
    async function saber(k) {
      const n = j.saidas.length; while (vivo && d.mao === mao && d.jogada.saidas.length < n) await mudou(); if (!vivo || d.mao !== mao) return null;
      const m = d.jogada.ini.monte, c = m[m.length - k]; return c === "?" ? null : c;
    }
    const faltam = () => d.lugares.filter((s, i) => i && s && s.id && !s.a && !s.pronto).map(s => s.n);
    function convida() { const pronto = eu().pronto, f = faltam(), fim = Math.max(...d.placar) >= ATE; T.botao(pronto ? "" : fim ? "Nova partida" : jogo === "domino" ? "Dar as pedras" : "Dar as cartas", dar); T.convite(pronto && f.length ? "À espera de " + lista(f) + "." : ""); }
    const dar = () => { T.botao(""); manda("dar", { mao }); };
    async function acaba() {
      mostrada = mao; T.vez(-1); T.convite("");
      /* As pedras que ficaram nas mãos dos outros só chegam agora. */
      if (T.fecho) { j = L.refaz(R, d.jogada.ini, d.jogada.saidas); await T.fecho(j); if (!vivo || d.mao !== mao) return; }
      T.conta(d.placar); const nos = j.pontos[0] > j.pontos[1], partida = Math.max(...d.placar) >= ATE;
      if (partida && store.get("mesas:contada", "") !== id + ":" + mao) { store.set("mesas:contada", id + ":" + mao); ST.record(jogo, "amigos", { won: d.placar[0] >= ATE, time: segundos }); }
      convida(); if (!eu().pronto) D.resultado(R, d.n, j.pontos, j.vazas[nos ? 0 : 1], d.placar, [], q => [{ label: "Ver a mesa" }, { label: q ? "Nova partida" : "Dar outra vez", primary: true, onClick: dar }], j, d.lugares.map(nomeDe));
    }
    /* Nos últimos 15 segundos vê-se o tempo a acabar. */
    const relogio = setInterval(() => { segundos++; if (!T || !d || !d.jogada || d.fim || aPedir || !j || falhas) return; const t = resto(); if (t != null && t <= 15 && t >= 0 && d.mao === mao && j.saidas.length === d.jogada.saidas.length && R.vez(j) === 0 && !eu().a && T.M.querySelector(".su-carta:not(:disabled),.do-pedra:not(:disabled)")) { T.convite("É a tua vez: " + t + " s."); if (t === 10) { vibrate(60); sound.tap(); } } }, 1000);

    function botaoFrases() {
      const b = el("button", { type: "button", class: "icon-btn ms-fala", "aria-label": "Dizer qualquer coisa", "aria-expanded": "false" }, FALA), l = el("div", { class: "ms-frases", hidden: true });
      const abre = x => { l.hidden = !x; b.setAttribute("aria-expanded", String(x)); };
      FRASES.forEach((t, f) => { const x = el("button", { type: "button" }, t); x.onclick = () => { abre(false); T.fala(0, t); manda("frase", { f }); }; l.append(x); });
      b.onclick = () => abre(l.hidden); T.M.append(b, l);
    }
    function sair() {
      modal.open({ title: "Sair da mesa?", body: "<p>" + (d && d.jogada ? "Uma das personagens fica a jogar no teu lugar. Se só queres espreitar outra coisa, basta voltar atrás: a mesa fica em <b>Amigos</b>." : "O teu lugar fica livre.") + "</p>", actions: [{ label: "Ficar" }, { label: "Sair", primary: true, onClick: () => { vivo = false; toca(); pede({ acao: "sair", id }).then(r => { if (!r.ok && r.status !== 403 && r.status !== 404) falhou(r); Sala.amigos.atualiza(true); }); Sala.go(""); } }] });
    }
    /* Se alguma coisa falhar a meio, refaz a mesa a partir do que o servidor diz, em vez de a deixar parada. */
    let quedas = 0; const joga = () => anda().catch(e => { setTimeout(() => { throw e; }, 0); if (vivo && ++quedas < 5) { mao = 0; setTimeout(joga, 1000); } });
    pergunta(); joga();
    return { sair, fim() { vivo = false; toca(); clearInterval(relogio); if (T) T.fim(); } };
  }

  /* ---------- Ligação aos jogos ---------- */
  function jogo(id, so) {
    let on = null, pil = null;
    const topo = (t, f) => { pil = el("button", { type: "button", class: "btn ms-topo" }, t); pil.onclick = f; document.getElementById("g-help").before(pil); };
    return {
      mount(c, o) {
        if (o && o.mesa) { if (!OL.ligado()) { setTimeout(() => { Sala.go(""); setTimeout(Sala.amigos.mostrar, 60); }, 0); return; } on = online(c, id, o.mesa); topo("Sair", on.sair); pil.setAttribute("aria-label", "Sair da mesa"); return; }
        so.mount(c); topo(id === "sueca" ? "Com amigos" : "Jogadores", () => id === "sueca" ? nova(id) : jogadores(id, so));
      },
      esquece: () => so.esquece(),
      unmount() { if (pil) pil.remove(); pil = null; if (on) { on.fim(); on = null; } else so.unmount(); },
      tick() { if (!on) so.tick(); }, save() { if (!on) so.save(); },
      meta(difs) { const m = Sala.amigos ? Sala.amigos.mesas().filter(x => x.jogo === id) : [], l = so.meta(difs); return m.length ? [{ text: m.some(x => !x.sentado) ? "Chamam-te" : "Mesa posta", cls: "blue" }, ...l.filter(x => !x.cls)] : l; }
    };
  }
  Sala.mesas = { jogo, nova, linhas, convite, codigoEm, entrou, FRASES };
})();
