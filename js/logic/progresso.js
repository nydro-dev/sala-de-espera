/* Sala de Espera — juntar o progresso de dois aparelhos da mesma conta (sem ecrã nem armazenamento; ver js/progresso.js).
   Compara três versões: a última que os dois tinham em comum (b), a deste aparelho (l) e a da conta (r). O que só mudou de um lado
   vale; o que mudou dos dois junta-se conforme o que é: recordes e medalhas ficam os melhores, contagens somam o que cada um fez,
   listas unem-se. Nos jogos a meio, que não se podem somar, fica o deste aparelho.
   Sem versão em comum (a primeira vez), as contagens somam-se, a não ser que os dois aparelhos já tenham a mesma origem
   (progresso levado de um para o outro com o código): aí fica a maior, para nada contar duas vezes. */
(function (raiz) {
  "use strict";
  const L = raiz.SalaLogica;
  const ob = v => v && typeof v === "object" && !Array.isArray(v) ? v : {}, num = v => Number.isFinite(v) ? v : 0, eOb = v => !!v && typeof v === "object" && !Array.isArray(v);
  const uniao = (...l) => [...new Set(l.flatMap(o => Object.keys(ob(o))))];
  function igual(a, b) {
    if (a === b) return true; if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
    const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(x => Object.hasOwn(b, x) && igual(a[x], b[x]));
  }

  /* ---------- O que vai para a conta ----------
     COMUM e os jogos registados vão; DO_APARELHO fica (sessão, amigos, duelos por jogar, o que se mediu neste aparelho).
     Uma chave nova tem de entrar numa das listas (testes/progresso.teste.mjs falha se não entrar), a não ser que comece pelo id do jogo. */
  const COMUM = ["rank", "stats", "daily", "duelos", "painel", "passaporte", "trofeus", "vistos", "seenHelp", "statsSeeded", "senha", "casino", "bj", "rl", "minasDiff", "cobraPrefs", "settings"];
  const DO_APARELHO = ["online", "amigos", "fantasmas", "fantasma", "mesas", "epoca", "avisos", "visita", "sala3dLenta", "painelVisto", "painelAntigo", "duelPass", "migrated", "migr", "natal", "minasZoom"];
  const cabeca = k => k.split(":")[0];
  /* O mesmo para chaves inteiras, de coisas que por si vão: o duelo a meio e o bilhete de uma sala de corridas (js/bolide/convite.js). */
  const SO_ESTAS = ["duelos:meio", "bolide:sala"];
  function vai(k, jogos) { const c = cabeca(k); return !DO_APARELHO.includes(c) && !SO_ESTAS.includes(k) && !/:duelo$/.test(k) && (COMUM.includes(c) || jogos.includes(c)); }
  /* Jogos guardados inteiros: um tabuleiro a meio não se mistura com outro. */
  const A_MEIO = ["sudoku", "minas", "soli", "dobra", "cobra", "sueca", "bisca", "domino", "cobraPrefs", "minasDiff"];
  /* Dentro de um jogo, o que depende do aparelho: não vai, e ao juntar fica o que ca estava. */
  const SO_AQUI = ["escala", "opc", "pedais", "sugeriu"];
  const inteiro = k => A_MEIO.includes(cabeca(k)), simples = k => !k.includes(":") && !inteiro(k) && !COMUM.includes(k);
  /* As definições são de cada aparelho; só o nome segue. */
  function limpa(k, v) {
    if (k === "settings") return ob(v).name ? { name: String(v.name).slice(0, 16) } : undefined;
    if (simples(k) && eOb(v)) { v = Object.assign({}, v); SO_AQUI.forEach(x => delete v[x]); }
    return v;
  }
  /* O contrário: o que se escreve neste aparelho, com o que é só dele no sítio. */
  function repoe(k, novo, ca) {
    if (k === "settings") return Object.assign({}, ob(ca), ob(ca).name ? {} : ob(novo));
    if (simples(k) && eOb(novo)) { novo = Object.assign({}, novo); SO_AQUI.forEach(x => { if (Object.hasOwn(ob(ca), x)) novo[x] = ca[x]; }); }
    return novo;
  }

  /* ---------- Peças ---------- */
  /* f só é chamada quando os dois lados existem e são mesmo diferentes. */
  function tres(b, l, r, c, f) {
    if (igual(l, r)) return r;
    if (c.tem) { if (igual(l, b)) return r; if (igual(r, b)) return l; }
    return l === undefined ? r : r === undefined ? l : f(b, l, r);
  }
  /* O mesmo para o que nunca se apaga: um lado vazio não tira nada ao outro. */
  const junto = (b, l, r, c, f) => l === undefined ? r : r === undefined ? l : tres(b, l, r, c, f);
  const soma = (b, l, r, c) => c.tem ? num(r) + Math.max(0, num(l) - num(b)) : c.mesma ? Math.max(num(l), num(r)) : num(l) + num(r);
  const maior = (l, r) => Math.max(num(l), num(r)), menor = (l, r) => num(l) > 0 && num(r) > 0 ? Math.min(l, r) : maior(l, r);
  const porChave = (b, l, r, c, f) => { const o = {}; uniao(r, l).forEach(k => { const v = junto(ob(b)[k], l[k], r[k], c, (x, y, z) => f(x, y, z, k)); if (v !== undefined) o[k] = v; }); return o; };
  const dia = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5 : null; };
  /* Dias seguidos: se os dois lados se tocam ou se cruzam, a sequência é uma só. Devolve [último dia, dias]. */
  function seguidos([a, n], [b, m]) {
    if (dia(a) == null) return [b, num(m)]; if (dia(b) == null) return [a, num(n)];
    if (dia(a) < dia(b)) [a, n, b, m] = [b, m, a, n];
    const ini = dia(a) - num(n) + 1, outro = dia(b) - num(m) + 1; return num(n) > 0 && num(m) > 0 && dia(b) >= ini - 1 ? [a, Math.round(dia(a) - Math.min(ini, outro) + 1)] : [a, num(n)];
  }

  /* ---------- Cada coisa à sua maneira ---------- */
  const TOPO = 10, NIVEIS = ["", "Bronze", "Prata", "Ouro", "Azulejo"];
  const idDe = e => e && e.id || JSON.stringify(e);
  const rank = (b, l, r, c) => porChave(b, l, r, c, (x, y, z) => {
    if (!Array.isArray(y) || !Array.isArray(z)) return Array.isArray(z) ? z : y;
    const m = new Map(z.concat(y).filter(eOb).map(e => [idDe(e), e])); return [...m.values()].sort((p, q) => q.score - p.score || p.time - q.time).slice(0, TOPO);
  });
  const SOMAS = ["played", "won", "tSum", "tN", "sSum", "tAll"], MAIORES = ["best", "sBest", "streak"];
  const contas = (b, l, r, c) => {
    if (!eOb(l) || !eOb(r)) return eOb(r) ? r : l;
    const o = Object.assign({}, l, r); b = ob(b); SOMAS.forEach(k => { if (k in o) o[k] = soma(b[k], l[k], r[k], c); }); MAIORES.forEach(k => { if (k in o) o[k] = maior(l[k], r[k]); }); if ("tBest" in o) o.tBest = menor(l.tBest, r.tBest);
    if ("dist" in o) o.dist = [0, 1, 2, 3, 4, 5].map(i => soma((b.dist || [])[i], (l.dist || [])[i], (r.dist || [])[i], c));
    return o;
  };
  const stats = (b, l, r, c) => porChave(b, l, r, c, (x, y, z) => porChave(x, ob(y), ob(z), c, (p, q, s) => contas(p, q, s, c)));
  /* Só conta a primeira tentativa do dia: com dois resultados do mesmo dia, fica o que já estava na conta. */
  const daily = (b, l, r, c) => porChave(b, l, r, c, (x, y, z) => String(ob(y).date || "") > String(ob(z).date || "") ? y : z);
  const painel = (b, l, r, c) => porChave(b, l, r, c, (x, y, z) => porChave(x, ob(y), ob(z), c, (p, q, s) => maior(q, s)));
  const passaporte = (b, l, r, c) => porChave(b, l, r, c, (x, y, z) => { if (!Array.isArray(y) || !Array.isArray(z)) return Array.isArray(z) ? z : y; return !y[2] !== !z[2] ? (y[2] ? y : z) : y[0] < z[0] ? y : z; });
  function trofeus(b, l, r) {
    const v = {}, lv = ob(l.v), rv = ob(r.v), visto = {};
    /* "" é uma peça ganha antes de haver vitrina: é a data mais antiga. */
    uniao(rv, lv).forEach(k => { const p = Array.isArray(lv[k]) ? lv[k] : [], q = Array.isArray(rv[k]) ? rv[k] : []; v[k] = Array.from({ length: Math.max(p.length, q.length) }, (_, i) => p[i] === undefined ? q[i] : q[i] === undefined ? p[i] : p[i] < q[i] ? p[i] : q[i]); });
    uniao(r.visto, l.visto).forEach(k => { visto[k] = maior(ob(l.visto)[k], ob(r.visto)[k]); });
    const o = Object.assign({}, l, r, { v, visto, du: [...new Set([].concat(r.du || [], l.du || []))] });
    if (l.ep || r.ep) { o.ep = {}; uniao(r.ep, l.ep).forEach(m => { o.ep[m] = menor(ob(l.ep)[m], ob(r.ep)[m]); }); } /* épocas com amigos: o melhor lugar de cada mês */
    return o;
  }
  function duelos(b, l, r, c) {
    b = ob(b); const mais = (x, y, z) => num(ob(y).at) > num(ob(z).at) ? z : y, seen = porChave(b.seen, ob(l.seen), ob(r.seen), c, mais), W = { "1": "w", "-1": "l", "0": "e" };
    const rivals = porChave(b.rivals, ob(l.rivals), ob(r.rivals), c, (x, y, z, k) => {
      const o = Object.assign({}, y, z, num(y.last) > num(z.last) ? { name: y.name, last: y.last } : {}), aqui = { w: num(y.w), l: num(y.l), e: num(y.e) };
      /* O mesmo duelo registado nos dois aparelhos conta uma vez. */
      if (!c.mesma) Object.keys(ob(l.seen)).forEach(d => { if (d.slice(d.indexOf("|") + 1) === k && ob(r.seen)[d] && !ob(b.seen)[d]) aqui[W[Math.sign(num(l.seen[d].r))]]--; });
      ["w", "l", "e"].forEach(t => { o[t] = soma(ob(x)[t], Math.max(0, aqui[t]), z[t], c); }); return o;
    });
    const rec = new Map([].concat(r.recent || [], l.recent || []).filter(eOb).map(x => [x.at + "|" + x.g + "|" + x.n, x]));
    return Object.assign({}, l, r, { mine: porChave(b.mine, ob(l.mine), ob(r.mine), c, mais), seen, rivals, recent: [...rec.values()].sort((x, y) => y.at - x.at).slice(0, 30) });
  }
  /* Tabuleiro do dia: o do dia mais recente; no mesmo dia, o acabado, e depois o mais adiantado. */
  const acabado = g => !!(g.done || g.over || (g.state && g.state !== "play")), passos = g => num((g.guesses || g.t || []).length) || num(g.time);
  function doDia(l, r) {
    if (!eOb(l) || !eOb(r)) return eOb(r) ? r : l; const a = String(l.daily || l.date || ""), b = String(r.daily || r.date || "");
    if (a !== b) return a > b ? l : r; return acabado(r) || (!acabado(l) && passos(r) >= passos(l)) ? r : l;
  }
  const partidas = (b, l, r, c) => porChave(b, ob(l), ob(r), c, (x, y, z, k) => k === "dia" ? doDia(y, z) : passos(ob(y)) || !passos(ob(z)) ? y : z); /* um tabuleiro por começar não passa à frente de um a meio */
  function palavras(b, l, r, c) {
    b = ob(b); const [ult, n] = seguidos([l.lastWin, l.streak], [r.lastWin, r.streak]);
    return Object.assign({}, r, l, { games: partidas(b.games, l.games, r.games, c), stats: porChave(b.stats, ob(l.stats), ob(r.stats), c, (x, y, z) => contas(x, y, z, c)), lastWin: ult || null, streak: n, bestStreak: Math.max(n, maior(l.bestStreak, r.bestStreak)) });
  }
  const concelho = (b, l, r, c) => Object.assign({}, r, l, { games: partidas(ob(b).games, l.games, r.games, c) });
  const nata = (b, l, r) => num(l.all) > num(r.all) || (l.all === r.all && num(l.last) > num(r.last)) ? l : r;
  /* Um campeonato do Bólide (js/logic/campeonato.js) não se mistura com outro. Se um é a continuação do outro, vale o mais adiantado; um que já acabou, e já deu a sua taça, cede o lugar. */
  function campeonato(l, r) {
    const a = l.r, b = r.r, FIM = 6; if (!Array.isArray(a) || !Array.isArray(b)) return Array.isArray(b) ? r : l;
    const n = Math.min(a.length, b.length), mesmo = l.nivel === r.nivel && l.voltas === r.voltas && igual(a.slice(0, n), b.slice(0, n)); return mesmo ? (a.length > b.length ? l : r) : a.length >= FIM && b.length < FIM ? r : l;
  }
  /* Os outros jogos (Bólide, Rali, Onda gigante, Fuga, Dívida e os que vierem): campo a campo, pelo nome. */
  function campos(b, l, r, c, k) {
    if (k === "medalha") return NIVEIS.indexOf(l) > NIVEIS.indexOf(r) ? l : r;
    if (k === "melhor" && (ob(l).pts > 0 || ob(r).pts > 0)) return num(ob(l).pts) > num(ob(r).pts) ? l : r; /* na Onda gigante são pontos: quantos mais, melhor */
    if (k === "melhor") return ob(l).ms > 0 && !(ob(r).ms > 0 && r.ms <= l.ms) ? l : r;
    if (k === "vezes" || k === "vitorias" || k === "euros") return soma(b, l, r, c);
    if (k === "aberto" || k === "tubo") return maior(l, r);
    if (!eOb(l) || !eOb(r)) return eOb(r) ? r : l;
    if (k === "camp") return campeonato(l, r);
    if (k === "tacas") return porChave(b, l, r, c, (x, y, z) => menor(y, z)); /* o melhor lugar em que se acabou um campeonato, em cada nível */
    if (Array.isArray(l.e) && Array.isArray(r.e)) return l.d !== r.d ? (String(l.d) > String(r.d) ? l : r) : Object.assign({}, l, "total" in r ? (num(l.ms) && l.ms <= r.ms ? {} : r) : { ms: menor(l.ms, r.ms) }, { e: [0, 1, 2].map(i => +!!(l.e[i] || r.e[i])) });
    if ("ult" in l && "ult" in r && "n" in l) { const [ult, n] = seguidos([l.ult, l.n], [r.ult, r.n]); return Object.assign({}, r, { ult, n }); }
    if ("pos" in l || "pos" in r) { const [m, o] = num(l.pos) > 0 && !(num(r.pos) > 0 && (r.pos < l.pos || (r.pos === l.pos && num(r.de) >= num(l.de)))) ? [l, r] : [r, l]; return Object.assign({}, o, m, { vezes: soma(ob(b).vezes, l.vezes, r.vezes, c), vitorias: soma(ob(b).vitorias, l.vitorias, r.vitorias, c) }); }
    const o = {}; uniao(r, l).forEach(x => { const v = tres(ob(b)[x], l[x], r[x], c, (p, q, s) => campos(p, q, s, c, x)); if (v !== undefined) o[x] = v; }); return o;
  }
  const MODO = { rank, stats, daily, painel, passaporte, trofeus, duelos, palavras, concelho, nata, vistos: (b, l, r) => Object.assign({}, l, r) };

  /* A banca e as mesas do casino andam juntas: uma aposta em jogo já saiu da banca do mesmo aparelho. */
  const CASINO = ["casino", "bj", "rl"], tira = d => { const o = {}; CASINO.forEach(k => { if (d[k] !== undefined) o[k] = d[k]; }); return Object.keys(o).length ? o : undefined; };
  function banca(b, l, r) {
    const x = ob(l.casino), y = ob(r.casino); if (!num(x.rounds)) return r; if (!num(y.rounds)) return l;
    return x.started === y.started ? (num(x.rounds) > num(y.rounds) ? l : r) : num(x.balance) > num(y.balance) ? l : r;
  }

  /* Os dois lados já partilham jogos ou duelos com a mesma marca: vieram do mesmo sítio. */
  function mesmaOrigem(l, r) {
    const ids = d => new Set(Object.values(ob(d.rank)).flat().filter(e => e && e.id).map(e => e.id)), a = ids(l); for (const x of ids(r)) if (a.has(x)) return true;
    const s = ob(ob(l.duelos).seen), t = ob(ob(r.duelos).seen); if (Object.keys(s).some(k => t[k] && s[k].at && s[k].at === t[k].at)) return true;
    return !!ob(l.casino).started && l.casino.started === ob(r.casino).started;
  }
  /* O percurso a que pertence um fantasma guardado ("rali:passagem:lua" -> o objeto de "lua"). */
  function percurso(m, k) { const id = k.split(":")[2]; if (!id) return ob(m); for (const v of Object.values(ob(m))) if (eOb(v) && eOb(v[id])) return v[id]; return {}; }

  /* b (ou null), l e r: { chave sem prefixo: valor }. Devolve o conjunto junto, no mesmo formato. */
  function junta(b, l, r) {
    const c = { tem: !!b, mesma: !b && mesmaOrigem(l, r) }, o = {}; b = b || {};
    const depois = [];
    uniao(r, l).forEach(k => {
      if (CASINO.includes(k)) return;
      const x = b[k], y = l[k], z = r[k], g = cabeca(k); let v;
      if (Object.hasOwn(MODO, k)) v = junto(x, y, z, c, (p, q, s) => eOb(q) && eOb(s) ? MODO[k](p, q, s, c) : eOb(s) ? s : q);
      else if (g === "seenHelp" || g === "statsSeeded") v = y || z;
      else if (k === "senha") v = String(y || "") > String(z || "") ? y : z;
      else if (k === "settings") v = eOb(y) && y.name ? y : z;
      else if (/:dia$/.test(k)) v = tres(x, y, z, c, (p, q, s) => doDia(q, s));
      else if (eOb(y || z) && "log" in (y || z) && k.includes(":")) return void depois.push(k);
      else if (inteiro(k) || k.includes(":")) v = tres(x, y, z, c, (p, q) => q);
      else v = junto(x, y, z, c, (p, q, s) => campos(p, q, s, c, k));
      if (v !== undefined) o[k] = v;
    });
    /* O fantasma é o da melhor volta que ficou. */
    depois.forEach(k => { const g = cabeca(k), ms = m => { const q = ob(percurso(m, k).melhor); return num(q.ms) || num(q.pts); }, fica = ms(o[g]), v = l[k] !== undefined && ms(l[g]) === fica ? l[k] : r[k] !== undefined && ms(r[g]) === fica ? r[k] : l[k] || r[k]; if (v !== undefined) o[k] = v; });
    const q = tres(tira(b), tira(l), tira(r), c, banca); if (q) Object.assign(o, q);
    return o;
  }

  /* Há aqui progresso que valha a pena perguntar o que fazer com ele? (As dicas vistas e os tabuleiros por começar não contam.) */
  const temProgresso = d => ["rank", "stats", "painel", "passaporte", "casino", "nata"].some(k => Object.keys(ob(d[k])).length > 0) || Object.keys(ob(ob(d.duelos).rivals)).length > 0 || Object.keys(ob(ob(d.trofeus).v)).length > 0;

  L.progresso = { COMUM, DO_APARELHO, vai, limpa, repoe, junta, igual, mesmaOrigem, temProgresso };
})(typeof globalThis !== "undefined" ? globalThis : self);
