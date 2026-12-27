/* Dívida — o som: o motor e os pneus (a mesma máquina do Rali, js/rali/motor.js, aqui a rodar devagar), a noite, as pancadas, as buzinas, o telefone
   e a música, que é feita na altura: quatro acordes escuros, muito lentos, e um pulso quando há perseguição. */
import { CAMPOS } from "../rali/motor.js";
import { CHAO as BOCADOS } from "../data/rali-chao.js";
const lim = (v, a, b) => v < a ? a : v > b ? b : v, FIM = [8.5, 14.5, 21, 29, 44];
/* a caixa: cinco mudanças, sempre em rotações de quem não quer dar nas vistas */
export function caixa() { let m = 1, rpm = 1100, desde = 1; const em = (g, v) => 900 + v / FIM[g - 1] * 3500; return { get rpm() { return rpm; }, get mud() { return m; }, poe() { m = 1; rpm = 1100; }, anda(e, dt) { let t = 0; const v = Math.abs(e.vl || 0); desde += dt; if (desde > .35) { const alto = 2700 + 1700 * e.ac; if (m < 5 && em(m, v) > alto) t = 1; else if (m > 1 && em(m - 1, v) < 2500) t = -1; } if (t) { m += t; desde = 0; } const alvo = lim(em(m, v), 1100, 4900) + (m === 1 && v < 4 ? e.ac * 1500 : 0) + (e.desliza || 0) * e.ac * 500; rpm += (alvo - rpm) * (1 - Math.exp(-dt * 11)); return t; } }; }

const carregados = new WeakMap(), carrega = ac => { if (!carregados.has(ac)) carregados.set(ac, ac.audioWorklet.addModule(new URL("../rali/motor.js", import.meta.url)).catch(e => { carregados.delete(ac); throw e; })); return carregados.get(ac); };
let gravado = null; const chaoGravado = ac => gravado = gravado || fetch("sons/rali-chao.mp3").then(r => { if (!r.ok) throw new Error("som"); return r.arrayBuffer(); }).then(b => new Promise((sim, nao) => { const p = ac.decodeAudioData(b, sim, nao); if (p && p.catch) p.catch(nao); })).catch(e => { gravado = null; throw e; });
const ACORDES = [[45, 60, 64, 71], [41, 60, 64, 69], [38, 57, 65, 69], [40, 59, 64, 68]], hz = n => 440 * Math.pow(2, (n - 69) / 12);

export function som(ac) {
  const G = (v, d) => { const g = ac.createGain(); g.gain.value = v; if (d) g.connect(d); return g; }, F = (t, f, q, d) => { const b = ac.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; b.connect(d); return b; };
  const mesa = ac.createDynamicsCompressor(); mesa.threshold.value = -12; mesa.ratio.value = 5; mesa.attack.value = .004; mesa.release.value = .22; mesa.connect(ac.destination); const saida = G(0, mesa), carro = G(.8, saida), noite = G(1, saida), mus = G(0, saida), vai = (p, v, t = .05) => p.setTargetAtTime(v, ac.currentTime, t);
  const dados = new Float32Array(CAMPOS.length); let no = null, fim = false, ligado = false, mv = 1, cacar = 0, prox = 0, k = 0, pulso = 0;
  const pronto = (ac.audioWorklet ? carrega(ac) : Promise.reject()).then(() => { if (fim) return; no = new AudioWorkletNode(ac, "rali-motor", { numberOfInputs: 0, outputChannelCount: [2] }); no.port.postMessage(ligado); no.connect(carro); }).catch(() => 0);
  Promise.all([chaoGravado(ac), pronto]).then(([b]) => { if (!no || fim) return; const d = b.getChannelData(0), o = {}, em = t => Math.round(t * b.sampleRate); for (const q in BOCADOS) o[q] = d.slice(em(BOCADOS[q][0]), em(BOCADOS[q][0] + BOCADOS[q][1])); no.port.postMessage(o, Object.values(o).map(x => x.buffer)); }).catch(() => 0);
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  /* a noite: vento baixo e, longe, grilos */
  const vento = ac.createBufferSource(); vento.buffer = b; vento.loop = true; vento.playbackRate.value = .4; vento.connect(F("lowpass", 260, .4, G(.05, noite))); vento.start();
  const nota = (f, t, dur, v, tipo, corte, destino, ataque = .02) => { const o = ac.createOscillator(), g = G(0), l = F("lowpass", corte, .6, g); g.connect(destino); o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + ataque); g.gain.setTargetAtTime(.0001, t + Math.max(ataque, dur * .55), dur * .22); o.connect(l); o.start(t); o.stop(t + dur * 1.7); return o; };
  const ruido = (t, dur, v, tipo, f, q, destino = saida) => { const s = ac.createBufferSource(), g = G(0), a = F(tipo, f, q, g); g.connect(destino); s.buffer = b; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(a); s.start(t, Math.random()); s.stop(t + dur + .05); };
  /* a música marca-se meio segundo à frente; cada compasso dura seis segundos */
  const relogio = setInterval(() => {
    if (!ligado || !mv && !cacar) { prox = 0; return; } const t = ac.currentTime; if (!prox || prox < t - 1) { prox = t + .2; pulso = prox; }
    if (prox < t + .5) { const A = ACORDES[k % 4]; for (const n of A.slice(1)) for (const x of [-.06, .06]) nota(hz(n + x), prox, 6.4, .022, "sawtooth", 520 + 260 * Math.sin(k * .7), mus, 1.6); nota(hz(A[0] - 12), prox, 5.8, .13, "sine", 300, mus, .3); if (k % 2) { const n = A[1 + (k * 5) % 3] + 12; nota(hz(n), prox + 1.5, 3, .035, "triangle", 1500, mus); nota(hz(n - 5), prox + 3, 3, .026, "triangle", 1200, mus); } k++; prox += 6; }
    while (cacar && pulso < t + .5) { nota(hz(33), pulso, .22, .20, "sawtooth", 240, mus, .008); ruido(pulso + .27, .04, .05, "highpass", 6000, .5, mus); pulso += .27; } if (!cacar) pulso = prox;
  }, 120);
  const api = {
    get vivo() { return !!no; }, volume(on) { if (on === ligado) return; ligado = on; vai(saida.gain, on ? .9 : 0, on ? .15 : .05); if (no) no.port.postMessage(on); },
    musica(v) { mv = v; vai(mus.gain, v ? .62 : cacar ? .4 : 0, .4); }, caca(on) { if (!!on === !!cacar) return; cacar = on ? 1 : 0; pulso = 0; api.musica(mv); },
    anda(e, cx, troca, motor, para) { if (!no) return; const terra = e.piso === "terra" || e.piso === "erva"; vai(carro.gain, para ? .28 : .8, .2); dados.set([cx.rpm, e.ac * (e.tr > .1 ? 0 : 1) * .7, e.tr, e.v, lim((e.desliza - .1) * 1.1, 0, 1), +terra, 0, 0, .55, motor * .8, e.rua ? .3 : .1, 0, e.v > 1 ? lim(e.vt / Math.max(3, e.v), -1, 1) : 0, e.mao, 1]); no.port.postMessage(dados); },
    pancada(f) { const t = ac.currentTime, v = Math.min(1.1, f * .10); ruido(t, .3, v, "lowpass", 420, .7); if (f > 4) ruido(t + .02, .22, v * .4, "bandpass", 2300, 3); if (f > 7) for (let i = 0; i < 5; i++) ruido(t + .05 + i * .05, .06, v * .2, "highpass", 4200 + i * 500, 2); },
    buzina(perto, lado) { const t = ac.currentTime, p = ac.createStereoPanner ? ac.createStereoPanner() : G(1); if (p.pan) p.pan.value = lim(lado, -1, 1) * .7; p.connect(saida); for (const f of [392, 494]) nota(f, t, .5, .05 * perto, "square", 1700, p, .01); },
    telefone() { const t = ac.currentTime; for (const x of [0, .18, .36]) { nota(1318, t + x, .1, .05, "triangle", 5000, saida, .005); nota(1047, t + x + .08, .1, .05, "triangle", 5000, saida, .005); } }, campainha() { const t = ac.currentTime; for (const x of [0, .16]) { nota(2093, t + x, .7, .05, "sine", 9000, saida, .003); nota(5274, t + x, .3, .014, "sine", 9000, saida, .003); } },
    letra() { ruido(ac.currentTime, .02, .035, "bandpass", 1900, 2); }, paga() { const t = ac.currentTime;[659, 784, 988].forEach((f, i) => nota(f, t + i * .13, .6, .07, "triangle", 4000, saida, .01)); }, falha() { const t = ac.currentTime; nota(98, t, 1.8, .22, "sawtooth", 380, saida, .02); nota(104, t, 1.8, .16, "sawtooth", 340, saida, .02); },
    fecha() { api.volume(false); fim = true; clearInterval(relogio); setTimeout(() => { try { vento.stop(); } catch (e) {} if (no) { no.port.postMessage("fim"); no.disconnect(); } mesa.disconnect(); }, 200); }
  };
  api.musica(1); return api;
}
