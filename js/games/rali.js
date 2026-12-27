/* Sala de Espera — Rali: troços à noite nas serras, com um navegador a ler as curvas.
   Isto é só o que o menu precisa de saber. O jogo (3D, física, som, voz) está em js/rali/ e só se carrega ao abrir. */
(function () {
  "use strict";
  const { el, store } = Sala, ID = "rali", LOTE = 600000; /* no ranking conta-se ao contrário: 600 000 menos os milésimos da passagem */
  /* Os troços, pela ordem do menu: cada um tem o seu ranking, o seu fantasma e as suas medalhas (as notas estão em js/data/rali.js). */
  const TROCOS = [{ id: "xisto", label: "Xisto" }, { id: "lua", label: "Lua" }, { id: "planalto", label: "Planalto" }, { id: "montado", label: "Montado" }, { id: "costa", label: "Costa" }, { id: "vinhas", label: "Vinhas" }];
  const tempo = ms => { ms = Math.max(0, Math.round(ms)); const m = Math.floor(ms / 60000); return m + ":" + ((ms - m * 60000) / 1000).toFixed(3).padStart(6, "0"); };
  const guardado = () => store.get(ID, {}) || {}, atual = g => TROCOS.some(t => t.id === g.troco) ? g.troco : TROCOS[0].id;
  let jogo = null, vez = 0, prova = null; /* prova: a passagem que segue com um duelo (js/fantasma.js) */

  /* O estilo também só entra com o jogo. */
  const estilo = () => new Promise(r => { let l = document.getElementById("css-rali"); if (l) return r(); l = el("link", { id: "css-rali", rel: "stylesheet", href: "css/rali.css" }); l.onload = l.onerror = () => r(); document.head.appendChild(l); });
  async function mount({ board }, { duel } = {}) {
    prova = null;
    const eu = ++vez, espera = el("p", { class: "msg", role: "status" }, "A abrir a estrada…"); board.appendChild(espera);
    try {
      const [mod] = await Promise.all([import("../rali/jogo.js"), estilo()]); if (eu !== vez) return;
      const j = await mod.abre(board, { ID, TROCOS, LOTE, tempo, vivo: () => eu === vez, duelo: duel || null, prova: x => { prova = x; } }); espera.remove(); if (eu === vez) jogo = j; else if (j) j.fecha();
    } catch (e) { if (eu === vez) espera.textContent = navigator.onLine === false ? "Falta a internet para abrir o Rali pela primeira vez." : "Não foi possível abrir o Rali. Volta ao menu e tenta outra vez."; }
  }
  /* a meio de carregar ainda não há jogo para fechar, mas a página volta logo ao normal */
  function unmount() { vez++; if (jogo) jogo.fecha(); jogo = prova = null; document.documentElement.classList.remove("ra-cheio", "ra-corre"); }

  Sala.registerGame({
    id: ID, name: "Rali", ready: true, statsKind: "score", diffs: TROCOS, lastDiff: () => atual(guardado()),
    desc: "Troços à noite, com navegador.",
    pts: p => tempo(LOTE - p), unitLabel: "Tempo", emptyText: "Ainda não há passagens.<br>A primeira é tua.",
    art: '<svg viewBox="0 0 36 36"><path d="M3 23l1-6 6-2 5-5h9l5 5 4 2v6z" fill="var(--blue)"/><path d="M15 11h4v4h-7zM21 11h2l4 4h-6z" fill="var(--paper,#F6F4EC)"/><circle cx="11" cy="24" r="4" fill="var(--ink)"/><circle cx="26" cy="24" r="4" fill="var(--ink)"/></svg>',
    meta() { const g = guardado(), id = atual(g), m = g.trocos && g.trocos[id] || {}; return [{ text: m.melhor && m.melhor.ms > 0 ? TROCOS.find(t => t.id === id).label + ": " + tempo(m.melhor.ms) : "Cerca de 2 min" }].concat(m.medalha ? [{ text: m.medalha, cls: "good" }] : []); },
    help: () => "<h4>Objetivo</h4><p>Ir da partida à meta de um troço de estrada, de noite, no menor tempo. Estás sozinho na estrada: corre-se contra o relógio.</p>" +
      "<h4>O navegador</h4><p>Vai ao teu lado e lê as curvas antes de as veres. Diz o lado e o aperto: <b>um</b> é a mais apertada e <b>seis</b> quase a direito. O número a seguir são os metros até à próxima. <b>Fecha</b> quer dizer que a curva aperta a meio; <b>abre</b>, que alarga; <b>e logo</b>, que vêm duas seguidas; <b>gancho</b>, que a estrada volta para trás.</p><p>As duas próximas notas também aparecem no ecrã. Quando a primeira fica vermelha, vais depressa demais para ela: trava.</p>" +
      "<h4>Conduzir</h4><p>No telemóvel, de pé ou deitado: o volante fica à esquerda, os pedais à direita. Para atravessar o carro, larga o acelerador ou trava já a virar: a traseira foge. Acelera com o volante virado para a derrapagem continuar, e endireita-o para sair dela.</p><p>Nos ganchos, trava, vira e puxa um instante o <b>travão de mão</b>, por cima dos pedais: prende só as rodas de trás, e o carro roda logo para dentro da curva. Quanto mais tempo o puxas, mais ele roda e mais andamento perdes. Larga-o e acelera para sair.</p><p>Nas <b>Opções</b> podes virar com botões ou a inclinar o telemóvel, trocar os lados, deixar o carro acelerar e travar por ti, ou calar o navegador.</p><p>A máquina fotográfica do canto muda a vista: de longe, no capô ou na cabina.</p><p>No computador: setas ou WASD, e o carro acelera sozinho. Espaço puxa o travão de mão, R recomeça, C muda de vista e P faz pausa. Também aceita um comando de jogos, com o travão de mão nos botões de cima (L1 e R1).</p>" +
      "<h4>O piso</h4><p>Em terra o carro foge e trava pior: trava cedo, em linha reta, e deixa-o escorregar. O asfalto molhado agarra mais, mas perdoa menos. Nos saltos vai direito: no ar não há volante nem travões.</p>" +
      "<h4>Os troços</h4><p><b>Aldeia do Xisto</b>: terra entre pinheiros e uma aldeia estreita ao meio. <b>Serra da Lua</b>: asfalto molhado, nevoeiro e um castelo no alto. <b>Planalto</b>: terra solta, rápido, com os maiores saltos. <b>Montado</b>: terra vermelha entre sobreiros, retas compridas, ribeiros a atravessar a estrada e chuva para o fim. <b>Costa do Farol</b>: curvas largas por cima do mar, com um farol a varrer a noite. <b>Vinhas do Rio</b>: ganchos entre socalcos, a descer até à ponte e a subir do outro lado, ora em terra ora em asfalto. São estradas inventadas, cada uma com o seu ranking, os seus tempos a bater e o teu fantasma.</p>" +
      "<h4>Quem perseguir</h4><p>Escolhe um piloto da casa e o carro fantasma dele parte contigo. O número por baixo do relógio diz quanto levas de atraso (+) ou de avanço (−). Bater o Pedro Solberga vale bronze, o Tomás Maquineiro prata, o Sebastião Ogiva ouro e o Sebastião Lobo um azulejo.</p>" +
      "<h4>Duelo</h4><p><b>Desafiar</b> manda o teu melhor tempo num troço a quem quiseres. Essa pessoa faz o mesmo troço, com o teu carro fantasma na estrada, e ganha o menor tempo. Pode recomeçar as vezes que quiser: conta a primeira passagem que chegar à meta, e essa também serve para os recordes e para o ranking. Por link vai só o tempo, sem o carro.</p>" +
      "<h4>A voz e os sons</h4><p>A voz do navegador é sintética e foi feita com o Piper. A terra, as pedras e o chiar dos pneus vêm de gravações verdadeiras, que quem as fez pôs no domínio público. Os avisos estão em <a href=\"licencas/voz.txt\" target=\"_blank\" rel=\"noopener\">licencas/voz.txt</a> e em <a href=\"licencas/chao.txt\" target=\"_blank\" rel=\"noopener\">licencas/chao.txt</a>.</p>",
    duel: true, duelProva: true, /* duelProva: o servidor confirma a passagem de um duelo da lista, que por isso leva sempre os comandos */
    fantasma: () => prova,
    /* Código curto: troço (4 bits), número do duelo (16) e milésimos (20) = 40 bits, 8 caracteres. */
    code: {
      pre: "RAL", bits: [4, 16, 20],
      pack: x => [TROCOS.findIndex(t => t.id === x.d), Sala.duelCode.seedNum(x.b), LOTE - x.s],
      unpack: v => TROCOS[v[0]] && v[2] < LOTE ? { d: TROCOS[v[0]].id, b: Sala.duelCode.seedStr(v[1]), s: LOTE - v[2], t: Math.round(v[2] / 1000), p: 0, w: 1 } : null
    },
    duelOk: D => TROCOS.some(t => t.id === D.d) && /^[0-9a-z]{4}$/.test(D.b) && (D.s === undefined || D.s > 0 && D.s < LOTE),
    duelText: () => "",
    mount, unmount, save() { if (jogo) jogo.pausa(); }, jogo: () => jogo
  });
})();
