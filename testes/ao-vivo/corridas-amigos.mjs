/* Bólide, corridas com amigos: experimenta o site publicado, com navegadores a sério e a rede verdadeira (a bateria de testes usa sempre um servidor local).
   Cria uma conta de teste, abre uma sala, corre com mais duas pessoas, mete-lhes a vida pelo meio e, no fim, apaga a conta. Não mexe em mais nada.
   No GitHub: Actions, "Experimentar ao vivo", "Run workflow". À mão: node testes/ao-vivo/corridas-amigos.mjs [endereço] */
import { chromium } from "playwright";
import { randomBytes } from "node:crypto";

const SITE = (process.argv[2] || "https://saladeespera.pages.dev").replace(/\/$/, ""), t0 = Date.now(), espera = ms => new Promise(f => setTimeout(f, ms)); let faltas = 0, b = null;
const diz = (...l) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + " s ", ...l), ve = (certo, que, medida = "") => { if (!certo) faltas++; diz(certo ? "certo " : "ERRADO", que + (medida === "" ? "" : ": " + medida)); };
async function pede(metodo, rota, corpo, sessao) { const r = await fetch(SITE + "/api/" + rota, { method: metodo, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao ? { Authorization: "Bearer " + sessao } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined }); return { s: r.status, d: await r.json().catch(() => ({})) }; }

/* Um aparelho. */
async function aparelho(nome, [width, height], caminho, guardado = {}) {
  const toque = width < 1000, c = await b.newContext({ viewport: { width, height }, hasTouch: toque, isMobile: toque, locale: "pt-PT", timezoneId: "Europe/Lisbon", serviceWorkers: "block" }), p = await c.newPage(); p.nome = nome; p.erros = [];
  p.on("pageerror", e => p.erros.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|WebSocket connection/.test(m.text())) p.erros.push(m.text()); }); /* a falta de rede é de propósito */
  await p.addInitScript(g => { window.J = () => Sala.gameById("bolide").jogo()._; if (!localStorage.getItem("sde:settings")) for (const k in g) localStorage.setItem("sde:" + k, JSON.stringify(g[k])); }, { settings: { sala3d: "nao", sound: false }, "seenHelp:bolide": true, bolide: { pedais: 2, vezes: 5, tipo: "amigos", sala: { voltas: 1, carros: 5, nivel: "facil", partida: "frente" } }, ...guardado });
  await p.goto(SITE + "/" + caminho, { timeout: 60000 }); return p;
}
const quando = (p, f, seg, que) => p.waitForFunction(f, null, { timeout: seg * 1000 }).then(() => true, () => { ve(false, p.nome + ", " + que, "não aconteceu em " + seg + " s"); return false; }), clica = (p, nome) => p.getByRole("button", { name: nome, exact: true }).last().click({ timeout: 30000 });
/* Só se pinta uma imagem em cada trinta, porque as máquinas do GitHub não têm placa gráfica. Em todas se regista, logo a seguir a andar, o atraso em relação à hora do servidor e o maior salto que daqui se viu um carro dar: metros a mais do que podia ter andado. */
const pronto = async (p, modos = ["menu"]) => { await p.waitForFunction(l => { try { return l.includes(J().modo); } catch (e) { return false; } }, modos, { timeout: 120000 }); await p.evaluate(() => {
  const { s } = J(), { desenha } = s, onde = new Map(); let n = 0, X0 = null, k0 = 0; window.salto = 0;
  s.desenha = (...l) => { const { K: { X }, Z } = J(), { ap } = Z._; if (X && ap && ap.t0) { window.atraso = ap.alvo() / 60 - X.t; if (X !== X0) onde.clear(); for (const q of X.carros) { if (onde.has(q)) window.salto = Math.max(window.salto, q.prog - onde.get(q) - (X.k - k0) / 60 * 95); onde.set(q, q.prog); } X0 = X; k0 = X.k; } if (n++ % 30 === 0) desenha(...l); }; }); };
const saltos = async (p, que) => { const s = await p.evaluate(() => { const { salto } = window; window.salto = 0; return salto; }); ve(s < 60, que, "o maior salto foi de " + Math.round(s) + " m"); };
const guia = (p, arte) => p.evaluate(arte => { J().avanca(0, arte); }, arte), esconde = (p, h) => p.evaluate(h => { for (const [k, v] of [["hidden", h], ["visibilityState", h ? "hidden" : "visible"]]) Object.defineProperty(document, k, { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); }, h);
/* Como vai a corrida num aparelho, no passo k (ou agora): o atraso, a hora do servidor pelas contas dele, quem vai ao cuidado do computador e onde está cada carro. Uma imagem pode andar vários passos de uma vez: o que passou de k desconta-se. */
const como = (p, k = 0) => p.evaluate(k => new Promise(f => { const { K: { X }, Z } = J(), { ap } = Z._, ve = () => { if (X.k < k) return void setTimeout(ve, 3); const d = k ? (X.k - k) / 60 : 0; f({ k: X.k, atraso, hora: ap.la() - performance.timeOrigin - performance.now(), ida: Math.round(ap.horas.ida), carros: Object.fromEntries(X.carros.map(q => [q.nome, { x: q.c.x - q.c.vx * d, z: q.c.z - q.c.vz * d, auto: !!q.auto }])) }); }; ve(); }), k);
const classe = p => p.locator(".bo-classe li").evaluateAll(l => l.map(n => [...n.children].map(x => x.textContent).filter(Boolean).join(" ")));

const alcunha = "Teste " + randomBytes(4).toString("hex"), senha = "T" + randomBytes(12).toString("hex"), conta = await pede("POST", "conta", { alcunha, senha, idade: true });
if (conta.s !== 201) { diz("Não foi possível criar a conta de teste:", conta.s, JSON.stringify(conta.d)); process.exit(1); } const { sessao } = conta.d; diz("conta de teste:", alcunha);
try {
  const nada = await pede("GET", "corrida?codigo=0000000"); ve(nada.s === 404, "um código que não existe", nada.s); const semConta = await pede("POST", "corrida", { acao: "criar", opc: {} }); ve(semConta.s === 401, "sem conta não se abrem salas", semConta.s);
  b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"] });

  /* ---------- A sala ---------- */
  const A = await aparelho(alcunha, [393, 852], "#/bolide", { online: { alcunha, sessao } }); await pronto(A); const h = Date.now(); await clica(A, "Abrir uma sala"); await A.locator(".bo-convite").waitFor({ timeout: 30000 }); const codigo = await A.evaluate(() => J().Z.sala.codigo); /* não se mostra: o registo no GitHub é público */ diz("sala aberta em " + (Date.now() - h) + " ms");
  const entra = async (nome, vp) => { const p = await aparelho(nome, vp, "#/corrida/" + codigo); await p.locator("#bo-quem").fill(nome, { timeout: 30000 }); await clica(p, "Entrar"); await pronto(p); await p.locator(".bo-pessoa.eu").getByText(nome).waitFor({ timeout: 30000 }); return p; };
  const B = await entra("Ana", [852, 393]), C = await entra("Zé Carlos", [1280, 760]), todos = [A, B, C]; await quando(A, () => J().Z.sala.gente.filter(g => g.l).length === 3, 20, "os três na sala"); diz("na sala:", (await A.locator(".bo-pessoa b").allTextContents()).join(", "));

  /* ---------- Uma corrida, com a vida pelo meio ---------- */
  await clica(A, "Começar"); for (const p of todos) await quando(p, () => J().modo === "corre", 60, "a partida"); await Promise.all(todos.map((p, j) => guia(p, .88 + j * .02))); await espera(12e3); const k = (await como(A)).k + 90; let q = await Promise.all(todos.map(p => como(p, k)));
  const horas = q.map(x => x.hora); ve(Math.max(...horas) - Math.min(...horas) < 60, "a hora do servidor é a mesma nos três", "acertada a " + (Math.max(...horas) - Math.min(...horas)).toFixed(1) + " ms, com ida e volta de " + q.map(x => x.ida).join(", ") + " ms");
  ve(q.every(x => Math.abs(x.atraso) < .06), "e as três corridas vão a essa hora", "atraso de " + q.map(x => Math.round(x.atraso * 1000)).join(", ") + " ms");
  const longe = todos.flatMap((dela, j) => q.map(x => { const v = x.carros[dela.nome], r = q[j].carros[dela.nome]; return Math.hypot(v.x - r.x, v.z - r.z); })); ve(Math.max(...longe) < 6, "cada um vê os outros onde eles estão", "no máximo a " + Math.max(...longe).toFixed(2) + " m");
  await esconde(B, true); await espera(8e3); q = await como(A); ve(q.carros.Ana.auto, "quem esconde a app fica com o computador ao volante"); await esconde(B, false); await espera(2500); q = await como(A); ve(!q.carros.Ana.auto, "e volta a conduzir quando regressa"); await clica(B, "Continuar"); await guia(B, .9);
  await C.context().setOffline(true); await C.evaluate(() => J().Z._.corta()); await espera(5e3); q = await como(A); ve(q.carros["Zé Carlos"].auto, "sem rede, também"); await C.context().setOffline(false); ve(await quando(C, () => { const { ap, ws } = J().Z._; return !!ws && ws.readyState === 1 && !!ap.eu && !ap.eu.auto; }, 25, "a rede de volta"), "a ligação refaz-se sozinha"); await guia(C, .92);
  await saltos(A, "e cada um recebeu o carro onde ele ia"); for (const p of todos) await quando(p, () => J().modo === "fim" && J().Z._.ap.final, 240, "o fim da corrida"); await espera(4500); const l = (await Promise.all(todos.map(classe))).map(x => x.join(" | ")); ve(new Set(l).size === 1, "a classificação e os tempos são os mesmos nos três", [...new Set(l)].join(" /// "));
  let epoca = null; for (let j = 0; j < 10 && !epoca; j++) { const r = await pede("GET", "epoca", null, sessao), eu = (r.d.gente || []).find(x => x.eu); epoca = eu && eu.corridas; if (!epoca) await espera(1000); } ve(!!epoca && epoca[2] === 1 && [2, 6].includes(epoca[0]), "a corrida contou para a época do mês de quem tem conta", JSON.stringify(epoca));

  /* ---------- Outra, na outra pista, e quem manda sai a meio ---------- */
  await clica(A, "Voltar à sala"); await A.locator('[data-pista="linha"]').click(); await quando(A, () => J().P.id === "linha" && J().modo === "menu", 60, "a outra pista"); diz("pontos:", (await A.evaluate(() => J().Z.sala.gente.map(g => g.n + " " + g.p))).join(", ")); await A.locator(".bo-acoes .primary:not([disabled])").click({ timeout: 60000 });
  for (const p of todos) await quando(p, () => J().modo === "corre" && J().P.id === "linha", 90, "a partida na outra pista"); await Promise.all(todos.map(p => guia(p, .9))); await espera(6e3);
  await C.reload({ timeout: 60000 }); await pronto(C, ["menu", "partida", "corre"]); const r = Date.now(); ve(await quando(C, () => { const { ap } = J().Z._; return J().modo === "corre" && !!ap.eu && ap.vez > 0 && !ap.eu.auto; }, 60, "o carro de volta"), "quem fecha a app e a reabre volta à corrida", ((Date.now() - r) / 1000).toFixed(1) + " s depois de abrir"); await guia(C, .9); await espera(1500); await saltos(B, "e também recebe o carro onde ele ia");
  await A.locator('[data-a="pausa"]').click(); await clica(A, "Sair da sala"); await A.locator("dialog[open]").getByRole("button", { name: "Sair", exact: true }).click(); await espera(2500);
  const quem = await B.evaluate(() => J().Z.sala.gente.find(g => g.id === J().Z.sala.dono).n); ve(quem !== alcunha, "quem manda saiu e passou a vez", quem); q = await como(B); ve(q.k > 360 && q.carros[alcunha].auto, "a corrida continua, com o computador no carro de quem saiu");
  for (const p of todos) ve(!p.erros.length, "sem erros em " + p.nome, p.erros.join(" | ").slice(0, 400));
} catch (e) { faltas++; diz("ERRADO", String(e && e.stack || e).slice(0, 1200)); } finally {
  if (b) await b.close(); const r = await pede("DELETE", "conta", { senha }, sessao); ve(r.s === 204, "conta de teste apagada", r.s); diz(faltas ? faltas + " falhas" : "tudo certo"); process.exit(faltas ? 1 : 0);
}
