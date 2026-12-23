/* Bólide — o som, todo feito na hora: motor (dois osciladores com a forma de onda de um motor de corrida), vento,
   pneus, gravilha e corretores. Sem ficheiros. */
export function som(ac) {
  const saida = ac.createGain(), mesa = ac.createDynamicsCompressor(); saida.gain.value = 0; mesa.threshold.value = -16; mesa.ratio.value = 5; saida.connect(mesa).connect(ac.destination);
  /* A onda do motor: cinco explosões por volta da cambota, com um pouco das ordens do meio, que dão o ronco. */
  const N = 48, re = new Float32Array(N), im = new Float32Array(N); for (let n = 1; n < N; n++) { const ordem = n % 5 === 0 ? 1 : n % 5 === 2 || n % 5 === 3 ? .16 : .24; im[n] = ordem / Math.pow(n, n % 5 ? .75 : .52) * (n < 3 ? .5 : 1); re[n] = im[n] * Math.sin(n * 1.7) * .6; }
  const onda = ac.createPeriodicWave(re, im), osc = [0, 7].map(d => { const o = ac.createOscillator(); o.setPeriodicWave(onda); o.detune.value = d; o.frequency.value = 60; return o; });
  const curva = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curva[i] = Math.tanh(x * 2.6) * .8; } const forma = ac.createWaveShaper(); forma.curve = curva;
  const mix = ac.createGain(), filtro = ac.createBiquadFilter(), corpo = ac.createBiquadFilter(), motor = ac.createGain(); mix.gain.value = .5; filtro.type = "lowpass"; filtro.frequency.value = 900; filtro.Q.value = .8; corpo.type = "peaking"; corpo.frequency.value = 420; corpo.gain.value = 7; corpo.Q.value = .8; motor.gain.value = 0;
  osc.forEach(o => { o.connect(mix); o.start(); }); mix.connect(forma).connect(corpo).connect(filtro).connect(motor).connect(saida);
  /* ruído, partilhado por vento, pneus e gravilha */
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let r = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; r = r * .96 + w * .04; d[i] = w * .55 + r * 2.2; }
  const ruido = ac.createBufferSource(); ruido.buffer = b; ruido.loop = true; const via = (tipo, f, q) => { const a = ac.createBiquadFilter(), g = ac.createGain(); a.type = tipo; a.frequency.value = f; a.Q.value = q; g.gain.value = 0; ruido.connect(a).connect(g).connect(saida); return { a, g }; };
  const vento = via("bandpass", 700, .5), chia = via("bandpass", 1050, 5), brita = via("lowpass", 520, .7); ruido.start();
  const tre = ac.createOscillator(), treG = ac.createGain(); tre.type = "triangle"; tre.frequency.value = 40; treG.gain.value = 0; tre.connect(treG).connect(saida); tre.start();
  const vai = (p, v, t = .03) => p.setTargetAtTime(v, ac.currentTime, t); let mud = 1, corte = 0, ligado = false;
  const MAX = [21, 30, 39, 48, 58, 69, 81, 96]; /* velocidade (m/s) no fim de cada mudança */
  function mudanca(v) { const m = MAX[mud - 1]; if (v > m * .985 && mud < 8) { mud++; return 1; } if (mud > 1 && v < MAX[mud - 2] * .86) { mud--; return -1; } return 0; }
  return {
    get mud() { return mud; }, rpm: v => Math.min(1, Math.max(.28, v / MAX[mud - 1])),
    volume(on) { if (on === ligado) return; ligado = on; vai(saida.gain, on ? .85 : 0, .12); },
    /* a cada quadro */
    anda(e, dt) {
      const troca = mudanca(e.v); if (troca) corte = troca > 0 ? .055 : .035; corte -= dt; const rp = this.rpm(e.v), carga = corte > 0 ? .15 : .25 + .75 * e.ac, f = 34 + rp * 152; osc.forEach((o, j) => vai(o.frequency, f * (j ? 1.003 : 1), .018));
      vai(filtro.frequency, 500 + 5200 * carga * (.35 + .65 * rp), .03); vai(motor.gain, (.12 + .2 * carga) * (.6 + .4 * rp), .025); const v = e.v / 90;
      vai(vento.g.gain, .32 * v * v, .1); vai(vento.a.frequency, 500 + 900 * v, .1); vai(chia.g.gain, e.piso < 2 || e.piso === 4 ? Math.min(.5, Math.max(0, e.desliza - .1) * .8) * Math.min(1, e.v / 15) : 0, .05); vai(chia.a.frequency, 900 + 260 * e.desliza + 3 * e.v, .08);
      vai(brita.g.gain, e.piso === 3 ? .9 * Math.min(1, e.v / 22) : e.piso === 2 ? .45 * Math.min(1, e.v / 25) : 0, .04); vai(tre.frequency, Math.max(18, e.v / .7), .02); vai(treG.gain, e.piso === 1 ? .34 * Math.min(1, e.v / 20) : 0, .02); return troca;
    },
    pancada(f) { const g = ac.createGain(), a = ac.createBiquadFilter(), s = ac.createBufferSource(); a.type = "lowpass"; a.frequency.value = 420; s.buffer = b; g.gain.setValueAtTime(Math.min(1.1, f * .09), ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .32); s.connect(a).connect(g).connect(saida); s.start(0, Math.random()); s.stop(ac.currentTime + .35); },
    /* um apito curto (contagem e parciais) */
    apito(f, dur = .12, vol = .16) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(mesa); o.start(t); o.stop(t + dur + .02); },
    fecha() { try { vai(saida.gain, 0, .03); setTimeout(() => { osc.forEach(o => o.stop()); ruido.stop(); tre.stop(); saida.disconnect(); mesa.disconnect(); }, 160); } catch (e) {} }
  };
}
