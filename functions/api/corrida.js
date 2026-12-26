/* Bólide, corridas com amigos: a porta das salas. As salas vivem num Worker à parte (corridas/), com ligações em direto; aqui confirma-se quem é cada um e escolhe-se o código.
   GET ?codigo=          - de quem é a sala e quem lá está (sem sessão, para mostrar a quem abre o convite)
   GET ?codigo=, Upgrade - a ligação em direto (WebSocket). O bilhete vai na primeira mensagem, nunca no endereço.
   POST { acao, ... }    - criar { opc, cor } (com conta) | entrar { codigo, nome, cor, bilhete }; respondem { codigo, id, bilhete }
                           conta { codigo }: há corridas acabadas para escrever na época do mês; não responde nada
   Para abrir uma sala é preciso conta; para entrar basta o código e um nome. Quem tem conta entra com a alcunha. */
import { json, falha, corpo, hoje, agora, contaDoPedido, tabelasAmigos, alcunhaNova, moderada, PROIBIDA, OCULTA, SEM_SESSAO } from "../../server/lib/comum.js";
import { novoCodigoMesa } from "../../server/lib/mesas.js";

const SALAS_DIA = 40; /* salas novas por conta e por dia */
const NAO = "Pedido inválido.", FECHOU = "Esta corrida já fechou.", CHEIA = "A sala já está cheia: cabem dez pessoas.", TIRADO = "Já não podes entrar nesta sala.";
/* Código da sala: 7 caracteres, com ou sem "BOLIDE-" à frente. */
export const normCorrida = c => { const s = String(c || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^\s*BOLIDE[\s-]*/, "").replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0"); return /^[0-9A-HJKMNP-TV-Z]{7}$/.test(s) ? s : null; };

/* Quem está na Europa abre a sala na Europa: a Cloudflare às vezes responde de mais longe. */
const sala = (env, codigo, request) => env.CORRIDAS.get(env.CORRIDAS.idFromName(codigo), request.cf && request.cf.continent === "EU" ? { locationHint: "weur" } : {});
const avariou = e => { console.error("corrida", e && e.stack || e); return falha(503, /free tier/i.test(String(e && e.message)) ? "Hoje já se correu muito: as corridas com amigos voltam depois da meia-noite." : "Não foi possível chegar à sala. Tenta outra vez."); };
const traduz = (s, d, codigo) => s === 200 ? json({ codigo, id: d.id, bilhete: d.bilhete }) : d.erro === "cheia" ? falha(409, CHEIA) : d.erro === "tirado" ? falha(403, TIRADO) : falha(404, FECHOU);

export async function onRequestGet({ request, env }) {
  const codigo = normCorrida(new URL(request.url).searchParams.get("codigo")); if (!codigo) return falha(404, FECHOU);
  try {
    if (request.headers.get("Upgrade") === "websocket") { if (request.headers.get("Origin") !== new URL(request.url).origin) return falha(403, NAO); return await sala(env, codigo, request).fetch(request); }
    const r = await sala(env, codigo, request).fetch("https://sala/resumo"), d = await r.json(); return r.ok ? json(d) : falha(404, FECHOU);
  } catch (e) { return avariou(e); }
}

/* As corridas acabadas passam da sala para a época do mês (server/lib/epoca.js). O pedido só diz qual é a sala: quem correu e quem ganhou é ela que sabe. Enquanto não estiver tudo escrito, a sala não se
   esquece de nada, e a mesma corrida escrita duas vezes fica igual. Só entram contas que ainda existam. contar(ate): esquece até essa corrida e devolve as que faltam. */
async function escreve(env, codigo, contar) {
  for (let ate = 0, k = 0; k < 5; k++) {
    const r = await contar(ate); if (!r.ok) return false; const l = await r.json(); if (!l.length) break; await tabelasAmigos(env);
    await env.DB.prepare("INSERT INTO partidas (conta, mesa, mao, quando, ganhou) SELECT c.id, ?1, q.value ->> '$[1]', q.value ->> '$[2]', q.value ->> '$[3]' FROM json_each(?2) q JOIN contas c ON c.id = q.value ->> '$[0]' WHERE true ON CONFLICT DO NOTHING")
      .bind(-1 - parseInt(codigo, 36), JSON.stringify(l.flatMap(c => c.l.map(([conta, ganhou]) => [conta, c.r, agora(c.em), ganhou])))).run();
    ate = l[l.length - 1].r;
  }
  return true;
}

export async function onRequestPost({ request, env }) {
  const b = await corpo(request, 1000); if (!b || typeof b !== "object") return falha(400, NAO); const pede = (codigo, onde, o) => sala(env, codigo, request).fetch("https://sala/" + onde, { method: "POST", body: JSON.stringify(o) });
  if (b.acao === "conta") { const codigo = normCorrida(b.codigo); try { return codigo && await escreve(env, codigo, ate => pede(codigo, "contar", { ate })) ? new Response(null, { status: 204 }) : falha(404, FECHOU); } catch (e) { return avariou(e); } }
  const c = await contaDoPedido(request, env), alcunha = c && (c.oculta ? OCULTA : c.alcunha), cor = typeof b.cor === "string" ? b.cor : "";
  try {
    if (b.acao === "criar") {
      if (!c) return falha(401, SEM_SESSAO); await tabelasAmigos(env);
      if (await env.DB.prepare("INSERT INTO corridas (conta, dia, n) VALUES (?1, ?2, 1) ON CONFLICT (conta, dia) DO UPDATE SET n = n + 1 RETURNING n").bind(c.id, hoje()).first("n") > SALAS_DIA) return falha(429, "Já abriste muitas salas hoje. Tenta amanhã.");
      for (let k = 0; k < 3; k++) { const codigo = novoCodigoMesa(), r = await pede(codigo, "criar", { codigo, nome: alcunha, conta: c.id, cor, opc: b.opc }), d = await r.json(); if (r.status !== 409) return traduz(r.status, d, codigo); } /* um código repetido é quase impossível */
      return falha(503, "Não foi possível abrir a sala. Tenta outra vez.");
    }
    if (b.acao === "entrar") {
      const codigo = normCorrida(b.codigo); if (!codigo) return falha(404, FECHOU); let nome = alcunha; const bilhete = typeof b.bilhete === "string" ? b.bilhete.slice(0, 64) : "";
      if (!nome) {
        const a = alcunhaNova(b.nome); if (a.erro) return falha(400, a.erro === PROIBIDA ? "Esse nome não pode ser usado. Escolhe outro." : a.erro.replace("A alcunha tem", "O nome tem"));
        if (await moderada(env, a.nome)) return falha(400, "Esse nome não pode ser usado. Escolhe outro."); nome = a.alcunha;
      }
      const r = await pede(codigo, "entrar", { nome, conta: c ? c.id : 0, cor, bilhete }); return traduz(r.status, await r.json(), codigo);
    }
  } catch (e) { return avariou(e); }
  return falha(400, "Ação desconhecida.");
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "GET, POST" } }); }
