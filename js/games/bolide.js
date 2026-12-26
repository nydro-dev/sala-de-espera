/* Sala de Espera — Bólide: carros de fórmula em circuitos com as curvas e as subidas de alguns a sério, contra o relógio, contra o computador ou com amigos.
   Isto é só o que o menu precisa de saber. O jogo (3D, física, som, mapa) está em js/bolide/ e só se carrega ao abrir. */
(function () {
  "use strict";
  const { el, store, toast } = Sala, ID = "bolide", LOTE = 600000; /* no ranking conta-se ao contrário: 600 000 menos os milésimos da volta */
  /* Os circuitos, pela ordem do menu: cada um tem o seu ranking, o seu fantasma e as suas medalhas (dados em js/data/circuito-*.js, cenário em js/bolide/cenario-*.js).
     A melhor volta e a medalha do primeiro estão guardadas onde sempre estiveram; as dos outros, em pistas. */
  const PISTAS = [{ id: "barlavento", label: "Barlavento" }, { id: "linha", label: "Linha" }, { id: "tropico", label: "Trópico" }];
  const daPista = (m, id) => { if (id === PISTAS[0].id) return m; const o = m.pistas && typeof m.pistas === "object" ? m.pistas : m.pistas = {}; return o[id] && typeof o[id] === "object" ? o[id] : o[id] = {}; };
  const pistaDe = m => PISTAS.some(p => p.id === m.pista) ? m.pista : PISTAS[0].id, guardado = () => Object.assign({}, store.get(ID, {})); /* pistaDe: a última em que se esteve */
  const tempo = ms => { ms = Math.max(0, Math.round(ms)); const m = Math.floor(ms / 60000); return m + ":" + ((ms - m * 60000) / 1000).toFixed(3).padStart(6, "0"); };
  /* o melhor que se fez nas corridas contra o computador, começando pelo nível mais difícil: só aparece a quem ainda não tem tempo no contra-relógio */
  const NIVEIS = [["extremo", "Extremo"], ["dificil", "Difícil"], ["medio", "Médio"], ["facil", "Fácil"]];
  function corrida(m, id) { const c = m.corridas && typeof m.corridas === "object" ? m.corridas : {}, l = NIVEIS.map(([n, nome]) => [c[id + ":" + n], nome]).filter(([r]) => r && r.pos >= 1), v = l.find(([r]) => r.pos === 1) || l[0]; return v ? (v[0].pos === 1 ? "Vitória" : v[0].pos + ".º lugar") + " no " + v[1] : ""; }
  /* um campeonato por acabar, para quem deixou o jogo nele (js/logic/campeonato.js) */
  const FIM = 6, campeonato = m => { const n = m.tipo === "corrida" && m.corrida && m.corrida.camp === true && m.camp && Array.isArray(m.camp.r) ? m.camp.r.length : 0; return n > 0 && n < FIM ? "Campeonato: " + n + " de " + FIM : ""; };
  let jogo = null, vez = 0;

  /* O estilo também só entra com o jogo. */
  const estilo = () => new Promise(r => { let l = document.getElementById("css-bolide"); if (l) return r(); l = el("link", { id: "css-bolide", rel: "stylesheet", href: "css/bolide.css" }); l.onload = l.onerror = () => r(); document.head.appendChild(l); });
  /* O que de fora se abre no jogo: o campeonato e as salas de corridas com amigos (js/bolide/convite.js), pelo convite por link (js/app.js) ou pelo que se cola em Amigos (js/amigos.js).
     codigoEm: o código que vem num link ou no meio de uma mensagem. */
  Sala.corridas = {
    campeonato() { const m = guardado(); store.set(ID, Object.assign(m, { tipo: "corrida", corrida: Object.assign({}, m.corrida, { camp: true }) })); Sala.go(ID); }, /* da vitrina (js/trofeus.js) vai-se direito ao campeonato */
    codigoEm(t) { const s = String(t || ""), m = /corrida\/([0-9a-z]{7})(?![0-9a-z])/i.exec(s) || /b[oó]lide[\s-]*([0-9a-z]{3}[\s-]?[0-9a-z]{4})(?![0-9a-z])/i.exec(s); return m ? m[1].replace(/[\s-]/g, "").toUpperCase() : ""; },
    convite: t => import("../bolide/convite.js").then(m => m.convite(t)).catch(e => { console.error(e); toast(navigator.onLine === false ? "Falta a internet para abrir o convite." : "Não foi possível abrir o convite. Tenta outra vez.", 4000); })
  };
  async function mount({ board }, { sala } = {}) { /* sala: vem de um convite, e abre-se logo na sala com os amigos */
    const eu = ++vez, espera = el("p", { class: "msg", role: "status" }, "A abrir o circuito…"); board.appendChild(espera);
    try {
      const [mod] = await Promise.all([import("../bolide/jogo.js"), estilo()]); if (eu !== vez) return;
      const j = await mod.abre(board, { ID, PISTAS, LOTE, tempo, daPista, pistaDe, sala, vivo: () => eu === vez }); espera.remove(); if (eu === vez) jogo = j; else if (j) j.fecha();
    } catch (e) { if (eu === vez) espera.textContent = navigator.onLine === false ? "Falta a internet para abrir o Bólide pela primeira vez." : "Não foi possível abrir o Bólide. Volta ao menu e tenta outra vez."; }
  }
  /* a meio de carregar ainda não há jogo para fechar, mas a página volta logo ao normal */
  function unmount() { vez++; if (jogo) jogo.fecha(); jogo = null; document.documentElement.classList.remove("bo-cheio", "bo-corre"); }

  Sala.registerGame({
    id: ID, name: "Bólide", ready: true, statsKind: "score", diffs: PISTAS, lastDiff: () => pistaDe(guardado()),
    desc: "Campeonato, corridas com amigos e contra-relógio.",
    pts: p => tempo(LOTE - p), unitLabel: "Volta", emptyText: "Ainda não há voltas.<br>A primeira é tua.", /* pts: como se escrevem os pontos deste jogo */
    art: '<svg viewBox="0 0 36 36"><path d="M2 20h9v-4h5l5-3h4l3 4 6 1 2 5H2z" fill="var(--blue)"/><circle cx="10" cy="23" r="4" fill="var(--ink)"/><circle cx="28" cy="23" r="4" fill="var(--ink)"/></svg>',
    meta() { const g = guardado(), id = pistaDe(g), m = daPista(g, id), volta = m.melhor && m.melhor.ms > 0 && PISTAS.find(p => p.id === id).label + ": " + tempo(m.melhor.ms); return [{ text: campeonato(g) || volta || corrida(g, id) || "Cerca de 2 min" }].concat(m.medalha ? [{ text: m.medalha, cls: "good" }] : []); },
    help: () => "<h4>Objetivo</h4><p>No <b>contra-relógio</b>, dar a volta mais rápida ao circuito: a primeira passagem pela meta é lançada e, a partir daí, o relógio não para, volta atrás de volta. Contra o <b>computador</b> ou com os <b>amigos</b>, chegar ao fim à frente dos outros.</p>" +
      "<h4>Contra o computador</h4><p>Escolhes a dificuldade, as voltas, quantos carros correm (até dez) e de onde partes. Arranca-se quando as cinco luzes se apagam: até lá o carro está preso, por isso não há falsas partidas.</p><p>Ao alto, à esquerda, tens o teu lugar, a volta e os carros mais próximos, com os segundos que vos separam. Uma seta vermelha junto ao teu carro avisa que há outro desse lado. Atrás de um adversário acende-se <b>Cone de ar</b> (na cabina, <b>AR</b> no volante): o ar trava-te menos e ganhas balanço para passar. Os toques fazem perder tempo, mas não estragam o carro.</p><p>As voltas dadas nas corridas não contam para o ranking nem para as medalhas.</p>" +
      "<h4>Campeonato</h4><p>São seis corridas contra o computador, duas em cada circuito e sempre com dez carros. Os dez primeiros ganham 25, 18, 15, 12, 10, 8, 6, 4, 2 e 1 pontos, e o título é de quem tiver mais no fim. Na primeira corrida partes em 5.º. Nas outras, os seis primeiros da anterior partem por ordem trocada: quem ganhou parte em 6.º.</p><p>Podes parar entre corridas e continuar noutro dia e, com a sessão aberta, noutro aparelho. Uma corrida que não acabes não conta, e podes corrê-la outra vez. Há taças de ouro, prata e bronze para ganhar em cada dificuldade.</p>" +
      "<h4>Com amigos</h4><p>Quem tem conta abre uma sala e manda o convite. Quem o recebe só precisa do link, ou do código, e de um nome. Cabem dez pessoas, cada uma no seu telemóvel ou computador, e o computador completa a grelha. Quem abriu a sala escolhe a corrida e dá a partida; a pintura do carro escolhe-a cada um, tocando no seu nome.</p><p>A corrida não para. Se fizeres uma pausa, se atenderes uma chamada ou se te faltar a rede, o computador conduz por ti até voltares. Quem chega a meio vê o resto da corrida e entra na próxima.</p><p>Os pontos são os do campeonato e vão-se somando enquanto a sala existir. Na corrida seguinte, quem ficou atrás parte à frente.</p><p>A quem tem conta e leva o carro até à meta, cada corrida dá também pontos para a época do mês. É preciso que pelo menos duas pessoas tenham conduzido meia volta: o que o computador anda por alguém não conta.</p>" +
      "<h4>Os circuitos</h4><p>O <b>Barlavento</b> tem 4,65 km e passa a volta a subir e a descer. A <b>Linha</b> tem 4,18 km, uma reta de quase um quilómetro, um gancho apertado e uma última curva que nunca mais acaba. O <b>Trópico</b> tem 4,31 km e corre-se ao contrário dos outros, quase sempre a virar para a esquerda: desce-se da primeira curva até ao lago e sobe-se tudo outra vez até à meta. Cada circuito tem o seu ranking, os seus tempos a bater e o teu fantasma.</p>" +
      "<h4>Conduzir</h4><p>No telemóvel, de pé ou deitado: o volante fica à esquerda, o travão e o acelerador à direita. Nas <b>Opções</b> podes virar com botões ou a inclinar o telemóvel (aí, a metade esquerda do ecrã trava e a direita acelera), trocar os lados, deixar o carro acelerar e travar por ti, ou baixar o som do motor.</p><p>A máquina fotográfica do canto muda a vista: de longe, em cima do halo ou na cabina.</p><p>No computador: setas ou WASD, e o carro acelera sozinho. R para recomeçar (a meio de uma corrida, duas vezes), C para mudar de vista e P para a pausa. Também aceita um comando de jogos.</p>" +
      "<h4>A linha na pista</h4><p>Verde é para acelerar; amarela e vermelha, para travar. A relva e a gravilha seguram o carro: sair da pista custa tempo, mas não anula a volta.</p>" +
      "<h4>As asas</h4><p>Em duas retas de cada circuito, as asas abrem sozinhas e acende-se a luz <b>DRS</b>. Fecham mal travas. É só para ver: não tens de carregar em nada, nem ganhas tempo com isso.</p>" +
      "<h4>Quem perseguir</h4><p>No contra-relógio, escolhe um piloto da casa e o carro fantasma dele parte contigo. O número ao alto diz quanto levas de avanço (verde) ou de atraso (vermelho). Bater o Jorge Russo vale bronze, o Carlos do Clero prata, o Luís Hamiltão ouro e o Valter Botas um azulejo.</p>" +
      "<h4>De onde vêm as pistas</h4><p>O traçado é © dos <b>contribuidores do OpenStreetMap</b> (licença ODbL) e foi adaptado; o relevo vem do Copernicus DEM (© DLR e.V. 2010-2014 e © Airbus Defence and Space GmbH 2014-2018, fornecido ao abrigo do COPERNICUS pela União Europeia e pela ESA; todos os direitos reservados), a cobertura do solo do ESA WorldCover 2021 (CC BY 4.0) e as árvores da Linha e do Trópico dos mapas de copas da Meta e do World Resources Institute (CC BY 4.0). Nada disto tem a aprovação dessas entidades. Os avisos completos estão em <a href=\"licencas/circuito.txt\" target=\"_blank\" rel=\"noopener\">licencas/circuito.txt</a>.</p>",
    mount, unmount, save() { if (jogo) jogo.pausa(); }, jogo: () => jogo
  });
})();
