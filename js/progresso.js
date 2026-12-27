/* Sala de Espera — o progresso na conta: recordes, medalhas, vitrina, desafios do dia e jogos a meio seguem com quem tem conta.
   O aparelho continua a mandar: tudo funciona sem rede, e a conta guarda uma cópia (functions/api/progresso.js), no mesmo formato do
   código de "Levar o progresso" (js/backup.js). Antes de escrever, junta-se o que os outros aparelhos lá puseram (js/logic/progresso.js).
   Só se mexe no que está guardado aqui com o menu à vista; a meio de um jogo, no máximo envia-se.
   Guarda em "sde-conta" (fora do prefixo, para não ir nas exportações):
   { id: a conta, v: versão na conta, base: o que lá estava nessa versão, ap: este aparelho, seq: número do último envio,
     pend: envio de que ainda não se soube a resposta, em: quando, desligado, perguntar }. */
(function () {
  "use strict";
  const { el, esc, toast, modal, store, backup, casino } = Sala, L = SalaLogica.progresso, CHAVE = "sde-conta", PFX = "sde:", MAX = 400000, APARELHOS = 10;
  const le = () => { try { const e = JSON.parse(localStorage.getItem(CHAVE) || "null"); return e && typeof e === "object" ? e : {}; } catch (e) { return {}; } };
  function guarda(E) { try { localStorage.setItem(CHAVE, JSON.stringify(E)); return true; } catch (e) { return false; } }
  const novoId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), x => x.toString(36).padStart(2, "0")).join("").slice(0, 12);
  const jogos = () => Sala.games.map(g => g.id), podeSer = () => Sala.online && Sala.online.ATIVO && !(Sala.moving && Sala.moving.active());

  /* ---------- Entre o armazenamento e os valores ---------- */
  const valores = d => { const o = {}; for (const k in d) try { o[k.slice(PFX.length)] = JSON.parse(d[k]); } catch (e) {} return o; };
  const textos = o => { const d = {}; for (const k in o) d[PFX + k] = JSON.stringify(o[k]); return d; };
  /* O que deste aparelho vai para a conta, já limpo como sai do código. */
  function daqui() {
    Sala.duel.data(); /* passa os rivais guardados à moda antiga para a forma de agora */
    const v = valores(backup.filtra(backup.snapshot())), l = jogos(), o = {};
    for (const k in v) if (L.vai(k, l)) { const x = L.limpa(k, v[k]); if (x !== undefined) o[k] = x; }
    return o;
  }
  /* Escreve o conjunto junto. Devolve se mudou alguma coisa. Se não couber, fica tudo como estava. */
  function escreve(novo, antes) {
    const copia = backup.snapshot();
    try { return poe(novo, antes); } catch (e) { for (const k in backup.snapshot()) localStorage.removeItem(k); for (const k in copia) localStorage.setItem(k, copia[k]); throw e; }
  }
  function poe(novo, antes) {
    let mudou = false; const l = jogos();
    for (const k in novo) if (!L.igual(novo[k], antes[k]) && L.vai(k, l)) { mudou = true; if (k === "settings") { if (!Sala.settings.name && novo[k].name) Sala.setSetting("name", novo[k].name); } else if (!store.set(k, L.repoe(k, novo[k], store.get(k, null)))) throw new Error("sem espaço"); }
    for (const k in antes) if (!(k in novo)) { mudou = true; store.del(k); }
    if (!mudou) return false;
    Sala.games.forEach(g => { if (g.esquece) g.esquece(); }); casino.rele(); Sala.painel.esquece();
    return true;
  }
  /* O que veio de outra versão da app, com jogos que esta não conhece, não se perde ao enviar. */
  const estranhos = o => { const l = jogos(), r = {}; for (const k in o) if (!L.vai(k, l)) r[k] = o[k]; return r; };
  async function abre(cod) { const r = await backup.decode(cod); if (r.err) throw new Error(r.err); return { d: valores(r.data.d), s: r.data.s && typeof r.data.s === "object" ? r.data.s : {} }; }

  /* ---------- Sincronizar ---------- */
  let aCaminho = null, outra = false, espera = 0, visto = 0, perguntado = false, estado = "";
  function agenda(ms) { if (!podeSer()) return; clearTimeout(espera); espera = setTimeout(() => sinc(), ms); }
  function sinc() {
    if (aCaminho) { outra = true; return aCaminho; }
    clearTimeout(espera);
    aCaminho = passo().catch(e => { estado = "erro"; console.warn("Progresso na conta:", e && e.message); return false; }).finally(() => { aCaminho = null; if (outra) { outra = false; agenda(500); } });
    return aCaminho;
  }
  async function passo() {
    const O = Sala.online; if (!podeSer() || !O.ligado() || Sala.importing) return false;
    for (let volta = 0; volta < 4; volta++) {
      let E = le(); const sessao = O.sessao(), r = await O.api("GET", "progresso" + (E.base && E.v ? "?v=" + E.v + "&id=" + E.id : ""), null, sessao);
      if (r.status === 401) { if (sessao === O.sessao()) O.sessaoTerminou(); return false; }
      if (!r.ok) { estado = "rede"; return false; }
      visto = Date.now(); const R = r.data, conta = R.id;
      if (R.desligado) { guarda({ id: conta, ap: E.ap, seq: E.seq, desligado: true }); estado = ""; return false; }
      const base = E.base && E.id === conta ? await abre(E.base) : null, novidade = !base || R.v !== E.v;
      let comum = base, remoto = base;
      if (novidade) {
        remoto = R.dados ? await abre(R.dados) : { d: {}, s: {} };
        /* A resposta ao último envio perdeu-se, mas ele chegou: o que os dois têm em comum é o que ele levava. */
        if (E.pend && base && (remoto.s[E.ap] || [])[0] === E.pend.seq) comum = await abre(E.pend.cod);
      }
      const nova = R.dados || await backup.encode({}); /* daqui até guardar não se espera por nada: ninguém pode mexer a meio */
      if (sessao !== O.sessao() || Sala.importing) return false; /* saiu ou mudou de conta entretanto */
      E = le(); if (!E.ap) { E.ap = novoId(); E.seq = 0; }
      let l = daqui(), trouxe = false;
      if (novidade) {
        if (!Sala.noMenu()) { agenda(5000); estado = "espera"; return false; }
        const outraConta = !!E.id && E.id !== conta;
        if ((outraConta || E.perguntar) && L.temProgresso(l) && (outraConta || (L.temProgresso(remoto.d) && !L.mesmaOrigem(l, remoto.d)))) { estado = "decidir"; if (!perguntado) pergunta(remoto.d); return false; }
        const junto = L.junta(comum && comum.d, l, Object.fromEntries(Object.entries(remoto.d).filter(([k]) => L.vai(k, jogos()))));
        /* Ou se guarda tudo (os dados e a versão a que correspondem) ou nada: só um deles faria contar duas vezes na volta seguinte. */
        const antes = l, velho = le(); if (!guarda({ id: conta, v: R.v, base: nova, ap: E.ap, seq: E.seq, em: E.em })) { estado = "cheio"; return false; }
        try { trouxe = escreve(junto, l); } catch (e) { guarda(velho); estado = "cheio"; return false; }
        l = daqui(); E = le();
        if (trouxe) { Sala.redesenhaMenu(); if (!base && L.temProgresso(remoto.d)) toast("O progresso da tua conta já está neste aparelho" + (L.temProgresso(antes) ? ", junto com o que cá tinhas." : "."), 5000, true); }
      }
      const vai = Object.assign(estranhos(remoto.d), l);
      if (L.igual(vai, remoto.d) && R.v) { E.em = Date.now(); delete E.pend; guarda(E); estado = ""; return true; }
      if (!R.v && !Object.keys(vai).length) return true;
      const seq = (E.seq || 0) + 1, s = Object.fromEntries(Object.entries(remoto.s).filter(([k, x]) => k !== E.ap && Array.isArray(x)).sort((a, b) => b[1][1] - a[1][1]).slice(0, APARELHOS - 1)); s[E.ap] = [seq, Date.now()];
      let cod = await backup.encode(textos(vai), { s });
      if (cod.length > MAX) { for (const k in vai) if (vai[k] && vai[k].log && k.includes(":")) delete vai[k]; cod = await backup.encode(textos(vai), { s }); } /* sem os fantasmas, que são o mais pesado */
      if (cod.length > MAX) { estado = "grande"; return false; }
      E.seq = seq; E.pend = { seq, cod }; if (!guarda(E)) { estado = "cheio"; return false; }
      const p = await O.api("PUT", "progresso", { v: R.v, dados: cod }, sessao);
      if (p.ok) {
        const F = le(); if (F.id !== conta || F.seq !== seq) return false;
        const primeira = !R.v; guarda({ id: conta, v: p.data.v, base: cod, ap: F.ap, seq, em: Date.now() }); estado = "";
        if (primeira && L.temProgresso(vai)) toast("O teu progresso fica agora guardado na conta (ver Definições).", 6000, true);
        return true;
      }
      if (p.status !== 409) { estado = p.status ? "erro" : "rede"; return false; }
    }
    agenda(20000); return false;
  }

  /* ---------- De quem é este progresso? ----------
     Só se pergunta ao entrar com outra conta, ou ao entrar num aparelho que já tinha jogos feitos por fora. */
  function pergunta(remoto) {
    perguntado = true; const c = Sala.online.conta(), nome = "<b>" + esc(c ? c.alcunha : "") + "</b>", tem = L.temProgresso(remoto);
    const decide = juntar => () => {
      const E = le();
      if (!juntar) {
        const tudo = backup.snapshot(), l = jogos(); try { localStorage.setItem(backup.BAK, JSON.stringify({ t: Date.now(), d: tudo, conta: 1 })); } catch (e) { toast("Não há espaço neste aparelho para guardar a cópia. Nada mudou."); return; }
        for (const k in tudo) { const n = k.slice(PFX.length); if (n !== "settings" && L.vai(n, l)) store.del(n); }
        Sala.games.forEach(g => { if (g.esquece) g.esquece(); }); casino.rele(); Sala.painel.esquece(); Sala.redesenhaMenu();
      }
      guarda({ ap: E.ap, seq: E.seq }); sinc();
    };
    modal.open({ title: "Este progresso é teu?", body: "<p>Este aparelho já tem jogos feitos" + (tem ? ", e a conta " + nome + " também tem os dela" : "") + ". " + (tem ? "Se são todos teus, junta-os: os recordes ficam os melhores e as contagens somam." : "Se são teus, guarda-os na conta " + nome + ".") + "</p>" +
      '<p class="bk-note">Se foi outra pessoa que os jogou, escolhe só o da conta. Do que cá está fica uma cópia, e podes voltar atrás em Definições, "Desfazer importação".</p>',
      actions: [{ label: "Só o da conta", onClick: () => { setTimeout(decide(false), 0); } }, { label: tem ? "Juntar tudo" : "Guardar na conta", primary: true, onClick: () => { setTimeout(decide(true), 0); } }] });
  }

  /* ---------- Avisos dos outros ficheiros ---------- */
  const entrou = () => { const E = le(); if (!E.id) { E.perguntar = true; guarda(E); } else if (E.desligado) { delete E.desligado; guarda(E); } perguntado = false; agenda(700); };
  const semBase = () => { const E = le(); guarda({ id: E.id, ap: E.ap, seq: E.seq }); };
  /* Um código importado junta-se ao que está na conta. */
  const importou = () => { if (le().id) semBase(); };
  /* Desfazer volta mesmo atrás: o que está na conta passa a ser o que este aparelho tinha. Se a cópia era de outra pessoa, volta a perguntar. */
  const desfez = b => { if (b && b.conta) guarda({ ap: le().ap, seq: le().seq, perguntar: true }); };
  const esquece = () => { try { localStorage.removeItem(CHAVE); } catch (e) {} estado = ""; };

  /* ---------- Definições ---------- */
  const quando = t => { const d = new Date(t), h = d.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" }); return d.toDateString() === new Date().toDateString() ? "hoje às " + h : "a " + d.toLocaleDateString("pt-PT", { day: "numeric", month: "long" }) + ", às " + h; };
  function settingsField() {
    const O = Sala.online; if (!O || !O.ligado()) return null;
    const E = le(), f = el("div", { class: "field col" }), row = el("div", { class: "bk-row" });
    const FRASE = { rede: " Sem ligação à conta agora: segue quando houver rede.", erro: " O último envio falhou: volta a tentar sozinho.", grande: " É grande demais para guardar na conta: usa Exportar.", cheio: " Este aparelho não tem espaço livre para o fazer.", decidir: " Falta dizeres se o que está neste aparelho é teu." };
    f.innerHTML = '<span class="lbl">Progresso na conta<small>' + (E.desligado ? "Desligado: os recordes, as medalhas e a vitrina ficam só neste aparelho." : "Recordes, medalhas, vitrina e jogos a meio vão contigo: num telemóvel novo, basta entrar na conta." + (E.em ? " Guardado " + esc(quando(E.em)) + "." : "") + (FRASE[estado] || "")) + "</small></span>";
    const b = (t, fn, ghost) => { const x = el("button", { class: "btn" + (ghost ? " ghost" : ""), type: "button" }, t); x.onclick = () => { modal.close(true); setTimeout(fn, 0); }; row.appendChild(x); };
    if (E.desligado) b("Guardar na conta", ligar);
    else {
      b(estado === "decidir" ? "Decidir" : "Guardar agora", async () => { perguntado = false; const ok = await sinc(); if (ok) toast("Progresso guardado na conta."); else if (estado !== "decidir") toast((FRASE[estado] || " Não foi possível guardar agora.").trim(), 4500); });
      b("Deixar de guardar", desligar, true);
    }
    f.appendChild(row); return f;
  }
  async function ligar() {
    const O = Sala.online, r = await O.api("PUT", "progresso", { ligar: true }, O.sessao()); if (!r.ok) { toast(O.erroDe(r, "Não foi possível ligar. Tenta outra vez.")); return; }
    semBase(); if (await sinc()) toast("O teu progresso volta a ficar guardado na conta.");
  }
  function desligar() {
    modal.open({ title: "Deixar de guardar na conta?", body: "<p>A cópia que está na conta é apagada do servidor, e cada aparelho fica com o progresso que já tem. O ranking online e os amigos continuam na mesma.</p>", actions: [{ label: "Cancelar" }, { label: "Deixar de guardar", primary: true, onClick: () => { setTimeout(async () => {
      const O = Sala.online, r = await O.api("DELETE", "progresso", null, O.sessao()); if (!r.ok) { toast(O.erroDe(r, "Não foi possível desligar. Tenta outra vez.")); return; }
      const E = le(); guarda({ id: E.id, ap: E.ap, seq: E.seq, desligado: true }); toast("A cópia na conta foi apagada.");
    }, 0); } }] });
  }

  addEventListener("online", () => agenda(1500));
  document.addEventListener("visibilitychange", () => { if (document.hidden) sinc(); else if (Date.now() - visto > 30000) agenda(600); });
  if (podeSer()) setTimeout(() => sinc(), 1800);
  Sala.progresso = { sinc, agenda, entrou, importou, desfez, esquece, settingsField, daqui };
})();
