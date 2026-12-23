/* Sala de Espera — Sueca sem ecrã: baralho, regras, contas e quem joga pelos outros três.
   Lugares: 0 és tu, 1 está à tua direita, 2 é a tua parceira, 3 está à tua esquerda; a vez passa para a direita.
   Cartas: naipe e valor, "E7" = sete de espadas (E espadas, O ouros, P paus, C copas; Q dama, J valete, K rei).
   O estado de uma mão é só dados simples, para se poder guardar a meio. */
(function (G) {
  "use strict";
  const L = G.SalaLogica;
  const NAIPES = ["E", "O", "P", "C"], ORDEM = ["2", "3", "4", "5", "6", "Q", "J", "K", "7", "A"], PONTOS = { A: 11, 7: 10, K: 4, J: 3, Q: 2 };
  const pts = c => PONTOS[c[1]] || 0, forca = c => ORDEM.indexOf(c[1]), equipa = p => p % 2;
  const soma = l => l.reduce((s, c) => s + pts(c), 0);
  const baralho = () => NAIPES.flatMap(n => ORDEM.map(v => n + v));
  function baralha(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
  /* Dez cartas a cada um, a começar à direita de quem dá; a última é o trunfo e fica com quem deu. */
  function dar(quemDa, r) {
    const b = baralha(baralho(), r || Math.random), maos = [[], [], [], []];
    b.forEach((c, i) => maos[(quemDa + 1 + (i / 10 | 0)) % 4].push(c));
    const carta = maos[quemDa][9];
    return { maos, carta, trunfo: carta[0], quemDa, vaza: [], abre: (quemDa + 1) % 4, pontos: [0, 0], vazas: [0, 0], saidas: [], falta: ["", "", "", ""] };
  }
  const vez = j => (j.abre + j.vaza.length) % 4;
  /* É obrigatório assistir; quem não tem o naipe joga o que quiser. */
  function legais(mao, vaza) { if (!vaza.length) return mao.slice(); const s = mao.filter(c => c[0] === vaza[0][0]); return s.length ? s : mao.slice(); }
  /* Posição, dentro da vaza, da carta que está a ganhar. */
  function ganha(vaza, tr) { let m = 0; for (let i = 1; i < vaza.length; i++) { const a = vaza[m], b = vaza[i]; if (b[0] === a[0] ? forca(b) > forca(a) : b[0] === tr) m = i; } return m; }
  /* Tira a carta da mão. Numa mesa com amigos, as cartas dos outros são "?" até serem jogadas. */
  function tira(mao, c) { const i = mao.indexOf(c); mao.splice(i < 0 ? mao.indexOf("?") : i, 1); }
  /* Joga a carta de quem tem a vez. Se fechar a vaza, devolve quem a levou e quantos pontos tinha. */
  function joga(j, c) {
    const p = vez(j); tira(j.maos[p], c);
    if (j.vaza.length && c[0] !== j.vaza[0][0] && !j.falta[p].includes(j.vaza[0][0])) j.falta[p] += j.vaza[0][0];
    j.vaza.push(c); j.saidas.push(c);
    if (j.vaza.length < 4) return null;
    const quem = (j.abre + ganha(j.vaza, j.trunfo)) % 4, pontos = soma(j.vaza);
    j.pontos[equipa(quem)] += pontos; j.vazas[equipa(quem)]++; j.abre = quem; j.vaza = [];
    return { quem, pontos };
  }
  /* Jogos ganhos numa mão: mais de 60 pontos, um; mais de 90, dois; as vazas todas, quatro. 60 a 60, nenhum. */
  const valor = (pontos, vazas) => vazas === 10 ? 4 : pontos > 90 ? 2 : pontos > 60 ? 1 : 0;

  /* ---------- Os outros jogadores ---------- */
  /* Jogada rápida e sensata, para as simulações. */
  function simples(j, r) {
    const p = vez(j), l = legais(j.maos[p], j.vaza), tr = j.trunfo; if (l.length === 1) return l[0];
    const custo = c => pts(c) * 10 + forca(c) + (c[0] === tr ? 45 : 0), barata = a => a.reduce((x, c) => custo(c) < custo(x) ? c : x), gorda = a => a.reduce((x, c) => pts(c) > pts(x) ? c : x);
    if (!j.vaza.length) { const as = l.filter(c => c[1] === "A" && c[0] !== tr); return as.length && r() < .7 ? as[0] : barata(l); }
    const m = ganha(j.vaza, tr), nosso = equipa((j.abre + m) % 4) === equipa(p), ultimo = j.vaza.length === 3, faz = l.filter(c => ganha([...j.vaza, c], tr) === j.vaza.length);
    if (nosso && (ultimo || j.vaza[m][1] === "A" || j.vaza[m][0] === tr)) { const s = l.filter(c => c[0] !== tr); return s.length ? gorda(s) : barata(l); }
    if (!nosso && faz.length) {
      const mesa = soma(j.vaza), semTrunfo = faz.filter(c => c[0] !== tr);
      if (semTrunfo.length) return ultimo ? gorda(semTrunfo) : semTrunfo.reduce((x, c) => forca(c) > forca(x) ? c : x);
      if (mesa >= 4 || ultimo && mesa > 0) return barata(faz);
    }
    return barata(l);
  }
  /* Distribui as cartas por ver de uma maneira possível. Só usa o que um jogador saberia: a sua mão, o que já
     saiu, quem não assistiu a que naipe e a carta do trunfo, que se viu. Nunca espreita as mãos dos outros. */
  function imagina(j, p, r) {
    const minha = j.maos[p], vistas = new Set([...minha, ...j.saidas]), fora = baralho().filter(c => !vistas.has(c)), n = j.maos.map(m => m.length);
    const cabe = c => [0, 1, 2, 3].filter(q => q !== p && !j.falta[q].includes(c[0])).length;
    for (let k = 0; k < 40; k++) {
      const m = [[], [], [], []]; m[p] = minha.slice(); let ok = true;
      const resto = baralha(fora.slice(), r).sort((a, b) => cabe(a) - cabe(b));
      if (p !== j.quemDa && resto.includes(j.carta)) { m[j.quemDa].push(j.carta); resto.splice(resto.indexOf(j.carta), 1); }
      for (const c of resto) {
        const s = [0, 1, 2, 3].filter(q => q !== p && m[q].length < n[q] && (k > 30 || !j.falta[q].includes(c[0]))); if (!s.length) { ok = false; break; }
        let x = r() * s.reduce((a, q) => a + n[q] - m[q].length, 0), q = s[0]; for (q of s) { x -= n[q] - m[q].length; if (x < 0) break; }
        m[q].push(c);
      }
      if (ok) return m;
    }
    return null;
  }
  /* Experimenta cada carta em muitas distribuições possíveis e escolhe a que, em média, rende mais pontos. */
  function pensa(j, vezes, rnd) {
    const r = rnd || Math.random, p = vez(j), l = legais(j.maos[p], j.vaza); if (l.length === 1) return l[0];
    const total = l.map(() => 0);
    for (let k = 0; k < (vezes || 90); k++) {
      const m = imagina(j, p, r); if (!m) continue;
      l.forEach((c, i) => {
        const s = { maos: m.map(x => x.slice()), trunfo: j.trunfo, vaza: j.vaza.slice(), abre: j.abre, pontos: j.pontos.slice(), vazas: [0, 0], saidas: [], falta: ["", "", "", ""] };
        joga(s, c); while (s.maos.some(x => x.length)) joga(s, simples(s, r));
        const x = s.pontos[equipa(p)]; total[i] += x + (x > 60 ? 25 : 0) - (c[0] === j.trunfo ? 1 : 0);
      });
    }
    return l[total.indexOf(Math.max(...total))];
  }
  /* Um estado guardado só serve se as 40 cartas lá estiverem, uma vez cada. */
  function valida(j) {
    if (!j || !Array.isArray(j.maos) || j.maos.length !== 4 || !Array.isArray(j.saidas) || !Array.isArray(j.vaza) || !Array.isArray(j.falta) || !NAIPES.includes(j.trunfo)) return false;
    const t = new Set([...j.maos.flat(), ...j.saidas]); return t.size === 40 && baralho().every(c => t.has(c)) && j.pontos[0] + j.pontos[1] + soma(j.vaza) === soma(j.saidas);
  }
  L.sueca = { tira, baralha, soma, NAIPES, ORDEM, pts, forca, equipa, baralho, dar, vez, legais, ganha, joga, valor, simples, pensa, valida };
})(typeof globalThis !== "undefined" ? globalThis : self);
