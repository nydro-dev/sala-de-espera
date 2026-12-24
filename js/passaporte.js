/* Sala de Espera — Passaporte dos concelhos: os que se descobriram (js/games/concelho.js), pintados no mapa de Portugal.
   Guarda em sde:passaporte { posição na lista: [data, tentativas, 1 se foi o concelho do dia] }.
   O mapa não diz o nome dos que faltam, só o distrito ou a ilha: senão, bastava procurar lá o contorno. */
(function () {
  "use strict";
  const { el, esc, store, sound, motion, modal, daily, clamp } = Sala;
  const N = SalaLogica.concelho.N, DADOS = ["js/data/concelhos.js"];
  /* [nome, como se diz a seguir a "distrito" ou "ilha"] */
  const REGIAO = {
    1: ["Aveiro", "de Aveiro"], 2: ["Beja", "de Beja"], 3: ["Braga", "de Braga"], 4: ["Bragança", "de Bragança"], 5: ["Castelo Branco", "de Castelo Branco"], 6: ["Coimbra", "de Coimbra"],
    7: ["Évora", "de Évora"], 8: ["Faro", "de Faro"], 9: ["Guarda", "da Guarda"], 10: ["Leiria", "de Leiria"], 11: ["Lisboa", "de Lisboa"], 12: ["Portalegre", "de Portalegre"], 13: ["Porto", "do Porto"],
    14: ["Santarém", "de Santarém"], 15: ["Setúbal", "de Setúbal"], 16: ["Viana do Castelo", "de Viana do Castelo"], 17: ["Vila Real", "de Vila Real"], 18: ["Viseu", "de Viseu"],
    31: ["Madeira", "da Madeira"], 32: ["Porto Santo", "do Porto Santo"], 41: ["Santa Maria", "de Santa Maria"], 42: ["São Miguel", "de São Miguel"], 43: ["Terceira", "Terceira"], 44: ["Graciosa", "Graciosa"],
    45: ["São Jorge", "de São Jorge"], 46: ["Pico", "do Pico"], 47: ["Faial", "do Faial"], 48: ["Flores", "das Flores"], 49: ["Corvo", "do Corvo"]
  };
  /* Os contornos são o ficheiro mais pesado da app: só se leem quando se abre o jogo (prepara). Até lá, contam-se os carimbos. */
  const ESQ = 700, Y0 = 60;
  let LISTA, repetidos, DE, LARG, ALT, SITIO;
  function prepara() {
    if (LISTA) return; const D = window.SALA_CONCELHOS, M = D.mapa;
    LISTA = D.lista.map(l => ({ nome: l[0], d: l[1], lat: l[2] / 1000, lon: l[3] / 1000, km: l[4] / 100, w: l[5], h: l[6], viz: new Set(l[7]), forma: l[8], mapa: l[9] }));
    LISTA.forEach((c, i) => c.viz.forEach(j => LISTA[j].viz.add(i)));
    repetidos = new Set(LISTA.map(c => c.nome).filter((n, i, l) => l.indexOf(n) !== i));
    DE = {}; LISTA.forEach((c, i) => (DE[c.d] || (DE[c.d] = [])).push(i));
    /* Mapa: ilhas à esquerda, em caixas, à mesma escala do continente. */
    LARG = ESQ + 90 + M.cont[0] + 30; ALT = Y0 + M.cont[1] + 40;
    SITIO = { cont: [ESQ + 90, Y0], oci: [40, 260], cen: [40, 620], ori: [330, 1010], mad: [170, 1720] };
    Object.assign(Sala.passaporte, { LISTA, DE });
  }
  const nome = i => LISTA[i].nome + (repetidos.has(LISTA[i].nome) ? " (" + REGIAO[LISTA[i].d][0] + ")" : "");
  const onde = (d, minuscula) => { const t = (d < 30 ? "Distrito " : "Ilha ") + REGIAO[d][1] + (d > 40 ? ", Açores" : ""); return minuscula ? t[0].toLowerCase() + t.slice(1) : t; };
  const titulo = d => (d < 30 ? "Distrito " : "Ilha ") + REGIAO[d][1];
  const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10.500" r="3.500"/><path d="M8.500 17.500h7"/></svg>';

  /* ---------- Carimbos ---------- */
  function carimbos() {
    const g = store.get("passaporte", {}), o = {};
    for (const k in g || {}) { const i = +k, v = g[k]; if (Number.isInteger(i) && i >= 0 && i < N && Array.isArray(v) && /^\d{4}-\d\d-\d\d$/.test(v[0])) o[i] = [v[0], clamp(v[1] | 0, 1, 6), v[2] ? 1 : 0]; }
    return o;
  }
  const tem = i => !!carimbos()[i], conta = () => Object.keys(carimbos()).length;
  /* Um concelho do dia passa a ocre, mesmo que já lá estivesse a azul. Diz se é novo e se completou o distrito ou a ilha. */
  function carimba(i, dia, tentativas) {
    const g = carimbos(), novo = !g[i]; if (!novo && (g[i][2] || !dia)) return { novo: false, regiao: false };
    g[i] = [daily.today(), tentativas, dia ? 1 : 0]; store.set("passaporte", g);
    return { novo, regiao: novo && DE[LISTA[i].d].every(j => g[j]) };
  }

  /* ---------- Mapa ---------- */
  const zona = d => d < 30 ? "cont" : d < 40 ? "mad" : d > 47 ? "oci" : d < 43 ? "ori" : "cen";
  const CAIXAS = [["Açores", 10, 190, ESQ, 1300], ["Madeira", 10, 1640, ESQ, 330]];

  function abrir(novo) {
    const g = carimbos(), n = Object.keys(g).length, box = el("div", { class: "pp" });
    let regiao = novo == null ? 0 : LISTA[novo].d, sel = novo == null ? -1 : novo;
    const conte = d => DE[d].filter(i => g[i]).length;
    box.innerHTML = '<div class="pp-topo"><b>' + n + '</b><span>de ' + N + ' concelhos<i style="--p:' + (100 * n / N).toFixed(1) + '%"></i></span></div>';
    const svg = el("div", { class: "pp-mapa" });
    svg.innerHTML = '<svg viewBox="0 0 ' + LARG + " " + ALT + '" role="img" aria-label="Mapa de Portugal com os concelhos descobertos">' +
      CAIXAS.map(([t, x, y, w, h]) => '<g class="pp-caixa"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="26"/><text x="' + (x + 26) + '" y="' + (y + 66) + '">' + t + "</text></g>").join("") +
      LISTA.map((c, i) => { const [x, y] = SITIO[zona(c.d)]; return '<path data-i="' + i + '" class="' + (g[i] ? g[i][2] ? "dia" : "livre" : "") + '" transform="translate(' + x + " " + y + ')" d="' + c.mapa + '"/>'; }).join("") + "</svg>";
    const S = svg.firstChild, F = [...S.querySelectorAll("path")], nota = el("p", { class: "pp-nota", role: "status" });
    const volta = el("button", { class: "btn pp-volta", type: "button" }, "Ver tudo"); volta.onclick = () => { sound.tap(); sel = -1; vai(0); };
    svg.appendChild(volta);
    const chips = el("div", { class: "pp-regioes", role: "group", "aria-label": "Distritos e ilhas" });
    Object.keys(DE).map(Number).forEach(d => { const k = conte(d), t = DE[d].length, b = el("button", { type: "button", "data-d": d, class: k === t ? "cheio" : "", "aria-label": titulo(d) + ", " + k + " de " + t }, esc(REGIAO[d][0]) + "<small>" + k + "/" + t + "</small>"); b.onclick = () => { sound.tap(); sel = -1; vai(regiao === d ? 0 : d); }; chips.appendChild(b); });
    let vb = [0, 0, LARG, ALT], raf = 0;
    const poe = v => { vb = v; S.setAttribute("viewBox", v.map(x => x.toFixed(1)).join(" ")); };
    /* Enquadra uma região, sem mudar a forma da janela. */
    function quadro(d) {
      if (!d) return [0, 0, LARG, ALT];
      const c = DE[d].map(i => { const b = F[i].getBBox(), [x, y] = SITIO[zona(d)]; return [b.x + x, b.y + y, b.x + b.width + x, b.y + b.height + y]; });
      const x0 = Math.min(...c.map(b => b[0])), y0 = Math.min(...c.map(b => b[1])), x1 = Math.max(...c.map(b => b[2])), y1 = Math.max(...c.map(b => b[3]));
      const h = Math.max((y1 - y0) * 1.16, (x1 - x0) * 1.16 * ALT / LARG), w = h * LARG / ALT; return [(x0 + x1 - w) / 2, (y0 + y1 - h) / 2, w, h];
    }
    function vai(d, ja) {
      regiao = d; const a = vb, b = quadro(d), t0 = performance.now(); cancelAnimationFrame(raf);
      if (ja || !motion()) poe(b); else (function passo(t) { const k = clamp((t - t0) / 420, 0, 1), e = 1 - (1 - k) ** 3; poe(a.map((v, j) => v + (b[j] - v) * e)); if (k < 1 && S.isConnected) raf = requestAnimationFrame(passo); })(t0);
      volta.hidden = !d; F.forEach((f, i) => { f.classList.toggle("longe", !!d && LISTA[i].d !== d); f.classList.toggle("sel", i === sel); });
      chips.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.d === d)));
      escreve();
    }
    function escreve() {
      if (sel >= 0) { const c = LISTA[sel], v = g[sel]; nota.innerHTML = v ? "<b>" + esc(c.nome) + "</b>, " + esc(onde(c.d, true)) + ". " + (v[2] ? "Concelho do dia" : "Jogo livre") + " de " + esc(daily.label(v[0])) + ", à " + v[1] + ".ª tentativa." : "Este ainda está por descobrir."; return; }
      if (!regiao) { nota.textContent = n ? "Toca num distrito ou numa ilha para ver de perto." : "Cada concelho que descobrires fica aqui pintado."; return; }
      const l = DE[regiao].filter(i => g[i]).map(i => LISTA[i].nome), t = DE[regiao].length;
      nota.innerHTML = "<b>" + esc(titulo(regiao)) + "</b>: " + (l.length === t ? t === 1 ? "completa. " : "completo. " : l.length + " de " + t + ". ") + esc(l.join(", ")) + (l.length ? "." : "");
    }
    S.addEventListener("click", e => {
      const f = e.target.closest("path[data-i]"); if (!f) return; const i = +f.dataset.i; sound.tap();
      if (LISTA[i].d !== regiao) { sel = -1; vai(LISTA[i].d); } else { sel = i; vai(regiao, true); }
    });
    const leg = el("ul", { class: "pp-leg" }, '<li class="dia">Concelho do dia</li><li class="livre">Jogo livre</li><li>Por descobrir</li>');
    box.append(svg, nota, chips, leg);
    modal.open({ title: "Passaporte", body: box, className: "pp-m", actions: [{ label: "Partilhar", close: false, onClick: () => partilhar(g, n) }, { label: "Fechar", primary: true }] });
    vai(0, true); if (novo != null) { sel = novo; regiao = LISTA[novo].d; setTimeout(() => S.isConnected && vai(regiao), motion() ? 500 : 0); }
  }

  async function partilhar(g, n) {
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const x = c.getContext("2d");
    try { await Promise.race([Promise.all([document.fonts.load("900 60px Jost"), document.fonts.load("120px Cartaz")]), new Promise(r => setTimeout(r, 900))]); } catch (e) {}
    x.fillStyle = "#14213D"; x.fillRect(0, 0, 1080, 1350); x.fillStyle = "#E0A526"; x.fillRect(0, 0, 1080, 14);
    const k = 1000 / ALT; x.save(); x.translate(1080 - LARG * k - 50, 200); x.scale(k, k); x.lineWidth = 3; x.lineJoin = "round";
    LISTA.forEach((q, i) => { const [a, b] = SITIO[zona(q.d)], p = new Path2D(q.mapa); x.save(); x.translate(a, b); x.fillStyle = g[i] ? g[i][2] ? "#E0A526" : "#5d8bdc" : "#2B3A60"; x.fill(p, "evenodd"); x.strokeStyle = "#14213D"; x.stroke(p); x.restore(); });
    x.restore();
    x.fillStyle = "#EEF2F8"; x.font = "900 76px Jost,sans-serif"; x.fillText("O meu Passaporte", 70, 130);
    x.fillStyle = "#E0A526"; x.font = "190px Cartaz,serif"; x.fillText(String(n), 64, 1160);
    x.fillStyle = "#A9B4C8"; x.font = "500 38px Jost,sans-serif"; x.fillText("de " + N + " concelhos", 70, 1215);
    x.fillStyle = "#8DB3F2"; x.font = "500 32px Jost,sans-serif"; x.fillText(Sala.SITE.replace(/^https:\/\//, "").replace(/\/$/, ""), 70, 1292);
    x.fillStyle = "#7F8CA8"; x.font = "400 22px Jost,sans-serif"; x.textAlign = "right"; x.fillText("Contornos: DGT, CAOP 2020, CC BY 4.0", 1010, 1292);
    const blob = new Promise(r => { try { c.toBlob(r, "image/png"); } catch (e) { r(null); } });
    Sala.share({ title: "O meu Passaporte", text: "Já descobri " + n + (n === 1 ? " concelho" : " concelhos") + " de Portugal pelo contorno, de " + N + ". E tu?\n" + Sala.SITE }, blob);
  }

  Sala.passaporte = { DADOS, prepara, REGIAO, nome, onde, titulo, carimbos, tem, conta, carimba, abrir, ICONE };
})();
