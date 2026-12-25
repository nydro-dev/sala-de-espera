/* Avisos no telemóvel (server/lib/avisos.js). Pede sessão.
   GET dá a chave pública com que o aparelho se inscreve;
   POST { destino, chave, segredo, prova } liga-os neste aparelho; com "prova", chega logo um aviso, para se ver que funciona;
   DELETE desliga-os neste aparelho. */
import { json, falha, corpo, contaDoPedido, tabelasAmigos, SEM_SESSAO } from "../../server/lib/comum.js";
import { chavePublica, lerDestino, liga, desliga, manda } from "../../server/lib/avisos.js";

const quem = async (request, env) => { await tabelasAmigos(env); return contaDoPedido(request, env); };

export async function onRequestGet({ request, env }) {
  if (!await quem(request, env)) return falha(401, SEM_SESSAO);
  return json({ chave: await chavePublica(env) });
}

export async function onRequestPost({ request, env }) {
  const c = await quem(request, env); if (!c) return falha(401, SEM_SESSAO);
  const b = await corpo(request, 3000), x = await lerDestino(env, b);
  if (!x) return falha(400, "Este browser usa um serviço de avisos que a app não conhece.");
  const novo = await liga(env, c.sessao, x);
  if (novo && b.prova && !await manda(env, x, { t: "Avisos ligados", c: "É assim que ficas a saber dos teus duelos.", g: "prova" })) {
    await desliga(env, c.sessao); return falha(502, "O serviço de avisos do teu aparelho não respondeu. Tenta outra vez daqui a pouco.");
  }
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  const c = await quem(request, env); if (!c) return falha(401, SEM_SESSAO);
  await desliga(env, c.sessao);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "GET, POST, DELETE" } }); }
