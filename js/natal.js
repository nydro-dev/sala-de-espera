/* Sala de Espera — Natal: quando a sala se enfeita, o que o presépio mostra em cada dia, o que diz, a caixa de música
   e os azulejos das datas especiais. A parte em 3D está em js/natal3d.js e js/presepio3d.js, que só se carregam na época. */
(function () {
  "use strict";
  const { sound } = Sala;

  /* ---------- Datas ---------- */
  /* Dias contados a partir de dezembro: 8 é o feriado de 8 de dezembro, 25 o Natal e 37 o Dia de Reis (6 de janeiro). */
  const INICIO = 8, NATAL = 25, REIS = 37;
  const ordem = t => t.getMonth() === 11 ? t.getDate() : t.getMonth() === 0 ? 31 + t.getDate() : 0;
  const epoca = t => { const n = ordem(t); return n >= INICIO && n <= REIS; };
  /* O Menino chega à meia-noite de 24 para 25. Os Reis andam um pouco todos os dias e chegam a 6 de janeiro. */
  const estadoDe = n => ({ n, menino: n >= NATAL, reis: Math.max(0, Math.min(1, (n - INICIO) / (REIS - INICIO))), posto: n < NATAL ? "caminho" : n < REIS ? "perto" : "chegada" }), estado = t => estadoDe(ordem(t));
  const dias = (n, para) => "Faltam " + n + " dias para " + para + "."; /* nunca é 1: a véspera tem frase própria */
  function frase(t) {
    const n = ordem(t);
    if (n < 24) return dias(NATAL - n, "o Natal") + " Os Reis já vêm a caminho.";
    if (n === 24) return "O Menino chega à meia-noite. Boa Consoada.";
    if (n === 25) return "O Menino já nasceu. Feliz Natal.";
    if (n === 36) return "Os Reis chegam amanhã.";
    if (n === REIS) return "Os Reis chegaram ao presépio.";
    if (n === 32) return "Bom ano. " + dias(REIS - n, "chegarem os Reis");
    return dias(REIS - n, "chegarem os Reis");
  }

  /* ---------- Caixa de música: "Adeste fideles", de domínio público (impresso em 1751) ---------- */
  function musica() {
    const F = { D3: 146.83, G3: 196, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, G4: 392, D5: 587.33, F5: 739.99, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, B4: 493.88 }, q = .345, l = [];
    /* A corda vai acabando: no fim, cada nota demora um pouco mais. */
    const quando = b => b * q + (b > 21 ? (b - 21) * (b - 21) * .011 : 0);
    [["G5", 0], ["G5", 1], ["D5", 3], ["G5", 4], ["A5", 5], ["D5", 7], ["B5", 9], ["A5", 10], ["B5", 11], ["C6", 12], ["B5", 13], ["A5", 15], ["B5", 16], ["C6", 17], ["B5", 18], ["A5", 19], ["G5", 20], ["F5", 21], ["G5", 23], ["C6", 24], ["B5", 25], ["A5", 27], ["G5", 28.5], ["G5", 29]]
      .forEach(([n, b]) => { const f = F[n], t = quando(b); l.push([f, t, 1.5, .070], [f * 2, t, .7, .020], [f * 5.4, t, .12, .008]); });
    [["G3", 1], ["D4", 3], ["D3", 5], ["D4", 7], ["G3", 9], ["D4", 11], ["G3", 13], ["D4", 15], ["C4", 17], ["D4", 19], ["D3", 21], ["E4", 23], ["C4", 24], ["D4", 25], ["D3", 27], ["G3", 29], ["D4", 29.5], ["B4", 30]]
      .forEach(([n, b]) => { const t = quando(b); l.push([F[n] * 2, t, 1.1, .026]); });
    return sound.musica(l);
  }

  /* ---------- Azulejos das datas especiais ----------
     Tal como os outros, pintam-se em quatro partes, uma por jogo; só muda o desenho. Azulejo de 100 × 100, centro em 0,0.
     "risco" pede só a figura, sem fundo, para o contorno que se vê na argamassa antes de o dia chegar. */
  const AZUL = "#1E4FA3", CLARO = "#8DADE0", AGUADA = "#CBDCF5", OCRE = "#E0A526", VIDRADO = "#FBFCFE", T = Math.PI * 2;
  const cheio = (x, c, f) => { x.beginPath(); f(); x.fillStyle = c; x.fill(); };
  const traco = (x, c, w, f) => { x.beginPath(); f(); x.strokeStyle = c; x.lineWidth = w; x.lineCap = "round"; x.stroke(); };
  const volta = (x, f, n) => { for (let k = 0; k < (n || 4); k++) { x.save(); x.rotate(k * T / (n || 4)); f(k); x.restore(); } };
  const cantos = (x, f) => volta(x, () => { x.translate(50, 50); f(); });
  const astro = (x, n, a, b, r) => { for (let k = 0; k < n * 2; k++) { const q = k % 2 ? b : a, t = k * Math.PI / n + (r || 0); x.lineTo(Math.sin(t) * q, -Math.cos(t) * q); } x.closePath(); };
  const folha = (x, a, b, w) => { x.moveTo(a, 0); x.quadraticCurveTo((a + b) / 2, -w, b, 0); x.quadraticCurveTo((a + b) / 2, w, a, 0); };
  /* Ramo de pinheiro na diagonal, do centro para o canto. */
  const pinho = (x, o) => volta(x, () => { x.rotate(Math.PI / 4); traco(x, AZUL, 2.6, () => { x.moveTo(26, 0); x.lineTo(49, 0); }); for (let k = 0; k < 4; k++) traco(x, k % 2 ? CLARO : AZUL, 2.6, () => { const a = 29 + k * 5; x.moveTo(a, 0); x.lineTo(a + 6, -8 + k); x.moveTo(a, 0); x.lineTo(a + 6, 8 - k); }); cheio(x, o ? OCRE : AZUL, () => x.arc(27, 0, 3.6, 0, 7)); });
  const azevinho = (x, o) => volta(x, () => { x.rotate(Math.PI / 4); [-1, 1].forEach(s => { x.save(); x.translate(31, 0); x.rotate(s * .62); cheio(x, AZUL, () => { x.moveTo(0, 0); x.lineTo(5, -5.5); x.lineTo(9, -3.4); x.lineTo(13, -6); x.lineTo(22, 0); x.lineTo(13, 6); x.lineTo(9, 3.4); x.lineTo(5, 5.5); x.closePath(); }); traco(x, CLARO, 1.6, () => { x.moveTo(3, 0); x.lineTo(16, 0); }); x.restore(); }); [[29, -3.4], [29, 3.4], [34, 0]].forEach(p => cheio(x, o ? OCRE : CLARO, () => x.arc(p[0], p[1], 3.3, 0, 7))); });
  const meiaLua = (x, o) => volta(x, () => { cheio(x, AZUL, () => x.arc(50, 0, 12, Math.PI / 2, 1.5 * Math.PI)); cheio(x, VIDRADO, () => x.arc(50, 0, 8, Math.PI / 2, 1.5 * Math.PI)); cheio(x, o ? OCRE : CLARO, () => x.arc(50, 0, 5, Math.PI / 2, 1.5 * Math.PI)); });
  const bicos = (x, o) => volta(x, () => { [-13, 0, 13].forEach((y, i) => cheio(x, i === 1 ? (o ? OCRE : AZUL) : CLARO, () => { x.moveTo(50, y - 6); x.lineTo(50 - (i === 1 ? 12 : 8), y); x.lineTo(50, y + 6); })); });
  const estrelaCanto = (x, o) => cantos(x, () => { cheio(x, AGUADA, () => x.arc(0, 0, 21, 0, 7)); cheio(x, AZUL, () => astro(x, 8, 18, 8)); cheio(x, o ? OCRE : VIDRADO, () => x.arc(0, 0, 5.5, 0, 7)); });
  const DATAS = {
    "12-24": { nome: "a vela da Consoada", minas: estrelaCanto, sudoku: meiaLua, soli: pinho, palavras(x, o, risco) {
      if (!risco) cheio(x, AGUADA, () => x.arc(0, -10, 20, 0, 7)); cheio(x, AZUL, () => { x.moveTo(-17, 23); x.quadraticCurveTo(0, 30, 17, 23); x.lineTo(13, 16); x.lineTo(-13, 16); x.closePath(); }); cheio(x, VIDRADO, () => x.rect(-6.5, -6, 13, 23)); traco(x, AZUL, 2.6, () => { x.rect(-6.5, -6, 13, 23); x.moveTo(-6.5, 1); x.quadraticCurveTo(-2, 7, 0, 0); });
      cheio(x, o ? OCRE : AZUL, () => { x.moveTo(0, -31); x.quadraticCurveTo(10, -17, 0, -8); x.quadraticCurveTo(-10, -17, 0, -31); }); cheio(x, o ? "#FFF3CF" : CLARO, () => { x.moveTo(0, -22); x.quadraticCurveTo(4, -15, 0, -10); x.quadraticCurveTo(-4, -15, 0, -22); }); } },
    "12-25": { nome: "a estrela de Belém", minas: estrelaCanto, sudoku: bicos, soli: azevinho, palavras(x, o) {
      cheio(x, AZUL, () => { astro(x, 4, 31, 8); }); cheio(x, CLARO, () => { astro(x, 4, 21, 7, Math.PI / 4); }); cheio(x, o ? OCRE : AZUL, () => { astro(x, 4, 25, 6); }); cheio(x, VIDRADO, () => x.arc(0, 0, 5.4, 0, 7)); cheio(x, o ? OCRE : AZUL, () => x.arc(0, 0, 2.6, 0, 7)); } },
    "12-31": { nome: "o fogo de artifício", minas: (x, o) => cantos(x, () => { x.rotate(Math.PI / 16); volta(x, k => traco(x, k % 2 ? CLARO : AZUL, 2.8, () => { x.moveTo(0, -9); x.lineTo(0, k % 2 ? -17 : -23); }), 16); cheio(x, o ? OCRE : AZUL, () => x.arc(0, 0, 5.4, 0, 7)); }), sudoku: (x, o) => volta(x, () => [[45, 0, 3.8], [38, -7, 2.4], [38, 7, 2.4]].forEach((p, i) => cheio(x, i ? AZUL : o ? OCRE : CLARO, () => x.arc(p[0], p[1], p[2], 0, 7)))), soli: (x, o) => volta(x, () => { x.rotate(Math.PI / 4); x.translate(36, 0); volta(x, k => cheio(x, k % 2 ? CLARO : AZUL, () => x.arc(7.4, 0, 2.1, 0, 7)), 8); cheio(x, o ? OCRE : AZUL, () => x.arc(0, 0, 3, 0, 7)); }), palavras(x, o) {
      volta(x, k => { traco(x, k % 2 ? CLARO : AZUL, 3, () => { x.moveTo(0, -8); x.quadraticCurveTo(1.5, -16, 0, k % 2 ? -20 : -25); }); cheio(x, k % 2 ? AZUL : o ? OCRE : CLARO, () => x.arc(0, k % 2 ? -23.5 : -28.5, 2.7, 0, 7)); }, 16); cheio(x, o ? OCRE : AZUL, () => x.arc(0, 0, 5.6, 0, 7)); } },
    "01-01": { nome: "o primeiro sol do ano", minas: (x, o) => cantos(x, () => { cheio(x, CLARO, () => x.arc(0, 0, 27, 0, 7)); cheio(x, VIDRADO, () => x.arc(0, 0, 21, 0, 7)); cheio(x, AZUL, () => x.arc(0, 0, 15, 0, 7)); cheio(x, o ? OCRE : AGUADA, () => x.arc(0, 0, 8, 0, 7)); }), sudoku: meiaLua, soli: (x, o) => volta(x, () => { x.rotate(Math.PI / 4); cheio(x, AZUL, () => folha(x, 24, 41, 7)); cheio(x, o ? OCRE : CLARO, () => folha(x, 28, 37, 3)); }), palavras(x, o) {
      volta(x, k => cheio(x, k % 2 ? CLARO : AZUL, () => { x.moveTo(-4.4, -15); x.quadraticCurveTo(-5, -24, k % 2 ? 0 : 3, k % 2 ? -26 : -31); x.quadraticCurveTo(k % 2 ? 5 : 3.4, -24, 4.4, -15); }), 12); cheio(x, o ? OCRE : AGUADA, () => x.arc(0, 0, 16, 0, 7)); traco(x, AZUL, 2.6, () => x.arc(0, 0, 16, 0, 7)); [-5.6, 5.6].forEach(a => cheio(x, AZUL, () => x.arc(a, -3, 2.2, 0, 7))); traco(x, AZUL, 2.4, () => x.arc(0, 1.5, 7, .5, 2.64)); } },
    "01-06": { nome: "a coroa dos Reis", minas: estrelaCanto, sudoku: bicos, soli: (x, o) => volta(x, () => { x.rotate(Math.PI / 4); cheio(x, AZUL, () => { x.moveTo(26, 0); x.lineTo(34, -7); x.lineTo(42, 0); x.lineTo(34, 7); }); cheio(x, o ? OCRE : CLARO, () => { x.moveTo(30, 0); x.lineTo(34, -3.6); x.lineTo(38, 0); x.lineTo(34, 3.6); }); }), palavras(x, o, risco) {
      if (!risco) cheio(x, AGUADA, () => x.arc(0, 0, 25, 0, 7)); cheio(x, o ? OCRE : AZUL, () => { x.moveTo(-19, 14); x.lineTo(-22, -10); x.lineTo(-11, 0); x.lineTo(0, -18); x.lineTo(11, 0); x.lineTo(22, -10); x.lineTo(19, 14); x.closePath(); }); traco(x, AZUL, 2.6, () => { x.moveTo(-19, 14); x.lineTo(-22, -10); x.lineTo(-11, 0); x.lineTo(0, -18); x.lineTo(11, 0); x.lineTo(22, -10); x.lineTo(19, 14); x.closePath(); }); cheio(x, AZUL, () => x.rect(-19, 9, 38, 7)); [[-22, -12], [0, -20], [22, -12]].forEach(p => cheio(x, AZUL, () => x.arc(p[0], p[1], 3.4, 0, 7))); [-11, 0, 11].forEach(a => cheio(x, VIDRADO, () => x.arc(a, 12.5, 2, 0, 7))); } }
  };
  /* ds: "AAAA-MM-DD". Devolve o desenho especial desse dia, ou null. */
  const especial = ds => DATAS[ds.slice(5)] || null;

  Sala.natal = { epoca, estado, estadoDe, frase, musica, especial, DATAS };
})();
