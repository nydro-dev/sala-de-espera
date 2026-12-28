/* Dívida — o som. O motor vem de uma gravação (ronco.js); os pneus, a travagem e o vento, da máquina do Rali (js/rali/motor.js), a rodar devagar. Lá fora há
   pássaros de dia, grilos e cães à noite e o sino da igreja, mais alto quanto mais perto se passa dela: gravações CC0 (licencas/delaes.txt). No carro há um
   rádio-cassetes: guitarra ou concertina, tocadas aqui de raiz, ou o Noturno, feito na altura (quatro acordes escuros), que é o que toca na história. */
import { CAMPOS } from "../rali/motor.js";
import { CHAO as BOCADOS } from "../data/rali-chao.js";
const lim = (v, a, b) => v < a ? a : v > b ? b : v, hz = n => 440 * Math.pow(2, (n - 69) / 12);
/* onde está cada bocado em delaes/sons-1.mp3: [princípio, quanto dura], em segundos */
const SONS = { dia: [.25, 24], noite: [24.67, 20], cao1: [44.94, 2.6], cao2: [47.66, 2.6], cao3: [50.38, 2.6], sino: [53.1, 7.85], buzina: [61.07, 1.541], apito: [62.881, .5], largada: [63.651, .37] };
const CEU = { tarde: [1, 0], ouro: [.8, .1], fimtarde: [.28, .65], noite: [0, 1] }, IGREJA = [-287, 260]; /* quanto se ouve do dia e da noite a cada hora */
const ACORDES = [[45, 60, 64, 71], [41, 60, 64, 69], [38, 57, 65, 69], [40, 59, 64, 68]];

const carregados = new WeakMap(), carrega = ac => { if (!carregados.has(ac)) carregados.set(ac, Promise.all(["../rali/motor.js", "./ronco.js"].map(f => ac.audioWorklet.addModule(new URL(f, import.meta.url)))).catch(e => { carregados.delete(ac); throw e; })); return carregados.get(ac); };
const abre = (ac, b) => new Promise((sim, nao) => { const p = ac.decodeAudioData(b, sim, nao); if (p && p.catch) p.catch(nao); });
let gravado = null; const chaoGravado = ac => gravado = gravado || fetch("sons/rali-chao.mp3").then(r => { if (!r.ok) throw new Error("som"); return r.arrayBuffer(); }).then(b => abre(ac, b)).catch(e => { gravado = null; throw e; });

/* pac: os ficheiros já trazidos ({ ronco, sons, guitarra, concertina }) */
export function som(ac, pac = {}) {
  const G = (v, d) => { const g = ac.createGain(); g.gain.value = v; if (d) g.connect(d); return g; }, F = (t, f, q, d) => { const b = ac.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; b.connect(d); return b; }, P = d => { const p = ac.createStereoPanner ? ac.createStereoPanner() : G(1); p.connect(d); return p; }, lado = (p, v) => { if (p.pan) p.pan.value = lim(v, -1, 1); };
  const mesa = ac.createDynamicsCompressor(); mesa.threshold.value = -12; mesa.ratio.value = 5; mesa.attack.value = .004; mesa.release.value = .22; mesa.connect(ac.destination);
  const saida = G(0, mesa), carro = G(.8, saida), rua = G(1, saida), dia = G(0, rua), noite = G(0, rua), mus = G(0, saida), vai = (p, v, t = .05) => p.setTargetAtTime(v, ac.currentTime, t);
  const dados = new Float32Array(CAMPOS.length), voz = new Float32Array(4); let no = null, ronco = null, fim = false, ligado = false, cacar = 0, prox = 0, k = 0, pulso = 0, sons = null, qual = "sem", contar = false, fitaNo = null, fitaDe = "", hora = "tarde", apito = null, tSino = 25, tCao = 9, tLancil = 0, trocaAntes = 0, ult = 0, perto = 0;
  const pronto = (ac.audioWorklet ? carrega(ac) : Promise.reject()).then(() => {
    if (fim) return; no = new AudioWorkletNode(ac, "rali-motor", { numberOfInputs: 0, outputChannelCount: [2] }); no.port.postMessage(ligado); no.connect(carro); if (!pac.ronco) return;
    ronco = new AudioWorkletNode(ac, "divida-ronco", { numberOfInputs: 0, outputChannelCount: [2] }); ronco.port.postMessage(pac.ronco.slice(0)); ronco.port.postMessage(ligado); ronco.connect(carro);
  }).catch(() => 0);
  Promise.all([chaoGravado(ac), pronto]).then(([b]) => { if (!no || fim) return; const d = b.getChannelData(0), o = {}, em = t => Math.round(t * b.sampleRate); for (const q in BOCADOS) o[q] = d.slice(em(BOCADOS[q][0]), em(BOCADOS[q][0] + BOCADOS[q][1])); no.port.postMessage(o, Object.values(o).map(x => x.buffer)); }).catch(() => 0);
  const bruto = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = bruto.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  /* o vento baixinho e o tremer da calçada estão sempre a tocar; muda-se só o volume */
  const presos = [], roda = (destino, ritmo = 1) => { const s = ac.createBufferSource(); s.buffer = bruto; s.loop = true; s.playbackRate.value = ritmo; s.connect(destino); s.start(); presos.push(s); return s; };
  roda(F("lowpass", 260, .4, G(.045, rua)), .4); const cuboV = G(0, carro), cuboF = F("bandpass", 60, 1.6, cuboV); roda(cuboF);
  const bocado = (n, destino, v = 1, ritmo = 1, laco = false) => { if (!sons) return null; const [a, b] = SONS[n], s = ac.createBufferSource(), g = G(v, destino); s.buffer = sons; s.playbackRate.value = ritmo; s.connect(g); if (laco) { s.loop = true; s.loopStart = a; s.loopEnd = a + b; s.start(0, a); } else s.start(0, a, b); s.vol = g; return s; };
  if (pac.sons) abre(ac, pac.sons.slice(0)).then(b => { if (fim) return; sons = b; presos.push(bocado("dia", dia, 1.5, 1, true), bocado("noite", noite, 1.1, 1, true)); }).catch(() => 0);
  const nota = (f, t, dur, v, tipo, corte, destino, ataque = .02) => { const o = ac.createOscillator(), g = G(0), l = F("lowpass", corte, .6, g); g.connect(destino); o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + ataque); g.gain.setTargetAtTime(.0001, t + Math.max(ataque, dur * .55), dur * .22); o.connect(l); o.start(t); o.stop(t + dur * 1.7); return o; };
  const ruido = (t, dur, v, tipo, f, q, destino = saida) => { const s = ac.createBufferSource(), g = G(0), a = F(tipo, f, q, g); g.connect(destino); s.buffer = bruto; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(a); s.start(t, Math.random()); s.stop(t + dur + .05); };

  /* A cassete: a que está escolhida, ou o Noturno enquanto corre a história. Numa perseguição baixa, para se ouvir o pulso. */
  const toca = () => qual === "sem" ? "sem" : contar ? "noturno" : qual;
  function poeFita() {
    const q = toca(), nivel = q === "sem" ? cacar ? .4 : 0 : cacar && q !== "noturno" ? .22 : q === "noturno" ? .62 : .46; vai(mus.gain, nivel, .3); if (q === fitaDe) return; fitaDe = q; if (fitaNo) { const f = fitaNo; fitaNo = null; vai(f.vol.gain, 0, .12); f.stop(ac.currentTime + .8); }
    if (q !== "guitarra" && q !== "concertina" || !pac[q]) return; abre(ac, pac[q].slice(0)).then(b => { if (fim || fitaDe !== q) return; const s = ac.createBufferSource(), g = G(0, mus); s.buffer = b; s.loop = true; s.connect(g); s.vol = g; s.start(ac.currentTime + .25); g.gain.setTargetAtTime(1, ac.currentTime + .25, .03); ruido(ac.currentTime, .05, .10, "bandpass", 1500, 1.2, mus); ruido(ac.currentTime + .16, .04, .07, "bandpass", 2400, 1.5, mus); fitaNo = s; }).catch(() => 0);
  }
  /* o Noturno marca-se meio segundo à frente; cada compasso dura seis segundos */
  const relogio = setInterval(() => {
    const q = toca(); if (!ligado || q !== "noturno" && !cacar) { prox = 0; return; } const t = ac.currentTime; if (!prox || prox < t - 1) { prox = t + .2; pulso = prox; }
    if (prox < t + .5) { if (q === "noturno") { const A = ACORDES[k % 4]; for (const n of A.slice(1)) for (const x of [-.06, .06]) nota(hz(n + x), prox, 6.4, .022, "sawtooth", 520 + 260 * Math.sin(k * .7), mus, 1.6); nota(hz(A[0] - 12), prox, 5.8, .13, "sine", 300, mus, .3); if (k % 2) { const n = A[1 + (k * 5) % 3] + 12; nota(hz(n), prox + 1.5, 3, .035, "triangle", 1500, mus); nota(hz(n - 5), prox + 3, 3, .026, "triangle", 1200, mus); } } k++; prox += 6; }
    while (cacar && pulso < t + .5) { const v = q === "noturno" ? 1 : 2; nota(hz(33), pulso, .22, .20 * v, "sawtooth", 240, mus, .008); ruido(pulso + .27, .04, .05 * v, "highpass", 6000, .5, mus); pulso += .27; } if (!cacar) pulso = prox;
  }, 120);

  const api = {
    get vivo() { return !!no; }, get motor() { return !!ronco; }, get sons() { return !!sons; }, get fita() { return fitaNo ? fitaDe : toca() === "noturno" ? "noturno" : ""; }, get hora() { return hora; },
    volume(on) { if (on === ligado) return; ligado = on; vai(saida.gain, on ? .9 : 0, on ? .15 : .05); for (const n of [no, ronco]) if (n) n.port.postMessage(on); if (!on) api.apita(false); },
    cassete(v) { qual = v; poeFita(); }, historia(on) { contar = !!on; poeFita(); }, caca(on) { if (!!on === !!cacar) return; cacar = on ? 1 : 0; pulso = 0; poeFita(); }, hora(h) { hora = h; ult = 0; },
    /* uma vez por imagem: e é o carro, motor o volume escolhido, dentro 1 quando se vê do lugar do condutor */
    anda(e, motor = 1, dentro = 0, para = false) {
      const t = ac.currentTime, dt = lim(t - ult, 0, .5), f = lim(e.v / 14, 0, 1); ult = t; vai(carro.gain, para ? .35 : .8, .2);
      if (ronco) { voz.set([e.rpm || 850, para || e.troca > .06 ? 0 : e.rr ? e.tr * .7 : e.ac, motor, dentro]); ronco.port.postMessage(voz); }
      if (no) { dados.set([e.rpm || 850, 0, e.rr ? 0 : e.tr, para ? 0 : e.v, lim((e.desliza - .1) * 1.1, 0, 1), e.piso === "terra" || e.piso === "erva" ? 1 : 0, 0, 0, .3 + .7 * dentro, 0, e.rua ? .3 : .1, 0, e.v > 1 ? lim(e.vt / Math.max(3, e.v), -1, 1) : 0, e.mao, 0]); no.port.postMessage(dados); }
      const cubo = e.piso === "pedra" && !para ? lim(e.v / 9, 0, 1) : 0; vai(cuboV.gain, cubo * (.5 + .5 * dentro) * 1.1, .05); if (cubo) vai(cuboF.frequency, lim(e.v * 9, 30, 190), .05); /* os cubos passam por baixo dos pneus um a cada onze centímetros */
      if (e.troca > 0 && !trocaAntes && ligado) ruido(t, .05, .05 + .10 * dentro, "lowpass", 620, 1, carro); trocaAntes = e.troca > 0; tLancil -= dt;
      const [a, b] = CEU[hora] || CEU.tarde, abafa = (1 - .55 * f) * (dentro ? .45 : 1); vai(dia.gain, a * abafa, .3); vai(noite.gain, b * abafa, .3); if (!ligado || !sons) return;
      const x = IGREJA[0] - e.x, z = IGREJA[1] - e.z, l = Math.hypot(x, z) || 1, v = lim(1 - l / 900, 0, 1); perto = v; if ((tSino -= dt) < 0) { tSino = 95 + 70 * Math.random(); if (v > .02) { const p = P(rua); lado(p, (x * -Math.sin(e.h) + z * Math.cos(e.h)) / l * .8); bocado("sino", p, v * v * .55 * (dentro ? .6 : 1)); } }
      if ((tCao -= dt) < 0) { tCao = 12 + 28 * Math.random(); const g = (.10 + .20 * Math.random()) * Math.max(b, .25) * abafa, p = P(rua); lado(p, Math.random() * 1.6 - .8); bocado("cao" + (1 + Math.floor(Math.random() * 2.999)), p, g, .9 + .2 * Math.random()); }
    },
    lancil(f) { if (tLancil > 0) return; tLancil = .09; const t = ac.currentTime, v = lim(f * .30, .08, .6); nota(74, t, .10, v * .9, "sine", 400, carro, .004); ruido(t, .11, v * .8, "lowpass", 300, .8, carro); ruido(t + .015, .05, v * .22, "bandpass", 1700, 2, carro); },
    /* a buzina do Toni ouve-se enquanto se carrega; a dos outros é um toque, do lado deles e cada uma no seu tom */
    apita(on) {
      if (!!on === !!apito) return; if (on) { if (!ligado) return; const g = G(.34, saida), t = ac.currentTime; if (!sons) { apito = { g, o: [nota(440, t, 60, .5, "sawtooth", 3200, g, .01)] }; return; } const a = bocado("buzina", g), b = ac.createBufferSource(), [i, n] = SONS.apito, gb = G(0, g); b.buffer = sons; b.loop = true; b.loopStart = i; b.loopEnd = i + n; b.connect(gb); a.vol.gain.setValueAtTime(1, t + .40); a.vol.gain.linearRampToValueAtTime(0, t + .55); gb.gain.setValueAtTime(0, t + .40); gb.gain.linearRampToValueAtTime(1, t + .55); b.start(t, i); apito = { g, o: [a, b] }; }
      else { const { g, o } = apito, t = ac.currentTime; apito = null; g.gain.setTargetAtTime(0, t, .012); if (sons && ligado) bocado("largada", saida, .34); for (const x of o) try { x.stop(t + .1); } catch (e) { /* já tinha acabado */ } }
    },
    buzina(quanto, onde) { const p = P(saida); lado(p, onde * .7); const v = .30 * quanto * quanto + .03; if (sons) { const tom = .82 + .34 * Math.random(), s = bocado("buzina", F("lowpass", 1400 + 5200 * quanto, .5, p), v, tom), t = ac.currentTime, x = .22 + .3 * Math.random(); s.vol.gain.setTargetAtTime(0, t + x, .03); s.stop(t + x + .3); } else for (const f of [392, 494]) nota(f, ac.currentTime, .5, .05 * quanto, "square", 1700, p, .01); },
    pancada(f) { const t = ac.currentTime, v = Math.min(1.1, f * .10); ruido(t, .3, v, "lowpass", 420, .7); ruido(t, .16, v * .7, "bandpass", 190, 5); ruido(t + .004, .12, v * .5, "bandpass", 640, 6); if (f > 4) ruido(t + .02, .22, v * .4, "bandpass", 2300, 3); if (f > 7) for (let i = 0; i < 5; i++) ruido(t + .05 + i * .05, .06, v * .2, "highpass", 4200 + i * 500, 2); },
    telefone() { const t = ac.currentTime; for (const x of [0, .18, .36]) { nota(1318, t + x, .1, .05, "triangle", 5000, saida, .005); nota(1047, t + x + .08, .1, .05, "triangle", 5000, saida, .005); } }, campainha() { const t = ac.currentTime; for (const x of [0, .16]) { nota(2093, t + x, .7, .05, "sine", 9000, saida, .003); nota(5274, t + x, .3, .014, "sine", 9000, saida, .003); } },
    letra() { ruido(ac.currentTime, .02, .035, "bandpass", 1900, 2); }, paga() { const t = ac.currentTime;[659, 784, 988].forEach((f, i) => nota(f, t + i * .13, .6, .07, "triangle", 4000, saida, .01)); }, falha() { const t = ac.currentTime; nota(98, t, 1.8, .22, "sawtooth", 380, saida, .02); nota(104, t, 1.8, .16, "sawtooth", 340, saida, .02); },
    get niveis() { return { dia: dia.gain.value, noite: noite.gain.value, mus: mus.gain.value, saida: saida.gain.value, igreja: perto, toca: toca() }; },
    fecha() { api.volume(false); fim = true; clearInterval(relogio); setTimeout(() => { for (const s of [...presos, fitaNo]) try { s && s.stop(); } catch (e) { /* nunca chegou a tocar */ } for (const n of [no, ronco]) if (n) { n.port.postMessage("fim"); n.disconnect(); } mesa.disconnect(); }, 200); }
  };
  return api;
}
