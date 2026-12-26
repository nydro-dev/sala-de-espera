/* Conta do ranking online (Fase 8; alcunha + palavra-passe desde a Fase 8.1), sem email.
   POST cria (pede a confirmação de 13 anos ou mais) e devolve a sessão e o código de reserva, que só aparece
   esta vez; GET diz que conta é; PATCH muda a alcunha; DELETE apaga a conta e tudo o que tem (pede a palavra-passe). */
import { json, falha, hoje, corpo, novoCodigo, resumo, resumoSenha, iteracoes, validaSenha, novaSessao, contaDoPedido, tabelasAmigos, alcunhaNova, podeCriarConta, conferirComLimite, apagarConta, moderada, PROIBIDA, SEM_SESSAO } from "../../server/lib/comum.js";

const MAX_POR_DIA = 1000; /* contas novas por dia, no total: protege a quota gratuita de escritas e o CPU */
const OCUPADA = "Essa alcunha já tem dono. Escolhe outra.";

export async function onRequestPost({ request, env }) {
  const b = await corpo(request, 2000);
  if (!b) return falha(400, "Pedido inválido.");
  if (b.idade !== true) return falha(400, "O ranking online é para quem tem 13 anos ou mais.");
  const a = alcunhaNova(b.alcunha); if (a.erro) return falha(400, a.erro);
  if (await moderada(env, a.nome)) return falha(400, PROIBIDA);
  const e = validaSenha(b.senha, a.alcunha); if (e) return falha(400, e);
  const DB = env.DB;
  const q = await DB.batch([
    DB.prepare("SELECT COUNT(*) AS n FROM contas WHERE criada = ?1").bind(hoje()),
    DB.prepare("SELECT 1 AS x FROM contas WHERE nome = ?1").bind(a.nome)
  ]);
  if (q[0].results[0].n >= MAX_POR_DIA) return falha(429, "Hoje já foram criadas muitas contas. Tenta amanhã.");
  if (q[1].results.length) return falha(409, OCUPADA);
  if (!await podeCriarConta(request, env)) return falha(429, "Já foram criadas muitas contas a partir desta ligação. Tenta daqui a uma hora.");
  const reserva = novoCodigo(); await tabelasAmigos(env);
  const [, r] = await DB.batch([ /* o número da conta: um a mais do que o último que se deu, mesmo que essa conta já não exista */
    DB.prepare("INSERT INTO numeros (nome, n) SELECT 'conta', 1 + COALESCE(MAX(id), 0) FROM contas WHERE true ON CONFLICT (nome) DO UPDATE SET n = MAX(n + 1, excluded.n)"),
    DB.prepare("INSERT INTO contas (id, nome, alcunha, senha, reserva, criada, visto) SELECT n, ?1, ?2, ?3, ?4, ?5, ?5 FROM numeros WHERE nome = 'conta' ON CONFLICT (nome) DO NOTHING RETURNING id")
      .bind(a.nome, a.alcunha, await resumoSenha(b.senha, iteracoes(env)), await resumo("reserva", reserva.replace(/-/g, "")), hoje())
  ]);
  if (!r.results.length) return falha(409, OCUPADA); /* criada por outra pessoa entretanto */
  const sessao = await novaSessao(env, r.results[0].id);
  return json({ sessao, alcunha: a.alcunha, reserva }, 201);
}

export async function onRequestGet({ request, env }) {
  const c = await contaDoPedido(request, env);
  return c ? json({ alcunha: c.alcunha, criada: c.criada, reserva: !!c.reserva, oculta: !!c.oculta }) : falha(401, SEM_SESSAO);
}

export async function onRequestPatch({ request, env }) {
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const b = await corpo(request, 2000); if (!b) return falha(400, "Pedido inválido.");
  const a = alcunhaNova(b.alcunha); if (a.erro) return falha(400, a.erro);
  if (await moderada(env, a.nome)) return falha(400, PROIBIDA);
  const r = await env.DB.prepare("UPDATE contas SET alcunha = ?1, nome = ?2 WHERE id = ?3 AND NOT EXISTS (SELECT 1 FROM contas WHERE nome = ?2 AND id <> ?3)").bind(a.alcunha, a.nome, c.id).run();
  if (!r.meta.changes) return falha(409, OCUPADA);
  return json({ alcunha: a.alcunha });
}

export async function onRequestDelete({ request, env }) {
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const b = await corpo(request, 2000); if (!b) return falha(400, "Pedido inválido.");
  const conta = await env.DB.prepare("SELECT id, nome, senha FROM contas WHERE id = ?1").bind(c.id).first();
  const err = await conferirComLimite(request, env, conta, b.senha); if (err) return err;
  await apagarConta(env, c.id);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "GET, POST, PATCH, DELETE" } }); }
