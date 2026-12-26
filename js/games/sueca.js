/* Sala de Espera — Sueca, com a Dona Graça por parceira contra o Zé Manel e o Avelino, ou com amigos.
   Regras e adversários em js/logic/sueca.js; a mesa em js/mesa.js; as mesas com amigos em js/mesas.js. */
(function () {
  "use strict";
  const { naipeSVG } = Sala, so = Sala.mesa.sozinho({ id: "sueca", R: SalaLogica.sueca, n: 4, diff: () => "partida" });
  const mesas = Sala.mesas.jogo("sueca", so);

  function help() {
    return "<h4>Objetivo</h4><p>És tu e a Dona Graça contra o Zé Manel e o Avelino. Cada mão vale 120 pontos: ganha a equipa que fizer mais de 60. A partida é da primeira a chegar a quatro jogos.</p>" +
      "<h4>Como se joga</h4><ul><li>Dez cartas para cada um. A carta que ficou à vista diz qual é o trunfo.</li><li>Começa quem está à direita de quem deu, e a vez passa sempre para a direita.</li><li><b>Assistir é obrigatório:</b> se tens cartas do naipe que saiu, tens de jogar uma delas. Só ficam claras as que podes jogar.</li><li>Se não tens, podes cortar com um trunfo ou jogar outra qualquer.</li><li>Leva a vaza a carta mais alta do naipe que saiu, ou o trunfo mais alto. Quem a leva, joga a seguir.</li></ul>" +
      "<h4>Quanto valem as cartas</h4><ul><li>Da mais forte para a mais fraca: Ás, 7, Rei, Valete, Dama, 6, 5, 4, 3, 2.</li><li>Ás 11 pontos, 7 (a manilha) 10, Rei 4, Valete 3, Dama 2. As outras não valem nada.</li></ul>" +
      "<h4>Jogos</h4><ul><li>Mais de 60 pontos: um jogo. Mais de 90: dois. As vazas todas: quatro.</li><li>Com 60 a 60, ninguém ganha a mão.</li></ul>" +
      "<h4>Adversários</h4><p>Jogam só com o que veem: a mão deles e as cartas que já saíram. Ninguém espreita a tua.</p>" +
      "<h4>Com amigos</h4><p>Toca em <b>Com amigos</b>, no topo. Os lugares vazios ficam para as personagens, e o Avelino, a Dona Graça e o Zé Manel também jogam por quem se ausentar.</p>" +
      "<p>Podes sair a meio: a mesa fica como a deixaste.</p>";
  }

  Sala.registerGame({
    id: "sueca", name: "Sueca", ready: true, noRank: true, soStats: true, diffs: [{ id: "partida", label: "Partidas" }, { id: "amigos", label: "Com amigos" }],
    desc: "A pares, contra o Zé Manel e o Avelino, ou com amigos.",
    art: '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="#17563F"/>' + naipeSVG("E", 12, 18, .22, "#F6F4EC") + naipeSVG("C", 25, 18, .22, "#E9AE2B") + "</svg>",
    meta: () => mesas.meta(["partida", "amigos"]),
    help, mount: mesas.mount, unmount: mesas.unmount, tick: mesas.tick, save: mesas.save, esquece: mesas.esquece
  });
})();
