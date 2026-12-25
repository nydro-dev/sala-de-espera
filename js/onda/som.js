/* Onda gigante — o som, todo feito aqui: o mar a rebentar (mais forte quanto mais perto está a espuma), o vento da velocidade, a prancha a cortar a água
   e o eco surdo de dentro do tubo; por cima, os toques das manobras, os apitos da largada e o estrondo de uma queda. */
const lim = (v, a, b) => v < a ? a : v > b ? b : v;
export function som(ac) {
  const saida = ac.createGain(), mesa = ac.createDynamicsCompressor(), mar = ac.createGain(), tubo = ac.createBiquadFilter(), sinos = ac.createGain(); saida.gain.value = 0; mesa.threshold.value = -12; mesa.ratio.value = 5; mesa.attack.value = .005; mesa.release.value = .25;
  tubo.type = "lowpass"; tubo.frequency.value = 18000; tubo.Q.value = .6; mar.connect(tubo).connect(saida); sinos.connect(saida); saida.connect(mesa).connect(ac.destination); sinos.gain.value = .8;
  /* ruído branco, e outro mais grave, que se repetem sem costura */
  const n = Math.round(ac.sampleRate * 3.1), faz = grave => { const b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (grave) { q = (q + .02 * w) / 1.02; d[i] = q * 3.4; } else d[i] = w * .6; } const f = Math.min(4000, n >> 2); for (let i = 0; i < f; i++) d[i] = d[i] * (i / f) + d[n - f + i] * (1 - i / f); return b; };
  const branco = faz(false), grave = faz(true), fontes = [];
  function camada(buf, tipo, freq, q, taxa = 1) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null; s.buffer = buf; s.loop = true; s.loopEnd = (n - Math.min(4000, n >> 2)) / ac.sampleRate; s.playbackRate.value = taxa; f.type = tipo; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g); if (p) g.connect(p).connect(mar); else g.connect(mar); s.start(0, Math.random() * 2); fontes.push(s); return { f, g, p }; }
  const fundo = camada(grave, "lowpass", 210, .5, .8), rebenta = camada(grave, "lowpass", 900, .4, 1.15), chia = camada(branco, "bandpass", 2300, .5, .9), vento = camada(branco, "bandpass", 700, .8), corta = camada(branco, "highpass", 3400, .5);
  const vai = (p, v, t = .06) => p.setTargetAtTime(v, ac.currentTime, t); let ligado = false, fase = 0;
  function nota(f, dur, vol, quando = 0, tipo = "triangle") { if (!ligado) return; const t = ac.currentTime + quando, o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.value = f; g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(sinos); o.start(t); o.stop(t + dur + .05); }
  function sopro(freq, dur, vol, ate = freq * .4) { if (!ligado) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = branco; f.type = "lowpass"; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(ate, t + dur); g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(mar); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05); }
  const ESCALA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
  return {
    volume(on) { if (on === ligado) return; ligado = on; vai(saida.gain, on ? .8 : 0, on ? .25 : .08); },
    /* e: { perto: 0 a 1, v: 0 a 1, vira: 0 a 1, tubo: 0 a 1, ar, H, lado: de que lado vem a espuma (−1 a 1) } */
    anda(e, dt) {
      if (!ligado) return; fase += dt; const o = .85 + .15 * Math.sin(fase * 1.7) * Math.sin(fase * .61), G = lim(.6 + e.H / 40, .7, 1.3);
      vai(fundo.g.gain, (.20 + .34 * e.perto) * G * o); vai(rebenta.g.gain, (.03 + .52 * e.perto * e.perto) * G * o); vai(rebenta.f.frequency, 420 + 1100 * e.perto); vai(chia.g.gain, (.006 + .075 * e.perto * e.perto) * o); vai(vento.g.gain, .012 + .085 * e.v * e.v * (e.ar ? 1.5 : 1)); vai(vento.f.frequency, 420 + 900 * e.v); vai(corta.g.gain, e.ar ? 0 : .010 * e.v + .10 * e.vira * e.v); vai(tubo.frequency, e.tubo > .5 ? 1300 : 18000, .16); if (rebenta.p) { vai(rebenta.p.pan, lim(e.lado, -.7, .7)); vai(chia.p.pan, lim(e.lado, -.7, .7)); }
    },
    apito(f, d = .1, v = .12) { nota(f, d, v, 0, "square"); },
    /* uma manobra: tanto mais notas e mais agudas quanto maior o multiplicador */
    manobra(mult, grande) { const i = Math.round(lim((mult - 1) * 2, 0, 4)); nota(ESCALA[i], .28, .13); nota(ESCALA[i + 2], .34, .12, .07); if (grande) nota(ESCALA[i + 4], .5, .12, .14); },
    voa() { sopro(1800, .5, .16, 500); }, cai() { sopro(1500, 1.6, .75, 120); nota(70, .7, .4, 0, "sine"); }, cospe() { sopro(5200, 1.1, .3, 700); }, sai() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => nota(f, .6, .13, i * .09)); }, medalha() { [659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => nota(f, .7, .13, i * .11)); },
    fecha() { ligado = false; vai(saida.gain, 0, .03); setTimeout(() => { for (const s of fontes) try { s.stop(); } catch (e) {} saida.disconnect(); mesa.disconnect(); }, 200); }
  };
}
