/* Peças comuns dos testes no browser. Com CHROME=1 usa o Chrome instalado e a placa gráfica.
   Sem ela, só o 3D se faz por software. Não obrigar o browser inteiro a isso (--use-gl=angle --use-angle=swiftshader): passa a desenhar todas as páginas como se houvesse placa gráfica, com 25 vezes mais trabalho, e o Chrome 161 pára a página vários segundos à espera que isso acabe, um segundo depois de a abrir. */
import { chromium } from "playwright";
import { createRequire } from "node:module";
const servir = createRequire(import.meta.url)("../scripts/servir.js");

export const HOJE = "2026-12-22";
export async function arranca() {
  const rede = await servir(), { url, fechar } = rede;
  const b = await chromium.launch(process.env.CHROME ? { channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] } : { args: ["--enable-unsafe-swiftshader"] });
  return { url, b, rede, fim: async () => { for (const [p, erros] of abertas) if (!p.isClosed()) console.log("Página que uma falha deixou aberta: " + JSON.stringify({ como: await como(p), erros })); await b.close(); fechar(); } };
}
/* Como está uma página: sem isto, uma falha que só acontece às vezes não se consegue explicar. */
const abertas = new Map();
const como = p => Promise.race([p.evaluate(() => { const t = performance.now(), k = (globalThis.__pwClock || {}).controller, relogio = k ? { agora: k._now.ticks, espera: k._currentRealTimeTimer && { para: k._currentRealTimeTimer.callAt, aCorrer: !!k._currentRealTimeTimer.promise }, temporizadores: k._timers.size, primeiro: Math.min(...[...k._timers.values()].map(x => x.callAt)) } : "o verdadeiro", m = document.getElementById("modal"); return new Promise(r => setTimeout(() => r({ endereco: location.hash, pagina: document.readyState, app: !!(window.Sala && Sala.go), jogo: !document.getElementById("v-game").hidden, janela: m.open && m.innerText.slice(0, 300), texto: document.getElementById("v-game").innerText.slice(0, 300), relogio, "100 ms demoram": Math.round(performance.now() - t) }), 100)); }), new Promise(r => setTimeout(r, 3000, "não responde"))]).catch(String);
/* Quando uma espera não chega ao fim, o erro passa a dizer como estava a página nessa altura. */
function conta(p, erros) {
  const espera = p.waitForFunction.bind(p), perdidos = []; p.on("requestfailed", r => perdidos.push(r.url() + " " + (r.failure() || {}).errorText)); abertas.set(p, erros);
  p.waitForFunction = async (...a) => { try { return await espera(...a); } catch (e) { e.message += "\nA página: " + JSON.stringify({ como: await como(p), erros, perdidos }); throw e; } };
}
/* Página nova, com relógio certo, definições dadas, a lista de erros de JavaScript e a dos ficheiros pedidos. */
export async function pagina(b, url, o = {}) {
  const larga = o.largura || 375;
  const c = await b.newContext({ viewport: { width: larga, height: larga < 700 ? 812 : 800 }, timezoneId: "Europe/Lisbon", locale: "pt-PT", hasTouch: larga < 700, reducedMotion: o.parado ? "reduce" : "no-preference", serviceWorkers: o.sw ? "allow" : "block" });
  const p = await c.newPage(), erros = [], pedidos = [];
  p.on("pageerror", e => erros.push(e.message)); p.on("request", r => pedidos.push(r.url()));
  p.on("console", m => { if (m.type() === "error") erros.push(m.text()); });
  conta(p, erros);
  if (o.api) await p.route("**/api/**", o.api); /* servidor a fingir, desde o primeiro pedido */
  if (o.antes) await o.antes(p);
  if (!o.semRelogio) await p.clock.install({ time: new Date((o.hora || HOJE + "T10:30:00") + "Z") });
  await p.addInitScript(o => {
    if (sessionStorage.getItem("semeado")) return; sessionStorage.setItem("semeado", "1");
    localStorage.setItem("sde:settings", JSON.stringify({ sala3d: o.sala3d || "nao", theme: o.tema || "light", anim: o.parado ? "reduced" : "always", sound: false }));
    for (const k in o.guardado || {}) localStorage.setItem("sde:" + k, JSON.stringify(o.guardado[k]));
  }, o);
  await p.goto(url + (o.caminho || "")); await p.waitForFunction(() => window.Sala && Sala.sala && document.querySelector(".mn-tile"));
  return { p, c, erros, pedidos };
}
