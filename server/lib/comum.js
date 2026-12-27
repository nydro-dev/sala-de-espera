/* Peças comuns das funções do ranking online (Fase 8, contas da Fase 8.1): respostas, contas, sessões e limpeza. */

export const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});
export const falha = (status, erro) => json({ erro }, status);
export const hoje = () => new Date().toISOString().slice(0, 10);
export const agora = (t = Date.now()) => new Date(t).toISOString().slice(0, 19).replace("T", " ");

/* Lê o corpo JSON com um limite de tamanho (os registos de jogadas mais longos andam pelas dezenas de KB). */
export async function corpo(request, max = 300000) {
  const n = +request.headers.get("Content-Length");
  if (n > max) return null;
  try { const t = await request.text(); return t.length > max ? null : JSON.parse(t); } catch (e) { return null; }
}

export const diasAtras = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 19).replace("T", " ");
export const OCULTA = "Alcunha oculta";

/* ---------- Amigos, duelos e mesas (Fase 9): tabelas ----------
   Criam-se sozinhas da primeira vez que são precisas (só se não existirem; não mexe em mais nada). */
const TABELAS_AMIGOS = [
  /* de -> para. estado: pedido | recusado (quem pediu continua a vê-lo à espera) | bloqueado (removido: não pode voltar a pedir)
     | amigo (uma linha em cada sentido, com as vitórias, derrotas e empates de "de" contra "para"). */
  "CREATE TABLE IF NOT EXISTS amigos (de INTEGER NOT NULL, para INTEGER NOT NULL, estado TEXT NOT NULL, quando TEXT NOT NULL, v INTEGER NOT NULL DEFAULT 0, d INTEGER NOT NULL DEFAULT 0, e INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (de, para))",
  "CREATE INDEX IF NOT EXISTS amigos_para ON amigos (para, estado)",
  "CREATE TABLE IF NOT EXISTS convites (conta INTEGER PRIMARY KEY, codigo TEXT NOT NULL UNIQUE, criado TEXT NOT NULL)",
  /* Um tabuleiro para duas pessoas. Resultado de cada lado: s pontos, t segundos, p progresso, w ganhou (NULL = por jogar).
     venceu: 1 = de, -1 = para, 0 = empate, NULL = por acabar. */
  "CREATE TABLE IF NOT EXISTS duelos (id INTEGER PRIMARY KEY AUTOINCREMENT, de INTEGER NOT NULL, para INTEGER NOT NULL, jogo TEXT NOT NULL, modo TEXT NOT NULL, tab TEXT NOT NULL, quando TEXT NOT NULL, de_s INTEGER, de_t INTEGER, de_p INTEGER, de_w INTEGER, para_s INTEGER, para_t INTEGER, para_p INTEGER, para_w INTEGER, venceu INTEGER, acabou TEXT, visto_de INTEGER NOT NULL DEFAULT 0, visto_para INTEGER NOT NULL DEFAULT 0)",
  "CREATE INDEX IF NOT EXISTS duelos_de ON duelos (de, quando)",
  "CREATE INDEX IF NOT EXISTS duelos_para ON duelos (para, quando)",
  /* O jogo de quem jogou primeiro, para o outro o ver a jogar ao mesmo tempo (js/logic/fantasma.js). Sai quando o duelo acaba. */
  "CREATE TABLE IF NOT EXISTS fantasmas (duelo INTEGER PRIMARY KEY, conta INTEGER NOT NULL, dados TEXT NOT NULL)",
  /* Mesas de Sueca, Bisca e Dominó (server/lib/mesas.js). fase: 0 à espera, 1 a jogar; dados: os lugares e a mão em curso (JSON);
     prazo, criada e mexida em ms; versao sobe a cada alteração. Uma mesa parada há 12 horas já não abre e é apagada. */
  "CREATE TABLE IF NOT EXISTS mesas (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT NOT NULL UNIQUE, jogo TEXT NOT NULL, n INTEGER NOT NULL, dono INTEGER NOT NULL, fase INTEGER NOT NULL, dados TEXT NOT NULL, versao INTEGER NOT NULL, prazo INTEGER NOT NULL, criada INTEGER NOT NULL, mexida INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS mesas_dono ON mesas (dono, criada)",
  /* estado: convite | lugar. */
  "CREATE TABLE IF NOT EXISTS mesa_gente (mesa INTEGER NOT NULL, conta INTEGER NOT NULL, estado TEXT NOT NULL, PRIMARY KEY (mesa, conta))",
  "CREATE INDEX IF NOT EXISTS mesa_gente_conta ON mesa_gente (conta)",
  /* Quantas salas de corridas (functions/api/corrida.js) cada conta abriu no dia. As salas em si não estão aqui: vivem em corridas/ e apagam-se sozinhas. */
  "CREATE TABLE IF NOT EXISTS corridas (conta INTEGER NOT NULL, dia TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (conta, dia))",
  /* O progresso de cada conta (functions/api/progresso.js): dados no formato do código de js/backup.js; v sobe a cada escrita. */
  "CREATE TABLE IF NOT EXISTS progresso (conta INTEGER PRIMARY KEY, v INTEGER NOT NULL, dados TEXT NOT NULL, quando TEXT NOT NULL, desligado INTEGER NOT NULL DEFAULT 0)",
  /* Partidas acabadas à mesa com outra pessoa, para a época do mês (server/lib/epoca.js): quem jogou, quando e se ganhou. As corridas de Bólide com amigos também cá estão:
     mesa é o código da sala em número negativo, e mao a corrida (functions/api/corrida.js). */
  "CREATE TABLE IF NOT EXISTS partidas (conta INTEGER NOT NULL, mesa INTEGER NOT NULL, mao INTEGER NOT NULL, quando TEXT NOT NULL, ganhou INTEGER NOT NULL, PRIMARY KEY (conta, mesa, mao))",
  /* O último número dado a uma conta (nome: "conta"). O de uma conta apagada não se volta a dar: as salas de corridas, que não estão nesta base, ainda se lembram dele umas horas. */
  "CREATE TABLE IF NOT EXISTS numeros (nome TEXT PRIMARY KEY, n INTEGER NOT NULL)",
  /* Avisos no telemóvel (server/lib/avisos.js), um por sessão. Saem com ela, seja qual for a maneira como acaba (sair, mudar a palavra-passe, apagar a conta). */
  "CREATE TABLE IF NOT EXISTS avisos (sessao TEXT PRIMARY KEY REFERENCES sessoes (chave) ON DELETE CASCADE, destino TEXT NOT NULL UNIQUE, chave TEXT NOT NULL, segredo TEXT NOT NULL, quando TEXT NOT NULL)",
  /* A chave que assina os avisos (id "servidor") e a assinatura em uso em cada serviço, até quando vale (segundos). */
  "CREATE TABLE IF NOT EXISTS avisos_chaves (id TEXT PRIMARY KEY, valor TEXT NOT NULL, ate INTEGER NOT NULL)"
];
let prontas = false;
export async function tabelasAmigos(env) {
  if (prontas) return;
  await env.DB.batch(TABELAS_AMIGOS.map(s => env.DB.prepare(s)));
  prontas = true;
}

/* ---------- Códigos ao acaso e resumos ----------
   Códigos de reserva: 16 caracteres em Crockford base32 (80 bits ao acaso), em grupos de 4, dados uma vez.
   Sessões: 32 bytes ao acaso em base64url. O servidor guarda só o SHA-256 de uns e de outros. */
const CROCK = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export function novoCodigo() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  let s = ""; for (let i = 0; i < 16; i++) s += CROCK[b[i] & 31];
  return s.match(/.{4}/g).join("-");
}
/* Aceita minúsculas, espaços e hífenes à vontade; I e L contam como 1, O como 0 (como nos códigos de duelo). */
export function normCodigo(c) {
  const s = String(c || "").toUpperCase().replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
  return /^[0-9A-HJKMNP-TV-Z]{16}$/.test(s) ? s : null;
}
/* Código de convite: 10 caracteres, com ou sem "AMI-" à frente. */
export function normConvite(c) {
  const s = String(c || "").toUpperCase().replace(/^\s*AMI[\s-]*/, "").replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
  return /^[0-9A-HJKMNP-TV-Z]{10}$/.test(s) ? s : null;
}
const hex = buf => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, "0")).join("");
export async function resumo(tipo, valor) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sala-de-espera:" + tipo + ":" + valor)));
}
function novoToken() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/* ---------- Palavras-passe (Fase 8.1) ----------
   PBKDF2-SHA256 com sal de 16 bytes, pela WebCrypto (sem bibliotecas). O número de iterações fica guardado
   com cada resumo, por isso pode subir mais tarde: quem entrar com um resumo mais fraco é atualizado.
   O plano gratuito dá ~10 ms de CPU por pedido e a Cloudflare aceita até 100 000 iterações; o valor em uso
   vem de PBKDF2_ITER (wrangler.toml), escolhido medindo no ar. */
const ITER_PADRAO = 60000, ITER_MAX = 100000;
export const iteracoes = env => Math.min(ITER_MAX, Math.max(10000, +(env && env.PBKDF2_ITER) || ITER_PADRAO));
async function pbkdf2(senha, sal, iter) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iter }, k, 256));
}
const deHex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
export async function resumoSenha(senha, iter) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return "pbkdf2-sha256$" + iter + "$" + hex(sal) + "$" + hex(await pbkdf2(senha, sal, iter));
}
/* { ok, fraco }: fraco = o resumo guardado tem menos iterações do que as de agora (atualizar). */
export async function confereSenha(senha, guardado, iterAgora) {
  const p = String(guardado || "").split("$");
  if (p.length !== 4 || p[0] !== "pbkdf2-sha256") return { ok: false };
  const iter = +p[1], esperado = deHex(p[3]), obtido = await pbkdf2(senha, deHex(p[2]), iter);
  let dif = esperado.length ^ obtido.length;
  for (let i = 0; i < esperado.length; i++) dif |= esperado[i] ^ obtido[i];
  return { ok: dif === 0, fraco: iter < iterAgora };
}
export function validaSenha(senha, alcunha) {
  const s = String(senha || "");
  if (s.length < 8) return "A palavra-passe tem de ter pelo menos 8 caracteres.";
  if (s.length > 128) return "A palavra-passe é demasiado longa (máximo 128 caracteres).";
  if (alcunha && chaveNome(s) === chaveNome(alcunha)) return "A palavra-passe não pode ser a alcunha.";
  return null;
}

/* ---------- Limite de tentativas (palavra-passe, código de reserva, chave de moderação e contas novas) ----------
   Por alcunha e origem, para os erros de uma pessoa não fecharem a conta a outra, com um teto por alcunha para o total.
   A origem não é o endereço IP: é só um de 4096 grupos, tirado do resumo do endereço, e não dá para voltar atrás.
   A tentativa fica registada antes de se conferir seja o que for, num só comando, e sai se estiver certa. As que já têm uma hora saem aqui. */
const POR_ORIGEM = 10, POR_ALCUNHA = 50;
const umaHoraAtras = () => new Date(Date.now() - 36e5).toISOString().slice(0, 19).replace("T", " ");
async function origem(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "";
  /* Em IPv6 conta a rede (os primeiros 64 bits): cada casa tem milhões de endereços. */
  let rede = ip;
  if (ip.includes(":")) { const [a, b = ""] = ip.split("::"), x = a.split(":").filter(Boolean), y = b.split(":").filter(Boolean); rede = (ip.includes("::") ? [...x, ...Array(Math.max(0, 8 - x.length - y.length)).fill("0"), ...y] : x).slice(0, 4).map(h => parseInt(h, 16).toString(16)).join(":"); }
  return (await resumo("origem", rede)).slice(0, 3);
}
/* Devolve o número da tentativa, para a apagar se estiver certa, ou null se já houve demasiadas. "nome" é uma alcunha (contas.nome) ou, com #, outra coisa a limitar. */
export async function tentativa(request, env, nome, porOrigem = POR_ORIGEM, total = POR_ALCUNHA) {
  const [, r] = await env.DB.batch([env.DB.prepare("DELETE FROM tentativas WHERE quando < ?1").bind(umaHoraAtras()), env.DB.prepare("INSERT INTO tentativas (nome, quando) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM tentativas WHERE nome = ?1 AND quando > ?3) < ?6" +
    " AND (SELECT COUNT(*) FROM tentativas WHERE nome >= ?4 AND nome < ?5 AND quando > ?3) < ?7")
    .bind(nome + "|" + await origem(request), agora(), umaHoraAtras(), nome + "|", nome + "}", porOrigem, total)]);
  return r.meta.changes ? r.meta.last_row_id : null;
}
/* Contas novas: até 20 por hora de cada origem, para ninguém gastar sozinho as contas do dia. No próprio computador (testes) não há limite;
   no ar, este cabeçalho é a Cloudflare que o escreve, e quem pede não o consegue mudar. */
export async function podeCriarConta(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "";
  return !ip || ip === "127.0.0.1" || ip === "::1" || await tentativa(request, env, "#conta", 20, 1e9) != null;
}
export const acertou = (env, n) => env.DB.prepare("DELETE FROM tentativas WHERE rowid = ?1").bind(n).run();
export const BLOQUEADO = "Demasiadas tentativas falhadas para esta alcunha. Espera uma hora e tenta outra vez.";

/* ---------- Sessões ----------
   Um token por aparelho (cabeçalho Authorization: Bearer <token>). Expira ao fim de 12 meses sem uso e
   renova-se com o uso; a data de uso só se escreve uma vez por dia, para poupar escritas. */
const SESSAO_DIAS = 365;
export async function novaSessao(env, conta) {
  const t = novoToken();
  await env.DB.prepare("INSERT INTO sessoes (chave, conta, criada, usada) VALUES (?1, ?2, ?3, ?3)").bind(await resumo("sessao", t), conta, hoje()).run();
  return t;
}
export const fimDaSessao = () => new Date(Date.now() - SESSAO_DIAS * 864e5).toISOString().slice(0, 10);
export function tokenDoPedido(request) {
  const m = /^Bearer\s+([A-Za-z0-9_-]{43})$/.exec(request.headers.get("Authorization") || "");
  return m ? m[1] : null;
}
/* Conta de quem fez o pedido, ou null. Marca o dia de atividade da conta e da sessão. */
export async function contaDoPedido(request, env) {
  const t = tokenDoPedido(request); if (!t) return null;
  const chave = await resumo("sessao", t);
  const row = await env.DB.prepare("SELECT c.id, c.alcunha, c.criada, c.visto, c.reserva IS NOT NULL AS reserva, EXISTS (SELECT 1 FROM moderacao m WHERE m.nome = c.nome) AS oculta, s.chave AS sessao, s.usada FROM sessoes s JOIN contas c ON c.id = s.conta WHERE s.chave = ?1").bind(chave).first();
  if (!row || row.usada < fimDaSessao()) return null;
  const d = hoje();
  if (row.usada !== d || row.visto !== d) await env.DB.batch([
    env.DB.prepare("UPDATE sessoes SET usada = ?1 WHERE chave = ?2").bind(d, chave),
    env.DB.prepare("UPDATE contas SET visto = ?1 WHERE id = ?2").bind(d, row.id)
  ]);
  return row;
}
export const SEM_SESSAO = "A sessão terminou. Entra outra vez com a alcunha e a palavra-passe.";

/* ---------- Alcunhas ----------
   2 a 16 caracteres: letras (com acentos), números, espaço, ponto, hífen, sublinhado e apóstrofo.
   Um filtro simples recusa palavrões e insultos comuns; não substitui a moderação (Fase 10):
   denúncias em functions/api/denuncia.js, decisões do dono em functions/api/moderar.js. */
/* Palavras inteiras proibidas, começos de palavra proibidos e sequências proibidas mesmo com espaços pelo meio. */
const EXATAS = ["puta", "putas", "cona", "conas", "fdp", "pqp", "crlh", "foda", "fodas", "fode", "nazi", "admin", "cu"];
const COMECOS = ["caralh", "fodase", "foder", "fodid", "merda", "cabrao", "cabroe", "paneleir", "maricas", "boiola", "piroca", "hitler", "salazar", "retardad", "moderador", "administrador"];
const JUNTAS = ["caralh", "merda", "cabrao", "paneleir", "maricas", "boiola", "piroca", "hitler", "retardad", "saladeespera", "moderador", "alcunhaoculta"];
/* Chave da alcunha para ser única: sem maiúsculas, acentos, espaços nem pontuação ("Rui Pedro" = "rui.pedro" = "RUIPEDRO"). */
export function chaveNome(a) {
  return String(a || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
export const PROIBIDA = "Essa alcunha não pode ser usada. Escolhe outra.";
/* Alcunha ocultada ou bloqueada pelo dono: não se pode voltar a escolher. */
export const moderada = (env, nome) => env.DB.prepare("SELECT 1 AS x FROM moderacao WHERE nome = ?1").bind(nome).first();
export function normAlcunha(a) {
  const s = String(a || "").normalize("NFC").replace(/\s+/g, " ").trim();
  if (s.length < 2 || s.length > 16) return { erro: "A alcunha tem de ter entre 2 e 16 caracteres." };
  if (!/^[\p{L}\p{N} ._'-]+$/u.test(s)) return { erro: "Usa só letras, números, espaços, pontos e hífenes." };
  const k = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[._'-]/g, " ").replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a");
  const pal = k.split(" ").filter(Boolean), junto = pal.join("");
  if (pal.some(w => EXATAS.includes(w) || COMECOS.some(r => w.startsWith(r))) || JUNTAS.some(r => junto.includes(r))) return { erro: PROIBIDA };
  return { alcunha: s, nome: chaveNome(s) };
}
/* Ao escolher uma alcunha (não ao entrar, para as que já existem continuarem a servir): só letras latinas, sem as invisíveis nem as
   de outros alfabetos que se confundem com estas, e com pelo menos duas letras ou números, senão ninguém a consegue denunciar. */
export function alcunhaNova(a) {
  const r = normAlcunha(a); if (r.erro) return r;
  if (!/^[A-Za-z0-9À-ÖØ-öø-ſ ._'-]+$/.test(r.alcunha)) return { erro: "Usa só letras do nosso alfabeto, números, espaços, pontos e hífenes." };
  return r.nome.length < 2 ? { erro: "A alcunha tem de ter pelo menos duas letras ou números." } : r;
}

/* ---------- Limpeza (prazos de apagamento, ver privacidade.html) ----------
   Desafios do dia, tabuleiros enviados, denúncias, pedidos de amizade, duelos e partidas à mesa acabados: 90 dias. Duelos por acabar: 30 dias. Mesas de cartas: 12 horas paradas. Contas sem atividade há 12 meses: apagadas com tudo.
   Corre de vez em quando, a reboque de um envio de resultado (não há tarefas agendadas no plano gratuito). */
export async function limpar(env) {
  const DB = env.DB, d90 = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10), d365 = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const velhas = "SELECT id FROM contas WHERE visto < ?1";
  await tabelasAmigos(env);
  await DB.batch([
    DB.prepare("DELETE FROM mesas WHERE mexida < ?1").bind(Date.now() - 12 * 36e5),
    DB.prepare("DELETE FROM mesa_gente WHERE mesa NOT IN (SELECT id FROM mesas)"),
    DB.prepare("DELETE FROM corridas WHERE dia < ?1").bind(hoje()),
    DB.prepare("DELETE FROM duelos WHERE quando < ?1 OR (venceu IS NULL AND quando < ?2)").bind(d90, diasAtras(30)),
    DB.prepare("DELETE FROM fantasmas WHERE duelo NOT IN (SELECT id FROM duelos WHERE venceu IS NULL)"),
    DB.prepare("DELETE FROM amigos WHERE estado = 'pedido' AND quando < ?1").bind(d90),
    DB.prepare("UPDATE amigos SET estado = 'bloqueado' WHERE estado = 'recusado' AND quando < ?1").bind(d90),
    DB.prepare("DELETE FROM duelos WHERE de IN (" + velhas + ") OR para IN (" + velhas + ")").bind(d365),
    DB.prepare("DELETE FROM amigos WHERE de IN (" + velhas + ") OR para IN (" + velhas + ")").bind(d365),
    DB.prepare("DELETE FROM convites WHERE conta IN (" + velhas + ")").bind(d365),
    DB.prepare("DELETE FROM progresso WHERE conta IN (" + velhas + ")").bind(d365),
    DB.prepare("DELETE FROM diarios WHERE dia < ?1").bind(d90),
    DB.prepare("DELETE FROM tabuleiros WHERE quando < ?1").bind(d90),
    DB.prepare("DELETE FROM partidas WHERE quando < ?1").bind(d90),
    DB.prepare("DELETE FROM partidas WHERE conta IN (" + velhas + ")").bind(d365),
    DB.prepare("DELETE FROM denuncias WHERE quando < ?1").bind(d90),
    DB.prepare("DELETE FROM denuncias WHERE autor IN (" + velhas + ") OR nome IN (SELECT nome FROM contas WHERE visto < ?1)").bind(d365),
    DB.prepare("DELETE FROM sessoes WHERE usada < ?1").bind(fimDaSessao()),
    DB.prepare("DELETE FROM tentativas WHERE quando < ?1").bind(umaHoraAtras()),
    DB.prepare("DELETE FROM melhores WHERE conta IN (" + velhas + ")").bind(d365),
    DB.prepare("DELETE FROM diarios WHERE conta IN (" + velhas + ")").bind(d365),
    DB.prepare("DELETE FROM tabuleiros WHERE conta IN (" + velhas + ")").bind(d365),
    DB.prepare("DELETE FROM sessoes WHERE conta IN (" + velhas + ")").bind(d365),
    DB.prepare("DELETE FROM contas WHERE visto < ?1").bind(d365)
  ]);
}

/* Apaga uma conta e tudo o que tem (progresso, resultados, sessões, amigos, duelos, mesas onde está sentada e denúncias, as que fez e as que recebeu).
   Quem usar apagarContaSQL chama antes tabelasAmigos. */
export const apagarContaSQL = (env, id) => [env.DB.prepare("DELETE FROM denuncias WHERE autor = ?1 OR nome = (SELECT nome FROM contas WHERE id = ?1)").bind(id)]
  .concat(env.DB.prepare("DELETE FROM mesas WHERE id IN (SELECT mesa FROM mesa_gente WHERE conta = ?1 AND estado = 'lugar')").bind(id), env.DB.prepare("DELETE FROM mesa_gente WHERE conta = ?1 OR mesa NOT IN (SELECT id FROM mesas)").bind(id))
  .concat(env.DB.prepare("DELETE FROM fantasmas WHERE duelo IN (SELECT id FROM duelos WHERE de = ?1 OR para = ?1)").bind(id))
  .concat(["amigos", "duelos"].map(t => env.DB.prepare("DELETE FROM " + t + " WHERE de = ?1 OR para = ?1").bind(id)))
  .concat(["progresso", "convites", "corridas", "melhores", "diarios", "tabuleiros", "partidas", "sessoes"].map(t => env.DB.prepare("DELETE FROM " + t + " WHERE conta = ?1").bind(id))
  .concat(env.DB.prepare("DELETE FROM contas WHERE id = ?1").bind(id)));
export const apagarConta = async (env, id) => { await tabelasAmigos(env); return env.DB.batch(apagarContaSQL(env, id)); };

/* Confere a palavra-passe de uma conta ({ id, nome, senha }) com o limite de tentativas; atualiza um resumo fraco.
   Devolve null se está certa, ou uma resposta de erro pronta a enviar. */
export async function conferirComLimite(request, env, c, senha) {
  const n = await tentativa(request, env, c.nome); if (n == null) return falha(429, BLOQUEADO);
  const it = iteracoes(env), r = await confereSenha(String(senha || ""), c.senha, it);
  if (!r.ok) return falha(401, "Palavra-passe errada.");
  await acertou(env, n);
  if (r.fraco) await env.DB.prepare("UPDATE contas SET senha = ?1 WHERE id = ?2").bind(await resumoSenha(String(senha), it), c.id).run();
  return null;
}
