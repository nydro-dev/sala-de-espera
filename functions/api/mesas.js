/* Mesas de Sueca, Bisca e Dominó com amigos. As regras da partida estão em js/logic/mesa.js; guardar e mostrar, em server/lib/mesas.js.
   GET ?codigo=MESA-...  - de quem é a mesa (sem sessão, para mostrar antes de criar conta)
   GET ?id=&v=           - a mesa, logo que passe da versão v. O pedido fica à espera até cerca de 9 segundos (esperar não gasta
                           CPU), por isso as jogadas chegam em menos de um segundo com poucos pedidos; sem novidades, { igual: true }.
                           É também aqui que se dá pelo fim do tempo de quem tem a vez.
   POST { acao, ... }    - responde com a mesa atualizada:
     criar { jogo, n, para: [ids] } | entrar { codigo } ou { id } (com convite) | chamar { id, para } | rodar, comecar, dar, voltar, sair { id }
     recusar { id } | jogar { id, mao, k, carta } (k = cartas já jogadas) | frase { id, f }
   Só se chamam amigos; quem tiver o código, que o dono da mesa manda a quem quiser, também se pode sentar. */
import { json, falha, corpo, contaDoPedido, tabelasAmigos, OCULTA, SEM_SESSAO } from "../../server/lib/comum.js";
import { saoAmigos } from "../../server/lib/amigos.js";
import { M, HORAS, MESAS_DIA, MAX_ABERTAS, FRASES, FECHOU, acaso, novoCodigoMesa, normMesa, mesaPorId, mesaPorCodigo, altera, senta, levanta, fecha, paraMim } from "../../server/lib/mesas.js";

const ESPERA = 800, VOLTAS = 11, NAO = "Pedido inválido.", LUGAR = "Já não tens lugar nesta mesa.";
const pausa = ms => new Promise(r => setTimeout(r, ms));

export async function onRequestGet({ request, env }) {
  await tabelasAmigos(env); const q = new URL(request.url).searchParams, DB = env.DB;
  if (q.has("codigo")) {
    const cod = normMesa(q.get("codigo")), m = cod && await mesaPorCodigo(env, cod); if (!m) return falha(404, FECHOU);
    const nome = await DB.prepare("SELECT CASE WHEN m.nome IS NULL THEN c.alcunha ELSE '" + OCULTA + "' END AS a FROM contas c LEFT JOIN moderacao m ON m.nome = c.nome WHERE c.id = ?1").bind(m.dono).first("a");
    return json({ id: m.id, jogo: m.jogo, n: m.n, de: nome || "Alguém", gente: m.d.l.filter(s => s && s.c).length, comecou: !!m.d.d });
  }
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const id = +q.get("id"), v = +q.get("v") || 0; if (!Number.isInteger(id) || id < 1) return falha(400, NAO);
  for (let k = 0; k < VOLTAS; k++) {
    const r = await DB.prepare("SELECT versao, prazo FROM mesas WHERE id = ?1").bind(id).first(); if (!r) return falha(404, FECHOU);
    if (r.prazo && Date.now() > r.prazo) {
      /* Só quem está sentado faz andar a mesa. Se outro pedido já o fez, a alteração não se repete. */
      const x = await altera(env, id, (m, t) => M.lugarDe(m.d, c.id) < 0 ? { erro: falha(403, LUGAR) } : !m.prazo || t <= m.prazo ? { erro: null } : M.prazoPassou(m.R, m.d, t, acaso));
      if (x.erro) return x.erro;
    } else if (r.versao === v) { if (k < VOLTAS - 1) await pausa(ESPERA); continue; }
    const m = await mesaPorId(env, id), d = m && await paraMim(env, m, c.id);
    return !m ? falha(404, FECHOU) : d ? json(d) : falha(403, LUGAR);
  }
  return json({ igual: true });
}

export async function onRequestPost({ request, env }) {
  await tabelasAmigos(env);
  const c = await contaDoPedido(request, env); if (!c) return falha(401, SEM_SESSAO);
  const b = await corpo(request, 2000); if (!b) return falha(400, NAO);
  const DB = env.DB, fim = async m => json(await paraMim(env, m, c.id));
  const abertas = () => DB.prepare("SELECT COUNT(*) AS n FROM mesa_gente g JOIN mesas m ON m.id = g.mesa WHERE g.conta = ?1 AND g.estado = 'lugar' AND m.mexida > ?2").bind(c.id, Date.now() - HORAS * 36e5).first("n");
  const CHEIO = "Já tens " + MAX_ABERTAS + " mesas abertas. Sai de uma delas primeiro.";
  /* Chama amigos: a mesa aparece-lhes na lista. */
  const chama = async (id, para) => {
    if (!Array.isArray(para) || para.length > 10 || !para.every(Number.isInteger)) return falha(400, NAO);
    for (const x of new Set(para)) if (!await saoAmigos(env, c.id, x)) return falha(403, "Só podes chamar amigos.");
    if (para.length) await DB.batch([...new Set(para)].map(x => DB.prepare("INSERT INTO mesa_gente (mesa, conta, estado) VALUES (?1, ?2, 'convite') ON CONFLICT DO NOTHING").bind(id, x)));
    return null;
  };

  if (b.acao === "criar") {
    const L = Object.hasOwn(M.LUGARES, b.jogo) ? M.LUGARES[b.jogo] : null; if (!L || !L.includes(b.n)) return falha(400, NAO);
    if (await DB.prepare("SELECT COUNT(*) AS n FROM mesas WHERE dono = ?1 AND criada > ?2").bind(c.id, Date.now() - 864e5).first("n") >= MESAS_DIA) return falha(429, "Já puseste muitas mesas hoje. Tenta amanhã.");
    if (await abertas() >= MAX_ABERTAS) return falha(409, CHEIO);
    const l = Array(b.n).fill(null), t = Date.now(); l[0] = { c: c.id };
    const r = await DB.prepare("INSERT INTO mesas (codigo, jogo, n, dono, fase, dados, versao, prazo, criada, mexida) VALUES (?1, ?2, ?3, ?4, 0, ?5, 1, 0, ?6, ?6)").bind(novoCodigoMesa(), b.jogo, b.n, c.id, JSON.stringify({ l, d: null, placar: [0, 0] }), t).run(), id = r.meta.last_row_id;
    await senta(env, id, c.id); const e = await chama(id, b.para || []); if (e) { await fecha(env, id); return e; }
    return fim(await mesaPorId(env, id));
  }

  if (b.acao === "entrar") {
    const cod = b.codigo && normMesa(b.codigo), alvo = cod ? await mesaPorCodigo(env, cod) : Number.isInteger(b.id) ? await mesaPorId(env, b.id) : null; if (!alvo) return falha(404, FECHOU);
    if (M.lugarDe(alvo.d, c.id) >= 0) return fim(alvo);
    if (!cod && !await DB.prepare("SELECT 1 AS x FROM mesa_gente WHERE mesa = ?1 AND conta = ?2").bind(alvo.id, c.id).first()) return falha(403, "Não tens convite para esta mesa.");
    if (await abertas() >= MAX_ABERTAS) return falha(409, CHEIO);
    const x = await altera(env, alvo.id, (m, t) => {
      const l = m.d.l; if (M.lugarDe(m.d, c.id) >= 0) return { erro: null };
      /* Quem saiu só volta ao lugar que tinha: já viu aquelas cartas. Quem chega de novo ocupa um lugar livre, ou o de uma personagem. */
      let i = l.findIndex(s => s && s.ex === c.id); if (i < 0) i = l.findIndex(s => !s); if (i < 0) i = l.findIndex(s => s.b && !s.ex); if (i < 0) i = l.findIndex(s => s.b);
      if (i < 0) return { erro: falha(409, "Esta mesa já está completa.") };
      l[i] = { c: c.id }; return !m.d.d ? 0 : M.presentes(m.d).length === 1 || (!m.d.fim && M.vezDe(m.R, m.d) === i) || !m.prazo ? M.avanca(m.R, m.d, t, acaso) : m.prazo;
    });
    if (x.erro) return x.erro; await senta(env, alvo.id, c.id); return fim(x.m || await mesaPorId(env, alvo.id));
  }

  const id = b.id; if (!Number.isInteger(id)) return falha(400, NAO);
  if (b.acao === "recusar") { await DB.prepare("DELETE FROM mesa_gente WHERE mesa = ?1 AND conta = ?2 AND estado = 'convite'").bind(id, c.id).run(); return json({ ok: true }); }

  /* Daqui para baixo, só para quem está sentado. */
  const muda = async f => { const x = await altera(env, id, (m, t) => { const p = M.lugarDe(m.d, c.id); return p < 0 ? { erro: falha(403, LUGAR) } : f(m, p, t); }); return x.erro ? x.erro : x.m ? fim(x.m) : fim(await mesaPorId(env, id)); };
  const dono = m => m.dono === c.id ? null : { erro: falha(403, "Só quem pôs a mesa pode fazer isso.") };

  if (b.acao === "chamar") {
    const m = await mesaPorId(env, id); if (!m) return falha(404, FECHOU); if (M.lugarDe(m.d, c.id) < 0) return falha(403, LUGAR);
    return await chama(id, b.para) || fim(m);
  }
  /* Troca os pares: quem pôs a mesa fica, os outros avançam um lugar. */
  if (b.acao === "rodar") return muda(m => { const l = m.d.l, e = dono(m); if (e) return e; if (m.d.d) return { erro: falha(409, "O jogo já começou.") }; const i = M.lugarDe(m.d, c.id), o = l.map((_, k) => k).filter(k => k !== i), v = o.map(k => l[k]); o.forEach((k, q) => { l[k] = v[(q + v.length - 1) % v.length]; }); return 0; });
  if (b.acao === "comecar") return muda((m, p, t) => { const e = dono(m); if (e) return e; if (m.d.d) return { erro: null }; M.preenche(m.d); return M.daMao(m.R, m.d, t, acaso); });
  if (b.acao === "jogar") return muda((m, p, t) => {
    const d = m.d; if (!d.d || d.fim || b.mao !== d.mao || b.k !== d.d.saidas.length) return { erro: falha(409, "Essa jogada já passou.") };
    const j = M.refaz(m.R, d.d.ini, d.d.saidas); if (m.R.vez(j) !== p) return { erro: falha(409, "Não é a tua vez.") };
    if (!M.jogadas(m.R, j).includes(b.carta)) return { erro: falha(422, d.d.ini.linha ? "Essa pedra não se pode jogar agora." : "Essa carta não se pode jogar agora.") };
    d.d.saidas.push(b.carta); delete d.l[p].a; return M.avanca(m.R, d, t, acaso);
  });
  /* Outra mão: dá-se quando todos os presentes a pedirem, ou ao fim do prazo. */
  if (b.acao === "dar") return muda((m, p, t) => {
    const d = m.d; if (!d.d || !d.fim || b.mao !== d.mao) return { erro: null }; delete d.l[p].a; if (!d.prontos.includes(c.id)) d.prontos.push(c.id);
    return M.presentes(d).every(s => d.prontos.includes(s.c)) ? M.daMao(m.R, d, t, acaso) : Math.min(m.prazo || Infinity, t + 20000);
  });
  if (b.acao === "voltar") return muda((m, p, t) => { if (!m.d.l[p].a) return { erro: null }; delete m.d.l[p].a; return m.d.d ? m.prazo && (m.d.fim || M.vezDe(m.R, m.d) !== p) ? m.prazo : M.avanca(m.R, m.d, t, acaso) : 0; });
  if (b.acao === "frase") return muda((m, p, t) => {
    if (!Number.isInteger(b.f) || b.f < 0 || b.f >= FRASES) return { erro: falha(400, NAO) };
    const f = m.d.fala; if (f && f.p === p && t - f.t < 2500) return { erro: null }; m.d.fala = { p, f: b.f, k: (f ? f.k : 0) + 1, t }; return m.prazo;
  });
  if (b.acao === "sair") {
    let vazia = false;
    const x = await altera(env, id, (m, t) => {
      const d = m.d, p = M.lugarDe(d, c.id); if (p < 0) return { erro: null };
      const daVez = d.d && !d.fim && M.vezDe(m.R, d) === p; d.l[p] = d.d ? M.bot(d, c.id) : null;
      const g = d.l.filter(s => s && s.c); if (!g.length) { vazia = true; return 0; }
      if (m.dono === c.id) m.dono = (g.find(s => !s.a) || g[0]).c; if (d.prontos) d.prontos = d.prontos.filter(q => q !== c.id);
      if (!d.d) return 0; if (d.fim && d.prontos.length && M.presentes(d).every(s => d.prontos.includes(s.c))) return M.daMao(m.R, d, t, acaso);
      return daVez ? M.avanca(m.R, d, t, acaso) : M.presentes(d).length ? m.prazo : 0;
    });
    if (x.erro) return x.erro; await levanta(env, id, c.id); if (vazia) await fecha(env, id); return json({ ok: true });
  }
  return falha(400, "Ação desconhecida.");
}

export function onRequest() { return new Response(null, { status: 405, headers: { Allow: "GET, POST" } }); }
