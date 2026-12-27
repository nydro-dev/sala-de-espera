/* Rali — os desenhos: a estrada vista de cima (menu, carregar e canto do ecrã), o contorno dos botões e os sinais do navegador. */
/* A estrada rodada para ficar deitada e encaixada em w por h. ponto(s) diz onde cai, no desenho, um metro do troço. */
function encaixa(P, w, h, folga) {
  let mx = 0, mz = 0; const n = P.n; for (let i = 0; i < n; i += 8) { mx += P.x[i]; mz += P.z[i]; } mx /= Math.ceil(n / 8); mz /= Math.ceil(n / 8); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i += 8) { const x = P.x[i] - mx, z = P.z[i] - mz; a += x * x; b += z * z; c += x * z; }
  const g = Math.atan2(2 * c, a - b) / 2, co = Math.cos(g), si = Math.sin(g); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const v = i => { const x = P.x[i] - mx, z = P.z[i] - mz; return [x * co + z * si, -x * si + z * co]; };
  for (let i = 0; i < n; i += 6) { const [x, y] = v(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const vira = v(0)[0] > v(n - 1)[0] ? -1 : 1, k = Math.min((w - folga * 2) / (x1 - x0), (h - folga * 2) / (y1 - y0)); /* parte da esquerda para a direita */
  return s => { const i = Math.max(0, Math.min(n - 1, Math.round(s))), [x, y] = v(i); return [w / 2 + (x - (x0 + x1) / 2) * k * vira, h / 2 + (y - (y0 + y1) / 2) * k * vira]; };
}
export function mapa(cv, P, w, h, dp) {
  cv.width = Math.round(w * dp); cv.height = Math.round(h * dp); cv.style.width = w + "px"; cv.style.height = h + "px"; const x = cv.getContext("2d"), ponto = encaixa(P, w, h, 9);
  return { ponto, desenha(ate, traco) {
    x.setTransform(dp, 0, 0, dp, 0, 0); x.clearRect(0, 0, w, h); x.lineJoin = x.lineCap = "round"; const risca = (a, b, cor, l) => { x.beginPath(); for (let i = a; i <= b; i += 5) { const p = ponto(i); i === a ? x.moveTo(p[0], p[1]) : x.lineTo(p[0], p[1]); } x.strokeStyle = cor; x.lineWidth = l; x.stroke(); };
    const fim = Math.round(P.meta * ate); risca(0, fim, "rgba(8,15,36,.75)", traco + 3); risca(0, fim, "#F6F4EC", traco); for (const [s, cor] of [[30, "#E9AE2B"], [P.meta, "#FF6A4D"]]) if (s <= fim + 1) { const p = ponto(s); x.beginPath(); x.arc(p[0], p[1], traco * .9 + 1.2, 0, 7); x.fillStyle = cor; x.fill(); }
  } };
}
export function contorno(P, w, h) { const p = encaixa(P, w, h, 3), l = []; for (let i = 0; i <= P.meta; i += 40) l.push(p(i).map(v => v.toFixed(1)).join(" ")); return '<svg viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '" aria-hidden="true"><path d="M' + l.join("L") + '"/></svg>'; }

/* O sinal de uma nota: a seta com o aperto da curva (6, quase a direito; 1 e 2, para o lado; um gancho, para o lado e em esquina) e o número por baixo.
   Nunca passa de "para o lado". Nos ganchos dava a volta, como a estrada, e acabava a apontar para trás, para quem conduz: lia-se como uma seta ao contrário. */
export function sinal(n) {
  const caixa = (d, t, m) => '<svg viewBox="0 0 48 48">' + d + "</svg><b" + (t.length > 1 ? ' class="t"' : "") + ">" + t + "</b>" + (m ? "<small>" + m + "</small>" : "");
  if (n.tipo === "salto") return caixa('<path d="M5 37h10l11-9v9h17"/><path d="M17 19c6-8 14-9 22-4M39 15l-1.5-6.500M39 15l-6.5 1.5"/>', "Salto", n.n > 2 ? "enorme" : n.n > 1 ? "grande" : ""); if (n.tipo === "agua") return caixa('<path d="M5 20c4-5 8-5 12 0s8 5 12 0 8-5 13 0M5 32c4-5 8-5 12 0s8 5 12 0 8-5 13 0"/>', "Água");
  const a = (n.gancho ? 90 : [0, 90, 90, 78, 60, 42, 24][n.n]) * Math.PI / 180, r = n.gancho ? 3 : n.n < 3 ? 6 + n.n * 1.5 : 7 + n.n * 3.4, l = n.gancho ? 19 : n.n < 3 ? 11 : 9, f = [r - Math.cos(a) * r + Math.sin(a) * l, -l - Math.sin(a) * r - Math.cos(a) * l], dx = Math.sin(a), dy = -Math.cos(a); /* sobe, faz o arco e sai na direção nova */
  const p = [[0, 0], [0, -l]]; for (let j = 1; j <= 12; j++) { const t = a * j / 12; p.push([r - Math.cos(t) * r, -l - Math.sin(t) * r]); } p.push(f);
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, k = Math.min(1.5, 30 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))), P = ([a, b]) => (24 + (a - cx) * k * n.lado).toFixed(1) + " " + (24 + (b - cy) * k).toFixed(1), q = 6.5 / k, w = [[-dx - dy * .8, -dy + dx * .8], [-dx + dy * .8, -dy - dx * .8]].map(([a, b]) => P([f[0] + a * q * .75, f[1] + b * q * .75]));
  return caixa('<path d="M' + p.map(P).join("L") + '"/><path d="M' + w[0] + "L" + P(f) + "L" + w[1] + '"/>', n.gancho ? "Gancho" : String(n.n), n.fecha ? "fecha" : n.abre ? "abre" : n.longa && !n.gancho ? "longa" : "");
}
