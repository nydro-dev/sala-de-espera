/* Sala de Espera — Bólide, as salas de corridas com amigos na Cloudflare: um Durable Object por sala, com ligações WebSocket.
   Aqui só se trata das ligações, do relógio e de guardar; a sala e a corrida estão em sala.js. Este Worker não tem endereço próprio: só lá chega functions/api/corrida.js, que
   confirma as contas e os nomes. Uma sala parada adormece e não gasta nada; quando fica vazia, apaga-se tudo ao fim de dez minutos.
   Cabe no plano gratuito (100 000 pedidos por dia, e cada 20 mensagens que chegam contam como um): umas centenas de corridas por dia. Quando acaba, falha até à meia-noite; não se paga nada. */
import { DurableObject } from "cloudflare:workers";
import { Sala, TIQUE } from "./sala.js";
import "../js/logic/rede.js";

const { VERSAO } = globalThis.SalaLogica.rede;
const OLA = 5000, LIGACOES = 24; /* ms para dizer quem é; ligações abertas ao mesmo tempo numa sala */
const POR_S = 40, FOLGA = 150, GRANDE = 500; /* mensagens por segundo que se aceitam de cada um (a correr mandam-se umas 5, no pior 25), quantas seguidas, e o tamanho de cada uma */
const responde = (d, status = 200) => Response.json(d, { status });
const bilhete = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, "-").replace(/\//g, "_");

export class Corrida extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.L = new Map(); this.tic = null; this.hora = null;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(".", ".")); /* à espera na sala, cada aparelho pergunta de vez em quando se ainda há ligação: responde a Cloudflare, sem acordar isto */
    ctx.blockConcurrencyWhile(async () => {
      const d = await ctx.storage.get("sala"); this.hora = await ctx.storage.getAlarm(); this.sala = this.nova(d);
      for (const ws of ctx.getWebSockets()) { const L = this.linha(ws), c = this.sala.retoma(L, ws.deserializeAttachment()); if (c) L.fecha(c, c === 4006 ? "versao" : "fechou"); } this.sala.confere();
    });
  }
  nova(d) {
    const { storage } = this.ctx; return new Sala({
      agora: () => Date.now(), sorte: () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296, bilhete,
      guarda: q => { storage.put("sala", q); },
      /* um segundo a mais ou a menos não faz diferença, e cada acerto do despertador conta como uma escrita */
      acorda: t => { if (!t) { if (this.hora) { this.hora = null; storage.deleteAlarm(); } } else if (!this.hora || Math.abs(this.hora - t) > 1000) { this.hora = t; storage.setAlarm(t); } },
      relogio: on => { if (on && !this.tic) this.tic = setInterval(() => this.anda(), TIQUE); else if (!on && this.tic) { clearInterval(this.tic); this.tic = null; } },
      apaga: () => { this.hora = null; storage.deleteAlarm(); storage.deleteAll(); this.sala = this.nova(); }
    }, d);
  }
  /* Se a corrida se estragar, acaba, e a sala continua de pé. */
  anda() { try { this.sala.tique(); } catch (e) { console.error("corrida", e && e.stack || e); this.sala.termina(); } }

  /* ---------- Pedidos de functions/api/corrida.js ---------- */
  async fetch(request) {
    const u = new URL(request.url), S = this.sala;
    if (request.headers.get("Upgrade") === "websocket") {
      if (!S.existe) return responde({ erro: "fechou" }, 404); if (this.ctx.getWebSockets().length >= LIGACOES) return responde({ erro: "cheia" }, 429);
      const [la, ca] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(ca); const L = this.linha(ca); setTimeout(() => { if (!L.id && !L.foi) L.fecha(4002, "quem es"); }, OLA); return new Response(null, { status: 101, webSocket: la });
    }
    if (u.pathname === "/resumo") return S.existe ? responde(S.resumo()) : responde({ erro: "fechou" }, 404);
    const o = await request.json();
    if (u.pathname === "/criar") return S.existe ? responde({ erro: "existe" }, 409) : responde(S.cria(o.codigo, o));
    if (u.pathname === "/entrar") { const r = S.existe ? S.entra(o) : { erro: "fechou" }; return responde(r, r.erro === "fechou" ? 404 : r.erro ? 409 : 200); }
    if (u.pathname === "/contar") return S.existe ? responde(S.porContar(o.ate)) : responde({ erro: "fechou" }, 404);
    return responde({ erro: "?" }, 404);
  }

  /* ---------- Ligações ---------- */
  linha(ws) {
    let L = this.L.get(ws); if (L) return L; L = { id: 0, foi: false, sobra: FOLGA, em: Date.now(),
      envia(d) { try { ws.send(typeof d === "string" || d instanceof Uint8Array ? d : JSON.stringify(d)); } catch (e) {} }, fecha(c, r) { L.foi = true; try { ws.close(c, r); } catch (e) {} } }; this.L.set(ws, L); return L;
  }
  webSocketMessage(ws, m) {
    const L = this.linha(ws), t = Date.now(), S = this.sala; if (L.foi) return; L.sobra = Math.min(FOLGA, L.sobra + (t - L.em) * POR_S / 1000) - 1; L.em = t;
    if (L.sobra < 0 || (typeof m === "string" ? m.length : m.byteLength) > GRANDE) { S.desliga(L); return L.fecha(4005, "demais"); }
    if (typeof m !== "string") { if (L.id) S.bytes(L, m); return; }
    let o = null; try { o = JSON.parse(m); } catch (e) {} if (!o || typeof o !== "object" || typeof o.t !== "string") return;
    if (L.id) return S.texto(L, o); if (o.t !== "ola") return;
    if (o.v !== VERSAO) return L.fecha(o.v > VERSAO ? 1013 : 4006, "versao"); /* 1013: a app é mais nova do que esta sala, que ainda acaba uma corrida com a versão antiga (code_update_strategy); é ir tentando */ if (S.existe && typeof o.b === "string" && S.liga(L, o.b)) ws.serializeAttachment({ id: L.id, v: VERSAO }); else L.fecha(4004, "fechou");
  }
  webSocketClose(ws, codigo) { const L = this.linha(ws); this.L.delete(ws); L.foi = true; this.sala.desliga(L); try { ws.close(codigo === 1005 || codigo === 1006 || codigo === 1015 ? 1000 : codigo, ""); } catch (e) {} }
  webSocketError(ws) { this.webSocketClose(ws, 1011); }
  alarm() { this.hora = null; this.sala.acordou(); }
}
export default { fetch: () => new Response(null, { status: 404 }) };
