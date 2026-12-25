/* Fuga do hospital — o som, todo sintetizado: uma música em bicos de pés que aperta quando alguém desconfia e desata a correr quando dão por ti,
   e os barulhos do hospital. Sem ficheiros. A música marca-se um nadinha à frente do relógio do áudio, para não falhar quando o ecrã se atrasa. */
const NOTA = n => 440 * Math.pow(2, (n - 69) / 12);
/* Ré menor. Cada compasso tem 16 tempos; 0 é silêncio. */
const BAIXO = [[38, 0, 0, 45, 0, 0, 41, 0, 40, 0, 0, 45, 0, 0, 37, 0], [38, 0, 0, 45, 0, 0, 41, 0, 43, 0, 0, 46, 0, 45, 0, 0], [34, 0, 0, 41, 0, 0, 38, 0, 33, 0, 0, 40, 0, 0, 37, 0], [38, 0, 0, 45, 0, 0, 41, 0, 40, 0, 37, 0, 38, 0, 0, 0]];
const PICADO = [[0, 0, 62, 0, 0, 65, 0, 0, 0, 0, 64, 0, 61, 0, 0, 0], [0, 0, 62, 0, 0, 65, 0, 69, 0, 0, 67, 0, 0, 0, 64, 0], [0, 0, 58, 0, 0, 62, 0, 0, 0, 0, 57, 0, 61, 0, 64, 0], [0, 0, 62, 0, 65, 0, 64, 0, 61, 0, 0, 0, 62, 0, 0, 0]];
const CORRIDA = [[38, 38, 50, 38, 38, 49, 38, 38, 48, 38, 38, 47, 38, 45, 46, 49], [34, 34, 46, 34, 34, 45, 34, 34, 43, 34, 34, 41, 33, 40, 43, 45]];

export function som(a) {
  const sai = a.createGain(), mus = a.createGain(), sala = a.createDelay(.5), eco = a.createGain(), fil = a.createBiquadFilter(); sai.gain.value = 1.9; mus.gain.value = 0; sala.delayTime.value = .19; eco.gain.value = .24; fil.type = "lowpass"; fil.frequency.value = 1900; /* um corredor vazio devolve o som */
  /* o travão final deixa a música ouvir-se bem num telemóvel sem que os sustos rebentem o som */
  const trava = a.createDynamicsCompressor(); trava.threshold.value = -12; trava.knee.value = 8; trava.ratio.value = 12; trava.attack.value = .002; trava.release.value = .18; trava.connect(a.destination);
  sai.connect(trava); mus.connect(sai); sai.connect(fil).connect(sala).connect(eco).connect(trava);
  const nb = a.createBuffer(1, a.sampleRate, a.sampleRate), d = nb.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = s * 16807 % 2147483647; d[i] = s / 1073741823.5 - 1; }
  const nota = (f, t, dur, v, tipo = "triangle", para = sai, fim) => { const o = a.createOscillator(), g = a.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (fim) o.frequency.exponentialRampToValueAtTime(fim, t + dur); g.gain.value = 0; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(para); o.start(t); o.stop(t + dur + .03); };
  const sopro = (t, dur, v, f, tipo = "lowpass", para = sai, fim) => { const b = a.createBufferSource(), q = a.createBiquadFilter(), g = a.createGain(); b.buffer = nb; q.type = tipo; q.frequency.setValueAtTime(f, t); if (fim) q.frequency.exponentialRampToValueAtTime(fim, t + dur); g.gain.value = 0; g.gain.setValueAtTime(v, t); /* sem o 0, a primeira amostra saía no máximo: um estalo */ g.gain.exponentialRampToValueAtTime(.0001, t + dur); b.connect(q).connect(g).connect(para); b.start(t, (t * 7.3) % .5, dur + .05); };
  let passo = 0, prox = 0, ligada = false, caca = false, lado = 0, coracao = 0;
  /* Um tempo da música. perigo vai de 0 a 1. */
  function toca(t, i, perigo) {
    const c = Math.floor(i / 16), k = i % 16;
    if (caca) { const n = CORRIDA[c % 2][k]; nota(NOTA(n), t, .13, .13, "sawtooth", mus); nota(NOTA(n + 12), t, .09, .045, "square", mus); if (k % 4 === 0) { nota(120, t, .16, .34, "sine", mus, 42); } if (k % 8 === 4) sopro(t, .13, .17, 1800, "highpass", mus); if (k % 2) sopro(t, .035, .07, 6500, "highpass", mus); if (c % 2 && k % 6 === 0) nota(NOTA(74 + (k ? 1 : 0)), t, .2, .035, "sawtooth", mus); return; }
    const b = BAIXO[c % 4][k], p = PICADO[c % 4][k]; if (b) { nota(NOTA(b), t, .26, .2, "triangle", mus); nota(NOTA(b + 12), t, .2, .09, "triangle", mus); nota(NOTA(b + 24), t, .07, .035, "triangle", mus); } if (p && (c % 8 > 1 || perigo > .3)) nota(NOTA(p), t, .17, .085, "triangle", mus); if (k % 8 === 4) sopro(t, .03, .035, 5200, "highpass", mus);
    if (perigo > .28 && k % 2 === 0) nota(NOTA(k % 4 ? 57 : 58), t, .1, .05 * perigo, "sawtooth", mus);
  }
  return {
    /* Chama-se a cada imagem. */
    anda(perigo, emCaca, on) {
      const t = a.currentTime; if (on !== ligada) { ligada = on; mus.gain.setTargetAtTime(on ? .8 : 0, t, on ? .3 : .08); prox = t + .06; if (on) passo = 0; } if (!on) return; if (emCaca !== caca) { caca = emCaca; passo = 0; prox = t + .02; } if (prox < t - .3) prox = t + .03;
      while (prox < t + .14) { toca(prox, passo++, perigo); prox += 60 / (caca ? 158 : 100 + 14 * perigo) / 4; }
      if (!caca && perigo > .45 && t > coracao) { coracao = t + 1.05 - perigo * .5; nota(62, t, .13, .3 * perigo, "sine", sai, 44); nota(56, t + .16, .13, .22 * perigo, "sine", sai, 40); }
    },
    faz(e, perto = 1) {
      const t = a.currentTime + .005, v = Math.max(.12, perto); switch (e.e) {
        case "passo": lado ^= 1; if (e.carro) sopro(t, .09, .05, 700, "bandpass"); else if (e.corre) { sopro(t, .07, .3, lado ? 950 : 800); nota(lado ? 118 : 105, t, .06, .12, "sine", sai, 62); } else sopro(t, .045, .055, lado ? 700 : 600); break;
        case "porta": sopro(t, .3, .11 * v, 500, "bandpass", sai, 2200); break;
        case "maquina": case "quadro": case "luz": nota(1500, t, .03, .05, "square"); sopro(t, .04, .2, 2600); break;
        case "cafe": for (let k = 0; k < 7; k++) { sopro(t + k * .11, .09, .4 * v, 900 + k % 3 * 420, "bandpass"); nota(150 + k % 2 * 45, t + k * .11, .09, .16 * v, "square"); } nota(880, t + .85, .5, .09 * v, "sine"); nota(1318, t + 1, .6, .09 * v, "sine"); break;
        case "ouviu": nota(392, t, .11, .1, "triangle"); nota(523, t + .11, .2, .11, "triangle", sai, 587); break;
        case "visto": for (const n of [62, 68, 74, 80]) nota(NOTA(n), t, .55, .1, "sawtooth"); nota(110, t, .4, .4, "sine", sai, 46); sopro(t, .3, .25, 3000, "highpass"); break;
        case "perdeu": nota(440, t, .16, .07, "triangle", sai, 370); nota(330, t + .17, .26, .07, "triangle", sai, 262); break;
        case "alarme": for (let k = 0; k < 4; k++) nota(k % 2 ? 740 : 988, t + k * .16, .14, .07, "square"); break;
        case "tombo": nota(900, t, .3, .12, "sine", sai, 180); nota(95, t + .3, .22, .45, "sine", sai, 40); sopro(t + .3, .2, .4, 700); break;
        case "desliza": nota(1250, t, .22, .06, "sawtooth", sai, 1900); break;
        case "pastel": [659, 831, 988, 1318].forEach((f, k) => nota(f, t + k * .07, .3, .1, "triangle")); break;
        case "cartao": nota(784, t, .1, .1, "triangle"); nota(1175, t + .09, .25, .1, "triangle"); break;
        case "destranca": nota(1175, t, .08, .07, "square"); sopro(t + .1, .06, .35, 1500); nota(130, t + .1, .1, .25, "sine"); break;
        case "trancada": nota(185, t, .13, .1, "square"); nota(185, t + .17, .18, .1, "square"); break;
        case "armario": case "carro": case "sair": sopro(t, .16, .2, 480, "lowpass", sai, 1100); nota(170, t + .1, .07, .14, "sine", sai, 90); break;
        case "apita": nota(720, t, .12, .2 * v, "square", sai, 1500); nota(1450, t + .13, .16, .16 * v, "square", sai, 640); nota(1440, t, .12, .1, "triangle", sai, 3000); break;
        case "acorda": sopro(t, .25, .3 * v, 380, "bandpass", sai, 900); nota(140, t, .2, .14 * v, "sawtooth", sai, 260); nota(520, t + .3, .16, .1, "triangle", sai, 780); break;
        case "ronco": sopro(t, .75, .11 * v, 190, "bandpass", sai, 330); nota(58, t, .7, .05 * v, "sawtooth", sai, 82); sopro(t + 1.05, .6, .05 * v, 900, "bandpass", sai, 500); break;
        case "elevador": sopro(t, .3, .16, 600, "bandpass", sai, 1500); nota(82, t + .25, 1.3, .16, "triangle", sai, 124); break;
        case "plim": nota(1318, t, .5, .13, "sine"); nota(1047, t + .16, .7, .12, "sine"); sopro(t + .1, .28, .12, 1400, "bandpass", sai, 600); break;
        case "bata": sopro(t, .2, .2, 900, "bandpass", sai, 2600); nota(660, t + .16, .22, .08, "triangle", sai, 880); break;
        case "camaras": nota(988, t, .07, .05, "square"); nota(1480, t + .08, .07, .05, "square"); break;
        case "apanhado": [392, 370, 349, 311].forEach((f, k) => nota(f, t + k * .2, k === 3 ? .7 : .19, .13, "triangle", sai, k === 3 ? 277 : f)); break;
        case "fugiu": [587, 740, 880, 1175, 880, 1175, 1480].forEach((f, k) => { nota(f, t + k * .1, .32, .11, "triangle"); nota(f / 2, t + k * .1, .3, .06, "sine"); }); break;
      }
    },
    fecha() { mus.gain.setTargetAtTime(0, a.currentTime, .05); setTimeout(() => { sai.disconnect(); mus.disconnect(); eco.disconnect(); trava.disconnect(); }, 900); }
  };
}
