/* Rali — o som: a caixa de velocidades, o motor e o chão (motor.js, que corre à parte da página), o navegador ao intercomunicador
   (frases gravadas) e, por cima, as pancadas, as buzinas do público e os apitos da partida. */
import { CAMPOS, FIM_ROTACOES as TOPO } from "./motor.js";
import { VOZ } from "../data/rali-voz.js";
import { CHAO as BOCADOS } from "../data/rali-chao.js";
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
/* As gravações (o navegador e o chão) descodificam-se uma vez por sessão. */
const gravacoes = {}, gravacao = (ac, f) => gravacoes[f] = gravacoes[f] || fetch("sons/" + f).then(r => { if (!r.ok) throw new Error("som"); return r.arrayBuffer(); }).then(b => new Promise((sim, nao) => { const p = ac.decodeAudioData(b, sim, nao); if (p && p.catch) p.catch(nao); })).catch(e => { delete gravacoes[f]; throw e; });

const FALA = 1.7; /* o navegador, contra o carro */
export function som(ac) {
  const saida = ac.createGain(), mesa = ac.createDynamicsCompressor(), carro = ac.createGain(), vaga = ac.createBiquadFilter(), radio = ac.createGain(); saida.gain.value = 0; vaga.type = "peaking"; vaga.frequency.value = 1700; vaga.Q.value = .6; vaga.gain.value = 0; mesa.threshold.value = -10; mesa.knee.value = 9; mesa.ratio.value = 5; mesa.attack.value = .004; mesa.release.value = .2; carro.connect(vaga).connect(saida); radio.connect(saida);
  /* uma pedra em cima de um grito do motor podia passar do máximo e estalar na coluna: os picos dobram-se em vez de se cortarem */
  const teto = ac.createWaveShaper(); teto.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return a < .7 ? x : Math.sign(x) * (.7 + .3 * Math.tanh((a - .7) / .3)); }); saida.connect(mesa).connect(teto).connect(ac.destination);
  const vai = (p, v, t = .03) => p.setTargetAtTime(v, ac.currentTime, t), dados = new Float32Array(CAMPOS.length); let no = null, fim = false, ligado = false, prova = 0, vez = 0, frase = null, fala = null, voz = 1, buf = null, acaba = 0, agua = null, passo = 0;
  /* O microfone do capacete também apanha o carro: enquanto o navegador fala, ouve-se o motor e o chão pelo intercomunicador, com o som apertado dele. */
  const mic = ["highpass", "lowpass"].map((t, i) => { const a = ac.createBiquadFilter(); a.type = t; a.frequency.value = [450, 2900][i]; return a; }), aperta = ac.createWaveShaper(), abre = ac.createGain(); aperta.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 5)); abre.gain.value = 0; mic[0].connect(mic[1]).connect(aperta).connect(abre).connect(radio);
  const pronto = (ac.audioWorklet ? carrega(ac) : Promise.reject()).then(() => { if (fim) return; no = new AudioWorkletNode(ac, "rali-motor", { numberOfInputs: 0, outputChannelCount: [2] }); no.port.postMessage(ligado); no.connect(carro); no.connect(mic[0]); }).catch(() => 0);
  const falas = gravacao(ac, "rali-navegador.mp3").then(b => { buf = b; }).catch(() => 0);
  const chao = Promise.all([gravacao(ac, "rali-chao.mp3"), pronto]).then(([b]) => { if (!no || fim) return 0; const d = b.getChannelData(0), o = {}, em = t => Math.round(t * b.sampleRate); for (const k in BOCADOS) o[k] = d.slice(em(BOCADOS[k][0]), em(BOCADOS[k][0] + BOCADOS[k][1])); no.port.postMessage(o, Object.values(o).map(x => x.buffer)); return 1; }).catch(() => 0);
  const liga = on => { if (on === ligado) return; ligado = on; vai(saida.gain, on ? .85 : 0, on ? .1 : .06); if (no) no.port.postMessage(on); if (!on) cala(); };
  const b = ac.createBuffer(1, Math.round(ac.sampleRate * 1.2), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  function cala() { if (frase) { try { frase.stop(); } catch (e) {} frase = fala = null; } acaba = 0; for (const [p, v] of [[carro.gain, 1], [vaga.gain, 0], [abre.gain, 0]]) { p.cancelScheduledValues(ac.currentTime); vai(p, v, .1); } }
  const api = {
    get vivo() { return !!no; }, get aProvar() { return !!prova; }, falas, chao, get fala() { return ac.currentTime < acaba; },
    volume(on) { clearInterval(prova); prova = 0; vez++; liga(on); }, voz(v) { voz = v; if (!v) cala(); },
    /* Diz uma frase; a que estiver a meio cala-se. Enquanto se fala, o carro abre espaço sobretudo no meio, onde estão as palavras: os graves e as pedras continuam, como para quem vai lá dentro. Devolve quanto dura. */
    diz(t) { const q = VOZ[t]; if (!q) return 0; if (!buf || !voz || !ligado) return q[1]; cala(); const s = ac.createBufferSource(), g = ac.createGain(), h = ac.currentTime; s.buffer = buf; g.gain.value = FALA * voz; s.connect(g).connect(radio); s.start(h, Math.max(0, q[0] - .02), q[1] + .09); frase = s; fala = g; acaba = h + q[1]; for (const [p, durante, depois, t] of [[carro.gain, .62, 1, .16], [vaga.gain, -7, 0, .16], [abre.gain, .10 * voz, 0, .09]]) { p.cancelScheduledValues(h); p.setTargetAtTime(durante, h, .03); p.setTargetAtTime(depois, acaba, t); } return q[1]; },
    cala,
    prova(dentro, motor) {
      api.volume(false); const eu = vez; Promise.all([pronto, falas, chao]).then(() => {
        if (!no || eu !== vez) return; const c = caixa(), e = { v: 17, ac: 1, tr: 0, desliza: .1, piso: 0, beta: 0, mao: 0 }, t0 = performance.now(); let antes = 0; c.poe(e.v); liga(true); api.diz("Direita quatro, cinquenta.");
        prova = setInterval(() => { const t = (performance.now() - t0) / 1000; if (t > 3) { api.volume(false); return; } e.v = 17 + 9 * Math.min(t, 2.1); e.ac = +(t < 2.1); e.desliza = e.ac ? .1 : .8; const troca = c.anda(e, t - antes); antes = t; api.anda(e, c, troca, dentro, motor, 0); }, 16);
      });
    },
    /* a cada imagem: e, o carro; cx, a caixa; troca, se mudou agora; dentro, se se conduz da cabina; motor, o volume escolhido; muro, o eco; molhado, a estrada */
    anda(e, cx, troca, dentro, motor, muro, molhado) {
      if (!no) return; const solto = e.piso === 1 ? 0 : 1, patina = e.ac > .4 && !(e.tr > .1) && !e.ar ? lim((12 - e.v) / 7, 0, 1) * .9 : 0; /* a arrancar a fundo as rodas patinam: escavam a terra ou chiam no asfalto */
      dados.set([cx.rpm, e.ac * (e.tr > .1 ? 0 : 1), e.tr, e.v, Math.max(patina, lim((e.desliza - .08) * 1.1, 0, 1)), solto, +(e.piso === 4), +!!e.ar, +dentro, motor, muro, troca, e.beta || 0, e.mao || 0, molhado || 0]); no.port.postMessage(dados);
      /* o caminho sacode quem vai a ler as notas, e a voz treme com ele */
      if (frase && voz) { passo = (passo + 1) % 1e6; const q = lim(e.v / 30, 0, 1.2) * (e.ar ? 0 : solto ? 1 : .3), t = passo * .1, n = (Math.sin(t * 5.3) + Math.sin(t * 7.9 + 1) + Math.random() * 1.4 - .7) * q; frase.playbackRate.value = 1 + n * .005; vai(fala.gain, FALA * voz * (1 - .05 * q + n * .04), .01); }
    },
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
    fecha() { api.volume(false); fim = true; vai(saida.gain, 0, .03); setTimeout(() => { if (no) { no.port.postMessage("fim"); no.disconnect(); } saida.disconnect(); mesa.disconnect(); teto.disconnect(); }, 160); }
  };
  return api;
}
