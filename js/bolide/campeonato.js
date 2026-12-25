/* Bólide — o campeonato contra o computador, no ecrã: as seis senhas (uma por corrida), a classificação, o que falta para o título e a taça.
   As regras estão em js/logic/campeonato.js. As corridas são as de sempre, e é o corrida.js que chama daqui o que muda quando contam para o campeonato. */
import "../logic/campeonato.js";
import { cor } from "./rivais.js";
import { contorno } from "./fita.js";

const CP = SalaLogica.campeonato, LC = SalaLogica.corrida, { ETAPAS, FIM } = CP, { el, settings, sound, modal, ui, fx, motion, toast, vibrate } = Sala, CIRCUITOS = globalThis.SALA_CIRCUITOS;
const ord = n => n + ".º", voltas = n => n === 1 ? "1 volta" : n + " voltas", METAL = ["", "ouro", "prata", "bronze"], CARROS = CP.QUEM.length;
const ESPERA = 600, MUDA = 700; /* ms: a classificação de antes fica um instante à vista, e só depois as linhas trocam */
/* A taça, com o lugar escrito nela. As cores de cada metal estão no css. */
const taca = n => '<svg viewBox="0 0 100 116" role="img" aria-label="Taça de ' + METAL[n] + '"><path d="M24 20H8v9c0 16 9 25 21 28M76 20h16v9c0 16-9 25-21 28" fill="none" stroke="var(--t2)" stroke-width="7" stroke-linejoin="round"/><path d="M20 8h60v30c0 24-13 36-30 36S20 62 20 38z" fill="var(--t1)"/><path d="M20 8h15v30c0 19 5 30 15 36-17 0-30-12-30-36z" fill="var(--t3)"/><path d="M44 73h12v13H44z" fill="var(--t2)"/><path d="M31 86h38v7H31z" fill="var(--t1)"/><path d="M24 93h52v19H24z" fill="#0A1228"/><path d="M24 93h52v3H24z" fill="var(--t2)"/><text x="51" y="53" text-anchor="middle" fill="#101B36">' + n + "</text></svg>";

/* J: o que o jogo.js empresta; G: as escolhas de uma corrida, porque o nível e as voltas são as mesmas. */
export function campeonato(J, G) {
  const { R: raiz, D, M, guarda, poe, bt } = J, t0 = M.tacas && typeof M.tacas === "object" ? M.tacas : {}; M.camp = CP.le(M.camp); M.tacas = {};
  for (const { id } of LC.NIVEIS) if (Number.isInteger(t0[id]) && t0[id] >= 1 && t0[id] <= CARROS) M.tacas[id] = t0[id];
  const senhas = el("ol", { class: "bo-senhas", "aria-label": "As corridas do campeonato" }), copo = el("div", { class: "bo-taca" }); D.pistas.after(senhas); D.capa.parentNode.prepend(copo);
  const r = () => M.camp ? M.camp.r : [], acabou = () => r().length === FIM, nivel = id => LC.NIVEIS.find(n => n.id === id), circuito = id => CIRCUITOS[id].nome.replace(/^Circuito d[ao] /, "");
  let resto = null, novidade = false, deixada = false, meu = false, tMeu = 0, tDisse = 0, conta = 0; /* resto: a corrida depois de se chegar, a correr mais depressa do que a verdadeira; novidade: há uma corrida acabada que ainda não se viu na classificação; deixada: saiu-se a meio */

  /* ---------- A corrida que vem a seguir ----------
     Só há campeonato a partir da primeira corrida acabada: até lá pode mudar-se de ideias quanto ao nível e às voltas. */
  const n = () => acabou() ? 0 : r().length, proxima = () => { const l = r().slice(0, n()), c = l.length ? M.camp : G; return { n: n(), op: { nivel: c.nivel, voltas: c.voltas, carros: CARROS, ...CP.partida(l) } }; };
  function comeca(X) { deixada = novidade = meu = false; tMeu = tDisse = 0; X.luta = X.camp === FIM - 1 && !CP.falta(r()).dono && CP.falta(r()).melhor === 1; }
  /* Fica guardada mal se passa a meta: se a app se fechar logo a seguir, já conta. A ordem dos que ainda vêm a caminho acerta-se daí a nada, em fecha(). */
  function regista(X, F) { if (!X.camp) M.camp = { nivel: X.N.id, voltas: X.voltas, r: [] }; M.camp.r[X.camp] = CP.escreve(F.ordem.map(k => k.quem.id)); guarda(); }
  function chegou(X) { regista(X, X); resto = LC.copia(X); }
  /* Enquanto se festeja, vai-se vendo como acabam os outros, uns milésimos (ms) em cada imagem, para no resultado já lá estarem todos com os seus pontos. */
  function adianta(ms) { const t = performance.now(); while (resto && resto.fase !== "fim" && resto.t < 7200 && performance.now() - t < ms) { LC.passo(resto); resto.avisos.length = 0; } }
  function fecha(X) { if (!resto) return; adianta(Infinity); X.final = resto; resto = null; regista(X, X.final); premeia(); novidade = true; }
  /* Fica escrito o melhor lugar em que se acabou, em cada nível; ou o título, mal seja certo. Vê-se também ao abrir, para o caso de a app se ter fechado antes de o escrever. */
  function premeia() { if (!r().length || !acabou() && CP.falta(r()).dono !== "eu") return; const p = CP.tabela(r()).find(q => q.id === "eu").pos, id = M.camp.nivel; if (!(M.tacas[id] <= p)) { M.tacas[id] = p; guarda(); } }
  function deixa(X) { fecha(X); deixada = !X.eu.fim && X.t > 10; }
  /* Na última corrida, com o título em aberto: de quem seria se acabasse agora. Diz-se quando muda e assenta, dez vezes por segundo vindo de quem mostra os lugares. */
  function vivo(X, avisa) {
    if (!X.luta || X.t < 15 || X.vencedor) return; tDisse -= .1; if (++conta % 5) return; const dono = CP.tabela(r().concat(CP.escreve(X.ordem.map(k => k.quem.id))))[0].id, e = dono === "eu"; if (e === meu) { tMeu = 0; return; } if ((tMeu += .5) < 1.5 || tDisse > 0) return;
    meu = e; tMeu = 0; tDisse = 6; avisa(e ? "Assim, o título é teu" : "Assim, o título é do " + CP.nome(dono), "", e ? "bom" : "mau", 2.6);
  }

  /* ---------- O painel ----------
     Três alturas: por começar (o calendário e as escolhas), a meio (a classificação e o que falta) e acabado (a taça). */
  function calendario() {
    const l = r(), a = n(); senhas.innerHTML = ""; ETAPAS.forEach((e, j) => {
      const p = l[j] ? l[j].indexOf("0") + 1 : 0, li = el("li", { class: e.luz + (p ? " feita" + (p === 1 ? " ganha" : "") : l.length ? j === a ? " agora" : " falta" : ""), "aria-label": "Corrida " + (j + 1) + ", " + circuito(e.pista) + ", " + (e.luz === "fim" ? "ao fim da tarde" : "de dia") + (p ? ": " + ord(p) + " lugar" : l.length && j === a ? ": a seguir" : "") }, contorno(CIRCUITOS[e.pista], 40, 27) + "<b>" + (p ? ord(p) : j + 1) + "</b>"); senhas.appendChild(li);
    });
  }
  /* Num ecrã pequeno cabem seis linhas, ou cinco: o primeiro, quem joga e quem anda à volta dele. As outras (longe, e a sexta, quase) só aparecem onde há sítio. */
  function perto(pos) { const l = []; for (const p of [1, pos, pos - 1, pos + 1, 2, pos - 2, pos + 2, 3, 4, 5, 6]) if (p >= 1 && p <= CARROS && !l.includes(p) && l.length < 6) l.push(p); return l; }
  function classificacao(quadro) {
    const t = CP.tabela(r()), ol = el("ol", { class: "bo-classe bo-pontos", "aria-label": "Classificação do campeonato" }), v = perto(t.find(q => q.id === "eu").pos);
    for (const q of t) { const eu = q.id === "eu", li = el("li", { class: (eu ? "eu" : "") + (["", "", "", "", "", " quase"][v.indexOf(q.pos)] ?? " longe") }, "<b>" + q.pos + "</b><i></i><span></span><em>" + q.p + "</em>"); li.children[1].style.background = cor(q.id); li.children[2].textContent = eu ? settings.name || "Tu" : LC.RIVAIS.find(x => x.id === q.id).nome; ol.appendChild(li); } quadro.appendChild(ol); return [ol, t];
  }
  /* Depois de uma corrida, a classificação aparece como estava e as linhas mudam para o lugar novo, com os pontos a subir. */
  function troca(ol, t) {
    const l = [...ol.children], antes = CP.tabela(r().slice(0, -1)), y = l.map(li => li.offsetTop), todas = l.every(li => li.offsetHeight), era = t.map(q => antes.find(a => a.id === q.id)); if (!motion()) return;
    l.forEach((li, j) => { if (r().length > 1) { if (todas) li.style.transform = "translateY(" + (y[era[j].pos - 1] - y[j]) + "px)"; li.children[0].textContent = era[j].pos; } li.children[3].textContent = era[j].p; });
    setTimeout(() => { if (!ol.isConnected) return; const t1 = performance.now(); l.forEach((li, j) => { li.style.transition = "transform " + MUDA + "ms cubic-bezier(.3,.7,.2,1)"; li.style.transform = ""; li.children[0].textContent = t[j].pos; }); sound.place(); (function sobe() { const k = Math.min(1, (performance.now() - t1) / MUDA); l.forEach((li, j) => { li.children[3].textContent = Math.round(era[j].p + (t[j].p - era[j].p) * k); }); if (k < 1 && ol.isConnected) requestAnimationFrame(sobe); })(); }, ESPERA);
  }
  function capa() {
    const l = r(), c = M.camp, eu = l.length && CP.tabela(l).find(q => q.id === "eu"), v = eu && eu.l.filter(p => p === 1).length; copo.innerHTML = acabou() && eu.pos <= 3 ? taca(eu.pos) : ""; copo.className = "bo-taca p" + (eu && eu.pos); raiz.classList.toggle("com-taca", !!copo.innerHTML);
    if (!l.length) { const min = Math.round((G.voltas * 85 + 25) * FIM / 300) * 5; poe(D.capa, "Campeonato"); poe(D.sub, "Seis corridas, dez carros, uma taça"); D.dados.textContent = "Ao todo, cerca de " + (min < 60 ? min + " minutos" : Math.floor(min / 60) + " h" + (min % 60 ? " " + min % 60 : "")) + ". Podes parar entre corridas e continuar noutro dia."; }
    else if (!acabou()) { poe(D.capa, "Campeonato"); poe(D.sub, CP.situacao(l)); D.dados.textContent = nivel(c.nivel).nome + ", " + voltas(c.voltas) + ". Na próxima corrida partes em " + ord(CP.lugar(l)) + "."; }
    else { poe(D.capa, eu.pos === 1 ? "O título\né teu!" : ord(eu.pos) + " lugar"); poe(D.sub, nivel(c.nivel).nome + ": " + eu.p + " pontos" + (v ? ", " + (v === 1 ? "uma vitória" : v + " vitórias") : "")); D.dados.textContent = eu.pos > 3 ? "Há taça para os três primeiros." : ""; }
  }
  /* Devolve o botão grande. escolhas: desenha os níveis e as voltas, quando ainda não se começou. */
  function painel(quadro, escolhas) {
    const l = r(), sobe = acabou() && CP.tabela(l)[0].id === "eu" ? LC.NIVEIS[LC.NIVEIS.indexOf(nivel(M.camp.nivel)) + 1] : null; capa(); calendario(); if (deixada) toast("Essa corrida não contou. Podes corrê-la outra vez.", 3500); deixada = false;
    if (!l.length) { escolhas(); return ["Começar", J.parte]; }
    const [ol, t] = classificacao(quadro); if (novidade) { troca(ol, t); if (t[0].id === "eu" && (acabou() || CP.falta(l).dono && !CP.falta(l.slice(0, -1)).dono)) { fx.confetti(); sound.win(); vibrate([30, 50, 30, 50, 70]); } else if (acabou() && t.find(q => q.id === "eu").pos <= 3) sound.win(); } novidade = false;
    return !acabou() ? ["Corrida " + (l.length + 1) + "<i>: " + circuito(ETAPAS[l.length].pista) + "</i>", J.parte] : sobe ? ["Subir a " + sobe.nome, () => outro(sobe.id), J.ICO.sobe] : ["Outro campeonato", () => outro(), J.ICO.outra];
  }
  function outro(id) { if (id) G.nivel = id; M.camp = null; guarda(); sound.tap(); J.painel(); }
  /* Os botões que se juntam aos de sempre. */
  function mais() { if (acabou()) bt("Partilhar", partilha, "", ui.ICON.share); else if (r().length) bt("Desistir", desiste, "", ui.ICON.flag); }
  function desiste() { const k = r().length; sound.tap(); modal.open({ title: "Desistir do campeonato?", body: "<p>" + (k === 1 ? "Perdes a corrida que já fizeste" : "Perdes as " + k + " corridas que já fizeste") + ". As taças que ganhaste ficam contigo.</p>", actions: [{ label: "Continuar" }, { label: "Desistir", primary: true, onClick: () => outro() }] }); }
  function partilha() {
    const c = M.camp, eu = CP.tabela(c.r).find(q => q.id === "eu"), l = [eu.p + " pontos", eu.l.map(ord).join(", "), nivel(c.nivel).nome + ", " + voltas(c.voltas) + " por corrida"];
    Sala.share({ title: "Bólide", sub: "Campeonato", big: ord(eu.pos), unit: "de " + CARROS, lines: l, text: "Bólide · Campeonato\n" + (eu.pos === 1 ? "O título é meu" : "Acabei em " + ord(eu.pos) + " de " + CARROS) + " (" + l[2].toLowerCase() + ")\n" + l[0] + ": " + l[1] + "\nFazes melhor?\n" + Sala.SITE });
  }

  premeia();
  return {
    proxima, comeca, chegou, adianta, fecha, deixa, vivo, painel, capa, mais, naGrelha: () => CP.naGrelha(r()), pontos: p => "+" + CP.PONTOS[p - 1], onde: k => "Corrida " + (k + 1) + " de " + FIM,
    circuito: () => ETAPAS[n()].pista, luz: k => ETAPAS[k === undefined ? n() : k].luz,
    taca(id) { const p = M.tacas[id]; return !p ? ["Por correr", false] : p <= 3 ? [METAL[p][0].toUpperCase() + METAL[p].slice(1), p === 1] : [ord(p) + " lugar", false]; }
  };
}
