/* Sala de Espera — Fuga do hospital: sair de fininho, a meio da noite, sem ninguém dar por isso. Dezoito fugas em 3D, em duas noites, vistas de cima.
   Isto é só o que o menu precisa de saber. As regras estão em js/logic/fuga.js, os mapas em js/data/fuga-niveis.js e o resto em js/fuga/, e só se carregam ao abrir. */
(function () {
  "use strict";
  const { el, store } = Sala, ID = "fuga", TOTAL = 18;
  const LOTE = 600000; /* no ranking da Fuga do dia conta-se ao contrário: 600 000 menos os milésimos */
  const DIA_RE = /^\d{4}-\d{2}-\d{2}$/, tempo = ms => { const s = Math.max(0, ms) / 1000, m = Math.floor(s / 60); return m + ":" + (s - m * 60).toFixed(1).padStart(4, "0").replace(".", ","); };
  /* O que está guardado pode vir de uma importação: só se aproveita o que faz sentido. n: por nível, { ms, e: [saiu, pastel, invisível] }. */
  function guardado() {
    const g = store.get(ID, null) || {}, n = {}; if (g.n && typeof g.n === "object") for (const k in g.n) { const q = g.n[k]; if (/^[a-z]{1,12}$/.test(k) && q && typeof q === "object") n[k] = { ms: q.ms > 0 ? Math.round(+q.ms) : 0, e: [0, 1, 2].map(i => +!!(Array.isArray(q.e) && q.e[i])) }; }
    return { n, aberto: Math.max(1, Math.min(TOTAL, Math.floor(+g.aberto) || 1)), ult: Math.max(0, Math.min(TOTAL - 1, Math.floor(+g.ult) || 0)), musica: g.musica !== false, dia: doDia(g.dia), serie: serie(g.serie) };
  }
  /* dia: a melhor fuga do último dia jogado. serie: dias seguidos com a fuga feita. */
  const doDia = q => q && typeof q === "object" && DIA_RE.test(q.d) && q.total > 0 ? { d: q.d, ms: Math.round(+q.ms) || 0, total: Math.round(+q.total), e: [0, 1, 2].map(i => +!!(Array.isArray(q.e) && q.e[i])) } : null;
  const serie = q => q && typeof q === "object" && DIA_RE.test(q.ult) && q.n > 0 ? { n: Math.min(9999, Math.floor(+q.n)), ult: q.ult } : { n: 0, ult: "" };
  const estrelas = g => Object.values(g.n).reduce((s, q) => s + q.e[0] + q.e[1] + q.e[2], 0);
  let jogo = null, vez = 0;
  const estilo = () => new Promise(r => { if (document.getElementById("css-fuga")) return r(); const l = el("link", { id: "css-fuga", rel: "stylesheet", href: "css/fuga.css" }); l.onload = l.onerror = () => r(); document.head.appendChild(l); });
  async function mount({ board }) {
    const eu = ++vez, espera = el("p", { class: "msg", role: "status" }, "A apagar as luzes do corredor…"); board.appendChild(espera);
    try {
      const [mod] = await Promise.all([import("../fuga/jogo.js"), estilo()]); if (eu !== vez) return;
      jogo = mod.abre(board, { ID, dia: /\/dia$/.test(location.hash), LOTE, tempo, guardado, guarda: g => store.set(ID, g) }); espera.remove();
    } catch (e) { if (eu === vez) espera.textContent = navigator.onLine === false ? "Falta a internet para abrir este jogo pela primeira vez." : "Não foi possível abrir o jogo neste aparelho. Precisa de gráficos 3D (WebGL) ligados no browser."; }
  }
  function unmount() { vez++; if (jogo) jogo.fecha(); jogo = null; document.documentElement.classList.remove("fu-cheio", "fu-corre"); }

  Sala.registerGame({
    id: ID, name: "Fuga do hospital", ready: true, noRank: true, statsKind: "score", diffs: [{ id: "fugas", label: "Fugas" }], lastDiff: () => "fugas",
    desc: "Sair de fininho sem ninguém ver.", pts: p => tempo(LOTE - p), unitLabel: "Tempo",
    art: '<svg viewBox="0 0 36 36"><path d="M3 30L18 8l15 22z" fill="var(--yellow)"/><circle cx="18" cy="9" r="5" fill="var(--blue)"/></svg>',
    meta() { const g = guardado(), e = estrelas(g), hoje = g.dia && g.dia.d === Sala.daily.today(); return [{ text: e ? e + " de " + TOTAL * 3 + " estrelas" : "Cerca de 1 min" }].concat(hoje ? [{ text: "Hoje: " + tempo(g.dia.total), cls: "good" }] : e ? [{ text: "Fuga do dia", cls: "blue" }] : []); },
    help: () => "<h4>Objetivo</h4><p>Vieste só fazer companhia, já passa da meia-noite e a porta por onde entraste fechou. Chega à <b>saída</b>, seguindo a linha verde do chão, sem que ninguém te mande sentar outra vez.</p>" +
      "<h4>Andar</h4><p>No telemóvel, pousa o polegar em qualquer sítio e arrasta: perto, vais em bicos de pés e ninguém te ouve; se passares o anel, corres, e os passos ouvem-se. No computador, setas ou WASD, com Shift para correr. Também aceita um comando de jogos.</p>" +
      "<h4>O que os outros veem</h4><p>O leque de luz é o olhar de cada pessoa e de cada câmara. Lá dentro, vai-se enchendo de vermelho: se encher, deram por ti. Em bicos de pés, os balcões, as cadeiras e as plantas tapam-te (a parte mais apagada do leque). No escuro veem menos.</p>" +
      "<h4>Se correrem atrás de ti</h4><p>És um pouco mais rápido. Dobra esquinas até te perderem de vista, e depois esconde-te. Enquanto te perseguem, a saída não abre, exceto nas fugas em que a corrida começa logo.</p>" +
      "<h4>O botão</h4><p>Aparece quando há alguma coisa para fazer (um toque rápido no ecrã, ou a barra de espaços, faz o mesmo): esconder num <b>armário</b> ou no <b>carro da roupa</b>, tirar um <b>café</b> para chamar atenções, desligar as <b>câmaras</b> no quadro, apagar a <b>luz</b>.</p>" +
      "<h4>Chão molhado</h4><p>A Dona Amélia da limpeza não faz queixa de ninguém e o carro dela tapa-te. No chão que deixa molhado tu escorregas, mas quem vier a correr atrás de ti cai.</p>" +
      "<h4>A segunda noite</h4><p>Os <b>brinquedos</b> apitam se os pisares. Quem <b>dorme</b> não vê, mas acorda com barulho ou se passares mesmo encostado. O <b>elevador</b> despista quem te segue, só que faz «plim» ao chegar. De <b>bata branca</b> passas por médico, desde que andes devagar e não te chegues muito; os médicos a sério é que não se deixam enganar.</p>" +
      "<h4>A Fuga do dia</h4><p>Todos os dias há uma fuga nova, a <b>mesma para toda a gente</b>. Repete-se as vezes que quiseres e conta a melhor: o tempo que levaste, mais 15 segundos por cada estrela que faltar. Com o ranking online ligado, vês em que lugar ficaste entre os teus amigos. À segunda-feira é mais curta; ao fim de semana, mais comprida.</p>" +
      "<h4>Estrelas</h4><p>Uma por saíres, outra por levares o <b>pastel de nata</b> e outra se ninguém der por ti (nas perseguições, se saíres a tempo). Se um nível não estiver a sair, ao fim de quatro tentativas podes passar à frente.</p>",
    mount, unmount, save() { if (jogo) jogo.pausa(); }, jogo: () => jogo
  });
})();
