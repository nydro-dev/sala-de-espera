/* A época com amigos: a tabela de um mês, com o próprio e os seus amigos. Pede sessão.
   GET ?mes=AAAA-MM (sem ele, o mês de hoje) responde { mes, fechada, anterior, gente: [{ id, alcunha, eu, pos, pontos, dia, duelos, mesa, corridas, outros }] }.
   "dia" tem [pontos, ganhos, jogados] por jogo; "duelos", "mesa" e "corridas" o mesmo, no total; "outros" [pontos, vezes]. */
import { json, falha, hoje, contaDoPedido, tabelasAmigos, SEM_SESSAO } from "../../server/lib/comum.js";
import { tabela, podeVer } from "../../server/lib/epoca.js";

export async function onRequestGet({ request, env }) {
  await tabelasAmigos(env);
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const mes = new URL(request.url).searchParams.get("mes") || hoje().slice(0, 7);
  if (!podeVer(mes)) return falha(400, "Não há tabela para esse mês.");
  return json(await tabela(env, c, mes));
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "GET" } }); }
