/* Sala de Espera — Dominó, a quatro com a Dona Graça por parceira, a dois contra o Avelino, ou com amigos.
   Regras e adversários em js/logic/domino.js; a mesa em js/mesa-domino.js; as mesas com amigos em js/mesas.js. */
(function () {
  "use strict";
  const R = SalaLogica.domino, so = Sala.mesa.sozinho({ id: "domino", R, origem: 4, diff: n => n === 2 ? "dois" : "quatro", mesa: Sala.mesaDomino, dar: "Dar as pedras" });
  const mesas = Sala.mesas.jogo("domino", so);

  function help() {
    return "<h4>Objetivo</h4><p>Ficar sem pedras antes dos adversários. Quem ganha a mão marca as pintas que sobraram do outro lado, e a partida é de quem chegar primeiro aos 100 pontos.</p>" +
      "<h4>Como se joga</h4><ul><li>São 28 pedras, sete para cada um. A quatro, joga-se a pares: o teu parceiro está à tua frente.</li><li>Na primeira mão sai o <b>duplo seis</b>, e é obrigatório jogá-lo. Nas seguintes, sai quem ganhou a anterior, com a pedra que quiser.</li><li>A vez passa para a direita. Cada um encosta uma pedra a uma das pontas da linha, com o mesmo número.</li><li>Se a pedra servir dos dois lados, toca nela e depois no sítio onde a queres.</li><li>Quem não tem pedra que sirva, passa. Quem tem, é obrigado a jogar.</li></ul>" +
      "<h4>Fim da mão</h4><ul><li><b>Bater:</b> quem joga a última pedra ganha a mão e marca as pintas que ficaram nas mãos dos adversários.</li><li><b>Fechado:</b> se já ninguém pode jogar, ganha o lado com menos pintas, e marca as do outro. Com as mesmas, ninguém marca.</li></ul>" +
      "<h4>A dois</h4><p>As outras 14 pedras ficam no monte. Quem não tem pedra que sirva tira do monte até lhe sair uma, e só passa quando ele acabar. Sem o duplo seis na mão de ninguém, sai o duplo mais alto.</p>" +
      "<h4>Com amigos</h4><p>Escolhe em <b>Jogadores</b>, no topo. Os lugares vazios ficam para as personagens, que também jogam por quem se ausentar.</p>" +
      "<p>Cada café tem as suas regras. Aqui os adversários jogam só com o que veem: as pedras deles, a mesa e quem passou a quê.</p>";
  }

  Sala.registerGame({
    id: "domino", name: "Dominó", ready: true, noRank: true, soStats: true, diffs: [{ id: "quatro", label: "A quatro" }, { id: "dois", label: "A dois" }, { id: "amigos", label: "Com amigos" }],
    desc: "Pedras de osso em mesa de mármore, a pares ou a dois.",
    art: '<svg viewBox="0 0 36 36"><rect width="36" height="36" rx="8" fill="#101B36"/><g transform="translate(9 0) scale(.36)">' + Sala.mesaDomino.face("36") + "</g></svg>",
    meta: () => mesas.meta(["quatro", "dois", "amigos"]),
    help, mount: mesas.mount, unmount: mesas.unmount, tick: mesas.tick, save: mesas.save, esquece: mesas.esquece
  });
})();
