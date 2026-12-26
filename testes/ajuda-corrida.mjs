/* Corridas com amigos sem rede nem ecrã: a sala verdadeira (corridas/sala.js) e aparelhos a fingir, cada um com o seu relógio, a sua ligação e a sua maneira de conduzir.
   O tempo é inventado e os acasos saem de uma semente: uma corrida inteira faz-se num instante, e sempre igual. */
import assert from "node:assert/strict";
import { Sala, TIQUE } from "../corridas/sala.js";
import "../js/logic/aparelho.js";
const { bolide: B, rede: N, aparelho } = globalThis.SalaLogica;

/* ms: ida e volta; treme: até quanto mais demora cada mensagem; para: com que frequência a ligação engasga um bocado */
export const REDES = { casa: { ms: 40, treme: 8, para: 0 }, movel: { ms: 80, treme: 40, para: .003 }, ma: { ms: 180, treme: 120, para: .02 } };
export const parte = (l, p) => { const s = Float64Array.from(l).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; }; /* o valor abaixo do qual está essa parte da lista */

export function mundo(opc = {}, semente = 11) {
  let sem = semente, t = 1e6, n = 0, marca = 0; const acaso = () => (sem = sem * 16807 % 2147483647) / 2147483647, fila = [], gente = [], disco = { d: null, anda: false, apagada: false }, onde = new Map();
  /* fila: o que está para acontecer, do mais tarde para o mais cedo */
  const depois = (ms, f) => { const e = { t: t + Math.max(0, ms), n: n++, f }; let i = fila.length; while (i && (fila[i - 1].t < e.t || fila[i - 1].t === e.t && fila[i - 1].n < e.n)) i--; fila.splice(i, 0, e); };
  const x = { agora: () => t, sorte: acaso, bilhete: () => "b" + Math.floor(acaso() * 1e9), guarda(d) { disco.d = JSON.stringify(d); }, relogio(on) { disco.anda = on; }, apaga() { disco.apagada = true; },
    acorda(h) { marca = h; if (h) depois(h - t, () => { if (marca === h && !disco.apagada) { marca = 0; m.sala.acordou(); } }); } };
  /* As mensagens chegam pela ordem em que saíram, atrasadas. */
  const linha = (rede, entrega) => { let ate = 0; return d => { ate = Math.max(ate, t + rede.ms / 2 + acaso() * rede.treme + (acaso() < rede.para ? 250 + acaso() * 300 : 0)); depois(ate - t, () => entrega(d)); }; };
  /* Conduz como uma pessoa: decide de vez em quando, desvia-se um pouco da trajetória e só tem os pedais em cima ou em baixo. */
  const condutor = arte => { let vol = 0, alvo = 0, ac = 1, tr = 0, falta = 0, lado = (acaso() - .5) * 2; return c => { if (--falta <= 0) { falta = 8 + Math.floor(acaso() * 8); const P = B.pista(), a = B.frente(c), p = B.piloto(c, arte, Math.max(1.3 - P.meia[a], Math.min(P.meia[a] - 1.3, P.linha[a] + lado))); if (acaso() < .02) lado = (acaso() - .5) * 3; alvo = p.vol + (acaso() - .5) * .22; ac = p.tr > .1 ? 0 : p.ac > .4 ? 1 : 0; tr = p.tr > .3 ? 1 : 0; } vol += Math.max(-.12, Math.min(.12, alvo - vol)); return B.comando(vol, ac, tr); }; };

  /* certo: não hesita nem se engana, e ganha aos carros do nível Fácil; conduz: outra maneira de conduzir (do carro para o comando) */
  function pessoa(r, nome, { rede = "casa", arte = .86, abre = 300, certo = false, conduz }) {
    const dif = acaso() * 1e5, RE = REDES[rede], p = { nome, id: r.id, b: r.bilhete, ve: true, abre, sala: null, tabela: null, fechou: 0, sobem: 0, descem: 0, bytes: 0, toma: 0, perdida: 0, viu: [], L: null, liga, corta, diz, esconde, reabre };
    const novo = () => aparelho({ agora: () => t - dif, envia(d) { manda(typeof d === "string" ? d : Uint8Array.from(d)); }, novas() { p.toma++; } }); p.a = novo(); let sobe = null, guia = null;
    const manda = d => { p.sobem++; if (sobe) sobe(d); };
    function diz(o) { manda(JSON.stringify(o)); }
    /* Uma ligação nova, com a sua fila de mensagens: o que ia a caminho pela antiga perde-se com ela. */
    function liga() {
      const L = { id: 0, envia(d) { const s = typeof d === "string" || d instanceof Uint8Array ? d : JSON.stringify(d); p.descem++; p.bytes += s.length; desce(s); }, fecha(c) { if (p.L === L) { p.fechou = c; p.L = sobe = null; } } }; p.L = L; p.fechou = 0;
      const desce = linha(RE, d => { if (p.L === L) recebe(d); });
      sobe = linha(RE, d => { if (p.L !== L) return; const m2 = typeof d === "string" ? JSON.parse(d) : null; if (L.id) return m2 ? m.sala.texto(L, m2) : m.sala.bytes(L, d); if (m2 && m2.t === "ola" && !m.sala.liga(L, m2.b)) L.fecha(4004); });
      diz({ t: "ola", b: p.b }); for (let k = 0; k < 5; k++) depois(k * 120, () => p.a.pergunta());
    }
    function corta() { const L = p.L; p.L = sobe = null; if (L) m.sala.desliga(L); }
    function esconde(h) { p.ve = !h; diz({ t: h ? "fora" : "aqui" }); if (!h) { p.a.horas.esquece(); p.a.pergunta(); } }
    /* Fecha a app e abre-a outra vez: do que se passou só se sabe o bilhete. */
    function reabre() { corta(); p.a = novo(); p.sala = p.tabela = null; liga(); }
    function recebe(d) {
      if (typeof d !== "string") return p.a.bytes(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); const q = JSON.parse(d);
      if (q.t === "sala") p.sala = q; else if (q.t === "perdida") p.perdida = q.r; else if (q.t === "partida") p.a.partida(q); else if (q.t === "tabela") { p.tabela = q; p.a.aplica(q); }
      else if (q.t === "corrida") { if (p.a.cfg && p.a.cfg.r === q.r) return diz({ t: "pronto", r: q.r }); const tarde = p.sala.fase === "corre"; p.a.monta(q, p.id, tarde); guia = conduz || (certo ? c => B.piloto(c, arte) : condutor(arte)); p.viu = []; if (p.a.eu) depois(p.abre, () => { if (p.ve) diz({ t: "pronto", r: q.r, novo: tarde ? 1 : 0 }); }); }
    }
    /* Desenha sessenta imagens por segundo, com soluços, e em cada uma dá os passos que faltam para ir à hora do servidor. */
    const quadro = () => {
      depois(16.67 + (acaso() < .01 ? acaso() * 60 : 0), quadro); const { a } = p, R = a.R; if (!p.ve || !R || !a.t0 || !a.horas.certo || a.alvo() < 0) return; a.larga(); B.usa(a.cfg.pista);
      for (let f = Math.min(600, Math.floor(a.falta())); f > 0; f--) { const eu = a.eu; a.passo(eu && !eu.fim ? guia(eu.c) : undefined); R.avisos.length = 0; p.viu[R.k] = R.carros.map(k => [k.c.x, k.c.z]); const o = eu && m.sala.on.get(p.id), k = eu && m.sala.R && m.sala.R.carros[eu.n]; if (k && o && !k.auto && o.vez === a.vez) esta(eu, R.k); }
    }; depois(acaso() * 16, quadro); const pergunta = () => { if (p.ve && p.L) p.a.pergunta(); depois(2000, pergunta); }; pergunta(); liga(); gente.push(p); return p;
  }
  /* onde estava mesmo cada carro, em cada passo, segundo quem o conduzia */
  const esta = (k, q) => { (onde.get(k.n) || onde.set(k.n, []).get(k.n))[q] = [k.c.x, k.c.z]; };
  const tique = () => { depois(TIQUE, tique); if (!disco.anda) return; m.sala.tique(); const R = m.sala.R; if (R) for (const k of R.carros) if (!k.longe) esta(k, R.k); };

  const m = {
    sala: new Sala(x), gente, disco, get t() { return t; }, get acorda() { return marca; }, depois,
    /* Entra na sala (a primeira pessoa é quem a abre) e liga-se. Se não puder, devolve o erro. */
    entra(nome, o = {}) { const { sala } = m, r = sala.existe ? sala.entra({ nome, conta: o.conta || 0, cor: o.cor }) : sala.cria("7KQ2M9X", { nome, conta: o.conta || 0, cor: o.cor, opc: { pista: "barlavento", voltas: 1, nivel: "facil", carros: 0, partida: "frente", ...opc } }); return r.erro ? r : pessoa(r, nome, o); },
    anda(ms) { const fim = t + ms; while (fila.length && fila[fila.length - 1].t <= fim) { const e = fila.pop(); t = e.t; e.f(); } t = fim; },
    /* Deixa andar o tempo até f dizer que sim. */
    ate(f, que = "", max = 300) { for (let k = 0; k < max * 20; k++) { if (f()) return; m.anda(50); } assert.fail("passaram " + max + " s sem acontecer: " + (que || f)); },
    /* A corrida, do princípio até a sala voltar a esperar por outra. */
    corrida() { m.comeca(); m.ate(() => m.sala.fase === "sala", "fim da corrida", 400); m.anda(1200); return JSON.parse(m.sala.d.ultima); },
    comeca(quem = gente.find(p => p.id === m.sala.d.dono)) { const { r } = m.sala.d; quem.diz({ t: "comeca" }); m.ate(() => m.sala.fase === "corre" && m.sala.d.r === r + 1, "partida", 30); },
    segundos: s => m.ate(() => m.sala.R && m.sala.R.t >= s, s + " s de corrida", 400),
    /* A sala adormeceu e acordou: só sabe o que tinha guardado e que ligações há. */
    adormece() { const ligadas = gente.filter(p => p.L && p.L.id).map(p => [p.L, p.id]); m.sala = new Sala(x, JSON.parse(disco.d)); for (const [L, id] of ligadas) assert.equal(m.sala.retoma(L, { id, v: N.VERSAO }), 0); m.sala.confere(); },
    /* O servidor recomeçou: também só sabe o que tinha guardado, e as ligações caíram todas. */
    recomeca() { for (const p of gente) if (p.L) p.L.fecha(1006); disco.anda = false; m.sala = new Sala(x, JSON.parse(disco.d)); m.sala.confere(); },
    carro: p => m.sala.R.gente.find(k => k.quem.id === p.id),
    /* A que distância cada um viu os carros que lhe iam perto (45 m) de onde eles estavam mesmo: os das pessoas e os do computador. */
    desvios(p) { const l = { gente: [], computador: [] }, { R, eu } = p.a; for (let k = 120; k < p.viu.length; k++) { const v = p.viu[k]; if (!v || eu && eu.fim && k > eu.fim * 60) continue; v.forEach((c, j) => { if (eu && j === eu.n || eu && Math.hypot(c[0] - v[eu.n][0], c[1] - v[eu.n][1]) > 45) return; const w = (onde.get(j) || [])[k]; if (w) l[R.carros[j].gente ? "gente" : "computador"].push(Math.hypot(c[0] - w[0], c[1] - w[1])); }); } return l; }
  }; depois(TIQUE, tique); return m;
}
