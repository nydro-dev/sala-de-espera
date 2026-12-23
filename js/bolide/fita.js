/* Bólide — o circuito como uma fita de azulejo posta de pé, com as subidas e descidas aumentadas.
   É o desenho do carregamento (a fita cresce à medida que a pista fica pronta), do menu e do mapa do canto. */
const SALTO = 3;

/* o: { larg, alt, margem, inclina (quanto se vê de cima), exagero (das alturas), pe (altura do muro no ponto mais baixo, em metros) } */
export function fita(P, o) {
  const { larg, alt, margem = 8, inclina = .5, exagero = 5, pe = 9 } = o, n = P.n, CO = Math.cos(P.giro), SE = Math.sin(P.giro); let y0 = 1e9; for (let i = 0; i < n; i++) y0 = Math.min(y0, P.y[i]);
  const px = i => P.x[i] * CO - P.z[i] * SE, fundo = i => (P.x[i] * SE + P.z[i] * CO) * inclina, cima = i => (P.y[i] - y0 + pe) * exagero; let x0 = 1e9, x1 = -1e9, a0 = 1e9, a1 = -1e9;
  for (let i = 0; i < n; i++) { const x = px(i), f = fundo(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); a0 = Math.min(a0, f - cima(i)); a1 = Math.max(a1, pe ? f : f - cima(i)); }
  const k = Math.min((larg - 2 * margem) / (x1 - x0), (alt - 2 * margem) / (a1 - a0)), dx = (larg - (x1 - x0) * k) / 2 - x0 * k, dy = (alt - (a1 - a0) * k) / 2 - a0 * k;
  const X = i => px(i) * k + dx, B = i => fundo(i) * k + dy, Y = i => B(i) - cima(i) * k;
  return {
    /* onde fica, no desenho, o carro que vai em s */
    ponto(s) { const q = ((s / P.ds) % n + n) % n, i = Math.floor(q), j = (i + 1) % n, t = q - i; return [X(i) + (X(j) - X(i)) * t, Y(i) + (Y(j) - Y(i)) * t]; },
    /* ate: de 0 a 1, quanto da volta já se vê */
    desenha(x, ate = 1, linha = 3) {
      x.clearRect(0, 0, larg, alt); const m = Math.max(2, Math.floor(n * ate)), l = []; for (let i = 0; i < m; i += SALTO) l.push(i); l.sort((a, b) => fundo(a) - fundo(b)); x.lineJoin = x.lineCap = "round";
      const fim = i => Math.min(m === n ? i + SALTO : Math.min(i + SALTO, m - 1), i + SALTO) % n;
      for (const i of l) { const j = fim(i), xa = X(i), xb = X(j), ya = Y(i), yb = Y(j); if (pe) { const g = x.createLinearGradient(0, Math.min(ya, yb), 0, Math.max(B(i), B(j))), vira = Math.abs(P.tx[i] * CO - P.tz[i] * SE), c = vira > .8 ? "61,111,209" : vira > .45 ? "46,92,186" : "30,79,163"; g.addColorStop(0, "rgba(" + c + ",.96)"); g.addColorStop(1, "rgba(" + c + ",.30)"); x.fillStyle = g; x.beginPath(); x.moveTo(xa, ya); x.lineTo(xb, yb); x.lineTo(xb, B(j)); x.lineTo(xa, B(i)); x.closePath(); x.fill(); if (i % 48 === 0) { x.strokeStyle = "rgba(246,244,236,.30)"; x.lineWidth = 1; x.beginPath(); x.moveTo(xa, ya); x.lineTo(xa, B(i)); x.stroke(); } }
        if (pe) { x.strokeStyle = "#F6F4EC"; x.lineWidth = linha; x.beginPath(); x.moveTo(xa, ya); x.lineTo(xb, yb); x.stroke(); } }
      if (!pe) for (const [cor, w] of [["rgba(8,14,34,.72)", linha + 3], ["#F6F4EC", linha]]) { x.strokeStyle = cor; x.lineWidth = w; x.beginPath(); for (let i = 0; i < m; i += SALTO) i ? x.lineTo(X(i), Y(i)) : x.moveTo(X(0), Y(0)); if (m === n) x.closePath(); x.stroke(); }
      const a = X(0), b = Y(0); x.fillStyle = "#E9AE2B"; x.fillRect(a - linha * .7, b - linha * 2, linha * 1.4, linha * 4); /* a meta */
    }
  };
}

/* O contorno de um circuito visto de cima, para o botão que o escolhe: um desenho SVG de l por a, a partir dos dados (não precisa das contas da pista). */
export function contorno(D, l, a) {
  const CO = Math.cos(D.giro), SE = Math.sin(D.giro); let x = 0, z = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const p = []; D.x.forEach((q, i) => { x += q; z += D.z[i]; if (i % 3) return; const u = x * CO - z * SE, v = x * SE + z * CO; p.push([u, v]); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); });
  const k = Math.min((l - 4) / (x1 - x0), (a - 4) / (y1 - y0)), dx = (l - (x1 - x0) * k) / 2 - x0 * k, dy = (a - (y1 - y0) * k) / 2 - y0 * k; return '<svg viewBox="0 0 ' + l + " " + a + '" width="' + l + '" height="' + a + '" aria-hidden="true"><path d="M' + p.map(q => (q[0] * k + dx).toFixed(1) + " " + (q[1] * k + dy).toFixed(1)).join("L") + 'Z"/></svg>';
}
