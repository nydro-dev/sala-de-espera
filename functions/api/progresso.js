/* O progresso na conta (js/progresso.js): uma cópia por conta, que os aparelhos juntam entre si. O servidor não a lê, só confere a forma.
   GET devolve a versão e os dados (sem os dados, se ?v= já for essa e ?id= for desta conta: as versões de contas diferentes têm os mesmos números); PUT escreve por cima da versão que se leu, ou responde 409 se
   outro aparelho chegou primeiro; DELETE apaga a cópia e deixa a conta marcada, para nenhum aparelho a voltar a enviar sem se pedir. */
import { json, falha, corpo, resumo, agora, contaDoPedido, tabelasAmigos, SEM_SESSAO } from "../../server/lib/comum.js";

const MAX = 400000, FORMA = /^SDE1\.[zj]\.[0-9a-z]{1,8}\.[A-Za-z0-9_-]+$/;
const BASE_MAX = 380e6; /* o plano gratuito dá 500 MB: perto disso não entram cópias novas, para o resto da app não parar */
const idDe = async c => (await resumo("progresso", c.id)).slice(0, 12);

export async function onRequestGet({ request, env }) {
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  await tabelasAmigos(env);
  const q = new URL(request.url).searchParams, id = await idDe(c), tem = q.get("id") === id && +q.get("v") || 0;
  const p = await env.DB.prepare("SELECT v, desligado, CASE WHEN v = ?2 THEN NULL ELSE dados END AS dados FROM progresso WHERE conta = ?1").bind(c.id, tem).first();
  if (!p) return json({ id, v: 0 });
  return json(p.desligado ? { id, v: p.v, desligado: true } : p.dados ? { id, v: p.v, dados: p.dados } : { id, v: p.v });
}

export async function onRequestPut({ request, env }) {
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const b = await corpo(request, MAX + 1000); if (!b || typeof b !== "object") return falha(400, "Pedido inválido.");
  await tabelasAmigos(env);
  const DB = env.DB;
  if (b.ligar === true) { await DB.prepare("UPDATE progresso SET desligado = 0 WHERE conta = ?1").bind(c.id).run(); return json({ ok: true }); }
  if (!Number.isInteger(b.v) || b.v < 0 || typeof b.dados !== "string" || b.dados.length > MAX || !FORMA.test(b.dados)) return falha(400, "Pedido inválido.");
  let r;
  if (b.v) r = await DB.prepare("UPDATE progresso SET dados = ?1, v = v + 1, quando = ?2 WHERE conta = ?3 AND v = ?4 AND desligado = 0").bind(b.dados, agora(), c.id, b.v).run();
  else {
    const q = await DB.prepare("SELECT 1 AS x FROM progresso WHERE conta = ?1").bind(c.id).run();
    if (!q.results.length && q.meta.size_after > BASE_MAX) return falha(503, "O servidor está cheio. O progresso continua guardado neste aparelho.");
    r = await DB.prepare("INSERT INTO progresso (conta, v, dados, quando) VALUES (?1, 1, ?2, ?3) ON CONFLICT (conta) DO NOTHING").bind(c.id, b.dados, agora()).run();
  }
  return r.meta.changes ? json({ v: b.v + 1 }) : falha(409, "Outro aparelho guardou primeiro.");
}

export async function onRequestDelete({ request, env }) {
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  await tabelasAmigos(env);
  await env.DB.prepare("INSERT INTO progresso (conta, v, dados, quando, desligado) VALUES (?1, 1, '', ?2, 1) ON CONFLICT (conta) DO UPDATE SET v = v + 1, dados = '', quando = ?2, desligado = 1").bind(c.id, agora()).run();
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "GET, PUT, DELETE" } }); }
