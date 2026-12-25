/* Fuga do hospital — a cena: levanta o hospital a partir do mapa, coze a luz dos candeeiros (com sombras) numa textura e põe toda a gente a mexer.
   Só sabe desenhar: quem manda são as regras (js/logic/fuga.js) e o jogo.js. As cores são as do ecrã, sem conversões.
   A câmara segue quem foge com calma e nunca abana: num telemóvel isso enjoa. */
import * as T from "../vendor/three.js";
import { obra, em, hex } from "./obra.js";
import { pessoa, carroLimpeza, carroRoupa, brinquedo, bataNoCabide, cabina } from "./gente.js";

const F = SalaLogica.fuga, lim = (v, a, b) => v < a ? a : v > b ? b : v, chega = (dt, k) => 1 - Math.exp(-dt * k), HP = 1.3, TX = 10, DEPOIS = 6; /* HP: altura das paredes; TX: pontos de luz por metro; DEPOIS: "desenha só o que está atrás" */
/* Chão (dois tons), faixa e parede, cadeiras, luz dos candeeiros e claridade de fundo de cada sítio. */
const TEMAS = {
  sala: { chao: ["#d9d2c0", "#cbc2ac"], parede: "#e9e4d6", cadeira: "#2C6FD8", luz: [1, .86, .62], fundo: [.17, .2, .33] },
  consultas: { chao: ["#cfdcd9", "#bccdca"], parede: "#dfeae6", cadeira: "#2f8a63", luz: [.9, .97, .86], fundo: [.15, .2, .32] },
  cafe: { chao: ["#d8b48c", "#c79f76"], parede: "#f0e2c8", cadeira: "#C2452D", luz: [1, .8, .52], fundo: [.18, .18, .3] },
  corredor: { chao: ["#c9d3e6", "#b5c2da"], parede: "#e4eaf5", cadeira: "#E9AE2B", luz: [1, .9, .74], fundo: [.18, .2, .34] },
  vigia: { chao: ["#b9c4d8", "#a6b3cb"], parede: "#d5deee", cadeira: "#8C4FA8", luz: [.78, .9, 1], fundo: [.13, .18, .33] },
  lavandaria: { chao: ["#c4dbe8", "#aecbdc"], parede: "#e3f0f6", cadeira: "#2C6FD8", luz: [.92, .97, 1], fundo: [.15, .2, .33] },
  raiox: { chao: ["#9fb0c9", "#8c9fbb"], parede: "#b9c8de", cadeira: "#17805C", luz: [.7, .86, 1], fundo: [.1, .14, .3] },
  arquivo: { chao: ["#c9b79c", "#b8a588"], parede: "#e2d5bd", cadeira: "#7d4a1c", luz: [1, .82, .55], fundo: [.15, .16, .29] },
  apagao: { chao: ["#8f9db8", "#7f8eab"], parede: "#a9b6cd", cadeira: "#2C6FD8", luz: [1, .62, .4], fundo: [.1, .13, .29] },
  pediatria: { chao: ["#f3dfa8", "#a9d8d0"], parede: "#fbf0dc", cadeira: "#E5484D", luz: [1, .88, .66], fundo: [.17, .2, .34] },
  entrada: { chao: ["#e0d9ca", "#8fa3c4"], parede: "#eee9db", cadeira: "#1E4FA3", luz: [1, .88, .66], fundo: [.16, .19, .33] }
};
const COR = { ronda: [1, .93, .62], curioso: [1, .62, .16], caca: [1, .2, .13], camara: [.5, .82, 1], engano: [.45, 1, .7] };

/* ---------- Sombreado ---------- */
const U = { uLuz: { value: null }, uTam: { value: new T.Vector2(1, 1) }, uFundo: { value: new T.Vector3() }, uA: { value: new T.Vector3() }, uB: { value: new T.Vector3() }, uDec: { value: null }, uAzul: { value: null }, uAgua: { value: null }, uT: { value: 0 } };
const PONTO = "attribute vec3 cor;attribute float tipo;varying vec3 vP,vN,vC;varying float vT;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;vC=cor;vT=tipo;gl_Position=projectionMatrix*viewMatrix*p;}";
const COR_FRAG = `uniform sampler2D uLuz,uDec,uAzul,uAgua;uniform vec2 uTam;uniform vec3 uFundo,uA,uB;uniform float uT;varying vec3 vP,vN,vC;varying float vT;
vec3 luz(vec2 p){return texture2D(uLuz,p/uTam).rgb*2.;}
float aca(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec3 n=normalize(vN),c=vC;vec2 p=vP.xz;float bri=0.;
  if(vT>2.5&&vT<3.5){gl_FragColor=vec4(c,1.);return;}
  vec2 q=p+n.xz*(vT>1.5&&vT<2.5?.2:.07);vec3 l=luz(q);
  if(vT>3.5){gl_FragColor=vec4(c*(.86+.3*luz(p).g),1.);return;}
  if(vT>.5&&vT<1.5){
    vec2 g=p*2.,i=floor(g),f=abs(fract(g)-.5);float x=mod(i.x+i.y,2.),j=smoothstep(.5,.475,max(f.x,f.y));
    c=mix(uA,uB,x)*(.955+.09*aca(i));c*=mix(.8,1.,j);
    vec4 d=texture2D(uDec,p/uTam);c=mix(c,d.rgb,d.a*.92);
    float w=smoothstep(.12,.5,texture2D(uAgua,p/uTam).r);if(w>0.){float o=sin(p.x*9.+uT*1.3)*sin(p.y*8.-uT*1.1);c=mix(c,vec3(.3,.52,.82),.5*w);bri=w*(.16+.5*smoothstep(.45,.95,o));}
    bri+=.05;
  }else if(vT>1.5){
    float u=abs(n.x)>.5?vP.z:vP.x,y=vP.y;if(y<.86){vec4 a=texture2D(uAzul,vec2(u,y-.02)/.42);c=a.rgb;c*=y<.03?.6:1.;}else if(y<.94)c=vec3(.12,.31,.64);
    c*=.82+.18*smoothstep(0.,.5,y);bri=.05;
  }
  float a=dot(luz(q+vec2(.4,0.))-luz(q-vec2(.4,0.)),vec3(.6)),b=dot(luz(q+vec2(0.,.4))-luz(q-vec2(0.,.4)),vec3(.6));
  vec3 d=normalize(vec3(a,.62,b+.16));float s=.42+.68*max(0.,dot(n,d));
  vec3 r=c*(uFundo*(.72+.38*n.y)*1.5+l*s)+l*bri;r=r/(1.+max(0.,max(r.r,max(r.g,r.b))-.82)*.7);
  gl_FragColor=vec4(r+(aca(gl_FragCoord.xy)-.5)/200.,1.);
}`;
const liso = (cor, alfa, o = {}) => new T.ShaderMaterial(Object.assign({ uniforms: { c: { value: new T.Vector4(...hex(cor), alfa) } }, vertexShader: "void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform vec4 c;void main(){gl_FragColor=c;}", transparent: true, depthWrite: false }, o));
/* O leque do olhar: a é (distância de 0 a 1, tapado por um móvel baixo, altura na parede). O vermelho que cresce de dentro é o quanto já desconfiam. */
const LEQUE = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Vector3(1, 1, 1) }, f: { value: 1 }, s: { value: 0 } },
  vertexShader: "attribute vec3 a;varying vec3 v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
  fragmentShader: "uniform vec3 c;uniform float f,s;varying vec3 v;void main(){float k=(.31-.14*v.x)*mix(1.,.34,step(.5,v.y))*(1.-v.z);k*=smoothstep(0.,.05,v.x);k+=.2*smoothstep(.965,.985,v.x)*(1.-v.z)*(1.-step(.5,v.y));vec3 q=c;if(s>.01&&v.x<s){q=vec3(1.,.24,.1);k*=1.5;}gl_FragColor=vec4(q*k*f,1.);}" });

/* ---------- Texturas feitas aqui ---------- */
const tela = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
function azulejo() {
  const c = tela(128, 128), x = c.getContext("2d"), A = "#1E4FA3", B = "#5d8bdc"; x.fillStyle = "#f4f3ec"; x.fillRect(0, 0, 128, 128);
  for (const [a, b] of [[0, 0], [128, 0], [0, 128], [128, 128]]) for (const [r, f] of [[44, A], [33, "#f4f3ec"], [22, "#E0A526"], [12, A]]) { x.fillStyle = f; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  x.translate(64, 64); for (let k = 0; k < 8; k++) { x.rotate(Math.PI / 4); x.fillStyle = k % 2 ? A : B; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-16, -16, -10, -36, 0, k % 2 ? -46 : -34); x.bezierCurveTo(10, -36, 16, -16, 0, 0); x.fill(); } x.fillStyle = "#E0A526"; x.beginPath(); x.arc(0, 0, 8, 0, 7); x.fill(); x.setTransform(1, 0, 0, 1, 0, 0);
  x.strokeStyle = "rgba(120,130,150,.75)"; x.lineWidth = 3; x.strokeRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
}
/* O que está pintado no chão: a linha verde que leva à saída, como nos hospitais, e o tapete da porta. */
function chaoPintado(S) {
  const M = S.M, Q = 32, c = tela(M.w * Q, M.h * Q), x = c.getContext("2d"); x.scale(Q, Q); x.lineCap = x.lineJoin = "round";
  const portas = M.portas.map(p => p.abre); M.portas.forEach(p => { p.abre = 1; }); /* a linha contorna os brinquedos, e onde há elevador vai até ele e continua no outro piso */
  M.brinquedos.forEach(b => { M.solido[b.i] = 1; }); const u = M.elevadores.find(q => F.caminho(M, M.partida, q)), outro = u && M.elevadores.find(q => q !== u), linhas = (u ? [[M.partida, u], [outro, M.saida]] : [[M.partida, M.saida]]).map(([a, b]) => [a, ...(F.caminho(M, a, { x: b.x, z: b.z }) || [])]); M.brinquedos.forEach(b => { M.solido[b.i] = 0; }); M.portas.forEach((p, i) => { p.abre = portas[i]; });
  for (const l of linhas) { for (const [o, cor, w] of [[-.16, "#1d8a55", .12], [.02, "#1E4FA3", .06]]) { x.strokeStyle = cor; x.globalAlpha = .85; x.lineWidth = w; x.beginPath(); l.forEach((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, X = p.x - (b.z - a.z) / d * o, Z = p.z + (b.x - a.x) / d * o; i ? x.lineTo(X, Z) : x.moveTo(X, Z); }); x.stroke(); }
  x.globalAlpha = .95; x.fillStyle = "#1d8a55"; for (let i = 3; i < l.length - 1; i += 6) { const a = l[i], b = l[i + 1], h = Math.atan2(b.z - a.z, b.x - a.x); x.save(); x.translate(a.x, a.z); x.rotate(h); x.beginPath(); x.moveTo(.34, 0); x.lineTo(-.12, -.27); x.lineTo(-.02, 0); x.lineTo(-.12, .27); x.fill(); x.restore(); } }
  const e = M.saida, d = e.z < 1 ? 1 : -1; x.globalAlpha = 1; x.fillStyle = "#14352b"; x.fillRect(e.x - .7, e.z + d * .62, 1.4, .72); x.strokeStyle = "#2f8a63"; x.lineWidth = .05; x.strokeRect(e.x - .62, e.z + d * .62 + .08, 1.24, .56);
  const t = new T.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return t;
}

/* ---------- O hospital ---------- */
function hospital(S, te) {
  const M = S.M, { w, h } = M, o = obra(), vidro = obra(), ch = (x, z) => x < 0 || z < 0 || x >= w || z >= h ? " " : M.c[z * w + x], par = c => c === "#", TOPO = "#1b2a52", acaso = SalaLogica.rng("fuga:" + S.N.id), ALTO = [0, 1, 0];
  const dentro = c => c !== "#" && c !== " ", lados = [[1, 0], [-1, 0], [0, 1], [0, -1]], frente = (x, z) => { for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const i = (z + b) * w + x + a; if (dentro(ch(x + a, z + b)) && !M.solido[i]) return Math.atan2(b, a); } return Math.PI / 2; };
  /* lá fora: o passeio de calçada e a noite */
  const e = M.saida; for (let x = -3; x < 3; x++) for (let z = -3; z < 0; z++) o.face([e.x + x, -.02, z + 1], [e.x + x + 1, -.02, z + 1], [e.x + x + 1, -.02, z], [e.x + x, -.02, z], ALTO, (x + z) & 1 ? "#5a6a92" : "#4d5c84", 4);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const c = ch(x, z), X = x + .5, Z = z + .5; if (c === " ") continue; const r1 = acaso(), r2 = acaso();
    if (c === "#") {
      const fino = .0; o.face([x, HP, z + 1], [x + 1, HP, z + 1], [x + 1, HP, z], [x, HP, z], ALTO, TOPO, 4);
      for (const [a, b] of lados) if (!par(ch(x + a, z + b))) { const n = [a, 0, b], fora = ch(x + a, z + b) === " ", t = fora ? 0 : 2, k = fora ? "#141f40" : te.parede, y0 = fora ? -.4 : fino, v = a ? [[x + (a + 1) / 2, y0, a > 0 ? z + 1 : z], [x + (a + 1) / 2, y0, a > 0 ? z : z + 1]] : [[b > 0 ? x : x + 1, y0, z + (b + 1) / 2], [b > 0 ? x + 1 : x, y0, z + (b + 1) / 2]]; o.face(v[0], v[1], [v[1][0], HP, v[1][2]], [v[0][0], HP, v[0][2]], n, k, t);
        /* friso claro no cimo, para o recorte das salas se ler bem no escuro */
        if (!fora) { const f = .07, A = a ? [x + (a > 0 ? 1 - f : 0), z] : [x, z + (b > 0 ? 1 - f : 0)], B = a ? [A[0] + f, z + 1] : [x + 1, A[1] + f]; o.face([A[0], HP + .004, B[1]], [B[0], HP + .004, B[1]], [B[0], HP + .004, A[1]], [A[0], HP + .004, A[1]], ALTO, "#4a66ad", 4); } }
      continue;
    }
    o.face([x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x, 0, z], ALTO, "#ffffff", 1);
    if (c === "%") { const v = "#%".includes(ch(x, z - 1)) || "#%".includes(ch(x, z + 1)), g = v ? [.06, 1] : [1, .06]; o.caixa(g[0] + .05, .12, g[1], em(X, .06, Z), "#5b6b90", .02); o.caixa(g[0] + .04, .06, g[1], em(X, HP - .03, Z), "#8CA2CF", .02); if (v ? z % 2 : x % 2) o.caixa(.07, HP, .07, em(X, HP / 2, Z), "#8CA2CF", .02); vidro.poe(new T.BoxGeometry(v ? .02 : 1, HP - .16, v ? 1 : .02), em(X, HP / 2, Z), "#cfe6ff"); }
    else if (c === "b") { const k = te.cadeira, s = z > h / 2 ? 1 : 1, y = .02 * r1; o.caixa(.78, .07, .62, em(X, .42, Z + .06), k, .035); o.caixa(.78, .5, .08, em(X, .7, Z - .27 * s, -.14), k, .04); o.caixa(1, .05, .07, em(X, .33, Z), "#8d99b3", .02); for (const a of [-.32, .32]) o.caixa(.05, .34, .5, em(X + a, .17, Z), "#6b7896", .02); if (r2 < .13) o.caixa(.3, .02, .22, em(X, .47 + y, Z + .06, 0, r1 * 3, 0), "#F6F4EC", .008); }
    else if (c === "d") { const v = ch(x, z - 1) === "d" || ch(x, z + 1) === "d"; o.caixa(1.001, .84, .7, em(X, .42, Z, 0, v ? Math.PI / 2 : 0), "#9a6a3c", .015); o.caixa(1.04, .07, .86, em(X, .88, Z, 0, v ? Math.PI / 2 : 0), "#e8dcc4", .025); o.caixa(.9, .1, .03, em(X, .46, Z + .36), "#E9AE2B", .01); if (r1 < .3) { o.caixa(.5, .32, .05, em(X, 1.13, Z + .02, .1), "#141c33", .02); o.caixa(.44, .26, .012, em(X, 1.133, Z - .01, .1), "#7fc0ff", .004, 3); o.caixa(.08, .12, .08, em(X, .96, Z), "#141c33", .02); } else if (r1 < .5) { o.caixa(.24, .05, .32, em(X - .2, .94, Z, 0, r2, 0), "#F6F4EC", .01); o.tubo(.05, .045, .1, em(X + .24, .97, Z + .1), "#C2452D", 10); } else if (r1 < .6) { o.tubo(.07, .05, .1, em(X, .97, Z), "#5d8bdc", 10); for (let k = 0; k < 5; k++) o.bola(.05, em(X + Math.cos(k * 1.3) * .06, 1.07 + k % 2 * .04, Z + Math.sin(k * 1.3) * .06), k % 2 ? "#E9A797" : "#E9AE2B", 8); } }
    else if (c === "c") { if (ch(x - 1, z) === "c") continue; const l = ch(x + 1, z) === "c" ? ch(x + 2, z) === "c" ? 3 : 2 : 1, cx = x + l / 2;
      if (l === 1) { o.caixa(.7, .05, .5, em(X, .78, Z), "#dfe6f2", .02); o.caixa(.7, .05, .5, em(X, .34, Z), "#dfe6f2", .02); for (const a of [-.31, .31]) for (const b of [-.21, .21]) { o.tubo(.02, .02, .78, em(X + a, .42, Z + b), "#8d99b3", 8); o.bola(.05, em(X + a, .05, Z + b), "#1a2030", 8); } o.caixa(.22, .14, .16, em(X - .15, .87, Z), "#C2452D", .03); o.caixa(.12, .03, .05, em(X - .15, .945, Z), "#ffffff", .01); o.tubo(.05, .05, .16, em(X + .16, .88, Z), "#7fc0ff", 10); o.caixa(.4, .16, .3, em(X, .44, Z), "#5d8bdc", .03); }
      else for (let k = 0; k < l; k += 2) { const q = l === 3 ? cx : cx; if (k) break; const L = l - .16; o.caixa(L, .09, .7, em(q, .5, Z), "#8d99b3", .03); o.caixa(L - .04, .16, .68, em(q, .62, Z), "#F6F4EC", .07); o.caixa(L * .62, .06, .74, em(q + L * .17, .71, Z), "#8fc4b8", .03); o.caixa(.36, .13, .5, em(q - L / 2 + .26, .75, Z), "#ffffff", .06); for (const a of [-1, 1]) { o.caixa(.05, .5, .72, em(q + a * (L / 2), .62, Z), "#5b6b90", .02); for (const b of [-.28, .28]) { o.tubo(.025, .025, .42, em(q + a * (L / 2 - .12), .25, Z + b), "#6b7896", 8); o.tubo(.06, .06, .04, em(q + a * (L / 2 - .12), .06, Z + b, Math.PI / 2), "#1a2030", 10); } } } }
    else if (c === "m") { o.tubo(.4, .4, .05, em(X, .7, Z), "#f3ead6", 20); o.tubo(.035, .035, .66, em(X, .35, Z), "#6b7896", 10); o.tubo(.22, .25, .04, em(X, .02, Z), "#6b7896", 16); if (r1 < .6) { o.tubo(.05, .04, .08, em(X - .12, .77, Z + .08), "#ffffff", 10); o.tubo(.04, .04, .01, em(X - .12, .806, Z + .08), "#4b2a14", 10); } else o.caixa(.26, .015, .34, em(X + .05, .735, Z, 0, r2 * 2, 0), "#7fa9e0", .006); o.tubo(.15, .15, .05, em(X, .42, Z + .42), te.cadeira, 14); o.tubo(.03, .03, .4, em(X, .2, Z + .42), "#6b7896", 8); }
    else if (c === "p") { o.tubo(.27, .2, .4, em(X, .2, Z), "#F6F4EC", 16); o.tubo(.275, .275, .07, em(X, .36, Z), "#1E4FA3", 16); o.tubo(.24, .24, .02, em(X, .405, Z), "#3a2416", 14); for (let k = 0; k < 11; k++) { const a = k * 2.4 + r1 * 6, q = .4 + (k % 3) * .22; o.bola(.3, em(X + Math.cos(a) * .16, .52 + (k % 4) * .1, Z + Math.sin(a) * .16, 0, -a, q + .35, 1, .13, .34), ["#2f8a63", "#3fa577", "#226b54"][k % 3], 8); } }
    else if (c === "a") { const f = frente(x, z), q = (a, b, y) => em(X + Math.cos(f) * a - Math.sin(f) * b, y, Z + Math.sin(f) * a + Math.cos(f) * b, 0, -f); o.caixa(.7, 1.72, .96, q(-.12, 0, .86), "#7d99c9", .04); for (const s of [-1, 1]) { o.caixa(.05, 1.58, .44, q(.245, .235 * s, .87), "#a9c0e8", .02); for (let k = 0; k < 4; k++) o.caixa(.02, .025, .26, q(.275, .235 * s, 1.35 + k * .07), "#5a76ab", .008); o.caixa(.05, .16, .035, q(.29, .06 * s, .86), "#E9AE2B", .012); } }
    else if (c === "v") { const f = frente(x, z), q = (a, b, y) => em(X + Math.cos(f) * a - Math.sin(f) * b, y, Z + Math.sin(f) * a + Math.cos(f) * b, 0, -f); o.caixa(.78, 1.7, .92, q(-.06, 0, .85), "#8a2c1b", .05); o.caixa(.03, .62, .74, q(.335, 0, 1.24), "#ffd98a", .01, 3); for (let k = 0; k < 3; k++) { o.tubo(.07, .055, .13, q(.355, -.22 + k * .22, 1.2).multiply(em(0, 0, 0)), "#5a2a12", 10, 3); } o.caixa(.03, .1, .6, q(.335, 0, .82), "#F6F4EC", .01, 3); o.caixa(.05, .3, .42, q(.33, 0, .5), "#2a0f0a", .02); }
    else if (c === "q") { const f = frente(x, z), q = (a, b, y) => em(X + Math.cos(f) * a - Math.sin(f) * b, y, Z + Math.sin(f) * a + Math.cos(f) * b, 0, -f); o.caixa(.6, 1.5, .84, q(-.16, 0, .75), "#5b6b90", .03); o.caixa(.03, 1.2, .7, q(.15, 0, .82), "#8CA2CF", .015); for (let k = 0; k < 6; k++) o.caixa(.02, .06, .1, q(.175, -.2 + (k % 3) * .2, 1.15 - (k / 3 | 0) * .17), k % 2 ? "#63E896" : "#FFD34D", .008, 3); o.caixa(.03, .24, .3, q(.17, 0, .6), "#E9AE2B", .01); }
    else if (c === "u") { /* o elevador: a chapa no chão, com as setas acesas */
      o.caixa(1.06, .03, 1.06, em(X, .012, Z), "#E9AE2B", .01); o.caixa(.94, .03, .94, em(X, .022, Z), "#46557c", .01); for (const s of [-1, 1]) for (const a of [-1, 1]) o.caixa(.26, .012, .07, em(X + a * .085, .044, Z + s * .2, 0, a * s * -.75, 0), "#ffe08a", .005, 3); }
    else if (c === "j") { o.tubo(.02, .02, 1.36, em(X, .68, Z), "#7d4a1c", 8); o.tubo(.2, .22, .04, em(X, .02, Z), "#7d4a1c", 14); o.bola(.045, em(X, 1.38, Z), "#E9AE2B", 8); }
    else if (c === "i") for (const [a, b] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (par(ch(x + a, z + b))) { o.caixa(a ? .05 : .26, .34, b ? .05 : .26, em(X + a * .475, 1.05, Z + b * .475), "#F6F4EC", .015); o.caixa(a ? .07 : .12, .16, b ? .07 : .12, em(X + a * .47, 1.05, Z + b * .47), "#FFD34D", .01, 3); break; }
  }
  /* a cadeira de quem adormeceu */
  for (const g of S.gente) if (g.dorme) { const C = Math.cos(g.h), D = Math.sin(g.h), q = (a, y) => em(g.x + C * a, y, g.z + D * a, 0, -g.h); o.caixa(.46, .07, .5, q(-.04, .36), te.cadeira, .03); o.caixa(.07, .52, .5, q(-.28, .66), te.cadeira, .03); for (const a of [-.22, .14]) o.caixa(.05, .34, .46, q(a, .17), "#6b7896", .015); }
  /* a saída: caixilho, letreiro verde e, à volta, o que se vê de noite */
  for (const s of [-1, 1]) o.caixa(.1, 1.75, .3, em(e.x + s * .5, .87, .5), "#2f8a63", .02); o.caixa(1.24, .42, .24, em(e.x, 1.9, .5), "#0f5a36", .04);
  const letreiro = tela(256, 80), lx = letreiro.getContext("2d"); lx.fillStyle = "#17a05c"; lx.fillRect(0, 0, 256, 80); lx.fillStyle = "#fff"; lx.font = "800 54px Jost,Futura,sans-serif"; lx.textAlign = "center"; lx.textBaseline = "middle"; lx.fillText("SAÍDA", 128, 43);
  const tl = new T.CanvasTexture(letreiro); tl.minFilter = T.LinearFilter; tl.generateMipmaps = false; const l = new T.Mesh(new T.PlaneGeometry(1.14, .34), new T.MeshBasicMaterial({ map: tl })); l.position.set(e.x, 1.95, .74); l.rotation.x = -.35; return { geo: o.malha(), vidro: vidro.malha(), letreiro: l };
}

/* ---------- A luz ----------
   Para cada ponto do chão, quanto lhe chega de cada candeeiro: as paredes tapam tudo e os móveis baixos fazem uma sombra curta. */
function forno(S, te) {
  const M = S.M, W = M.w * TX, H = M.h * TX, d8 = new Uint8Array(W * H * 4), tx = new T.DataTexture(d8, W, H); tx.minFilter = tx.magFilter = T.LinearFilter; for (let i = 3; i < d8.length; i += 4) d8[i] = 255;
  const fontes = M.luzes.map(l => ({ l, x: l.x, z: l.z, r: l.r, c: te.luz, f: 1.25, alto: 2.3 }));
  for (const [c, cor, r, f] of [["v", [1, .72, .4], 3.2, .8], ["E", [.25, 1, .55], 3.4, .8], ["q", [.4, .9, .6], 2, .35], ["i", [1, .85, .4], 1.8, .4], ["u", [1, .8, .4], 1.9, .55], ["j", [.9, .95, 1], 1.8, .5]]) M.c.forEach((x, i) => { if (x !== c) return; const a = i % M.w, b = i / M.w | 0; let q = [0, 0]; if (!"iuj".includes(c)) for (const v of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const j = F.casa(M, a + v[0] + .5, b + v[1] + .5); if (j >= 0 && !M.solido[j] && M.c[j] !== " ") { q = v; break; } } fontes.push({ x: a + .5 + q[0] * .62, z: b + .5 + q[1] * .62, r, c: cor, f, alto: 1.4 }); });
  function traca(s) {
    const x0 = Math.max(0, (s.x - s.r) * TX | 0), x1 = Math.min(W, (s.x + s.r) * TX + 1 | 0), z0 = Math.max(0, (s.z - s.r) * TX | 0), z1 = Math.min(H, (s.z + s.r) * TX + 1 | 0), v = new Float32Array((x1 - x0) * (z1 - z0)), PT = [[0, 0], [.24, .1], [-.1, .24], [-.24, -.1], [.1, -.24]];
    for (let b = z0; b < z1; b++) for (let a = x0; a < x1; a++) { const x = (a + .5) / TX, z = (b + .5) / TX, i = F.casa(M, x, z), D = Math.hypot(s.x - x, s.z - z); if (D >= s.r || M.alto[i] || M.c[i] === " ") continue; let q = 0; for (const [ox, oz] of PT) { const dx = s.x + ox - x, dz = s.z + oz - z, d = Math.hypot(dx, dz) || .01, r = F.raio(M, x, z, dx / d, dz / d, d); if (r.alto < d - .02) continue; q += r.baixo < d && s.alto * r.baixo / d < .62 ? .35 : 1; } const k = 1 - D / s.r; v[(b - z0) * (x1 - x0) + a - x0] = q / 5 * k * k * s.f * (1.15 - .15 * k); }
    return { x0, x1, z0, z1, v };
  }
  fontes.forEach(s => { s.m = traca(s); }); const soma = new Float32Array(W * H * 3);
  function coze() { soma.fill(0); for (const s of fontes) { if (s.l && !s.l.acesa) continue; const { x0, x1, z0, z1, v } = s.m; let k = 0; for (let b = z0; b < z1; b++) for (let a = x0; a < x1; a++) { const q = v[k++]; if (q) { const i = (b * W + a) * 3; soma[i] += q * s.c[0]; soma[i + 1] += q * s.c[1]; soma[i + 2] += q * s.c[2]; } } } for (let i = 0, j = 0; j < soma.length; i += 4, j += 3) { d8[i] = Math.min(255, soma[j] * 127); d8[i + 1] = Math.min(255, soma[j + 1] * 127); d8[i + 2] = Math.min(255, soma[j + 2] * 127); } tx.needsUpdate = true; }
  coze(); return { tx, coze };
}

/* ---------- Um leque de luz ---------- */
const RAIOS = 44;
function leque() {
  const n = RAIOS + 1, g = new T.BufferGeometry(), p = new Float32Array(n * 6 * 3), a = new Float32Array(n * 6 * 3), ix = []; /* por raio: dois pontos do claro, dois do tapado, dois da parede */
  for (let i = 0; i < RAIOS; i++) for (const k of [0, 2, 4]) { const x = i * 6 + k; ix.push(x, x + 1, x + 7, x, x + 7, x + 6); }
  g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("a", new T.BufferAttribute(a, 3)); g.setIndex(ix); const m = new T.Mesh(g, LEQUE()); m.frustumCulled = false; m.renderOrder = 3; let R = 0;
  return { m, poe(S, o, x, z, h, abre, ve, cor, forca, susto, dt) {
    R = R ? R + (ve - R) * chega(dt, 7) : ve; let q = 0; const v = (X, Y, Z, d, t, y) => { p[q] = X; p[q + 1] = Y; p[q + 2] = Z; a[q] = d; a[q + 1] = t; a[q + 2] = y; q += 3; };
    for (let i = 0; i < n; i++) { const w = h + (i / RAIOS - .5) * abre, dx = Math.cos(w), dz = Math.sin(w), r = F.raio(S.M, x, z, dx, dz, R, S.limpeza), f = r.alto, b = Math.min(f, Math.max(1.4, r.baixo + .15)), y = .035; v(x, y, z, 0, 0, 0); v(x + dx * b, y, z + dz * b, b / R, 0, 0); v(x + dx * b, y, z + dz * b, b / R, 1, 0); v(x + dx * f, y, z + dz * f, f / R, 1, 0); const bate = f < R - .05 && r.baixo === Infinity ? 1 : 0, c = f - .03; v(x + dx * c, 0, z + dz * c, f / R, 0, 1 - bate); v(x + dx * c, 1.1 * bate, z + dz * c, f / R, 0, 1); }
    g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; const u = m.material.uniforms; u.c.value.lerp(new T.Vector3(...cor), chega(dt, 10)); u.f.value = forca; u.s.value = susto;
  } };
}

export function cena(tl) {
  const r = new T.WebGLRenderer({ canvas: tl, antialias: true, powerPreference: "high-performance", stencil: false, alpha: false }), c = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .5, 90); r.setClearColor(new T.Color().setRGB(.043, .09, .2, T.SRGBColorSpace), 1); r.outputColorSpace = T.SRGBColorSpace;
  const mat = new T.ShaderMaterial({ uniforms: U, vertexShader: PONTO, fragmentShader: COR_FRAG }), vulto = { depthFunc: DEPOIS, transparent: false, blending: T.AdditiveBlending } /* opaco, para se desenhar antes das pessoas: senão via-se por cima delas próprias */, vultoEu = liso("#ff7a5c", .6, vulto), vultoEles = liso("#7fa9e0", .3, vulto), sombra = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: {}, vertexShader: "varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 v;void main(){float d=length(v)*2.;gl_FragColor=vec4(0.02,.03,.1,.5*smoothstep(1.,.25,d));}" });
  const chapa = new T.PlaneGeometry(1, 1), anelG = new T.PlaneGeometry(2, 2); U.uAzul.value = azulejo(); let g = null, W = null, larg = 1, alt = 1;
  const anel = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new T.Vector3(1, 1, 1) } }, vertexShader: "varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform float k;uniform vec3 c;varying vec2 v;void main(){float d=length(v);float a=smoothstep(k-.13,k,d)*smoothstep(k+.015,k,d)*(1.-k);gl_FragColor=vec4(c*a*.8,1.);}" });
  const deita = (m, y) => { m.rotation.x = -Math.PI / 2; m.position.y = y; return m; }, larga = x => x && x.traverse(m => { if (m.geometry && m.geometry !== chapa && m.geometry !== anelG) m.geometry.dispose(); const t = m.material; if (t && ![mat, vultoEu, vultoEles, sombra].includes(t)) { if (t.map) t.map.dispose(); t.dispose(); } });
  const foco = { x: 0, z: 0, y: 0, ok: false };

  function poe(S) {
    if (g) { c.remove(g); larga(g); for (const k of ["uLuz", "uDec", "uAgua"]) if (U[k].value) U[k].value.dispose(); } g = new T.Group(); c.add(g);
    const M = S.M, te = TEMAS[S.N.tema] || TEMAS.sala, H = hospital(S, te), L = forno(S, te), sombraDe = s => { const m = deita(new T.Mesh(chapa, sombra), .02); m.scale.set(s, s, 1); m.renderOrder = 2; g.add(m); return m; };
    U.uTam.value.set(M.w, M.h); U.uLuz.value = L.tx; U.uFundo.value.set(...te.fundo); U.uA.value.set(...hex(te.chao[0])); U.uB.value.set(...hex(te.chao[1])); U.uDec.value = chaoPintado(S);
    const agua = new Uint8Array(M.w * M.h * 4), ta = new T.DataTexture(agua, M.w, M.h); ta.minFilter = ta.magFilter = T.LinearFilter; ta.needsUpdate = true; U.uAgua.value = ta;
    const casa = new T.Mesh(H.geo, mat); casa.renderOrder = 0; const vi = new T.Mesh(H.vidro, liso("#a9d0ff", .16)); vi.renderOrder = 8; g.add(casa, vi, H.letreiro); if (!H.vidro.index.count) vi.visible = false;
    const BR = M.brinquedos.length ? [0, 1, 2].map(brinquedo) : [], CB = M.elevadores.length ? cabina() : null, BT = M.batas.length ? bataNoCabide() : null;
    W = { S, L, agua, ta, aneis: [], portas: M.portas.map(p => { const o = obra(), k = p.chave ? "#C2452D" : "#8fb4e6"; o.caixa(.5, HP - .06, .09, em(0, HP / 2 - .03, 0), k, .02); o.caixa(.3, .5, .1, em(0, .86, 0), p.chave ? "#e07a62" : "#d7e8ff", .02); o.caixa(.05, .2, .13, em(.17, .62, 0), "#22335F", .015); const ge = o.malha(), a = new T.Mesh(ge, mat), b = new T.Mesh(ge, mat), v = new T.Group(); v.position.set(p.x, 0, p.z); if (p.lado === "z") v.rotation.y = Math.PI / 2; b.rotation.y = Math.PI; v.add(a, b); g.add(v); return { p, a, b }; }),
      saida: (() => { const o = obra(); o.caixa(.48, 1.6, .08, em(0, .8, 0), "#3fa577", .02); o.caixa(.32, 1.1, .1, em(0, .95, 0), "#bfe8d3", .02); const ge = o.malha(), a = new T.Mesh(ge, mat), b = new T.Mesh(ge, mat); a.position.set(M.saida.x - .24, 0, .35); b.position.set(M.saida.x + .24, 0, .35); g.add(a, b); return { a, b, k: 0 }; })(),
      eu: Object.assign(pessoa("eu", mat, vultoEu), { s: sombraDe(.95) }), eles: S.gente.map((q, i) => Object.assign(pessoa(q.tipo, mat, vultoEles, i), { q, s: sombraDe(.95), l: leque() })), limpa: S.limpeza.map(q => Object.assign(pessoa("limpeza", mat, null), { q, s: sombraDe(.95), c: new T.Mesh(carroLimpeza(), mat), s2: sombraDe(1.5) })),
      cams: S.camaras.map(q => { const o = obra(); o.caixa(.34, .2, .2, em(.05, 0, 0), "#eef2f8", .05); o.tubo(.07, .08, .1, em(.25, 0, 0, 0, 0, Math.PI / 2), "#141c33", 12); o.bola(.035, em(-.08, .11, 0), "#FF5A48", 8, 3); const m = new T.Mesh(o.malha(), mat); m.position.set(q.x, 1.5, q.z); m.rotation.order = "YXZ"; g.add(m); return { q, m, l: leque() }; }), brinca: M.brinquedos.map((q, i) => { const m = new T.Mesh(BR[i % 3], mat); m.position.set(q.x, 0, q.z); m.rotation.y = i * 2.4; const s = sombraDe(.6); s.position.set(q.x, .02, q.z); g.add(m); return { q, m, a: 0 }; }), sobe: M.elevadores.map(q => { const m = new T.Mesh(CB, mat); m.position.set(q.x, -2, q.z); m.visible = false; g.add(m); return { q, m, k: 0 }; }), batas: M.batas.map(q => { const m = new T.Mesh(BT, mat); m.position.set(q.x, 0, q.z); m.rotation.y = -1.1; g.add(m); return { q, m }; }), carros: M.carros.map((q, i) => { const m = new T.Mesh(carroRoupa(true), mat); g.add(m); return { q, m, s: sombraDe(1.6) }; }), coisas: [] };
    if (M.batas.length) { W.disf = Object.assign(pessoa("disfarce", mat, vultoEu), { s: W.eu.s }); W.disf.g.visible = false; g.add(W.disf.g); }
    g.add(W.eu.g); for (const q of W.eles) g.add(q.g, q.l.m); for (const q of W.limpa) g.add(q.g, q.c); for (const q of W.cams) g.add(q.l.m);
    const coisa = (p, f, some) => { if (!p) return; const o = obra(); f(o); const m = new T.Mesh(o.malha(), mat), h = deita(new T.Mesh(chapa, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: "varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 v;void main(){float d=length(v)*2.;gl_FragColor=vec4(vec3(1.,.72,.25)*.55*pow(max(0.,1.-d),1.6),1.);}" })), .03); h.position.set(p.x, .03, p.z); h.scale.set(1.9, 1.9, 1); h.renderOrder = 2; g.add(m, h); W.coisas.push({ m, h, p, some, t: 0 }); };
    coisa(M.pastel, o => { const v = [[0, 0], [.17, 0], [.26, .13], [.235, .13], [.2, .09], [0, .09]].map(([x, y]) => new T.Vector2(x, y)); o.poe(new T.LatheGeometry(v, 22), em(0, 0, 0), "#d99a44"); o.tubo(.225, .2, .04, em(0, .1, 0), "#ffd257", 22); for (const [x, z, k] of [[.06, .03, .055], [-.08, .06, .045], [0, -.09, .05], [-.04, -.01, .03], [.12, -.06, .03]]) o.tubo(k, k, .008, em(x, .123, z), "#8a4413", 10); }, () => S.pastel);
    coisa(M.cartao, o => { o.caixa(.42, .27, .025, em(0, .14, 0), "#C2452D", .012); o.caixa(.42, .05, .03, em(0, .2, 0), "#F6F4EC", .006); o.caixa(.1, .1, .032, em(-.11, .11, 0), "#E9AE2B", .006); }, () => S.cartao);
    foco.ok = false; for (let i = 0; i < 1; i++) r.compile(c, cam);
  }
  function anuncia(x, z, raio, forte) { if (!W || W.aneis.length > 9) return; const m = deita(new T.Mesh(anelG, anel()), .045); m.position.x = x; m.position.z = z; m.scale.set(raio, raio, 1); m.renderOrder = 4; if (forte) m.material.uniforms.c.value.set(1, .75, .3); else m.material.uniforms.c.value.set(.42, .55, .8); g.add(m); W.aneis.push({ m, t: 0, d: forte ? .9 : .5 }); }
  function tamanho(l, a, dpr) { larg = l; alt = a; r.setPixelRatio(dpr); r.setSize(l, a, false); cam.aspect = l / a; cam.updateProjectionMatrix(); }
  /* vista: "jogo" segue quem foge; "menu" passeia pelo hospital (m é a parte de ecrã que o painel tapa, em baixo ou à direita). */
  const INCL = 1.02; function camara(S, dt, o) {
    const M = S.M, e = S.eu, menu = o.vista === "menu", de = larg < alt, t2 = Math.tan(cam.fov * Math.PI / 360), D = Math.max((de ? 8.8 : 12.5) / 2 / (t2 * cam.aspect), (de ? 13 : 9.6) / 2 / t2) * (menu ? 1.18 : 1), mx = D * t2 * cam.aspect, mz = D * t2 / Math.sin(INCL);
    let x = menu ? M.w / 2 + Math.sin(o.t * .11) * 1.2 : e.x + e.vx * .32, z = menu ? M.h * (.5 + .34 * Math.cos(o.t * .09)) : e.z + e.vz * .3 - (de ? 1.5 : .8); if (o.fuga) z -= 1.6;
    x = mx * 2 > M.w + 1 ? M.w / 2 : lim(x, mx - .6, M.w - mx + .6); z = mz * 2 > M.h + 2 ? M.h / 2 : lim(z, mz - 2.4, M.h - mz + 1.4); if (menu) { if (de) z += D * .17; else x += mx * .42; }
    const k = foco.ok ? chega(dt, menu ? 1.5 : 4.2) : 1; foco.x += (x - foco.x) * k; foco.z += (z - foco.z) * k; foco.d = foco.ok ? foco.d + (D - foco.d) * chega(dt, 3) : D; foco.ok = true;
    cam.position.set(foco.x, Math.sin(INCL) * foco.d, foco.z + Math.cos(INCL) * foco.d); cam.lookAt(foco.x, 0, foco.z);
  }
  const mist = (a, b, f) => a + (b - a) * f, entre = (o, f) => o.px == null ? [o.x, o.z] : [mist(o.px, o.x, f), mist(o.pz, o.z, f)], gira = (n, h, dt, k = 14) => { n._h = n._h == null ? h : n._h + F.volta(h - n._h) * chega(dt, k); n.rotation.y = -n._h; };
  /* f: a parte do passo já andada, para o movimento ser liso em ecrãs de 120 imagens por segundo */
  function desenha(S, dt, f, o) {
    U.uT.value += dt; camara(S, dt, o); const e = S.eu, E = e.bata ? W.disf : W.eu, [ex, ez] = entre(e, f), sobe = e.esc && e.esc.tipo === "elevador" ? e.esc : null, arm = e.esc && e.esc.tipo === "armario" || sobe && sobe.t > .22 && sobe.t < F.VIAGEM - .12, noCarro = e.esc && e.esc.tipo === "carro"; if (e.bata) W.eu.g.visible = false;
    for (const q of W.sobe) { const on = sobe && (sobe.meio ? sobe.para : sobe.p) === q.q && sobe.t < F.VIAGEM - .3; q.k += ((on ? 1 : 0) - q.k) * chega(dt, on && sobe.meio ? 30 : 13); q.m.visible = q.k > .02; q.m.position.y = -1.7 * (1 - q.k); }
    for (const q of W.brinca) { q.a = q.q.espera > 1.2 ? 1 : q.a * (1 - chega(dt, 9)); q.m.scale.set(1 + q.a * .25, 1 - q.a * .6, 1 + q.a * .25); }
    for (const q of W.batas) q.m.visible = e.bata !== q.q;
    for (const q of W.portas) { const a = q.p.abre * q.p.abre * (3 - 2 * q.p.abre) * .47; q.a.position.x = -.25 - a; q.b.position.x = .25 + a; }
    { const perto = !S.trancada && Math.hypot(e.x - S.M.saida.x, e.z - S.M.saida.z) < 1.9, q = W.saida; q.k += ((perto || S.fim === "fugiu" ? 1 : 0) - q.k) * chega(dt, 9); q.a.position.x = S.M.saida.x - .24 - q.k * .45; q.b.position.x = S.M.saida.x + .24 + q.k * .45; }
    if (S.molhado) { let m = false; for (let i = 0; i < S.molhado.length; i++) { const v = Math.min(255, S.molhado[i] * 90) | 0; if (W.agua[i * 4] !== v) { W.agua[i * 4] = v; m = true; } } if (m) W.ta.needsUpdate = true; }
    E.g.visible = !arm; E.s.visible = !arm && !noCarro; const fz = o.fuga ? -o.fuga * 1.9 : 0; E.g.position.x = ex; E.g.position.z = ez + fz; gira(E.g, o.fuga ? -Math.PI / 2 : e.h, dt, 16); E.move(dt, o.fuga ? 2.6 : S.fim ? 0 : Math.hypot(e.vx, e.vz), e.passo + (o.fuga || 0) * 1.9, { corre: e.corre && !S.fim || !!o.fuga, agacha: !e.corre && !S.fim, desliza: e.desliza, festa: o.festa }); if (noCarro) E.g.position.y = -.42; vultoEu.visible = !noCarro; E.s.position.set(ex, .02, ez + fz);
    for (const q of W.eles) { const g0 = q.q, [x, z] = entre(g0, f), cai = g0.cai > .25; q.g.position.x = x; q.g.position.z = z; gira(q.g, g0.h + g0.olhar, dt); q.move(dt, g0.vv, g0.passo, { corre: g0.modo === "caca", cai, caca: g0.modo === "caca" && g0.vv > .5, dorme: g0.dorme }); q.s.position.set(x, .02, z); q.l.m.visible = !cai && !g0.dorme && !o.semLeques; const engana = F.enganado(S, g0) && !e.corre, co = engana ? COR.engano : g0.modo === "caca" ? COR.caca : g0.modo === "ronda" ? COR.ronda : COR.curioso; if (q.l.m.visible) q.l.poe(S, g0, x, z, g0.h + g0.olhar, g0.T.abre, F.alcance(S, g0.T), co, engana ? .5 : g0.tipo === "seguranca" ? 1.15 : .9, g0.modo === "caca" ? 0 : g0.susto, dt); }
    for (const q of W.limpa) { const l = q.q, [x, z] = entre(l, f); q.g.position.x = x; q.g.position.z = z; gira(q.g, l.h, dt, 10); q.move(dt, l.vv, l.passo, { empurra: true }); q.s.position.set(x, .02, z); const h = q.g._h, X = x + Math.cos(h) * .85, Z = z + Math.sin(h) * .85; q.c.position.set(X, 0, Z); q.c.rotation.y = -h; q.s2.position.set(X, .02, Z); }
    for (const q of W.cams) { const k = q.q, on = S.semCamaras <= 0; q.m.rotation.y = -k.h; q.m.rotation.z = on ? -.5 : -1.1; q.l.m.visible = on && !o.semLeques; if (on) q.l.poe(S, k, k.x, k.z, k.h, k.T.abre, F.alcance(S, k.T), S.alarme > 0 ? COR.caca : F.enganado(S, k) && !e.corre ? COR.engano : COR.camara, F.enganado(S, k) && !e.corre ? .5 : .85, k.susto, dt); }
    for (const q of W.carros) { const meu = noCarro && e.esc.c === q.q, x = meu ? ex : q.q.x, z = meu ? ez : q.q.z; q.m.position.set(x, 0, z); gira(q.m, q.q.h || 0, dt, 8); q.s.position.set(x, .02, z); }
    for (const q of W.coisas) { if (q.some()) q.t = Math.min(1, q.t + dt * 2.6); const y = .42 + Math.sin(U.uT.value * 2.4) * .06 + q.t * 1.1; q.m.position.set(q.p.x, y, q.p.z); q.m.rotation.y = U.uT.value * 1.5 + q.t * 9; q.m.rotation.z = .25; const s = 1.25 * (1 - q.t * q.t) + .001; q.m.scale.set(s, s, s); q.m.visible = q.h.visible = q.t < 1; }
    W.aneis = W.aneis.filter(a => { a.t += dt / a.d; if (a.t >= 1) { g.remove(a.m); a.m.material.dispose(); return false; } a.m.material.uniforms.k.value = 1 - (1 - a.t) * (1 - a.t); return true; });
    r.render(c, cam);
  }
  const v3 = new T.Vector3(); function projeta(x, y, z) { v3.set(x, y, z).project(cam); return { x: (v3.x + 1) / 2 * larg, y: (1 - v3.y) / 2 * alt }; }
  return { poe, tamanho, desenha, projeta, anuncia, luzes: () => W && W.L.coze(), salta: () => { foco.ok = false; }, info: () => r.info.render, fim() { if (g) { c.remove(g); larga(g); } for (const k of ["uLuz", "uDec", "uAgua", "uAzul"]) if (U[k].value) { U[k].value.dispose(); U[k].value = null; } for (const m of [mat, vultoEu, vultoEles, sombra]) m.dispose(); chapa.dispose(); anelG.dispose(); r.dispose(); r.forceContextLoss(); /* larga já a placa gráfica, sem esperar pela limpeza da memória */ } };
}
