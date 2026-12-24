/* Bólide — a sala das corridas com amigos, do lado deste aparelho: a ligação em direto ao servidor, quem lá está, a chamada para a corrida e as horas.
   O servidor é corridas/ (um Worker na Cloudflare); a corrida anda em js/logic/aparelho.js e vê-se em corrida.js; abrir e entrar em salas está em convite.js.
   A ligação dura enquanto o Bólide está aberto, seja qual for o separador: quem espera pelos outros pode ir treinando no contra-relógio, e a corrida vem chamá-lo. */
import "../logic/corrida.js";
import "../logic/rede.js";
import "../logic/aparelho.js";
import { EQUIPAS, cor } from "./rivais.js";
import { voltas, rol } from "./corrida.js";
import * as CV from "./convite.js";

const { aparelho, rede: { VERSAO }, corrida: { NIVEIS } } = SalaLogica, { el, esc, toast, modal, ui, sound, vibrate } = Sala, OL = Sala.online, agora = () => performance.now();
const CALADA = 25e3, RESPOSTA = 10e3, SURDA = 4e3, VELA = 10 * 6e4; /* ms: na sala, pergunta-se de vez em quando se ainda há ligação, e espera-se isto pela resposta; numa corrida, há sempre notícias; e o ecrã não se apaga até haver sossego há tanto tempo */
const VOLTAS = [1, 3, 5, 10], CARROS = [0, 4, 6, 8, 10], PARTIDAS = [["frente", "À frente"], ["meio", "A meio"], ["tras", "Em último"]], ESTRELA = '<svg class="bo-manda" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4h13l-3 4 3 4H7"/></svg>';

/* J: o que o jogo.js empresta. Devolve o que ele chama. */
export function amigos(J) {
  const { D, M, K, bt, poe, guarda } = J; let ws = null, sala = null, fim = false, tentou = 0, tLiga = 0, tPista = 0, ouvida = 0, perguntou = 0, horasEm = 0, vigia = agora(), quer = 0, ocupado = false, voltou = false, corrida = null, partida = null, tabela = null, feito = "", grelha = "", aMudar = null, surda = false, motivo = "";
  /* motivo: por que não se está ligado a esta sala, se não é só falta de rede: "noutro" sítio, app "velha" */
  const envia = d => { if (ws && ws.readyState === 1) ws.send(typeof d === "string" || d instanceof Uint8Array ? d : JSON.stringify(d)); }, eu = () => sala.eu, manda = () => !!sala && sala.dono === sala.eu, dono = () => (sala.gente.find(g => g.id === sala.dono) || {}).n || "quem abriu a sala", la = () => sala ? sala.gente.filter(g => g.l) : [];
  const ap = aparelho({ agora, envia, novas(t) { if (t === "toma") J.salta(); } }), aCorrer = () => !!ap.R && !ap.final && (K.X === ap.R || !!K.F && K.F === ap.R);

  /* ---------- A ligação ----------
     Se cai, volta-se a tentar, cada vez com mais calma. Se o servidor já não conhece o bilhete, pede-se outro lugar na mesma sala; se a sala já não existe, acabou. */
  function liga() {
    clearTimeout(tLiga); const b = CV.bilhete(); if (ws || fim || motivo || !b || document.hidden) return; let abriu = false; const w = ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/corrida?codigo=" + b.codigo); w.binaryType = "arraybuffer"; ouvida = agora(); perguntou = 0;
    w.onopen = () => { abriu = true; ouvida = agora(); envia({ t: "ola", b: b.b, v: VERSAO }); acertaHoras(); };
    w.onmessage = e => { if (w !== ws) return; ouvida = agora(); perguntou = 0; if (typeof e.data === "string") texto(e.data); else ap.bytes(e.data); };
    w.onclose = e => { if (w !== ws) return; ws = null; perdeu(e.code, abriu); };
  }
  function desliga() { clearTimeout(tLiga); const w = ws; ws = null; if (w) try { w.close(1000); } catch (e) {} }
  function perdeu(c, abriu) {
    if (fim || c === 4000) return; if (c === 4001 || c === 4006) { motivo = c === 4001 ? "noutro" : "velha"; return refaz(); } if (c === 4003) return acabou("Quem manda na sala tirou-te da lista."); if (c === 4004) return void outroLugar();
    const k = tentou++; if (!abriu && k > 1) return void aindaHa(); refaz(); clearTimeout(tLiga); tLiga = setTimeout(liga, [500, 1000, 2000, 4000][Math.min(k, 3)]);
  }
  /* Nem chegou a ligar: não há rede ou já não há sala? */
  async function aindaHa() { const b = CV.bilhete(); if (!b) return acabou(); const r = await OL.api("GET", "corrida?codigo=" + b.codigo); if (fim || ws) return; if (r.status === 404) return acabou("Esta sala já fechou."); refaz(); clearTimeout(tLiga); tLiga = setTimeout(liga, 4000); }
  async function outroLugar() {
    const b = CV.bilhete(); if (!b) return acabou(); if (voltou) return acabou("Esta sala já fechou."); voltou = true; const r = await CV.entra(b.codigo, b.nome); if (fim || ws) return;
    if (r.ok) return liga(); if (r.status && r.status < 500 && r.status !== 429) return acabou(r.status === 404 ? "Esta sala já fechou." : OL.erroDe(r, "Já não podes voltar a esta sala.")); voltou = false; clearTimeout(tLiga); tLiga = setTimeout(liga, 4000); refaz();
  }
  /* Já não se está em sala nenhuma. */
  function acabou(porque) { desliga(); CV.esquece(); sala = corrida = partida = tabela = null; motivo = grelha = ""; tentou = 0; voltou = surda = false; const X = K.X && K.X.rede; ap.larguei(); if (X) J.menu(); else { if (J.aqui()) fundo(); refaz(); } if (porque) toast(porque, 5000); }

  /* ---------- O que chega ---------- */
  function texto(t) {
    if (t === ".") return; let m = null; try { m = JSON.parse(t); } catch (e) { return; }
    if (m.t === "sala") chegouSala(m); else if (m.t === "corrida") chama(m); else if (m.t === "partida") { partida = m; ap.partida(m); } else if (m.t === "tabela") { tabela = m; aplica(m); }
  }
  function chegouSala(m) {
    const antes = sala; sala = m; tentou = 0; voltou = false; vigia = agora(); if (manda()) { const { voltas, nivel, carros, partida } = m.opc; M.sala = { voltas, nivel, carros, partida }; guarda(); }
    if (antes) for (const g of m.gente) if (g.l && g.id !== m.eu && !antes.gente.some(q => q.id === g.id && q.l)) { D.fala.textContent = g.n + " entrou na sala."; if (J.aqui()) sound.place(); else if (J.modo() !== "fim" && !(K.X && K.X.rede)) toast(g.n + " entrou na sala do Bólide.", 3500); }
    if (J.aqui()) { fundo(); seguePista(); } J.acorda(); refaz();
  }
  function aplica(m) { const antes = ap.final; ap.aplica(m); if (ap.final && !antes) { K.acabou(); if (J.aqui()) fundo(); refaz(); } }
  /* As horas do servidor: umas perguntas seguidas, e fica-se com a resposta mais rápida. */
  function acertaHoras() { horasEm = agora(); for (let j = 0; j < 5; j++) setTimeout(() => { if (!fim) ap.pergunta(); }, j * 120); }

  /* Chamada para a corrida, onde quer que se esteja. Quando se volta à mesma (caiu a ligação), diz-se só que se está cá; se foi a página que se abriu a meio, o servidor entrega o carro. */
  async function chama(c) {
    if (ap.cfg && ap.cfg.r === c.r) { if (ap.eu) envia({ t: "pronto", r: c.r }); return; } const novo = sala.fase === "corre", corro = c.gente.some(g => g.id === eu()); corrida = c; partida = tabela = null; acertaHoras();
    if (corro) { modal.close(true); if (J.modo() === "corre" && !novo) toast("A corrida com os teus amigos vai começar.", 3000); if (!await vai(c.pista)) return; } else { if (K.X && K.X.rede) J.menu(); if (J.pista() !== c.pista) { if (J.aqui()) await vai(c.pista); else return; } }
    if (corrida !== c || fim) return; ap.monta(c, eu(), novo); if (partida) ap.partida(partida); if (tabela) ap.aplica(tabela);
    if (corro) { J.corre(ap); requestAnimationFrame(() => requestAnimationFrame(() => { if (corrida === c) envia({ t: "pronto", r: c.r, novo: novo ? 1 : 0 }); })); } else if (J.aqui()) fundo();
  }
  /* Põe o jogo na pista pedida. Só se muda uma de cada vez. */
  async function vai(id) { while (aMudar) await aMudar; if (fim) return false; if (J.pista() !== id) { aMudar = J.mudaPista(id); try { await aMudar; } finally { aMudar = null; } } return !fim && J.pista() === id; }
  /* Na sala, todos veem a pista que quem manda escolheu; se andar a experimentar uma e outra, espera-se que se decida. */
  function seguePista() { clearTimeout(tPista); if (sala && sala.fase === "sala" && J.aqui() && sala.opc.pista !== J.pista()) tPista = setTimeout(() => { if (sala && sala.fase === "sala" && J.aqui()) vai(sala.opc.pista); }, 600); }
  function pista(id) { if (!sala) return void vai(id); if (!manda()) return; sala.opc.pista = id; envia({ t: "opc", pista: id }); vai(id); }

  /* De segundo a segundo: as horas, durante a corrida, e se a ligação ainda está viva. */
  const bate = setInterval(() => {
    const t = agora(); J.acorda(); if (!ws || ws.readyState !== 1 || document.hidden) { if (surda || !aCorrer()) return; surda = true; return K.avisa("Sem ligação", "A tentar outra vez", "mau", 1e9); } const ha = t - ouvida;
    if (aCorrer()) { if (t - horasEm > 2000) { horasEm = t; ap.pergunta(); } if (surda && ha < 1000) { surda = false; K.avisa("Ligação de volta", "", "bom", 1.8); } if (ap.t0 && ha > SURDA) morta(); }
    else if (perguntou ? t - perguntou > RESPOSTA : false) morta(); else if (!perguntou && ha > CALADA) { perguntou = t; envia("."); }
  }, 1000);
  function morta() { desliga(); perdeu(1006, true); }
  function escondido(h) {
    if (h) return envia({ t: "fora" }); ap.horas.esquece(); vigia = agora(); if (!ws) { tentou = 0; return liga(); } acertaHoras(); envia({ t: "aqui" }); const w = ws, t = agora(); setTimeout(() => { if (ws === w && ouvida < t && !document.hidden) morta(); }, 3000); /* o telemóvel pode ter cortado a ligação sem dizer nada */
  }

  /* ---------- Abrir, entrar e sair ---------- */
  async function abrir() {
    if (ocupado || sala) return; if (!OL.ligado()) { quer = agora(); return CV.precisaConta(); } ocupado = true; refaz(true);
    const r = await CV.abre(Object.assign({ nivel: K.G.nivel, voltas: 3, carros: 6, partida: "meio" }, M.sala, { pista: J.pista() })); ocupado = false; if (fim) return; if (r === "conta") { quer = agora(); CV.precisaConta(); } else if (r) toast(r, 4500); else entrou(); refaz(true);
  }
  function entrou() { desliga(); motivo = ""; tentou = 0; voltou = false; sala = null; vigia = agora(); liga(); refaz(true); }
  const comConta = () => { if (quer && agora() - quer < 6e5 && J.aqui()) { quer = 0; setTimeout(abrir, 0); } }; addEventListener("sala:conta", comConta);
  function sair() {
    const X = K.X && K.X.rede && !K.X.eu.fim; modal.open({ title: "Sair da sala?", body: "<p>" + (X ? "O computador fica com o teu carro até ao fim da corrida." : "Para voltares a entrar, precisas do código " + esc((CV.bilhete() || sala || {}).codigo || "") + ".") + "</p>", actions: [{ label: "Ficar" }, { label: "Sair", primary: true, close: false, onClick: () => { modal.close(true); envia({ t: "sai" }); acabou(); } }] });
  }
  /* O botão grande, na sala e no resultado (e o do comando de jogos): só quem manda parte. */
  function parte() { if (J.aqui() ? !sala : false) return void abrir(); if (!pronta()) return; envia({ t: "comeca" }); const b = D.acoes.querySelector(".primary"); if (b) { b.disabled = true; setTimeout(() => { b.disabled = false; }, 2500); } }
  /* Pode-se partir? Só quem manda, com alguém contra quem correr, e quando já não há ninguém a correr. */
  const pronta = () => manda() && !!ws && (sala.fase === "sala" ? Math.max(la().length, sala.opc.carros) > 1 && la().length > 0 : sala.fase === "corre" && !!K.X && K.X === ap.R && !faltam().length), faltam = () => ap.R && !ap.final ? ap.R.gente.filter(k => !k.fim && !k.auto && k !== ap.eu) : [];

  /* ---------- A sala no ecrã ---------- */
  const nivel = id => (NIVEIS.find(n => n.id === id) || NIVEIS[0]).nome;
  function resumo(o) { const n = Math.max(o.carros, la().length), so = n <= la().length; return voltas(o.voltas).replace(/^1 volta$/, "Uma volta") + (so ? ", sem carros do computador" : ", " + n + " carros na pista, o computador no nível " + nivel(o.nivel).toLowerCase()); }
  /* Por trás do painel: os carros de quem está na sala, na grelha; ou a corrida que já começou. */
  function fundo() {
    if (!sala) { grelha = ""; return K.fundo(null); } if (ap.R && !ap.final && sala.fase === "corre" && ap.cfg.pista === J.pista()) { if (!K.F || K.F !== ap.R) { grelha = ""; K.fundo({ ap }); } return; }
    const gente = la().map(g => ({ id: g.id, nome: g.n, curto: g.n, c: g.c })), k = JSON.stringify([gente, J.pista()]); if (!gente.length || k === grelha && K.F && !K.F.rede) return; grelha = k; K.fundo({ gente, meu: eu() }); J.mexeu();
  }
  /* Volta a desenhar o painel, se alguma coisa mudou. Quem lá anda com o teclado fica onde estava. */
  function refaz(sempre) {
    const m = J.modo(); if (!J.aqui() && !(m === "fim" && K.X && K.X.rede)) return; const id = JSON.stringify([m, sala && [sala.gente, sala.opc, sala.fase, sala.dono], ap.final, !!ws || tentou < 2, motivo, ocupado, faltam().map(k => k.n)]); if (id === feito && !sempre) return; feito = id;
    const f = document.activeElement, k = f && J.R.contains(f) && (f.dataset.k || f.textContent); J.painel(); if (k) { const n = [...J.R.querySelectorAll(".bo-lado button")].find(b => (b.dataset.k || b.textContent) === k); if (n) n.focus(); }
  }
  const diz = (t, c = "") => { const p = el("p", { class: "bo-espera " + c, role: "status" }); p.textContent = t; D.acoes.appendChild(p); return p; };
  function painel() {
    const q = K.quadro; q.innerHTML = ""; feito = ""; if (!OL.ATIVO) { poe(D.perg, "Corridas com amigos"); q.appendChild(el("p", { class: "bo-texto" }, "Só funcionam em saladeespera.pages.dev.")); return void bt("Opções", J.opcoes, "", J.ICO.opcoes); }
    if (!CV.bilhete()) return fora(q); if (!sala || motivo) return aLigar(q);
    const l = sala.gente, o = sala.opc; poe(D.perg, l.length > 1 ? "Na sala" : "A sala está aberta"); D.dados.textContent = resumo(o);
    const c = el("div", { class: "bo-convite" }, "<span>Código</span><b></b>"), i = el("button", { type: "button", class: "btn", "data-k": "convite" }, ui.ICON.share + "<span>Convidar</span>"); c.children[1].textContent = sala.codigo; i.onclick = () => { sound.tap(); CV.partilha(sala.codigo); }; c.appendChild(i); q.appendChild(c);
    const u = el("div", { class: "bo-gente", role: "group", "aria-label": "Quem está na sala" }); for (const g of l) u.appendChild(pessoa(g)); q.appendChild(u); const outros = la().length > 1;
    if (!ws && tentou > 1) diz("Sem ligação. A tentar outra vez…", "mau"); else if (sala.fase === "corre" && !sala.gente.some(g => g.id === eu() && ap.eu && !ap.final)) diz("Estão a correr. Entras na próxima."); else if (sala.fase === "corre") diz(faltam().length ? "Ainda a correr: " + rol(faltam().map(k => k.nome)) + "." : "A corrida está a acabar."); else if (sala.fase === "prepara") diz("A preparar a corrida…");
    else if (!manda()) diz("À espera que " + dono() + " comece."); else if (outros) { bt("Começar", parte, "primary"); D.acoes.lastChild.disabled = !pronta(); } else { i.classList.add("chama"); diz("Convida os teus amigos: entram só com o link."); }
    if (manda()) bt("Corrida", escolhas, "", ICONE); bt("Opções", J.opcoes, "", J.ICO.opcoes); bt("Sair", sair, "", ui.ICON.flag);
  }
  const ICONE = '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 5h14l-2.500 4L19 13H5"/></svg>';
  function fora(q) {
    poe(D.perg, "Corridas com amigos"); q.appendChild(el("p", { class: "bo-texto" }, "Cada um no seu telemóvel ou computador, todos na mesma pista. Abre uma sala e manda o convite: cabem dez pessoas, e o computador completa a grelha."));
    bt(ocupado ? "A abrir…" : "Abrir uma sala", abrir, "primary"); D.acoes.lastChild.disabled = ocupado; bt("Tenho um código", () => { sound.tap(); CV.pedeCodigo(entrou); }); bt("Opções", J.opcoes, "", J.ICO.opcoes);
  }
  function aLigar(q) {
    poe(D.perg, "Corridas com amigos"); const t = motivo === "noutro" ? "Esta sala ficou aberta noutro sítio com o teu lugar." : motivo === "velha" ? "Há uma versão nova da app. Fecha-a e volta a abrir para correres com amigos." : tentou > 1 ? "Sem ligação à sala. A tentar outra vez…" : "A entrar na sala…"; q.appendChild(el("p", { class: "bo-texto", role: "status" }, t));
    if (motivo === "noutro") bt("Continuar aqui", entrou, "primary"); bt("Opções", J.opcoes, "", J.ICO.opcoes); bt("Sair", sair, "", ui.ICON.flag);
  }
  /* Uma pessoa da sala. Na sua linha escolhe-se a pintura; quem manda pode tirar alguém. */
  const pinta = (n, c) => { const { base, clara, viva } = EQUIPAS[c] || EQUIPAS.casa, f = q => "rgb(" + q.join() + ")"; n.style.background = "linear-gradient(100deg," + f(base) + " 52%," + f(clara) + " 53% 74%," + f(viva) + " 75%)"; return n; };
  function pessoa(g) {
    const sou = g.id === eu(), t = !g.l ? "Fora da sala" : g.f ? "Com a app fechada" : sala.r && (g.p || g.v) ? g.p + (g.p === 1 ? " ponto" : " pontos") + (g.v ? ", " + g.v + (g.v === 1 ? " vitória" : " vitórias") : "") : sou ? "Escolhe a pintura" : g.id === sala.dono ? "Manda na sala" : "Pronto a correr", faz = sou ? pinturas : manda() ? () => tira(g) : null;
    const b = el(faz ? "button" : "div", Object.assign({ class: "bo-pessoa" + (sou ? " eu" : "") + (g.l && !g.f ? "" : " ausente"), "data-k": "p" + g.id }, faz ? { type: "button", "aria-label": g.n + ", " + (g.id === sala.dono ? "manda na sala, " : "") + t.toLowerCase() + ". " + (sou ? "Mudar a pintura do carro" : "Tirar da sala") } : {}), "<i></i><b></b><small></small>" + (g.id === sala.dono ? ESTRELA : ""));
    pinta(b.children[0], g.c); b.children[1].textContent = g.n; b.children[2].textContent = t; if (faz) b.onclick = () => { sound.tap(); faz(); }; return b;
  }
  function tira(g) { modal.open({ title: "Tirar " + g.n + " da sala?", body: "<p>Fica sem lugar e sem os pontos.</p>", actions: [{ label: "Cancelar" }, { label: "Tirar", primary: true, onClick: () => envia({ t: "tira", id: g.id }) }] }); }
  function pinturas() {
    if (sala.fase !== "sala") return void toast("Mudas a pintura quando esta corrida acabar."); const u = el("div", { class: "bo-pinturas", role: "radiogroup", "aria-label": "Pintura do carro" });
    for (const c in EQUIPAS) { const g = sala.gente.find(q => q.c === c), meu = g && g.id === eu(), b = el("button", { type: "button", role: "radio", "aria-checked": String(!!meu) }, "<i></i><b></b><small></small>"); pinta(b.children[0], c); b.children[1].textContent = EQUIPAS[c].equipa; b.children[2].textContent = meu ? "O teu carro" : g ? "É de " + g.n : ""; b.disabled = !!g && !meu; b.onclick = () => { sound.tap(); if (!meu) envia({ t: "cor", c }); modal.close(); }; u.appendChild(b); }
    modal.open({ title: "Pintura do carro", body: u });
  }
  /* A corrida que se vai correr: escolhe quem manda. */
  function escolhas() {
    const o = Object.assign({}, sala.opc), c = el("div", { class: "bo-opc" }), linha = (t, k, itens, sub) => { c.appendChild(el("div", { class: "field col" }, '<span class="lbl">' + t + (sub ? "<small>" + sub + "</small>" : "") + "</span>")).appendChild(ui.seg(itens.map(([id, label]) => ({ id, label: String(label) })), o[k], v => { o[k] = v; if (sala) sala.opc[k] = v; envia({ t: "opc", [k]: v }); }, t)); }; sound.tap();
    linha("Voltas", "voltas", VOLTAS.map(v => [v, v])); linha("Carros na pista", "carros", CARROS.map(v => [v, v || "Só nós"]), "O computador completa a grelha até este número."); linha("Nível do computador", "nivel", NIVEIS.map(n => [n.id, n.nome])); linha("Partimos", "partida", PARTIDAS, "Onde ficamos na grelha. Entre nós, sorteia-se; nas corridas a seguir, quem ficou atrás parte à frente.");
    modal.open({ title: "Corrida", body: c, actions: [{ label: "Pronto", primary: true }], onClose: () => refaz(true) });
  }
  /* Os botões por baixo da classificação, no fim: a próxima começa quando todos tiverem chegado. */
  function acabei(partilha) {
    const f = faltam(); D.acoes.innerHTML = ""; feito = ""; if (f.length) diz("Ainda a correr: " + rol(f.map(k => k.nome)) + "."); else if (sala && manda()) { bt("Outra corrida", parte, "primary", J.ICO.outra); D.acoes.lastChild.disabled = !pronta(); } else diz(sala ? "À espera que " + dono() + " comece outra." : "A sala fechou.");
    bt("Voltar à sala", J.menu, "", ICONE); bt("Partilhar", partilha, "", ui.ICON.share);
  }

  liga();
  return {
    painel, parte, sair, pista, fundo: () => { grelha = ""; fundo(); seguePista(); }, escondido, entrou, fim: acabei, get manda() { return !sala || manda(); }, get acordado() { return !!ws && agora() - vigia < VELA; }, get sala() { return sala; },
    fecha() { fim = true; clearInterval(bate); clearTimeout(tPista); removeEventListener("sala:conta", comConta); desliga(); }, _: { ap, get ws() { return ws; }, envia, liga }
  };
}
