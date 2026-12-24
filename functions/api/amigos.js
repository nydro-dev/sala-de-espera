/* Amigos (Fase 9). Tudo pede sessão e responde com o estado completo da janela "Amigos" (server/lib/amigos.js).
   GET ?dia=AAAA-MM-DD; POST { acao, dia, ... }:
     pedir    { alcunha }  - pedido de amizade; se a outra pessoa já tinha pedido, ficam logo amigos
     convite  { codigo }   - aceita o convite de quem mandou o link ou o código (ficam logo amigos)
     aceitar, recusar, cancelar, remover { id }
   Uma recusa não se anuncia: a quem pediu, o pedido parece continuar à espera, e pedir outra vez não incomoda ninguém. */
import { json, falha, hoje, agora, corpo, contaDoPedido, normAlcunha, normConvite, diasAtras, tabelasAmigos, SEM_SESSAO } from "../../server/lib/comum.js";
import { estado, MAX_AMIGOS, MAX_PEDIDOS, PEDIDOS_DIA } from "../../server/lib/amigos.js";

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const CHEIO = "Já tens " + MAX_AMIGOS + " amigos, que é o máximo.", CHEIO_OUTRO = "Essa pessoa já tem o máximo de amigos.";
const poe = (DB, de, para, est) => DB.prepare("INSERT INTO amigos (de, para, estado, quando) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (de, para) DO UPDATE SET estado = excluded.estado, quando = excluded.quando WHERE amigos.estado <> excluded.estado").bind(de, para, est, agora());
const tira = (DB, de, para, est) => DB.prepare("DELETE FROM amigos WHERE de = ?1 AND para = ?2 AND estado IN (" + est + ")").bind(de, para);

export async function onRequestGet({ request, env }) {
  await tabelasAmigos(env);
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const dia = new URL(request.url).searchParams.get("dia");
  return json(await estado(env, c, DIA.test(dia || "") ? dia : hoje()));
}

export async function onRequestPost({ request, env }) {
  await tabelasAmigos(env);
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const b = await corpo(request, 2000); if (!b) return falha(400, "Pedido inválido.");
  const DB = env.DB, fim = async x => json({ ...await estado(env, c, DIA.test(b.dia || "") ? b.dia : hoje()), ...x });

  /* Ficam amigos nos dois sentidos, se ainda couberem. */
  const junta = async id => {
    const q = await DB.batch([c.id, id].map(x => DB.prepare("SELECT COUNT(*) AS n FROM amigos WHERE de = ?1 AND estado = 'amigo'").bind(x)));
    if (q[0].results[0].n >= MAX_AMIGOS) return falha(409, CHEIO);
    if (q[1].results[0].n >= MAX_AMIGOS) return falha(409, CHEIO_OUTRO);
    await DB.batch([poe(DB, c.id, id, "amigo"), poe(DB, id, c.id, "amigo")]);
    return null;
  };
  const linha = (de, para) => DB.prepare("SELECT estado FROM amigos WHERE de = ?1 AND para = ?2").bind(de, para).first("estado");

  if (b.acao === "pedir") {
    const a = normAlcunha(b.alcunha); if (a.erro) return falha(400, a.erro);
    const alvo = await DB.prepare("SELECT id, alcunha FROM contas WHERE nome = ?1").bind(a.nome).first();
    if (!alvo) return falha(404, "Não há nenhuma conta com essa alcunha.");
    if (alvo.id === c.id) return falha(400, "Essa alcunha é a tua.");
    const meu = await linha(c.id, alvo.id), dele = await linha(alvo.id, c.id);
    if (meu === "amigo") return falha(409, "Já são amigos.");
    if (dele === "pedido") { const e = await junta(alvo.id); return e || fim({ juntou: alvo.alcunha }); }
    if (meu) return fim({ pediu: alvo.alcunha }); /* já pedido, ou recusado: responde da mesma maneira */
    const [p, h] = await DB.batch([
      DB.prepare("SELECT COUNT(*) AS n FROM amigos WHERE de = ?1 AND estado IN ('pedido','recusado')").bind(c.id),
      DB.prepare("SELECT COUNT(*) AS n FROM amigos WHERE de = ?1 AND estado <> 'amigo' AND quando > ?2").bind(c.id, diasAtras(1))
    ]);
    if (p.results[0].n >= MAX_PEDIDOS || h.results[0].n >= PEDIDOS_DIA) return falha(429, "Tens muitos pedidos à espera. Cancela alguns ou tenta amanhã.");
    /* Se eu o tinha recusado ou removido, pedir agora desfaz isso. */
    await DB.batch([tira(DB, alvo.id, c.id, "'recusado','bloqueado'"), poe(DB, c.id, alvo.id, "pedido")]);
    return fim({ pediu: alvo.alcunha });
  }

  if (b.acao === "convite") {
    const cod = normConvite(b.codigo);
    const dono = cod && await DB.prepare("SELECT c.id, c.alcunha FROM convites v JOIN contas c ON c.id = v.conta WHERE v.codigo = ?1").bind(cod).first();
    if (!dono) return falha(404, "Este convite já não vale. Pede um novo a quem to mandou.");
    if (dono.id === c.id) return falha(400, "Este convite é teu: manda-o a quem queres juntar.");
    if (await linha(c.id, dono.id) === "amigo") return fim({ juntou: dono.alcunha, ja: true });
    const e = await junta(dono.id); return e || fim({ juntou: dono.alcunha });
  }

  const id = b.id; if (!Number.isInteger(id)) return falha(400, "Pedido inválido.");
  if (b.acao === "aceitar") {
    if (await linha(id, c.id) !== "pedido") return falha(404, "Esse pedido já não existe.");
    const e = await junta(id); return e || fim();
  }
  if (b.acao === "recusar") { await DB.prepare("UPDATE amigos SET estado = 'recusado' WHERE de = ?1 AND para = ?2 AND estado = 'pedido'").bind(id, c.id).run(); return fim(); }
  if (b.acao === "cancelar") {
    await DB.batch([tira(DB, c.id, id, "'pedido'"), DB.prepare("UPDATE amigos SET estado = 'bloqueado' WHERE de = ?1 AND para = ?2 AND estado = 'recusado'").bind(c.id, id)]);
    return fim();
  }
  if (b.acao === "remover") {
    if (await linha(c.id, id) !== "amigo") return falha(404, "Já não são amigos.");
    /* Deixa de haver duelos entre os dois, o meu convite muda e um pedido novo dessa pessoa não chega cá. */
    await DB.batch([
      tira(DB, c.id, id, "'amigo'"), poe(DB, id, c.id, "bloqueado"),
      DB.prepare("UPDATE amigos SET v = 0, d = 0, e = 0 WHERE de = ?1 AND para = ?2").bind(id, c.id),
      DB.prepare("DELETE FROM fantasmas WHERE duelo IN (SELECT id FROM duelos WHERE (de = ?1 AND para = ?2) OR (de = ?2 AND para = ?1))").bind(c.id, id),
      DB.prepare("DELETE FROM duelos WHERE (de = ?1 AND para = ?2) OR (de = ?2 AND para = ?1)").bind(c.id, id),
      DB.prepare("DELETE FROM convites WHERE conta = ?1").bind(c.id)
    ]);
    return fim();
  }
  return falha(400, "Ação desconhecida.");
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "GET, POST" } }); }
