/* Denunciar uma alcunha ofensiva do ranking online (Fase 10). Só com sessão iniciada, uma vez por alcunha e com
   um limite por dia. Uma denúncia não esconde nada sozinha: quem decide é o dono, em moderar.html. */
import { json, falha, agora, corpo, contaDoPedido, chaveNome, moderada, SEM_SESSAO } from "../../server/lib/comum.js";

const POR_DIA = 20; /* denúncias por conta em 24 horas */

export async function onRequestPost({ request, env }) {
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const b = await corpo(request, 2000); if (!b) return falha(400, "Pedido inválido.");
  const DB = env.DB, nome = chaveNome(b.alcunha);
  const alvo = nome && await DB.prepare("SELECT id FROM contas WHERE nome = ?1").bind(nome).first();
  if (!alvo) return falha(404, "Essa alcunha já não está no ranking.");
  if (alvo.id === c.id) return falha(400, "Não podes denunciar a tua própria alcunha.");
  if (await moderada(env, nome)) return json({ ok: true }); /* já está tratada */
  const ontem = new Date(Date.now() - 864e5).toISOString().slice(0, 19).replace("T", " ");
  const n = await DB.prepare("SELECT COUNT(*) AS n FROM denuncias WHERE autor = ?1 AND quando > ?2").bind(c.id, ontem).first("n");
  if (n >= POR_DIA) return falha(429, "Já fizeste muitas denúncias hoje. Tenta amanhã.");
  const r = await DB.prepare("INSERT INTO denuncias (nome, autor, quando) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING").bind(nome, c.id, agora()).run();
  return r.meta.changes ? json({ ok: true }, 201) : json({ ok: true, repetida: true });
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "POST" } }); }
