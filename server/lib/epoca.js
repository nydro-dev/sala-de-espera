/* A época com amigos: a tabela de um mês, feita na altura a partir do que já se guarda (desafios do dia, duelos, partidas à mesa, corridas e
   tabuleiros enviados). Não há pontos guardados à parte, por isso não há nada para acertar. Quanto vale cada coisa está em js/logic/epoca.js. */
import "./janela.js";
import "../../js/logic/base.js";
import "../../js/logic/epoca.js";
import "../../js/logic/fuga.js";
import "../../js/logic/fuga-dia.js";
import "../../js/data/fuga-dias.js";
import { hoje, OCULTA } from "./comum.js";

export const E = globalThis.SalaLogica.epoca;
const FD = globalThis.SalaLogica.fugaDia, lista = l => l.map(x => "'" + x + "'").join(",");
const RETEM = 90; /* dias que o servidor guarda (limpar, em comum.js) */

/* Os meses que se podem ver: do primeiro até ao atual, enquanto o servidor ainda os tiver inteiros. */
export function podeVer(mes, d = hoje()) {
  const amanha = new Date(Date.parse(d + "T00:00:00Z") + 864e5).toISOString().slice(0, 7), fim = new Date(Date.parse(d + "T00:00:00Z") - RETEM * 864e5).toISOString().slice(0, 10);
  return E.MES.test(mes) && mes >= E.INICIO && mes <= amanha && mes + "-01" >= fim;
}

/* Pontos de um desafio do dia ganho, em SQL. Tudo o que aqui entra são números e nomes deste código, nunca do pedido. */
const degraus = mins => mins.map((m, i) => " WHEN pontos >= " + m + " THEN " + (10 - i)).join("");
function valorDoDia(mes) {
  const casos = Object.keys(E.DIA).filter(j => E.DIA[j]).map(j => " WHEN jogo = '" + j + "' THEN CASE" + degraus(E.DIA[j]) + " ELSE 5 END");
  /* O tempo a bater da Fuga muda todas as noites; os pontos dela são 600 000 menos os milésimos. */
  const casa = []; for (let k = 1; k <= E.dias(mes); k++) { const ds = mes + "-" + String(k).padStart(2, "0"), n = FD.numero(ds) * 3; casa.push(" WHEN '" + ds + "' THEN " + parseInt(globalThis.SALA_FUGA_DIAS.slice(n + 1, n + 3), 36) * 100); }
  const fuga = " WHEN jogo = 'fuga' THEN CASE" + E.FUGA.map((q, i) => " WHEN " + FD.LOTE + " - pontos <= " + q + " * (CASE dia" + casa.join("") + " END) THEN " + (10 - i)).join("") + " ELSE 5 END";
  return "CASE WHEN NOT ganhou THEN " + E.PERDEU + casos.join("") + fuga + " ELSE 0 END";
}
/* As melhores de cada dia, para não se subir na tabela a repetir a mesma coisa. */
const melhores = de => "SELECT conta, SUM(p) AS p, SUM(v) AS v, COUNT(*) AS n FROM (SELECT conta, p, v, ROW_NUMBER() OVER (PARTITION BY conta, dia ORDER BY p DESC) AS k FROM (" + de + ")) WHERE k <= " + E.POR_DIA + " GROUP BY conta";

export async function tabela(env, c, mes) {
  const DB = env.DB, seguinte = E.soma(mes, 1), fechada = E.fechada(mes, hoje()), ini = mes + "-01", fim = seguinte + "-01";
  /* Numa época fechada só entra quem já era amigo quando ela acabou: juntar alguém depois não muda quem ganhou. */
  const gente = "(SELECT para FROM amigos WHERE de = ?1 AND estado = 'amigo' AND quando < ?4 UNION ALL SELECT ?1)", args = [c.id, ini, fim, fechada ? fim : "9999"];
  const q = s => DB.prepare(s).bind(...args);
  const duelo = (l, s) => "SELECT " + l + " AS conta, substr(acabou, 1, 10) AS dia, CASE WHEN venceu = 0 THEN " + E.DUELO.e + " WHEN venceu = " + s + " THEN " + E.DUELO.v + " ELSE " + E.DUELO.d + " END AS p, venceu = " + s + " AS v FROM duelos WHERE " + l + " IN " + gente + " AND venceu IS NOT NULL AND acabou >= ?2 AND acabou < ?3";
  /* Na tabela "partidas", as mesas de cartas têm número positivo e as salas de corridas negativo. */
  const partida = (sinal, V) => "SELECT conta, substr(quando, 1, 10) AS dia, CASE WHEN ganhou THEN " + V.v + " ELSE " + V.d + " END AS p, ganhou AS v FROM partidas WHERE conta IN " + gente + " AND mesa " + sinal + " 0 AND quando >= ?2 AND quando < ?3";
  const [nomes, dia, duelos, mesa, corridas, outros] = await DB.batch([
    q("SELECT c.id, CASE WHEN m.nome IS NULL THEN c.alcunha ELSE '" + OCULTA + "' END AS alcunha FROM contas c LEFT JOIN moderacao m ON m.nome = c.nome WHERE c.id IN " + gente + " AND ?2 < ?3 ORDER BY c.nome"),
    q("SELECT conta, jogo, SUM(" + valorDoDia(mes) + ") AS p, SUM(ganhou) AS v, COUNT(*) AS n FROM diarios WHERE conta IN " + gente + " AND jogo IN (" + lista(Object.keys(E.DIA)) + ") AND dia >= ?2 AND dia < ?3 GROUP BY conta, jogo"),
    q(melhores(duelo("de", 1) + " UNION ALL " + duelo("para", -1))),
    q(melhores(partida(">", E.MESA))),
    q(melhores(partida("<", E.CORRIDA))),
    q("SELECT conta, COUNT(DISTINCT jogo || substr(quando, 1, 10)) AS n FROM tabuleiros WHERE conta IN " + gente + " AND jogo IN (" + lista(E.OUTROS) + ") AND quando >= ?2 AND quando < ?3 GROUP BY conta")
  ]);
  const l = nomes.results.map(r => ({ id: r.id, alcunha: r.alcunha, eu: r.id === c.id, pontos: 0, dia: {}, duelos: null, mesa: null, corridas: null, outros: null })), de = new Map(l.map(x => [x.id, x]));
  dia.results.forEach(r => { de.get(r.conta).dia[r.jogo] = [r.p, r.v, r.n]; });
  for (const [k, q] of Object.entries({ duelos, mesa, corridas })) q.results.forEach(r => { de.get(r.conta)[k] = [r.p, r.v, r.n]; });
  outros.results.forEach(r => { de.get(r.conta).outros = [r.n * E.OUTRO, r.n]; });
  l.forEach(x => { x.pontos = Object.values(x.dia).concat([x.duelos, x.mesa, x.corridas, x.outros]).reduce((s, v) => s + (v ? v[0] : 0), 0); });
  return { mes, fechada, anterior: podeVer(E.soma(mes, -1)), gente: E.lugares(l) };
}
