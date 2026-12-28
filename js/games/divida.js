/* Sala de Espera — Dívida: ao volante pela freguesia de Delães (Vila Nova de Famalicão), e uma história de noite.
   Isto é só o que o menu precisa de saber. As contas estão em js/logic/divida.js, o resto em js/divida/ e o mundo em delaes/; nada disso se carrega antes de abrir. */
(function () {
  "use strict";
  const { el, store } = Sala, ID = "divida", MISSOES = 3, RUAS = 27; let jogo = null, vez = 0;
  const guardado = () => { const g = store.get(ID, null) || {}; return { aberto: Math.max(0, Math.min(MISSOES, Math.floor(+g.aberto) || 0)), ruas: g.ruas && typeof g.ruas === "object" ? Object.keys(g.ruas).length : 0 }; };
  const estilo = () => new Promise(r => { if (document.getElementById("css-divida")) return r(); const l = el("link", { id: "css-divida", rel: "stylesheet", href: "css/divida.css" }); l.onload = l.onerror = () => r(); document.head.appendChild(l); });
  async function mount({ board }) {
    const eu = ++vez, vivo = () => eu === vez, espera = el("p", { class: "msg", role: "status" }, "A abrir…"), sai = () => { const b = document.querySelector('.game[data-g="divida"] .topbar .icon-btn'); if (b) b.click(); else location.hash = ""; }; board.appendChild(espera);
    try {
      const [{ avisa }] = await Promise.all([import("../divida/aviso.js"), estilo()]); if (!vivo()) return; if (!await avisa(board, { ID, vivo, sai }) || !vivo()) return;
      const mod = await import("../divida/jogo.js"); if (!vivo()) return; const j = await mod.abre(board, { ID, vivo }); espera.remove(); if (vivo()) jogo = j; else if (j) j.fecha();
    } catch (e) { if (vivo()) { document.documentElement.classList.remove("dda-cheio"); espera.textContent = navigator.onLine === false ? "Falta a internet para abrir este jogo pela primeira vez." : "Não foi possível abrir o jogo. Volta ao menu e tenta outra vez."; } }
  }
  function unmount() { vez++; if (jogo) jogo.fecha(); jogo = null; document.documentElement.classList.remove("dda-cheio", "dda-corre"); }

  Sala.registerGame({
    id: ID, name: "Dívida", ready: true, noRank: true, statsKind: "score", diffs: [{ id: "historia", label: "História" }], lastDiff: () => "historia",
    desc: "Delães inteira em 3D, ao volante.", unitLabel: "Entregas",
    art: '<svg viewBox="0 0 36 36"><rect x="3" y="3" width="30" height="30" rx="7" fill="var(--ink)"/><path d="M13 33l3-20h4l3 20z" fill="var(--blue)"/><circle cx="25" cy="10" r="4" fill="var(--yellow)"/></svg>',
    meta() { const g = guardado(); return [{ text: g.aberto ? g.aberto + " de " + MISSOES + " entregas" : "Cerca de 5 min" }].concat(g.ruas ? [{ text: Math.min(RUAS, g.ruas) + " de " + RUAS + " ruas", cls: "blue" }] : []); },
    help: () => "<h4>Conduzir</h4><p>No telemóvel, desliza o polegar de um lado para virar e usa os pedais do outro. Parado, o travão faz marcha atrás. O travão de mão ajuda nas curvas apertadas. Nos botões de cima mudas a câmara (de trás ou do lugar do condutor) e apitas.</p><p>No computador: setas ou WASD, espaço para o travão de mão, C para a câmara, H para apitar, E para aceitar biscates e P para pausa. Também aceita um comando de jogos.</p>" +
      "<h4>À solta</h4><p>Escolhe a hora do dia e anda por onde quiseres. São " + RUAS + " ruas com nome para conhecer. De vez em quando aparece um <b>biscate</b>, que abate à dívida. E passa pela Avenida Albino Marques: o Nelinho está lá sempre, e a Vanessa também.</p>" +
      "<h4>A história</h4><p>O Toni voltou de França para o funeral do irmão e ficou com a dívida dele: oitenta mil euros. Paga a trabalhar de noite, a levar caixas que não se abrem. Segue a linha amarela do mapa redondo e <b>trava até parares dentro da coluna de luz</b>. É uma história para quem já tem idade para a noite: há ameaças e uma morte por explicar.</p>" +
      "<h4>O que pede</h4><p>Foi feito para o iPhone 15 Pro Max ou mais recente e para os Android equivalentes. Se andar aos soluços, vai a Opções e põe a imagem mais leve.</p>" +
      "<h4>Delães</h4><p>As ruas, as casas, as árvores e os montes foram desenhados por cima de fotografias aéreas e mapas públicos. As fachadas são quase todas imaginadas, e as lojas, as marcas e as pessoas também.</p><p><small>Mapa: © colaboradores do OpenStreetMap, Overture Maps e Microsoft (ODbL). Fotografia aérea: Direção-Geral do Território (CC BY 4.0). Relevo: Copernicus DEM (© DLR e.V. e Airbus Defence and Space GmbH). Árvores: Meta e WRI (© Maxar). Materiais e céus: Poly Haven. Pessoas: MakeHuman. Sons: Freesound. A lista completa está em licencas/delaes.txt.</small></p>",
    mount, unmount, save() { if (jogo) jogo.pausa(); }, jogo: () => jogo
  });
})();
