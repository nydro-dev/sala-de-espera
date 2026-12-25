/* Sala de Espera — Bisca (de três), a dois contra o Avelino, a quatro com a Dona Graça, ou com amigos.
   Regras e adversários em js/logic/bisca.js; a mesa em js/mesa.js; as mesas com amigos em js/mesas.js. */
(function () {
  "use strict";
  const { naipeSVG } = Sala, so = Sala.mesa.sozinho({ id: "bisca", R: SalaLogica.bisca, diff: n => n === 2 ? "dois" : "quatro" });
  const mesas = Sala.mesas.jogo("bisca", so);

  function help() {
    return "<h4>Objetivo</h4><p>Fazer mais de 60 dos 120 pontos do baralho, com três cartas na mão de cada vez. A partida é de quem chegar primeiro a quatro jogos.</p>" +
      "<h4>Como se joga</h4><ul><li>Três cartas para cada um. A seguinte fica à vista e diz qual é o trunfo; as outras fazem o monte, em cima dela.</li><li>Começa quem está à direita de quem deu, e a vez passa para a direita.</li><li><b>Não é obrigatório assistir:</b> joga-se a carta que se quiser, até ao fim.</li><li>Leva a vaza o trunfo mais alto; sem trunfos, a carta mais alta do naipe que saiu primeiro.</li><li>Depois de cada vaza, todos tiram uma carta do monte, a começar por quem a levou, que também joga a seguir. A carta do trunfo é a última a sair.</li></ul>" +
      "<h4>Quanto valem as cartas</h4><ul><li>Da mais forte para a mais fraca: Ás, 7, Rei, Valete, Dama, 6, 5, 4, 3, 2.</li><li>Ás 11 pontos, 7 (a bisca) 10, Rei 4, Valete 3, Dama 2. As outras não valem nada.</li></ul>" +
      "<h4>Jogos</h4><ul><li>Mais de 60 pontos: um jogo. Mais de 90: dois. As vazas todas: quatro.</li><li>Com 60 a 60, ninguém ganha a mão.</li></ul>" +
      "<h4>A dois, a quatro ou com amigos</h4><p>Escolhe em <b>Jogadores</b>, no topo. A quatro, joga-se a pares: o teu parceiro está à tua frente. Com amigos, os lugares vazios ficam para as personagens.</p>" +
      "<p>Cada terra tem a sua Bisca. Esta é a de três cartas, sem troca do trunfo. Os adversários jogam só com o que veem.</p>";
  }

  Sala.registerGame({
    id: "bisca", name: "Bisca", ready: true, noRank: true, soStats: true, diffs: [{ id: "dois", label: "A dois" }, { id: "quatro", label: "A quatro" }, { id: "amigos", label: "Com amigos" }],
    desc: "Três cartas na mão e o trunfo à vista.",
    art: '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="#1E4FA3"/>' + naipeSVG("O", 18, 18, .3, "#E9AE2B") + "</svg>",
    meta: () => mesas.meta(["dois", "quatro", "amigos"]),
    help, mount: mesas.mount, unmount: mesas.unmount, tick: mesas.tick, save: mesas.save, esquece: mesas.esquece
  });
})();
