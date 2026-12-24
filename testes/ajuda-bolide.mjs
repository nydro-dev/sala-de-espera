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
export async function noEcra(p, cdp, [width, height, top, right, bottom, left]) {
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } }); await p.setViewportSize({ width, height }); await p.locator(`.bo[data-lado="${width > height ? "largo" : "alto"}"]`).waitFor();
}
