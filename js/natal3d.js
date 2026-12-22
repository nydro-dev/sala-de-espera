/* Sala de Espera — a sala em 3D enfeitada para o Natal. Carregado por js/sala.js só de 8 de dezembro a 6 de janeiro.
   Uma grinalda de pinheiro com luzes, presa em pregos de latão por cima do painel e do relógio, e um presépio de barro
   pintado no banco. Quem sabe as datas é js/natal.js; aqui só se constrói e se ilumina.
   As luzes iluminam mesmo a parede: a cada imagem calcula-se num mapa pequeno quanto chega a cada sítio, e os materiais
   da sala leem esse mapa. Custa quase nada e acompanha cada lâmpada a acender e a tremeluzir. */
import * as T from "./vendor/three.js";
import { costura, latao, torno } from "./sala3d.js";
import { presepio } from "./presepio3d.js";

const V3 = (x, y, z) => new T.Vector3(x, y, z), lim = (v, a, b) => Math.max(a, Math.min(b, v)), suave = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
/* Sorteio com semente: a grinalda sai igual em todos os aparelhos e nas fotografias. */
const sorte = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- Grinalda: festões entre pregos, centrados no candeeiro, no painel e no relógio ---------- */
const VAO = .87, PREGO = 2.50, QUEDA = .145, ZG = .058, FESTOES = 9;
const pontoFestao = (k, t) => V3((k - FESTOES / 2 + t) * VAO, PREGO - QUEDA * (1 - (2 * t - 1) * (2 * t - 1)), ZG);

export function prepara(U, passe, alvo) {
  /* Lâmpadas: lugar, intensidade em repouso e fase da cintilação. */
  const r = sorte(24), lamp = [];
  for (let k = 0; k < FESTOES; k++) for (let i = 0; i < 15; i++) {
    const p = pontoFestao(k, (i + .5 + (r() - .5) * .35) / 15), a = (r() * 2 - 1) * 1.75;
    lamp.push({ p: p.add(V3(0, Math.sin(a) * .054, Math.max(-.02, Math.cos(a) * .054))), a, f: r() * 6.28, v: .5 + r() * .9, i: .82 + r() * .36 });
  }
  const N = lamp.length, R = [-3.6, .55, 7.8, 2.6], mapa = alvo(312, 104), b = new Float32Array(N * 4);
  lamp.forEach((l, i) => { b[i * 4] = l.p.x; b[i * 4 + 1] = l.p.y; b[i * 4 + 2] = l.p.z; });
  const u = { uLuzes: { value: mapa.texture }, uLuzR: { value: new T.Vector4(R[0], R[1], 1 / R[2], 1 / R[3]) }, uLuzC: { value: new T.Color(1, .50, .17) }, uLume: { value: V3(-.3, .66, .36) }, uLumeC: { value: new T.Color(0, 0, 0) } };
  /* Em cada ponto da parede: luz que lá chega de frente (r), de cima (g) e do lado (b). */
  const mMapa = passe(`uniform vec4 b[${N}];void main(){vec2 p=vec2(${R[0].toFixed(2)},${R[1].toFixed(2)})+v*vec2(${R[2].toFixed(2)},${R[3].toFixed(2)});vec3 s=vec3(0.);
      for(int i=0;i<${N};i++){vec3 d=vec3(b[i].xy-p,b[i].z);float q=1./(dot(d,d)+.0004);s+=d*(q*sqrt(q)*b[i].w);}gl_FragColor=vec4(s.z,s.y,s.x,1.);}`, { b: { value: b } });
  const perto = `{vec3 nM=inverseTransformDirection(normal,viewMatrix);vec3 qL=texture2D(uLuzes,(vW.xy-uLuzR.xy)*uLuzR.zw).rgb;irradiance+=uLuzC*max(0.,qL.r*nM.z+qL.g*nM.y+qL.b*nM.x);
      #ifdef PAREDE
      radiance+=uLuzC*vec3(1.,.72,.42)*qL.r*.30;
      #else
      radiance+=uLuzC*length(qL)*.10*(.5+.5*nM.y);vec3 dL=uLume-vW;float rL=dot(dL,dL);irradiance+=uLumeC*max(0.,dot(nM,dL)/sqrt(rL)*.8+.2)/(rL+.006);
      #endif
      }`;
  return { u, lamp, N, b, mapa, mMapa, pars: "uniform sampler2D uLuzes;uniform vec4 uLuzR;uniform vec3 uLuzC,uLume,uLumeC;", corpo: perto };
}

/* Junta muitas peças pequenas numa malha só, para a placa gráfica a desenhar de uma vez. */
function malha(p, n, c, i, e) {
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(n), 3));
  if (c) g.setAttribute("color", new T.BufferAttribute(new Float32Array(c), 3)); for (const k in e || {}) g.setAttribute(k, new T.BufferAttribute(new Float32Array(e[k]), 1)); g.setIndex(i); return g;
}

export function monta(E) {
  const { cen, L, U, add } = E, r = sorte(8), bom = latao({ cor: 0xC79A58, r: .24 });

  /* ---------- Ramos de pinheiro ---------- */
  const mRamo = costura(new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: T.DoubleSide }), {}, { normal_fragment_maps: "normal=normalize(vNormal);" });
  const X = V3(), Y = V3(), Z = V3(0, 0, 1), d = V3(), n = V3(), l = V3(), q = V3(), w = V3();
  for (let k = 0; k < FESTOES; k++) {
    const P = [], NN = [], C = [], I = [], M = 84;
    for (let i = 0; i < M; i++) {
      const t = (i + r() * .8) / M, o = pontoFestao(k, t), s = pontoFestao(k, t + .01).sub(pontoFestao(k, t - .01)).normalize(); Y.crossVectors(Z, s).normalize(); X.crossVectors(s, Y);
      const a = i * 2.39996 + r() * .5, el = .55 + r() * .45, ce = Math.cos(el) * (i % 2 ? 1 : -1), se = Math.sin(el), comp = .070 + r() * .036, tom = .75 + r() * .5, frio = r();
      d.copy(s).multiplyScalar(ce).addScaledVector(Y, Math.sin(a) * se).addScaledVector(X, Math.cos(a) * se * .8).normalize(); if (o.z + d.z * comp < .012) d.z = Math.abs(d.z) * .2, d.normalize();
      const A = V3().crossVectors(d, Math.abs(d.y) < .9 ? V3(0, 1, 0) : V3(1, 0, 0)).normalize(), B = V3().crossVectors(d, A), G = 44;
      for (let j = 0; j < G; j++) {
        const h = (j + .5) / G, b = j * 2.39996 + i, ab = 1.02 - .62 * h * h, ln = (.034 - .012 * h) * (.8 + r() * .4), la = .00105 + r() * .0004;
        n.copy(A).multiplyScalar(Math.cos(b)).addScaledVector(B, Math.sin(b)); l.copy(d).multiplyScalar(Math.cos(ab)).addScaledVector(n, Math.sin(ab)); w.crossVectors(l, Z).normalize().multiplyScalar(la);
        q.copy(o).addScaledVector(d, h * comp); const v = P.length / 3, m = V3().copy(q).addScaledVector(l, ln * .45), f = V3().copy(q).addScaledVector(l, ln); f.y -= ln * .10;
        for (const [x, lado] of [[q, 0], [m, 1], [m, -1], [f, 0]]) P.push(x.x + w.x * lado, x.y + w.y * lado, Math.max(.004, x.z + w.z * lado));
        const nn = V3().copy(q).sub(o).addScaledVector(n, .02).normalize(); nn.z += .45; nn.normalize(); for (let e = 0; e < 4; e++) NN.push(nn.x, nn.y, nn.z);
        [.35, .8, .8, 1.25].forEach(e => { const g = tom * e * (.45 + .55 * h); C.push((.030 + .018 * frio) * g, (.098 - .012 * frio) * g, (.034 + .022 * (1 - frio)) * g); }); I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    const m = new T.Mesh(malha(P, NN, C, I), mRamo); m.castShadow = true; m.receiveShadow = true; cen.add(m);
  }

  /* ---------- Bagas de azevinho ---------- */
  { const P = [], NN = [], I = [], bola = new T.SphereGeometry(1, 9, 6), bp = bola.attributes.position, bi = bola.index;
    for (let k = 0; k < FESTOES; k++) for (let i = 0; i < 4; i++) { const o = pontoFestao(k, (i + .32 + r() * .36) / 4), a = (r() * 2 - 1) * 1.1; o.y += Math.sin(a) * .05; o.z += Math.cos(a) * .05;
      for (let j = 0; j < 3; j++) { const e = j * 2.094 + a, ra = .0078 + r() * .0016, v = P.length / 3; for (let m = 0; m < bp.count; m++) { P.push(o.x + Math.cos(e) * .0088 + bp.getX(m) * ra, o.y + Math.sin(e) * .0088 + bp.getY(m) * ra, o.z + (j % 2) * .004 + bp.getZ(m) * ra); NN.push(bp.getX(m), bp.getY(m), bp.getZ(m)); } for (let m = 0; m < bi.count; m++) I.push(v + bi.getX(m)); } }
    const m = new T.Mesh(malha(P, NN, null, I), costura(new T.MeshPhysicalMaterial({ color: 0xA3160E, roughness: .35, clearcoat: 1, clearcoatRoughness: .1 }), {}, {})); m.castShadow = m.receiveShadow = true; cen.add(m); }

  /* ---------- Pregos ---------- */
  for (let k = 0; k <= FESTOES; k++) { const o = pontoFestao(k, 0), t = torno([[0, 0], [.006, 0], [.006, .05], [.016, .056], [.021, .066], [.018, .076], [.008, .081], [0, .082]], bom, 28); t.rotation.x = Math.PI / 2; add(t, o.x, o.y + .035, .002); }

  /* ---------- Lâmpadas ---------- */
  { const P = [], NN = [], I = [], ix = [], perf = [[0, -.0150], [.0026, -.0138], [.0049, -.0100], [.0057, -.0052], [.0050, 0], [.0036, .0040], [.0030, .0058]], G = 9;
    const casq = [], cn = [], ci = [];
    L.lamp.forEach((p, k) => { const o = p.p, R = new T.Matrix4().makeRotationZ(-Math.sin(p.a) * 1.1 + (p.f - 3.14) * .16), v0 = P.length / 3;
      perf.forEach(([a, y], i) => { for (let j = 0; j < G; j++) { const an = j / G * 6.2832; q.set(Math.cos(an) * a, y, Math.sin(an) * a).applyMatrix4(R).add(o); P.push(q.x, q.y, q.z); const s = i < 3 ? -1 + i * .4 : .2; q.set(Math.cos(an), s, Math.sin(an)).normalize().applyMatrix4(R); NN.push(q.x, q.y, q.z); ix.push(k); if (i) { const a0 = v0 + (i - 1) * G + j, a1 = v0 + (i - 1) * G + (j + 1) % G, b0 = a0 + G, b1 = a1 + G; I.push(a0, b0, a1, a1, b0, b1); } } });
      const c0 = casq.length / 3; [[.0036, .0035], [.0036, .015], [0, .0155]].forEach(([a, y], i) => { for (let j = 0; j < 7; j++) { const an = j / 7 * 6.2832; q.set(Math.cos(an) * a, y, Math.sin(an) * a).applyMatrix4(R).add(o); casq.push(q.x, q.y, q.z); q.set(Math.cos(an), 0, Math.sin(an)).applyMatrix4(R); cn.push(q.x, q.y, q.z); if (i) { const a0 = c0 + (i - 1) * 7 + j, a1 = c0 + (i - 1) * 7 + (j + 1) % 7; ci.push(a0, a0 + 7, a1, a1, a0 + 7, a1 + 7); } } }); });
    const uA = { value: new Float32Array(L.N) }; E.uA = uA;
    const mL = new T.ShaderMaterial({ uniforms: { a: uA, cor: { value: new T.Color(1, .60, .24) } }, vertexShader: `attribute float ix;uniform float a[${L.N}];varying float vA;varying vec3 vN,vP;void main(){vA=a[int(ix+.5)];vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vP=-m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform vec3 cor;varying float vA;varying vec3 vN,vP;void main(){float f=max(0.,dot(normalize(vN),normalize(vP)));vec3 c=mix(cor*vec3(.8,.5,.3),mix(cor,vec3(1.,.80,.50),.6)*1.5,f*f);gl_FragColor=vec4(c*(.02+vA*15.),1.);}` });
    const m = new T.Mesh(malha(P, NN, null, I, { ix }), mL); cen.add(m); cen.add(new T.Mesh(malha(casq, cn, null, ci), costura(new T.MeshStandardMaterial({ color: 0x0B1F12, roughness: .5 }), {}, {}))); }

  const K = presepio(E), pre = K.monta(E); L.u.uLume.value.copy(pre.luzeiro);

  /* ---------- Câmara do presépio ----------
     Vai aos Reis, segue pelo banco até à cabana e chega-se à manjedoura. "z" é a aproximação que a sala usa em todas as sequências. */
  const C0 = pre.centro, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), P1 = [[.34, 1.04, 1.60], [-.36, .69, .36], 33], P2 = [[.04, .91, 1.20], [C0.x, C0.y + .02, C0.z], 27.5];
  const IDA = 1.9, VOLTA = 1.8; let nasce = 0;
  const filme = {
    saida: 0, dura: 0,
    comeca(z, nascer) { const r = pre.reis[1].getWorldPosition(V3()); filme.nasce = nascer; filme.aos = [[r.x + .27, .95, 1.52], [r.x - .02, .625, .47], 27]; filme.saida = nascer ? 8.6 : 9.9; filme.dura = filme.saida + VOLTA; filme.passo(0, z); },
    sai(t) { if (t < filme.saida) { filme.saida = t; filme.dura = t + VOLTA; } return filme.dura; },
    passo(t, z) {
      const q = Math.min(t, filme.saida), n = filme.nasce, a = n ? 1 : suave((q - 3.0) / 2.6), b = suave((q - (n ? 1.6 : 5.4)) / (n ? 5.4 : 4.2)), c = [0, 1, 2].map(i => i < 2 ? mix(mix(filme.aos[i], P1[i], a), P2[i], b) : filme.aos[2] + (P1[2] - filme.aos[2]) * a + (P2[2] - P1[2]) * b);
      z.k = suave(t / IDA) * (1 - suave((t - filme.saida) / VOLTA)); z.o = c[0]; z.a = c[1]; z.f = c[2]; z.foco = mix([filme.aos[1][0], .62, .48], [C0.x, C0.y, C0.z + .03], Math.max(a, b));
      if (n) { const k = Math.max((t - 3.1) / 1.5, (t - filme.saida) / VOLTA); /* quem volta mais cedo também o deixa lá */ pre.menino.visible = k > 0; pre.menino.scale.setScalar(1.42 * (k <= 0 ? .001 : 1 - Math.pow(1 - lim(k, 0, 1), 3) * .85)); nasce = k <= 0 ? .5 * suave((t - 1.8) / 1.3) : Math.exp(-Math.max(0, k - .3) * 1.1); if (t >= filme.dura) nasce = 0; }
    }
  };

  /* ---------- Luz ---------- */
  let brilho = 1, liga = null, tempo = 0, noite = 0;
  const acesa = (l, i, t) => { let v = l.i * (.86 + .14 * Math.sin(t * l.v + l.f)); if (liga != null) { const q = (liga - i / L.N * 1.7) * 3.2; v *= q <= 0 ? 0 : q >= 1 ? 1 : (Math.sin(q * 26 + i) > -.2 ? 1 : .25) * q; } return v; };
  return {
    /* n: 1 noite, 0 dia. */
    luz(n) { noite = n; brilho = .8 + .2 * n; L.u.uLuzC.value.setRGB(1, .50, .17).multiplyScalar(.075); },
    /* As lâmpadas acendem-se uma a uma; s segundos antes de começar. */
    liga(s) { liga = -(s || 0); },
    /* e: o que o presépio mostra (js/natal.js). */
    estado(e) { pre.menino.visible = e.menino; pre.menino.scale.setScalar(1.42); pre.poeReis(e.reis); },
    caminham(a, b, t) { pre.poeReis(a + (b - a) * suave(t), t < 1 ? t : 0); }, filme,
    passo(dt, mexe) { tempo += mexe ? dt : 0; const tr = 1 + .06 * Math.sin(tempo * 7.3) * Math.sin(tempo * 2.9);
      L.u.uLumeC.value.setRGB(1, .56, .20).multiplyScalar((.016 + .110 * noite) * tr + .20 * nasce * (.35 + .65 * noite)); K.mEstrela.emissiveIntensity = .7 + 1.1 * noite + 3.2 * nasce; K.mChama.uniforms.k.value = tr * (1 + .6 * nasce); if (liga != null) { liga += dt; if (liga > 2.4) liga = null; } L.lamp.forEach((l, i) => { const v = acesa(l, i, tempo) * brilho; L.b[i * 4 + 3] = v; E.uA.value[i] = v; }); },
    /* No reflexo da parede só contam a estrela e as luzes: poupa-se desenhar o presépio outra vez. */
    reflexo(sim) { pre.pesados.forEach(m => { m.layers.mask = sim ? 0 : 1; }); },
    mapa: L.mMapa, alvo: L.mapa,
    fechar() { L.mapa.dispose(); }
  };
}
