/* Bólide — as corridas no ecrã, contra o computador e com amigos: escolher a corrida, as cinco luzes, a classificação ao vivo, os avisos, a chegada e o resultado.
   Quem decide a corrida é js/logic/corrida.js; o carro, os comandos, as câmaras e o relógio são os do jogo.js, que chama daqui o que é só das corridas.
   Uma corrida contra o computador pode ser uma das seis de um campeonato (X.camp diz qual): o que isso muda está em campeonato.js.
   Com amigos (X.rede) a corrida é a mesma, mas anda à hora do servidor e nunca para; a sala e a ligação estão em amigos.js. */
import "../logic/corrida.js";
import { cor, EQUIPAS } from "./rivais.js";
import { caixa } from "./som.js";
import { VOZES } from "./motor.js";
import { campeonato } from "./campeonato.js";

const LC = SalaLogica.corrida, { DT } = SalaLogica.bolide, { el, esc, settings, sound, vibrate, ui, fx } = Sala, lim = (v, a, b) => v < a ? a : v > b ? b : v;
const VOLTAS = [1, 3, 5, 10], CARROS = [2, 4, 6, 8, 10], PARTIDAS = [["frente", "À frente"], ["meio", "A meio"], ["tras", "Em último"]];
const LUZ1 = .9, LUZ = .6, FESTA = 2.8; /* segundos até à primeira luz, entre luzes, e a ver o carro passar a meta antes do resultado */
const DEPRESSA = 600; /* com amigos, quantos passos se dão numa imagem para apanhar a corrida */
const oNome = k => k.gente ? k.rot : "o " + (/^d[ao] /.test(k.rot) ? k.nome : k.rot), maiuscula = t => t[0].toUpperCase() + t.slice(1), sorte = () => 1 + Math.floor(Math.random() * 2147483645); /* às pessoas não se põe artigo: não se sabe qual é */
export const ord = n => n + ".º", voltas = n => n === 1 ? "1 volta" : n + " voltas", rol = l => l.length > 1 ? l.slice(0, -1).join(", ") + " e " + l[l.length - 1] : l[0] || "";
/* As pinturas que podem aparecer num carro que não é o de quem joga, pela ordem em que a cena os desenha. A da casa é a última e só entra com amigos. */
export const ADVERSARIOS = LC.RIVAIS.concat({ id: "casa", curto: "Sala" }); const VAGAS = ADVERSARIOS.map(q => q.id);
/* Na torre e por cima dos carros cabem dez letras: de um nome maior fica a primeira palavra, se não houver outra igual, ou o princípio. */
export function curtos(l) { const p = l.map(n => n.length > 10 ? n.split(/[\s._-]+/)[0] : n); return l.map((n, j) => n.length <= 10 ? n : p[j].length > 1 && p[j].length <= 10 && p.indexOf(p[j]) === p.lastIndexOf(p[j]) ? p[j] : n.slice(0, 9).trimEnd() + "…"); }

/* J: o que o jogo.js empresta. Devolve o que ele chama a cada passo, a cada imagem e em cada ecrã. */
export function corridas(J) {
  const { R: raiz, D, M, guarda, poe, copia, entre, tempo } = J, g0 = M.corrida && typeof M.corrida === "object" ? M.corrida : {}, um = (v, l, o) => l.includes(v) ? v : o;
  /* a última corrida que se escolheu, e o melhor lugar em cada circuito e nível; o que está guardado pode vir de uma importação */
  const G = M.corrida = { nivel: um(g0.nivel, LC.NIVEIS.map(n => n.id), "facil"), voltas: um(g0.voltas, VOLTAS, 3), carros: um(g0.carros, CARROS, 10), partida: um(g0.partida, PARTIDAS.map(p => p[0]), "meio"), camp: g0.camp === true }, C = campeonato(J, G); /* camp: está escolhido o campeonato, e não uma corrida só */
  if (!M.corridas || typeof M.corridas !== "object" || Array.isArray(M.corridas)) M.corridas = {};
  const melhorEm = n => { const r = M.corridas[J.pista() + ":" + n]; return r && r.pos >= 1 && r.pos <= r.de && r.de <= LC.MAX ? r : null; };

  let X = null, V = null, F = null, sobra = 0, tL = 0, larga = 0, acesas = 0, tHud = 0, tFaixa = 0, posVista = 0, tMuda = 0, festa = 0, tClasse = 0, tFoco = 0, tMeta = -1, roupa = "", novo = false; /* X: a corrida; V: a que passa atrás do menu; F: o que se vê atrás da sala, com amigos */
  /* ---------- Mostradores ---------- */
  const torre = el("ol", { class: "bo-torre" }, "<li><b></b><i></i><span></span><em></em></li>".repeat(3)), linhas = [...torre.children], luzes = el("div", { class: "bo-luzes" }, "<i></i>".repeat(5)), faixa = el("div", { class: "bo-faixa" }, "<b></b><span></span>"), lados = ["e", "d"].map(l => el("i", { class: "bo-perto " + l })), nomes = [0, 1, 2].map(() => el("b", { class: "bo-nome r" })), cone = el("i", { class: "bo-cone" }, "Cone de ar"), chega = el("div", { class: "bo-chegada", "aria-hidden": "true" }, "<b></b><span></span>"), quadro = el("div", { class: "bo-corrida" });
  const pontos = ADVERSARIOS.map(q => { const n = el("i", { class: "r" }); n.style.background = cor(q); return n; }), mapa = raiz.querySelector(".bo-mapa"); mapa.querySelector(".f").before(...pontos); raiz.querySelector(".bo-hud").append(torre, luzes, faixa, ...lados, ...nomes); raiz.querySelector(".bo-vel").append(cone); D.placa.after(chega); D.tabela.after(quadro);
  function avisa(t, sub = "", tom = "", dura = 2.6) { poe(faixa.children[0], t); poe(faixa.children[1], sub); faixa.className = "bo-faixa on " + tom; tFaixa = dura; }

  /* ---------- Uma corrida ---------- */
  function monta(o) {
    const n = G.carros, X = LC.nova(Object.assign({ nivel: G.nivel, voltas: G.voltas, carros: n, lugar: G.partida === "frente" ? 1 : G.partida === "tras" ? n : Math.round(n / 2), semente: sorte(), nome: settings.name || "Tu" }, o));
    return prepara(X);
  }
  /* O que o ecrã precisa de saber de cada carro: a pintura (tinta) e a vaga dela na cena, o nome por extenso e o curto (rot).
     Contra o computador, quem joga leva sempre o carro da casa. Com amigos, cada pessoa tem a pintura que escolheu, e o adversário que ficou sem a sua leva a da casa. */
  function prepara(X, emprestada) {
    const g = X.gente, r = curtos(g.map(k => k.quem.nome)); X.foco = X.eu || X.ordem[0]; X.vistos = VAGAS.map(() => null);
    X.carros.forEach((k, j) => {
      k.a = copia({}, k.c); k.E = {}; k.cx = caixa(); k.tom = 1 + (j % 5 - 2) * .011; /* não há dois motores iguais */ k.nome = k.quem.nome; k.rot = k.eu ? "Tu" : k.gente ? r[g.indexOf(k)] : k.quem.curto;
      k.tinta = k.gente ? k.quem.c || "eu" : k.quem.id === emprestada ? "casa" : k.quem.id; k.vaga = VAGAS.indexOf(k.tinta); k.ponto = k.eu ? null : pontos[k.vaga];
    }); return X;
  }
  /* A corrida com amigos que chegou do servidor. ap: o lado deste aparelho (js/logic/aparelho.js). */
  function deAmigos(ap) { const R = ap.R; if (!R.rede) { R.rede = ap; prepara(R, ap.cfg.emprestada); } return R; }
  /* Pinta o carro de quem se segue e põe nas asas dos outros os nomes de quem lá vai. Sem corrida com amigos, fica tudo com as cores da casa. */
  function veste(X) {
    const f = X && X.foco, n = {}; if (f && f.tinta !== "eu") for (const k of X.carros) if (k !== f) n[k.tinta] = k.gente ? k.nome : k.quem.curto; const id = f && f.tinta !== "eu" ? JSON.stringify([f.tinta, f.nome, n]) : ""; if (id === roupa) return; roupa = id;
    J.cena().pinta(id ? Object.assign({ curto: f.gente ? f.nome : f.quem.curto }, EQUIPAS[f.tinta]) : null, n);
  }
  /* Um passo de todos. Quem volta à pista muda de sítio num instante: não se desenha a deslizar até lá. */
  function passa(X, m) { for (const k of X.carros) copia(k.a, k.c); if (X.rede) X.rede.passo(m); else LC.passo(X, m); for (const k of X.carros) if (Math.abs(k.c.x - k.a.x) + Math.abs(k.c.z - k.a.z) > 9) copia(k.a, k.c); }
  const interpola = (X, f) => { for (const k of X.carros) { entre(k.E, k.a, k.c, f); if (k.vaga >= 0) X.vistos[k.vaga] = k === X.foco ? null : k.E; } return X.vistos; };
  /* Quanto tempo há para andar nesta imagem. Contra o computador, o que passou. Com amigos, o que puser a corrida à hora do servidor: um desacerto pequeno desfaz-se aos poucos,
     sem se dar por ele; um grande (a app esteve escondida, a ligação mudou), ou depois de uma imagem que demorou, de uma vez. */
  function hora(X, sobra, dt) {
    const ap = X.rede; if (!ap) return sobra + dt; if (!ap.t0 || !ap.horas.certo) return sobra; const a = ap.alvo() - X.k, e = a - (sobra + dt) / DT;
    return dt > .09 || e > 15 || e < -15 ? Math.max(0, a) * DT : sobra + dt + lim(e * DT * .05, -.03 * dt, .03 * dt);
  }

  /* Segundos entre o carro a e o b, que vai atrás dele: há quanto tempo passou a por onde está b. */
  function fosso(a, b) { const d = a.prog - b.prog, P = X.P; if (d >= P.L) return Math.floor(d / P.L) + " v."; const perto = d / Math.max(12, b.c.v), t = LC.atraso(X, a, b.c); return (t >= 0 && t < perto * 3 + 2 ? t : perto).toFixed(1); }

  function trata(q) {
    if (q.tipo === "toque" && (q.a.eu || q.b.eu)) { const sm = J.som(); if (sm) sm.pancada(1.5 + q.forca * 1.4); if (q.forca > 1.5) vibrate(q.forca > 5 ? 40 : 18); }
    else if (q.tipo === "volta" && q.a.eu && !q.a.fim && q.a.feitas < X.voltas && !X.vencedor) { const k = q.a, sm = J.som(), rapida = X.melhor && X.melhor.quem === k && k.feitas > 1; avisa(k.feitas === X.voltas - 1 ? "Última volta" : "Volta " + (k.feitas + 1) + " de " + X.voltas, tempo(k.ultima * 1000) + (rapida ? ", a mais rápida" : ""), rapida ? "bom" : "", 3.2); if (sm) sm.apito(k.feitas === X.voltas - 1 ? 990 : 660, .14, .12); }
    else if (q.tipo === "fim" && q.a.eu) X.rede ? tMeta = 0 : chegada();
    else if (q.tipo === "fim" && q.a.gente && X.eu && !X.eu.fim) avisa(q.a.rot + " chegou", ord(q.a.pos) + " lugar", "", 2.2);
  }

  /* ---------- O que se vê enquanto se corre ---------- */
  function mostra() {
    const { eu, ordem: l, P } = X, c = eu.c, a = lim(eu.pos - 2, 0, Math.max(0, l.length - 3));
    poe(D.rel, ord(eu.pos)); poe(D.ult, X.voltas > 1 ? "Volta " + Math.min(X.voltas, eu.feitas + 1) + "/" + X.voltas : "Uma volta");
    linhas.forEach((n, j) => { const k = l[a + j]; n.hidden = !k; if (!k) return; const [p, tinta, nome, t] = n.children; n.className = k.eu ? "eu" : ""; poe(p, String(k.pos)); if (n._c !== k.tinta) { n._c = k.tinta; tinta.style.background = cor(k.tinta); } poe(nome, k.rot); poe(t, k.eu || X.t < 1.5 ? "" : k.fim ? "chegou" : k.pos < eu.pos ? fosso(k, eu) : fosso(eu, k)); });
    let e = 0, d = 0; for (const k of X.carros) {
      if (k.eu) continue; J.ponto(k.ponto, k.c.s); if (X.t < 3) continue; const ds = LC.entre(P, c, k.c), dd = k.c.d - c.d; if (ds > 2 || ds < -16 || dd > 7 || dd < -7 || dd > -1 && dd < 1) continue; const f = 1 - Math.max(0, -ds - 3) / 13; if (dd < 0) e = Math.max(e, f); else d = Math.max(d, f); /* quem vem de lado, onde a câmara não chega */
    }
    lados[0].style.opacity = e.toFixed(1); lados[1].style.opacity = d.toFixed(1); raiz.classList.toggle("cone", eu.ar > .4 && c.v > 40); if (X.camp >= 0) C.vivo(X, avisa);
    /* mudar de lugar só conta quando assenta: lado a lado, trocava-se a cada instante */
    if (X.t < 4) posVista = eu.pos; else if (eu.pos !== posVista) { if ((tMuda += .1) > .7) { const sobe = eu.pos < posVista, n = Math.abs(eu.pos - posVista), o = l[sobe ? eu.pos : eu.pos - 2]; posVista = eu.pos; tMuda = 0; if (o && !X.vencedor) { avisa(n > 1 ? (sobe ? "+" : "−") + n + " lugares" : sobe ? "Passaste " + oNome(o) : maiuscula(oNome(o)) + " passou-te", "", sobe ? "bom" : "mau", 2); const sm = J.som(); if (sm) sm.apito(sobe ? 1175 : 330, .1, .09); } } } else tMuda = 0;
  }
  function hud(dt) {
    if (tMeta >= 0 && (tMeta += dt) > (X.rede.confirmado ? .35 : 1.2)) return chegada(); /* com amigos, o lugar só se diz depois de o servidor o confirmar: alguém pode ter passado a meta primeiro sem ainda se saber aqui */
    if (tFaixa > 0 && (tFaixa -= dt) <= 0) faixa.className = "bo-faixa"; tHud -= dt; if (tHud <= 0 || !dt) { tHud = .1; mostra(); }
    /* os nomes por cima dos três mais próximos, à frente */
    let j = 0; const s = J.cena(), l = []; if (X.t > .5) for (const k of X.carros) { const p = k.eu ? null : s.onde(k.vaga); if (p && p[2] > 7 && p[2] < 90) l.push([k, p, k.rot.length * 4 + 9]); } l.sort((a, b) => a[1][2] - b[1][2]);
    for (let q = 0; q < l.length && j < 3; q++) {
      const [k, p, w] = l[q]; if (l.some((o, z) => z < q && o[3] && Math.abs(o[1][0] - p[0]) < o[2] + w && Math.abs(o[1][1] - p[1]) < 23)) continue; l[q][3] = true; /* o nome de quem vai mais longe não se escreve por cima do de quem vai mais perto */
      const n = nomes[j++]; if (n._q !== k.tinta) { n._q = k.tinta; n.style.setProperty("--m", cor(k.tinta)); } poe(n, k.rot); n.style.transform = "translate(" + p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px) translate(-50%,-100%)"; n.style.opacity = (lim((p[2] - 7) / 5, 0, 1) * lim((90 - p[2]) / 25, 0, 1)).toFixed(2);
    }
    for (; j < 3; j++) nomes[j].style.opacity = "0";
  }

  /* ---------- Os motores dos outros ----------
     De cada carro sabe-se o sítio, a distância e se se afasta ou aproxima: atrás dele o escape ouve-se aberto, à frente mais surdo, e quem passa muda de tom.
     Só têm voz os mais próximos; cada um fica com a sua até haver outros bem mais perto. */
  let vozes = [];
  function ouve(dt, dentro, motor) {
    const sm = J.som(); if (!sm || !X) return; const e = X.eu.E, na = X.fase === "grelha", l = X.carros.filter(k => !k.eu);
    for (const k of l) { const o = k.E; k.troca = na ? k.cx.parado(acesas ? 1 : 0, dt) : k.cx.anda(o, dt); k.dist = Math.hypot(o.x - e.x, o.z - e.z); } l.sort((a, b) => a.dist - b.dist);
    vozes = Array.from({ length: VOZES }, (_, j) => vozes[j] && l.indexOf(vozes[j]) >= 0 && l.indexOf(vozes[j]) <= VOZES ? vozes[j] : null); for (const k of l.slice(0, VOZES)) if (!vozes.includes(k)) { const j = vozes.indexOf(null); if (j >= 0) vozes[j] = k; }
    sm.pelotao(vozes.map(k => {
      if (!k) return null; const o = k.E, d = Math.max(1, k.dist), x = (o.x - e.x) / d, z = (o.z - e.z) / d, foge = x * (o.vx - e.vx) + z * (o.vz - e.vz), atras = .5 + .5 * (x * Math.cos(o.h) + z * Math.sin(o.h)), lado = (z * Math.cos(e.h) - x * Math.sin(e.h)) * d / (d * .7 + 3), n = X.carros.indexOf(k);
      return [n, k.cx.rpm * k.tom * (na ? 1 + .035 * Math.sin(tL * 2.3 + n * 1.9) : 1) * lim(1 / (1 + 1.3 * foge / 343), .75, 1.35), na ? acesas ? .8 : .15 : o.ac, k.troca, 3.8 / (4 + d) * (.5 + .5 * atras) * (dentro ? .8 : 1) * motor, lim(lado, -1, 1) * .85, (1800 + 9500 * Math.exp(-d / 70)) * (.55 + .45 * atras) * (dentro ? .7 : 1)];
    }));
  }

  /* ---------- A partida ----------
     Cinco luzes, uma de cada vez; quando se apagam, é partir. Ninguém sabe quando: quem joga está preso até lá, por isso não há falsas partidas. */
  const lugarNaGrelha = () => X.eu.pos === 1 ? "Partes à frente" : "Partes em " + ord(X.eu.pos), ARRANCA = "Arranca quando as luzes se apagarem";
  function nova(ap) {
    const q = !ap && G.camp ? C.proxima() : null; X = ap ? deAmigos(ap) : monta(q && q.op); X.camp = q ? q.n : -1; if (q) C.comeca(X); X.foco = X.eu; veste(X); tL = acesas = tHud = tMuda = festa = 0; tMeta = -1; larga = LUZ1 + LUZ * 4 + .7 + Math.random() * 1.3; posVista = X.eu.pos; for (const p of pontos) p.hidden = !X.carros.some(k => k.ponto === p); [...luzes.children].forEach(n => { n.className = ""; }); luzes.className = "bo-luzes"; raiz.classList.remove("festa"); chega.className = "bo-chegada";
    avisa(lugarNaGrelha(), ap ? "À espera de quem ainda está a abrir a pista" : q && C.naGrelha() || ARRANCA, "", ap ? 1e9 : larga - .2); D.fala.textContent = "Partes em " + ord(X.eu.pos) + " de " + X.carros.length + "."; mostra(); return X.eu.c;
  }
  /* a cada imagem, na grelha; devolve verdadeiro quando se pode partir. Com amigos, a hora é a do servidor: as luzes apagam-se ao mesmo tempo em todos os aparelhos. */
  function grelha(dt) {
    const ap = X.rede; if (!ap) tL += dt; else { if (!ap.t0 || !ap.horas.certo) return false; const antes = tL; larga = LUZ1 + LUZ * 4 + ap.segura / 1000; tL = larga + ap.alvo() / 60; if (tL > larga + 1) { luzes.className = "bo-luzes fora"; faixa.className = "bo-faixa"; tFaixa = 0; ap.larga(); return true; } /* já ia a meio */ if (!antes) avisa(lugarNaGrelha(), ARRANCA, "", Math.max(.1, larga - tL - .2)); }
    const n = lim(Math.floor((tL - LUZ1) / LUZ) + 1, 0, 5), sm = J.som(); if (n > acesas) { luzes.children[n - 1].className = "on"; acesas = n; if (sm) sm.apito(495, .12, .14); }
    if (tL < larga) return false; luzes.className = "bo-luzes fora"; if (ap) ap.larga(); else LC.larga(X); if (sm) sm.apito(990, .35, .2); vibrate(30); return true;
  }

  /* ---------- A chegada ----------
     O melhor lugar em cada nível só se guarda contra o computador, e fora do campeonato, que tem as contas dele. Com amigos, a corrida pode acabar antes de se lá chegar, se quem ganhou já chegou há muito. */
  const lugar = () => X.eu.pos === 1 ? "Vitória" : ord(X.eu.pos) + " lugar";
  function chegada() {
    const eu = X.eu, n = X.carros.length, id = J.pista() + ":" + G.nivel, r = melhorEm(G.nivel) || { vezes: 0, vitorias: 0 }, sm = J.som(), so = !X.rede && X.camp < 0; tMeta = -1; novo = so && (!r.pos || eu.pos < r.pos || eu.pos === r.pos && n > r.de);
    if (X.camp >= 0) C.chegou(X); if (so) { r.vezes = (+r.vezes || 0) + 1; r.vitorias = (+r.vitorias || 0) + (eu.pos === 1 ? 1 : 0); if (novo) { r.pos = eu.pos; r.de = n; } M.corridas[id] = r; guarda(); }
    festa = FESTA; tClasse = 0; sobra = 0; faixa.className = "bo-faixa"; poe(chega.children[0], eu.pos === 1 ? "Vitória!" : lugar()); poe(chega.children[1], !eu.fim ? "A corrida acabou" : (X.rede ? voltas(X.voltas) + " em " : X.camp >= 0 ? C.pontos(eu.pos) + (eu.pos < 10 ? " pontos, " : " ponto, ") : X.N.nome + ", ") + tempo(eu.fim * 1000)); chega.className = "bo-chegada on" + (eu.pos === 1 ? " um" : ""); raiz.classList.add("festa"); raiz.classList.remove("cone"); J.acaba();
    D.fala.textContent = "Acabaste em " + ord(eu.pos) + " de " + n + "."; if (eu.pos === 1) fx.confetti(); vibrate(eu.pos === 1 ? [30, 50, 30, 50, 70] : 40); if (sm) (eu.pos === 1 ? [784, 988, 1175, 1568] : eu.pos <= 3 ? [784, 988, 1175] : [784, 659]).forEach((f, j) => setTimeout(() => { const s = J.som(); if (s && X) s.apito(f, .24, .14); }, j * 130));
  }
  /* Depois da meta a corrida continua na televisão, com o carro de quem joga a guiar-se sozinho, até chegarem todos; e atrás do menu corre outra. */
  function televisao(X, dt, pinta = true) {
    if (X.rede && X.fase === "grelha") { sobra = 0; if (X.rede.t0 && X.rede.horas.certo && X.rede.alvo() >= 0) X.rede.larga(); } else sobra = X.rede ? hora(X, sobra, dt) : Math.min(sobra + dt, .2);
    for (let n = 0; sobra >= DT && n < DEPRESSA; n++) { passa(X); if (X === V || X === F) X.avisos.length = 0; else { for (const q of X.avisos) if (q.tipo !== "toque") trata(q); X.avisos.length = 0; } sobra -= DT; }
    if (X.rede) segue(X, dt); veste(X); if (pinta) { const l = interpola(X, Math.min(1, sobra / DT)); J.cena().desenha(X.foco.E, dt, null, null, true, l); }
  }
  /* Com amigos, quem já chegou (ou só entra na próxima) vê os que ainda correm: primeiro as pessoas, por ordem. Não se anda sempre a trocar de carro. */
  function segue(X, dt) {
    const eu = X.eu, f = X.foco; tFoco -= dt; if (eu && (!eu.fim || festa > 0 || X.t - eu.fim < 4)) { tFoco = 0; if (f !== eu) muda(eu); return; } if (f.fim ? X.t - f.fim < 2.5 : tFoco > 0) return;
    const m = X.ordem.find(k => k.gente && !k.fim) || X.ordem.find(k => !k.fim) || f; if (m !== f) muda(m); function muda(k) { X.foco = k; tFoco = 8; J.cena().salta(); }
  }
  function depois(dt, pinta) { televisao(X, dt, pinta); if (festa > 0 && X.camp >= 0) C.adianta(3); if (festa > 0 && (festa -= dt) <= 0) { raiz.classList.remove("festa"); if (X.camp >= 0) { C.fecha(X); X.pronta = true; } J.resultado(); } else if (festa <= 0 && (tClasse -= dt) <= 0 && !X.pronta) { tClasse = .4; X.pronta = X.rede ? X.rede.final : X.fase === "fim"; classe(); } }
  /* Atrás do menu passa uma corrida qualquer. Na sala com amigos estão, parados na grelha, os carros de quem lá está; ou a corrida que já começou, para quem só entra na próxima. */
  function montra(dt) {
    if (F && F.P === J.P()) { if (F.rede) televisao(F, dt); else { veste(F); const l = interpola(F, 0); J.cena().desenha(F.foco.E, dt, null, null, "grelha", l); } return F.foco.E; }
    if (!V || V.P !== J.P()) V = monta({ voltas: 999 }), LC.larga(V), sobra = 0, J.cena().salta(); televisao(V, dt); return V.eu.E;
  }
  /* o: { ap } a corrida que está a decorrer; { gente: [{ id, nome, c }], meu } quem está na sala; nada, a corrida qualquer */
  function fundo(o) { const antes = F; F = !o ? null : o.ap ? deAmigos(o.ap) : prepara(LC.nova({ gente: o.gente, rivais: [], lugar: 1, meu: o.meu })); if (!antes !== !F || F && F.rede !== antes.rede) { J.cena().salta(); sobra = 0; } }

  /* ---------- Classificação: na pausa, como vai; no fim, como ficou (no campeonato, com os pontos que cada um ganhou) ---------- */
  function tempoDe(X, k, j) {
    const w = X.vencedor, l = X.ordem[0]; if (!w) return X.t < 1.5 ? "" : j ? "+" + fosso(l, k).replace("+", "") : "Volta " + Math.min(X.voltas, l.feitas + 1); if (k === w) return tempo(w.fim * 1000);
    return !k.fim ? "a chegar" : k.feitas < w.feitas ? "+" + voltas(w.feitas - k.feitas) : "+" + (k.fim - w.fim).toFixed(3);
  }
  let lista = null;
  function classe() {
    const F = X.final || X, pontos = !!X.final; if (!lista || lista.children.length !== F.ordem.length || !lista.isConnected || pontos !== lista.classList.contains("com-pontos")) { quadro.innerHTML = ""; lista = el("ol", { class: "bo-classe" + (pontos ? " com-pontos" : "") }, F.ordem.map(() => "<li><b></b><i></i><span></span><em></em>" + (pontos ? "<strong></strong>" : "") + "</li>").join("")); quadro.appendChild(lista); }
    F.ordem.forEach((k, j) => { const n = lista.children[j], [p, c, nome, t, u] = n.children; n.className = (k.eu ? "eu" : "") + (F.vencedor && !k.fim ? " falta" : ""); poe(p, String(j + 1)); c.style.background = cor(k.tinta); poe(nome, k.nome); poe(t, tempoDe(F, k, j)); if (u) poe(u, C.pontos(j + 1)); });
  }

  /* ---------- Escolher a corrida ----------
     Ao alto, uma corrida ou o campeonato; depois, o que cada um deixa escolher. */
  function qual() {
    const n = el("div", { class: "bo-qual", role: "group", "aria-label": "O que queres correr" }); for (const [v, t] of [[false, "Uma corrida"], [true, "Campeonato"]]) { const b = el("button", { type: "button", "aria-pressed": String(G.camp === v) }, t); b.onclick = () => { if (G.camp === v) return; G.camp = v; guarda(); sound.tap(); J.painel(); const f = quadro.querySelector('.bo-qual [aria-pressed="true"]'); if (raiz.dataset.via === "teclas") f.focus(); }; n.appendChild(b); } return n;
  }
  function escolhas() {
    const muda = (k, v, outra) => { if (G[k] === v) return; G[k] = v; guarda(); sound.tap(); if (outra) V = null; if (G.camp) C.capa(); marca(); }, grupos = [];
    const marca = () => { for (const [k, l] of grupos) for (const [n, v] of l) n.setAttribute("aria-checked", String(G[k] === v)); };
    const niveis = el("div", { class: "bo-niveis", role: "radiogroup", "aria-label": "Dificuldade" }), l = LC.NIVEIS.map((n, j) => { const r = melhorEm(n.id), [t, sim] = G.camp ? C.taca(n.id) : !r ? ["Por correr", false] : r.pos === 1 ? ["Ganhaste", true] : [ord(r.pos) + " lugar", false], b = el("button", { type: "button", role: "radio" }, '<i class="n' + (j + 1) + '"></i><b>' + n.nome + "</b><small>" + t + "</small>"); if (sim) b.classList.add("ganhou"); b.onclick = () => muda("nivel", n.id, true); niveis.appendChild(b); return [b, n.id]; }); grupos.push(["nivel", l]); quadro.appendChild(niveis);
    for (const [k, nome, op] of [["voltas", "Voltas", VOLTAS.map(v => [v, v])], ["carros", "Carros", CARROS.map(v => [v, v])], ["partida", "Partida", PARTIDAS]].slice(0, G.camp ? 1 : 3)) { const d = el("div", { class: "bo-escolha", role: "radiogroup", "aria-label": nome }, "<span>" + nome + "</span><div></div>"), z = d.querySelector("div"); grupos.push([k, op.map(([v, t]) => { const b = el("button", { type: "button", role: "radio" }, String(t)); b.onclick = () => muda(k, v, k !== "voltas"); z.appendChild(b); return [b, v]; })]); quadro.appendChild(d); }
    marca();
  }
  /* No menu, devolve o botão grande, se não for o de sempre: [o que diz, o que faz, o desenho]. */
  function painel(modo) {
    if (modo === "menu") { lista = null; quadro.innerHTML = ""; quadro.appendChild(qual()); if (G.camp) return C.painel(quadro, escolhas); escolhas(); return null; }
    const eu = X.eu, sobe = LC.NIVEIS[LC.NIVEIS.indexOf(X.N) + 1]; poe(D.perg, "Classificação"); classe(); poe(D.sub, X.rede && modo === "pausa" ? "A corrida não para: o computador conduz por ti." : X.camp >= 0 ? C.onde(X.camp) + ", " + X.P.nome.replace(/^Circuito d[ao] /, "") : (X.rede ? X.P.nome.replace(/^Circuito d[ao] /, "") : X.N.nome) + ", " + voltas(X.voltas) + (modo === "fim" ? ", " + X.carros.length + " carros" : ""));
    if (modo === "pausa") { D.dados.textContent = X.t ? "Vais em " + ord(eu.pos) + (X.voltas > 1 ? ", na volta " + Math.min(X.voltas, eu.feitas + 1) : "") : ""; return; }
    poe(D.capa, lugar()); D.dados.textContent = !eu.melhor ? "" : "Melhor volta: " + tempo(eu.melhor * 1000) + (X.melhor.quem === eu ? ", a mais rápida" : "") + (novo && eu.pos > 1 && melhorEm(X.N.id).vezes > 1 ? ". Nunca tinhas ficado tão à frente." : "");
    if (X.rede) return J.amigos().fim(partilha); if (X.camp >= 0) { J.bt("Ver o campeonato", J.menu, "primary"); J.bt("Partilhar", partilha, "", ui.ICON.share); return; } const acima = eu.pos === 1 && sobe; if (acima) J.bt("Subir a " + sobe.nome, () => { G.nivel = sobe.id; guarda(); J.parte(); }, "primary", J.ICO.sobe); J.bt("Outra vez", J.parte, acima ? "" : "primary", J.ICO.outra); J.bt("Menu", J.menu, "", J.ICO.opcoes); J.bt("Partilhar", partilha, "", ui.ICON.share);
  }
  function partilha() {
    const eu = X.eu, n = X.carros.length, com = X.rede ? X.gente.filter(k => k !== eu).map(k => k.nome) : [], l = [com.length ? "Com " + (com.length > 4 ? com.length + " amigos" : rol(com)) : "Dificuldade: " + X.N.nome.toLowerCase(), voltas(X.voltas) + (eu.fim ? " em " + tempo(eu.fim * 1000) : "")].concat(eu.melhor ? "Melhor volta: " + tempo(eu.melhor * 1000) : []);
    Sala.share({ title: "Bólide", sub: X.P.nome, big: ord(eu.pos), unit: "de " + n, lines: l, text: "Bólide · " + X.P.nome + "\n" + (eu.pos === 1 ? "Ganhei a corrida" : "Acabei em " + ord(eu.pos) + " de " + n) + (com.length ? ", " + l[0].toLowerCase()[0] + l[0].slice(1) + "\n" + l[1] : " (" + X.N.nome.toLowerCase() + ", " + voltas(X.voltas) + ")") + "\n" + (l[2] ? l[2] + "\n" : "") + "Fazes melhor?\n" + Sala.SITE });
  }

  return {
    get X() { return X; }, get V() { return V; }, get F() { return F; }, G, quadro, nova, grelha, hud, painel, depois, montra, fundo, interpola, avisa, ouve, classe, hora: (sobra, dt) => hora(X, sobra, dt), get luzes() { return acesas; },
    passo(m) { passa(X, X.eu.fim ? null : m); for (const q of X.avisos) trata(q); X.avisos.length = 0; },
    acabou() { if (X && X.rede && !X.eu.fim && !festa) chegada(); }, /* o servidor deu a corrida por acabada antes de se chegar à meta */
    guia: () => LC.guia(X), /* os pedais de quem escolheu não os ter: guarda distância a quem vai à frente */
    /* o que mostra o volante, na cabina */
    painelDoVolante() { const eu = X.eu, o = X.ordem[eu.pos === 1 ? 1 : eu.pos - 2]; return { nome: ord(eu.pos), cone: eu.ar > .4 && eu.c.v > 40, dif: eu.pos === 1 ? -1 : 1, difT: X.t < 1.5 || !o ? "--" : eu.pos === 1 ? fosso(eu, o) : fosso(o, eu), tempo: relogio() }; },
    /* o campeonato: se está escolhido, em que circuito é a próxima corrida e qual é, com que luz se corre (a da corrida em que se está ou a da próxima), e os botões que junta ao menu */
    get camp() { return G.camp; }, circuito: () => G.camp ? C.circuito() : "", onde: () => "Corrida " + (C.proxima().n + 1), luz: () => X ? X.camp >= 0 ? C.luz(X.camp) : "" : G.camp ? C.luz() : "", mais() { if (G.camp) C.mais(); },
    larga() { const sm = J.som(); if (sm && X) sm.pelotao([]); if (X && X.camp >= 0) C.deixa(X); X = null; veste(null); tMeta = -1; festa = 0; vozes = []; faixa.className = "bo-faixa"; chega.className = "bo-chegada"; for (const n of nomes) n.style.opacity = "0"; raiz.classList.remove("cone", "festa"); },
    outraPista() { V = null; X = null; F = null; }
  };
  function relogio() { const t = Math.max(0, X.t - X.eu.tVolta), m = t / 60 | 0; return m + ":" + (Math.floor((t - m * 60) * 10) / 10).toFixed(1).padStart(4, "0"); }
}
