/* Peças comuns dos testes no browser. Com CHROME=1 usa o Chrome instalado e a placa gráfica. */
import { chromium } from "playwright";
import { createRequire } from "node:module";
const servir = createRequire(import.meta.url)("../scripts/servir.js");

export const HOJE = "2026-12-22";
export async function arranca() {
  const rede = await servir(), { url, fechar } = rede;
  const b = await chromium.launch(process.env.CHROME ? { channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] } : { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  return { url, b, rede, fim: async () => { await b.close(); fechar(); } };
}
/* Página nova, com relógio certo, definições dadas, a lista de erros de JavaScript e a dos ficheiros pedidos. */
export async function pagina(b, url, o = {}) {
  const larga = o.largura || 375;
  const c = await b.newContext({ viewport: { width: larga, height: larga < 700 ? 812 : 800 }, timezoneId: "Europe/Lisbon", locale: "pt-PT", hasTouch: larga < 700, reducedMotion: o.parado ? "reduce" : "no-preference", serviceWorkers: o.sw ? "allow" : "block" });
  const p = await c.newPage(), erros = [], pedidos = [];
  p.on("pageerror", e => erros.push(e.message)); p.on("request", r => pedidos.push(r.url()));
  p.on("console", m => { if (m.type() === "error") erros.push(m.text()); });
  if (o.api) await p.route("**/api/**", o.api); /* servidor a fingir, desde o primeiro pedido */
  if (o.antes) await o.antes(p);
  await p.clock.install({ time: new Date((o.hora || HOJE + "T10:30:00") + "Z") });
  await p.addInitScript(o => {
    if (sessionStorage.getItem("semeado")) return; sessionStorage.setItem("semeado", "1");
    localStorage.setItem("sde:settings", JSON.stringify({ sala3d: o.sala3d || "nao", theme: o.tema || "light", anim: o.parado ? "reduced" : "always", sound: false }));
    for (const k in o.guardado || {}) localStorage.setItem("sde:" + k, JSON.stringify(o.guardado[k]));
  }, o);
  await p.goto(url + (o.caminho || "")); await p.waitForFunction(() => window.Sala && Sala.sala && document.querySelector(".mn-tile"));
  return { p, c, erros, pedidos };
}
