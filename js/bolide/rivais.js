/* Bólide — os adversários no ecrã: o mesmo carro de quem joga, com as cores, a senha e a equipa de cada um.
   Vão todos juntos para a placa gráfica, num desenho por grau de pormenor (ao pé, a meio e ao longe) e mais um para as sombras: dez carros custam pouco mais do que dois.
   A cena diz onde está cada um (poe, asas) e o que se vê sai daqui (desenha). */
import * as T from "../vendor/three.js";
import { U, SOMBRA } from "./luz.js";
import { inteiro, materialCarro, folhaDe, PINTURAS, RODA } from "./carro.js";

/* As equipas são todas inventadas. base, clara e viva: as três cores da pintura; no mapa e na classificação conta a primeira, ou mapa, se for escura demais para se ver.
   A da casa é a do carro de quem joga: só entra aqui nas corridas com amigos, quando é de outra pessoa. */
const SERIFA = "$px Cartaz, Georgia, serif", GROSSA = "800 $px Jost, sans-serif", DEITADA = "italic 700 $px Jost, sans-serif";
export const EQUIPAS = {
  casa: { senha: 1, equipa: "Sala de Espera", tipo: SERIFA, ...PINTURAS.casa, mapa: [72, 124, 236] },
  maximo: { senha: 2, equipa: "Hora Marcada", tipo: SERIFA, base: [186, 18, 34], clara: [246, 240, 226], viva: [22, 24, 34] },
  valter: { senha: 3, equipa: "Volte Amanhã", tipo: DEITADA, base: [222, 42, 128], clara: [252, 236, 242], viva: [38, 24, 84] },
  luis: { senha: 4, equipa: "Fila Única", tipo: GROSSA, base: [92, 38, 168], clara: [236, 228, 248], viva: [178, 232, 36] },
  lanca: { senha: 5, equipa: "Já a Seguir", tipo: SERIFA, base: [38, 172, 214], clara: [246, 248, 250], viva: [232, 58, 28] },
  carlos: { senha: 6, equipa: "Balcão Sete", tipo: GROSSA, base: [236, 232, 220], clara: [34, 34, 40], viva: [206, 34, 36] },
  fernando: { senha: 7, equipa: "Só Mais Cinco", tipo: DEITADA, base: [246, 196, 20], clara: [30, 30, 36], viva: [196, 26, 30] },
  jorge: { senha: 8, equipa: "Falta um Papel", tipo: SERIFA, base: [238, 104, 22], clara: [250, 244, 230], viva: [16, 42, 96] },
  oscar: { senha: 9, equipa: "Senha Perdida", tipo: GROSSA, base: [16, 128, 70], clara: [240, 240, 214], viva: [246, 208, 40] },
  felix: { senha: 10, equipa: "Pausa para Café", tipo: SERIFA, base: [74, 44, 30], clara: [240, 222, 190], viva: [60, 196, 178] }
};
export const cor = q => { const E = EQUIPAS[q.id || q]; return "rgb(" + (E ? E.mapa || E.base : [233, 174, 43]).join() + ")"; };

/* Uma malha repetida: o que muda de carro para carro vem num só bloco de números, escrito de novo em cada imagem. Quantos se desenham diz-se em quantos(). */
function repetida(g, mat, nomes, n) {
  const larg = nomes.length * 4, a = new Float32Array(n * larg), bloco = { isInterleavedBuffer: true, isInstancedInterleavedBuffer: true, meshPerAttribute: 1, array: a, stride: larg, count: n, usage: 35048, updateRanges: [], version: 0, onUploadCallback() {} };
  nomes.forEach((nome, j) => g.setAttribute(nome, { isInterleavedBufferAttribute: true, name: nome, data: bloco, array: a, count: n, itemSize: 4, offset: j * 4, normalized: false })); g.isInstancedBufferGeometry = true; g.instanceCount = 0;
  const o = new T.Mesh(g, mat); o.frustumCulled = false; o.visible = false; o.matrixAutoUpdate = false; return { o, a, larg, n: 0, quantos(k) { g.instanceCount = k; o.visible = k > 0; if (k) bloco.version++; } };
}
const LINHAS = ["iX", "iY", "iZ"], materialSombra = () => new T.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
  vertexShader: /* glsl */`uniform vec3 uSol; uniform sampler2D uSombra; uniform vec4 uSombraT; attribute vec4 iX, iY, iZ; varying vec2 vC; flat varying vec2 vK; varying float vS, vL;
    void main() { /* a mancha estica-se para o lado contrário ao sol */
      vec2 s = -uSol.xz / max(uSol.y, .22), k = vec2(dot(s, normalize(vec2(iX.x, iZ.x))), dot(s, normalize(vec2(iX.z, iZ.z)))), a = vec2(-2.95, -1.3), b = vec2(2.95, 1.3); a += min(min(k * .3, k * .75), 0.); b += max(max(k * .3, k * .75), 0.);
      vC = mix(a, b, position.xy); vK = k; vec4 w = vec4(vC.x, .02, vC.y, 1.); vec3 p = vec3(dot(iX, w), dot(iY, w), dot(iZ, w)); vS = texture2D(uSombra, (p.xz - uSombraT.xy) * uSombraT.zw).r; vL = distance(p, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  fragmentShader: "uniform vec3 uSol, uCorSol, uCeu;" + SOMBRA + /* glsl */`varying vec2 vC; flat varying vec2 vK; varying float vS, vL;
    void main() { vec2 m = mancha(vC - vK * .3, vC - vK * .75, vC); vec3 l = vec3(.21, .72, .07); float sol = dot(uCorSol, l) * uSol.y * (1. - vS), ceu = dot(uCeu, l), f = (sol * (1. - m.x) + ceu * (1. - max(.45 * m.x, .8 * m.y))) / (sol + ceu); gl_FragColor = vec4(.012, .014, .022, (1. - pow(f, .56)) * (1. - smoothstep(90., 170., vL))); }`
});

/* l: as pinturas que podem entrar na corrida ({ id, curto }), pela ordem em que a cena vai pôr os carros */
export function adversarios(l) {
  const n = l.length, grupo = new T.Group(), quem = nomes => l.map(q => Object.assign({ curto: nomes[q.id] || q.curto }, EQUIPAS[q.id])), folha = folhaDe(quem({})), mat = materialCarro(null, undefined, folha), NOMES = LINHAS.concat("iMov", "iEst", "iBase", "iClara", "iViva");
  const graus = [0, 1, 2].map(q => repetida(inteiro(q), mat, NOMES, n)), chao = new T.BufferGeometry(); chao.setAttribute("position", new T.BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0]), 3)); chao.setIndex(new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
  const sombras = repetida(chao, materialSombra(), LINHAS, n); sombras.o.renderOrder = 60; for (const g of graus) grupo.add(g.o); grupo.add(sombras.o);
  /* Cada carro responde ao mesmo que o de quem joga (carro.js), para a cena os assentar na pista da mesma maneira. */
  const carros = l.map((q, j) => {
    const E = EQUIPAS[q.id], k = { q, j, x: 0, y: 0, z: 0, M: new Float32Array(12), ang: 0, vira: 0, abre: 0, gira: 0, brasa: 0, trava: false, fora: false, longe: 1e9, px: 0, /* px: píxeis por metro; 0 se não se vê */ cor: [E.base, E.clara, E.viva].map(c => c.map(v => v / 255)) };
    k.g = { position: { set(x, y, z) { k.x = x; k.y = y; k.z = z; } }, rotation: { set(rx, ry, rz) { /* a mesma ordem do carro: primeiro rola, depois inclina, por fim roda */
      const cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sx = Math.sin(rx); k.M.set([cy * cz, sy * sx - cy * sz * cx, cy * sz * sx + sy * cx, k.x, sz, cz * cx, -cz * sx, k.y, -sy * cz, sy * sz * cx + cy * sx, cy * cx - sy * sz * sx, k.z]);
    } } };
    k.move = (metros, vira, rola, merg, v, trava) => { k.ang = (k.ang + metros / RODA) % (Math.PI * 2); k.vira = vira; k.gira = Math.min(1, v / 26); k.brasa += ((trava > .3 && v > 14 ? 1 : 0) - k.brasa) * .06; k.trava = trava > .1; };
    k.asas = a => { k.abre = a; }; return k;
  });
  const v = new T.Vector3(), perto = [];
  return {
    grupo, carros, graus,
    /* o nome que vai na asa de trás de cada pintura ({ id: nome }); nas que não vêm fica o do piloto da casa */
    nomes(o) { folhaDe(quem(o), folha); },
    /* cam: a câmara já no sítio; alt: a altura da imagem em píxeis. Só vai para a placa gráfica quem se pode ver, com o pormenor que o tamanho no ecrã pede. */
    desenha(cam, alt, tempo) {
      const tv = Math.tan(cam.fov * Math.PI / 360), th = tv * cam.aspect * 1.7; perto.length = 0; cam.updateMatrixWorld(true);
      for (const k of carros) { k.px = 0; if (k.fora) continue; v.set(k.x, k.y + .5, k.z).applyMatrix4(cam.matrixWorldInverse); const d = -v.z; k.longe = v.length(); if (d < -3.5 || d > 1500 || Math.abs(v.x) > (d + 4) * th + 3) continue; k.px = alt / (2 * tv * Math.max(1, k.longe)); perto.push(k); }
      perto.sort((a, b) => a.longe - b.longe); const conta = [0, 0, 0]; let s = 0;
      perto.forEach((k, j) => {
        const g = k.px > 46 && j < 4 ? 0 : k.px > 10 ? 1 : 2, G = graus[g], a = G.a, i = conta[g]++ * G.larg, [b, c, w] = k.cor; a.set(k.M, i); a[i + 12] = k.ang; a[i + 13] = k.vira; a[i + 14] = k.abre; a[i + 15] = k.j; a[i + 16] = k.gira; a[i + 17] = k.brasa; a[i + 18] = k.trava ? Math.sin(tempo * 38 + k.j * 2) > -.2 ? 1 : .2 : 0;
        a.set(b, i + 20); a.set(c, i + 24); a.set(w, i + 28); if (k.longe < 170) sombras.a.set(k.M, s++ * 12);
      });
      graus.forEach((G, j) => G.quantos(conta[j])); sombras.quantos(s);
    }
  };
}
