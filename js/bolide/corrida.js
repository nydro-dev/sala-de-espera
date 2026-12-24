/* Bólide — as corridas contra o computador, no ecrã: escolher a corrida, as cinco luzes, a classificação ao vivo, os avisos, a chegada e o resultado.
   Quem decide a corrida é js/logic/corrida.js; o carro, os comandos, as câmaras e o relógio são os do jogo.js, que chama daqui o que é só das corridas. */
import "../logic/corrida.js";
import { cor } from "./rivais.js";
import { caixa } from "./som.js";
import { VOZES } from "./motor.js";

const LC = SalaLogica.corrida, { DT } = SalaLogica.bolide, { el, esc, settings, sound, vibrate, ui, fx } = Sala, lim = (v, a, b) => v < a ? a : v > b ? b : v;
const VOLTAS = [1, 3, 5, 10], CARROS = [2, 4, 6, 8, 10], PARTIDAS = [["frente", "À frente"], ["meio", "A meio"], ["tras", "Em último"]];
const LUZ1 = .9, LUZ = .6, FESTA = 2.8; /* segundos até à primeira luz, entre luzes, e a ver o carro passar a meta antes do resultado */
const oNome = q => (/^d[ao] /.test(q.curto) ? q.nome : q.curto), ord = n => n + ".º", voltas = n => n === 1 ? "1 volta" : n + " voltas", sorte = () => 1 + Math.floor(Math.random() * 2147483645);
export const ADVERSARIOS = LC.RIVAIS;

/* J: o que o jogo.js empresta. Devolve o que ele chama a cada passo, a cada imagem e em cada ecrã. */
export function corridas(J) {
  const { R: raiz, D, M, guarda, poe, copia, entre, tempo } = J, g0 = M.corrida && typeof M.corrida === "object" ? M.corrida : {}, um = (v, l, o) => l.includes(v) ? v : o;
  /* a última corrida que se escolheu, e o melhor lugar em cada circuito e nível; o que está guardado pode vir de uma importação */
  const G = M.corrida = { nivel: um(g0.nivel, LC.NIVEIS.map(n => n.id), "facil"), voltas: um(g0.voltas, VOLTAS, 3), carros: um(g0.carros, CARROS, 10), partida: um(g0.partida, PARTIDAS.map(p => p[0]), "meio") };
  if (!M.corridas || typeof M.corridas !== "object" || Array.isArray(M.corridas)) M.corridas = {};
  const melhorEm = n => { const r = M.corridas[J.pista() + ":" + n]; return r && r.pos >= 1 && r.pos <= r.de && r.de <= LC.MAX ? r : null; };

  let X = null, V = null, sobra = 0, tL = 0, larga = 0, acesas = 0, tHud = 0, tFaixa = 0, posVista = 0, tMuda = 0, festa = 0, tClasse = 0, novo = false; /* X: a corrida; V: a que passa atrás do menu */
  /* ---------- Mostradores ---------- */
  const torre = el("ol", { class: "bo-torre" }, "<li><b></b><i></i><span></span><em></em></li>".repeat(3)), linhas = [...torre.children], luzes = el("div", { class: "bo-luzes" }, "<i></i>".repeat(5)), faixa = el("div", { class: "bo-faixa" }, "<b></b><span></span>"), lados = ["e", "d"].map(l => el("i", { class: "bo-perto " + l })), nomes = [0, 1, 2].map(() => el("b", { class: "bo-nome r" })), cone = el("i", { class: "bo-cone" }, "Cone de ar"), chega = el("div", { class: "bo-chegada", "aria-hidden": "true" }, "<b></b><span></span>"), quadro = el("div", { class: "bo-corrida" });
  const pontos = LC.RIVAIS.map(q => { const n = el("i", { class: "r" }); n.style.background = cor(q); return n; }), mapa = raiz.querySelector(".bo-mapa"); mapa.querySelector(".f").before(...pontos); raiz.querySelector(".bo-hud").append(torre, luzes, faixa, ...lados, ...nomes); raiz.querySelector(".bo-vel").append(cone); D.placa.after(chega); D.tabela.after(quadro);
  function avisa(t, sub = "", tom = "", dura = 2.6) { poe(faixa.children[0], t); poe(faixa.children[1], sub); faixa.className = "bo-faixa on " + tom; tFaixa = dura; }

  /* ---------- Uma corrida ---------- */
  function monta(o) {
    const n = G.carros, X = LC.nova(Object.assign({ nivel: G.nivel, voltas: G.voltas, carros: n, lugar: G.partida === "frente" ? 1 : G.partida === "tras" ? n : Math.round(n / 2), semente: sorte(), nome: settings.name || "Tu" }, o));
    X.carros.forEach((k, j) => { k.a = copia({}, k.c); k.E = {}; k.cx = caixa(); k.tom = 1 + (j % 5 - 2) * .011; }); /* tom: não há dois motores iguais */ X.vistos = LC.RIVAIS.map(q => { const k = X.carros.find(c => c.quem === q); if (k) k.ponto = pontos[LC.RIVAIS.indexOf(q)]; return k ? k.E : null; }); return X;
  }
  /* Um passo de todos. Quem volta à pista muda de sítio num instante: não se desenha a deslizar até lá. */
  function passa(X, m) { for (const k of X.carros) copia(k.a, k.c); LC.passo(X, m); for (const k of X.carros) if (Math.abs(k.c.x - k.a.x) + Math.abs(k.c.z - k.a.z) > 9) copia(k.a, k.c); }
  const interpola = (X, f) => { for (const k of X.carros) entre(k.E, k.a, k.c, f); return X.vistos; };

  /* Segundos entre o carro a e o b, que vai atrás dele: há quanto tempo passou a por onde está b. */
  function fosso(a, b) { const d = a.prog - b.prog, P = X.P; if (d >= P.L) return Math.floor(d / P.L) + " v."; const perto = d / Math.max(12, b.c.v), t = LC.atraso(X, a, b.c); return (t >= 0 && t < perto * 3 + 2 ? t : perto).toFixed(1); }

  function trata(q) {
    if (q.tipo === "toque" && (q.a.eu || q.b.eu)) { const sm = J.som(); if (sm) sm.pancada(1.5 + q.forca * 1.4); if (q.forca > 1.5) vibrate(q.forca > 5 ? 40 : 18); }
    else if (q.tipo === "volta" && q.a.eu && !q.a.fim && q.a.feitas < X.voltas && !X.vencedor) { const k = q.a, sm = J.som(), rapida = X.melhor && X.melhor.quem === k && k.feitas > 1; avisa(k.feitas === X.voltas - 1 ? "Última volta" : "Volta " + (k.feitas + 1) + " de " + X.voltas, tempo(k.ultima * 1000) + (rapida ? ", a mais rápida" : ""), rapida ? "bom" : "", 3.2); if (sm) sm.apito(k.feitas === X.voltas - 1 ? 990 : 660, .14, .12); }
    else if (q.tipo === "fim" && q.a.eu) chegada();
  }

  /* ---------- O que se vê enquanto se corre ---------- */
  function mostra() {
    const { eu, ordem: l, P } = X, C = eu.c, a = lim(eu.pos - 2, 0, Math.max(0, l.length - 3));
    poe(D.rel, ord(eu.pos)); poe(D.ult, X.voltas > 1 ? "Volta " + Math.min(X.voltas, eu.feitas + 1) + "/" + X.voltas : "Uma volta");
    linhas.forEach((n, j) => { const k = l[a + j]; n.hidden = !k; if (!k) return; const [p, c, nome, t] = n.children; n.className = k.eu ? "eu" : ""; poe(p, String(k.pos)); if (n._c !== k.quem.id) { n._c = k.quem.id; c.style.background = cor(k.quem.id); } poe(nome, k.quem.curto); poe(t, k.eu || X.t < 1.5 ? "" : k.fim ? "chegou" : k.pos < eu.pos ? fosso(k, eu) : fosso(eu, k)); });
    let e = 0, d = 0; for (const k of X.carros) {
      if (k.eu) continue; J.ponto(k.ponto, k.c.s); if (X.t < 3) continue; const ds = LC.entre(P, C, k.c), dd = k.c.d - C.d; if (ds > 2 || ds < -16 || dd > 7 || dd < -7 || dd > -1 && dd < 1) continue; const f = 1 - Math.max(0, -ds - 3) / 13; if (dd < 0) e = Math.max(e, f); else d = Math.max(d, f); /* quem vem de lado, onde a câmara não chega */
    }
    lados[0].style.opacity = e.toFixed(1); lados[1].style.opacity = d.toFixed(1); raiz.classList.toggle("cone", eu.ar > .4 && C.v > 40);
    /* mudar de lugar só conta quando assenta: lado a lado, trocava-se a cada instante */
    if (X.t < 4) posVista = eu.pos; else if (eu.pos !== posVista) { if ((tMuda += .1) > .7) { const sobe = eu.pos < posVista, n = Math.abs(eu.pos - posVista), o = l[sobe ? eu.pos : eu.pos - 2]; posVista = eu.pos; tMuda = 0; if (o && !X.vencedor) { avisa(n > 1 ? (sobe ? "+" : "−") + n + " lugares" : sobe ? "Passaste o " + oNome(o.quem) : "O " + oNome(o.quem) + " passou-te", "", sobe ? "bom" : "mau", 2); const sm = J.som(); if (sm) sm.apito(sobe ? 1175 : 330, .1, .09); } } } else tMuda = 0;
  }
  function hud(dt) {
    if (tFaixa > 0 && (tFaixa -= dt) <= 0) faixa.className = "bo-faixa"; tHud -= dt; if (tHud <= 0 || !dt) { tHud = .1; mostra(); }
    /* os nomes por cima dos três mais próximos, à frente */
    let j = 0; const s = J.cena(), l = []; if (X.t > .5) for (const k of X.carros) { const p = k.eu ? null : s.onde(LC.RIVAIS.indexOf(k.quem)); if (p && p[2] > 7 && p[2] < 90) l.push([k, p, k.quem.curto.length * 4 + 9]); } l.sort((a, b) => a[1][2] - b[1][2]);
    for (let q = 0; q < l.length && j < 3; q++) {
      const [k, p, w] = l[q]; if (l.some((o, z) => z < q && o[3] && Math.abs(o[1][0] - p[0]) < o[2] + w && Math.abs(o[1][1] - p[1]) < 23)) continue; l[q][3] = true; /* o nome de quem vai mais longe não se escreve por cima do de quem vai mais perto */
      const n = nomes[j++]; if (n._q !== k.quem.id) { n._q = k.quem.id; n.style.setProperty("--m", cor(k.quem.id)); } poe(n, k.quem.curto); n.style.transform = "translate(" + p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px) translate(-50%,-100%)"; n.style.opacity = (lim((p[2] - 7) / 5, 0, 1) * lim((90 - p[2]) / 25, 0, 1)).toFixed(2);
    }
    for (; j < 3; j++) nomes[j].style.opacity = "0";
  }

  /* ---------- Os motores dos outros ----------
     De cada carro sabe-se o sítio, a distância e se se afasta ou aproxima: atrás dele o escape ouve-se aberto, à frente mais surdo, e quem passa muda de tom.
     Só têm voz os mais próximos; cada um fica com a sua até haver outros bem mais perto. */
  let vozes = [];
  function ouve(dt, dentro, motor) {
    const sm = J.som(); if (!sm || !X) return; const e = X.eu.E, na = X.fase === "grelha", l = X.carros.filter(k => !k.eu);
    for (const k of l) { const o = k.E; k.troca = na ? k.cx.parado(acesas ? 1 : 0, dt) : k.cx.anda(o, dt); k.longe = Math.hypot(o.x - e.x, o.z - e.z); } l.sort((a, b) => a.longe - b.longe);
    vozes = Array.from({ length: VOZES }, (_, j) => vozes[j] && l.indexOf(vozes[j]) >= 0 && l.indexOf(vozes[j]) <= VOZES ? vozes[j] : null); for (const k of l.slice(0, VOZES)) if (!vozes.includes(k)) { const j = vozes.indexOf(null); if (j >= 0) vozes[j] = k; }
    sm.pelotao(vozes.map(k => {
      if (!k) return null; const o = k.E, d = Math.max(1, k.longe), x = (o.x - e.x) / d, z = (o.z - e.z) / d, foge = x * (o.vx - e.vx) + z * (o.vz - e.vz), atras = .5 + .5 * (x * Math.cos(o.h) + z * Math.sin(o.h)), lado = (z * Math.cos(e.h) - x * Math.sin(e.h)) * d / (d * .7 + 3), n = X.carros.indexOf(k);
      return [n, k.cx.rpm * k.tom * (na ? 1 + .035 * Math.sin(tL * 2.3 + n * 1.9) : 1) * lim(1 / (1 + 1.3 * foge / 343), .75, 1.35), na ? acesas ? .8 : .15 : o.ac, k.troca, 3.8 / (4 + d) * (.5 + .5 * atras) * (dentro ? .8 : 1) * motor, lim(lado, -1, 1) * .85, (1800 + 9500 * Math.exp(-d / 70)) * (.55 + .45 * atras) * (dentro ? .7 : 1)];
    }));
  }

  /* ---------- A partida ----------
     Cinco luzes, uma de cada vez; quando se apagam, é partir. Ninguém sabe quando: quem joga está preso até lá, por isso não há falsas partidas. */
  function nova() {
    X = monta(); tL = acesas = tHud = tMuda = festa = 0; larga = LUZ1 + LUZ * 4 + .7 + Math.random() * 1.3; posVista = X.eu.pos; for (const p of pontos) p.hidden = !X.carros.some(k => k.ponto === p); [...luzes.children].forEach(n => { n.className = ""; }); luzes.className = "bo-luzes"; raiz.classList.remove("festa"); chega.className = "bo-chegada";
    avisa(X.eu.pos === 1 ? "Partes à frente" : "Partes em " + ord(X.eu.pos), "Arranca quando as luzes se apagarem", "", larga - .2); D.fala.textContent = "Partes em " + ord(X.eu.pos) + " de " + X.carros.length + "."; mostra(); return X.eu.c;
  }
  /* a cada imagem, na grelha; devolve verdadeiro quando se pode partir */
  function grelha(dt) {
    tL += dt; const n = lim(Math.floor((tL - LUZ1) / LUZ) + 1, 0, 5), sm = J.som(); if (n > acesas) { luzes.children[n - 1].className = "on"; acesas = n; if (sm) sm.apito(495, .12, .14); }
    if (tL < larga) return false; luzes.className = "bo-luzes fora"; LC.larga(X); if (sm) sm.apito(990, .35, .2); vibrate(30); return true;
  }

  /* ---------- A chegada ---------- */
  function chegada() {
    const eu = X.eu, n = X.carros.length, id = J.pista() + ":" + G.nivel, r = melhorEm(G.nivel) || { vezes: 0, vitorias: 0 }, sm = J.som(); novo = !r.pos || eu.pos < r.pos || eu.pos === r.pos && n > r.de;
    r.vezes = (+r.vezes || 0) + 1; r.vitorias = (+r.vitorias || 0) + (eu.pos === 1 ? 1 : 0); if (novo) { r.pos = eu.pos; r.de = n; } M.corridas[id] = r; guarda();
    festa = FESTA; tClasse = 0; sobra = 0; faixa.className = "bo-faixa"; poe(chega.children[0], eu.pos === 1 ? "Vitória!" : ord(eu.pos) + " lugar"); poe(chega.children[1], X.N.nome + ", " + tempo(eu.fim * 1000)); chega.className = "bo-chegada on" + (eu.pos === 1 ? " um" : ""); raiz.classList.add("festa"); raiz.classList.remove("cone"); J.acaba();
    D.fala.textContent = "Acabaste em " + ord(eu.pos) + " de " + n + "."; if (eu.pos === 1) fx.confetti(); vibrate(eu.pos === 1 ? [30, 50, 30, 50, 70] : 40); if (sm) (eu.pos === 1 ? [784, 988, 1175, 1568] : eu.pos <= 3 ? [784, 988, 1175] : [784, 659]).forEach((f, j) => setTimeout(() => { const s = J.som(); if (s && X) s.apito(f, .24, .14); }, j * 130));
  }
  /* Depois da meta a corrida continua na televisão, com o carro de quem joga a guiar-se sozinho, até chegarem todos; e atrás do menu corre outra. */
  function televisao(X, dt, pinta = true) { sobra = Math.min(sobra + dt, .2); while (sobra >= DT) { passa(X); if (X === V) X.avisos.length = 0; else { for (const q of X.avisos) if (q.tipo !== "toque") trata(q); X.avisos.length = 0; } sobra -= DT; } if (pinta) J.cena().desenha(X.eu.E, dt, null, null, true, interpola(X, sobra / DT)); }
  function depois(dt, pinta) { televisao(X, dt, pinta); if (festa > 0 && (festa -= dt) <= 0) { raiz.classList.remove("festa"); J.resultado(); } else if (festa <= 0 && (tClasse -= dt) <= 0 && !X.pronta) { tClasse = .4; X.pronta = X.fase === "fim"; classe(); } }
  function montra(dt) { if (!V || V.P !== J.P()) V = monta({ voltas: 999 }), LC.larga(V), sobra = 0, J.cena().salta(); televisao(V, dt); return V.eu.E; }

  /* ---------- Classificação: na pausa, como vai; no fim, como ficou ---------- */
  function tempoDe(k, j) {
    const w = X.vencedor, l = X.ordem[0]; if (!w) return X.t < 1.5 ? "" : j ? "+" + fosso(l, k).replace("+", "") : "Volta " + Math.min(X.voltas, l.feitas + 1); if (k === w) return tempo(w.fim * 1000);
    return !k.fim ? "a chegar" : k.feitas < w.feitas ? "+" + voltas(w.feitas - k.feitas) : "+" + (k.fim - w.fim).toFixed(3);
  }
  let lista = null;
  function classe() {
    if (!lista || lista.children.length !== X.ordem.length || !lista.isConnected) { quadro.innerHTML = ""; lista = el("ol", { class: "bo-classe" }, X.ordem.map(() => "<li><b></b><i></i><span></span><em></em></li>").join("")); quadro.appendChild(lista); }
    X.ordem.forEach((k, j) => { const n = lista.children[j], [p, c, nome, t] = n.children; n.className = (k.eu ? "eu" : "") + (X.vencedor && !k.fim ? " falta" : ""); poe(p, String(j + 1)); c.style.background = cor(k.quem.id); poe(nome, k.quem.nome); poe(t, tempoDe(k, j)); });
  }

  /* ---------- Escolher a corrida ---------- */
  function escolhas() {
    lista = null; quadro.innerHTML = ""; const muda = (k, v, outra) => { if (G[k] === v) return; G[k] = v; guarda(); sound.tap(); if (outra) V = null; marca(); }, grupos = [];
    const marca = () => { for (const [k, l] of grupos) for (const [n, v] of l) n.setAttribute("aria-checked", String(G[k] === v)); };
    const niveis = el("div", { class: "bo-niveis", role: "radiogroup", "aria-label": "Dificuldade" }), l = LC.NIVEIS.map((n, j) => { const r = melhorEm(n.id), b = el("button", { type: "button", role: "radio" }, '<i class="n' + (j + 1) + '"></i><b>' + n.nome + "</b><small>" + (r ? (r.pos === 1 ? "Ganhaste" : ord(r.pos) + " lugar") : "Por correr") + "</small>"); if (r && r.pos === 1) b.classList.add("ganhou"); b.onclick = () => muda("nivel", n.id, true); niveis.appendChild(b); return [b, n.id]; }); grupos.push(["nivel", l]); quadro.appendChild(niveis);
    for (const [k, nome, op] of [["voltas", "Voltas", VOLTAS.map(v => [v, v])], ["carros", "Carros", CARROS.map(v => [v, v])], ["partida", "Partida", PARTIDAS]]) { const d = el("div", { class: "bo-escolha", role: "radiogroup", "aria-label": nome }, "<span>" + nome + "</span><div></div>"), z = d.querySelector("div"); grupos.push([k, op.map(([v, t]) => { const b = el("button", { type: "button", role: "radio" }, String(t)); b.onclick = () => muda(k, v, k !== "voltas"); z.appendChild(b); return [b, v]; })]); quadro.appendChild(d); }
    marca();
  }
  function painel(modo) {
    if (modo === "menu") { poe(D.perg, "Escolhe a dificuldade"); escolhas(); return; }
    const eu = X.eu, sobe = LC.NIVEIS[LC.NIVEIS.indexOf(X.N) + 1]; poe(D.perg, "Classificação"); classe(); poe(D.sub, X.N.nome + ", " + voltas(X.voltas) + (modo === "fim" ? ", " + X.carros.length + " carros" : ""));
    if (modo === "pausa") { D.dados.textContent = X.t ? "Vais em " + ord(eu.pos) + (X.voltas > 1 ? ", na volta " + Math.min(X.voltas, eu.feitas + 1) : "") : ""; return; }
    poe(D.capa, eu.pos === 1 ? "Vitória" : ord(eu.pos) + " lugar"); D.dados.textContent = "Melhor volta: " + tempo(eu.melhor * 1000) + (X.melhor.quem === eu ? ", a mais rápida" : "") + (novo && eu.pos > 1 && melhorEm(X.N.id).vezes > 1 ? ". Nunca tinhas ficado tão à frente." : "");
    const acima = eu.pos === 1 && sobe; if (acima) J.bt("Subir a " + sobe.nome, () => { G.nivel = sobe.id; guarda(); J.parte(); }, "primary", J.ICO.sobe); J.bt("Outra vez", J.parte, acima ? "" : "primary", J.ICO.outra); J.bt("Menu", J.menu, "", J.ICO.opcoes); J.bt("Partilhar", partilha, "", ui.ICON.share);
  }
  function partilha() {
    const eu = X.eu, n = X.carros.length, l = ["Dificuldade: " + X.N.nome.toLowerCase(), voltas(X.voltas) + " em " + tempo(eu.fim * 1000), "Melhor volta: " + tempo(eu.melhor * 1000)];
    Sala.share({ title: "Bólide", sub: X.P.nome, big: ord(eu.pos), unit: "de " + n, lines: l, text: "Bólide · " + X.P.nome + "\n" + (eu.pos === 1 ? "Ganhei a corrida" : "Acabei em " + ord(eu.pos) + " de " + n) + " (" + X.N.nome.toLowerCase() + ", " + voltas(X.voltas) + ")\n" + l[2] + "\nFazes melhor?\n" + Sala.SITE });
  }

  return {
    get X() { return X; }, get V() { return V; }, G, nova, grelha, hud, painel, depois, montra, interpola, avisa, ouve, get luzes() { return acesas; },
    passo(m) { passa(X, m); for (const q of X.avisos) trata(q); X.avisos.length = 0; },
    guia: () => LC.guia(X), /* os pedais de quem escolheu não os ter: guarda distância a quem vai à frente */
    /* o que mostra o volante, na cabina */
    painelDoVolante() { const eu = X.eu, o = X.ordem[eu.pos === 1 ? 1 : eu.pos - 2]; return { nome: ord(eu.pos), cone: eu.ar > .4 && eu.c.v > 40, dif: eu.pos === 1 ? -1 : 1, difT: X.t < 1.5 || !o ? "--" : eu.pos === 1 ? fosso(eu, o) : fosso(o, eu), tempo: relogio() }; },
    larga() { const sm = J.som(); if (sm && X) sm.pelotao([]); X = null; vozes = []; faixa.className = "bo-faixa"; chega.className = "bo-chegada"; raiz.classList.remove("cone", "festa"); },
    outraPista() { V = null; X = null; }
  };
  function relogio() { const t = Math.max(0, X.t - X.eu.tVolta), m = t / 60 | 0; return m + ":" + (Math.floor((t - m * 60) * 10) / 10).toFixed(1).padStart(4, "0"); }
}
