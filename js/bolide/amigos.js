/* Bólide — a sala das corridas com amigos, do lado deste aparelho: a ligação em direto ao servidor, quem lá está, a chamada para a corrida e as horas.
   O servidor é corridas/ (um Worker na Cloudflare); a corrida anda em js/logic/aparelho.js e vê-se em corrida.js; abrir e entrar em salas está em convite.js.
   A ligação dura enquanto o Bólide está aberto, seja qual for o separador: quem espera pelos outros pode ir treinando no contra-relógio, e a corrida vem chamá-lo. */
import "../logic/corrida.js";
import "../logic/rede.js";
import "../logic/aparelho.js";
import { EQUIPAS } from "./rivais.js";
import { voltas, rol } from "./corrida.js";
import * as CV from "./convite.js";

const { aparelho, rede: { VERSAO }, corrida: { NIVEIS } } = SalaLogica, { el, esc, toast, modal, ui, sound } = Sala, OL = Sala.online, agora = () => performance.now();
const CALADA = 25e3, RESPOSTA = 10e3, SURDA = 4e3, VELA = 10 * 6e4; /* ms: na sala, pergunta-se de vez em quando se ainda há ligação, e espera-se isto pela resposta; numa corrida há sempre notícias; e o ecrã não se apaga até haver sossego há tanto tempo */
const VOLTAS = [1, 3, 5, 10], CARROS = [0, 4, 6, 8, 10], PARTIDAS = [["frente", "À frente"], ["meio", "A meio"], ["tras", "Em último"]];
const BANDEIRA = '<svg class="bo-manda" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4h14l-3 4.500 3 4.500H5"/></svg>', XADREZ = '<svg viewBox="0 0 24 24"><path d="M5 21V4h14v10H5"/><path d="M5 4h4.700v3.300H5zM14.300 4H19v3.300h-4.700zM9.700 7.300h4.600v3.400H9.700zM5 10.700h4.700V14H5zM14.300 10.700H19V14h-4.700z" fill="currentColor" stroke="none"/></svg>', PORTA = '<svg viewBox="0 0 24 24"><path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/></svg>', GENTE = '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-4 3-6.500 6.500-6.500s6.500 2.500 6.500 6.500M16 5a3.500 3.500 0 0 1 0 6.500M18 14c2.200.8 3.500 3 3.500 6"/></svg>';
/* Um carro em ponto pequeno, visto de cima, com a pintura de cada equipa. */
const carro = c => { const { base, clara, viva } = EQUIPAS[c] || EQUIPAS.casa, f = q => ' fill="rgb(' + q.join() + ')"'; return '<svg class="bo-mini" viewBox="0 0 60 26" aria-hidden="true"><path d="M14 4v18M46 4v18" stroke="#8D97B0" stroke-width="1.500"/><g fill="#141821" stroke="#8D97B0"><rect x="8.500" y="1.500" width="12" height="6" rx="1.500"/><rect x="8.500" y="18.500" width="12" height="6" rx="1.500"/><rect x="41.500" y="2" width="10" height="5.500" rx="1.500"/><rect x="41.500" y="18.500" width="10" height="5.500" rx="1.500"/></g><rect x="1.500" y="5" width="5" height="16" rx="1"' + f(viva) + '/><path d="M5 10l11-4.500h14l7 4.500 19 1.500v3L37 16l-7 4.500H16L5 16z"' + f(base) + '/><path d="M5 11.700h22v2.600H5zM17 5.500h9l2 2.500H15zM17 20.500h9l2-2.500H15z"' + f(clara) + '/><path d="M54 4.500q4.500 8.500 0 17h-3.500q3-8.500 0-17z"' + f(viva) + '/><ellipse cx="32.500" cy="13" rx="4.500" ry="2.700" fill="#141821" stroke="#8D97B0"/></svg>'; };

/* J: o que o jogo.js empresta. Devolve o que ele chama. */
export function amigos(J) {
  const { R: raiz, D, M, K, bt, poe, guarda } = J, visto = new Map(); let ws = null, sala = null, fim = false, tentou = 0, tLiga = 0, tPista = 0, ouvida = 0, perguntou = 0, horasEm = 0, vigia = agora(), quer = 0, ocupado = false, voltou = false, corrida = null, partida = null, tabela = null, feito = "", grelha = "", surda = false, falou = false, aEscrever = false, motivo = "";
  /* corrida, partida e tabela: o que o servidor disse da corrida para que se foi chamado, enquanto o circuito não está pronto; falou: já chegou alguma coisa por esta ligação; motivo: por que não se está ligado, se não é só falta de rede ("noutro" sítio, app "velha") */
  const envia = d => { if (ws && ws.readyState === 1) ws.send(typeof d === "string" || d instanceof Uint8Array ? d : JSON.stringify(d)); }, eu = () => sala.eu, manda = () => !!sala && sala.dono === sala.eu, la = () => sala ? sala.gente.filter(g => g.l) : [], dono = () => (sala.gente.find(g => g.id === sala.dono) || {}).n || "quem abriu a sala";
  const ap = aparelho({ agora, envia, novas(t) { if (t === "toma") J.salta(); } }), minha = () => !!K.X && K.X.rede === ap && K.X === ap.R, aCorrer = () => !!ap.R && !ap.final && (minha() || !!K.F && K.F === ap.R); /* minha: o que está no ecrã é a corrida de agora */

  /* ---------- A ligação ----------
     Se cai, volta-se a tentar, cada vez com mais calma. Se o servidor já não conhece o bilhete, pede-se outro lugar na mesma sala; se a sala já não existe, acabou. */
  function liga() {
    clearTimeout(tLiga); const b = CV.bilhete(); if (ws || fim || motivo || !b || document.hidden) return; let abriu = false; const w = ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/corrida?codigo=" + b.codigo); w.binaryType = "arraybuffer"; ouvida = agora(); perguntou = 0; falou = false;
    w.onopen = () => { if (w !== ws) return; abriu = true; ouvida = agora(); envia({ t: "ola", b: b.b, v: VERSAO }); acertaHoras(); };
    w.onmessage = e => { if (w !== ws) return; ouvida = agora(); perguntou = 0; falou = true; if (typeof e.data === "string") texto(e.data); else ap.bytes(e.data); };
    w.onclose = e => { if (w !== ws) return; ws = null; perdeu(e.code, abriu); };
  }
  function desliga() { clearTimeout(tLiga); const w = ws; ws = null; if (w) try { w.close(1000); } catch (e) {} }
  const jaVai = ms => { clearTimeout(tLiga); tLiga = setTimeout(liga, ms); };
  function perdeu(c, abriu) {
    if (fim || c === 4000) return; if (c === 4001 || c === 4006) { motivo = c === 4001 ? "noutro" : "velha"; const X = minha(); ap.larguei(); if (X) J.menu(); else refaz(); return; } if (c === 4003) return acabou("Quem manda na sala tirou-te da lista."); if (c === 4004) return void outroLugar();
    const k = tentou++; if (!abriu && k > 1) return void aindaHa(); refaz(); jaVai([500, 1000, 2000, 4000][Math.min(k, 3)]);
  }
  /* Nem chegou a ligar: não há rede ou já não há sala? */
  async function aindaHa() { const b = CV.bilhete(); if (!b) return acabou(); const r = await OL.api("GET", "corrida?codigo=" + b.codigo); if (fim || ws) return; if (r.status === 404) return acabou("Esta sala já fechou."); refaz(); jaVai(4000); }
  async function outroLugar() {
    const b = CV.bilhete(); if (!b) return acabou(); if (voltou) return acabou("Esta sala já fechou."); voltou = true; const r = await CV.entra(b.codigo, b.nome); if (fim || ws) return;
    if (r.ok) return liga(); if (r.status && r.status < 500 && r.status !== 429) return acabou(r.status === 404 ? "Esta sala já fechou." : OL.erroDe(r, "Já não podes voltar a esta sala.")); voltou = false; refaz(); jaVai(4000);
  }
  /* Já não se está em sala nenhuma. */
  function acabou(porque) { const X = K.X && K.X.rede; desliga(); CV.esquece(); sala = corrida = partida = tabela = null; motivo = grelha = ""; tentou = 0; voltou = surda = false; visto.clear(); ap.larguei(); if (X) J.menu(); else if (J.aqui()) { fundo(); refaz(true); } J.acorda(); if (porque) toast(porque, 5000); }

  /* ---------- O que chega ---------- */
  function texto(t) {
    if (t === ".") return; let m = null; try { m = JSON.parse(t); } catch (e) { return; }
    if (m.t === "sala") chegouSala(m); else if (m.t === "corrida") chama(m); else if (m.t === "partida") { partida = m; ap.partida(m); } else if (m.t === "tabela") { tabela = m; aplica(m); } else if (m.t === "perdida") perdida(m.r);
  }
  function chegouSala(m) {
    const antes = sala, t = agora(), c = corrida, longe = () => sala && corrida === c && !J.aqui() && !(K.X && K.X.rede); /* longe da sala e fora da corrida */ sala = m; tentou = 0; voltou = false; vigia = t;
    /* quem chega anuncia-se; a quem só perdeu a ligação por um bocado, não */
    if (antes) for (const g of antes.gente) if (g.l) visto.set(g.id, t); for (const g of m.gente) { if (!g.l || g.id === m.eu) continue; const ha = t - visto.get(g.id); visto.set(g.id, t); if (!antes || ha < 6e4) continue; D.fala.textContent = g.n + " entrou na sala."; if (J.aqui()) sound.place(); else if (longe()) toast(g.n + " entrou na sala do Bólide.", 3500, longe); }
    if (J.aqui()) { fundo(); seguePista(); } J.acorda(); refaz(); escreve();
  }
  /* A sala tem corridas acabadas que ainda não estão na época do mês (sala.epoca): pede-se ao site que as vá lá buscar. Quem manda pede logo; os outros dão-lhe tempo, e só pedem se ainda for preciso.
     Quem correu e quem ganhou sabe-o a sala: daqui não vai resultado nenhum. Se falhar, tenta-se outra vez com a próxima notícia da sala. */
  async function escreve() {
    if (aEscrever || !sala.epoca) return; aEscrever = true; if (!manda()) await new Promise(f => setTimeout(f, 2000 + Math.random() * 3000));
    if (!fim && sala && sala.epoca) await OL.api("POST", "corrida", { acao: "conta", codigo: sala.codigo }); aEscrever = false;
  }
  function aplica(m) { const antes = ap.final; ap.aplica(m); if (m.fim && corrida && corrida.r === m.r) corrida = null; if (ap.final && !antes) { if (minha()) K.acabou(); if (J.aqui()) fundo(); } refaz(); }
  /* A corrida em que se andava já não chega ao fim: o servidor recomeçou a meio, ou ficaram todos sem rede antes de partir. Volta-se à sala. */
  function perdida(r) {
    if (corrida && corrida.r === r) corrida = partida = tabela = null; if (!ap.cfg || ap.cfg.r !== r || ap.final) return; const X = minha(), corria = !!ap.eu; surda = false; ap.larguei(); if (X) J.menu(); else { if (J.aqui()) fundo(); refaz(true); }
    if (corria) toast("A corrida ficou a meio, por uma falha na ligação. Podem começar outra.", 5000);
  }
  /* As horas do servidor: umas perguntas seguidas, e fica-se com a resposta mais rápida. */
  function acertaHoras() { horasEm = agora(); for (let j = 0; j < 5; j++) setTimeout(() => { if (!fim) ap.pergunta(); }, j * 120); }

  /* Chamada para a corrida, onde quer que se esteja. Quando se volta à mesma (caiu a ligação), diz-se só que se está cá; se foi a página que se abriu a meio, o servidor entrega o carro. */
  async function chama(c) {
    if (ap.cfg && ap.cfg.r === c.r) { if (ap.eu) envia({ t: "pronto", r: c.r }); return; } const novo = sala.fase === "corre"; corrida = c; partida = tabela = null; surda = false; acertaHoras();
    if (!c.gente.some(g => g.id === eu())) { if (K.X && K.X.rede) J.menu(); return espreita(); }
    modal.close(true); if (J.modo() !== "carrega" && !J.aqui() && !(K.X && K.X.rede)) toast("A corrida com os teus amigos vai começar.", 3000); if (!await vai(c.pista) || corrida !== c) return;
    prepara(c, novo); J.corre(ap); requestAnimationFrame(() => requestAnimationFrame(() => { if (ap.cfg === c) envia({ t: "pronto", r: c.r, novo: novo ? 1 : 0 }); }));
  }
  function prepara(c, novo) { ap.monta(c, eu(), novo); if (partida) ap.partida(partida); if (tabela) ap.aplica(tabela); }
  /* Quem só entra na próxima vê esta a passar por trás da sala. */
  async function espreita() { const c = corrida; if (!c || ap.cfg && ap.cfg.r === c.r || !J.aqui() || c.gente.some(g => g.id === eu()) || !await vai(c.pista) || corrida !== c || !J.aqui()) return; prepara(c); fundo(); }
  /* Põe o jogo na pista pedida, depois de acabar o que esteja a carregar. */
  async function vai(id) { await J.livre(); if (!fim && J.pista() !== id) { await J.mudaPista(id); await J.livre(); } return !fim && J.pista() === id; }
  /* Na sala, todos veem a pista que quem manda escolheu; se andar a experimentar uma e outra, espera-se que se decida. */
  function seguePista() { clearTimeout(tPista); const outra = () => !!sala && sala.fase === "sala" && J.aqui() && sala.opc.pista !== J.pista(); if (outra()) tPista = setTimeout(() => { if (outra()) vai(sala.opc.pista); }, 600); }
  const escolhePista = () => !sala || manda() && sala.fase === "sala";
  function pista(id) { if (!escolhePista()) return; if (sala) { sala.opc.pista = id; envia({ t: "opc", pista: id }); } vai(id); }

  /* De segundo a segundo: as horas, durante a corrida, e se a ligação ainda está viva. */
  const bate = setInterval(() => {
    if (document.hidden) return; J.acorda(); const t = agora(), on = !!ws && ws.readyState === 1, ha = t - ouvida;
    if (aCorrer() && ap.t0) {
      if (on && t - horasEm > 2000) { horasEm = t; ap.pergunta(); } const s = !on || !falou || ha > 2500; if (s !== surda) { surda = s; if (minha()) s ? K.avisa("Sem ligação", "A tentar outra vez", "mau", 1e9) : K.avisa("Ligação de volta", "", "bom", 1.8); } if (on && ha > SURDA) morta();
    } else if (on && perguntou) { if (t - perguntou > RESPOSTA) morta(); } else if (on && ha > CALADA) { perguntou = t; envia("."); }
  }, 1000);
  function morta() { desliga(); perdeu(1006, true); }
  function escondido(h) {
    if (h) return envia({ t: "fora" }); ap.horas.esquece(); vigia = agora(); if (!ws) { tentou = 0; return liga(); } envia({ t: "aqui" }); acertaHoras(); const w = ws, t = agora(); setTimeout(() => { if (ws === w && ouvida < t && !document.hidden) morta(); }, 3000); /* o telemóvel pode ter cortado a ligação sem dizer nada */
  }

  /* ---------- Abrir, entrar e sair ---------- */
  async function abrir() {
    if (ocupado || CV.bilhete()) return; if (!OL.ligado()) { quer = agora(); return CV.precisaConta(); } ocupado = true; refaz(true);
    const r = await CV.abre(Object.assign({ nivel: K.G.nivel, voltas: 3, carros: 6, partida: "meio" }, M.sala, { pista: J.pista() })); ocupado = false; if (fim) return; if (r === "conta") { quer = agora(); CV.precisaConta(); } else if (r) toast(r, 4500); if (r) refaz(true); else entrou();
  }
  /* Há bilhete novo: liga-se à sala dele. */
  function entrou() { envia({ t: "sai" }); desliga(); motivo = ""; tentou = 0; voltou = false; sala = corrida = null; visto.clear(); vigia = agora(); liga(); refaz(true); }
  const comConta = () => { if (quer && agora() - quer < 6e5 && J.aqui()) { quer = 0; setTimeout(abrir, 0); } }; addEventListener("sala:conta", comConta);
  function sair() {
    const X = minha() && !ap.final && !ap.eu.fim, c = (CV.bilhete() || {}).codigo || ""; sound.tap(); modal.open({ title: "Sair da sala?", body: "<p>" + (X ? "O computador fica com o teu carro até ao fim da corrida." : "Se quiseres voltar, o código é " + esc(c) + ".") + "</p>", actions: [{ label: "Ficar" }, { label: "Sair", primary: true, close: false, onClick: () => { modal.close(true); envia({ t: "sai" }); acabou(); } }] });
  }
  /* O botão grande, na sala e no resultado (e o do comando de jogos): só quem manda parte. */
  function parte() { if (J.aqui() && !CV.bilhete()) return void abrir(); if (!pronta()) return; sound.tap(); envia({ t: "comeca" }); const b = D.acoes.querySelector(".primary"); if (b) { b.disabled = true; setTimeout(() => { b.disabled = false; }, 2500); } }
  /* Quem ainda anda na pista (quem se ausentou não conta: vai o computador por ele), e se já se pode partir para outra: pelos carros do computador não se espera. */
  const faltam = () => ap.R && !ap.final ? ap.R.gente.filter(k => !k.fim && !k.auto && k !== ap.eu) : [], acabaram = () => sala.fase === "sala" || sala.fase === "corre" && !!ap.R && !(ap.eu && !ap.eu.fim) && !faltam().length, pronta = () => manda() && !!ws && acabaram() && (J.aqui() ? la().length : Math.max(la().length, sala.opc.carros)) > 1;

  /* ---------- A sala no ecrã ---------- */
  const nivel = id => (NIVEIS.find(n => n.id === id) || NIVEIS[0]).nome.toLowerCase();
  const resumo = o => { const n = la().length; return (o.voltas === 1 ? "Uma volta" : voltas(o.voltas)) + (o.carros > n ? ", " + o.carros + " carros. O computador completa a grelha, no nível " + nivel(o.nivel) + "." : ", só nós na pista."); };
  /* Por trás do painel: os carros de quem está na sala, na grelha; ou a corrida que já começou. */
  function fundo() {
    if (!sala) { grelha = ""; return K.fundo(null); } if (ap.R && !ap.final && ap.cfg.pista === J.pista()) { if (K.F !== ap.R) { grelha = ""; K.fundo({ ap }); } return; }
    const gente = la().map(g => ({ id: g.id, nome: g.n, curto: g.n, c: g.c })), k = JSON.stringify([gente, J.pista()]); if (!gente.length || k === grelha && K.F && !K.F.rede) return; grelha = k; K.fundo({ gente, meu: eu() }); J.mexeu();
  }
  /* Volta a desenhar o painel, se alguma coisa mudou. Quem lá anda com o teclado fica onde estava. */
  function refaz(sempre) {
    const m = J.modo(); if (!J.aqui() && !(m === "fim" && K.X && K.X.rede)) return; const id = JSON.stringify([m, sala && [sala.gente, sala.opc, sala.fase, sala.dono], ap.final, !!ws || tentou < 2, motivo, ocupado, !!CV.bilhete(), faltam().map(k => k.n)]); if (id === feito && !sempre) return;
    const f = document.activeElement, k = f && raiz.contains(f) && (f.dataset.k || f.textContent); J.painel(); feito = id; if (k) { const n = [...raiz.querySelectorAll(".bo-lado button")].find(b => (b.dataset.k || b.textContent) === k); if (n) n.focus(); }
  }
  const falta = f => f.length > 2 ? "Ainda faltam " + f.length + " amigos." : "Ainda a correr: " + rol(f.map(k => k.nome)) + ".";
  const diz = (t, c = "") => { const p = el("p", { class: "bo-espera " + c, role: "status" }); p.textContent = t; D.acoes.appendChild(p); };
  function painel() {
    const q = K.quadro; q.innerHTML = ""; D.dados.textContent = ""; if (!OL.ATIVO) { poe(D.perg, "Corridas com amigos"); q.appendChild(el("p", { class: "bo-texto" }, "Só funcionam em saladeespera.pages.dev.")); return void bt("Opções", J.opcoes, "", J.ICO.opcoes); }
    if (!CV.bilhete()) return semSala(q); if (!sala || motivo) return aLigar(q);
    const l = sala.gente, so = la().length < 2, c = el("div", { class: "bo-convite" }, "<span>Código</span><b></b>"), i = el("button", { type: "button", class: "btn" + (so ? " chama" : ""), "data-k": "convite" }, ui.ICON.share + "<span>Convidar</span>"); poe(D.perg, so ? "A sala está aberta" : la().length + " pessoas na sala"); D.dados.textContent = resumo(sala.opc);
    c.children[1].textContent = sala.codigo.slice(0, 3) + " " + sala.codigo.slice(3); i.onclick = () => { sound.tap(); CV.partilha(sala.codigo); }; c.appendChild(i); const u = el("div", { class: "bo-gente" + (l.length > 6 ? " muita" : ""), role: "group", "aria-label": "Quem está na sala" }); for (const g of l) u.appendChild(pessoa(g)); q.append(c, u);
    if (!ws && tentou > 1) diz("Sem ligação. A tentar outra vez…", "mau"); else if (sala.fase === "prepara") diz("A preparar a corrida…"); else if (!acabaram()) diz(ap.eu && faltam().length ? falta(faltam()) : "Estão a correr. Entras na próxima.");
    else if (so) diz("Convida os teus amigos: basta-lhes o link. Se fores treinando no contra-relógio, avisamos-te quando chegarem."); else if (!manda()) diz("À espera que " + dono() + " comece."); else { bt("Começar", parte, "primary"); D.acoes.lastChild.disabled = !pronta(); }
    if (manda()) bt("Corrida", escolhas, "", XADREZ); bt("Opções", J.opcoes, "", J.ICO.opcoes); bt("Sair", sair, "", PORTA);
  }
  function semSala(q) {
    poe(D.perg, "Corridas com amigos"); q.appendChild(el("p", { class: "bo-texto" }, "Cada um no seu telemóvel ou computador, todos na mesma pista. Abre uma sala e manda o convite: cabem dez pessoas, e o computador completa a grelha."));
    bt(ocupado ? "A abrir…" : "Abrir uma sala", abrir, "primary"); D.acoes.lastChild.disabled = ocupado; bt("Tenho um código", () => { sound.tap(); CV.pedeCodigo(entrou); }); bt("Opções", J.opcoes, "", J.ICO.opcoes);
  }
  function aLigar(q) {
    poe(D.perg, "Corridas com amigos"); q.appendChild(el("p", { class: "bo-texto", role: "status" }, motivo === "noutro" ? "Esta sala ficou aberta noutro sítio, com o teu lugar." : motivo === "velha" ? "Há uma versão nova da app. Fecha-a e volta a abri-la para correres com amigos." : tentou > 1 ? "Sem ligação à sala. A tentar outra vez…" : "A entrar na sala…"));
    if (motivo === "noutro") bt("Continuar aqui", entrou, "primary"); bt("Opções", J.opcoes, "", J.ICO.opcoes); bt("Sair", sair, "", PORTA);
  }
  /* Uma pessoa da sala. Na sua linha escolhe-se a pintura; quem manda pode tirar alguém. */
  function pessoa(g) {
    const sou = g.id === eu(), dela = g.id === sala.dono, conta = !g.l ? ["Fora", " da sala"] : g.f ? ["Ausente"] : g.p ? [g.p, g.p === 1 ? " ponto" : " pontos"] : null, t = conta ? conta.join("") : sou ? "Mudar a pintura" : dela ? "Manda na sala" : "Pronto a correr", faz = sou ? pinturas : manda() ? () => tira(g) : null;
    const b = el(faz ? "button" : "div", Object.assign({ class: "bo-pessoa" + (sou ? " eu" : "") + (g.l && !g.f ? "" : " ausente") + (conta ? "" : " novo"), "data-k": "p" + g.id }, faz ? { type: "button", "aria-label": g.n + (dela && t !== "Manda na sala" ? ", manda na sala" : "") + ", " + t.toLowerCase() + "." + (!sou ? " Tirar da sala" : t !== "Mudar a pintura" ? " Mudar a pintura" : "") } : {}), carro(g.c) + "<b></b><small></small>" + (dela ? BANDEIRA : ""));
    b.children[1].textContent = g.n; b.children[2].textContent = conta ? conta[0] : t; if (conta && conta[1]) b.children[2].appendChild(el("span", {}, conta[1])); /* com muita gente num ecrã baixo só cabe o princípio */ if (faz) b.onclick = () => { sound.tap(); faz(); }; return b;
  }
  function tira(g) { modal.open({ title: "Tirar " + g.n + " da sala?", body: "<p>Perde o lugar e os pontos.</p>", actions: [{ label: "Cancelar" }, { label: "Tirar", primary: true, onClick: () => envia({ t: "tira", id: g.id }) }] }); }
  function pinturas() {
    if (sala.fase !== "sala") return void toast("Mudas a pintura quando esta corrida acabar."); const u = el("div", { class: "bo-pinturas", role: "radiogroup", "aria-label": "Pintura do carro" });
    for (const c in EQUIPAS) { const g = sala.gente.find(q => q.c === c), meu = !!g && g.id === eu(), b = el("button", { type: "button", role: "radio", "aria-checked": String(meu) }, carro(c) + "<b></b><small></small>"); b.children[1].textContent = EQUIPAS[c].equipa; b.children[2].textContent = meu ? "É a tua" : g ? "É de " + g.n : "Livre"; b.disabled = !!g && !meu; b.onclick = () => { sound.tap(); if (!meu) envia({ t: "cor", c }); modal.close(); }; u.appendChild(b); }
    modal.open({ title: "A pintura do teu carro", body: u });
  }
  /* A corrida que se vai correr: escolhe quem manda, e fica para a próxima sala. */
  function escolhas() {
    const o = Object.assign({}, sala.opc), c = el("div", { class: "bo-opc" }), linha = (t, k, itens, sub) => { const f = el("div", { class: "field col" }, '<span class="lbl">' + t + (sub ? "<small>" + sub + "</small>" : "") + "</span>"); f.appendChild(ui.seg(itens.map(([id, label]) => ({ id, label: String(label) })), o[k], v => { o[k] = v; if (sala) sala.opc[k] = v; const { voltas, nivel, carros, partida } = o; M.sala = { voltas, nivel, carros, partida }; guarda(); envia({ t: "opc", [k]: v }); }, t)); c.appendChild(f); }; sound.tap();
    linha("Voltas", "voltas", VOLTAS.map(v => [v, v])); linha("Carros na pista", "carros", CARROS.map(v => [v, v || "Só nós"]), "O computador completa a grelha até este número."); linha("Nível do computador", "nivel", NIVEIS.map(n => [n.id, n.nome])); linha("De onde partimos", "partida", PARTIDAS, "Entre nós sorteia-se a ordem. Nas corridas a seguir, quem ficou atrás parte à frente.");
    modal.open({ title: "A corrida", body: c, actions: [{ label: "Pronto", primary: true }], onClose: () => refaz(true) });
  }
  /* Os botões por baixo da classificação, no fim: a próxima começa quando todos tiverem chegado. */
  function acabei(partilha) {
    const f = faltam(); D.acoes.innerHTML = ""; if (!sala) diz("Já não estás nesta sala."); else if (f.length) diz(falta(f)); else if (manda()) { bt("Outra corrida", parte, "primary", J.ICO.outra); D.acoes.lastChild.disabled = !pronta(); } else diz("À espera que " + dono() + " comece outra.");
    bt("Voltar à sala", J.menu, "", GENTE); bt("Partilhar", partilha, "", ui.ICON.share);
  }

  liga();
  return {
    painel, parte, sair, pista, escondido, entrou, fim: acabei, fundo() { grelha = ""; fundo(); seguePista(); espreita(); }, get manda() { return escolhePista(); }, get acordado() { return !!ws && agora() - vigia < VELA; }, get sala() { return sala; },
    fecha() { fim = true; clearInterval(bate); clearTimeout(tPista); removeEventListener("sala:conta", comConta); desliga(); }, _: { ap, envia, get ws() { return ws; }, corta() { if (ws) ws.close(); } }
  };
}
