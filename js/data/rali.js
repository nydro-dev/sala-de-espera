/* Sala de Espera — Rali: os troços, escritos como o navegador os lê. São estradas inventadas, à maneira das serras portuguesas.
   Cada troço é uma fila de sinais, da partida à meta:
     r80          reta de 80 m
     d4:60  e3:90 curva à direita ou à esquerda: aperto (1, a mais apertada, a 6) e quantos graus vira; com f no fim do aperto a curva fecha, com a abre
     s1 s2 s3     salto, do pequeno ao grande (a rampa fica nos metros antes do sinal, por isso vem sempre depois de uma reta)
     agua         a estrada passa por um ribeiro
     %5           daqui em diante sobe 5 em cada 100 (ou desce, com menos)
     w3.4         daqui em diante a estrada tem 3,4 m para cada lado do meio
     +vila -vila  começa e acaba uma zona: vila, nevoa, asf (asfalto), ponte, chuva
     gente        público à beira da estrada
   Mudar um sinal muda os tempos de toda a gente nesse troço: ver TEMPOS em js/logic/rali.js. */
(function (raiz) {
  "use strict";
  raiz.SALA_TROCOS = {
    xisto: {
      nome: "Aldeia do Xisto", piso: "terra", rumo: 20, altura: 420, notas: `
        w3.7 %3 r80 d5:40 r45 e4:65 r25 d4:60 %5 r55 e5:50 r50 gente s1 r80 d3:85 r30 e4:70 r45 e5f:75 %-2 r50 d2:100 r60
        agua r50 e3:80 %5 r40 d5:45 r50 e1:165 r45 gente d1:160 %3 r60 e4:55 r40
        w3.2 +vila +asf r35 d3:60 r28 e3:75 r26 d4:45 r40 gente e2:85 r30 -asf -vila w3.7 %-5 r50 d5:50 r65 e5:60 r40 d4:50 e4:55 r65 gente s2 r110 %-2
        d3:75 r45 e3f:95 r40 d5:55 r80 gente`
    },
    lua: {
      nome: "Serra da Lua", piso: "asf", rumo: 200, altura: 380, notas: `
        w3.5 %-4 r80 e5:45 r40 d4:60 r25 e3:75 r35 +nevoa d5:55 r45 e4:50 d3:80 r40 e1:165 gente r50 %-6 d3:60 r30 e4:70 r25 d2:95 r45 -nevoa e5:40 r60
        d4:65 e4:60 r70 %-2 +ponte r30 -ponte e3:85 r40 %4 d3:70 r25 e5:60 r50 +nevoa d4f:85 r40 e2:90 r45 gente d1:170 r45 %5 e4:55 r30
        d3:80 e3:75 r45 -nevoa d5:65 r60 +vila e3:65 r35 d3:60 r40 gente -vila e5:45 r60 +nevoa d4:70 r30 e3a:80 r45 d5:40 -nevoa r70 gente`
    },
    planalto: {
      nome: "Planalto", piso: "terra", rumo: 110, altura: 1450, notas: `
        w4 %2 r110 d6:30 r70 e5:50 r70 gente s2 r130 d4:60 r50 e5:55 r60 %5 d3:80 r55 e6:40 r100 s1 r90 e4:75 r40 d5:60 r60 %-2 e3f:90 r60 d6:45 r100 gente s3 r170
        %-5 d4:80 r45 e4:70 r60 d5:45 r70 agua r60 %3 d2:110 r55 e5:60 +asf r60 d6:35 r100 e5:45 r70 -asf gente d1:150 r60 %3 e4:65
        r55 d4a:75 r60 e5:55 r110 gente s2 r130`
    },
    montado: {
      nome: "Montado", piso: "terra", rumo: 300, altura: 190, notas: `
        w4.5 %1 r120 e6:35 r100 d5:45 r70 gente s2 r130 e4:70 r60 d5:50 r60 agua r60 d6:40 r100 e5:60 r50 %2 d3:85 r60 e4:60 r110 gente s3 r170 %-1
        d5:55 r70 agua r60 e5:50 r40 w3.6 +vila +asf r30 d4:55 r40 e4:50 r30 gente -asf -vila w4.5 r60 d6:45 r100 +chuva s1 r90 e3:80 r50 d4:75 r50 e5f:70 r60
        gente d2:105 r50 agua r50 %3 e5:45 r110 s2 r130 e4a:85 r60 %-2 d5:55 r70 gente s2 r110 d3:75 r50 e5:40 r70 -chuva`
    },
    costa: {
      nome: "Costa do Farol", piso: "terra", rumo: 75, altura: 46, notas: `
        w3.8 %1 r90 d5:45 r50 e4:60 r60 d5:40 r70 gente s1 r85 e5:55 r50 d3:80 r50 e3:85 r40 d4:50 r40 %-2 e2:80 r50 d3:75 r40 d5:45 r70 gente
        s2 r120 %2 e4:65 r40 d3f:70 r60 e5:40 r40 w3.3 +vila +asf r30 e3:60 r35 d3:65 r35 gente e4:45 r30 -asf -vila w3.8 r40 d4:60 r25 e4:70 r70 %3 d6:35 r100
        gente s1 r95 e5:50 r50 %-3 r10 d5:50 r60 e3f:75 r40 d5:55 r60 %1 d2:90 r60 e4:70 r25 e5:40 r120 gente s2 r130`
    },
    vinhas: {
      nome: "Vinhas do Rio", piso: "terra", rumo: 150, altura: 430, notas: `
        w3.4 +asf %-5 r80 e4:60 r40 d3:70 r50 gente e1:165 r60 d5:45 r50 d1:170 r60 e4:50 r40 -asf %-7 d3:65 r40 e1:160 gente r50 d4:55 r25 e3:75 r50 d1:165 r60
        e5:40 r40 %-4 e2:100 r50 d3:80 r40 +asf +vila d4:50 r40 e3:70 r30 gente e4:45 r30 -vila %-1 r50 +ponte r45 -ponte e3:80 r40 -asf %5 d2:95 r50 e4:60 r25 d4:70 r50
        gente e1:160 r60 %6 d5:45 r50 d1:170 r50 e5:50 r40 e3a:70 r40 +asf d4f:80 r40 e1:155 gente r50 d3:75 r25 e4:60 r60 -asf %3 d5:45 r70`
    }
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
