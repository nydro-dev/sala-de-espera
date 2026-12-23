/* Convite de amizade (Fase 9): um código por conta, que vai no link #/amigo/<código>. Quem o abrir e aceitar fica logo
   amigo de quem o mandou. GET ?codigo= diz de quem é (sem sessão, para mostrar antes de criar conta); POST devolve
   o meu, ou um novo com { novo: true } (o anterior deixa de valer). */
import { json, falha, hoje, corpo, contaDoPedido, novoCodigo, normConvite, tabelasAmigos, OCULTA, SEM_SESSAO } from "../../server/lib/comum.js";

export async function onRequestGet({ request, env }) {
  await tabelasAmigos(env);
  const cod = normConvite(new URL(request.url).searchParams.get("codigo"));
  const r = cod && await env.DB.prepare("SELECT c.alcunha, m.nome IS NOT NULL AS oculta FROM convites v JOIN contas c ON c.id = v.conta LEFT JOIN moderacao m ON m.nome = c.nome WHERE v.codigo = ?1").bind(cod).first();
  return r ? json({ alcunha: r.oculta ? OCULTA : r.alcunha }) : falha(404, "Este convite já não vale. Pede um novo a quem to mandou.");
}

export async function onRequestPost({ request, env }) {
  await tabelasAmigos(env);
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const b = await corpo(request, 2000), DB = env.DB, cod = novoCodigo().replace(/-/g, "").slice(0, 10);
  await DB.prepare("INSERT INTO convites (conta, codigo, criado) VALUES (?1, ?2, ?3) ON CONFLICT (conta) DO " + (b && b.novo ? "UPDATE SET codigo = excluded.codigo, criado = excluded.criado" : "NOTHING")).bind(c.id, cod, hoje()).run();
  const s = await DB.prepare("SELECT codigo FROM convites WHERE conta = ?1").bind(c.id).first("codigo");
  return json({ codigo: "AMI-" + s.slice(0, 5) + "-" + s.slice(5) });
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "GET, POST" } }); }
