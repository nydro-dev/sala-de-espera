/* Duelos entre amigos, sem links nem códigos (Fase 9): o duelo aparece na lista do outro. Pede sessão.
   POST { acao, dia, ... } responde com o estado completo da janela "Amigos":
     criar { para: [ids], jogo, modo, tab, res } - o mesmo tabuleiro para um ou mais amigos; res é o meu resultado, se já o joguei
     jogar { id, res }  - o meu resultado (só o primeiro conta)
     anular { id }      - recusa ou desiste de um duelo por acabar
     visto {}           - já vi os resultados novos
   O casino, a Sueca e a Bisca não têm duelo. Os resultados são declarados pelo aparelho e não contam para o ranking. */
import { json, falha, hoje, agora, corpo, contaDoPedido, diasAtras, tabelasAmigos, SEM_SESSAO } from "../../server/lib/comum.js";
import { estado, jogar, lerResultado, saoAmigos, DUELOS, DUELOS_PAR, DUELOS_DIA, DIAS_POR_JOGAR } from "../../server/lib/amigos.js";

export async function onRequestPost({ request, env }) {
  await tabelasAmigos(env);
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const b = await corpo(request, 4000); if (!b) return falha(400, "Pedido inválido.");
  const DB = env.DB, fim = async x => json({ ...await estado(env, c, /^\d{4}-\d{2}-\d{2}$/.test(b.dia || "") ? b.dia : hoje()), ...x });

  if (b.acao === "criar") {
    const J = Object.hasOwn(DUELOS, b.jogo) ? DUELOS[b.jogo] : null, para = Array.isArray(b.para) ? [...new Set(b.para)] : [], res = b.res ? lerResultado(b.res) : null;
    if (!J || !J.modos.includes(b.modo) || typeof b.tab !== "string" || !J.tab.test(b.tab) || (b.res && !res)) return falha(400, "Este jogo não dá para um duelo.");
    if (!para.length || para.length > 10 || !para.every(Number.isInteger)) return falha(400, "Escolhe entre 1 e 10 amigos.");
    const n = await DB.prepare("SELECT COUNT(*) AS n FROM duelos WHERE de = ?1 AND quando > ?2").bind(c.id, diasAtras(1)).first("n");
    if (n + para.length > DUELOS_DIA) return falha(429, "Já criaste muitos duelos hoje. Tenta amanhã.");
    for (const id of para) {
      if (!await saoAmigos(env, c.id, id)) return falha(403, "Só podes desafiar amigos.");
      const k = await DB.prepare("SELECT COUNT(*) AS n FROM duelos WHERE ((de = ?1 AND para = ?2) OR (de = ?2 AND para = ?1)) AND venceu IS NULL AND quando > ?3").bind(c.id, id, diasAtras(DIAS_POR_JOGAR)).first("n");
      if (k >= DUELOS_PAR) return falha(409, "Já há " + DUELOS_PAR + " duelos por acabar com uma dessas pessoas. Acabem primeiro esses.");
    }
    const r = res || { s: null, t: null, p: null, w: null };
    const q = await DB.batch(para.map(id => DB.prepare("INSERT INTO duelos (de, para, jogo, modo, tab, quando, de_s, de_t, de_p, de_w) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)").bind(c.id, id, b.jogo, b.modo, b.tab, agora(), r.s, r.t, r.p, r.w)));
    return fim({ criados: q.map(x => x.meta.last_row_id) });
  }
  if (b.acao === "visto") {
    await DB.batch(["de", "para"].map(l => DB.prepare("UPDATE duelos SET visto_" + l + " = 1 WHERE " + l + " = ?1 AND venceu IS NOT NULL AND visto_" + l + " = 0").bind(c.id)));
    return fim();
  }
  if (!Number.isInteger(b.id)) return falha(400, "Pedido inválido.");
  if (b.acao === "jogar") {
    const res = lerResultado(b.res); if (!res) return falha(400, "Resultado inválido.");
    return await jogar(env, b.id, c.id, res) ? fim() : falha(404, "Este duelo já não existe: foi anulado ou passou do prazo.");
  }
  if (b.acao === "anular") { await DB.prepare("DELETE FROM duelos WHERE id = ?1 AND (de = ?2 OR para = ?2) AND venceu IS NULL").bind(b.id, c.id).run(); return fim(); }
  return falha(400, "Ação desconhecida.");
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "POST" } }); }
