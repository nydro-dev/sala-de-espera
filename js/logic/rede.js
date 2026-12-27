/* Sala de Espera — Bólide, as corridas com amigos: o que vai pela rede e como se põe no sítio certo um carro que outra máquina conduz.
   Cada aparelho conduz o seu carro com a física do costume, por isso a rede nunca atrasa os comandos de quem joga. Dos outros sabe-se onde estavam há um bocadinho e em que
   comandos iam a carregar: como a física é a mesma em todo o lado, refaz-se aqui esse bocadinho e fica-se a saber onde estão agora. Quando chega uma notícia que não bate
   certo com o que se via, o carro acerta-se aos poucos, sem saltos. Pela mesma razão, só se manda notícia quando os outros já não adivinhavam o que o carro fez.
   Usam isto o aparelho (js/bolide/amigos.js) e o servidor (corridas/sala.js). O relógio da corrida conta-se em passos de 1/60 s desde que as luzes se apagam. */
(function (raiz) {
  "use strict";
  const LG = raiz.SalaLogica, B = LG.bolide, { DT, PI } = B, lim = (v, a, b) => v < a ? a : v > b ? b : v;

  /* Os aparelhos e o servidor têm de fazer exatamente as mesmas contas. Sobe-se este número quando mudam a física, os adversários ou o que vai pela rede: quem tiver a app de antes é convidado a atualizar. */
  const VERSAO = 1;

  /* ---------- Um carro em 29 bytes ----------
     n: qual é (a ordem na grelha); marcas: 1 imune, 2 mudou de sítio num instante, 4 vai sozinho, que quem o conduz fez uma pausa; q: em que passo estava assim (os 16 bits de baixo); m: o comando (ver codigo() em bolide.js) */
  const TAM = 29, IMUNE = 1, SALTO = 2, SOLTO = 4, GRAU = 32767 / PI, dobra = h => { h = (h + PI) % (2 * PI); return h < 0 ? h + PI : h - PI; };
  function escreve(v, o, n, c, q, m, marcas) {
    const L = B.pista().L; v.setUint8(o, n); v.setUint8(o + 1, marcas | lim(Math.round((c.dist - c.s) / L), -1, 1) + 1 << 4); v.setUint16(o + 2, q & 65535); v.setUint16(o + 4, m); v.setFloat32(o + 6, c.x); v.setFloat32(o + 10, c.z); v.setInt16(o + 14, Math.round(dobra(c.h) * GRAU));
    v.setInt16(o + 16, Math.round(lim(c.vx, -127, 127) * 256)); v.setInt16(o + 18, Math.round(lim(c.vz, -127, 127) * 256)); v.setInt16(o + 20, Math.round(lim(c.r, -4, 4) * 8000)); v.setInt8(o + 22, Math.round(c.vol * 127)); v.setUint8(o + 23, Math.round(c.ac * 255)); v.setUint8(o + 24, Math.round(c.tr * 255)); v.setUint8(o + 25, Math.round(c.desliza * 255)); v.setUint8(o + 26, Math.min(255, c.voltas)); v.setUint16(o + 27, c.i);
  }
  /* agora: o passo em que se está, para se saber de que passo se fala (na rede só vão 16 bits). Devolve null se não faz sentido. */
  function le(v, o, agora) {
    const a = v.getUint8(o + 1), e = { n: v.getUint8(o), marcas: a & 15, lado: (a >> 4) - 1, q: agora - ((agora - v.getUint16(o + 2)) << 16 >> 16), m: v.getUint16(o + 4), x: v.getFloat32(o + 6), z: v.getFloat32(o + 10), h: v.getInt16(o + 14) / GRAU, vx: v.getInt16(o + 16) / 256, vz: v.getInt16(o + 18) / 256, r: v.getInt16(o + 20) / 8000, vol: lim(v.getInt8(o + 22) / 127, -1, 1), ac: v.getUint8(o + 23) / 255, tr: v.getUint8(o + 24) / 255, desliza: v.getUint8(o + 25) / 255, voltas: v.getUint8(o + 26), i: v.getUint16(o + 27) };
    const P = B.pista(); return e.i < P.n && e.lado < 2 && e.m < 3025 && Math.abs(e.x - P.x[e.i]) < 60 && Math.abs(e.z - P.z[e.i]) < 60 ? e : null; /* 3025 é repor o carro: não se manda, vai já o sítio novo */
  }
  /* Põe o carro c como diz a notícia. O rumo fica o mais perto possível do que tinha, para não parecer que deu uma volta sobre si. */
  function poe(c, e) {
    const P = B.pista(), i = e.i, rx = e.x - P.x[i], rz = e.z - P.z[i], tx = P.tx[i], tz = P.tz[i], d = rz * tx - rx * tz; for (const k of ["i", "x", "z", "vx", "vz", "r", "vol", "ac", "tr", "desliza", "voltas"]) c[k] = e[k]; c.h = c.h + dobra(e.h - c.h);
    c.d = d; c.s = i * P.ds + lim((rx * tx + rz * tz) / Math.max(.2, 1 - d * P.k[i]), -P.ds, P.ds); c.dist = c.s + e.lado * P.L; c.v = Math.sqrt(e.vx * e.vx + e.vz * e.vz); c.piso = d < P.meia[i] + .3 && d > -P.meia[i] - .3 ? 0 : B.solo(P, i, d); c.bate = c.ms = 0; c.contra = false; return c;
  }

  /* ---------- Um carro que outra máquina conduz ----------
     Põe-se em k.longe, e corrida.js chama anda() em cada passo. suave: num ecrã acerta-se aos poucos; no servidor, logo. */
  const CEGO = 30, SOME = 1 - DT / .15, LONGE = 7, ATRAS = 150; /* passos sem notícias até deixar de fiar no último comando; quanto fica do desacerto a cada passo; metros a partir dos quais se muda logo de sítio; o mais que se refaz (passos) */
  function longe(k, suave) {
    const v = suave ? Object.assign({}, k.c) : k.c, o = { x: 0, z: 0, h: 0 }, fila = []; let m = B.codigo(B.comando(0, 0, 0)), q = null, f = 0;
    /* Há muito sem notícias, o último comando já não serve: a meio de uma curva levava-o direito à relva. Daí em diante segue a pista, à mesma distância da trajetória ideal. */
    const passo = idade => { if (idade <= CEGO) { const P = B.pista(); f = v.d - P.linha[v.i]; B.passo(v, B.decifra(m)); } else { const P = B.pista(), a = B.frente(v), l = P.meia[a] - 1.2; B.passo(v, B.piloto(v, .8, lim(P.linha[a] + f, -l, l))); } };
    return {
      v, get idade() { return q; }, get cod() { return m; },
      /* e: uma notícia (le). Se for de um passo que aqui ainda não chegou, espera por ele. */
      chega(e) { fila.push(e); if (fila.length > 12) fila.shift(); },
      anda(R, k) {
        const c = k.c, ia = c.i; let e = null; while (fila.length && fila[0].q <= R.k) e = fila.shift();
        if (e && q !== null && e.q < q) e = null; /* mais velha do que a que já se tinha */
        if (q === null && !e) { if (suave) return; } else if (!e) passo(R.k - q);
        else {
          if (q !== null) passo(R.k - q); const x = v.x + o.x, z = v.z + o.z, h = v.h + o.h; poe(v, e); m = e.m; q = e.q; for (let j = Math.max(q, R.k - ATRAS); j < R.k; j++) passo(j + 1 - q);
          o.x = x - v.x; o.z = z - v.z; o.h = dobra(h - v.h); if (e.marcas & SALTO || o.x * o.x + o.z * o.z > LONGE * LONGE) o.x = o.z = o.h = 0; k.imune = e.marcas & IMUNE ? .5 : 0;
        }
        if (suave) { o.x *= SOME; o.z *= SOME; o.h *= SOME; const hc = c.h; for (const n in v) c[n] = v[n]; c.x += o.x; c.z += o.z; c.h = hc + dobra(v.h + o.h - hc); }
        const n = B.pista().n; let j = (c.i - ia + n) % n; if (j < 60) for (; j > 0; j--) k.hora[(c.i - j + 1 + n) % n] = R.t; /* por onde passou, e quando: é daqui que saem os segundos entre carros */
      }
    };
  }

  /* ---------- Quando mandar notícias ----------
     Guarda o que os outros julgam que o carro está a fazer. Só se manda outra quando isso falha por uma mão-travessa, ou, se não há ninguém por perto, por meio metro. */
  const PERTO = 45, CEDO = 3, TARDE = 15; /* passos entre notícias, no mínimo e no máximo (este, sempre menos do que CEGO) */
  function sombra(n) {
    const v = {}, b = new DataView(new ArrayBuffer(TAM)); let m = 0, q = -1e9, imune = false;
    return {
      get q() { return q; }, bytes: b,
      /* Chama-se em cada passo, depois de andar. m: o comando desse passo; perto: há outro carro a menos de PERTO metros? Devolve true quando é preciso mandar o que está em bytes. */
      passo(R, k, cod, perto, salto) {
        const c = k.c, idade = R.k - q; if (idade < 1e8) B.passo(v, B.decifra(m)); const im = k.imune > 0;
        if (!salto && im === imune) { if (idade < CEDO) return false; if (idade < TARDE) { const x = c.x - v.x, z = c.z - v.z, h = Math.abs(dobra(c.h - v.h)), l = perto ? .1 : .5; if (x * x + z * z < l * l && h < (perto ? .014 : .06)) return false; } }
        imune = im; m = cod; q = R.k; escreve(b, 0, n, c, q, m, (im ? IMUNE : 0) | (salto ? SALTO : 0) | (k.solto ? SOLTO : 0)); if (v.h === undefined) Object.assign(v, c); poe(v, le(b, 0, q)); return true;
      }
    };
  }
  /* Há outro carro a menos de PERTO metros deste? */
  function acompanhado(R, k) { for (const o of R.carros) if (o !== k) { const x = o.c.x - k.c.x, z = o.c.z - k.c.z; if (x * x + z * z < PERTO * PERTO) return true; } return false; }

  /* ---------- As horas ----------
     Que horas são no servidor? Pergunta-se, e a resposta traz a hora dele; a meio caminho entre a ida e a volta, era essa a hora daqui. Vale a resposta mais rápida das últimas: é a que
     menos se pode enganar. Aqui as horas são as do relógio do aparelho (ms), que nunca anda para trás. */
  function horas() {
    const l = []; return {
      /* Cada resposta só se pode enganar em metade do que demorou. Se duas não podem estar ambas certas, o relógio do aparelho parou pelo meio (dormiu): valem só as novas. */
      acerta(ida, la, volta) { const n = { d: la - (ida + volta) / 2, r: volta - ida }; if (l.some(x => Math.abs(x.d - n.d) > (x.r + n.r) / 2 + 20)) l.length = 0; l.push(n); if (l.length > 9) l.shift(); }, esquece() { l.length = 0; },
      get certo() { return l.length > 0; }, get ida() { return l.length ? Math.min(...l.map(x => x.r)) : 0; },
      get dif() { let m = l[0]; for (const x of l) if (x.r <= m.r) m = x; return m ? m.d : 0; }
    };
  }

  /* ---------- O que se manda ----------
     Tudo o que é da sala vai em texto (JSON). Em bytes, só o que se repete muito; o primeiro diz o que é. */
  const CARRO = 1, HORA = 2, CARROS = 3, TOMA = 4;
  /* do aparelho: o carro que conduz. vez: sobe de cada vez que o servidor lhe entrega o carro, para as notícias de antes não contarem */
  function doCarro(vez, b) { const u = new Uint8Array(2 + TAM); u[0] = CARRO; u[1] = vez; u.set(new Uint8Array(b.buffer, b.byteOffset, TAM), 2); return u; }
  /* do servidor: os carros de que há notícias. l: DataViews de TAM bytes */
  function deCarros(k, l) { const u = new Uint8Array(6 + l.length * TAM); u[0] = CARROS; u[1] = l.length; new DataView(u.buffer).setUint32(2, k); l.forEach((b, j) => u.set(new Uint8Array(b.buffer, b.byteOffset, TAM), 6 + j * TAM)); return u; }
  function leCarros(v) { const n = v.byteLength >= 6 ? v.getUint8(1) : 0, l = []; if (v.byteLength !== 6 + n * TAM) return l; for (let j = 0; j < n; j++) { const e = le(v, 6 + j * TAM, v.getUint32(2)); if (e) l.push(e); } return l; }
  /* do servidor: "o carro é outra vez teu", como está agora, no passo k. O passo vai inteiro: quem esteve fora pode vir muito atrasado, e ainda não saber que horas são */
  function toma(k, vez, b) { const u = deCarros(k, [b]); u[0] = TOMA; u[1] = vez; return u; }
  const leToma = v => v.byteLength === 6 + TAM ? le(v, 6, v.getUint32(2)) : null;
  const pergunta = t => { const v = new DataView(new ArrayBuffer(9)); v.setUint8(0, HORA); v.setFloat64(1, t); return v.buffer; };
  const resposta = (t, la) => { const v = new DataView(new ArrayBuffer(17)); v.setUint8(0, HORA); v.setFloat64(1, t); v.setFloat64(9, la); return v.buffer; };

  LG.rede = { VERSAO, TAM, IMUNE, SALTO, SOLTO, CARRO, HORA, CARROS, TOMA, dobra, escreve, le, poe, longe, sombra, acompanhado, horas, doCarro, deCarros, leCarros, toma, leToma, pergunta, resposta };
  if (typeof module !== "undefined" && module.exports) module.exports = LG.rede;
})(typeof globalThis !== "undefined" ? globalThis : this);
