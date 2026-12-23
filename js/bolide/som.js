/* Bólide — o som: a caixa de velocidades, o motor e o resto do carro (motor.js, que corre à parte da página) e, por cima, as pancadas e os
   apitos do relógio. Tudo feito na hora, sem ficheiros. */
import { CAMPOS } from "./motor.js";
const lim = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- Caixa ----------
   Oito mudanças. Sobe quando o motor chega ao fim das rotações e, a travar, desce uma a uma mal a de baixo já caiba.
   Não é só do som: o mostrador da velocidade e as luzes do volante leem daqui. */
const TOPO = 11000, FIM = [21, 30, 39, 48, 56.5, 65, 73.5, 90]; /* m/s de cada mudança, no fim das rotações */
export function caixa() {
  let m = 1, rpm = 6000, desde = 1; const em = (g, v) => v / FIM[g - 1] * TOPO, conta = v => { rpm = lim(em(m, v), 4000, TOPO + 300); };
  return {
    get mud() { return m; }, get rpm() { return rpm; },
    get cheio() { return lim((rpm - 4000) / (TOPO - 4000), .03, 1); }, /* para a barra do mostrador */
    get luzes() { return lim((rpm - 8400) / (TOPO - 8550), 0, 1); }, /* as do volante só acendem quando a mudança está quase no fim */
    /* a mudança certa para uma velocidade, sem passar pelas outras: na partida e quando o carro volta à pista */
    poe(v) { for (m = 1; m < 8 && em(m, v) > TOPO * .97; m++); desde = 1; conta(v); },
    /* a cada imagem; devolve 1 quando sobe e -1 quando desce */
    anda(e, dt) {
      let t = 0; desde += dt; if (desde > .11) { if (m < 8 && em(m, e.v) > TOPO) t = 1; else if (m > 1 && (em(m - 1, e.v) < 9950 && (e.tr > .1 || e.ac < .2) || em(m, e.v) < 6400)) t = -1; }
      if (t) { m += t; desde = 0; } conta(e.v); return t;
    }
  };
}

/* O motor corre à parte da página, e só se carrega uma vez: a app usa sempre a mesma saída de som, e há browsers que não deixam repetir. */
const carregados = new WeakMap(), carrega = ac => { if (!carregados.has(ac)) carregados.set(ac, ac.audioWorklet.addModule(new URL("./motor.js", import.meta.url)).catch(e => { carregados.delete(ac); throw e; })); return carregados.get(ac); };

export function som(ac) {
  const saida = ac.createGain(), mesa = ac.createDynamicsCompressor(); saida.gain.value = 0; mesa.threshold.value = -9; mesa.knee.value = 9; mesa.ratio.value = 6; mesa.attack.value = .004; mesa.release.value = .18; saida.connect(mesa).connect(ac.destination);
  const vai = (p, v, t = .03) => p.setTargetAtTime(v, ac.currentTime, t), dados = new Float32Array(CAMPOS.length); let no = null, fim = false, ligado = false;
  if (ac.audioWorklet) carrega(ac).then(() => {
    if (fim) return; no = new AudioWorkletNode(ac, "bolide-motor", { numberOfInputs: 0, outputChannelCount: [2] }); no.port.postMessage(ligado); no.connect(saida);
  }).catch(() => 0); /* sem isto fica só o resto */
  const b = ac.createBuffer(1, Math.round(ac.sampleRate * .7), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return {
    get vivo() { return !!no; },
    volume(on) { if (on === ligado) return; ligado = on; vai(saida.gain, on ? .8 : 0, on ? .12 : .06); if (no) no.port.postMessage(on); },
    /* a cada imagem: e, o carro; cx, a caixa; troca, se mudou agora; dentro, se se conduz da cabina; motor, o volume escolhido */
    anda(e, cx, troca, dentro, motor) { if (!no) return; dados.set([cx.rpm, e.ac, e.tr, e.v, lim(e.desliza - .1, 0, 1), +(e.piso === 1), +(e.piso === 2), +(e.piso === 3), +dentro, motor, troca]); no.port.postMessage(dados); },
    pancada(f) { const g = ac.createGain(), a = ac.createBiquadFilter(), s = ac.createBufferSource(), t = ac.currentTime; a.type = "lowpass"; a.frequency.value = 420; s.buffer = b; g.gain.setValueAtTime(Math.min(1.4, f * .12), t); g.gain.exponentialRampToValueAtTime(.001, t + .32); s.connect(a).connect(g).connect(saida); s.start(t, Math.random() * .3); s.stop(t + .35); },
    /* um apito curto (contagem e parciais) */
    apito(f, dur = .12, vol = .16) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(mesa); o.start(t); o.stop(t + dur + .02); },
    fecha() { fim = true; vai(saida.gain, 0, .03); setTimeout(() => { if (no) { no.port.postMessage("fim"); no.disconnect(); } saida.disconnect(); mesa.disconnect(); }, 160); }
  };
}
