/* Rali — o som: a caixa de velocidades, o motor e o resto do carro (motor.js, que corre à parte da página), o navegador ao intercomunicador
   (frases gravadas) e, por cima, as pancadas, as buzinas do público e os apitos da partida. */
import { CAMPOS, FIM_ROTACOES as TOPO } from "./motor.js";
import { VOZ } from "../data/rali-voz.js";
const lim = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- Caixa ----------
   Seis mudanças curtas. No ar as rodas disparam e o motor grita, como nos carros a sério. */
const CHAO = 2300, FIM = [15, 23.5, 32, 41, 50.5, 62]; /* m/s de cada mudança, no fim das rotações */
export function caixa() {
  let m = 1, rpm = CHAO, desde = 1, voa = 0; const em = (g, v) => v / FIM[g - 1] * TOPO;
  return {
    get mud() { return m; }, get rpm() { return rpm; }, get cheio() { return lim((rpm - CHAO) / (TOPO - CHAO), .03, 1); },
    poe(v) { for (m = 1; m < 6 && em(m, v) > TOPO * .96; m++); desde = 1; voa = 0; rpm = lim(em(m, v), CHAO, TOPO); },
    /* parado na partida: o motor sobe e segura-se com o acelerador, à espera do verde */
    parado(ac, dt) { m = 1; const alvo = ac > .1 ? 5600 + 260 * Math.sin(performance.now() * .021) : CHAO; rpm += (alvo - rpm) * (1 - Math.exp(-dt * (ac > .1 ? 8 : 4))); return 0; },
    /* a cada imagem; devolve 1 quando sobe e -1 quando desce */
    anda(e, dt) {
      let t = 0; desde += dt; if (desde > .13 && !e.ar) { if (m < 6 && em(m, e.v) > TOPO * .985) t = 1; else if (m > 1 && (em(m - 1, e.v) < 6500 && (e.tr > .1 || e.ac < .2) || em(m, e.v) < 4300)) t = -1; }
      if (t) { m += t; desde = 0; } voa += ((e.ar && e.ac > .3 ? 1 : 0) - voa) * (1 - Math.exp(-dt * (e.ar ? 5 : 14)));
      rpm = lim(em(m, e.v), CHAO, TOPO); if (m === 1 && e.ac > .4 && e.v < 11) rpm = Math.max(rpm, 5700 - e.v * 40); /* a arrancar, as rodas patinam */ rpm = Math.min(TOPO + 150, rpm + voa * 1700 + (e.desliza || 0) * e.ac * 420); return t;
    }
  };
}

const carregados = new WeakMap(), carrega = ac => { if (!carregados.has(ac)) carregados.set(ac, ac.audioWorklet.addModule(new URL("./motor.js", import.meta.url)).catch(e => { carregados.delete(ac); throw e; })); return carregados.get(ac); };
/* As frases do navegador: descodificam-se uma vez por sessão. */
let banda = null; const frasesDe = ac => banda = banda || fetch("sons/rali-navegador.mp3").then(r => { if (!r.ok) throw new Error("som"); return r.arrayBuffer(); }).then(b => new Promise((sim, nao) => { const p = ac.decodeAudioData(b, sim, nao); if (p && p.catch) p.catch(nao); })).catch(e => { banda = null; throw e; });

export function som(ac) {
  const saida = ac.createGain(), mesa = ac.createDynamicsCompressor(), carro = ac.createGain(), radio = ac.createGain(); saida.gain.value = 0; mesa.threshold.value = -10; mesa.knee.value = 9; mesa.ratio.value = 5; mesa.attack.value = .004; mesa.release.value = .2; carro.connect(saida); radio.connect(saida); saida.connect(mesa).connect(ac.destination);
  const vai = (p, v, t = .03) => p.setTargetAtTime(v, ac.currentTime, t), dados = new Float32Array(CAMPOS.length); let no = null, fim = false, ligado = false, prova = 0, vez = 0, frase = null, voz = 1, buf = null, acaba = 0, agua = null;
  const pronto = (ac.audioWorklet ? carrega(ac) : Promise.reject()).then(() => { if (fim) return; no = new AudioWorkletNode(ac, "rali-motor", { numberOfInputs: 0, outputChannelCount: [2] }); no.port.postMessage(ligado); no.connect(carro); }).catch(() => 0);
  const falas = frasesDe(ac).then(b => { buf = b; }).catch(() => 0);
  const liga = on => { if (on === ligado) return; ligado = on; vai(saida.gain, on ? .85 : 0, on ? .1 : .06); if (no) no.port.postMessage(on); if (!on) cala(); };
  const b = ac.createBuffer(1, Math.round(ac.sampleRate * 1.2), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  function cala() { if (frase) { try { frase.stop(); } catch (e) {} frase = null; } acaba = 0; vai(carro.gain, 1, .1); }
  const api = {
    get vivo() { return !!no; }, get aProvar() { return !!prova; }, falas, get fala() { return ac.currentTime < acaba; },
    volume(on) { clearInterval(prova); prova = 0; vez++; liga(on); }, voz(v) { voz = v; if (!v) cala(); },
    /* Diz uma frase; a que estiver a meio cala-se. O motor baixa um pouco enquanto se fala, para se perceber. Devolve quanto dura. */
    diz(t) { const q = VOZ[t]; if (!q) return 0; if (!buf || !voz || !ligado) return q[1]; cala(); const s = ac.createBufferSource(), g = ac.createGain(), h = ac.currentTime; s.buffer = buf; g.gain.value = 1.25 * voz; s.connect(g).connect(radio); s.start(h, Math.max(0, q[0] - .02), q[1] + .09); frase = s; acaba = h + q[1]; carro.gain.cancelScheduledValues(h); carro.gain.setTargetAtTime(.50, h, .04); carro.gain.setTargetAtTime(1, acaba, .16); return q[1]; },
    cala,
    prova(dentro, motor) {
      api.volume(false); const eu = vez; Promise.all([pronto, falas]).then(() => {
        if (!no || eu !== vez) return; const c = caixa(), e = { v: 17, ac: 1, tr: 0, desliza: .1, piso: 0 }, t0 = performance.now(); let antes = 0; c.poe(e.v); liga(true); api.diz("Direita quatro, cinquenta.");
        prova = setInterval(() => { const t = (performance.now() - t0) / 1000; if (t > 3) { api.volume(false); return; } e.v = 17 + 9 * Math.min(t, 2.1); e.ac = +(t < 2.1); const troca = c.anda(e, t - antes); antes = t; api.anda(e, c, troca, dentro, motor, 0); }, 16);
      });
    },
    /* a cada imagem: e, o carro; cx, a caixa; troca, se mudou agora; dentro, se se conduz da cabina; motor, o volume escolhido; muro, o eco */
    anda(e, cx, troca, dentro, motor, muro) { if (!no) return; dados.set([cx.rpm, e.ac * (e.tr > .1 ? 0 : 1), e.tr, e.v, lim((e.desliza - .08) * 1.1, 0, 1), e.piso === 1 ? 0 : 1, +(e.piso === 4), +!!e.ar, +dentro, motor, muro, troca]); no.port.postMessage(dados); },
    pancada(f, grave) { const g = ac.createGain(), a = ac.createBiquadFilter(), s = ac.createBufferSource(), t = ac.currentTime; a.type = "lowpass"; a.frequency.value = grave ? 170 : 460; s.buffer = b; g.gain.setValueAtTime(Math.min(1.5, f * .13), t); g.gain.exponentialRampToValueAtTime(.001, t + (grave ? .26 : .34)); s.connect(a).connect(g).connect(carro); s.start(t, Math.random() * .3); s.stop(t + .4); },
    /* a alavanca do travão de mão: três dentes ao puxar, uma pancada seca ao largar */
    alavanca(puxa) { if (!ligado) return; for (const [d, f, q, v] of puxa ? [[0, 2600, 2, .7], [.026, 3100, 2, .85], [.055, 1300, 1.2, 1.2]] : [[0, 900, 1.2, 1.2]]) { const t = ac.currentTime + d, g = ac.createGain(), a = ac.createBiquadFilter(), s = ac.createBufferSource(); a.type = "bandpass"; a.frequency.value = f; a.Q.value = q; s.buffer = b; g.gain.setValueAtTime(.0001, ac.currentTime); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + .045); s.connect(a).connect(g).connect(carro); s.start(t, Math.random() * .9); s.stop(t + .06); } },
    /* o público: uma buzina de ar comprimido e o bruaá; f é a força, lado de -1 a 1 */
    publico(f, lado) {
      const t = ac.currentTime, p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(), g = ac.createGain(), a = ac.createBiquadFilter(), s = ac.createBufferSource(); if (p.pan) p.pan.value = lado * .7; p.connect(carro);
      a.type = "bandpass"; a.frequency.value = 950; a.Q.value = .8; s.buffer = b; s.loop = true; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16 * f, t + .5); g.gain.linearRampToValueAtTime(.0001, t + 2.1); s.connect(a).connect(g).connect(p); s.start(t); s.stop(t + 2.2);
      const h = 380 + Math.random() * 90; for (const [r, q] of [[1, 0], [1.006, 0], [1.26, .02]]) { const o = ac.createOscillator(), v = ac.createGain(), l = ac.createBiquadFilter(); o.type = "sawtooth"; o.frequency.setValueAtTime(h * r * .94, t + .3 + q); o.frequency.linearRampToValueAtTime(h * r, t + .38 + q); l.type = "lowpass"; l.frequency.value = 2400; v.gain.setValueAtTime(.0001, t + .3); v.gain.linearRampToValueAtTime(.05 * f, t + .33); v.gain.setValueAtTime(.05 * f, t + 1); v.gain.linearRampToValueAtTime(.0001, t + 1.1); o.connect(l).connect(v).connect(p); o.start(t + .3); o.stop(t + 1.15); }
    },
    /* a chuva, de 0 a 1; dentro da cabina ouve-se abafada, a bater no tejadilho */
    chuva(q, dentro) {
      if (!agua) { if (q < .02) return; agua = { g: ac.createGain(), a: ac.createBiquadFilter(), l: [] }; agua.g.gain.value = 0; agua.a.type = "bandpass"; agua.a.Q.value = .35; for (const r of [.83, 1.09]) { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = r; s.connect(agua.a); s.start(); agua.l.push(s); } agua.a.connect(agua.g).connect(carro); }
      vai(agua.g.gain, q * (dentro ? .085 : .06), .2); vai(agua.a.frequency, dentro ? 900 : 3400, .1); if (q < .01 && agua.g.gain.value < .002) { agua.l.forEach(s => s.stop()); agua.g.disconnect(); agua = null; }
    },
    /* um trovão ao longe, uns segundos depois do clarão: ronca e vai morrendo */
    trovao(espera, f) { if (!ligado) return; const t = ac.currentTime + espera, g = ac.createGain(), a = ac.createBiquadFilter(), s = ac.createBufferSource(); a.type = "lowpass"; a.frequency.setValueAtTime(210, t); a.frequency.exponentialRampToValueAtTime(70, t + 3.4); s.buffer = b; s.loop = true; s.playbackRate.value = .5; g.gain.setValueAtTime(.0001, ac.currentTime); g.gain.setValueAtTime(.0001, t); for (const [d, v] of [[.25, .8], [.6, .35], [.95, .7], [1.5, .3], [2, .42], [3.6, .001]]) g.gain.linearRampToValueAtTime(v * f, t + d); s.connect(a).connect(g).connect(carro); s.start(t); s.stop(t + 3.7); },
    apito(f, dur = .12, vol = .16) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(mesa); o.start(t); o.stop(t + dur + .02); },
    fecha() { api.volume(false); fim = true; vai(saida.gain, 0, .03); setTimeout(() => { if (no) { no.port.postMessage("fim"); no.disconnect(); } saida.disconnect(); mesa.disconnect(); }, 160); }
  };
  return api;
}
