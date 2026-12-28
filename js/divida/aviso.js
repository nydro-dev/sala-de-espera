/* Dívida — antes de jogar: diz o que o jogo pede, quanto traz pela rede e se este aparelho dá conta dele.
   A decisão vem de um teste curto na própria placa gráfica, e não de uma lista de modelos: no iPhone todas se chamam só "Apple GPU". */
import { falta } from "./pacote.js";

/* Pontos do teste: milhares de milhões de contas por segundo. Um iPhone 15 Pro Max anda pelos 1800 a 2100; estes limites deixam folga para um telemóvel quente ou a poupar bateria. */
export const LIMITES = { bom: 1250, justo: 600 };
export const veredicto = (pontos, memoria) => pontos < LIMITES.justo || memoria && memoria <= 4 ? "fraco" : pontos < LIMITES.bom || memoria && memoria < 8 ? "justo" : "bom";

/* O que não tem volta a dar: sem isto o jogo não abre. Devolve a primeira coisa que falta, ou "". */
export function impede(gl) {
  if (!("DecompressionStream" in window) || !window.createImageBitmap) return "um navegador mais recente"; if (!gl) return "gráficos 3D (WebGL 2)";
  if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096 || gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) < 256 || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 16) return "uma placa gráfica mais recente";
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return "uma placa gráfica mais recente";
  const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 8, 8); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  const da = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); return da ? "" : "uma placa gráfica mais recente";
}

/* Muitas contas por ponto, cada uma a precisar da anterior, para ninguém as saltar: 48 voltas de 6 linhas de quatro contas de três passos. */
const VOLTAS = 48, POR_PONTO = VOLTAS * 6 * 4 * 3, LADO = 384;
const FS = `#version 300 es
precision highp float; uniform vec4 u; out vec4 o;
void main() { vec4 a = gl_FragCoord.xyxy * .0013 + u, b = a.wzyx * .7 + .1, c = a.yxwz * .3 + .2;
  for (int i = 0; i < ${VOLTAS}; i++) { a = a * b * .5 + c.yzwx; b = b * c * .5 + a.zwxy; c = c * a * .5 + b.wxyz; a = a * c * -.5 + b; b = b * a * -.5 + c; c = c * b * -.5 + a; a = clamp(a, -1., 1.); b = clamp(b, -1., 1.); }
  o = a * .5 + b * .3 + c * .2; }`;
/* Corre cerca de um segundo e um quarto: um terço a aquecer (as placas dormem devagar) e o resto a contar; fica a melhor medida. */
export async function mede(gl, dura = 1250) {
  const s = (t, c) => { const x = gl.createShader(t); gl.shaderSource(x, c); gl.compileShader(x); return x; }, p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, "#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }")); gl.attachShader(p, s(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return 0;
  const t = gl.createTexture(), f = gl.createFramebuffer(), px = new Uint8Array(4), u = gl.getUniformLocation(p, "u"); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, LADO, LADO); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
  /* n desenhos num quadrado de lado l; só acaba quando a placa entrega um ponto */
  const corre = (n, l) => { const a = performance.now(); gl.viewport(0, 0, l, l); for (let i = 0; i < n; i++) { gl.uniform4f(u, i * .01, .3, .2, .1); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; };
  /* começa pequeno: numa placa muito fraca um desenho grande podia bloquear o aparelho */
  corre(1, 16); let l = 32, d = corre(1, l); while (l < LADO && d < 12) { l = Math.min(LADO, l * 2); d = corre(1, l); } let n = 1, melhor = 0; const ini = performance.now();
  while (performance.now() - ini < dura && !gl.isContextLost()) { if (d < 16 && n < 512) n = Math.min(512, Math.ceil(n * Math.min(6, 24 / Math.max(d, .5)))); else if (d > 60 && n > 1) n = Math.max(1, n >> 1); d = corre(n, l); if (performance.now() - ini > dura * .33 && d >= 10) melhor = Math.max(melhor, n * l * l * POR_PONTO / d / 1e6); await new Promise(r => setTimeout(r, 0)); }
  if (!melhor && d > 0) melhor = n * l * l * POR_PONTO / d / 1e6; gl.deleteTexture(t); gl.deleteFramebuffer(f); gl.deleteProgram(p); return Math.round(melhor);
}

const mb = v => Math.max(1, Math.round(v / 1e6)), FEITO = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', CUIDADO = '<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3zM12 10v4.500M12 17.200v.2"/></svg>';
/* Mostra o aviso em sitio, se fizer falta. Devolve true para jogar e false para voltar à sala. G: { ID, vivo, sai } */
export async function avisa(sitio, G) {
  const { el, store, sound } = Sala, S = store.get(G.ID, {}) || {}, vem = await falta(), raiz = document.documentElement; if (!G.vivo()) return false;
  const tela = document.createElement("canvas"); tela.width = tela.height = 8; const gl = tela.getContext("webgl2", { antialias: false, depth: false, powerPreference: "high-performance" }), nao = impede(gl), solta = () => { const x = gl && gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); };
  let v = S.gpu && ["bom", "justo", "fraco"].includes(S.gpu.v) ? S.gpu.v : ""; const dia = Math.floor(Date.now() / 864e5), testa = async () => { let p = 0; try { p = await mede(gl); } catch (e) { /* sem medida: decide a memória */ } v = veredicto(p, navigator.deviceMemory); store.set(G.ID, Object.assign({}, store.get(G.ID, {}), { gpu: { v, p, dia } })); return p; };
  /* já cá está tudo: entra logo. Quem ficou abaixo do melhor volta a ser medido, uma vez por dia: podia estar quente ou a poupar bateria */
  if (!nao && v && !vem) { if (v !== "bom" && S.gpu.dia !== dia) await testa(); solta(); return G.vivo(); }
  const toque = matchMedia("(pointer:coarse)").matches, que = !toque ? "Este computador" : Math.min(screen.width, screen.height) > 700 ? "Este tablet" : "Este telemóvel", R = el("div", { class: "dda dda-aviso" }, `<img src="delaes/capa-1.jpg" alt=""><div class="dda-aviso-c"><div class="dda-aviso-t"><h3>Dívida</h3>
    <p class="dda-aviso-g">Delães inteira em 3D, para conduzir. É o jogo mais pesado da Sala.</p>
    <dl><div><dt>iPhone</dt><dd>15 Pro Max ou mais recente</dd></div><div><dt>Android</dt><dd>Snapdragon 8 Gen 2 ou equivalente, como o Galaxy S23, com 8 GB de memória</dd></div>${vem ? `<div><dt>Internet</dt><dd>${mb(vem)} MB, só da primeira vez. Depois abre sem rede.</dd></div>` : ""}</dl>
    <p class="dda-aviso-v" role="status"></p></div><div class="dda-aviso-b"></div></div>`), texto = R.querySelector(".dda-aviso-v"), botoes = R.querySelector(".dda-aviso-b");
  R.querySelector("img").onerror = e => e.target.remove(); sitio.appendChild(R); raiz.classList.add("dda-cheio");
  return new Promise(fecha => {
    const fim = r => { clearInterval(espia); solta(); R.remove(); if (!r) raiz.classList.remove("dda-cheio"); fecha(r); }, espia = setInterval(() => { if (!G.vivo()) fim(false); }, 300);
    const bt = (t, primeiro, f) => { const b = el("button", { class: "btn" + (primeiro ? " primary" : "") }, t); b.onclick = () => { sound.tap(); f(); }; botoes.appendChild(b); return b; }, volta = p => bt("Voltar à sala", p, () => { fim(false); G.sai(); }), trazer = vem ? "Trazer Delães" : "Começar";
    const diz = (q, ic, t) => { R.dataset.v = q; texto.innerHTML = (ic || "<i></i>") + "<span>" + t + "</span>"; };
    if (nao) { diz("nao", CUIDADO, que + " não consegue abrir este jogo: falta-lhe " + nao + ". O resto da Sala de Espera funciona como sempre."); volta(true).focus({ preventScroll: true }); return; }
    const mostra = p => {
      botoes.innerHTML = ""; const pts = p ? ` <small>Teste: ${p} pontos.</small>` : "";
      if (v === "fraco") { diz("fraco", CUIDADO, que + " parece fraco para este jogo: pode andar aos soluços, aquecer ou fechar a página. Em poupança de bateria, o teste dá menos do que devia." + pts); volta(true); bt("Tentar na mesma", false, () => fim(true)); }
      else { diz(v, FEITO, (v === "bom" ? que + " está à altura." : que + " deve dar conta, com a imagem um pouco menos fina.") + pts); bt(trazer, true, () => fim(true)); volta(false); }
      botoes.firstChild.focus({ preventScroll: true });
    };
    if (v) return mostra(S.gpu.p); diz("mede", "", "A testar os gráficos…"); volta(false);
    /* deixa o aviso aparecer antes de ocupar a placa */
    setTimeout(async () => { const p = await testa(); if (G.vivo() && R.isConnected) mostra(p); }, 350);
  });
}
