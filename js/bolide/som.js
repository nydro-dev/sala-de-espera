/* Bólide — o som: a caixa de velocidades, o motor e o resto do carro (motor.js, que corre à parte da página) e, por cima, as pancadas e os
   apitos do relógio. Tudo feito na hora, sem ficheiros. */
import { CAMPOS, VOZ, VOZES, FIM_ROTACOES as TOPO } from "./motor.js";
const lim = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- Caixa ----------
   Oito mudanças, tão juntas que o motor anda sempre perto do fim das rotações. Sobe quando lá chega e, a travar, desce uma a uma mal a de baixo
   já caiba. Não é só do som: o mostrador da velocidade e as luzes do volante leem daqui. */
const CHAO = 4200, FIM = [26.5, 35, 43.5, 52.5, 61.5, 70.5, 80, 91]; /* m/s de cada mudança, no fim das rotações */
export function caixa() {
  let m = 1, rpm = 6000, desde = 1; const em = (g, v) => v / FIM[g - 1] * TOPO, conta = v => { rpm = lim(em(m, v), CHAO, TOPO + 300); };
  return {
    get mud() { return m; }, get rpm() { return rpm; },
    get cheio() { return lim((rpm - CHAO) / (TOPO - CHAO), .03, 1); }, /* para a barra do mostrador */
    get luzes() { return lim((rpm - 10300) / (TOPO - 10450), 0, 1); }, /* as do volante só acendem quando a mudança está quase no fim */
    /* a mudança certa para uma velocidade, sem passar pelas outras: na partida e quando o carro volta à pista */
    poe(v) { for (m = 1; m < 8 && em(m, v) > TOPO * .97; m++); desde = 1; conta(v); },
    /* na grelha, com a embraiagem carregada: o motor sobe até onde o acelerador o levar */
    parado(ac, dt) { m = 1; rpm += ((ac > .1 ? 10400 : 5200) - rpm) * (1 - Math.exp(-dt * (ac > .1 ? 9 : 5))); return 0; },
    /* a cada imagem; devolve 1 quando sobe e -1 quando desce */
    anda(e, dt) {
      let t = 0; desde += dt; if (desde > .1) { if (m < 8 && em(m, e.v) > TOPO) t = 1; else if (m > 1 && (em(m - 1, e.v) < 11300 && (e.tr > .1 || e.ac < .2) || em(m, e.v) < 7600)) t = -1; }
      if (t) { m += t; desde = 0; } conta(e.v); if (m === 1 && e.ac > .4 && e.v < 20) rpm = Math.max(rpm, 9200 - e.v * 60); /* a arrancar, a embraiagem patina */ return t;
    }
  };
}

/* O motor corre à parte da página, e só se carrega uma vez: a app usa sempre a mesma saída de som, e há browsers que não deixam repetir. */
const carregados = new WeakMap(), carrega = ac => { if (!carregados.has(ac)) carregados.set(ac, ac.audioWorklet.addModule(new URL("./motor.js", import.meta.url)).catch(e => { carregados.delete(ac); throw e; })); return carregados.get(ac); };

export function som(ac) {
  const saida = ac.createGain(), mesa = ac.createDynamicsCompressor(); saida.gain.value = 0; mesa.threshold.value = -9; mesa.knee.value = 9; mesa.ratio.value = 6; mesa.attack.value = .004; mesa.release.value = .18; saida.connect(mesa).connect(ac.destination);
  const vai = (p, v, t = .03) => p.setTargetAtTime(v, ac.currentTime, t), dados = new Float32Array(CAMPOS.length), vozes = new Float32Array(VOZ.length * VOZES); let no = null, fim = false, ligado = false, prova = 0, vez = 0;
  const pronto = (ac.audioWorklet ? carrega(ac) : Promise.reject()).then(() => {
    if (fim) return; no = new AudioWorkletNode(ac, "bolide-motor", { numberOfInputs: 0, outputChannelCount: [2] }); no.port.postMessage(ligado); no.connect(saida);
  }).catch(() => 0); /* sem isto fica só o resto */
  const liga = on => { if (on === ligado) return; ligado = on; vai(saida.gain, on ? .8 : 0, on ? .12 : .06); if (no) no.port.postMessage(on); };
  const b = ac.createBuffer(1, Math.round(ac.sampleRate * .7), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const api = {
    get vivo() { return !!no; }, get aProvar() { return !!prova; },
    volume(on) { clearInterval(prova); prova = 0; vez++; liga(on); },
    /* Dá a ouvir o motor, sem pista: um carro a subir três mudanças e a levantar o pé. */
    prova(dentro, motor) {
      api.volume(false); const eu = vez; pronto.then(() => {
        if (!no || !motor || eu !== vez) return; const c = caixa(), e = { v: 46, ac: 1, tr: 0, desliza: 0, piso: 0 }, t0 = performance.now(); let antes = 0; c.poe(e.v); liga(true);
        prova = setInterval(() => { const t = (performance.now() - t0) / 1000; if (t > 2.6) { api.volume(false); return; } e.v = 46 + 15 * Math.min(t, 1.9); e.ac = +(t < 1.9); const troca = c.anda(e, t - antes); antes = t; api.anda(e, c, troca, dentro, motor); }, 16);
      });
    },
    /* a cada imagem: e, o carro; cx, a caixa; troca, se mudou agora; dentro, se se conduz da cabina; motor, o volume escolhido */
    anda(e, cx, troca, dentro, motor) { if (!no) return; dados.set([cx.rpm, e.ac, e.tr, e.v, lim(e.desliza - .1, 0, 1), +(e.piso === 1), +(e.piso === 2), +(e.piso === 3), +dentro, motor, troca]); no.port.postMessage(dados); },
    /* os carros à volta, a cada imagem de uma corrida: de cada um, os valores por ordem de VOZ; os que faltarem calam-se */
    pelotao(l) { if (!no) return; vozes.fill(0); for (let j = 0; j < VOZES; j++) l[j] ? vozes.set(l[j], j * VOZ.length) : vozes[j * VOZ.length] = -1; no.port.postMessage(vozes); },
    pancada(f) { const g = ac.createGain(), a = ac.createBiquadFilter(), s = ac.createBufferSource(), t = ac.currentTime; a.type = "lowpass"; a.frequency.value = 420; s.buffer = b; g.gain.setValueAtTime(Math.min(1.4, f * .12), t); g.gain.exponentialRampToValueAtTime(.001, t + .32); s.connect(a).connect(g).connect(saida); s.start(t, Math.random() * .3); s.stop(t + .35); },
    /* um apito curto (contagem e parciais) */
    apito(f, dur = .12, vol = .16) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(mesa); o.start(t); o.stop(t + dur + .02); },
    fecha() { api.volume(false); fim = true; vai(saida.gain, 0, .03); setTimeout(() => { if (no) { no.port.postMessage("fim"); no.disconnect(); } saida.disconnect(); mesa.disconnect(); }, 160); }
  };
  return api;
}
