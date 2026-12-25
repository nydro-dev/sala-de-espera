/* O que os testes do Bólide têm em comum: o servidor, o browser e um jogo que faz tudo menos pintar. Cada ficheiro chama bancada() uma vez. */
import { before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";

/* O browser dos testes não tem placa gráfica, e o relógio a fingir pede imagens mais depressa do que ele as faz: ficavam centenas em fila.
   Aqui o jogo faz tudo menos pintar, e só pinta quando se pede (window.pinta). */
export const semPintar = p => p.evaluate(() => { const G = WebGL2RenderingContext.prototype; for (const k of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) { const f = G[k]; G[k] = function (...a) { if (window.pinta) f.apply(this, a); }; } });

export function bancada() {
  let A; const abertas = []; before(async () => { A = await arranca(); }); after(() => A.fim()); afterEach(async () => { for (const c of abertas.splice(0)) await c.close(); });
  const nova = async o => { const r = await pagina(A.b, A.url, o); abertas.push(r.c); await semPintar(r.p); return r; };
  const abre = async o => {
    const { p, c, erros, pedidos } = await nova({ ...o, guardado: { "seenHelp:bolide": true, ...o.guardado } }); if (o.deitado) await p.setViewportSize({ width: 812, height: 375 });
    assert.deepEqual(pedidos.filter(u => /bolide\/|circuito|css\/bolide|three/.test(u)), [], "nada do 3D antes de abrir o jogo");
    await p.evaluate(() => { window.J = () => Sala.gameById("bolide").jogo()._; location.hash = "#/bolide"; }); await p.locator('.bo[data-modo="menu"]').waitFor({ timeout: 90000 });
    return { p, c, erros, pedidos };
  };
  return { nova, abre };
}
export const guardado = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem("sde:" + k)), k);
/* Nas corridas: dá n passos com o piloto automático (arte: o jeito dele) e diz como isso ficou. */
export const avanca = (p, n, arte) => p.evaluate(([n, a]) => { J().avanca(n, a); const { X } = J().K; return { modo: J().modo, t: X && X.t, pos: X && X.eu.pos }; }, [n, arte]);
/* Leva a corrida até ao fim, com o piloto automático, e depois a televisão, até chegarem todos. */
export const acaba = async (p, arte) => { for (let k = 0; k < 60; k++) if ((await avanca(p, 600, arte)).modo !== "corre") break; await p.locator(".bo.festa").waitFor(); await p.evaluate(() => { const { K } = J(); for (let k = 0; k < 900 && (!K.X.pronta || document.querySelector(".bo.festa")); k++) K.depois(.2); }); await p.waitForFunction(() => J().modo === "fim" && J().K.X.pronta && !document.querySelector(".bo.festa")); };

/* Pinta uma imagem a sério e conta as cores diferentes que lá estão. */
export const cores = p => p.evaluate(() => {
  const { s, C } = J(), q = document.createElement("canvas"), x = q.getContext("2d"), v = new Set(); q.width = 30; q.height = 60; window.pinta = true; s.desenha(C, 0, [], null); window.pinta = false;
  x.drawImage(document.querySelector(".bo-tela"), 0, 0, 30, 60); const d = x.getImageData(0, 0, 30, 60).data; for (let i = 0; i < d.length; i += 4) v.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return v.size;
});

/* Um iPhone tem o entalhe e a barra do sistema a comer as margens (c: cima, d: direita, b: baixo, e: esquerda), e roda-se a meio da corrida. */
export const TELEMOVEIS = [[852, 393, 0, 59, 21, 59], [393, 852, 59, 0, 34, 0], [667, 375, 0, 0, 0, 0], [375, 553, 0, 0, 0, 0], [932, 430, 0, 59, 21, 59], [360, 640, 24, 0, 0, 0], [568, 320, 0, 0, 0, 0], [320, 568, 20, 0, 0, 0]];
/* Dos mais pequenos ao computador. Com o entalhe de lado, o botão do segundo circuito ficava escondido atrás do painel. */
export const ECRAS = [...TELEMOVEIS, [740, 360, 0, 0, 0, 0], [812, 375, 0, 50, 21, 50], [852, 342, 0, 59, 21, 59], [874, 402, 0, 62, 21, 62], [956, 440, 0, 62, 21, 62], [600, 450, 0, 0, 0, 0], [1366, 768, 0, 0, 0, 0], [375, 812, 50, 0, 34, 0], [360, 800, 0, 0, 0, 0], [440, 956, 62, 0, 34, 0]];
/* Põe a página do tamanho de um desses ecrãs, com as margens, e espera que o jogo se arrume. */
export async function noEcra(p, cdp, [width, height, top, right, bottom, left], arruma) {
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } }); const v = p.viewportSize(), muda = v.width !== width || v.height !== height; /* o aviso de que o ecrã mudou chega à página um bocado depois */
  if (muda) await p.evaluate(() => { window.mudou = new Promise(f => addEventListener("resize", () => f(1), { once: true })); }); await p.setViewportSize({ width, height }); if (muda) await p.evaluate(() => window.mudou); if (arruma) await arruma(); await p.locator(`.bo[data-lado="${width > height ? "largo" : "alto"}"]`).waitFor();
}
/* Percorre todos os ecrãs e junta às faltas o que ve(e) lá encontrar de errado; e: os limites do que se vê (x, y, X, Y), se está deitado e a fase; arruma: como se espera que a página se arrume, se o relógio dela for o do teste. */
export async function ecras(p, c, faltas, arruma) {
  const cdp = await c.newCDPSession(p); return async (fase, ve) => { for (const e of ECRAS) { const [w, h, cima, dir, baixo, esq] = e; await noEcra(p, cdp, e, arruma); if (!arruma) await p.evaluate(() => new Promise(f => { let k = 0; const g = () => ++k > 3 ? f() : requestAnimationFrame(g); g(); })); for (const x of await p.evaluate(ve, { x: esq, y: cima, X: w - dir, Y: h - baixo, deitado: w > h, fase })) faltas.push(`${fase} ${w}x${h}: ${x}`); } };
}
/* O painel das corridas (a escolha, a sala, a pausa e o resultado): tudo dentro do ecrã, inteiro, sem se tapar um ao outro nem aos botões do canto. Se a lista de pessoas não couber, rola, e os botões ficam sempre à vista. */
export const cabeNoPainel = e => {
  const f = [], q = s => [...document.querySelectorAll(s)].filter(n => n.offsetWidth), r = n => n.getBoundingClientRect(), nome = n => n.textContent || n.getAttribute("aria-label"), toca = (a, b, m = .6) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m, l = [".bo-pistas button", ".bo-modos button", ".bo-niveis button", ".bo-escolha button", ".bo-escolha span", ".bo-convite", ".bo-pessoa", ".bo-texto", ".bo-qual button", ".bo.camp .bo-capa h3", ".bo.camp .bo-sub", ".bo-taca", ".bo-senhas li", ".bo-classe li", ".bo-espera", ".bo-acoes .btn"].flatMap(q);
  const rola = q(".bo-painel, .bo-lado").find(n => n.scrollHeight > n.clientHeight + 1 && getComputedStyle(n).overflowY === "auto"), corre = n => rola && n.matches(".bo-pessoa") && l.filter(o => o.matches(".bo-pessoa")).length > 2;
  l.forEach((n, j) => { const b = r(n); if (b.left < e.x - 1 || b.right > e.X + 1 || !corre(n) && (b.top < e.y - 1 || b.bottom > e.Y + 1)) f.push(nome(n) + " sai do ecrã"); if (n.scrollWidth > n.clientWidth + 2 || [...n.querySelectorAll("b, span, small, em")].some(t => t.scrollWidth > t.clientWidth + 1 && getComputedStyle(t).display !== "inline")) f.push(nome(n) + " cortado"); for (const t of q(".topbar .icon-btn")) if (toca(b, r(t), 0)) f.push(nome(n) + " por baixo de um botão do canto"); for (const o of l.slice(j + 1)) if (toca(b, r(o)) && !corre(n) && !corre(o)) f.push(nome(n) + " por cima de " + nome(o)); });
  if (rola && l.some(corre)) { rola.scrollTop = 1e5; const ult = r(l.filter(n => n.matches(".bo-pessoa")).at(-1)), prim = r(q(".bo-acoes")[0]); if (ult.bottom > prim.top + 1) f.push("a última pessoa fica atrás dos botões mesmo no fim da lista"); rola.scrollTop = 0; }
  for (const n of q(".bo-niveis button, .bo-pessoa, .bo-convite .btn")) if (r(n).height < (n.closest(".muita") ? 26 : 40)) f.push(nome(n) + " baixo demais para o dedo"); for (const n of q(".bo-classe li")) if (r(n).height < 17) f.push(nome(n) + " demasiado apertado"); return f;
};
/* Uma caixa aberta por cima do jogo: dentro do ecrã, com tudo inteiro e fácil de acertar com o dedo. Se for alta demais, rola por dentro, e o botão de baixo fica à vista. */
export const cabeNaCaixa = e => {
  const f = [], r = n => n.getBoundingClientRect(), D = document.querySelector("dialog[open]"), d = r(D), nome = n => n.textContent.trim() || n.getAttribute("aria-label"); if (d.left < e.x || d.right > e.X || d.top < 0 || d.bottom > innerHeight) f.push("a caixa sai do ecrã");
  for (const n of D.querySelectorAll("button, input, p, .lbl, h2")) { if (!n.offsetWidth) continue; const b = r(n); if (b.left < d.left || b.right > d.right || n.scrollWidth > n.clientWidth + 2 || [...n.children].some(q => q.offsetWidth && r(q).right > b.right + 1)) f.push(nome(n) + " cortado"); if (n.matches("button") && b.height < 36) f.push(nome(n) + " baixo demais para o dedo"); }
  for (const n of [D.querySelector("h2"), D.querySelector(".icon-btn"), [...D.querySelectorAll(".btn.primary")].at(-1)]) if (n && (r(n).top < e.y || r(n).bottom > Math.min(e.Y, d.bottom))) f.push(nome(n) + " fora do que se vê"); return f;
};
