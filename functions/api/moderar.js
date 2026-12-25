/* Moderação das alcunhas (Fase 10), só para o dono: moderar.html manda a chave em Authorization: Bearer <chave>.
   A chave é o segredo MODERACAO_CHAVE do projeto na Cloudflare; sem ela (ou curta demais) isto fica desligado.
   GET lista o que há para decidir; POST { acao, alcunha } decide:
     ocultar  - o ranking mostra "Alcunha oculta"; os resultados ficam e o jogador pode escolher outra alcunha
     remover  - apaga a conta e os resultados, para sempre, e bloqueia a alcunha
     ignorar  - a alcunha está bem: apaga as denúncias
     repor    - volta a mostrar uma alcunha oculta, ou deixa usar outra vez uma bloqueada */
import { json, falha, agora, corpo, chaveNome, resumo, tentativa, acertou, apagarContaSQL, tabelasAmigos } from "../../server/lib/comum.js";

const CHAVE_MIN = 24;

/* Devolve null se a chave está certa, ou a resposta de erro. Compara resumos, em tempo constante. Dez chaves erradas por hora de cada origem. */
async function recusa(request, env) {
  const certa = String(env.MODERACAO_CHAVE || "");
  if (certa.length < CHAVE_MIN) return falha(503, "A moderação não está ligada: falta o segredo MODERACAO_CHAVE (pelo menos " + CHAVE_MIN + " caracteres).");
  const n = await tentativa(request, env, "#moderar", 10, 1e9); if (n == null) return falha(429, "Demasiadas chaves erradas. Espera uma hora e tenta outra vez.");
  const m = /^Bearer\s+(\S+)$/.exec(request.headers.get("Authorization") || "");
  const a = await resumo("moderar", m ? m[1] : ""), b = await resumo("moderar", certa);
  let dif = 0; for (let i = 0; i < b.length; i++) dif |= a.charCodeAt(i) ^ b.charCodeAt(i);
  if (dif) return falha(401, "Chave errada.");
  await acertou(env, n); return null;
}

export async function onRequestGet({ request, env }) {
  const err = await recusa(request, env); if (err) return err;
  const DB = env.DB;
  const [d, o, b] = await DB.batch([
    DB.prepare("SELECT c.alcunha, COUNT(*) AS n, MAX(d.quando) AS ultima FROM denuncias d JOIN contas c ON c.nome = d.nome WHERE d.nome NOT IN (SELECT nome FROM moderacao) GROUP BY c.id ORDER BY n DESC, ultima DESC LIMIT 100"),
    DB.prepare("SELECT COALESCE(c.alcunha, m.nome) AS alcunha, c.id IS NOT NULL AS conta, m.quando FROM moderacao m LEFT JOIN contas c ON c.nome = m.nome WHERE m.estado = 'oculta' ORDER BY m.quando DESC LIMIT 200"),
    DB.prepare("SELECT nome AS alcunha, quando FROM moderacao WHERE estado = 'bloqueada' ORDER BY quando DESC LIMIT 200")
  ]);
  return json({ denunciadas: d.results, ocultas: o.results.map(x => ({ ...x, conta: !!x.conta })), bloqueadas: b.results });
}

export async function onRequestPost({ request, env }) {
  const err = await recusa(request, env); if (err) return err;
  const b = await corpo(request, 2000), nome = b && chaveNome(b.alcunha);
  if (!nome) return falha(400, "Pedido inválido.");
  const DB = env.DB;
  const marca = estado => DB.prepare("INSERT INTO moderacao (nome, estado, quando) VALUES (?1, ?2, ?3) ON CONFLICT (nome) DO UPDATE SET estado = excluded.estado, quando = excluded.quando").bind(nome, estado, agora());
  const semDenuncias = DB.prepare("DELETE FROM denuncias WHERE nome = ?1").bind(nome);
  if (b.acao === "ignorar") { await semDenuncias.run(); return json({ ok: true }); }
  if (b.acao === "repor") {
    const r = await DB.prepare("DELETE FROM moderacao WHERE nome = ?1").bind(nome).run();
    return r.meta.changes ? json({ ok: true }) : falha(404, "Essa alcunha não está oculta nem bloqueada.");
  }
  if (b.acao !== "ocultar" && b.acao !== "remover") return falha(400, "Ação desconhecida.");
  const c = await DB.prepare("SELECT id FROM contas WHERE nome = ?1").bind(nome).first();
  if (!c) return falha(404, "Não há nenhuma conta com essa alcunha.");
  await tabelasAmigos(env);
  /* Num só lote: ou fica tudo feito, ou nada. */
  await DB.batch(b.acao === "ocultar" ? [marca("oculta"), semDenuncias] : [marca("bloqueada"), ...apagarContaSQL(env, c.id)]);
  return json({ ok: true });
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "GET, POST" } }); }
