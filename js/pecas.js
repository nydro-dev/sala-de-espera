/* Sala de Espera — as peças da vitrina (Sala.pecas), em SVG. Todas originais.
   Cada peça desenha-se uma só vez, com quatro tintas: M o corpo, D os traços escuros, A o destaque e H o brilho.
   O nível troca as tintas: 0 é a sombra do que ainda falta, 1 bronze, 2 prata, 3 ouro e 4 azulejo (louça branca, cobalto e ouro).
   Medidas: 100 de largo por 122 de alto; a base ocupa de 100 a 120 e a peça assenta nos 100. */
(function () {
  "use strict";
  const { vezes, naipeSVG } = Sala;
  const NIVEIS = ["", "Bronze", "Prata", "Ouro", "Azulejo"];
  /* corpo: da esquerda para a direita, como a luz numa superfície curva. */
  const TINTAS = [
    null,
    { corpo: ["#6b3413", "#c97b43", "#ffd3a6", "#b5642e", "#5a290d"], D: "#4a1f08", H: "#ffe6cc" },
    { corpo: ["#59657a", "#b4bfd0", "#ffffff", "#98a5b9", "#4c586c"], D: "#36425a", H: "#ffffff" },
    { corpo: ["#8a5908", "#e8ae2c", "#fff3bd", "#d3951a", "#754703"], D: "#6a3f02", H: "#fffbe0" },
    { corpo: ["#b9c8e2", "#f3f7fd", "#ffffff", "#e6edf8", "#a3b5d6"], D: "#1E4FA3", H: "#ffffff" }
  ];
  const degrade = (id, l) => `<linearGradient id="${id}" x1="0" x2="1" y1="0" y2=".25">${l.map((c, k) => `<stop offset="${[0, .22, .42, .7, 1][k]}" stop-color="${c}"/>`).join("")}</linearGradient>`;
  /* As tintas ficam num só sítio da página; as peças referem-nas pelo nome. */
  const DEFS = "<defs>" + [1, 2, 3, 4].map(n => degrade("vt-m" + n, TINTAS[n].corpo)).join("") +
    '<linearGradient id="vt-base" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8d5530"/><stop offset=".3" stop-color="#5f3217"/><stop offset="1" stop-color="#2c1408"/></linearGradient></defs>';
  function tintas(n) {
    if (!n) return { M: "#2c4075", D: "#1b2a55", A: "#2c4075", H: "none" };
    return { M: `url(#vt-m${n})`, D: TINTAS[n].D, A: n === 4 ? "url(#vt-m3)" : TINTAS[n].corpo[1], H: TINTAS[n].H };
  }
  /* Traço fechado com contorno fino, para as formas se separarem umas das outras. */
  const f = (d, c, t, e = "") => `<path d="${d}" fill="${c}" stroke="${t.D}" stroke-width="1.200" stroke-linejoin="round" ${e}/>`;
  const l = (d, c, w, e = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${e}/>`;
  const o = (x, y, r, c, t) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${t ? ` stroke="${t.D}" stroke-width="1.200"` : ""}/>`;
  const r = (x, y, w, h, c, t, q = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${c}"${t ? ` stroke="${t.D}" stroke-width="1.200"` : ""}/>`;
  const vira = (x, y, g, s) => `<g transform="translate(${x} ${y}) rotate(${g})">${s}</g>`;
  const carta = (t, dentro) => r(-15, -44, 30, 44, t.M, t, 4) + dentro;
  const letra = (x, y, s, txt, c) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Jost,Futura,sans-serif" font-weight="800" font-size="${s}" fill="${c}">${txt}</text>`;
  const roda = (x, y, q, t) => o(x, y, q, t.D) + o(x, y, q * .55, t.A) + o(x, y, q * .2, t.D);

  const PECAS = {
    /* Taça grande, com a senha gravada. */
    casa: t => l("M25 26C6 24 8 54 34 56M75 26C94 24 92 54 66 56", t.D, 7) + l("M25 26C6 24 8 54 34 56M75 26C94 24 92 54 66 56", t.A, 4.4) +
      f("M43 70h14l3 18c6 2 10 6 11 12H29c1-6 5-10 11-12z", t.M, t) + f("M22 18h56c0 30-9 53-28 55C31 71 22 48 22 18z", t.M, t) + f("M19 13h62v7H19z", t.A, t) + f("M50 2l2.600 5.300 5.900.9-4.300 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800-4.300-4.100 5.900-.9z", t.A, t) +
      f("M37 30h26v6a3.500 3.500 0 0 0 0 7v7H37v-7a3.500 3.500 0 0 0 0-7z", t.D, t) + letra(50, 46, 15, "A", t.H === "none" ? t.M : t.H) + l("M30 26c1 14 4 26 9 34", t.H, 2.400, 'opacity=".75"'),
    /* Azulejo num cavalete. */
    dia: t => l("M34 100L48 34M66 100L52 34M50 40L50 96", t.D, 4.500) + r(18, 14, 64, 64, t.M, t, 2) + r(22, 18, 56, 56, "none", t, 1) +
      vezes(4, k => `<g transform="rotate(${k * 90} 50 46)">` + f("M50 46C41 38 42 27 50 21c8 6 9 17 0 25z", t.D, t) + `<path d="M22 18h15a15 15 0 0 1-15 15z" fill="${t.D}"/><path d="M22 18h8a8 8 0 0 1-8 8z" fill="${t.A}"/></g>`) + o(50, 46, 5.500, t.A, t) + r(24, 78, 52, 5, t.A, t, 2),
    /* Escudo e duas espadas. */
    duelos: t => [-1, 1].map(s => `<g transform="translate(50 52) scale(${s} 1) rotate(40)">` + f("M-3-50L0-57 3-50V24H-3z", t.M, t) + f("M-13 24h26v5H-13z", t.A, t) + f("M-2.500 29h5v13h-5z", t.D, t) + o(0, 45, 4, t.A, t) + "</g>").join("") +
      f("M50 28c8 5 16 7 24 7 0 28-7 45-24 55-17-10-24-27-24-55 8 0 16-2 24-7z", t.M, t) + f("M50 37c6 3 11 5 17 5-1 20-6 32-17 39z", t.D, t) + l("M32 42c1 14 4 25 10 33", t.H, 2.200, 'opacity=".7"') + f("M44 88h12l6 12H38z", t.A, t),
    /* Pódio, com a coroa de louros por cima do primeiro. */
    epoca: t => vezes(2, k => `<g transform="translate(50 4) scale(${k ? .94 : -.94} .94)">` + l("M4 52C22 48 28 30 21 11", t.D, 2.600) + [[9, 49, 62], [17, 43, 40], [22, 34, 18], [24, 24, -4], [22, 14, -26]].map(([x, y, g]) => vira(x, y, g, f("M0 0C7-3 9-10 5-16-1-12-3-6 0 0z", t.A, t) + f("M0 0C-6-1-10-6-9-13-3-11 1-6 0 0z", t.M, t))).join("") + "</g>") +
      f("M50 14l4.600 9.400 10.400 1.500-7.500 7.300 1.800 10.300-9.300-4.900-9.300 4.900 1.800-10.300-7.500-7.300 10.400-1.500z", t.M, t) + r(8, 74, 29, 26, t.M, t, 1) + r(63, 80, 29, 20, t.M, t, 1) + r(35, 59, 30, 41, t.M, t, 1) + r(33, 56, 34, 6, t.A, t, 1.500) + r(6, 71, 29, 5, t.A, t, 1.500) + r(65, 77, 29, 5, t.A, t, 1.500) + letra(50, 86, 21, "1", t.D) + letra(21, 94, 15, "2", t.D) + letra(78, 95.500, 12, "3", t.D) + l("M38 95V66", t.H, 1.800, 'opacity=".8"'),
    /* Carro de fórmula, de lado. */
    bolide: t => f("M20 100l6-14h48l6 14z", t.D, t) + f("M6 48h7l2 14H6z", t.A, t) + f("M8 74V62h18l8-9c4-4 9-5 14-5h5l3 8c12 1 24 5 38 13v5z", t.M, t) + f("M40 49c1-6 12-7 15 0l1 6H40z", t.D, t) + l("M39 47c5-7 14-6 19 5", t.A, 3) + f("M80 74h16v5H80z", t.A, t) + l("M32 62h34", t.D, 2.400) + roda(24, 75, 12, t) + roda(76, 75, 11, t) + l("M34 57l7-5", t.H, 2),
    /* Taça das corridas, com o 1 escrito, entre duas bandeiras de xadrez. */
    campeonato: t => vezes(2, k => `<g transform="translate(50 0) scale(${k ? 1 : -1} 1)">` + l("M-12 98L22 5", t.D, 3) + f("M21 7C28 2 37 11 48 5L40 34C30 40 20 31 11 36z", t.M, t) + f("M21 7C24 5 27 5.500 30 6.500L27 15.500C24 14.500 21 14.500 18 16zM39 7.500C42 7.500 45 7 48 5L45.500 14C42.500 15.800 39.500 16.300 36.500 16.300zM27 15.500L36.500 16.300 33.500 26C30.500 25.700 27.500 24.800 24 24.500zM18 16L15 25.700C12.800 26.300 12.500 32 11 36 14.500 34 18 34 21 34.500L24 24.500C21 24.300 18 24.500 15 25.700zM33.500 26C36.500 26 39.500 25.500 43 23.700L40 34C36.500 36 33.500 36.300 30.500 36z", t.D, t) + "</g>") +
      l("M34 44H23v5c0 11 6 17 15 19M66 44h11v5c0 11-6 17-15 19", t.D, 6) + l("M34 44H23v5c0 11 6 17 15 19M66 44h11v5c0 11-6 17-15 19", t.A, 3.600) + f("M45 78h10v10h9l6 12H30l6-12h9z", t.A, t) + f("M30 38h40v18c0 16-8 24-20 24S30 72 30 56z", t.M, t) + f("M27 35h46v6H27z", t.A, t) + letra(50, 67, 25, "1", t.D) + l("M35 46v11c0 7 2 12 6 16", t.H, 2.400, 'opacity=".8"'),
    /* Carro de ralis a saltar, com os faróis suplementares. */
    rali: t => f("M10 100c12-1 22-6 32-16h16c10 10 20 15 32 16z", t.D, t) + `<g transform="rotate(-12 50 60)">` + f("M8 68V54l14-5 13-15h28l11 14 18 4v16z", t.M, t) + f("M28 48l10-10h9v10zM51 38h10l8 10H51z", t.D, t) + l("M10 60h80", t.A, 4) + f("M12 36h20v4H12z", t.A, t) + l("M20 40v9", t.D, 2.400) + o(88, 50, 4.500, t.H === "none" ? t.M : t.H, t) + o(81, 47, 4, t.H === "none" ? t.M : t.H, t) + roda(27, 69, 10, t) + roda(74, 69, 10, t) + "</g>",
    /* Um candeeiro de rua aceso, com a caixa que não se abre ao pé. */
    divida: t => f("M30 98V22C30 8 44 4 58 8L74 13 72 20 57 16C46 13 38 14 38 24V98z", t.M, t) + f("M56 12L84 18 80 28 58 24z", t.A, t) + f("M54 66H88V98H54z", t.M, t) + f("M66 66h10v32H66z", t.A, t) + l("M54 76H88", t.D, 1.8) + l("M60 32L52 58M68 34V58M77 34L84 58", t.H, 2.4, 'opacity=".8" stroke-dasharray="7 5"') + f("M22 94H46V100H22z", t.A, t),
    /* Uma onda a enrolar, com a prancha a sair do tubo. */
    onda: t => f("M8 100C8 92 14 84 22 72 32 40 50 18 72 18c16 0 24 12 20 24-3 9-14 11-19 4 3-1 5-4 4-7-3-6-13-5-18 2-9 13-5 38 33 59z", t.M, t) + l("M30 90C36 62 46 36 66 28M44 94C42 74 46 56 54 44", t.D, 2.2) + l("M22 82C32 48 48 26 68 22", t.H, 2.4, 'opacity=".75"') + `<g transform="translate(66 74) rotate(-32)">` + f("M-24 0C-14-9 12-9 26 0 12 9-14 9-24 0z", t.A, t) + l("M-18 0H20", t.D, 1.8) + "</g>",
    /* A chave da porta do hospital. */
    fuga: t => f("M45 46h10v46H45z", t.M, t) + f("M55 66h15v8h-6v5h6v9H55z", t.M, t) + f("M50 6a22 22 0 1 0 0 44 22 22 0 0 0 0-44z", t.M, t) + o(50, 28, 14.500, t.D) + f("M46 18h8v6h6v8h-6v6h-8v-6h-6v-8h6z", t.A, t) + l("M34 21c3-7 9-10 14-10", t.H, 2.400) + f("M36 92h28l4 8H32z", t.A, t) + l("M43 52h14M43 57h14", t.D, 2),
    /* Quadro de nove casas, algumas pintadas. */
    sudoku: t => f("M30 100l5-10h30l5 10z", t.D, t) + r(16, 16, 68, 74, t.M, t, 5) + vezes(9, k => { const x = 22 + k % 3 * 19.500, y = 22 + Math.floor(k / 3) * 21, p = [0, 4, 8, 2].includes(k); return r(x, y, 17, 18.500, p ? t.A : t.D, t, 2) + (p ? letra(x + 8.500, y + 14.500, 14, [5, 0, 1, 0, 9, 0, 0, 0, 3][k], t.D) : ""); }) + l("M19 84V21", t.H, 1.800, 'opacity=".8"'),
    /* Galo de barro. */
    concelho: t => f("M36 92h28l7 8H29z", t.A, t) + l("M46 78v14M56 78v14", t.D, 4) + f("M60 62C64 40 78 22 92 26c-6 4-7 8-6 13 3 2 4 6 1 9-1 18-12 34-32 35-20 1-30-13-29-30 0-9 1-17 2-25l-10 2c2-12 9-18 17-17 9 1 13 8 12 17-1 12 4 22 13 32z", t.M, t) + f("M24 15c-3-6 1-11 5-7 1-6 8-6 8-1 5-3 10 1 6 7-5-3-13-3-19 1z", t.A, t) + f("M20 30c-3 5-1 10 3 10 3-2 4-6 3-11z", t.A, t) + o(29, 21, 2.200, t.D) +
      f("M38 58c10-8 22-3 25 7-5 10-19 13-26 4z", t.D, t) + `<g transform="translate(49 65) scale(.16)"><path d="M0 42C-20 20-42 6-42-14-42-32-14-40 0-18 14-40 42-32 42-14 42 6 20 20 0 42z" fill="${t.A}"/></g>` + l("M74 34c5-3 9-4 13-3M73 43c5-3 8-3 12-2M71 52c4-2 8-2 13-2", t.D, 2.200) + [[35, 47], [41, 49], [47, 51]].map(([x, y]) => o(x, y, 1.800, t.A)).join(""),
    /* Pena no tinteiro. */
    palavras: t => l("M48 66C52 44 62 22 82 6", t.D, 2.600) + f("M52 52C48 26 62 10 86 4c2 24-8 42-32 50z", t.M, t) + l("M52 54C58 36 68 20 84 6M59 40l-4-10M64 31l-3-11M60 40l12-2M67 29l11-3", t.D, 1.500) + f("M36 62h22v9H36z", t.A, t) + f("M34 71h26c10 4 14 12 14 29H20c0-17 4-25 14-29z", t.M, t) + f("M30 82h34v11H30z", t.D, t) + letra(47, 91.500, 10, "ã é ç", t.A === t.M ? t.M : t.H) + l("M27 84c1-4 3-7 6-9", t.H, 2.200),
    /* Leque de cartas. */
    sueca: t => f("M28 90h44l6 10H22z", t.D, t) + [[-32, "P"], [-11, "O"], [11, "E"], [32, "C"]].map(([g, n]) => vira(50, 92, g, `<g transform="translate(0 -17)">` + carta(t, naipeSVG(n, 0, -20, .2, n === "C" || n === "O" ? t.A : t.D) + naipeSVG(n, -9.500, -38, .075, t.D)) + "</g>")).join("") + f("M40 82a10 10 0 0 1 20 0v9H40z", t.A, t),
    /* A manilha de trunfo, em pé, com o monte atrás. */
    bisca: t => f("M24 92h52l5 8H19z", t.D, t) + [3, 2, 1].map(k => r(35 + k * 6, 22 + k * 2, 36, 66 - k * 2, k % 2 ? t.D : t.A, t, 4)).join("") + r(22, 16, 46, 76, t.M, t, 5) + letra(31, 31, 15, "7", t.D) + naipeSVG("O", 45, 55, .42, t.A) + `<g transform="rotate(180 45 54)">${letra(31, 31, 15, "7", t.D)}</g>` + l("M26 82V38", t.H, 1.800, 'opacity=".8"'),
    /* Duplo seis, com outra pedra encostada. */
    domino: t => f("M20 94h60l5 6H15z", t.D, t) + vira(62, 93, 24, r(-14, -60, 28, 60, t.A, t, 4) + l("M-10-30h20", t.D, 2) + o(0, -45, 3.200, t.D) + o(-6, -21, 3, t.D) + o(6, -9, 3, t.D)) + r(24, 14, 38, 80, t.M, t, 5) + l("M29 54h28", t.D, 2.600) + vezes(12, k => o(k % 2 ? 53 : 33, [23, 34, 45, 63, 74, 85][k >> 1], 3.700, t.D)) + l("M27 88V20", t.H, 1.600, 'opacity=".8"'),
    /* Mina, com a bandeira espetada. */
    minas: t => f("M32 92h36l7 8H25z", t.D, t) + l("M50 34V6", t.D, 3) + f("M51 6l24 8-24 9z", t.A, t) + vezes(8, k => k === 0 ? "" : `<g transform="rotate(${k * 45} 50 62)">` + f("M45.500 32h9l-1.500 6h-6z", t.A, t) + "</g>") + o(50, 62, 27, t.M, t) + f("M24 58h52v8H24z", t.D, t) + vezes(5, k => o(30 + k * 10, 62, 1.800, t.A)) + l("M33 52c3-7 8-11 14-12", t.H, 3),
    /* Coroa em almofada. */
    soli: t => f("M16 84c-4-6 2-10 8-8h52c6-2 12 2 8 8 4 8 0 17-7 16H23c-7 1-11-8-7-16z", t.D, t) + l("M22 88c18 5 38 5 56 0", t.A, 2) + f("M22 74L14 32l19 17L50 18l17 31 19-17-8 42z", t.M, t) + f("M21 66h58l-1 11H22z", t.A, t) + o(14, 30, 5, t.A, t) + o(50, 15, 6, t.A, t) + o(86, 30, 5, t.A, t) + naipeSVG("E", 50, 55, .17, t.D) + vezes(5, k => o(30 + k * 10, 71.500, 2.300, t.D)) + l("M23 46l4 16", t.H, 2.200),
    /* Blocos empilhados, a dobrar. */
    dobra: t => [[8, 60, 42, "8"], [52, 60, 40, "4"], [27, 26, 34, "2"], [38, 5, 21, "1"]].map(([x, y, s, n], k) => r(x, y, s, k === 0 || k === 1 ? 100 - y : s, k % 2 ? t.A : t.M, t, 4) + letra(x + s / 2, y + (k < 2 ? 29 : s * .73), k < 2 ? 25 : s * .66, n, t.D) + l(`M${x + 4} ${y + 5}h${s * .4}`, t.H, 1.800)).join(""),
    /* Elétrico de frente, nos carris. */
    cobra: t => l("M50 14L38 2h24", t.D, 2.600) + f("M24 22c0-7 5-10 12-10h28c7 0 12 3 12 10v64H24z", t.M, t) + f("M22 24h56v5H22z", t.A, t) + f("M29 33h12v23H29zM44 33h12v23H44zM59 33h12v23H59z", t.D, t) + r(39, 15.500, 22, 7, t.D, t, 1) + letra(50, 21.500, 6.500, "28", t.H === "none" ? t.M : t.H) + f("M24 60h52v7H24z", t.A, t) + o(50, 74, 6, t.H === "none" ? t.M : t.H, t) + f("M22 84h56v7H22z", t.D, t) + l("M31 91l-8 9M69 91l8 9", t.D, 4) + l("M27 82V32", t.H, 1.600, 'opacity=".8"'),
    /* Pastel de nata num prato de pé alto. */
    nata: t => f("M44 74h12l3 16c6 1 11 4 12 10H29c1-6 6-9 12-10z", t.M, t) + `<ellipse cx="50" cy="70" rx="41" ry="7.500" fill="${t.A}" stroke="${t.D}" stroke-width="1.200"/>` + f("M20 38l10 29c10 5 30 5 40 0l10-29z", t.M, t) + vezes(7, k => l(`M${25 + k * 8.300} ${46 + (k % 6 ? 3 : 0)}L${32 + k * 6} 68`, t.D, 1.500)) + `<ellipse cx="50" cy="38" rx="31" ry="13" fill="${t.M}" stroke="${t.D}" stroke-width="1.200"/><ellipse cx="50" cy="38" rx="25" ry="9.500" fill="${t.A}" stroke="${t.D}" stroke-width="1"/>` + [[40, 35, 6, 2.600], [56, 40, 8, 3], [60, 33, 4, 1.800], [44, 43, 4, 1.600]].map(q => `<ellipse cx="${q[0]}" cy="${q[1]}" rx="${q[2]}" ry="${q[3]}" fill="${t.D}"/>`).join("") + l("M44 20c-4-4 4-6 0-11M57 20c-4-4 4-6 0-11", t.H, 2.200, 'opacity=".6"'),
    /* Pilha de fichas. */
    casino: t => [0, 1, 2, 3, 4].map(k => { const y = 92 - k * 10, x = 50 + [0, 2, -2, 1, 0][k]; return f(`M${x - 28} ${y - 8}v8a28 8 0 0 0 56 0v-8z`, k % 2 ? t.A : t.M, t) + vezes(4, j => f(`M${x - 21 + j * 12} ${y - 2 + [0, 2.500, 2.500, 0][j]}h6v7h-6z`, t.D, t)); }).join("") + `<ellipse cx="50" cy="44" rx="28" ry="8" fill="${t.M}" stroke="${t.D}" stroke-width="1.200"/><ellipse cx="50" cy="44" rx="18" ry="5" fill="${t.A}" stroke="${t.D}" stroke-width="1"/>` + vira(50, 41, 0, o(0, -14, 19, t.M, t) + o(0, -14, 13, t.D) + naipeSVG("E", 0, -14, .19, t.A))
  };

  /* A base: madeira, chapa de latão e tantos pregos quantos os níveis, para não depender só da cor. */
  const base = n => `<path d="M13 102h74l5 18H8z" fill="url(#vt-base)"/><path d="M13 102h74" stroke="#c98a55" stroke-width="1.400"/>` + (n ? r(30, 106.500, 40, 9, "#d9a441", null, 1.500) + vezes(n, k => o(50 + (k - (n - 1) / 2) * 8, 111, 2, "#4b2c05")) : r(30, 106.500, 40, 9, "rgba(8,12,30,.5)", null, 1.500));
  const dentro = (id, n) => base(n) + PECAS[id](tintas(n));
  const svg = (id, n) => `<svg viewBox="0 0 100 122" aria-hidden="true" focusable="false">${dentro(id, n)}</svg>`;

  Sala.pecas = { NIVEIS, DEFS, dentro, svg, ids: Object.keys(PECAS) };
})();
