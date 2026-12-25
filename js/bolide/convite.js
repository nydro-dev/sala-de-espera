/* Bólide — as salas de corridas com amigos, vistas de fora: abrir uma, entrar com um convite (por link ou código) e guardar o bilhete, que é o que diz ao servidor quem se é.
   Não precisa do 3D nem do jogo aberto: o menu também usa isto, para mostrar um convite (js/app.js e js/amigos.js, através de Sala.corridas). */
const { el, esc, store, settings, setSetting, toast, modal, copyText, sound } = Sala, OL = Sala.online, SALA = "bolide:sala", VALE = 12 * 36e5; /* uma sala nunca dura mais do que isto */
const ONDE = { barlavento: "no Barlavento", linha: "na Linha", planalto: "no Planalto" }, rol = l => l.length > 1 ? l.slice(0, -1).join(", ") + " e " + l[l.length - 1] : l[0] || "";
const pede = (corpo, visita) => OL.api("POST", "corrida", corpo, visita ? "" : OL.sessao()), alcunha = () => OL.ligado() ? (store.get("online", null) || {}).alcunha || "" : "";

/* ---------- O bilhete ----------
   { codigo, b, nome, em, visita }: com ele volta-se ao mesmo lugar da sala depois de fechar a app ou de ficar sem rede. visita: neste aparelho corre outra pessoa, e não a da conta. */
export const bilhete = () => { const s = store.get(SALA, null); return s && s.codigo && s.b && Date.now() - s.em < VALE ? s : null; };
const guarda = (d, nome, visita) => store.set(SALA, { codigo: d.codigo, b: d.bilhete, nome, em: Date.now(), visita: !!visita });
export const esquece = () => store.del(SALA);

export const linkDe = c => Sala.SITE + "#/corrida/" + c;
export function partilha(c) {
  const texto = "Anda correr comigo no Bólide, na Sala de Espera:\n" + linkDe(c) + "\nSe já tens a app instalada, abre lá o Bólide, toca em Amigos e escreve o código " + c + ".";
  if (navigator.share && matchMedia("(pointer: coarse)").matches) navigator.share({ text: texto }).catch(e => { if (!e || e.name !== "AbortError") copyText(texto, "Convite copiado. Cola-o numa mensagem."); }); else copyText(texto, "Convite copiado. Cola-o numa mensagem.");
}

/* ---------- Abrir uma sala ----------
   Devolve "" se correu bem, "conta" se é preciso entrar numa, ou a razão por que não deu. */
export async function abre(opc) { const r = await pede({ acao: "criar", opc }); if (r.ok) { guarda(r.data, alcunha()); return ""; } if (r.status === 401) { OL.sessaoTerminou(); return "conta"; } return OL.erroDe(r, "Não foi possível abrir a sala. Tenta outra vez."); }
export function precisaConta() {
  const vai = f => () => { setTimeout(f, 0); };
  modal.open({ title: "Abrir uma sala", body: "<p>Para abrir uma sala precisas de uma conta: uma alcunha e uma palavra-passe, sem email.</p><p class=\"bk-note\">Quem convidares não precisa de conta. Basta o link e um nome.</p>", actions: [{ label: "Já tenho conta", onClick: vai(OL.showLogin) }, { label: "Criar conta", primary: true, onClick: vai(OL.showJoin) }] });
}

/* ---------- Entrar ---------- */
export async function entra(codigo, nome, visita) {
  const b = bilhete(), meu = b && b.codigo === codigo ? b : {}, v = !!(visita || meu.visita), n = meu.visita ? meu.nome : v ? nome : alcunha() || nome, r = await pede({ acao: "entrar", codigo, nome: n, bilhete: meu.b || "" }, v); if (r.ok) guarda(r.data, n, v); return r;
}

/* Um código escrito numa frase ("é o 7KQ 2M9X, anda"). */
const solto = t => ([...t.matchAll(/(?:^|[^0-9a-z])([0-9a-z]{3}[\s-]?[0-9a-z]{4})(?![0-9a-z])/gi)].map(m => m[1].replace(/[\s-]/g, "").toUpperCase()).find(q => /\d/.test(q) && /[A-Z]/.test(q)) || "");

/* Um convite: de quem é, quem já lá está e o que se vai correr. ja: o que fazer depois de entrar, com o jogo aberto; sem isso, vem de um link e abre-se o jogo. */
export async function convite(t, ja) {
  if (!OL.ATIVO) return void Sala.amigos.mostrar(); let texto = String(t || ""); try { texto = decodeURIComponent(texto); } catch (e) {} const c = Sala.corridas.codigoEm(texto) || solto(texto) || texto.replace(/[\s-]/g, "").toUpperCase().slice(0, 40);
  const r = c ? await OL.api("GET", "corrida?codigo=" + encodeURIComponent(c)) : { ok: false, status: 404, data: {} };
  if (!r.ok) return void modal.open({ title: "Corrida com amigos", body: "<p>" + esc(r.status === 404 ? "Não há nenhuma sala com este código. Ou já fechou, ou falta uma letra: pede o convite outra vez." : OL.erroDe(r, "Não foi possível chegar à sala. Tenta outra vez.")) + "</p>", actions: [{ label: "Fechar", primary: true }] });
  const d = r.data, quem = d.nomes.filter(n => n !== d.de), dentro = d.nomes.includes(d.de), box = el("form", { class: "am am-cartaz duel-in-box", novalidate: true, autocomplete: "off" }), nome = alcunha(), b = bilhete(), dobro = !!nome && d.nomes.includes(nome) && !(b && b.codigo === c), fora = !ja && !dobro && Sala.needPass(); /* dobro: a conta já lá está, noutro aparelho; fora: abriu-se o link no navegador, e pode haver a app instalada */
  box.innerHTML = '<div class="ms-cartaz">' + Sala.cartazInteiro("bolide") + "</div>" + (dobro ? "<p>A tua conta já está nesta sala, noutro aparelho. " + (d.cheia ? "Está cheia, mas podes passar o teu lugar para aqui." : "Se neste vai correr outra pessoa, escreve o nome dela.") + "</p>" :
    "<p><b>" + esc(d.de || "Alguém") + "</b> tem uma sala aberta no Bólide. A corrida é " + (ONDE[d.pista] || "no Barlavento") + ", com " + (d.voltas === 1 ? "uma volta" : d.voltas + " voltas") + ".</p>" +
    "<p>" + (d.cheia ? "Agora está cheia: cabem dez pessoas. Tenta daqui a pouco." : d.aCorrer ? "Estão a correr. Vês o fim desta corrida e entras na próxima." : quem.length ? "Também já lá " + (quem.length > 1 ? "estão " : "está ") + esc(quem.length > 4 ? quem.slice(0, 3).join(", ") + " e mais " + (quem.length - 3) : rol(quem)) + "." : dentro ? "" : "Agora não está lá ninguém, mas podes entrar e esperar.") + "</p>") +
    (nome && !dobro || d.cheia ? "" : '<label class="lbl" for="bo-quem">' + (dobro ? "Quem corre aqui" : "O teu nome") + '</label><input id="bo-quem" class="input" maxlength="16" autocomplete="nickname" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go"><p class="hint">Aparece na classificação e na asa do carro.</p>') +
    '<p class="msg bad" role="alert"></p>' + (fora ? '<p class="bk-note">Podes correr já aqui. Se tens a Sala de Espera instalada, também dá: abre lá o Bólide, toca em <b>Amigos</b>, depois em <b>Tenho um código</b>, e escreve este:</p><div class="duel-code">' + esc(c) + "</div>" : "");
  for (const p of [...box.querySelectorAll("p")]) if (!p.textContent && !p.classList.contains("msg")) p.remove();
  const erro = box.querySelector(".msg"), caixa = box.querySelector("input"); if (caixa && !dobro) caixa.value = settings.name || ""; let aEntrar = false;
  const vai = async eu => { /* eu: quem entra é a pessoa da conta, mesmo que já lá esteja noutro aparelho */
    if (aEntrar) return; const visita = dobro && !eu, n = caixa && !eu ? caixa.value.trim() : nome; if (!n) { erro.textContent = dobro ? "Escreve um nome, ou passa o teu lugar para aqui." : "Escreve o teu nome."; caixa.focus(); return; } aEntrar = true; erro.textContent = ""; sound.tap();
    const q = await entra(c, n, visita); aEntrar = false; if (!q.ok) { erro.textContent = OL.erroDe(q, "Não foi possível entrar. Tenta outra vez."); return; } if (caixa && !dobro && !settings.name) setSetting("name", n); modal.close(true); if (ja) ja(); else Sala.go("bolide/sala");
  };
  box.onsubmit = e => { e.preventDefault(); vai(); };
  modal.open({ title: d.de ? "Corrida de " + d.de : "Corrida com amigos", body: box, className: "am-m", actions: (fora ? [{ label: "Copiar código", close: false, onClick: () => { copyText(c, "Código copiado."); } }] : []).concat(dobro ? { label: "Passar para aqui", primary: d.cheia, close: false, onClick: () => { vai(true); } } : [], d.cheia && dobro ? [] : d.cheia ? { label: "Tentar outra vez", primary: true, close: false, onClick: () => { convite(c, ja); } } : { label: "Entrar", primary: true, close: false, onClick: () => { vai(); } }) });
}
/* A caixa para escrever um código que se recebeu. */
export function pedeCodigo(ja) {
  const box = el("form", { class: "am duel-in-box", novalidate: true, autocomplete: "off" }, '<label class="lbl" for="bo-cod">Código da sala</label><input id="bo-cod" class="input duel-code-in" maxlength="200" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="7KQ2M9X"><p class="hint">Sete letras e números. Também podes colar a mensagem inteira.</p><p class="msg bad" role="alert"></p>'), i = box.querySelector("input"), vai = () => { if (!i.value.trim()) { box.querySelector(".msg").textContent = "Escreve o código que te mandaram."; i.focus(); return; } convite(i.value, ja); };
  box.onsubmit = e => { e.preventDefault(); vai(); }; modal.open({ title: "Tenho um código", body: box, className: "am-m", actions: [{ label: "Cancelar" }, { label: "Seguinte", primary: true, close: false, onClick: vai }] }); setTimeout(() => i.focus(), 60);
}
