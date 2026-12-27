/* Sala de Espera — Bólide, uma sala de corridas com amigos: quem lá está, a partida, os carros do computador, a chegada e os pontos.
   Aqui não há rede nem relógio: quem usa isto (corridas/index.js, na Cloudflare, ou os testes) diz que horas são, entrega as mensagens que chegam e manda as que saem.
   Cada aparelho conduz o seu carro e o servidor os do computador, mais os de quem se ausentou, até voltar. As horas são as daqui, e quem chega primeiro decide-se pelo tempo
   de corrida de cada um, não por qual das notícias chegou antes. As mensagens de texto são JSON com t a dizer o que são; as de bytes estão em js/logic/rede.js. */
import "../js/data/circuito-barlavento.js";
import "../js/data/circuito-linha.js";
import "../js/data/circuito-tropico.js";
import "../js/logic/bolide.js";
import "../js/logic/corrida.js";
import "../js/logic/rede.js";

const { bolide: B, corrida: C, rede: N } = globalThis.SalaLogica, SEG = 1000;
export const MAX = C.MAX, TIQUE = 33; /* pessoas numa sala; de quantos em quantos milésimos anda a corrida no servidor */
/* As pinturas, pela ordem em que se dão a quem chega: a da casa e as das equipas dos adversários (EQUIPAS, em js/bolide/rivais.js). */
export const CORES = ["casa", "maximo", "luis", "oscar", "jorge", "lanca", "valter", "fernando", "carlos", "felix"];
export const OPCOES = { pista: Object.keys(globalThis.SALA_CIRCUITOS), voltas: [1, 3, 5, 10], nivel: C.NIVEIS.map(n => n.id), carros: [0, 4, 6, 8, 10], partida: ["frente", "meio", "tras"] }; /* carros: até quantos se completa a grelha com o computador (0: só pessoas) */
const PONTOS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const PREPARA = 20 * SEG, AVISO = .7 * SEG, LUZ1 = .9 * SEG, LUZ = .6 * SEG; /* o mais que se espera por quem ainda está a abrir o circuito; tempo para a hora da partida chegar a todos; até à primeira luz e entre luzes */
const CALADO = 2.5 * SEG, DONO = 60 * SEG, FORA = 5 * 60 * SEG, NUNCA = 20 * SEG, VAZIA = 10 * 60 * SEG, VELHA = 12 * 3600 * SEG; /* sem notícias, o computador pega no carro; quem manda e saiu passa a vez; quem saiu perde o lugar (há de poder ir mandar o convite aos amigos e voltar); quem o pediu e nunca se ligou; sala sem ninguém; idade máxima */
const prazo = g => g.visto ? FORA : NUNCA;
const RESTO = 25, ATRASO = 150; /* segundos de corrida a dar aos carros do computador depois de acabarem as pessoas, e a toda a gente depois de haver vencedor */
const VELHAS = 180; /* passos: de um carro, notícias mais velhas do que isto já não servem */
const FALTA = 100; /* metros antes da meta a que daqui ainda se pode ver o carro quando chega a notícia de que lá passou: com as piores redes não chegam a 30 */
const LARGOU = 10, EPOCA = 20; /* para a época do mês: segundos com o computador ao volante que se perdoam a quem perde a ligação mesmo antes da meta; e quantas corridas podem esperar que o site as escreva */
const opcoes = (o, antes) => { const r = Object.assign({}, antes); for (const k in OPCOES) if (o && OPCOES[k].includes(o[k])) r[k] = o[k]; return r; };
export const DE_ORIGEM = { pista: "barlavento", voltas: 3, nivel: "medio", carros: 6, partida: "meio" };

/* x: { agora(), sorte() de 0 a 1, bilhete(), guarda(dados), acorda(ms ou 0), relogio(ligado), apaga() }. d: o que ficou guardado, se a sala já existia. */
export class Sala {
  constructor(x, d) {
    this.x = x; this.d = d || { codigo: "", criada: x.agora(), vazia: x.agora(), dono: 0, criador: 0, opc: Object.assign({}, DE_ORIGEM), gente: [], prox: 1, r: 0, ordem: [], ultima: null, tirados: [], epoca: [] }; /* vazia: desde quando não há ninguém ligado; epoca: os resultados por escrever, [{ r, em (ms), l: [[conta, 1 se ganhou]] }] */
    this.on = new Map(); /* id da pessoa -> { L, fora, ouvida (a última notícia do seu carro que se aproveitou), pronto, vez } */ this.fase = "sala"; this.R = null; this.cfg = null;
  }
  get existe() { return !!this.d.codigo; }
  get alguem() { for (const o of this.on.values()) if (o.L) return true; return false; }
  guarda() { this.x.guarda(this.d); this.marcaHora(); }
  pessoa(id) { return this.d.gente.find(g => g.id === id) || null; }
  ligada(id) { const o = this.on.get(id); return o && o.L ? o : null; }

  /* ---------- Entrar e sair ---------- */
  cria(codigo, o) { this.d.codigo = codigo; this.d.opc = opcoes(o.opc, DE_ORIGEM); const r = this.entra(o); this.d.dono = r.id; this.d.criador = o.conta || 0; this.guarda(); return r; }
  /* o: { nome, conta, cor, bilhete }. Quem já cá tinha lugar volta para ele. */
  entra(o) {
    const d = this.d, agora = this.x.agora(); let g = o.bilhete ? d.gente.find(q => q.b === o.bilhete) : null; if (!g && o.conta) g = d.gente.find(q => q.conta === o.conta) || null;
    if (!g) {
      if (o.conta && d.tirados.includes(o.conta)) return { erro: "tirado" }; this.arruma(); if (this.cheia) return { erro: "cheia" }; if (d.gente.length >= MAX) { const f = this.ausentes().sort((a, b) => a.saiu - b.saiu)[0]; d.gente = d.gente.filter(q => q !== f); } const usadas = d.gente.map(q => q.c), livre = CORES.includes(o.cor) && !usadas.includes(o.cor) ? o.cor : CORES.find(c => !usadas.includes(c));
      let nome = o.nome, k = 2; while (d.gente.some(q => q.n.toLowerCase() === nome.toLowerCase())) nome = o.nome.slice(0, 13) + " " + k++;
      g = { id: d.prox++, b: this.x.bilhete(), n: nome, c: livre, conta: o.conta || 0, p: 0, saiu: agora, visto: false }; d.gente.push(g); this.guarda();
    }
    return { id: g.id, bilhete: g.b, codigo: d.codigo };
  }
  /* Numa sala cheia, quem chega fica com o lugar de quem se ausentou há mais tempo; a meio de uma corrida não se mexe em ninguém. */
  ausentes() { return this.fase === "sala" ? this.d.gente.filter(q => q.visto && !this.ligada(q.id)) : []; }
  get cheia() { return this.d.gente.length >= MAX && !this.ausentes().length; }
  /* Quem abre o convite vê isto antes de entrar. */
  resumo() { const g = this.pessoa(this.d.dono); return { de: g ? g.n : "", nomes: this.d.gente.filter(q => this.ligada(q.id)).map(q => q.n), cheia: this.cheia, aCorrer: this.fase !== "sala", pista: this.d.opc.pista, voltas: this.d.opc.voltas }; }
  liga(L, bilhete) {
    const g = this.d.gente.find(q => q.b === bilhete); if (!g) return false; const antes = this.on.get(g.id); if (antes && antes.L && antes.L !== L) { const v = antes.L; antes.L = null; v.id = 0; v.fecha(4001, "noutro sitio"); }
    L.id = g.id; const o = antes || { vez: 0, pronto: 0 }; Object.assign(o, { L, fora: false, ouvida: this.x.agora() }); this.on.set(g.id, o); g.saiu = 0; g.visto = true; if (g.conta && g.conta === this.d.criador) this.d.dono = g.id; else if (this.semDono()) this.passaDono(); this.guarda(); this.todos();
    if (this.fase !== "sala") { L.envia(this.cfg); if (this.fase === "corre") { L.envia(this.partida); L.envia(this.tabela()); } } else if (this.d.ultima) L.envia(this.d.ultima); else if (this.d.r) L.envia({ t: "perdida", r: this.d.r }); return true; /* perdida: a última corrida não chegou ao fim, porque o servidor recomeçou a meio ou ficaram todos sem ligação antes de partir */
  }
  /* A Cloudflare adormece uma sala parada e guarda as ligações, mesmo que entretanto saia uma versão nova disto: ao acordar, voltam a pôr-se no sítio, sem ninguém dar por isso.
     a: o que se guardou com a ligação, { id, v (a VERSAO da app) }. Se já não servir, devolve o código com que se fecha. */
  retoma(L, a) { if (!a || !this.pessoa(a.id)) return 4004; if (a.v !== N.VERSAO) return 4006; L.id = a.id; this.on.set(a.id, { L, vez: 0, pronto: 0, fora: false, ouvida: this.x.agora() }); return 0; }
  /* Depois disso, quem devia ter ligação e não tem saiu agora: o servidor recomeçou, ou ela caiu enquanto a sala dormia. */
  confere() { const t = this.x.agora(), l = this.d.gente.filter(g => !g.saiu && !this.ligada(g.id)); if (!l.length) return; for (const g of l) g.saiu = t; if (!this.alguem) this.d.vazia = t; this.guarda(); this.todos(); }
  desliga(L) {
    const o = L.id && this.on.get(L.id); if (!o || o.L !== L) return; o.L = null; const g = this.pessoa(L.id); if (g) g.saiu = this.x.agora(); if (!this.alguem) this.d.vazia = this.x.agora();
    this.guarda(); this.todos(); if (this.fase === "prepara") this.vePronto();
  }
  sai(id) { const o = this.on.get(id); this.d.gente = this.d.gente.filter(g => g.id !== id); if (o) { const L = o.L; o.L = null; this.on.delete(id); if (L) { L.id = 0; L.fecha(4000, "saiu"); } } if (this.d.dono === id) this.passaDono(); if (!this.alguem) this.d.vazia = this.x.agora(); this.guarda(); this.todos(); if (this.fase === "prepara") this.vePronto(); }
  /* Quem fez a sala manda nela. Se sair, espera-se um bocado por essa pessoa antes de passar a vez; quando volta, volta a mandar. */
  semDono() { const g = this.pessoa(this.d.dono); return !g || !this.ligada(g.id) && this.x.agora() - g.saiu >= DONO; }
  passaDono() { const g = this.d.gente.find(q => this.ligada(q.id)); if (g) this.d.dono = g.id; }
  /* Tira da lista quem saiu há muito, menos a meio de uma corrida. */
  arruma() {
    const t = this.x.agora(), d = this.d, n = d.gente.length; if (this.fase === "sala") d.gente = d.gente.filter(g => this.ligada(g.id) || !g.saiu || t - g.saiu < prazo(g)); for (const id of [...this.on.keys()]) if (!this.pessoa(id) && !this.on.get(id).L) this.on.delete(id);
    const antes = d.dono; if (this.semDono()) this.passaDono(); return n !== d.gente.length || antes !== d.dono;
  }
  /* A que horas é preciso voltar a olhar para isto, se não acontecer nada até lá. */
  marcaHora() {
    const t = this.x.agora(); if (this.fase !== "sala") return this.x.acorda(this.fase === "prepara" ? Math.max(t + 50, this.limite) : 0);
    const l = this.alguem ? this.d.gente.filter(g => !this.ligada(g.id)).flatMap(g => [g.saiu + prazo(g)].concat(g.id === this.d.dono ? g.saiu + DONO : [])).filter(q => q > t) : [this.d.vazia + VAZIA]; l.push(this.d.criada + VELHA); this.x.acorda(Math.max(t + 50, Math.min(...l)));
  }
  acordou() {
    const t = this.x.agora(); if (this.fase === "prepara" && t >= this.limite) return this.parte(); if (this.fase !== "sala") return;
    if (!this.alguem && t - this.d.vazia >= VAZIA || t - this.d.criada >= VELHA) { for (const o of this.on.values()) if (o.L) o.L.fecha(4004, "fechou"); this.x.apaga(); return; }
    if (this.arruma()) { this.guarda(); this.todos(); } else this.marcaHora();
  }

  /* ---------- Mensagens ---------- */
  manda(x) { const s = typeof x === "string" || x instanceof Uint8Array ? x : JSON.stringify(x); for (const o of this.on.values()) if (o.L) o.L.envia(s); }
  estado() { const d = this.d; return { t: "sala", codigo: d.codigo, fase: this.fase, dono: d.dono, opc: d.opc, r: d.r, epoca: d.epoca.length, gente: d.gente.filter(g => g.visto).map(g => { const o = this.ligada(g.id); return { id: g.id, n: g.n, c: g.c, p: g.p, l: o ? 1 : 0, f: o && o.fora ? 1 : 0 }; }) }; }
  todos() { const e = this.estado(); for (const [id, o] of this.on) if (o.L) o.L.envia(Object.assign({ eu: id }, e)); }
  texto(L, m) {
    const id = L.id, o = this.on.get(id), g = this.pessoa(id); if (!o || !g) return; const d = this.d, dono = d.dono === id;
    if (m.t === "cor") { if (this.fase === "sala" && CORES.includes(m.c) && !d.gente.some(q => q.c === m.c)) { g.c = m.c; this.guarda(); } this.todos(); }
    else if (m.t === "opc") { if (dono && this.fase !== "prepara") { d.opc = opcoes(m, d.opc); this.guarda(); } this.todos(); }
    else if (m.t === "comeca") { if (dono) this.comeca(); }
    else if (m.t === "pronto") { if (this.cfg && m.r === this.cfg.r) { o.pronto = m.r; if (this.fase === "prepara") this.vePronto(); else if (this.fase === "corre") { if (m.novo) this.assume(this.carroDe(id)); this.entrega(id); } } } /* novo: abriu a página a meio da corrida e não sabe por onde anda o seu carro */
    else if (m.t === "volta") this.passou(id, m);
    else if (m.t === "fora" || m.t === "aqui") { const f = m.t === "fora"; if (o.fora !== f) { o.fora = f; this.todos(); } if (this.fase === "prepara") this.vePronto(); if (this.fase === "corre") f ? this.assume(this.carroDe(id)) : this.entrega(id); }
    else if (m.t === "tira") { if (dono && m.id !== id && this.pessoa(m.id)) { const c = this.pessoa(m.id).conta, k = this.carroDe(m.id); if (c) d.tirados.push(c); if (k && !k.fim) k.tirado = this.R.t; const q = this.on.get(m.id); if (q && q.L) { const l = q.L; q.L = null; l.id = 0; l.fecha(4003, "tirado"); } this.sai(m.id); } }
    else if (m.t === "sai") this.sai(id);
  }
  bytes(L, b) {
    const id = L.id, o = this.on.get(id), v = b instanceof DataView ? b : new DataView(b.buffer || b, b.byteOffset || 0, b.byteLength), tipo = v.byteLength ? v.getUint8(0) : 0;
    if (tipo === N.HORA && v.byteLength === 9) { L.envia(new Uint8Array(N.resposta(v.getFloat64(1), this.x.agora()))); return; }
    if (tipo !== N.CARRO || v.byteLength !== 2 + N.TAM || !o || !this.R || this.fase !== "corre") return; const k = this.carroDe(id); if (!k) return;
    if (v.getUint8(1) !== (o.vez & 255)) { if (k.auto && !o.fora) this.entrega(id); return; } /* de antes de o computador lhe ter pegado no carro */
    B.usa(this.cfg.pista); const e = N.le(v, 2, this.R.k); if (!e || e.q > this.R.k + 30 || e.q < this.R.k - VELHAS) return; if (!this.podeSer(k, e)) { if (k.auto) this.entrega(id); return; } o.ouvida = this.x.agora(); if (k.auto) { k.auto = false; k.longe = N.longe(k, false); this.mudou = true; } this.volante(k, !(e.marcas & N.SOLTO));
    e.n = k.n; k.longe.chega(e); const c = new DataView(new ArrayBuffer(N.TAM)); for (let j = 0; j < N.TAM; j++) c.setUint8(j, v.getUint8(2 + j)); c.setUint8(0, k.n); this.novas.set(k.n, c);
  }
  /* Ninguém aparece cem metros mais à frente de um momento para o outro: o que não pode ser não conta. Sem notícias há muito, pode estar mais longe de onde daqui se vê; um carro que o computador
     acabou de devolver, só o que o aparelho andou com ele até isto cá chegar. */
  podeSer(k, e) { const { P } = this.R, s = e.i * P.ds + (e.lado + Math.max(0, e.voltas - 1)) * P.L, ha = k.auto ? VELHAS : Math.min(VELHAS, this.R.k - Math.max(0, k.longe.idade || 0)); return e.vx * e.vx + e.vz * e.vz < 1e4 && Math.abs(s - k.prog) < 60 + Math.max(0, ha) * 1.8; }

  /* ---------- Preparar a corrida ---------- */
  comeca() {
    const d = this.d; if (this.fase === "corre" && this.gentePronta()) this.termina(); if (this.fase !== "sala") return; const l = d.gente.filter(g => this.ligada(g.id)), usadas = l.map(g => g.c), quer = Math.max(l.length, d.opc.carros); if (quer < 2) return;
    /* Na primeira corrida, a ordem das pessoas na grelha é sorteada; depois, quem ficou atrás parte à frente. Quem chega de novo parte de um sítio qualquer. */
    const antigos = l.filter(g => d.ordem.includes(g.id)).sort((a, b) => d.ordem.indexOf(b.id) - d.ordem.indexOf(a.id)); for (const g of l) if (!antigos.includes(g)) antigos.splice(Math.floor(this.x.sorte() * (antigos.length + 1)), 0, g);
    const livres = C.RIVAIS.filter(q => !usadas.includes(q.id)).map(q => q.id), rivais = livres.slice(0, quer - l.length), falta = quer - l.length - rivais.length, emprestada = falta > 0 && !usadas.includes("casa") ? C.RIVAIS.find(q => usadas.includes(q.id)).id : ""; if (emprestada) rivais.push(emprestada); /* todas as equipas têm gente: um dos adversários leva o carro da casa */
    const bots = rivais.length; this.cfg = { t: "corrida", r: ++d.r, pista: d.opc.pista, voltas: d.opc.voltas, nivel: d.opc.nivel, semente: 1 + Math.floor(this.x.sorte() * 2147483640), lugar: d.opc.partida === "frente" ? 1 : d.opc.partida === "tras" ? bots + 1 : Math.floor(bots / 2) + 1, gente: antigos.map(g => ({ id: g.id, n: g.n, c: g.c })), rivais, emprestada };
    this.fase = "prepara"; this.limite = this.x.agora() + PREPARA; d.ultima = null; this.guarda(); this.manda(this.cfg); this.todos(); B.usa(this.cfg.pista); this.R = null;
  }
  /* Parte-se quando todos os que estão a olhar para o ecrã tiverem o circuito aberto. */
  vePronto() { if (this.fase !== "prepara") return; const l = this.cfg.gente.filter(g => { const o = this.ligada(g.id); return o && !o.fora; }); if (!l.length) { if (!this.cfg.gente.some(g => this.ligada(g.id))) this.termina(); return; } if (l.every(g => this.on.get(g.id).pronto === this.cfg.r)) this.parte(); }
  static monta(cfg, meu) { B.usa(cfg.pista); const R = C.nova({ nivel: cfg.nivel, voltas: cfg.voltas, semente: cfg.semente, lugar: cfg.lugar, rivais: cfg.rivais, gente: cfg.gente.map(g => ({ id: g.id, nome: g.n, curto: g.n, c: g.c })), meu }); C.larga(R); return R; }
  parte() {
    const agora = this.x.agora(), R = this.R = Sala.monta(this.cfg), segura = 700 + this.x.sorte() * 1300; this.t0 = Math.round(agora + AVISO + LUZ1 + LUZ * 4 + segura); this.partida = JSON.stringify({ t: "partida", r: this.cfg.r, t0: this.t0, segura: Math.round(segura) });
    this.novas = new Map(); this.sombras = R.carros.map(k => N.sombra(k.n)); this.fimGente = 0; this.mudou = false; this.fase = "corre";
    for (const k of R.gente) { const o = this.on.get(k.quem.id), pronto = o && o.L && !o.fora && o.pronto === this.cfg.r; if (o) { o.vez = 1; o.ouvida = this.t0; } k.auto = !pronto; k.so = pronto ? Infinity : 0; k.pegou = k.prog; k.guiou = 0; k.conta = (this.pessoa(k.quem.id) || {}).conta || 0; if (pronto) k.longe = N.longe(k, false); }
    this.guarda(); this.manda(this.partida); this.todos(); this.x.relogio(true);
  }

  /* ---------- A corrida ---------- */
  carroDe(id) { return this.R && this.R.gente.find(k => k.quem.id === id) || null; }
  /* Para a época do mês é preciso saber quem vai ao volante: a pessoa, ou o computador (daqui ou, numa pausa, o do aparelho dela). so: a partir de que segundo o carro vai sozinho (nunca: Infinity);
     pegou: onde ia quando a pessoa lhe pegou; guiou: metros que ela já tinha conduzido antes disso. Depois da meta já não interessa. */
  volante(k, dela) { if (k.fim || dela === (k.so === Infinity)) return; if (dela) { k.so = Infinity; k.pegou = k.prog; } else { k.so = this.R.t; k.guiou += k.prog - k.pegou; } }
  /* O computador pega no carro de quem se calou ou saiu do ecrã. Se a ligação caiu em cima da meta, a notícia dessa volta já não vem: conta-se à hora a que daqui se viu o carro passar. */
  assume(k) { if (!k || k.auto) return; if (!k.fim && k.c.voltas - 1 > k.feitas) this.deuVolta(k, this.R.t - k.c.t); this.volante(k, false); k.auto = true; k.longe = null; k.reage = k.preso = 0; k.alvo = null; const o = this.on.get(k.quem.id); if (o) o.vez = o.vez % 255 + 1; this.mudou = true; }
  /* E devolve-o: o aparelho fica a saber onde ele está, e o computador só o larga quando chegar a primeira notícia de quem o conduz. */
  entrega(id) {
    const k = this.carroDe(id), o = this.ligada(id); if (!k || !o || !k.auto || o.pronto !== this.cfg.r) return; const t = this.x.agora(); if (o.dada && t - o.dada < 400) return; o.dada = t;
    B.usa(this.cfg.pista); const b = new DataView(new ArrayBuffer(N.TAM)); N.escreve(b, 0, k.n, k.c, this.R.k, k.cod || 0, N.SALTO); o.L.envia(this.tabela()); o.L.envia(N.toma(this.R.k, o.vez, b));
  }
  passou(id, m) {
    const k = this.carroDe(id), R = this.R; if (!k || this.fase !== "corre" || m.r !== this.cfg.r || k.auto || k.fim || m.n !== k.feitas + 1 || typeof m.s !== "number") return;
    if (m.s < R.t + 1 && m.s > R.t - 5 && k.prog > m.n * R.P.L - FALTA) this.deuVolta(k, m.s);
  }
  deuVolta(k, s) { if (s - k.tVolta < this.R.P.melhor * .85) return; C.volta(this.R, k, s); this.mudou = true; } /* depressa de mais, não foi uma volta */
  tique() {
    const R = this.R; if (this.fase !== "corre" || !R) return; const agora = this.x.agora(), alvo = Math.floor((agora - this.t0) * 60 / SEG), novas = this.novas; if (alvo <= 0) return; B.usa(this.cfg.pista);
    for (const k of R.gente) if (!k.auto) { const o = this.on.get(k.quem.id); if (!o || !o.L && agora - (this.pessoa(k.quem.id) || {}).saiu > CALADO || agora - o.ouvida > CALADO) this.assume(k); }
    for (let n = 0; R.k < alvo && n < 300; n++) { C.passo(R); for (const k of R.carros) if (!k.longe) { const s = this.sombras[k.n]; if (s.passo(R, k, k.cod, N.acompanhado(R, k), k.salto)) novas.set(k.n, new DataView(s.bytes.buffer.slice(0))); } }
    for (const q of R.avisos) if (q.tipo === "volta" || q.tipo === "fim") this.mudou = true; R.avisos.length = 0;
    if (novas.size) { this.manda(N.deCarros(R.k, [...novas.values()])); novas.clear(); this.calado = agora; } else if (!(agora - this.calado < 250)) { this.manda(N.deCarros(R.k, [])); this.calado = agora; }
    if (this.mudou) { this.mudou = false; this.acerta(); this.manda(this.tabela()); }
    this.fimGente = this.gentePronta() ? this.fimGente || R.t : 0;
    if (R.carros.every(k => k.fim) || this.fimGente && R.t > this.fimGente + RESTO || R.vencedor && R.t > R.vencedor.fim + ATRASO || !this.alguem && agora - this.d.vazia > 20 * SEG || R.t > R.voltas * 300 + 60) this.termina();
  }
  /* Já acabaram todas as pessoas que ainda estão a conduzir? Por quem saiu, ou tem a aplicação escondida, não se espera. */
  gentePronta() { return !!this.R && this.R.gente.every(k => { const o = this.ligada(k.quem.id); return k.fim || k.auto && !(o && !o.fora); }); }
  /* As notícias da chegada vêm fora de ordem: ganha quem fez menos tempo, e quem passou a meta depois disso já acabou. */
  acerta() { const R = this.R; let v = null; for (const k of R.carros) if (k.fim && k.feitas >= R.voltas && (!v || k.fim < v.fim)) v = k; if (!v) return; R.vencedor = v; for (const k of R.carros) if (!k.fim && k.feitas && k.tVolta >= v.fim) k.fim = k.tVolta; C.ordena(R); R.avisos.length = 0; }
  /* A classificação: [carro, voltas dadas, tempo na última passagem, melhor volta, chegada (ms), vai o computador a guiar?] */
  tabela(fim) { const R = this.R, ms = t => Math.round(t * SEG); return JSON.stringify({ t: "tabela", r: this.cfg.r, fim: fim ? 1 : 0, l: R.ordem.map(k => [k.n, k.feitas, ms(k.tVolta), ms(k.melhor), ms(k.fim), k.auto ? 1 : 0]) }); }
  termina() {
    const R = this.R, d = this.d; this.x.relogio(false); this.fase = "sala";
    if (R) { this.acerta(); const t = this.tabela(true); d.ultima = t; if (R.vencedor) { d.ordem = R.ordem.filter(k => k.gente).map(k => k.quem.id); for (const k of R.gente) { const g = this.pessoa(k.quem.id); if (g && k.fim) g.p += PONTOS[k.pos - 1] || 0; } } this.manda(t); this.paraEpoca(); }
    this.R = null; this.arruma(); this.guarda(); this.todos();
  }

  /* ---------- A época do mês ----------
     Só corre quem conduzir pelo menos meia volta, que o que o computador anda por alguém não é dessa pessoa. Se correrem pelo menos duas, conta quem levar o carro até à meta, mesmo que as outras
     se tenham ido embora, e ganha quem ficar à frente delas; mas não se ganha a quem foi tirado da sala antes disso. Quem não tem conta também é gente, mas não tem onde guardar pontos. */
  paraEpoca() {
    const { d, R } = this, { L } = R.P, guiou = k => k.guiou + (k.so < Infinity ? 0 : (k.fim ? k.feitas * L : k.prog) - k.pegou), correu = R.ordem.filter(k => k.gente && guiou(k) >= L / 2);
    const ganhou = k => !correu.some(q => q !== k && q.tirado < k.fim), contas = correu.filter(k => k.fim && k.fim - k.so < LARGOU).map((k, j) => [k.conta, !j && ganhou(k) ? 1 : 0]).filter(([c]) => c);
    if (correu.length > 1 && contas.length) d.epoca = d.epoca.concat({ r: this.cfg.r, em: this.x.agora(), l: contas }).slice(-EPOCA);
  }
  /* O site (functions/api/corrida.js) vem cá buscar o que falta escrever. ate: até essa corrida já está escrito, e pode esquecer-se. */
  porContar(ate) { const { d } = this, falta = d.epoca.filter(q => !(q.r <= ate)); if (falta.length < d.epoca.length) { d.epoca = falta; this.guarda(); this.todos(); } return falta; }
}
