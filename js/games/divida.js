/* Sala de Espera — Dívida: uma história de noite, ao volante, pelas ruas verdadeiras de Delães (Vila Nova de Famalicão).
   Isto é só o que o menu precisa de saber. O mapa está em js/data/delaes.js, as contas em js/logic/divida.js e o resto em js/divida/, e só se carregam ao abrir. */
(function () {
  "use strict";
  const { el, store } = Sala, ID = "divida", MISSOES = 3, RUAS = 27; let jogo = null, vez = 0;
  const guardado = () => { const g = store.get(ID, null) || {}; return { aberto: Math.max(0, Math.min(MISSOES, Math.floor(+g.aberto) || 0)), ruas: g.ruas && typeof g.ruas === "object" ? Object.keys(g.ruas).length : 0 }; };
  const estilo = () => new Promise(r => { if (document.getElementById("css-divida")) return r(); const l = el("link", { id: "css-divida", rel: "stylesheet", href: "css/divida.css" }); l.onload = l.onerror = () => r(); document.head.appendChild(l); });
  async function mount({ board }) {
    const eu = ++vez, espera = el("p", { class: "msg", role: "status" }, "A noite está a cair em Delães…"); board.appendChild(espera);
    try { const [mod] = await Promise.all([import("../divida/jogo.js"), estilo()]); if (eu !== vez) return; const j = await mod.abre(board, { ID, vivo: () => eu === vez }); espera.remove(); if (eu === vez) jogo = j; else if (j) j.fecha(); }
    catch (e) { if (eu === vez) espera.textContent = navigator.onLine === false ? "Falta a internet para abrir este jogo pela primeira vez." : "Não foi possível abrir o jogo. Volta ao menu e tenta outra vez."; }
  }
  function unmount() { vez++; if (jogo) jogo.fecha(); jogo = null; document.documentElement.classList.remove("dda-cheio", "dda-corre"); }

  Sala.registerGame({
    id: ID, name: "Dívida", ready: true, noRank: true, statsKind: "score", diffs: [{ id: "historia", label: "História" }], lastDiff: () => "historia",
    desc: "Entregas de noite, por Delães inteira.", unitLabel: "Entregas",
    art: '<svg viewBox="0 0 36 36"><rect x="3" y="3" width="30" height="30" rx="7" fill="var(--ink)"/><path d="M13 33l3-20h4l3 20z" fill="var(--blue)"/><circle cx="25" cy="10" r="4" fill="var(--yellow)"/></svg>',
    meta() { const g = guardado(); return [{ text: g.aberto ? g.aberto + " de " + MISSOES + " entregas" : "Cerca de 5 min" }].concat(g.ruas ? [{ text: Math.min(RUAS, g.ruas) + " de " + RUAS + " ruas", cls: "blue" }] : []); },
    help: () => "<h4>A história</h4><p>Voltaste de França para o funeral do teu irmão Tiago e ficaste com a dívida dele: oitenta mil euros. Pagas a trabalhar de noite, a levar caixas que não se abrem. É uma história para quem já tem idade para a noite: há ameaças e uma morte por explicar.</p>" +
      "<h4>Conduzir</h4><p>No telemóvel, desliza o polegar de um lado para virar e usa os pedais do outro. Parado, o travão faz marcha atrás. O travão de mão ajuda nas curvas apertadas. No computador: setas ou WASD, espaço para o travão de mão, E para aceitar biscates e P para pausa. Também aceita um comando de jogos.</p>" +
      "<h4>Entregas</h4><p>Segue a linha amarela do mapa redondo e <b>trava até parares dentro da coluna de luz</b>. Algumas caixas partem-se com as pancadas, e outras têm hora. Se correr mal, tentas outra vez a partir da última paragem.</p>" +
      "<h4>À solta</h4><p>Também podes só andar por aí. De vez em quando aparece um <b>biscate</b>, que abate à dívida. E passa pela Avenida Albino Marques: o Nelinho está lá sempre, e a Vanessa também.</p>" +
      "<h4>Delães</h4><p>As ruas, os nomes, os edifícios e os montes vêm de mapas públicos. As fachadas, as cores e a altura da maior parte das casas são imaginadas, e as personagens também. Percorre as " + RUAS + " ruas com nome para ficares a conhecer a vila inteira.</p><p><small>Mapa: © colaboradores do OpenStreetMap, Overture Maps e Microsoft (ODbL); relevo Copernicus DEM (© DLR e.V. e Airbus Defence and Space GmbH); solo © ESA WorldCover; árvores Meta e WRI (© Maxar).</small></p>",
    mount, unmount, save() { if (jogo) jogo.pausa(); }, jogo: () => jogo
  });
})();
