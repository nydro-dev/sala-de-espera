/* Sala de Espera — a sala em 3D (WebGL, three.js servido pelo próprio site). Carregado por js/sala.js só quando é preciso.
   Poucos objetos, bem feitos: a parede de azulejo cobalto com o painel do mês, a máquina das senhas em latão, o relógio e o banco.
   A luz entra por uma janela à esquerda, filtrada por folhas; à noite acende-se o globo e passa um comboio.
   Os materiais são calculados (sem fotografias): cada azulejo tem a sua inclinação, por isso os reflexos partem-se como num vidrado a sério. */
import * as T from "./vendor/three.js";

const V2 = (x, y) => new T.Vector2(x, y), V3 = (x, y, z) => new T.Vector3(x, y, z);
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), suave = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
const sai = t => 1 - Math.pow(1 - lim(t, 0, 1), 3), mistura = (a, b, t) => a + (b - a) * t;
const S = .15, PX = 0, PY = 1.46; /* lado do azulejo e centro do painel, em metros */
const MX = .87, MY = 1.33, RX = .87, RY = 2.06; /* máquina e relógio */

export function tela(w, h, f) { const c = document.createElement("canvas"); c.width = w; c.height = h; if (f) f(c.getContext("2d"), w, h); return c; }
export function textura(c, dados) { const t = new T.CanvasTexture(c); if (!dados) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

export const RUIDO = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.17));}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){return n3(p)*.55+n3(p*2.1+3.1)*.28+n3(p*4.3+7.7)*.17;}
`;

/* Mete código próprio nos materiais do three: vO é a posição no objeto, vW a posição na sala.
   "enfeite" é a luz que uma época do ano acrescenta a todos eles (js/natal3d.js). */
let enfeite = null;
export function costura(m, u, corpo, extra) {
  const e = enfeite; if (e) corpo = Object.assign({}, corpo, { pars: (corpo.pars || "") + e.pars, lights_fragment_maps: (corpo.lights_fragment_maps || "") + "\n" + e.corpo });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, e && e.u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vO;varying vec3 vW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvO=position;vW=(modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vO;varying vec3 vW;\n" + RUIDO + (corpo.pars || ""));
    for (const k in corpo) if (k !== "pars") s.fragmentShader = s.fragmentShader.replace("#include <" + k + ">", "#include <" + k + ">\n" + corpo[k]);
    if (extra) extra(s);
  };
  m.customProgramCacheKey = () => JSON.stringify(corpo) + (extra ? "x" : "");
  return m;
}
/* Relevo a partir de uma altura h(p) calculada, para riscos, veios e martelados. Numa face vista de lado o resultado pode
   ser zero, e dividir por zero enche o reflexo da parede de manchas brancas: nesse caso fica a direção de origem. */
export const RELEVO = `vec3 relevo(vec3 n,vec3 vp,float h,float f){vec3 a=dFdx(vp),b=dFdy(vp);vec3 r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);vec3 m=abs(d)*n-f*g;float l=dot(m,m);return l>1e-24?m*inversesqrt(l):n;}`;

export function latao(o) {
  o = o || {};
  return costura(new T.MeshStandardMaterial({ color: o.cor || 0xC79A58, metalness: 1, roughness: o.r || .26 }), {}, {
    pars: RELEVO + "float gP;",
    map_fragment: `gP=f3(vO*22.);float gM=smoothstep(.42,.75,f3(vO*9.+4.));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.40,.28),gM*.55);
      diffuseColor.rgb*=.86+.28*gP;`,
    roughnessmap_fragment: `roughnessFactor=clamp(roughnessFactor+(gP-.5)*.22+gM*.16,.08,.8);`,
    normal_fragment_maps: `normal=relevo(normal,-vViewPosition,f3(vO*14.)*.0006+n3(vO*170.)*.00002,1.);`
  });
}
export function madeira(o) {
  o = o || {}; const e = o.eixo || "x", q = e === "x" ? "vO.yzx" : "vO.xzy";
  return costura(new T.MeshPhysicalMaterial({ color: o.cor || 0x4A2411, roughness: .55, clearcoat: o.verniz == null ? .85 : o.verniz, clearcoatRoughness: .16 }), {}, {
    pars: RELEVO + "float gV,gR;",
    map_fragment: `vec3 q=${q}+vec3(${(o.semente || 0).toFixed(2)});q.xy+=(vec2(n3(q*vec3(3.,3.,1.1)),n3(q*vec3(3.,3.,1.1)+9.))-.5)*.10;
      float an=length(q.xy-vec2(.11,-.23))*46.;gV=.5+.5*sin(an*2.6+n3(q*vec3(18.,18.,2.))*3.);gV=pow(gV,1.6);
      gR=smoothstep(.60,.86,n3(q*vec3(520.,520.,13.)));
      diffuseColor.rgb*=mix(vec3(1.35,1.22,1.02),vec3(.30,.24,.21),gV*.85);diffuseColor.rgb*=1.-gR*.55;diffuseColor.rgb*=.8+.4*n3(q*vec3(6.,6.,1.5));`,
    roughnessmap_fragment: `roughnessFactor=mix(.42,.68,gV);`,
    normal_fragment_maps: `normal=relevo(normal,-vViewPosition,-gR*.00010+gV*.00006,1.);`
  });
}

function caixa(w, h, d, r, b, material) {
  const s = new T.Shape(), x = w / 2 - b, y = h / 2 - b; r = Math.max(.001, r - b);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI); s.absarc(x - r, -y + r, r, 1.5 * Math.PI, 2 * Math.PI);
  return extrude(s, d, b, material);
}
function extrude(s, d, b, material, seg) {
  const g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 6, curveSegments: seg || 14 });
  g.translate(0, 0, -d / 2 + b); return new T.Mesh(g, material);
}
/* Corpo com o topo em arco, como as máquinas antigas de bilhetes. */
function arco(w, h, f) { const s = new T.Shape(), r = w / 2 - f, y0 = -h / 2 + f, y1 = h / 2 - w / 2, c = Math.min(.03, r * .4); s.moveTo(-r + c, y0); s.lineTo(r - c, y0); s.quadraticCurveTo(r, y0, r, y0 + c); s.lineTo(r, y1); s.absarc(0, y1, r, 0, Math.PI, false); s.lineTo(-r, y0 + c); s.quadraticCurveTo(-r, y0, -r + c, y0); return s; }
export const torno = (p, m, n) => new T.Mesh(new T.LatheGeometry(p.map(q => V2(q[0], q[1])), n || 64), m);

export function criar(canvas, G, op) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !op.forcar, preserveDrawingBuffer: !!op.fotografia });
  renderer.toneMapping = T.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 30), cen = new T.Group(); cena.add(cen);
  const add = (m, x, y, z, pai) => { m.position.set(x || 0, y || 0, z || 0); m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); (pai || cen).add(m); return m; };
  const U = { tempo: { value: 0 }, comboio: { value: -9 }, refl: { value: null }, reflM: { value: new T.Matrix4() }, painel: { value: null }, vidro: { value: null }, quente: { value: 0 } };

  /* ---------- Luz da janela: um molde (caixilho + folhas a mexer) projetado por um foco ---------- */
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), camQ = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), cQ = new T.Scene(); cQ.add(quad); quad.frustumCulled = false;
  const VQ = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
  const passe = (frag, u) => new T.ShaderMaterial({ vertexShader: VQ, fragmentShader: "varying vec2 v;" + frag, uniforms: u, depthTest: false, depthWrite: false, blending: T.NoBlending });
  const alvo = (w, h, o) => new T.WebGLRenderTarget(w, h, Object.assign({ type: T.HalfFloatType, depthBuffer: false }, o));
  const corre = (m, a) => { quad.material = m; renderer.setRenderTarget(a); renderer.render(cQ, camQ); };
  const N = op.natal ? op.natal.prepara(U, passe, alvo) : null; enfeite = N;
  const molde = alvo(384, 384), uFolhas = { value: 1 };
  const mMolde = passe(RUIDO + `uniform float tempo,folhas,comboio;
    float barra(float x,float c,float w){return smoothstep(w,w+.016,abs(x-c));}
    float copa(vec2 p,float e){float a=0.;for(int k=0;k<3;k++){float f=float(k);vec2 q=p*(7.+f*4.)+vec2(sin(tempo*(.5+f*.21)+p.y*3.)*.30,cos(tempo*(.43+f*.17)+p.x*2.)*.22)+f*13.7;
      vec2 i=floor(q);float m=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g);float an=o.x*6.28+sin(tempo*.9+o.y*6.)*.25;vec2 d=g+o-fract(q);d=mat2(cos(an),sin(an),-sin(an),cos(an))*d;m=min(m,length(d*vec2(1.,2.3)));}
      a=max(a,1.-smoothstep(.34,.34+e,m));}return a;}
    void main(){vec2 p=v;float a=1.;
      vec2 c=(p-vec2(.5,.47))/vec2(.33,.40);float topo=c.y>.35?length(vec2(c.x,(c.y-.35)*1.35))-1.:max(abs(c.x)-1.,-c.y-1.);
      a*=1.-smoothstep(-.02,.045,topo);
      a*=barra(p.x,.5,.012)*barra(p.x,.335,.006)*barra(p.x,.665,.006);
      a*=barra(p.y,.61,.012)*barra(p.y,.44,.006)*barra(p.y,.27,.006);
      float cop=copa(p*1.05,.30)*smoothstep(-.35,.75,(p.y-.30)*1.3+(p.x-.40)*1.1+.35*n2(p*3.+tempo*.05));
      a*=1.-.90*cop*folhas;
      float l=0.;if(comboio>-2.){float x=p.x*2.2+comboio*3.;float j=fract(x);l=smoothstep(.10,.15,j)*(1.-smoothstep(.55,.60,j))*smoothstep(.20,.26,p.y)*(1.-smoothstep(.60,.68,p.y))*step(0.,x)*step(x,9.);}
      gl_FragColor=vec4(vec3(a)+l*vec3(11.,5.0,1.25),1.);}`, { tempo: U.tempo, folhas: uFolhas, comboio: U.comboio });
  const sol = new T.SpotLight(0xffffff, 10, 0, .235, .25, 0); sol.map = molde.texture; sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.camera.near = 3; sol.shadow.camera.far = 14; sol.shadow.bias = -.0004; sol.shadow.normalBias = .012; sol.shadow.radius = 3; cena.add(sol, sol.target); sol.target.position.set(.12, 1.36, 0);
  const ceu = new T.HemisphereLight(0xBFD2F2, 0x4A3322, .3); cena.add(ceu);
  const GLOBO = V3(-.98, 1.93, .235), lamp = new T.PointLight(0xFFB566, 0, 8, 1.25); lamp.position.copy(GLOBO); lamp.castShadow = true; lamp.shadow.mapSize.set(512, 512); lamp.shadow.bias = -.003; lamp.shadow.normalBias = .02; lamp.shadow.camera.near = .16; lamp.shadow.radius = 5; cena.add(lamp);

  /* ---------- Parede ---------- */
  const PT = 256, paiC = tela(7 * PT, 6 * PT), paiT = textura(paiC); U.painel.value = paiT;
  const vidro = new Uint8Array(42 * 4), vidroT = new T.DataTexture(vidro, 7, 6); vidroT.magFilter = vidroT.minFilter = T.NearestFilter; U.vidro.value = vidroT;
  const mParede = costura(new T.MeshStandardMaterial({ color: 0xffffff, roughness: .1 }), { uPainel: U.painel, uVidro: U.vidro, uRefl: U.refl, uReflM: U.reflM }, {
    pars: `
#define PAREDE
uniform sampler2D uPainel,uVidro,uRefl;uniform mat4 uReflM;vec3 gN;float gG;
      float cr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
      float sombra(vec2 p,vec2 c,vec2 b,float r,float e){return mix(1.,smoothstep(-.01,e,cr(p-c,b,r)),.82);}
      float onda(vec2 p){return n2(p*7.)*.6+n2(p*17.)*.20+n2(p*47.)*.02;}`,
    map_fragment: `
      vec2 g=(vW.xy-vec2(${(PX - 3.5 * S).toFixed(4)},${(PY - 3 * S).toFixed(4)}))/${S.toFixed(4)},id=floor(g),f=fract(g)-.5;
      bool den=id.x>=0.&&id.x<7.&&id.y>=0.&&id.y<6.;vec2 a2=h2(id+3.);float a1=h1(id*1.7+9.);
      vec2 fo=f+(a2-.5)*.012;float d=cr(fo,vec2(.4935),.022),aa=fwidth(g.x)+fwidth(g.y);
      float tj=1.-smoothstep(-aa*.6,aa*.6,d);
      vec2 e=vec2(.004,0.);vec2 dir=vec2(cr(fo+e.xy,vec2(.4935),.022)-cr(fo-e.xy,vec2(.4935),.022),cr(fo+e.yx,vec2(.4935),.022)-cr(fo-e.yx,vec2(.4935),.022))/.008;
      float bis=smoothstep(-.050,.0,d);
      vec2 w=vW.xy+a2*31.;vec2 on=vec2(onda(w+vec2(.004,0.))-onda(w-vec2(.004,0.)),onda(w+vec2(0.,.004))-onda(w-vec2(0.,.004)))/.008;
      gN=vec3((a2-.5)*.060-on*.0021+dir*bis*bis*.42,1.);
      float gz=1.;vec3 cor;
      vec3 azul=mix(vec3(.0022,.0125,.070),vec3(.0062,.031,.150),a1*.75+.25*n2(w*14.));
      azul=mix(azul,vec3(.018,.066,.21),smoothstep(.55,.9,n2(w*30.+4.))*.25);
      azul=mix(azul,vec3(.085,.17,.34),pow(smoothstep(-.034,-.004,d),2.)*.5);
      float es=den?texture2D(uVidro,(id+.5)/vec2(7.,6.)).r:.5;if(es<.4||es>.6){vec2 pu=g/vec2(7.,6.);cor=texture2D(uPainel,pu).rgb;gz=step(.5,es);cor=mix(vec3(dot(cor,vec3(.21,.72,.07))),cor,1.12)*vec3(.80,.79,.75);
        if(gz>.5){cor*=mix(vec3(.90,.90,.86),vec3(1.),a1);cor*=1.-.10*smoothstep(.5,.85,n2(w*40.));cor=mix(cor,cor*vec3(.80,.78,.72),bis*.55);}
        else{float pt=.5+.5*sin((f.x*.96+f.y*.28)*78.+n2(w*30.)*2.);float oc=smoothstep(.22,.45,cor.r-cor.b);cor=mix(cor,vec3(1.,.52,.08)*4.2,oc)*vec3(.23,.20,.175)*(.62+.38*pt)*(.75+.5*n2(w*90.));
          gN=vec3(cos((f.x*.96+f.y*.28)*78.+n2(w*30.)*2.)*vec2(-.55,-.16)+(n2(w*120.)-.5)*.5,1.);}}
      else cor=azul;
      vec3 junta=vec3(.085,.080,.078)*(.7+.5*n2(vW.xy*160.));
      gG=tj*gz;gN=normalize(mix(vec3((n2(vW.xy*200.)-.5)*.5,(n2(vW.xy*200.+5.)-.5)*.5,1.),gN,tj));
      diffuseColor.rgb=mix(junta,cor,tj);
      float ao=sombra(vW.xy,vec2(${MX},${MY}),vec2(.215,.405),.12,.17)*sombra(vW.xy,vec2(${RX},${RY}),vec2(.19),.19,.12);
      ao*=1.-.55*smoothstep(.035,0.,abs(cr(vW.xy-vec2(${PX},${PY}),vec2(${(3.5 * S + .012).toFixed(3)},${(3 * S + .012).toFixed(3)}),.004))-.008);
      ao*=mix(.35,1.,smoothstep(.62,1.02,vW.y));diffuseColor.rgb*=ao;`,
    roughnessmap_fragment: `roughnessFactor=mix(.93,.085+.10*smoothstep(.45,.8,n2(vW.xy*7.)*.6+n2(vW.xy*31.)*.4)+.30*bis,gG);`,
    normal_fragment_maps: `normal=normalize((viewMatrix*vec4(gN,0.)).xyz);`,
    lights_fragment_maps: `{vec4 rp=uReflM*vec4(vW,1.);vec2 ru=rp.xy/rp.w;ru+=vec2(-gN.x,gN.y)*.80*gG;
      radiance=mix(radiance*.25,textureLod(uRefl,clamp(ru,.002,.998),1.+roughnessFactor*9.).rgb,gG)*mix(.25,1.,ao);}`
  });
  const parede = new T.Mesh(new T.PlaneGeometry(9, 3.6), mParede); parede.position.set(.5, 1.8, 0); parede.receiveShadow = true; cena.add(parede);

  /* Resto da sala: só se vê refletido. Janela à esquerda, duas ao fundo, reboco escuro. */
  const fundo = new T.Group(); cena.add(fundo);
  const mJan = passe(`uniform vec3 cor;uniform float tempo;` + RUIDO + `void main(){vec2 p=v;float a=smoothstep(.0,.02,p.x)*smoothstep(1.,.98,p.x)*smoothstep(0.,.012,p.y)*smoothstep(1.,.988,p.y);
      a*=smoothstep(.018,.03,abs(p.x-.5));for(int k=1;k<4;k++)a*=smoothstep(.007,.016,abs(p.y-float(k)*.25));
      vec3 c=mix(cor*.45,cor,smoothstep(.0,.8,p.y));c*=.55+.6*n2(p*vec2(5.,8.)+tempo*.08);gl_FragColor=vec4(c*a+.003,1.);}`, { cor: { value: new T.Color(1, 1, 1) }, tempo: U.tempo }); mJan.depthTest = mJan.depthWrite = true; mJan.side = T.DoubleSide;
  const mJ2 = mJan.clone(); mJ2.uniforms = { cor: { value: new T.Color() }, tempo: U.tempo };
  const janela = (x, y, z, w, h, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), ry ? mJan : mJ2); m.position.set(x, y, z); m.rotation.y = ry; fundo.add(m); };
  janela(-2.5, 1.95, 1.7, 1.15, 2.2, Math.PI / 2); janela(-1.75, 1.9, 5.2, .8, 2.3, 0); janela(2.6, 1.9, 5.2, .8, 2.3, 0);
  const mReb = new T.MeshStandardMaterial({ color: 0x0E0C0B, roughness: .95, side: T.BackSide }); { const b = new T.Mesh(new T.BoxGeometry(6.4, 3.6, 5.6), mReb); b.position.set(.6, 1.8, 2.79); fundo.add(b); }

  /* ---------- Moldura do painel ---------- */
  const bronze = latao({ cor: 0xA87B45, r: .34 });
  { const W = 7 * S, H = 6 * S, l = .026, d = .03; [[0, H / 2 + l / 2, W + 2 * l, l], [0, -H / 2 - l / 2, W + 2 * l, l]].forEach(q => add(caixa(q[2], q[3], d, .008, .006, bronze), PX + q[0], PY + q[1], d / 2)); [-1, 1].forEach(s => add(caixa(l, H, d, .008, .006, bronze), PX + s * (W / 2 + l / 2), PY, d / 2)); }
  const novoC = tela(PT, PT), novoT = textura(novoC), novo = new T.Group();
  { const barro = new T.MeshStandardMaterial({ color: 0xB4734C, roughness: .9 }), biscoito = caixa(S * .982, S * .982, .013, .005, .002, barro), face = new T.Mesh(new T.PlaneGeometry(S * .97, S * .97), new T.MeshPhysicalMaterial({ map: novoT, emissive: 0xFFF1DC, emissiveMap: novoT, emissiveIntensity: 0, roughness: .5, clearcoat: 1, clearcoatRoughness: .06 })); face.position.z = .0068; novo.add(biscoito, face); novo.brilho = face.material; add(novo); novo.visible = false; }

  /* ---------- Máquina das senhas ---------- */
  const mq = new T.Group(); add(mq, MX, MY, 0); const bom = latao({ cor: 0xC4985A, r: .24 }), escuro = new T.MeshPhysicalMaterial({ color: 0x07090F, roughness: .35, clearcoat: 1, clearcoatRoughness: .08 });
  const esmalte = (cor, m) => { const e = new T.MeshPhysicalMaterial(Object.assign({ color: cor, roughness: .38, clearcoat: 1, clearcoatRoughness: .05 }, m)); return N ? costura(e, {}, {}) : e; };
  add(extrude(arco(.40, .78, .014), .034, .012, madeira({ eixo: "y", semente: 2.3 })), 0, .01, .017, mq);
  add(extrude(arco(.325, .66, .03), .15, .028, bom, 40), 0, .012, .105, mq);
  { const p = arco(.262, .56, 0), pl = add(extrude(p, .008, .003, esmalte(0x0C2C6E), 40), 0, .016, .183, mq); pl.castShadow = false;
    const aro = new T.TubeGeometry(new T.CatmullRomCurve3(arco(.266, .564, 0).getSpacedPoints(120).map(q => V3(q.x, q.y, 0)), true), 220, .0055, 8, true); add(new T.Mesh(aro, bom), 0, .016, .185, mq); }
  { const c = tela(512, 300, (x, w) => { x.clearRect(0, 0, 512, 300); x.fillStyle = "#F4E9CF"; x.textAlign = "center"; x.font = "900 96px Jost,sans-serif"; x.letterSpacing = "6px"; x.fillText("Senhas", w / 2 + 3, 150); x.letterSpacing = "0px"; x.font = "500 40px Jost,sans-serif"; x.fillText("uma por dia", w / 2, 214); x.strokeStyle = "#E0A526"; x.lineWidth = 5; x.beginPath(); x.moveTo(96, 246); x.lineTo(416, 246); x.stroke(); x.fillStyle = "#E0A526"; x.beginPath(); x.moveTo(256, 232); x.lineTo(270, 246); x.lineTo(256, 260); x.lineTo(242, 246); x.fill(); });
    const t = new T.Mesh(new T.PlaneGeometry(.225, .132), new T.MeshPhysicalMaterial({ map: textura(c), transparent: true, roughness: .35, clearcoat: 1, clearcoatRoughness: .06 })); add(t, 0, .165, .1885, mq).castShadow = false; }
  /* Tambores com os algarismos, atrás de um vidro. */
  const tamb = [], tambC = [], RT = .066, LT = .0445, AT = .086, DT = .064;
  { add(caixa(.206, .098, .02, .016, .004, escuro), 0, .035, .182, mq);
    const mold = new T.Shape(), q = (s, w, h, r) => { s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); };
    q(mold, .112, .058, .018); const fu = new T.Path(); q(fu, .095, .041, .010); mold.holes.push(fu); add(extrude(mold, .034, .006, bom), 0, .035, .203, mq);
    for (let k = 0; k < 4; k++) {
      const c = tela(128, 1280, (x, w) => { for (let i = 0; i < 10; i++) { x.fillStyle = "#F3EAD3"; x.fillRect(0, i * 128, w, 128); x.fillStyle = "rgba(60,40,20,.20)"; x.fillRect(0, i * 128, w, 2); x.save(); x.translate(w / 2, i * 128 + 64); x.fillStyle = k ? "#14213D" : "#1E4FA3"; x.font = "900 104px Jost,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(k ? String(i) : "A", 0, 6); x.restore(); } });
      const g = new T.PlaneGeometry(LT, AT, 1, 20), po = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < po.count; i++) { const y = po.getY(i); po.setZ(i, Math.sqrt(RT * RT - y * y) - RT); uv.setY(i, y / DT / 10); } g.computeVertexNormals();
      const t = textura(c); t.wrapT = T.RepeatWrapping; tambC.push(c); add(new T.Mesh(g, new T.MeshStandardMaterial({ map: t, roughness: .55 })), (k - 1.5) * .0465, .035, .2095, mq); tamb.push(t);
    } }
  const vira = (k, v) => { tamb[k].offset.y = 1 - (v + .5) / 10; };
  /* Boca do talão e manivela. */
  { const b = add(caixa(.168, .030, .026, .012, .006, bom), 0, -.098, .194, mq); b.name = "boca"; add(caixa(.142, .007, .004, .003, .001, new T.MeshBasicMaterial({ color: 0x020202 })), 0, -.100, .2085, mq); }
  const paraf = (x, y, z) => { const g = new T.Group(), c = new T.Mesh(new T.SphereGeometry(.0085, 20, 8, 0, 6.284, 0, 1.25), bom); c.rotation.x = Math.PI / 2; c.position.z = -.004; g.add(c, new T.Mesh(new T.BoxGeometry(.013, .0018, .002), escuro)); g.children[1].position.z = .0042; add(g, x, y, z, mq); g.rotation.z = x * 31 + y * 17; };
  [[-.108, -.232], [.108, -.232], [-.082, .232], [.082, .232]].forEach(q => paraf(q[0], q[1], .19));
  [[-.176, -.34], [.176, -.34], [-.15, .31], [.15, .31]].forEach(q => paraf(q[0], q[1], .038));
  const man = new T.Group(); add(man, .163, -.045, .105, mq);
  { const e = torno([[0, 0], [.026, 0], [.028, .006], [.024, .012], [.013, .016], [.011, .045], [.017, .049], [.019, .056], [.015, .063], [0, .066]], bom, 40); e.rotation.z = -Math.PI / 2; add(e, 0, 0, 0, man);
    const br = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V3(.055, 0, 0), V3(.058, .03, .012), V3(.066, .085, .03), V3(.07, .135, .036)]), 30, .0075, 14), bom); add(br, 0, 0, 0, man);
    const pu = torno([[0, -.03], [.009, -.03], [.012, -.026], [.010, -.02], [.016, -.008], [.0205, .012], [.019, .03], [.011, .042], [0, .045]], esmalte(0x8E1F17), 40); add(pu, .07, .16, .036, man); add(torno([[0, 0], [.012, 0], [.013, .004], [.010, .008], [0, .008]], bom, 30), .07, .126, .036, man); }
  /* Papel do talão */
  const papelC = tela(256, 384), papelT = textura(papelC), papel = new T.Mesh(new T.PlaneGeometry(.128, .192, 1, 24), costura(new T.MeshStandardMaterial({ map: papelT, roughness: .86, side: T.DoubleSide }), {}, { pars: RELEVO, normal_fragment_maps: "normal=relevo(normal,-vViewPosition,f3(vO*vec3(900.,900.,1.))*.00003,1.);" })); add(papel, 0, -.1, .21, mq).visible = false;
  const pB = papel.geometry.attributes.position.array.slice();
  function dobra(k) { const a = papel.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const s = Math.max(0, (.096 - pB[i * 3 + 1]) - .192 * (1 - k)), an = Math.min(1.9, s * 6.5), r = 1 / 6.5; a.setXYZ(i, pB[i * 3], -r * (1 - Math.cos(an)) * .9 - Math.max(0, s - 1.9 * r) - .001, r * Math.sin(an) * .62 + s * .02); } a.needsUpdate = true; papel.geometry.computeVertexNormals(); }

  /* ---------- Relógio ---------- */
  function mostrador(c, W) {
    c.translate(W / 2, W / 2); c.beginPath(); c.arc(0, 0, W * .497, 0, 7); c.fillStyle = "#F6F0E0"; c.fill(); c.strokeStyle = "#14213D"; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, W * .435, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, W * .405, 0, 7); c.stroke();
    for (let k = 0; k < 60; k++) { c.save(); c.rotate(k * Math.PI / 30); c.fillStyle = "#14213D"; if (k % 5) c.fillRect(-1.5, -W * .435, 3, W * .03); else c.fillRect(-5, -W * .435, 10, W * .03); c.restore(); }
    c.fillStyle = "#14213D"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 " + W * .098 + "px Jost,sans-serif"; for (let k = 1; k <= 12; k++) { const a = k * Math.PI / 6; c.fillText(String(k), Math.sin(a) * W * .335, -Math.cos(a) * W * .335 + 4); }
    c.fillStyle = "#1E4FA3"; for (let k = 0; k < 4; k++) { c.save(); c.translate(0, -W * .17); c.rotate(k * Math.PI / 2); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(12, -16, 0, -34); c.quadraticCurveTo(-12, -16, 0, 0); c.fill(); c.restore(); } c.fillStyle = "#E0A526"; c.beginPath(); c.arc(0, -W * .17, 6, 0, 7); c.fill();
  }
  const rel = new T.Group(); add(rel, RX, RY, 0); const RR = .168;
  { const a = torno([[RR + .017, 0], [RR + .017, .012], [RR + .022, .024], [RR + .019, .038], [RR + .010, .046], [RR - .002, .044], [RR - .010, .034], [RR - .012, .012]], bom, 96); a.rotation.x = Math.PI / 2; add(a, 0, 0, 0, rel);
    const f = new T.Mesh(new T.PlaneGeometry(RR * 2, RR * 2), esmalte(0xE9E2D0, { map: textura(tela(1024, 1024, mostrador)), alphaTest: .5 })); f.position.z = .016; f.receiveShadow = true; rel.add(f); }
  const pMat = new T.MeshPhysicalMaterial({ color: 0x0A1226, roughness: .3, metalness: .4, clearcoat: 1 });
  const ponteiro = (l, w, z, m, cauda) => { const s = new T.Shape(); s.moveTo(-w * .5, -l * cauda); s.lineTo(w * .5, -l * cauda); s.lineTo(w * .72, l * .62); s.lineTo(0, l); s.lineTo(-w * .72, l * .62); const g = extrude(s, .003, .0008, m); g.position.z = z; g.castShadow = true; rel.add(g); return g; };
  const pH = ponteiro(RR * .56, .013, .022, pMat, .18), pM = ponteiro(RR * .84, .009, .027, pMat, .16), pS = ponteiro(RR * .86, .0032, .032, new T.MeshStandardMaterial({ color: 0xB3261E, roughness: .4 }), .28);
  { const e = new T.Mesh(new T.SphereGeometry(.0085, 20, 12), bom); e.position.z = .033; e.scale.z = .6; rel.add(e); }

  /* ---------- Globo de opalina ---------- */
  const mGlobo = new T.MeshPhysicalMaterial({ color: 0xF4EBDC, roughness: .3, clearcoat: 1, clearcoatRoughness: .04, emissive: 0xFFB866, emissiveIntensity: 0 });
  { const g = new T.Mesh(new T.SphereGeometry(.105, 48, 32), mGlobo); g.position.copy(GLOBO); cen.add(g);
    const c = torno([[0, -.045], [.012, -.045], [.016, -.036], [.009, -.028], [.012, -.016], [.030, -.010], [.052, .002], [.056, .014], [.050, .020], [.040, .018]], bom, 48); add(c, GLOBO.x, GLOBO.y - .104, GLOBO.z).castShadow = false;
    const b = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V3(0, -.142, .235), V3(0, -.185, .215), V3(0, -.205, .15), V3(0, -.17, .08), V3(0, -.12, .01)]), 50, .0085, 14), bom); add(b, GLOBO.x, GLOBO.y, 0).castShadow = false;
    const r = torno([[0, 0], [.058, 0], [.060, .006], [.052, .012], [.040, .014], [.030, .022], [.016, .026], [0, .028]], bom, 48); r.rotation.x = Math.PI / 2; add(r, GLOBO.x, GLOBO.y - .12, 0).castShadow = false; }

  /* ---------- Banco ---------- */
  const banco = new T.Group(); add(banco, -.1, 0, .06);
  { const L = 6.4; [[.80, .075, .0, .24], [.695, .055, .012, .2], [.605, .055, .026, .16]].forEach((q, i) => { const r = caixa(L, q[1], .03, .014, .010, madeira({ semente: i * 1.7 + .4 })); add(r, 0, q[0], .075 + q[2], banco); r.rotation.x = -.16; });
    for (let k = 0; k < 5; k++) add(caixa(L, .03, .072, .012, .009, madeira({ semente: k * 2.1 + 5 })), 0, .47 + (k === 4 ? -.008 : 0) - .003 * k, .17 + k * .083, banco);
    [-2.25, -.95, .35, 1.65].forEach(x => { const c = new T.CatmullRomCurve3([V3(0, .85, .045), V3(0, .68, .075), V3(0, .47, .10), V3(0, .44, .30), V3(0, .43, .50), V3(0, .3, .56), V3(0, 0, .50)]); add(new T.Mesh(new T.TubeGeometry(c, 60, .014, 12), bronze), x, 0, 0, banco); }); }

  const EN = N && op.natal.monta({ cen, L: N, U, add });

  /* ---------- Pó no ar ---------- */
  const NP = op.poeira || 420, pg = new T.BufferGeometry(); { const a = new Float32Array(NP * 3), b = new Float32Array(NP * 3); for (let i = 0; i < NP * 3; i++) { a[i] = Math.random(); b[i] = Math.random(); } pg.setAttribute("position", new T.BufferAttribute(a, 3)); pg.setAttribute("al", new T.BufferAttribute(b, 3)); }
  const uPo = { tempo: U.tempo, molde: { value: molde.texture }, solM: { value: new T.Matrix4() }, cor: { value: new T.Color() }, tam: { value: 1 } };
  const po = new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: uPo,
    vertexShader: `attribute vec3 al;uniform float tempo,tam;uniform sampler2D molde;uniform mat4 solM;varying float vB;varying float vD;
      void main(){vec3 p=position;p+=vec3(tempo*.010*(al.x-.3)+sin(tempo*.23+al.y*40.)*.018,-tempo*.006*al.z+sin(tempo*.17+al.x*30.)*.03,cos(tempo*.2+al.z*50.)*.03);p=fract(p);
      vec3 w=vec3(mix(-1.9,1.6,p.x),mix(.7,2.5,p.y),mix(.05,2.1,p.z));vec4 s=solM*vec4(w,1.);vec2 q=s.xy/s.w;float l=textureLod(molde,q,0.).r*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
      vB=l*(.35+.65*pow(.5+.5*sin(tempo*(.6+al.x*1.4)+al.y*60.),3.))*(.3+al.z);vec4 m=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;float foco=abs(-m.z-2.6);vD=1./(1.+foco*foco*9.);gl_PointSize=max(1.6,tam*(.0016+.0065*foco)/-m.z*(.5+al.y));}`,
    fragmentShader: `uniform vec3 cor;varying float vB;varying float vD;void main(){float r=length(gl_PointCoord-.5);float a=smoothstep(.5,.1,r);gl_FragColor=vec4(cor*vB*vD*a,1.);}` })); po.frustumCulled = false; cena.add(po);

  /* ---------- Imagem final: profundidade de campo, raios de luz, brilho, grão ---------- */
  let hdr = null, refl = null, raios = null, niveis = [];
  const virt = new T.PerspectiveCamera(), uC = { t: { value: null }, z: { value: null }, r: { value: null }, b: { value: null }, px: { value: V2(1, 1) }, foco: { value: 2.6 }, abre: { value: 1 }, pv: { value: V2(.1, 30) }, tempo: U.tempo, exp: { value: 1 }, tinta: { value: new T.Color(1, 1, 1) }, preto: { value: 0 } };
  const mR = passe(RUIDO + `uniform sampler2D z,molde;uniform mat4 inv,solM;uniform vec3 olho,cor;uniform float tempo;
    void main(){vec4 p=inv*vec4(v*2.-1.,texture2D(z,v).r*2.-1.,1.);vec3 w=p.xyz/p.w,d=w-olho;float L=length(d);d/=L;L=min(L,4.5);float a=0.,o=h1(gl_FragCoord.xy+fract(tempo)*7.);
      for(int i=0;i<26;i++){vec3 q=olho+d*L*(float(i)+o)/26.;vec4 s=solM*vec4(q,1.);vec2 u=s.xy/s.w;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){float f=.55+.9*n3(q*2.6+vec3(tempo*.06,-tempo*.03,0.));a+=dot(textureLod(molde,u,0.).rgb,vec3(.34))*f;}}
      gl_FragColor=vec4(cor*a*L/26.,1.);}`, { z: uC.z, molde: { value: molde.texture }, inv: { value: new T.Matrix4() }, solM: uPo.solM, olho: { value: V3() }, cor: { value: new T.Color() }, tempo: U.tempo });
  const uD = { t: { value: null }, px: { value: V2(1, 1) }, lim: { value: 0 } }, uS = { t: { value: null }, px: { value: V2(1, 1) } };
  const mD = passe(`uniform sampler2D t;uniform vec2 px;uniform float lim;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 s=min(texture2D(t,v+vec2(x,y)*px*1.2).rgb,vec3(40.));float l=max(s.r,max(s.g,s.b));if(lim>0.)s*=max(0.,l-lim)/max(l,1e-4);c+=s*(x==0?2.:1.)*(y==0?2.:1.);}gl_FragColor=vec4(c/16.,1.);}`, uD);
  const mS = passe(`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture2D(t,v+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(c/16.,1.);}`, uS); mS.blending = T.AdditiveBlending; mS.transparent = true;
  const mC = passe(RUIDO + `uniform sampler2D t,z,r,b;uniform vec2 px,pv;uniform float foco,abre,tempo,exp,preto;uniform vec3 tinta;
    float lin(float d){float n=d*2.-1.;return 2.*pv.x*pv.y/(pv.y+pv.x-n*(pv.y-pv.x));}
    float coc(vec2 u){float d=lin(texture2D(z,u).r);return clamp(abs(d-foco)/d*abre-.10*abre,0.,1.);}
    vec3 tom(vec3 x){x=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
    void main(){float c0=coc(v);vec3 a=texture2D(t,v).rgb;float w=1.;float an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28;vec3 s=a;
      for(int i=0;i<34;i++){float f=sqrt((float(i)+.5)/34.);vec2 o=vec2(cos(an+float(i)*2.39996),sin(an+float(i)*2.39996))*f*.016*vec2(px.x/px.y,1.);vec2 u=v+o;float c=coc(u);float k=smoothstep(f-.12,f+.05,max(c,c0*step(lin(texture2D(z,v).r)-.08,lin(texture2D(z,u).r)))) ;s+=min(texture2D(t,u).rgb,vec3(2.6))*k;w+=k;}
      s/=w;s+=texture2D(r,v).rgb+texture2D(b,v).rgb*.045;s*=exp*tinta;
      vec2 q=v-.5;s*=1.-dot(q,q)*.95;s=tom(s);s=mix(vec3(dot(s,vec3(.2126,.7152,.0722))),s,1.12);
      s=mix(12.92*s,1.055*pow(max(s,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,s));s+=(h1(gl_FragCoord.xy+fract(tempo*7.13)*91.)-.5)*.022;gl_FragColor=vec4(s*(1.-preto),1.);}`, uC);

  /* ---------- Reflexos do latão: um estúdio com a janela, o globo e a parede azul ---------- */
  const pm = new T.PMREMGenerator(renderer); let ambRT = null;
  function ambiente(L, d, n) {
    const e = new T.Scene(), p = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.add(new T.Mesh(new T.BoxGeometry(12, 8, 12), new T.MeshBasicMaterial({ color: new T.Color(0x3A2A1E).multiplyScalar(.10 + .28 * d + .20 * n), side: T.BackSide })));
    p(0, -3.6, 1, 11, 9, 0x5A2E16, .10 + .5 * d + .25 * n); p(0, 0, -5.8, 11, 8, 0x0C2C6E, .2 + .7 * d + .3 * n);
    const jc = sol.color, k = 1.2 + 15 * d; [-1.35, 0, 1.35].forEach((o, i) => { p(-5.2, 1.4, 1.2 + o * 1.25, 1.35, 4.6, jc, k * (i === 1 ? 1 : .8)); }); p(3.4, 1.7, 5.4, 1.0, 3.8, 0xC9DCFF, .4 + 4.2 * d); p(-2.6, 1.7, 5.6, 1.0, 3.8, 0xC9DCFF, .4 + 4.2 * d);
    p(-.6, 3.7, 1.4, 1.2, 1.2, 0xFFB566, .4 + 20 * n + 3 * L.g);
    if (ambRT) ambRT.dispose(); ambRT = pm.fromScene(e, .012); cena.environment = ambRT.texture; e.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  }

  /* ---------- Estado ---------- */
  let viva = !!op.manual, fechada = false, sossego = 0, energia = 1, trem = -1, pedido = 0, ultimo = 0, anim = null, entra = null, lentos = 0, fator = 1, Lx = null, alvoO = { x: 0, y: 0 }, at = { x: 0, y: 0 }, zoom = null, numeros = null;
  function luz(L) {
    /* L.d: 1 dia, 0 noite. L.g: 1 com o sol baixo. L.az: -1 manhã a 1 tarde. L.h: altura do sol. */
    Lx = L; const d = L.d, g = L.g, n = 1 - d;
    sol.color.setRGB(1, mistura(.82, .58, g), mistura(.58, .30, g)); if (d < .25) sol.color.lerp(new T.Color(.42, .58, 1), 1 - d / .25);
    sol.intensity = 2.6 + d * mistura(19, 19, g); sol.position.set(mistura(-5.6, -7.2, g), mistura(4.9, 3.25, g) + L.h * .9, 5.0 - 1.1 * g - L.az * .5); sol.target.position.set(mistura(.10, .22, g), mistura(1.36, 1.46, g), 0);
    ceu.intensity = .04 + .16 * d + .30 * g * d; ceu.color.set(0x9DB9EA); ceu.groundColor.set(0x4A3322);
    lamp.intensity = n * 4.2 + g * d * 1.1; mGlobo.emissiveIntensity = n * 5.5 + g * d * 1.6 + .02; mJan.uniforms.cor.value.copy(sol.color).lerp(new T.Color(.75, .87, 1), .45).multiplyScalar(.10 + 9 * d); mJ2.uniforms.cor.value.copy(mJan.uniforms.cor.value).multiplyScalar(.30);
    uPo.cor.value.copy(sol.color).multiplyScalar(.4 + 3.2 * d); mR.uniforms.cor.value.copy(sol.color).multiplyScalar(.03 + mistura(.060, .085, g) * d);
    cena.environmentIntensity = mistura(.5, .62, d); uC.exp.value = mistura(1.6, .92, d); uC.tinta.value.setRGB(1, 1, 1); ambiente(L, d, n); if (EN) EN.luz(n); renderer.shadowMap.needsUpdate = true; pede();
  }
  function relogio(t) { ponteiros(t); pede(); }
  function ponteiros(t) { const s = t.getSeconds() + (t.getMilliseconds() || 0) / 1000, m = t.getMinutes() + s / 60, h = t.getHours() % 12 + m / 60; const si = Math.floor(s), ba = Math.min(1, (s - si) * 9); pS.rotation.z = -(si - 1 + ba + Math.sin(ba * Math.PI) * .25) * Math.PI / 30; pM.rotation.z = -m * Math.PI / 30; pH.rotation.z = -h * Math.PI / 6; }
  function desenhaPainel() { op.desenhaPainel(paiC.getContext("2d"), PT); paiT.needsUpdate = true; const v = op.vidrados(); for (let k = 0; k < 42; k++) { const i = ((5 - Math.floor(k / 7)) * 7 + k % 7) * 4; vidro[i] = v[k] == null ? 128 : v[k] ? 255 : 0; vidro[i + 3] = 255; } vidroT.needsUpdate = true; pede(); }
  function poeNumero(s) { numeros = s; if (!s) { [0, 0, 0, 0].forEach((v, k) => vira(k, v)); } else [0, +s[1], +s[2], +s[3]].forEach((v, k) => vira(k, v)); pede(); }

  /* A câmara: mais perto e mais à direita do que a parede pede, a olhar para trás, para o painel fugir e os reflexos correrem. */
  function enquadra() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const r = Math.min(op.razao || devicePixelRatio || 1, 2) * fator, W = Math.max(2, Math.round(w * r)), H = Math.max(2, Math.round(h * r));
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); cam.aspect = w / h;
    [hdr, refl, raios, ...niveis].forEach(a => a && a.dispose());
    const zt = new T.DepthTexture(W, H, T.UnsignedIntType); hdr = alvo(W, H, { samples: 4, depthBuffer: true, depthTexture: zt });
    refl = alvo(Math.round(W / 2), Math.round(H / 2), { depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, samples: 0 }); U.refl.value = refl.texture;
    raios = alvo(Math.round(W / 3), Math.round(H / 3)); niveis = []; for (let k = 1, a = W, b = H; k <= 6; k++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); niveis.push(alvo(a, b)); }
    uC.t.value = hdr.texture; uC.z.value = zt; uC.r.value = raios.texture; uC.b.value = niveis[0].texture; uC.px.value.set(1 / W, 1 / H); uPo.tam.value = H * 1.6; pede();
  }
  const OL = V3(), AL = V3();
  function poeCamara(t) {
    const base = G.olho(cam.aspect); let [ox, oy, oz] = base.o, [ax, ay, az] = base.a, fov = base.fov;
    if (entra) { const k = 1 - entra.k; ox += k * -.95; oy += k * -.42; oz += k * -1.55; ax += k * -.55; ay += k * -.12; fov += k * -4; }
    if (zoom) { const k = zoom.k; ox = mistura(ox, zoom.o[0], k); oy = mistura(oy, zoom.o[1], k); oz = mistura(oz, zoom.o[2], k); ax = mistura(ax, zoom.a[0], k); ay = mistura(ay, zoom.a[1], k); az = mistura(az, zoom.a[2] || 0, k); fov = mistura(fov, zoom.f, k); }
    const v = (op.movimento() ? 1 : 0) * (zoom ? 1 - .6 * zoom.k : 1), e = zoom ? 1 - .7 * zoom.k : 1; ox += at.x * .42 * e + v * Math.sin(t * .31) * .022; oy += at.y * .16 * e + v * Math.sin(t * .23 + 1) * .014; oz += v * Math.sin(t * .19 + 2) * .016;
    OL.set(ox, oy, oz); AL.set(ax + at.x * .05, ay, az); cam.position.copy(OL); cam.lookAt(AL); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    uC.foco.value = zoom ? mistura(OL.distanceTo(V3(PX + .3, PY, 0)), OL.distanceTo(V3(...zoom.foco)), zoom.k) : OL.distanceTo(V3(.35, PY, .05)); uC.abre.value = (entra ? 1.5 + 1.4 * (1 - entra.k) : 1.5) + (zoom ? zoom.k * .9 : 0);
  }
  const VB = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  function desenha() {
    corre(mMolde, molde); if (EN) corre(EN.mapa, EN.alvo); po.visible = false;
    /* A parede como espelho: a sala vista de trás dela. */
    virt.position.set(OL.x, OL.y, -OL.z); virt.up.set(0, 1, 0); virt.lookAt(AL.x, AL.y, -AL.z); virt.projectionMatrix.copy(cam.projectionMatrix); virt.projectionMatrixInverse.copy(cam.projectionMatrixInverse); virt.updateMatrixWorld(); virt.matrixWorldInverse.copy(virt.matrixWorld).invert();
    U.reflM.value.copy(VB).multiply(virt.projectionMatrix).multiply(virt.matrixWorldInverse);
    parede.visible = false; fundo.visible = true; if (EN) EN.reflexo(!renderer.shadowMap.needsUpdate); /* as sombras desenham-se nesta passagem e precisam de ver tudo */ renderer.setRenderTarget(refl); renderer.render(cena, virt); parede.visible = true; fundo.visible = false; po.visible = true; if (EN) EN.reflexo(false);
    uPo.solM.value.copy(sol.shadow.matrix); renderer.setRenderTarget(hdr); renderer.render(cena, cam);
    mR.uniforms.inv.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).invert(); mR.uniforms.olho.value.copy(cam.position); corre(mR, raios);
    for (let k = 0; k < 6; k++) { const a = k ? niveis[k - 1] : hdr; uD.t.value = a.texture; uD.px.value.set(1 / a.width, 1 / a.height); uD.lim.value = k ? 0 : 1.1; corre(mD, niveis[k]); }
    renderer.autoClear = false; for (let k = 5; k > 0; k--) { uS.t.value = niveis[k].texture; uS.px.value.set(1 / niveis[k].width, 1 / niveis[k].height); corre(mS, niveis[k - 1]); } renderer.autoClear = true;
    uC.pv.value.set(cam.near, cam.far); corre(mC, null);
  }
  let relog = 0;
  function passo(dt) {
    energia += ((sossego < 30 ? 1 : 0) - energia) * Math.min(1, dt * 2); if (sossego >= 30 && energia < .01) energia = 0;
    relog += dt * (op.manual ? 1 : energia); U.tempo.value = relog; if (EN) EN.passo(dt, op.movimento()); if (op.hora) ponteiros(op.hora());
    if (trem >= 0) { trem += dt; U.comboio.value = 1.1 - trem * 1.05; if (U.comboio.value < -1.9) { trem = -1; U.comboio.value = -9; } }
    if (entra) { entra.t += dt; entra.k = sai(entra.t / entra.ms); uC.preto.value = 1 - suave((entra.t - .15) / 1.7); if (entra.t >= entra.ms) { entra = null; uC.preto.value = 0; } }
    if (anim) { anim.t += dt; anim.f(anim.t); if (!anim.quieto) renderer.shadowMap.needsUpdate = true; if (anim.t >= anim.ms) { const f = anim.fim; anim = null; zoom = null; if (f) f(); } }
    const f = 1 - Math.pow(.02, dt); at.x += (alvoO.x - at.x) * f; at.y += (alvoO.y - at.y) * f; poeCamara(relog); desenha();
  }
  function pede() { if (viva && !pedido && !op.manual) pedido = requestAnimationFrame(quadro); }
  /* Poupança: 30 imagens por segundo quando só mexem a luz e o pó; ao fim de meio minuto sem ninguém tocar, a sala
     sossega e só se redesenha quando muda o ponteiro dos segundos (js/sala.js chama "pede"). */
  function quadro(t) {
    pedido = 0; if (!viva) return;
    const mexe = anim || entra || trem >= 0 || Math.abs(alvoO.x - at.x) + Math.abs(alvoO.y - at.y) > .01, real = t - ultimo;
    if (ultimo && !mexe && energia > 0 && real < 30) return pede();
    const dt = ultimo ? Math.min(.06, real / 1000) : .016; sossego = anim || entra ? 0 : sossego + dt; passo(dt);
    if (ultimo && real < 1000 && energia > 0 && !op.forcar) {
      if (real > 45) lentos += .1; else lentos = Math.max(0, lentos - .05);
      if (lentos > 1 && fator === 1) { fator = .6; lentos = 0; enquadra(); } if (lentos > 3) { lentos = 0; op.lento(); return; }
    }
    if (op.movimento() && (mexe || energia > 0)) { ultimo = t; pede(); } else ultimo = 0;
  }
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); if (fechada) return; viva = false; (op.perdeu || op.lento)(); });
  /* Sequências: cada uma recebe o tempo em segundos. */
  const perto = (t, dentro, fica, fora) => suave(t / dentro) * (1 - suave((t - dentro - fica) / fora));

  const api = {
    luz, relogio, desenhaPainel, tamanho: enquadra, pede, passo, poeNumero, cam, cena, natal: EN,
    /* Para as imagens paradas: sem ponteiros e com os tambores em branco; js/sala.js desenha-os por cima. */
    limpo() { pH.visible = pM.visible = pS.visible = false; tambC.forEach((c, k) => { const x = c.getContext("2d"); x.fillStyle = "#F3EAD3"; x.fillRect(0, 0, c.width, c.height); tamb[k].needsUpdate = true; }); },
    /* Compila os materiais sem prender a página; só depois a cena começa a desenhar. */
    async prepara() { poeCamara(0); renderer.setRenderTarget(hdr); await renderer.compileAsync(cena, cam); renderer.setRenderTarget(null); },
    /* Primeira imagem, com prova de que saiu mesmo alguma coisa (há placas que aceitam tudo e desenham preto). */
    prova() { passo(.016); const g = renderer.getContext(), p = new Uint8Array(4 * 64), w = g.drawingBufferWidth, h = g.drawingBufferHeight; let m = 0; for (let k = 1; k < 8; k++) { g.readPixels(Math.floor(w * k / 8), Math.floor(h * (k % 3 + 1) / 5), 4, 4, g.RGBA, g.UNSIGNED_BYTE, p); for (let i = 0; i < 64; i++) if (i % 4 < 3) m = Math.max(m, p[i]); } return m > 24; },
    olhar(x, y) { alvoO = { x, y }; sossego = 0; pede(); },
    acorda() { sossego = 0; pede(); },
    vida(v) { if (v === viva) return; viva = v; if (v) { ultimo = 0; sossego = 0; pede(); } },
    passaComboio() { if (trem < 0 && !anim && !entra) { trem = 0; pede(); } },
    entrar(s) { sossego = 0; entra = { t: 0, ms: s || 5.5, k: 0 }; uC.preto.value = 1; if (EN) EN.liga(1.5); pede(); },
    /* Natal (js/natal3d.js). "nascer" mostra o Menino a chegar à manjedoura; "volta" avisa que a câmara começou a recuar. */
    presepio(nascer, fim, volta) { if (!EN || anim || entra || !op.movimento()) return false; zoom = { k: 0 }; EN.filme.comeca(zoom, nascer); anim = { t: 0, ms: EN.filme.dura, quieto: !nascer, presepio: true, f(t) { EN.filme.passo(t, zoom); if (volta && t >= EN.filme.saida) { volta(); volta = null; } }, fim }; pede(); return true; },
    ocupada: () => !!(anim || entra),
    saiDoPresepio() { if (anim && anim.presepio) { anim.ms = EN.filme.sai(anim.t); pede(); } },
    estadoNatal(e) { if (EN) { EN.estado(e); renderer.shadowMap.needsUpdate = true; pede(); } },
    /* Os Reis andam de um dia para o outro, aos saltinhos, como se alguém os mudasse de sítio à mão. */
    caminham(a, b, fim) { if (!EN || anim || !op.movimento()) return false; anim = { t: 0, ms: 2.6, f: t => EN.caminham(a, b, t / 2.6), fim }; pede(); return true; },
    comboio(x) { U.comboio.value = x; },
    papel(sim) { papel.visible = sim; if (sim) { op.desenhaSenha(papelC.getContext("2d"), 256, 384); papelT.needsUpdate = true; dobra(1); } renderer.shadowMap.needsUpdate = true; pede(); },
    /* "aviso" toca os sons a tempo; "fim" chega quando o papel acaba de sair, antes de a câmara recuar. */
    tirar(s, fim, aviso) {
      op.desenhaSenha(papelC.getContext("2d"), 256, 384); papelT.needsUpdate = true; const al = [0, +s[1], +s[2], +s[3]];
      if (!op.movimento()) { poeNumero(s); api.papel(true); return fim && fim(); }
      zoom = { k: 0, o: [MX + .46, MY + .10, 1.12], a: [MX - .005, MY - .03, .16], f: 38, foco: [MX, MY, .2] }; dobra(.001); let av = 0; const diz = n => { if (av < n) { av = n; if (n === 3) fim && fim(); else aviso && aviso(n); } };
      anim = { t: 0, ms: 5.6, f: t => { if (t > 1) diz(1); if (t > 2.65) diz(2); if (t > 4) diz(3); zoom.k = perto(t, 1.3, 3.0, 1.3);
        const m = lim((t - 1.0) / .55, 0, 1), v = lim((t - 1.6) / .8, 0, 1); man.rotation.x = 1.75 * suave(m) - 1.75 * (1 - Math.pow(1 - v, 2) * Math.cos(v * 9)) * (v > 0 ? 1 : 0);
        for (let k = 1; k < 4; k++) { const q = sai((t - 1.25) / (1.0 + k * .38)); vira(k, al[k] + (1 - q) * -(20 + k * 7)); }
        const p = lim((t - 2.7) / 1.0, 0, 1), de = Math.floor(p * 7) / 7 + suave((p * 7 % 1) * 1.6) / 7; papel.visible = t > 2.65; dobra(lim(p >= 1 ? 1 : de, .001, 1)); papel.position.z = .21; } }; pede();
    },
    /* O azulejo de hoje vem na mão, vira-se à luz e assenta na parede. */
    assentar(lugar, desenhaF, bate, fim) {
      desenhaF(novoC.getContext("2d"), PT); novoT.needsUpdate = true; const x = PX + (lugar % 7 - 3) * S, y = PY + (2.5 - Math.floor(lugar / 7)) * S;
      if (!op.movimento()) { fim(); bate(); return; }
      zoom = { k: 0, o: [x + .52, y + .10, 1.18], a: [x + .03, y, 0], f: 34, foco: [x, y, .02] }; novo.visible = true; let b1 = false;
      anim = { t: 0, ms: 5.4, f: t => { zoom.k = perto(t, 1.5, 2.6, 1.3); const a = suave(t / 1.7), b = suave((t - 1.8) / .75), c = b * b;
        novo.brilho.emissiveIntensity = .34 * (1 - b); zoom.foco = b < 1 ? [novo.position.x, novo.position.y, novo.position.z + .01] : [x, y, .02]; novo.position.set(x + (1 - a) * .55 + (1 - b) * .10, y - (1 - a) * .55 + (1 - b) * .015, mistura(.42 + (1 - a) * .35, .0075, c)); novo.rotation.set((1 - a) * -1.3 + (1 - b) * -.10, (1 - a) * 2.6 + (1 - b) * .42 + Math.sin(t * 2.4) * .05 * (1 - b), (1 - a) * .7 + (1 - b) * .05);
        if (b >= 1 && !b1) { b1 = true; bate(); desenhaPainelJa(); } }, fim() { novo.visible = false; renderer.shadowMap.needsUpdate = true; fim(); } };
      const desenhaPainelJa = () => { if (op.assentou) op.assentou(); desenhaPainel(); }; pede();
    },
    fechar() { fechada = true; viva = false; if (EN) EN.fechar(); [hdr, refl, raios, molde, ambRT, ...niveis].forEach(a => a && a.dispose()); pm.dispose(); renderer.dispose(); renderer.forceContextLoss(); }
  };
  poeNumero(null); enquadra(); return api;
}
