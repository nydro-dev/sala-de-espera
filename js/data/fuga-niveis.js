/* Fuga do hospital — as doze fugas. O que quer dizer cada letra dos mapas está em js/logic/fuga.js (mapa).
   Tudo aqui tem saída: testes/fuga.teste.mjs joga cada nível do princípio ao fim, com o pastel e sem ninguém dar por nada. Ao mudar um mapa, correr esse teste.
   As maiúsculas que não são E nem O dão nome a um sítio. gente: quem anda por lá (rota "A2B" = vai de A a B e fica 2 s em A; olha e varre em graus, 0 = direita, 90 = baixo).
   guiao: por onde passa o jogador automático dos testes, e onde carrega no botão (!). */
(function (G) {
  "use strict";
  const N = G.SalaLogica.fuga.NIVEIS; N.length = 0;
  N.push(
    { id: "sala", nome: "Sala de espera", tema: "sala", dica: "Mexe o polegar devagar e ninguém te ouve. O leque de luz é o que a pessoa vê: não entres nele.", tecla: "Anda com as setas ou WASD. O leque de luz é o que a pessoa vê: não entres nele.",
      mapa: ["######E######", "#p.........p#", "#.A...o...B.#", "#...........#", "#.dddd.dddd.#", "#...........#", "###+#####+###", "#p..........#", "#.bbbb.bbbb.#", "#.....o.....#", "#.bbbb.bbbb.#", "#..........*#", "#.bbbb.bbbb.#", "#p....@....p#", "#############"],
      gente: [{ rota: "A3B3" }], guiao: "*E" },
    { id: "consultas", nome: "Corredor das consultas", tema: "consultas", dica: "Nos armários ninguém te vê. Encosta-te a um e carrega em Esconder.",
      mapa: ["######E######", "#.....o.....#", "#.p.......p.#", "####.....####", "#..#.....#..#", "#..+..A..+*.#", "#a.#.....#..#", "####.....####", "#..#..o..#..#", "#..+.....+..#", "#..#.....#a.#", "####.....####", "#..#.....#..#", "#..+..B..+..#", "#a.#.....#..#", "####..o..####", "#...........#", "#.bbb...bbb.#", "#.....@.....#", "#############"],
      gente: [{ rota: "A2B2" }], guiao: "*E" },
    { id: "cafe", nome: "Hora do café", tema: "cafe", dica: "A máquina de café faz um barulhão. Tira um, e vê quem vem espreitar.",
      mapa: ["#########E###", "#.o.........#", "#........A..#", "#ddddddd....#", "#.......#.###", "#.v.....#...#", "#.......#...#", "#....o..+...#", "#.......#.o.#", "#####.###...#", "#...........#", "#.mm...mm...#", "#..........p#", "#.mm...mm...#", "#...o.......#", "#*....@....p#", "#############"],
      gente: [{ tipo: "seguranca", rota: "A", olha: 90, varre: 25 }], cafe: 12, guiao: "*v!E" },
    { id: "corre", nome: "Corre!", tema: "corredor", foge: 20, dica: "Deram por ti! Polegar ao fundo e não pares.", tecla: "Deram por ti! Shift para correr, e não pares.",
      mapa: ["###########E#", "#.....o.....#", "#..b..b..b..#", "#...........#", "#.###########", "#....d..o...#", "#.......d...#", "#..d......d.#", "###########.#", "#....p......#", "#..p..op..p.#", "#........*..#", "#.###########", "#......c....#", "#..c..o..c..#", "#.....c.....#", "###########.#", "#...m.......#", "#.m...m..m..#", "#.....o.m...#", "#.###########", "#...........#", "#.b..b.o.b..#", "#........@.A#", "#############"],
      gente: [{ rota: "A", teimoso: true, atraso: .9, muda: { caca: 3.75 } }], guiao: "*E" },
    { id: "molhado", nome: "Chão molhado", tema: "consultas", dica: "A Dona Amélia da limpeza está do teu lado. O carro dela tapa-te; o chão que deixa atrás escorrega.",
      mapa: ["#####E#####", "#W........#", "#....G....#", "#U........#", "###.....###", "###..T..###", "###..o..###", "###.....###", "###b...b###", "###.....###", "###.....###", "###b.o.b###", "###.....###", "###..S..###", "#........a#", "#.........#", "#*...o....#", "#p...@...p#", "###########"],
      gente: [{ tipo: "seguranca", rota: "G", olha: 90, varre: 42, ritmo: .7 }, { tipo: "limpeza", rota: "S3TU1W2UT" }], guiao: "*E" },
    { id: "camaras", nome: "Olhos na parede", tema: "vigia", dica: "As câmaras chamam quem estiver mais perto. No quadro elétrico, desligas todas por uns segundos.",
      mapa: ["#######E#######", "#.....o.......#", "#.A.........B.#", "#.....p.p.....#", "####+#####+####", "#C.....#.....D#", "#......#......#", "#......%......#", "#..mm..%..mm..#", "#......%......#", "#..o...#...o..#", "###+####...####", "#.....#......q#", "#.....#.......#", "#*....+...o...#", "#..F..#.......#", "#.bb..#..bb...#", "#p....#...@...#", "###############"],
      gente: [{ tipo: "medico", rota: "A2B2" }], camaras: [{ em: "C", olha: 50, varre: 35 }, { em: "D", olha: 130, varre: 35 }], semCamaras: 15, guiao: "*q!E" },
    { id: "lavandaria", nome: "Lavandaria", tema: "lavandaria", dica: "Entra no carro da roupa e passeia-te com ele. Se alguém olhar, fica quieto.",
      mapa: ["#######E#######", "#......o......#", "#.A.........B.#", "#.............#", "#####.....#####", "#.............#", "#..o.......o..#", "#.C...........#", "#...........D.#", "#.............#", "#####.....#####", "#.............#", "#.r....o......#", "#.............#", "#..cc.....cc..#", "#*.....@.....p#", "###############"],
      gente: [{ rota: "A1B1" }, { tipo: "seguranca", rota: "C", olha: 0, varre: 50 }, { rota: "D", olha: 180, varre: 60, ritmo: 1.1 }], guiao: "*E" },
    { id: "raiox", nome: "Raio X", tema: "raiox", ambiente: .08, dica: "No escuro veem muito menos. Junto ao interruptor, apaga a luz.",
      mapa: ["####E##########", "#.............#", "#.A....O....B.#", "#.............#", "#.ccc..#..ccc.#", "#......#......#", "#..O...+...O..#", "#C.....#......#", "####+######+###", "#......#......#", "#...o..#......#", "#......#..i...#", "#..cc..#......#", "#......+..o...#", "#*.....#......#", "#p.....#...@..#", "###############"],
      gente: [{ rota: "A1B1" }, { tipo: "seguranca", rota: "C", olha: 0, varre: 50 }], guiao: "*i!E" },
    { id: "dois", nome: "Agora são dois", tema: "corredor", foge: 19, dica: "Quem corre no chão molhado estatela-se. Tu escorregas; eles caem.", tecla: "Quem corre no chão molhado estatela-se. Tu escorregas; eles caem.",
      mapa: ["#E###########", "#.....o.....#", "#..c..c..c..#", "#...........#", "###########.#", "#.....F.....#", "#..b..o..b..#", "#.....H.....#", "#.###########", "#...d....d..#", "#.d..o.d....#", "#....d...d..#", "###########.#", "#*....B.....#", "#..p..o..p..#", "#.....C.....#", "#.###########", "#...m...m...#", "#.m...o...m.#", "#...m...m...#", "###########.#", "#...........#", "#..b.o.b....#", "#AD..@......#", "#############"],
      gente: [{ rota: "A", teimoso: true, atraso: .8, muda: { caca: 4 } }, { tipo: "seguranca", rota: "D", teimoso: true, atraso: .9, muda: { caca: 4.15 } }, { tipo: "limpeza", rota: "BC" }, { tipo: "limpeza", rota: "FH" }], guiao: "*E" },
    { id: "arquivo", nome: "O arquivo", tema: "arquivo", dica: "A porta vermelha só abre com cartão. Há um esquecido num gabinete.",
      mapa: ["###########E###", "#.....o.......#", "#.A.........p.#", "#.............#", "#######x#######", "#..#.......#..#", "#..+...o...+k.#", "#a.#.......#..#", "####.......####", "#.B.........C.#", "#.p#.#p#.#p#..#", "#..#.#.#.#.#..#", "#......o......#", "#.D.........F.#", "#..#.#.#.#.#.a#", "#*.#.#.#.#.#..#", "#.......@.....#", "###############"],
      gente: [{ rota: "A2" , olha: 0, varre: 70, ritmo: 1 }, { tipo: "seguranca", rota: "B1C1F1D1" }], guiao: "*kE" },
    { id: "apagao", nome: "Apagão", tema: "apagao", ambiente: .05, dica: "Faltou a luz. Só se vê onde apontam as lanternas.",
      mapa: ["#######E#######", "#.A.........B.#", "#..p.......p..#", "#..#####+###..#", "#..#.......#..#", "#..#.C...*.#..#", "#..#.......#..#", "#..####.####..#", "#H...........K#", "#.............#", "#G...........J#", "#..##.###.##..#", "#..#.......#..#", "#..+...o...+..#", "#..#.......#..#", "#..####.####..#", "#.............#", "#.bb...@...bb.#", "###############"],
      gente: [{ tipo: "seguranca", rota: "A1B1" }, { tipo: "seguranca", rota: "HKJG" }, { rota: "C", olha: 60, varre: 60 }], guiao: "*E" },
    { id: "porta", nome: "A porta principal", tema: "entrada", dica: "É a última porta, e está cá toda a gente. Usa tudo o que aprendeste.",
      mapa: ["#######E#######", "%.............%", "%......A......%", "%..p.......p..%", "%.............%", "#ddddd...ddddd#", "#......o......#", "#.B.........C.#", "#.............#", "###+###x###+###", "#....#...#....#", "#.v..#...#..q.#", "#....#.o.#....#", "#..o.+.G.+.o..#", "#....#...#H...#", "#a...#...#..k.#", "##+###...###+##", "#.............#", "#.D....o....F.#", "#..r..........#", "#..bbb...bbb..#", "#.............#", "#*.....@.....p#", "###############"],
      gente: [{ tipo: "seguranca", rota: "A", olha: 90, varre: 45, ritmo: .8 }, { rota: "B2C2" }, { rota: "D1F1" }], camaras: [{ em: "H", olha: 40, varre: 40 }], cafe: 16, guiao: "*kv!E" }
  );
})(typeof globalThis !== "undefined" ? globalThis : self);
