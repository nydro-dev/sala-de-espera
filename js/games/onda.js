/* Sala de Espera — Onda gigante: surfar ondas de 10 a 30 metros, com a espuma sempre atrás.
   Isto é só o que o menu precisa de saber. O jogo (3D, física, som) está em js/onda/ e só se carrega ao abrir. */
(function () {
  "use strict";
  const { el, store, fmtNum } = Sala, ID = "onda", MAX = 1 << 20;
  /* As ondas, pela ordem do menu: cada uma tem o seu ranking e as suas medalhas (a forma de cada uma está em js/data/onda.js). */
  const ONDAS = [{ id: "enseada", label: "Garça", nome: "Enseada da Garça", H: 10 }, { id: "laje", label: "Polvo", nome: "Laje do Polvo", H: 13 }, { id: "cabo", label: "Bravio", nome: "Cabo Bravio", H: 17 }, { id: "farol", label: "Farol", nome: "Praia do Farol", H: 22 }, { id: "canhao", label: "Canhão", nome: "Canhão do Norte", H: 30 }];
  const guardado = () => store.get(ID, {}) || {}, atual = g => ONDAS.some(t => t.id === g.onda) ? g.onda : ONDAS[0].id;
  let jogo = null, vez = 0, prova = null; /* prova: a onda que segue com um duelo (js/fantasma.js) */

  /* O estilo também só entra com o jogo. */
  const estilo = () => new Promise(r => { let l = document.getElementById("css-onda"); if (l) return r(); l = el("link", { id: "css-onda", rel: "stylesheet", href: "css/onda.css" }); l.onload = l.onerror = () => r(); document.head.appendChild(l); });
  async function mount({ board }, { duel } = {}) {
    prova = null;
    const eu = ++vez, espera = el("p", { class: "msg", role: "status" }, "A ver o mar…"); board.appendChild(espera);
    try {
      const [mod] = await Promise.all([import("../onda/jogo.js"), estilo()]); if (eu !== vez) return;
      const j = await mod.abre(board, { ID, ONDAS, vivo: () => eu === vez, duelo: duel || null, prova: x => { prova = x; } }); espera.remove(); if (eu === vez) jogo = j; else if (j) j.fecha();
    } catch (e) { if (eu === vez) espera.textContent = navigator.onLine === false ? "Falta a internet para abrir a Onda gigante pela primeira vez." : "Não foi possível abrir a Onda gigante. Volta ao menu e tenta outra vez."; }
  }
  /* a meio de carregar ainda não há jogo para fechar, mas a página volta logo ao normal */
  function unmount() { vez++; if (jogo) jogo.fecha(); jogo = prova = null; document.documentElement.classList.remove("og-cheio", "og-corre"); }

  Sala.registerGame({
    id: ID, name: "Onda gigante", ready: true, statsKind: "score", diffs: ONDAS, lastDiff: () => atual(guardado()),
    desc: "Surf em ondas de 10 a 30 metros.",
    unitLabel: "Pontos", emptyText: "Ainda não há ondas.<br>A primeira é tua.",
    art: '<svg viewBox="0 0 36 36"><path d="M2 31c8 0 9-9 13-15 4-6 12-9 18-5-6-1-10 2-10 6 0 6 6 14 11 14z" fill="var(--blue)"/><path d="M15 26l10-4" stroke="var(--ocre,#E9AE2B)" stroke-width="3" stroke-linecap="round"/><circle cx="21" cy="17" r="2.2" fill="var(--ink)"/></svg>',
    meta() { const g = guardado(), id = atual(g), m = g.ondas && g.ondas[id] || {}; return [{ text: m.melhor && m.melhor.pts > 0 ? ONDAS.find(t => t.id === id).label + ": " + fmtNum(m.melhor.pts) + " pts" : "Cerca de 1 min" }].concat(m.medalha ? [{ text: m.medalha, cls: "good" }] : []); },
    help: () => "<h4>Objetivo</h4><p>Uma mota de água larga-te no alto de uma onda gigante. Faz manobras e tubos para somar pontos, sem a espuma te apanhar, até a onda acabar.</p>" +
      "<h4>Surfar</h4><p>O joystick aponta a prancha. <b>Para baixo</b> desces a parede e ganhas velocidade; <b>para cima</b> voltas a subir. Para o lado para onde a onda abre foges da espuma; para o lado da espuma, travas. Se largares, segues a direito.</p><p>No computador: setas ou WASD e espaço. R recomeça e P faz pausa. Também aceita um comando de jogos.</p>" +
      "<h4>Manobras</h4><p>São todas no mesmo botão, que tem sempre escrita a manobra que faz nesse sítio. O anel à volta enche com o balanço: quanto mais desceste e mais depressa vens, mais vale.</p><p>Em baixo é a <b>cavada</b>, que te lança para cima e melhora a manobra seguinte. A subir é a <b>rasgada</b>, junto à crista a <b>batida</b> e, longe da espuma, o <b>cutback</b>. Com muita velocidade e o joystick para cima, sais a voar: é um <b>aéreo</b>, e se carregares outra vez no ar dás uma volta. Variar com boas manobras sobe o multiplicador, até três vezes; repetir baixa-o.</p>" +
      "<h4>A espuma</h4><p>Vem sempre atrás de ti, e nalguns sítios anda mais depressa. Vês sempre a que distância está. Ao pé dela as manobras valem mais. Quando se aproxima demais, foge a meio da parede, que é onde a onda anda mais.</p>" +
      "<h4>Tubos</h4><p>Rendem muito. Estão marcados a amarelo na linha de cima. Quando o aviso aparecer, trava com o joystick para o lábio te passar por cima, e aponta para a frente para saíres antes que feche.</p>" +
      "<h4>As ondas</h4><p>São sítios inventados. <b>Enseada da Garça</b>, 10 metros, mansa e boa para aprender. <b>Laje do Polvo</b>, 13, com três tubos. <b>Cabo Bravio</b>, 17, com espuma apressada. <b>Praia do Farol</b>, 22, ao pôr do sol. <b>Canhão do Norte</b>, 30, a maior de todas. Cada uma parte-se sempre da mesma maneira e tem o seu ranking.</p>" +
      "<h4>Medalhas</h4><p>Passar os pontos do Zé Marola vale bronze, os da Rita Maresia prata, os do Tó Vagalhão ouro e os da Alda Mar Alto um azulejo.</p>" +
      "<h4>Duelo</h4><p><b>Desafiar</b> manda os pontos da tua melhor onda a quem quiseres. Essa pessoa faz a mesma onda contigo ao lado, a cor-de-rosa, e ganha quem fizer mais pontos. Conta a primeira onda em que fizer pontos. Por link vão só os pontos, sem o surfista.</p>",
    duel: true, duelProva: true, /* duelProva: o servidor confirma a onda de um duelo da lista, que por isso leva sempre os comandos */
    fantasma: () => prova,
    /* Código curto: onda (3 bits), número do duelo (16) e pontos (21) = 40 bits, 8 caracteres. */
    code: {
      pre: "OND", bits: [3, 16, 21],
      pack: x => [ONDAS.findIndex(t => t.id === x.d), Sala.duelCode.seedNum(x.b), x.s],
      unpack: v => ONDAS[v[0]] && v[2] > 0 && v[2] < MAX ? { d: ONDAS[v[0]].id, b: Sala.duelCode.seedStr(v[1]), s: v[2], t: 0, p: 0, w: 1 } : null
    },
    duelOk: D => ONDAS.some(t => t.id === D.d) && /^[0-9a-z]{4}$/.test(D.b) && (D.s === undefined || D.s > 0 && D.s < MAX),
    duelText: () => "",
    mount, unmount, save() { if (jogo) jogo.pausa(); }, jogo: () => jogo
  });
})();
