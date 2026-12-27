/* Sala de Espera — Onda gigante: as ondas. Sítios inventados; cada onda parte-se sempre da mesma maneira, para os pontos se poderem comparar.
   H: altura em metros. secoes: [segundos, rapidez, tubo, altura]. A rapidez diz a que velocidade a espuma vem atrás (1 é o que se ganha a cair
   da crista até à base); o tubo, de 0 a 1, quanto o lábio se atira para a frente; a altura multiplica H.
   espelho: a onda abre para a direita de quem está virado para a praia, que no ecrã é a esquerda; as contas são iguais, só o ecrã é que se vira ao contrário.
   pressa: multiplica a rapidez de todas; folga: quanto a espuma espera por quem está quase a ser apanhado; metas: os pontos dos quatro surfistas da casa. */
(function (raiz) {
  "use strict";
  raiz.SALA_ONDAS = {
    enseada: { nome: "Enseada da Garça", H: 10, pressa: 1, folga: 1, metas: [1000, 3500, 8000, 13000], secoes: [[4, .45, 0, 1], [7, .54, 0, 1], [6, .62, .2, 1.05], [6, .5, 0, .95], [7, .58, .8, 1.1], [6, .5, 0, .95], [6, .66, .2, 1.05], [7, .58, .9, 1.1], [6, .5, 0, .95], [5, .45, 0, .8]] },
    laje: { nome: "Laje do Polvo", H: 13, espelho: true, pressa: 1.02, folga: .8, metas: [1400, 5500, 12000, 19000], secoes: [[4, .48, 0, 1], [5, .56, .2, 1], [7, .62, 1, 1.12], [6, .52, 0, .95], [5, .72, .2, 1], [8, .62, 1, 1.15], [6, .52, 0, .95], [5, .7, .2, 1.05], [8, .62, 1, 1.15], [5, .55, 0, .95], [5, .46, 0, .8]] },
    cabo: { nome: "Cabo Bravio", H: 17, pressa: 1.07, folga: .6, metas: [1400, 5000, 9500, 14000], secoes: [[4, .48, 0, 1], [7, .58, 0, 1], [5, .76, .2, 1.05], [7, .54, 0, .95], [7, .62, .9, 1.1], [5, .78, 0, 1], [7, .55, .2, 1], [5, .8, .2, 1.1], [7, .62, 1, 1.1], [6, .54, 0, .95], [5, .46, 0, .8]] },
    farol: { nome: "Praia do Farol", H: 22, espelho: true, pressa: 1.08, folga: .55, metas: [1500, 5000, 9500, 14000], secoes: [[4, .48, 0, 1], [7, .6, .2, 1], [5, .78, 0, 1.05], [7, .62, .95, 1.1], [6, .54, 0, .95], [5, .84, .2, 1.05], [7, .58, 0, 1], [8, .64, 1, 1.12], [5, .82, .2, 1.05], [7, .56, 0, .95], [5, .46, 0, .8]] },
    canhao: { nome: "Canhão do Norte", H: 30, pressa: 1.1, folga: .45, metas: [1200, 5000, 10000, 15500], secoes: [[4, .48, 0, 1], [7, .62, .2, 1], [6, .8, .2, 1.08], [6, .58, 0, .95], [8, .64, .95, 1.1], [5, .86, .2, 1.05], [6, .58, 0, .95], [8, .66, 1, 1.15], [6, .86, .2, 1.08], [6, .6, 0, 1], [6, .54, 0, .95], [5, .46, 0, .8]] }
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
