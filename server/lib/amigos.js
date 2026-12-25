/* Amigos e duelos na lista (Fase 9): o que as funções amigos.js, convite.js e duelos.js têm em comum.
   Tabelas: "amigos", "convites" e "duelos" (em comum.js, que as cria sozinho e as limpa).
   A amizade é por conta (id) e não por alcunha, para aguentar mudanças de alcunha; os jogos online com
   amigos que vierem a seguir (Sueca, Bisca) assentam em saoAmigos(). */
import "../../js/logic/base.js";
import "../../js/logic/fantasma.js";
import "../../js/data/rali.js";
import "../../js/logic/rali.js";
import "../../js/data/onda.js";
import "../../js/logic/onda.js";
import { diasAtras, OCULTA } from "./comum.js";

export const MAX_AMIGOS = 100, MAX_PEDIDOS = 30, PEDIDOS_DIA = 30;
export const DUELOS_PAR = 10, DUELOS_DIA = 60; /* duelos por acabar entre duas pessoas; duelos novos por conta em 24 horas */
export const DIAS_POR_JOGAR = 30;
const DIARIOS = "'concelho','palavras','sudoku','minas','soli'";

/* Jogos com duelo: nome (para os avisos), dificuldades, forma do tabuleiro (semente, semente e primeira casa, ou a palavra) e se o tempo desempata. */
const SEMENTE = /^[0-9a-z]{4}$/;
export const DUELOS = {
  sudoku: { nome: "Sudoku", modos: ["beginner", "easy", "medium", "hard", "evil"], tab: SEMENTE, tempo: true },
  minas: { nome: "Minas", modos: ["beginner", "easy", "medium", "hard", "extreme"], tab: /^[0-9a-z]{4}\.\d{1,4}$/, tempo: true },
  soli: { nome: "Solitário", modos: ["d3"], tab: SEMENTE, tempo: true },
  dobra: { nome: "Dobra", modos: ["s3", "s4", "s5"], tab: SEMENTE, tempo: false },
  cobra: { nome: "Elétrico", modos: ["lenta", "normal", "rapida", "lenta-livre", "normal-livre", "rapida-livre"], tab: SEMENTE, tempo: false },
  palavras: { nome: "Palavras", modos: ["livre", "livre4", "livre6", "livre7"], tab: /^\p{L}{4,7}$/u, tempo: true },
  rali: { nome: "Rali", modos: ["xisto", "lua", "planalto", "montado", "costa", "vinhas"], tab: SEMENTE, tempo: false },
  onda: { nome: "Onda gigante", modos: ["enseada", "laje", "cabo", "farol", "canhao"], tab: SEMENTE, tempo: false }
};

/* Resultado de um duelo: { s: pontos, t: segundos, p: progresso, w: ganhou }. É o aparelho que o diz, como nos
   duelos por link: os duelos não contam para o ranking. Aqui só se recusa o que não é um resultado. */
export function lerResultado(r) {
  if (!r || typeof r !== "object") return null;
  const n = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  return n(r.s, 1e7) && n(r.t, 86400) && n(r.p, 1e6) ? { s: r.s, t: r.t, p: r.p, w: r.w ? 1 : 0 } : null;
}

/* No Rali e na Onda gigante não se acredita no aparelho: o registo tem os comandos, e o servidor repete-os. A passagem tem de chegar
   à meta no tempo que o resultado diz (600 000 menos os milésimos, como no ranking), e a onda de dar os mesmos pontos. Nos outros jogos não há o que confirmar. */
export function confirma(jogo, modo, res, f) {
  if (jogo !== "rali" && jogo !== "onda") return true;
  if (!lerFantasma(jogo, f)) return false;
  if (jogo === "onda") {
    const S = globalThis.SalaLogica.onda; S.usa(modo); const r = S.repetir({ log: f });
    if (r.erro || !(r.pts > 0) || res.s !== r.pts) return false;
    res.t = Math.round(r.ms / 1000); res.p = 0; res.w = 1; return true;
  }
  const R = globalThis.SalaLogica.rali; R.usa(modo); const r = R.repetir({ log: f });
  if (r.erro || res.s !== 600000 - r.ms) return false;
  res.t = Math.round(r.ms / 1000); res.p = 0; res.w = 1; return true;
}
export const NAO_CONFIRMA = "O resultado não bate certo com o que se jogou. Atualiza a app e tenta outra vez.";

/* O registo de um jogo (js/logic/fantasma.js), ou null. Um registo que não presta não estraga o resultado: fica de fora. */
export const lerFantasma = (jogo, f) => globalThis.SalaLogica.fantasma.valido(jogo, f) ? f : null;
/* Guarda-se só o de quem joga primeiro, enquanto o outro não joga. */
export const poeFantasma = (env, id, conta, f) => env.DB.prepare("INSERT OR IGNORE INTO fantasmas (duelo, conta, dados) SELECT id, ?2, ?3 FROM duelos WHERE id = ?1 AND venceu IS NULL").bind(id, conta, f);
/* O do outro, a quem ainda tem a sua parte por jogar. */
export const fantasma = (env, id, conta) => env.DB.prepare("SELECT f.dados FROM fantasmas f JOIN duelos d ON d.id = f.duelo WHERE d.id = ?1 AND d.venceu IS NULL AND f.conta <> ?2 AND ((d.de = ?2 AND d.de_s IS NULL) OR (d.para = ?2 AND d.para_s IS NULL))").bind(id, conta).first("dados");

export const saoAmigos = async (env, a, b) => !!await env.DB.prepare("SELECT 1 AS x FROM amigos WHERE de = ?1 AND para = ?2 AND estado = 'amigo'").bind(a, b).first();

/* Tudo o que a janela "Amigos" mostra, num só pedido. */
export async function estado(env, c, dia) {
  const DB = env.DB, nome = "CASE WHEN m.nome IS NULL THEN c.alcunha ELSE '" + OCULTA + "' END AS alcunha, m.nome IS NOT NULL AS oculta";
  const gente = lado => " FROM amigos a JOIN contas c ON c.id = a." + lado + " LEFT JOIN moderacao m ON m.nome = c.nome ";
  const [am, di, pe, en, du, me] = await DB.batch([
    DB.prepare("SELECT c.id, " + nome + ", a.v, a.d, a.e" + gente("para") + "WHERE a.de = ?1 AND a.estado = 'amigo' ORDER BY c.nome").bind(c.id),
    DB.prepare("SELECT conta, jogo, pontos, tempo, ganhou FROM diarios WHERE dia = ?2 AND jogo IN (" + DIARIOS + ") AND conta IN (SELECT para FROM amigos WHERE de = ?1 AND estado = 'amigo' UNION ALL SELECT ?1)").bind(c.id, dia),
    DB.prepare("SELECT c.id, " + nome + gente("de") + "WHERE a.para = ?1 AND a.estado = 'pedido' ORDER BY a.quando DESC LIMIT 50").bind(c.id),
    /* Um pedido recusado continua a parecer "à espera" a quem o fez. */
    DB.prepare("SELECT c.id, " + nome + gente("para") + "WHERE a.de = ?1 AND a.estado IN ('pedido','recusado') ORDER BY a.quando DESC LIMIT 50").bind(c.id),
    DB.prepare("SELECT * FROM (SELECT *, EXISTS (SELECT 1 FROM fantasmas f WHERE f.duelo = duelos.id AND f.conta <> ?1) AS f FROM duelos WHERE (de = ?1 OR para = ?1) AND venceu IS NULL AND quando > ?2 ORDER BY id DESC LIMIT 100) UNION ALL SELECT * FROM (SELECT *, 0 AS f FROM duelos WHERE (de = ?1 OR para = ?1) AND venceu IS NOT NULL ORDER BY acabou DESC, id DESC LIMIT 30)").bind(c.id, diasAtras(DIAS_POR_JOGAR)),
    DB.prepare("SELECT t.id, t.jogo, t.n, t.fase, t.codigo, g.estado, t.dono, " + nome + " FROM mesa_gente g JOIN mesas t ON t.id = g.mesa JOIN contas c ON c.id = t.dono LEFT JOIN moderacao m ON m.nome = c.nome WHERE g.conta = ?1 AND t.mexida > ?2 ORDER BY t.id DESC LIMIT 12").bind(c.id, Date.now() - 12 * 36e5)
  ]);
  const hoje = {};
  for (const r of di.results) (hoje[r.conta] || (hoje[r.conta] = {}))[r.jogo] = { pontos: r.pontos, tempo: r.tempo, ganhou: !!r.ganhou };
  const pessoa = r => ({ id: r.id, alcunha: r.alcunha, oculta: !!r.oculta });
  return {
    eu: { id: c.id, alcunha: c.alcunha, hoje: hoje[c.id] || {} }, dia,
    amigos: am.results.map(r => ({ ...pessoa(r), v: r.v, d: r.d, e: r.e, hoje: hoje[r.id] || {} })),
    pedidos: pe.results.map(pessoa), enviados: en.results.map(pessoa),
    duelos: du.results.map(r => doMeuLado(r, c.id)),
    /* Mesas de cartas onde estou sentado, ou para onde me chamaram. */
    mesas: me.results.map(r => ({ id: r.id, jogo: r.jogo, n: r.n, aJogar: !!r.fase, codigo: "MESA-" + r.codigo, sentado: r.estado === "lugar", minha: r.dono === c.id, de: r.alcunha }))
  };
}
/* Um duelo visto por uma das duas contas: "eu" e "outro" em vez de "de" e "para". */
function doMeuLado(r, id) {
  const meu = r.de === id, res = l => r[l + "_s"] == null ? null : { s: r[l + "_s"], t: r[l + "_t"], p: r[l + "_p"], w: r[l + "_w"] };
  return {
    id: r.id, amigo: meu ? r.para : r.de, meu, jogo: r.jogo, modo: r.modo, tab: r.tab, quando: r.quando, acabou: r.acabou,
    eu: res(meu ? "de" : "para"), outro: res(meu ? "para" : "de"),
    r: r.venceu == null ? null : meu ? r.venceu : -r.venceu || 0, visto: !!r[meu ? "visto_de" : "visto_para"], f: !!r.f
  };
}

/* Guarda o resultado de uma das partes (só o primeiro conta) e, com os dois lados jogados, fecha o duelo e soma-o
   às contas entre os dois. Pode repetir-se sem contar duas vezes (a rede falha e o aparelho tenta outra vez).
   Devolve { aviso }, false (o duelo já não existe) ou uma frase com o que está mal. "aviso" diz o que há de novo para o outro, ou null:
   { para, jogo, acabou }. A quem foi desafiado não se avisa que o outro já jogou: já sabe do duelo. */
export async function jogar(env, id, conta, res, f) {
  const DB = env.DB;
  const d = await DB.prepare("SELECT de, para, jogo, modo, de_s, para_s FROM duelos WHERE id = ?1 AND (de = ?2 OR para = ?2)").bind(id, conta).first();
  if (!d) return false;
  const l = d.de === conta ? "de" : "para";
  if (d[l + "_s"] == null && !confirma(d.jogo, d.modo, res, f)) return NAO_CONFIRMA;
  const u = await DB.prepare("UPDATE duelos SET " + l + "_s = ?1, " + l + "_t = ?2, " + l + "_p = ?3, " + l + "_w = ?4 WHERE id = ?5 AND " + l + "_s IS NULL").bind(res.s, res.t, res.p, res.w, id).run();
  const r = await DB.prepare("SELECT * FROM duelos WHERE id = ?1").bind(id).first();
  if (!r) return false;
  const nada = { aviso: null }, novo = acabou => ({ aviso: { para: l === "de" ? r.para : r.de, jogo: r.jogo, acabou } }); if (r.venceu != null) return nada;
  if (r.de_s == null || r.para_s == null) { const g = u.meta.changes && lerFantasma(r.jogo, f); if (g) await poeFantasma(env, id, conta, g).run(); return u.meta.changes && l === "para" ? novo(false) : nada; }
  const v = globalThis.SalaLogica.compara({ s: r.de_s, t: r.de_t, p: r.de_p }, { s: r.para_s, t: r.para_t, p: r.para_p }, DUELOS[r.jogo].tempo);
  const soma = (a, b, x) => DB.prepare("UPDATE amigos SET v = v + ?3, d = d + ?4, e = e + ?5 WHERE de = ?1 AND para = ?2 AND EXISTS (SELECT 1 FROM duelos WHERE id = ?6 AND venceu IS NULL)").bind(a, b, x > 0 ? 1 : 0, x < 0 ? 1 : 0, x ? 0 : 1, id);
  /* Quem acaba em segundo vê logo o resultado; ao outro aparece como novidade. */
  const q = await DB.batch([soma(r.de, r.para, v), soma(r.para, r.de, -v),
    DB.prepare("UPDATE duelos SET venceu = ?1, acabou = ?2, visto_" + l + " = 1 WHERE id = ?3 AND venceu IS NULL").bind(v, new Date().toISOString().slice(0, 19).replace("T", " "), id),
    DB.prepare("DELETE FROM fantasmas WHERE duelo = ?1").bind(id)]);
  return q[2].meta.changes ? novo(true) : nada; /* os dois a entregar ao mesmo tempo: só um fecha o duelo */
}
