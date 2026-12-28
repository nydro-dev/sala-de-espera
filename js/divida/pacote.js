/* Dívida — os ficheiros grandes (terra, casas, texturas, carros, gente): vêm uma vez, com o jogo aberto, e ficam numa caixa à parte para depois abrir sem rede.
   A sala não os guarda ao instalar: quem não joga isto não os paga. */
export const CAIXA = "sala-delaes"; // sw.js não a deita fora ao mudar de versão
/* nome → [ficheiro, tamanho em bytes]; quando um ficheiro muda, muda o número no nome */
export const FICHEIROS = {
  mapa: ["mapa-1.bin.gz", 918017], chao: ["chao-1.bin.gz", 7006989], cor: ["cor-1.jpg", 1403703], patios: ["patios-1.jpg", 2183826], montes: ["montes-1.jpg", 902789], materiais: ["materiais-1.bin", 4854127], ramos: ["ramos-1.bin", 2856550], folhas: ["folhas-1.bin", 215223],
  carros: ["carros-1.bin.gz", 4046162], gente: ["gente-1.bin.gz", 796952], "ceu-tarde": ["ceu-tarde-1.bin", 488893], "ceu-ouro": ["ceu-ouro-1.bin", 315217], "ceu-fimtarde": ["ceu-fimtarde-1.bin", 252205], "ceu-noite": ["ceu-noite-1.bin", 846865], retratos: ["retratos-1.jpg", 52230],
  ronco: ["ronco-1.bin", 324236], sons: ["sons-1.mp3", 642135], guitarra: ["guitarra-1.mp3", 751952], concertina: ["concertina-1.mp3", 591247]
};
const BASE = new URL("../../delaes/", import.meta.url), morada = n => new URL(FICHEIROS[n][0], BASE).href, abre = async () => { try { return await caches.open(CAIXA); } catch (e) { return null; } };
export const tamanho = nomes => nomes.reduce((t, n) => t + FICHEIROS[n][1], 0);
/* quantos bytes ainda têm de vir pela rede */
export async function falta(nomes = Object.keys(FICHEIROS)) { const c = await abre(); let t = 0; for (const n of nomes) if (!c || !await c.match(morada(n))) t += FICHEIROS[n][1]; return t; }
/* Traz os ficheiros e devolve { nome: ArrayBuffer }; avisa(bytes já cá, total). Os .gz abrem-se aqui: o alojamento entrega-os tal como estão. */
export async function traz(nomes, avisa = () => 0, sinal) {
  const c = await abre(), tot = tamanho(nomes), feito = {}, r = {}, soma = () => avisa(Math.min(tot, Object.values(feito).reduce((a, b) => a + b, 0)), tot), fila = nomes.slice().sort((a, b) => FICHEIROS[b][1] - FICHEIROS[a][1]);
  async function um(n) {
    const u = morada(n); let b = null; const g = c && await c.match(u); if (g) b = await g.arrayBuffer();
    if (!b) for (let vez = 0; !b; vez++) try {
      const p = await fetch(u, { signal: sinal }); if (!p.ok) throw new Error(n + ": " + p.status); if (/text\/html/.test(p.headers.get("content-type") || "")) throw new Error(n + ": não é o ficheiro"); const L = []; let q = 0; if (p.body) { const l = p.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; L.push(value); q += value.length; feito[n] = Math.min(q, FICHEIROS[n][1]); soma(); } } else L.push(await p.arrayBuffer());
      const bl = new Blob(L); b = await bl.arrayBuffer(); if (c) try { await c.put(u, new Response(bl, { headers: { "Content-Type": "application/octet-stream" } })); } catch (e) { /* sem espaço para guardar: joga-se na mesma */ }
    } catch (e) { b = null; if (sinal && sinal.aborted || vez > 1) throw e; await new Promise(s => setTimeout(s, 800 * (vez + 1))); }
    feito[n] = FICHEIROS[n][1]; soma(); const v = new Uint8Array(b, 0, 2); r[n] = v[0] === 31 && v[1] === 139 ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b;
  }
  await Promise.all([0, 1, 2].map(async () => { while (fila.length) await um(fila.shift()); }));
  /* o que sobrou de versões antigas sai */
  if (c) { const boas = new Set(Object.keys(FICHEIROS).map(morada)); for (const k of await c.keys()) if (!boas.has(k.url)) c.delete(k); }
  return r;
}
