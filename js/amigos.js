/* Sala de Espera — amigos e duelos na lista (Fase 9).
   Precisa da conta do ranking online (js/online.js). Os amigos juntam-se pela alcunha (com pedido) ou por convite
   (link ou código). Um duelo com um amigo não leva link: aparece na lista dele, e o resultado volta sozinho.
   O último estado fica guardado (sde:amigos) para a lista abrir logo e os duelos se jogarem sem rede; os
   resultados por entregar ficam em fila (sde:amigos:fila). As regras estão em server/lib/amigos.js. */
(function () {
  "use strict";
  const { $, el, esc, toast, modal, store, fmtNum, fmtTime, copyText, daily, duel, sound, vibrate, fx, ui, gameById } = Sala, OL = Sala.online;
  /* Jogos com duelo e as dificuldades de cada um (as mesmas que server/lib/amigos.js aceita). */
  const MODOS = {
    sudoku: ["beginner", "easy", "medium", "hard", "evil"], palavras: ["livre4", "livre", "livre6", "livre7"], cobra: ["lenta", "normal", "rapida", "lenta-livre", "normal-livre", "rapida-livre"],
    minas: ["beginner", "easy", "medium", "hard", "extreme"], soli: ["d3"], dobra: ["s3", "s4", "s5"], rali: ["xisto", "lua", "planalto", "montado", "costa", "vinhas"],
    onda: ["enseada", "laje", "cabo", "farol", "canhao"]
  };
  const PADRAO = { sudoku: "easy", palavras: "livre", cobra: "normal", minas: "easy", soli: "d3", dobra: "s4", rali: "xisto", onda: "enseada" };
  const DIA = ["concelho", "palavras", "sudoku", "minas", "soli"], MAX_ESCOLHA = 10;
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  /* ---------- Estado ---------- */
  const eu = () => (OL.conta() || {}).alcunha || "";
  function S() { const s = store.get("amigos", null); return s && s.de === eu() && Array.isArray(s.amigos) && Array.isArray(s.duelos) ? s : null; }
  const fila = () => store.get("amigos:fila", []);
  const amigo = id => ((S() || {}).amigos || []).find(a => a.id === id) || null;
  const nomeDe = id => { const a = amigo(id); return a ? a.alcunha : "Amigo"; };
  const minhaVez = s => s.duelos.filter(x => x.r == null && !x.eu && !fila().some(f => f.id === x.id) && valido(x));
  const novos = s => s.duelos.filter(x => x.r != null && !x.visto);
  const mesas = () => ((OL.ligado() && S()) || {}).mesas || [], chamado = s => (s.mesas || []).filter(x => !x.sentado);
  /* Um tabuleiro que esta versão da app não sabe abrir não aparece. */
  const valido = x => { const g = gameById(x.jogo); return !!(g && MODOS[x.jogo] && (!g.duelOk || g.duelOk({ d: x.modo, b: x.tab }))); };
  /* Ao sair ou mudar de conta. Ao entrar noutra, o convite que estava à espera fica. */
  function limpar(entra) { store.del("amigos"); store.del("amigos:fila"); store.del("fantasmas"); store.del("epoca"); if (!entra) store.del("amigos:convite"); Sala.avisos.esquece(); menu(); }

  /* Dois pedidos ao mesmo tempo podem responder fora de ordem, e o que chega em último pode trazer o estado mais velho. "vez" conta
     os estados que chegaram: se mudou enquanto se esperava pela resposta, ela já não serve e pergunta-se outra vez. */
  let pedido = null, ultimo = 0, vez = 0;
  function guarda(d, calado) {
    if (!d || !Array.isArray(d.amigos) || !Array.isArray(d.duelos) || !Array.isArray(d.pedidos) || !Array.isArray(d.enviados)) return false;
    const antes = S(); ultimo = Date.now(); vez++;
    store.set("amigos", { de: eu(), eu: d.eu, dia: d.dia, amigos: d.amigos, pedidos: d.pedidos, enviados: d.enviados, duelos: d.duelos, mesas: d.mesas || [] });
    if (antes && !calado) anuncia(antes);
    fantasmas();
    menu(); if (janela && janela.isConnected) desenha();
    /* Quem juntou ou perdeu um amigo tem outra tabela da época (js/epoca.js). */
    if (Sala.epoca) { const ids = l => l.map(a => a.id).sort().join(); if (!antes || ids(antes.amigos) !== ids(d.amigos)) Sala.epoca.atualiza(true); }
    return true;
  }
  /* Os jogos gravados dos duelos à minha espera vêm logo, para se jogarem também sem rede; os que já não servem saem. */
  let aTrazer = false;
  async function fantasmas() {
    const s = S(); if (!s) return;
    const quero = minhaVez(s).filter(x => x.outro && x.f), g = store.get("fantasmas", {}), fica = {};
    quero.forEach(x => { if (g[x.id]) fica[x.id] = g[x.id]; }); if (Object.keys(g).length !== Object.keys(fica).length) store.set("fantasmas", fica);
    const falta = quero.filter(x => !fica[x.id]).slice(0, 10); if (aTrazer || !falta.length) return;
    aTrazer = true;
    try {
      for (const x of falta) {
        const quem = eu(), r = await OL.api("POST", "duelos", { acao: "fantasma", id: x.id }, OL.sessao());
        if (!r.ok || quem !== eu()) break;
        if (SalaLogica.fantasma.valido(x.jogo, r.data.fantasma)) store.set("fantasmas", Object.assign(store.get("fantasmas", {}), { [x.id]: r.data.fantasma }));
      }
    } finally { aTrazer = false; }
  }
  /* Novidades desde a última vez, com a app aberta: uma frase, a mais importante. */
  function anuncia(antes) {
    if (janela && janela.isConnected) return;
    const s = S(), velho = new Map(antes.duelos.map(x => [x.id, x]));
    const fim = novos(s).find(x => velho.has(x.id) && velho.get(x.id).r == null), des = minhaVez(s).find(x => !x.meu && !velho.has(x.id));
    const mesa = chamado(s).find(x => !(antes.mesas || []).some(y => y.id === x.id));
    if (mesa) { sound.sino(); toast(mesa.de + " chama-te para a " + gameById(mesa.jogo).name + ". Vê em Amigos.", 5000, true); }
    else if (fim) toast(nomeDe(fim.amigo) + " já jogou o duelo de " + gameById(fim.jogo).name + ". Vê quem ganhou em Amigos.", 4500, true);
    else if (des) toast(nomeDe(des.amigo) + " desafiou-te: " + gameById(des.jogo).name + ".", 4500, true);
    else if (s.pedidos.some(p => !antes.pedidos.some(q => q.id === p.id))) toast("Tens um pedido de amizade novo.", 4000, true);
  }
  /* Pedido ao servidor. Devolve { ok, erro, data }; o estado novo vem em todas as respostas. */
  async function pede(caminho, corpo) {
    const quem = eu(), n = vez, r = await OL.api("POST", caminho, Object.assign({ dia: daily.today() }, corpo), OL.sessao());
    if (r.status === 401) { modal.close(true); OL.sessaoTerminou(); return { ok: false, erro: "", status: 401 }; }
    if (r.ok && quem === eu()) { const cruzou = n !== vez; guarda(r.data, true); if (cruzou) atualiza(true); }
    return { ok: r.ok, status: r.status, data: r.data, erro: r.ok ? "" : OL.erroDe(r, "O servidor não respondeu. Tenta daqui a pouco.") };
  }
  /* Vai buscar o estado, no máximo de 20 em 20 segundos (a não ser com "ja"). */
  function atualiza(ja) {
    if (!OL.ligado()) return Promise.resolve(false);
    if (pedido) { if (ja) vez++; return pedido; }
    if (!ja && Date.now() - ultimo < 20000) return Promise.resolve(true);
    ultimo = Date.now();
    pedido = (async () => {
      try {
        await entrega();
        for (let k = 0; k < 4 && OL.ligado(); k++) {
          const n = vez, q = OL.sessao(), r = await OL.api("GET", "amigos?dia=" + daily.today(), null, q);
          if (q !== OL.sessao()) continue; /* mudou-se de conta */
          if (r.status === 401) { OL.sessaoTerminou(); menu(); return false; }
          if (!r.ok) return false; if (n === vez) return guarda(r.data);
        }
        return OL.ligado(); /* sempre a mudar: fica o que se sabe, que já é de agora */
      } finally { pedido = null; }
    })();
    return pedido;
  }
  /* Entrega os resultados em fila. O servidor só conta o primeiro de cada duelo, por isso repetir não faz mal. */
  let aEntregar = null, recusa = "";
  async function esvazia() {
    for (let f = fila(); f.length && OL.ligado(); f = fila()) {
      const { id, res, f: fan } = f[0], r = await OL.api("POST", "duelos", { acao: "jogar", id, res, f: fan || undefined, dia: daily.today() }, OL.sessao());
      if (r.status === 0 || r.status === 401 || r.status === 429 || r.status >= 500) return false;
      store.set("amigos:fila", fila().filter(x => x.id !== id));
      if (r.ok) guarda(r.data, true); else recusa = OL.erroDe(r, "");
    }
    return !fila().length;
  }
  function entrega() {
    if (!aEntregar) { const p = aEntregar = esvazia(); p.catch(() => {}).then(() => { if (aEntregar === p) aEntregar = null; }); }
    return aEntregar;
  }
  addEventListener("online", () => atualiza(true));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) atualiza(); });
  setInterval(() => { if (!document.hidden && (!$("v-menu").hidden || (janela && janela.isConnected))) atualiza(); }, 60000);

  /* ---------- Botão do menu ---------- */
  const plural = (n, um, varios) => n + " " + (n === 1 ? um : varios);
  function menu() {
    const b = $("m-amigos"); if (!b) return;
    const s = OL.ligado() ? S() : null, vez = s ? minhaVez(s).length : 0, ped = s ? s.pedidos.length : 0, nov = s ? novos(s).length : 0, cha = s ? chamado(s).length : 0, sen = s ? (s.mesas || []).filter(x => x.sentado).length : 0, n = vez + ped + nov + cha;
    const t = cha ? "Chamam-te para a mesa" : vez ? plural(vez, "duelo à tua espera", "duelos à tua espera") : ped ? plural(ped, "pedido de amizade", "pedidos de amizade") : nov ? plural(nov, "resultado novo", "resultados novos") : sen ? "Tens a mesa posta" : s && s.amigos.length ? "Desafia quem quiseres" : "Junta-os e desafia-os";
    b.querySelector("small").textContent = t;
    const c = b.querySelector(".am-n"); c.hidden = !n; c.textContent = n > 9 ? "9+" : n;
  }

  /* ---------- Peças ---------- */
  /* Cada pessoa tem um azulejo próprio, tirado do número da conta: é o mesmo em todos os aparelhos. */
  const TINTAS = [["#1E4FA3", "#5d8bdc", "#E0A526"], ["#17513F", "#5FA287", "#E0A526"], ["#A93A25", "#E59A83", "#1E4FA3"], ["#101B36", "#7C93C4", "#C2452D"], ["#6A3B78", "#B68CC4", "#E0A526"], ["#8A5A00", "#E9AE2B", "#1E4FA3"], ["#0F6E7C", "#7CC0C9", "#C2452D"], ["#7A2742", "#D08AA0", "#5d8bdc"]];
  function azulejo(id, cls) {
    const t = TINTAS[id % 8], v = id % 3; /* 24 combinações; contas seguidas nunca saem iguais */
    return '<svg class="am-az' + (cls ? " " + cls : "") + '" viewBox="0 0 90 90" aria-hidden="true"><rect width="90" height="90" fill="#FBFCFE"/>' + Sala.azulejoSVG(v, ...t) + "</svg>";
  }
  const rotulo = (g, d) => ((g.diffs || []).find(x => x.id === d) || { label: duel.label(g.id, d) }).label;
  const jogoDe = x => { const g = gameById(x.jogo); return g.name + (MODOS[x.jogo].length > 1 ? " · " + rotulo(g, x.modo) : ""); };
  const botao = (txt, fn, cls, aria) => { const b = el("button", { type: "button", class: "btn " + (cls || ""), "aria-label": aria || false }, txt); b.onclick = () => fn(b); return b; };
  const fecho = (fn, aria) => { const b = el("button", { type: "button", class: "am-x", "aria-label": aria, title: aria }, X); b.onclick = () => fn(b); return b; };
  function linha(icone, nome, sub, ...acoes) {
    const li = el("li", {}, '<span class="am-ico">' + icone + '</span><span class="am-txt"><b>' + esc(nome) + "</b><small>" + sub + "</small></span>");
    li.append(...acoes.filter(Boolean)); return li;
  }
  const lista = (box, titulo, itens, id) => { if (!itens.length) return; box.appendChild(el("h4", { class: "am-h", id: id || false }, esc(titulo))); const u = el("ul", { class: "am-l" }); u.append(...itens); box.appendChild(u); };
  const placar = a => !(a.v + a.d + a.e) ? "Ainda sem duelos" : (a.v > a.d ? "Ganhas " + a.v + " a " + a.d : a.v < a.d ? "Perdes " + a.v + " a " + a.d : a.v ? "Empatados a " + a.v : "") + (a.e ? (a.v + a.d ? " · " : "") + plural(a.e, "empate", "empates") : "");
  /* Desafio do dia de alguém, em cinco sinais: por jogar, feito, ganho. */
  function dia4(h) {
    const n = DIA.filter(g => h[g]).length;
    if (!n) return "";
    return '<span class="am-dia" role="img" aria-label="Desafio do dia: ' + n + ' de ' + DIA.length + ' jogos feitos">Hoje' + DIA.map(g => '<i class="' + (!h[g] ? "" : h[g].ganhou ? "ganho" : "feito") + '"></i>').join("") + "</span>";
  }
  async function faz(b, caminho, corpo, depois) {
    if (b.disabled) return; b.disabled = true;
    const r = await pede(caminho, corpo);
    if (!r.ok) { b.disabled = false; if (r.erro) toast(r.erro, 4500); return; }
    if (depois) depois(r.data);
  }

  /* ---------- Janela "Amigos" ---------- */
  let janela = null, erro = false;
  function mostrar() {
    const box = el("div", { class: "am" });
    if (!OL.ATIVO) { modal.open({ title: "Amigos", body: '<p class="empty">Os amigos estão na app em <b>saladeespera.pages.dev</b>.</p>' }); return; }
    if (!OL.ligado()) return semConta();
    janela = box; erro = false; desenha();
    modal.open({ title: "Amigos", body: box, className: "am-m" });
    atualiza(true).then(ok => { erro = !ok; if (box.isConnected) { desenha(); vistos(); } });
  }
  /* Os resultados novos contam como vistos depois de aparecerem na janela; nela continuam assinalados até fechar. */
  const frescos = new Set();
  function vistos() { const s = S(); if (!s || !novos(s).length) return; novos(s).forEach(x => frescos.add(x.id)); pede("duelos", { acao: "visto" }); }

  function semConta() {
    const c = OL.conta(), volta = !!(c && c.alcunha && !c.antiga);
    querAmigos = true;
    modal.open({
      title: "Amigos", className: "am-m",
      body: '<div class="am-vazio">' + [7, 12, 3].map(n => azulejo(n, "g")).join("") + "</div><p>Junta os teus amigos, desafia-os para o mesmo tabuleiro e vê, todos os dias, quem se safou melhor no desafio. Todos os meses há uma época nova, com os pontos de todos os jogos e um vencedor.</p>" +
        '<p class="bk-note">' + (volta ? "A sessão de <b>" + esc(c.alcunha) + "</b> terminou. Entra outra vez para os ver." : "Precisas de uma conta: uma alcunha e uma palavra-passe, sem email.") + " Sem conta, podes desafiar na mesma, por link, no fim de cada jogo.</p>",
      actions: [{ label: volta ? "Criar conta" : "Já tenho conta", onClick: () => { setTimeout(volta ? OL.showJoin : OL.showLogin, 0); } }, { label: volta ? "Entrar" : "Criar conta", primary: true, onClick: () => { setTimeout(volta ? OL.showLogin : OL.showJoin, 0); } }]
    });
  }

  function desenha() {
    const box = janela, s = S(), campo = box.querySelector("#am-nome"), escrito = campo ? campo.value : "", foco = campo && document.activeElement === campo;
    const rola = box.parentNode ? box.parentNode.scrollTop : 0;
    box.innerHTML = "";
    if (!s) { box.innerHTML = '<p class="empty">' + (erro ? "Sem resposta do servidor. Confirma a ligação e abre outra vez." : "A carregar…") + "</p>"; return; }
    if (erro) box.appendChild(el("p", { class: "hint am-off" }, "Sem ligação: isto é o que se sabia da última vez. Os duelos jogam-se na mesma e o resultado segue depois."));

    lista(box, "Cartas com amigos", Sala.mesas.linhas(s.mesas || [], linha, botao, fecho));
    lista(box, "Pedidos de amizade", s.pedidos.map(p => linha(azulejo(p.id), p.alcunha, "Quer juntar-se aos teus amigos",
      fecho(b => faz(b, "amigos", { acao: "recusar", id: p.id }), "Recusar o pedido de " + p.alcunha),
      botao("Aceitar", b => faz(b, "amigos", { acao: "aceitar", id: p.id }, () => { sound.azulejo(); toast(p.alcunha + " já está nos teus amigos."); }), "primary p", "Aceitar o pedido de " + p.alcunha))));

    lista(box, "A tua vez", minhaVez(s).map(x => linha(Sala.miniCartaz(x.jogo), nomeDe(x.amigo), esc(jogoDe(x)) + "<br>" + (x.outro ? "Para bater: " + duel.pts(x.jogo, x.outro.s) + (x.f ? " · com fantasma" : "") : "Ainda ninguém jogou"),
      fecho(() => perguntaAnular(x), (x.meu ? "Anular" : "Recusar") + " o duelo de " + gameById(x.jogo).name + " com " + nomeDe(x.amigo)),
      botao(duel.aMeio(x.jogo, bid(x)) ? "Continuar" : "Jogar", () => { modal.close(true); Sala.go("amigos/" + x.id); }, "primary p", "Jogar o duelo de " + gameById(x.jogo).name + " com " + nomeDe(x.amigo)))));

    /* Amigos: quem tem o azulejo do dia mais adiantado aparece primeiro. */
    const h = s.dia === daily.today(), feitos = a => h ? DIA.filter(g => a.hoje[g]).length : 0;
    lista(box, "Os teus amigos", s.amigos.slice().sort((a, b) => feitos(b) - feitos(a) || (b.v + b.d + b.e) - (a.v + a.d + a.e)).map(a => {
      const li = linha(azulejo(a.id), a.alcunha, esc(placar(a)) + dia4(h ? a.hoje : {}), botao("Desafiar", () => desafiar(a.id), "p", "Desafiar " + a.alcunha));
      const t = li.querySelector(".am-txt"), b = el("button", { type: "button", class: "am-txt", "aria-label": a.alcunha + ", " + placar(a) + ". Ver mais" }, t.innerHTML); b.onclick = () => perfil(a.id); t.replaceWith(b); return li;
    }));
    if (s.amigos.length && Sala.epoca) { const b = botao("<span><b>" + Sala.epoca.titulo() + "</b><small>" + (Sala.epoca.resumo() || "Os pontos de todos os jogos, mês a mês") + "</small></span>", () => { modal.close(true); Sala.epoca.abrir(); }, "block am-epoca"); box.appendChild(b); }
    box.appendChild(botao("Jogar às cartas ou ao Dominó", () => Sala.mesas.nova(), "block am-cartas"));
    if (!s.amigos.length) box.appendChild(el("div", { class: "am-vazio" }, [7, 12, 3].map(n => azulejo(n, "g")).join("") + "<p>Ainda não tens amigos aqui.<br>Manda um convite: quem o aceitar entra logo na tua lista.</p>"));

    /* Quem já tem com quem jogar e ainda não ligou os avisos. Desligam-se nas Definições. */
    const av = s.amigos.length && !Sala.avisos.ligados() && Sala.avisos.campo("am-avisos"); if (av) { av.classList.add("am-avisos"); box.appendChild(av); }

    /* Juntar */
    const f = el("form", { class: "am-junta", autocomplete: "off" }, '<label for="am-nome">Juntar um amigo</label>');
    const inp = el("input", { id: "am-nome", class: "input", maxlength: "120", autocapitalize: "none", autocorrect: "off", spellcheck: "false", enterkeyhint: "send", placeholder: "Alcunha ou código", value: escrito, "aria-describedby": "am-msg" });
    const env = el("button", { class: "btn", type: "submit" }, "Juntar"), m = el("p", { class: "msg", id: "am-msg", role: "status" });
    const l = el("div", { class: "am-campo" }); l.append(inp, env); f.append(l, m);
    f.onsubmit = async e => {
      e.preventDefault(); const v = inp.value.trim(); if (!v || env.disabled) { inp.focus(); return; }
      const mesa = Sala.mesas.codigoEm(v); if (mesa) return void Sala.mesas.convite(mesa); const sala = Sala.corridas.codigoEm(v); if (sala) return void Sala.corridas.convite(sala);
      env.disabled = true; m.className = "msg"; m.textContent = "A procurar…";
      const cod = codigoEm(v), r = await pede("amigos", cod ? { acao: "convite", codigo: cod } : { acao: "pedir", alcunha: v });
      const M = $("am-msg"); if (!M) return; /* a janela pode ter sido redesenhada com o estado novo */
      const I = $("am-nome"); f.querySelector("button").disabled = false;
      M.className = "msg " + (r.ok ? "bom" : "bad"); M.textContent = r.ok ? juntou(r.data) : r.erro; if (r.ok) I.value = "";
    };
    box.appendChild(f);
    box.appendChild(botao(ui.ICON.share + "Convidar por link", convidar, (s.amigos.length ? "" : "primary ") + "block"));

    lista(box, "À espera", s.duelos.filter(x => x.r == null && valido(x) && (x.eu || fila().some(q => q.id === x.id))).map(x => {
      const meu = x.eu || fila().find(q => q.id === x.id).res;
      return linha(Sala.miniCartaz(x.jogo), nomeDe(x.amigo), esc(jogoDe(x)) + "<br>Fizeste " + duel.pts(x.jogo, meu.s) + (x.eu ? "" : " · por enviar"), x.eu ? fecho(() => perguntaAnular(x), "Anular o duelo de " + gameById(x.jogo).name + " com " + nomeDe(x.amigo)) : null);
    }).concat(s.enviados.map(p => linha(azulejo(p.id), p.alcunha, "Pedido por aceitar", fecho(b => faz(b, "amigos", { acao: "cancelar", id: p.id }), "Cancelar o pedido a " + p.alcunha)))));

    lista(box, "Últimos duelos", s.duelos.filter(x => x.r != null && valido(x)).slice(0, 8).map(resultado));
    if (box.parentNode) box.parentNode.scrollTop = rola;
    if (foco) $("am-nome").focus();
  }
  const juntou = d => d.juntou ? (d.ja ? "Já são amigos: " : "Agora são amigos: ") + d.juntou + "." : "Pedido enviado a " + d.pediu + ". Fica à espera que o aceite.";
  const sinal = r => '<span class="dr' + (r > 0 ? " win" : "") + '">' + (r > 0 ? "Ganhaste" : r < 0 ? "Perdeste" : "Empate") + "</span>";
  function resultado(x) {
    const li = linha(Sala.miniCartaz(x.jogo), nomeDe(x.amigo), esc(jogoDe(x)) + "<br>" + (gameById(x.jogo).pts ? duel.pts(x.jogo, x.eu.s) : fmtNum(x.eu.s)) + " contra " + duel.pts(x.jogo, x.outro.s)), t = li.querySelector(".am-txt");
    const b = el("button", { type: "button", class: "am-txt" }, t.innerHTML); b.onclick = () => comparar(x); t.replaceWith(b);
    li.appendChild(el("span", { class: "am-r" }, (frescos.has(x.id) || !x.visto ? '<span class="chip yellow">Novo</span>' : "") + sinal(x.r)));
    return li;
  }
  const voltar = () => setTimeout(mostrar, 0);
  function perguntaAnular(x) {
    const nome = nomeDe(x.amigo);
    modal.open({ title: x.meu ? "Anular o duelo?" : x.eu ? "Desistir de esperar?" : "Recusar o duelo?", onClose: voltar,
      body: "<p>O duelo de <b>" + esc(gameById(x.jogo).name) + "</b> com <b>" + esc(nome) + "</b> desaparece das duas listas e não conta para ninguém.</p>",
      actions: [{ label: "Deixar estar" }, { label: x.meu || x.eu ? "Anular" : "Recusar", primary: true, close: false, onClick: () => { pede("duelos", { acao: "anular", id: x.id }).then(r => { if (r.erro) toast(r.erro); else if (r.ok) voltar(); }); } }] });
  }

  /* ---------- Página de um amigo ---------- */
  function perfil(id) {
    const s = S(), a = amigo(id); if (!a) return;
    const box = el("div", { class: "am" }), h = s.dia === daily.today() ? a.hoje : {}, meu = s.dia === daily.today() ? s.eu.hoje : {};
    const cel = (r, o) => !r ? '<td class="pts am-nada">por jogar</td>' : '<td class="pts' + (o && (r.pontos > o.pontos || (r.pontos === o.pontos && r.tempo < o.tempo)) ? " am-melhor" : "") + '">' + (r.pontos ? fmtNum(r.pontos) : "0") + "<small>" + fmtTime(r.tempo) + "</small></td>";
    box.innerHTML = '<div class="am-vs">' + azulejo(s.eu.id, "g") + "<div><b>" + a.v + "<i>–</i>" + a.d + "</b><small>" + (a.v + a.d + a.e ? "duelos ganhos" + (a.e ? " · " + plural(a.e, "empate", "empates") : "") : "Ainda sem duelos") + "</small></div>" + azulejo(a.id, "g") + "</div>" +
      '<table class="rank am-hoje"><thead><tr><th>Desafio de hoje</th><th class="pts">Tu</th><th class="pts">' + esc(a.alcunha) + "</th></tr></thead><tbody>" +
      DIA.map(g => "<tr><td>" + esc(gameById(g).name) + "</td>" + cel(meu[g], h[g]) + cel(h[g], meu[g]) + "</tr>").join("") + "</tbody></table>";
    lista(box, "Últimos duelos", s.duelos.filter(x => x.amigo === id && x.r != null && valido(x)).slice(0, 5).map(resultado));
    const p = el("div", { class: "am-pe" });
    p.append(botao("Remover dos amigos", () => perguntaRemover(a), "ghost"));
    if (!a.oculta) p.append(botao("Denunciar alcunha", () => { modal.close(true); OL.showDenuncia(a.alcunha, () => perfil(id)); }, "ghost"));
    box.appendChild(p);
    modal.open({ title: a.alcunha, body: box, className: "am-m", onClose: voltar, actions: [{ label: "Voltar" }, { label: "Desafiar", primary: true, close: false, onClick: () => { desafiar(id); } }] });
  }
  function perguntaRemover(a) {
    modal.open({ title: "Remover " + a.alcunha + "?", onClose: () => setTimeout(() => perfil(a.id), 0),
      body: "<p>Deixam de ser amigos e os duelos entre os dois são apagados, com o placar. Não há aviso, e um pedido novo dessa pessoa não te chega: para voltarem a ser amigos, tens de ser tu a pedir ou a convidar.</p>",
      actions: [{ label: "Cancelar" }, { label: "Remover", primary: true, close: false, onClick: () => { pede("amigos", { acao: "remover", id: a.id }).then(r => { if (r.erro) toast(r.erro); else if (r.ok) mostrar(); }); } }] });
  }

  /* ---------- Desafiar ---------- */
  const bid = x => duel.boardId(x.jogo, x.modo, x.tab);
  /* Tabuleiro novo, ao acaso. Nas Minas escolhe-se também a primeira casa, que já vem aberta para os dois. */
  function tabuleiro(jogo, modo) {
    if (jogo === "minas") { const c = SalaLogica.minas.CFG[modo], n = v => 1 + (Math.random() * (v - 2) | 0); return duel.newSeed() + "." + (n(c.h) * c.w + n(c.w)); }
    const g = gameById(jogo); return g.duelNovo ? g.duelNovo(modo) : duel.newSeed();
  }
  /* Escolher o jogo e a dificuldade; jogam os dois o mesmo tabuleiro, por qualquer ordem. */
  function desafiar(id) {
    const a = amigo(id); if (!a) return;
    const ult = store.get("amigos:jogo", {}); let jogo = MODOS[ult.jogo] ? ult.jogo : "sudoku", modo = MODOS[jogo].includes(ult.modo) ? ult.modo : PADRAO[jogo];
    const box = el("div", { class: "am" }, "<p>Jogam os dois o mesmo tabuleiro, cada um quando puder. Quem jogar em segundo vê o fantasma do outro. Ganha quem fizer mais pontos.</p>"), gr = el("div", { class: "am-jogos", role: "group", "aria-label": "Jogo" }), d = el("div", { class: "am-dif" });
    const difs = () => {
      d.innerHTML = ""; const g = gameById(jogo), m = MODOS[jogo]; if (m.length < 2) return;
      const sg = ui.seg(m.map(x => ({ id: x, label: rotulo(g, x).replace(/ · sem paredes/, " livre") })), modo, v => { modo = v; }, "Dificuldade"); sg.classList.add("wrap"); d.appendChild(sg);
      if (jogo === "cobra") d.appendChild(el("p", { class: "hint" }, "“Livre” é sem paredes: sai-se de um lado e entra-se pelo outro."));
      if (jogo === "onda") d.appendChild(el("p", { class: "hint" }, "Fazem a mesma onda, e ganha quem somar mais pontos. Conta a primeira onda em que fizerem pontos; o outro surfa ao teu lado."));
      if (jogo === "rali") d.appendChild(el("p", { class: "hint" }, "Fazem o mesmo troço, e ganha o menor tempo. Conta a primeira passagem que chegar à meta; o carro do outro vai na estrada contigo."));
    };
    Object.keys(MODOS).forEach(j => {
      const b = el("button", { type: "button", "aria-pressed": String(j === jogo) }, '<span class="am-ico">' + Sala.miniCartaz(j) + "</span>" + esc(gameById(j).name));
      b.onclick = () => { jogo = j; modo = PADRAO[j]; sound.tap(); [...gr.children].forEach(x => x.setAttribute("aria-pressed", String(x === b))); difs(); }; gr.appendChild(b);
    });
    difs(); box.append(gr, d);
    let a1 = false;
    const manda = jogar => async () => {
      if (a1) return; a1 = true; const j = jogo, m = modo; store.set("amigos:jogo", { jogo: j, modo: m });
      const r = await pede("duelos", { acao: "criar", para: [id], jogo: j, modo: m, tab: tabuleiro(j, m) }); a1 = false;
      if (!r.ok) { if (r.erro) toast(r.erro, 4500); return; }
      if (!box.isConnected) return;
      if (jogar) { modal.close(true); Sala.go("amigos/" + r.data.criados[0]); } else { toast("Desafio enviado a " + a.alcunha + ". Joga a tua parte quando quiseres."); mostrar(); }
    };
    const acao = f => () => { f(); return false; };
    modal.open({ title: "Desafiar " + a.alcunha, body: box, className: "am-m", onClose: voltar, actions: [{ label: "Só enviar", close: false, onClick: acao(manda(false)) }, { label: "Enviar e jogar", primary: true, close: false, onClick: acao(manda(true)) }] });
  }
  /* Lista de amigos para marcar, no máximo dez; os escolhidos ficam em "quem" (um Set de números de conta). */
  function escolha(u, l0, quem) {
    l0.slice().sort((a, b) => (b.v + b.d + b.e) - (a.v + a.d + a.e)).forEach(a => {
      const li = el("li"), l = el("label", { class: "am-esc" }, '<span class="am-ico">' + azulejo(a.id) + '</span><span class="am-txt"><b>' + esc(a.alcunha) + "</b><small>" + esc(placar(a)) + '</small></span><input type="checkbox">'), i = l.querySelector("input");
      i.onchange = () => { if (i.checked && quem.size >= MAX_ESCOLHA) { i.checked = false; toast("No máximo, " + MAX_ESCOLHA + " de cada vez."); return; } i.checked ? quem.add(a.id) : quem.delete(a.id); };
      li.appendChild(l); u.appendChild(li);
    });
  }
  /* "Desafiar" no fim de um jogo: o tabuleiro já está jogado. Devolve false se tem de ser por link. */
  function escolher(jogo, x, porLink) {
    const s = OL.ligado() ? S() : null;
    if (!s || !s.amigos.length || !MODOS[jogo] || !MODOS[jogo].includes(x.d) || !(jogo === "palavras" || /^[0-9a-z]{4}(\.\d+)?$/.test(x.b))) return false;
    const n = v => Math.max(0, Math.round(v || 0)), res = { s: n(x.s), t: n(x.t), p: n(x.p), w: x.w ? 1 : 0 }, quem = new Set();
    const box = el("div", { class: "am" }, "<p>" + esc(gameById(jogo).name) + " · " + esc(duel.label(jogo, x.d)) + " · fizeste " + duel.pts(jogo, res.s) + ". Quem é que consegue melhor?</p>"), u = el("ul", { class: "am-l" });
    escolha(u, s.amigos, quem);
    box.appendChild(u);
    let a1 = false;
    modal.open({ title: "Desafiar", body: box, className: "am-m", actions: [{ label: "Outra pessoa, por link", close: false, onClick: porLink }, { label: "Enviar", primary: true, close: false, onClick: () => {
      if (!quem.size) { toast("Escolhe pelo menos um amigo."); return; } if (a1) return; a1 = true;
      duel.saveMine(duel.boardId(jogo, x.d, x.b), res);
      pede("duelos", { acao: "criar", para: [...quem], jogo, modo: x.d, tab: x.b, res, f: x.f || undefined }).then(r => { a1 = false; if (!r.ok) { if (r.erro) toast(r.erro, 4500); return; } modal.close(true); sound.place(); toast("Desafio enviado. O resultado aparece em Amigos.", 3500); });
    } }] });
    return true;
  }

  /* ---------- Jogar um duelo da lista (rota #/amigos/<id>) ----------
     Devolve os dados para o jogo começar, ou null (e mostra porquê). */
  function abrir(id) {
    const s = S(), x = s && s.duelos.find(y => y.id === id);
    if (!OL.ligado() || !x || !valido(x)) { setTimeout(mostrar, 0); return null; }
    if (x.r != null) { setTimeout(() => comparar(x), 0); return null; }
    const D = dados(x), feito = x.eu || (fila().find(f => f.id === id) || {}).res;
    if (feito) { setTimeout(mostrar, 0); return null; }
    /* Já joguei este tabuleiro (dois amigos mandaram o mesmo): vale o resultado que fiz, não se joga outra vez. */
    const ja = duel.mine(D.bid);
    if (ja && !gameById(x.jogo).duelProva) { setTimeout(() => acaba(D, { s: ja.s, t: ja.t || 0, p: ja.p || 0, w: ja.w ? 1 : 0 }, []), 0); return null; }
    return D;
  }
  const dados = x => Object.assign({ g: x.jogo, d: x.modo, b: x.tab, n: nomeDe(x.amigo), bid: bid(x), oid: x.id, amigo: x.amigo, espera: !x.outro }, x.outro || { s: 0, t: 0, p: 0, w: 0 });
  /* Fim do jogo (chamado pelo Sala.finish). */
  function fim(o) {
    const n = v => Math.max(0, Math.round(v || 0));
    acaba(o.duel, { s: n(o.score), t: n(o.time), p: n(o.progress), w: o.won === false ? 0 : 1 }, o.breakdown || [], Sala.fantasma.de(o.duel.g, { bid: o.duel.bid }));
    return { pos: 0, id: null };
  }
  function acaba(D, me, contas, f) {
    duel.saveMine(D.bid, me);
    if (!fila().some(f => f.id === D.oid)) store.set("amigos:fila", fila().concat(f && (D.espera || gameById(D.g).duelProva) ? { id: D.oid, res: me, f } : { id: D.oid, res: me }));
    const box = janelaFim(D, me, contas); recusa = "";
    entrega().then(ok => {
      const x = ((S() || {}).duelos || []).find(y => y.id === D.oid);
      if (!ok) { toast("Sem ligação: o resultado fica guardado e segue quando houver rede.", 4500); return; }
      if (!x) { toast("Este duelo já não existe: foi anulado ou passou do prazo.", 4500); return; }
      if (!x.eu && recusa) { toast(recusa, 5000); return; }
      /* A outra pessoa jogou entretanto: a janela passa a mostrar quem ganhou. */
      if (D.espera && x.r != null && box.isConnected) janelaFim(Object.assign(dados(x), { espera: false }), x.eu, contas, x.r);
    });
  }
  function janelaFim(D, me, contas, certo) {
    const g = gameById(D.g), r = D.espera ? null : certo != null ? certo : duel.cmp(D.g, me, D), box = el("div", { class: "result" });
    box.innerHTML = '<p class="duel-head">' + esc(g.name) + " · " + esc(duel.label(D.g, D.d)) + "</p>" +
      (r == null ? '<div class="big">' + (g.pts ? g.pts(me.s) : fmtNum(me.s) + "<small>pts</small>") + "</div>" + '<div class="badge muted">Falta ' + esc(D.n) + " jogar</div>" : duel.vs(D, me, r)) +
      (contas.length ? '<div class="breakdown">' + contas.map(l => "<div><span>" + esc(l[0]) + "</span><span>" + esc(l[1]) + "</span></div>").join("") + "</div>" : "") +
      (r == null ? '<p class="hint">Quando ' + esc(D.n) + " jogar, o resultado aparece em Amigos.</p>" : "");
    modal.open({ title: r == null ? "Está feito" : r > 0 ? "Ganhaste o duelo" : r < 0 ? "Duelo perdido" : "Empate", body: box,
      actions: [{ label: "Amigos", onClick: () => { Sala.go(""); setTimeout(mostrar, 60); } }, r == null ? { label: "Fechar", primary: true } : { label: "Desforra", primary: true, close: false, onClick: () => { desforra(D.amigo, D.g, D.d); } }] });
    if (r > 0) { sound.win(); vibrate([30, 60, 30, 60, 80]); fx.confetti(); } else { sound.line(); vibrate(30); }
    return box;
  }
  let aDesforrar = false;
  async function desforra(id, jogo, modo) {
    if (aDesforrar) return; aDesforrar = true;
    const r = await pede("duelos", { acao: "criar", para: [id], jogo, modo, tab: tabuleiro(jogo, modo) }); aDesforrar = false;
    if (!r.ok) { if (r.erro) toast(r.erro, 4500); return; }
    modal.close(true); Sala.go("amigos/" + r.data.criados[0]);
  }
  /* Um duelo acabado, visto da lista. */
  function comparar(x) {
    const D = dados(x), g = gameById(x.jogo), box = el("div", { class: "result" });
    box.innerHTML = '<p class="duel-head">' + esc(g.name) + " · " + esc(duel.label(x.jogo, x.modo)) + "</p>" + duel.vs(D, x.eu, x.r);
    modal.open({ title: "Duelo com " + D.n, body: box, onClose: voltar, actions: [{ label: "Voltar" }, amigo(x.amigo) ? { label: "Desforra", primary: true, close: false, onClick: () => { desforra(x.amigo, x.jogo, x.modo); } } : null].filter(Boolean) });
  }

  /* ---------- Convites ---------- */
  const CONV = /AMI-[0-9A-Z]{5}-?[0-9A-Z]{5}(?![0-9A-Z])/i;
  const codigoEm = t => (CONV.exec(String(t)) || [null])[0];
  const linkDe = c => Sala.SITE + "#/amigo/" + c;
  async function convidar(b, novo) {
    if (b) { if (b.disabled) return; b.disabled = true; }
    const r = await OL.api("POST", "convite", { novo: !!novo }, OL.sessao());
    if (b) b.disabled = false;
    if (r.status === 401) { modal.close(true); OL.sessaoTerminou(); return; }
    if (!r.ok || !r.data.codigo) { toast(OL.erroDe(r, "Não foi possível criar o convite. Tenta outra vez."), 4000); return; }
    const c = r.data.codigo, link = linkDe(c), texto = "Junta-te a mim na Sala de Espera, para nos desafiarmos nos jogos:\n" + link + "\nNa app instalada: Amigos e escreve " + c;
    const box = el("div", { class: "am" }, "<p>Quem abrir o link, ou escrever o código em <b>Amigos</b>, entra logo na tua lista.</p>" + '<div class="duel-code" aria-label="Código de convite">' + esc(c) + "</div>" +
      '<p class="bk-note">O mesmo convite serve para várias pessoas. Manda-o só a quem conheces; se foi parar a quem não devia, faz um novo e o antigo deixa de valer.</p>');
    box.appendChild(botao("Fazer um convite novo", x => convidar(x, true), "ghost"));
    const acoes = [{ label: "Copiar código", close: false, onClick: () => { copyText(c, "Código copiado."); } }, { label: "Copiar mensagem", close: false, primary: !navigator.share, onClick: () => { copyText(texto); } }];
    if (navigator.share) acoes.push({ label: "Partilhar…", primary: true, close: false, onClick: () => { navigator.share({ text: texto }).catch(() => {}); } });
    if (novo) toast("Convite novo. O anterior deixou de valer.");
    modal.open({ title: "Convidar", body: box, className: "am-m", onClose: voltar, actions: acoes });
  }
  /* Link de convite aberto (#/amigo/<código>): diz de quem é e, conforme o caso, aceita, pede conta ou leva para a app instalada. */
  async function convite(texto) {
    const c = codigoEm(texto);
    if (!OL.ATIVO) return mostrar();
    const r = c ? await OL.api("GET", "convite?codigo=" + encodeURIComponent(c)) : { status: 404, ok: false, data: {} };
    if (!r.ok) { modal.open({ title: "Convite", body: "<p>" + esc(OL.erroDe(r, "Este convite já não vale. Pede um novo a quem to mandou.")) + "</p>", actions: [{ label: "Fechar", primary: true }] }); return; }
    const de = r.data.alcunha, dentro = OL.ligado(), fora = Sala.needPass();
    const box = el("div", { class: "am" }, "<p><b>" + esc(de) + "</b> quer juntar-te aos amigos: desafiam-se para o mesmo tabuleiro e veem, todos os dias, como correu o desafio a cada um.</p>" +
      (dentro ? "" : '<p class="bk-note">Precisas de uma conta: uma alcunha e uma palavra-passe, sem email.</p>') +
      (fora ? '<p class="bk-note">Se tens a Sala de Espera instalada, copia o código, abre a app, toca em <b>Amigos</b> e escreve-o lá: o browser guarda tudo à parte.</p><div class="duel-code">' + esc(c.toUpperCase()) + "</div>" : ""));
    const depois = f => () => { store.set("amigos:convite", { c, em: Date.now() }); setTimeout(f, 0); };
    const acoes = [];
    if (fora) acoes.push({ label: "Copiar código", close: false, onClick: () => { copyText(c.toUpperCase(), "Código copiado. Abre a app e toca em Amigos."); } });
    if (dentro) acoes.push({ label: "Aceitar", primary: true, onClick: () => { setTimeout(() => aceita(c), 0); } });
    else acoes.push({ label: "Já tenho conta", onClick: depois(OL.showLogin) }, { label: "Criar conta", primary: true, onClick: depois(OL.showJoin) });
    modal.open({ title: "Convite de " + de, body: box, className: "am-m", actions: acoes });
  }
  async function aceita(c) {
    const r = await pede("amigos", { acao: "convite", codigo: c });
    if (r.ok) { sound.azulejo(); mostrar(); toast(juntou(r.data), 4000); } else if (r.erro) { mostrar(); toast(r.erro, 4500); }
  }
  /* Entrou-se numa conta (js/online.js): cumpre o convite que ficou à espera e volta à janela dos amigos, se foi daí que se veio. */
  let querAmigos = false;
  function entrou() {
    Sala.avisos.acerta();
    const p = store.get("amigos:convite", null), q = querAmigos; querAmigos = false; store.del("amigos:convite");
    if (Sala.mesas.entrou()) return void atualiza(true);
    if (p && Date.now() - p.em < 864e5) return void aceita(p.c);
    if (q) mostrar(); else atualiza(true);
  }

  Sala.amigos = { mostrar, menu, atualiza, abrir, fim, escolher, convite, entrou, limpar, mesas, azulejo, escolha, lista: () => (S() || {}).amigos || [] };
  setTimeout(() => atualiza(), 1200);
})();
