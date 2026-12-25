/* Fuga do dia: todos os dias uma fuga nova, a mesma para toda a gente. O mapa junta salas já desenhadas (em baixo), sorteadas pela data, com quem lá está de serviço.
   Nem todas as misturas têm graça ou saída: scripts/fuga-dias.mjs joga cada noite com o jogador automático dos testes e só guarda as que se fazem com as três estrelas
   (js/data/fuga-dias.js, a lista que diz que sorteio vale em cada dia e o tempo a bater). Mudar aqui seja o que for obriga a correr esse script outra vez. */
(function (G) {
  "use strict";
  const L = G.SalaLogica, F = L.fuga, POR_ESTRELA = 15000, LOTE = 600000, MAX = 60 * 180; /* cada estrela que falta vale 15 s; online contam-se fugas até três minutos */
  /* As letras são as de js/logic/fuga.js, mais ? (sítio para o pastel, o cartão ou a bata). As maiúsculas são sítios, só com sentido dentro da sala. turnos: quem pode estar de serviço; sai um. */
  const seg = "seguranca", med = "medico", lp = "limpeza";
  const PARTIDA = [
    { m: ["#.............#", "#.bbb..o..bbb.#", "#.............#", "#.bbb..@..bbb.#", "#?...........p#"] },
    { m: ["#.............#", "#..cc.....cc..#", "#......o......#", "#?r....@.....p#"] },
    { m: ["#......#......#", "#..o...+...o..#", "#......#......#", "#.mm...#...@..#", "#?.....#...p..#"] },
    { m: ["#p...........p#", "#...mm...mm...#", "#.....@..o...?#", "#.............#"] },
    { m: ["#.............#", "#.a#..o..#....#", "#..#.....+..?.#", "#..#..@..#....#"] }
  ];
  const SALAS = [
    { nome: "enfermaria", m: ["#.A.........B.#", "#..cc..o..cc..#", "#.............#", "#..cc.....cc..#", "#?D.........C.#"], turnos: [[{ rota: "A2B2" }], [{ tipo: med, rota: "A1B1C1D1" }], [{ rota: "B2A2" }, { tipo: seg, rota: "D", olha: 0, dorme: true }]] },
    { nome: "gabinetes", m: ["####.......####", "#..#...A...#..#", "#.?+.......+a.#", "#..#...o...#..#", "####.......####", "#..#...B...#..#", "#a.+.......+?.#", "#..#.......#..#"], turnos: [[{ rota: "A2B2" }], [{ tipo: seg, rota: "A", olha: 90, varre: 42, ritmo: .75 }], [{ tipo: med, rota: "B1A1" }]] },
    { nome: "receção", m: ["#.............#", "#....A...B....#", "#..ddddddddd..#", "#......o......#", "#.C.........D.#", "#?...........p#"], turnos: [[{ rota: "A1B1" }], [{ rota: "A", olha: 90, varre: 60 }], [{ tipo: med, rota: "C2D2" }], [{ rota: "B2A2" }, { rota: "D", olha: 180, dorme: true }]] },
    { nome: "espera", m: ["#.............#", "#.bbb..o..bbb.#", "#.A.........B.#", "#.bbb.....bbb.#", "#.............#", "#.bbb..C..bbb.#", "#............?#"], turnos: [[{ rota: "A2B2" }], [{ rota: "A1B1C1" }], [{ tipo: seg, rota: "C", olha: 270, varre: 65, ritmo: .7 }]] },
    { nome: "arquivo", m: ["#.A.........B.#", "#..#.#.#.#.#..#", "#..#.#.#.#.#..#", "#......o......#", "#.D.........C.#", "#..#.#.#.#.#..#", "#?.#.#.#.#.#..#", "#.............#"], turnos: [[{ tipo: seg, rota: "A1B1C1D1" }], [{ rota: "A2B2" }, { rota: "C2D2" }], [{ tipo: med, rota: "D1C1B1A1" }]] },
    { nome: "consultas", m: ["#....#...#....#", "#.?..+.A.+..a.#", "#.mm.#.o.#.mm.#", "#....#.B.#....#", "#..C.#...#....#"], turnos: [[{ rota: "A3B3" }], [{ tipo: seg, rota: "A", olha: 90, varre: 35 }], [{ tipo: med, rota: "B2A1" }, { rota: "C", olha: 270, dorme: true }]] },
    { nome: "lavandaria", m: ["#.............#", "#.A....o....B.#", "#..mm.....mm..#", "#.............#", "#.r...C.....?.#", "#.............#"], turnos: [[{ rota: "A1B1" }], [{ tipo: seg, rota: "C", olha: 180, varre: 70, ritmo: .7 }], [{ tipo: seg, rota: "B2A2" }]] },
    { nome: "cafetaria", cafe: 12, dica: "A máquina de café ouve-se em metade do piso. Dá jeito.", m: ["#......#......#", "#..B...+...v..#", "#..mm..#......#", "#..o...####+###", "#.............#", "#.mm..mm..mm..#", "#......A.....?#"], turnos: [[{ tipo: seg, rota: "A", olha: 270, varre: 60 }], [{ rota: "B2A2" }], [{ tipo: seg, rota: "B", olha: 90, varre: 45 }]] },
    { nome: "vigilância", camaras: 14, dica: "O quadro elétrico desliga as câmaras por uns segundos.", m: ["#C.....%.....D#", "#......%......#", "#..mm..%..mm..#", "#......%......#", "#..o...#...o..#", "#.A.........Bq#", "#............?#"], cam: [{ em: "C", olha: 50, varre: 35 }, { em: "D", olha: 130, varre: 35 }], turnos: [[{ tipo: med, rota: "A2B2" }], [{ tipo: seg, rota: "A", olha: 0, dorme: true }], []] },
    { nome: "raio X", escuro: .08, dica: "O interruptor apaga os candeeiros. No escuro veem muito menos.", m: ["#.............#", "#.A....O....B.#", "#..cc..#..cc..#", "#......#......#", "#..O...+...O..#", "#......#...i.?#"], turnos: [[{ rota: "A1B1" }], [{ tipo: seg, rota: "A2B2" }], [{ tipo: med, rota: "B1A1" }]] },
    { nome: "corredor molhado", dica: "O carro da Dona Amélia tapa-te. O chão que ela deixa escorrega.", m: ["###.........###", "###...S.....###", "###.A.......###", "###b...o...b###", "###.........###", "###b.......b###", "###.......B.###", "###........?###"], turnos: [[{ tipo: lp, rota: "A1B1" }, { tipo: seg, rota: "S", olha: 90, varre: 42, ritmo: .7 }], [{ tipo: lp, rota: "B2A1" }, { rota: "S", olha: 90, varre: 55 }]] },
    { nome: "ludoteca", dica: "Os brinquedos apitam se os pisares. Olha para onde pões os pés.", m: ["#..t...o...t..#", "#.t..t..t..t..#", "#A..t..t..t..B#", "#.mm..t...mm..#", "#..t.....t..t.#", "#?..t..t..t...#"], turnos: [[{ rota: "A3B3" }], [{ rota: "B1A1" }], [{ tipo: seg, rota: "A", olha: 0, varre: 30 }]] },
    { nome: "secretaria", m: ["#....#........#", "#.A..+...B....#", "#....#..mm.mm.#", "####+#........#", "#....#..o.....#", "#.?..+....C...#", "#....#......a.#"], turnos: [[{ rota: "A2B2" }], [{ tipo: seg, rota: "B2C2" }], [{ tipo: med, rota: "C1B1" }, { rota: "A", olha: 0, dorme: true }]] },
    { nome: "camarata", dica: "Quem dorme acorda com passos a correr. E com encontrões.", m: ["#.............#", "#.cc.S.o..cc..#", "#.............#", "#.cc....T.cc..#", "#......o......#", "#?..........a.#"], turnos: [[{ tipo: seg, rota: "S", olha: 90, dorme: true }, { rota: "T", olha: 270, dorme: true }], [{ tipo: med, rota: "S", olha: 90, dorme: true }, { tipo: seg, rota: "T", olha: 270, varre: 70, ritmo: .6 }]] },
    { nome: "galeria", m: ["#.............#", "#.A.........B.#", "#.............#", "#%%%%%...%%%%%#", "#......o......#", "#.p.........p.#", "#?..........C.#"], turnos: [[{ rota: "A2B2" }], [{ tipo: seg, rota: "A", olha: 0, varre: 60, ritmo: .7 }], [{ tipo: med, rota: "C1A1" }]] },
    { nome: "farmácia", m: ["#.............#", "#.#.#.A.#.#...#", "#.#.#...#.#.?.#", "#.....o.......#", "#.#.#...#.#...#", "#.#.#.B.#.#...#", "#............C#"], turnos: [[{ rota: "A2B2" }], [{ tipo: seg, rota: "C", olha: 180, varre: 50 }], [{ tipo: med, rota: "A1B1C1" }]] }
  ];
  const SAIDA = [
    { m: ["######E########", "#......o......#", "#.A.........B.#", "#.............#", "#..p..pp...p..#", "#.............#"], turnos: [[{ rota: "A2B2" }], [{ tipo: seg, rota: "B1A1" }], [{ tipo: med, rota: "A1B1" }]] },
    { m: ["#######E#######", "#.A.........B.#", "#....p...p....#", "#ddddd...ddddd#", "#......o......#", "#.............#"], turnos: [[{ rota: "A1B1" }], [{ tipo: med, rota: "A2B2" }], [{ tipo: seg, rota: "A", olha: 0, varre: 40, ritmo: .7 }]] },
    { m: ["###########E###", "#.....o.......#", "#.A.........B.#", "#.............#"], turnos: [[{ rota: "A2B2" }], [{ tipo: seg, rota: "A", olha: 0, varre: 70 }], [{ tipo: med, rota: "B2A2" }]] },
    { m: ["#E#############", "#.......o.....#", "#.....A.......#", "#.ddddddddd...#", "#.......B.....#", "#.............#"], turnos: [[{ rota: "A", olha: 90, varre: 65 }], [{ rota: "B", olha: 180, varre: 55, ritmo: .7 }], [{ tipo: seg, rota: "A2B2" }]] },
    { m: ["#######E#######", "%......o......%", "%...A.....B...%", "%.............%", "%..pp.....pp..%", "%.............%"], turnos: [[{ tipo: seg, rota: "A", olha: 90, varre: 40 }, { rota: "B", olha: 90, varre: 40, ritmo: 1 }], [{ tipo: seg, rota: "A1B1" }]] }
  ];
  const TEMAS = ["sala", "consultas", "cafe", "corredor", "vigia", "lavandaria", "raiox", "arquivo", "entrada", "pediatria"], CICLO = 1463, INICIO = Date.UTC(2026, 11, 21); /* uma segunda-feira; 1463 é múltiplo de sete, e o domingo nunca calha a uma noite fácil */
  const espelha = s => { const r = { ...s, m: s.m.map(l => [...l].reverse().join("")) }, vira = g => g.olha == null ? g : { ...g, olha: 180 - g.olha }; if (s.turnos) r.turnos = s.turnos.map(t => t.map(vira)); if (s.cam) r.cam = s.cam.map(vira); return r; };
  const livre = c => c !== undefined && !"#%avqbdcpmu".includes(c);

  /* A noite número n (0 a CICLO − 1), sorteio s: um nível como os de js/data/fuga-niveis.js. */
  function monta(n, s) {
    const rnd = L.rng("fuga-do-dia:" + n + ":" + s), um = a => a[rnd() * a.length | 0], sorte = p => rnd() < p, dia = n % 7, quantas = dia < 2 ? 1 : dia < 5 ? 2 : 3;
    const meio = L.shuffle(SALAS.slice(), rnd).slice(0, quantas), partes = [um(SAIDA), ...meio, um(PARTIDA)].map(p => sorte(.5) ? espelha(p) : p), cartao = sorte(.3), elevador = !cartao && sorte(dia < 2 ? .1 : .22) ? 1 + (rnd() * quantas | 0) : 0;
    const mapa = [], gente = [], camaras = [], N = { nome: "", tema: um(TEMAS), mapa, gente, camaras }, dicas = [], letras = [..."ABCDFGHIJKLMNPQRSTUVWXYZ"], w = 15; let porta = null;
    partes.forEach((p, i) => {
      /* As maiúsculas passam a ser do mapa inteiro, e quem está de serviço vem com elas; uns andam um nada mais depressa do que outros. */
      const nomes = {}, m = p.m.map(l => l.replace(/[A-Z]/g, c => c === "O" || c === "E" ? c : nomes[c] || (nomes[c] = letras.shift()))), troca = r => r.replace(/[A-Z]/g, c => nomes[c]);
      if (i) {
        /* A parede entre duas salas: portas, um vão, ou nada. */
        const cima = mapa[mapa.length - 1], ha = [...cima].map((c, x) => livre(c) && livre(m[0][x])), sitios = ha.map((v, x) => v ? x : -1).filter(x => x > 0), l = Array(w).fill("#");
        if (i === elevador) { const a = um(sitios), b = um(sitios), k = mapa.length - 1; mapa[k] = mapa[k].slice(0, a) + "u" + mapa[k].slice(a + 1); m[0] = m[0].slice(0, b) + "u" + m[0].slice(b + 1); mapa.push(l.join("")); dicas.push("O elevador leva-te ao outro lado, mas ao chegar faz «plim»."); }
        else if (i === 1 && cartao) { l[porta = um(sitios)] = "x"; dicas.push("A porta vermelha só abre com o cartão, e alguém o deixou por aí."); }
        else if (sorte(.4)) { const a = um(sitios), n = 3 + (rnd() * 3 | 0); for (let x = a; x < a + n && ha[x]; x++) l[x] = "."; for (let x = a - 1; x > a - n && ha[x] && l.filter(c => c === ".").length < 3; x--) l[x] = "."; }
        else { const a = um(sitios), longe = sitios.filter(x => Math.abs(x - a) > 3); l[a] = "+"; if (longe.length && sorte(.6)) l[um(longe)] = "+"; }
        if (sorte(.12)) l.forEach((c, x) => { if (c === "#" && x && x < w - 1 && ha[x]) l[x] = "%"; }); mapa.push(l.join(""));
      }
      mapa.push(...m); if (p.turnos) for (const g of um(p.turnos)) { const v = F.TIPOS[g.tipo || "enfermagem"], q = { ...g, rota: troca(g.rota) }; if (v) q.muda = { ronda: Math.round(v.ronda * (90 + (rnd() * 26 | 0))) / 100 }; gente.push(q); }
      for (const c of p.cam || []) camaras.push({ ...c, em: nomes[c.em] }); if (p.cafe) N.cafe = p.cafe; if (p.camaras) N.semCamaras = p.camaras; if (p.escuro) N.ambiente = p.escuro; if (p.dica) dicas.push(p.dica);
    });
    /* O pastel, o cartão e, às vezes, uma bata: cada um num dos sítios marcados. */
    const marcas = []; mapa.forEach((l, z) => [...l].forEach((c, x) => { if (c === "?") marcas.push([x, z]); })); L.shuffle(marcas, rnd); const inicio = mapa.length - partes[partes.length - 1].m.length; marcas.sort((a, b) => (a[1] < inicio) - (b[1] < inicio)); /* a sala da partida fica para último: um pastel ali ao pé não dava trabalho nenhum */
    const bata = sorte(.15), poe = (c, perto) => { const q = perto ? marcas.shift() : marcas.pop(); if (q) mapa[q[1]] = mapa[q[1]].slice(0, q[0]) + c + mapa[q[1]].slice(q[0] + 1); };
    poe("*"); if (cartao) poe("k"); if (bata && marcas.length) { poe("j", true); dicas.push("Há uma bata branca por aí: com ela, só os médicos desconfiam."); } for (let z = 0; z < mapa.length; z++) mapa[z] = mapa[z].replace(/\?/g, "."); mapa.push("#".repeat(w));
    if (!N.ambiente && sorte(.12)) { N.ambiente = .06; N.tema = "apagao"; dicas.unshift("Hoje faltou a luz. No escuro veem muito menos, e tu também."); }
    const t = meio.map(p => p.nome); N.nome = (t.length < 2 ? t[0] : t.slice(0, -1).join(", ") + " e " + t[t.length - 1]).replace(/^./, c => c.toUpperCase()); N.dica = dicas[0] || "A mesma fuga para toda a gente, só hoje. Quem sai mais depressa?"; return N;
  }
  const numero = ds => { const [a, m, d] = ds.split("-").map(Number); return ((Math.round((Date.UTC(a, m - 1, d) - INICIO) / 864e5) % CICLO) + CICLO) % CICLO; };
  /* A fuga de uma data (AAAA-MM-DD). casa: o tempo a bater, do jogador automático. */
  function doDia(ds) { const n = numero(ds), q = G.SALA_FUGA_DIAS.slice(n * 3, n * 3 + 3), N = monta(n, parseInt(q[0], 36)); N.id = "dia"; N.dia = ds; N.casa = parseInt(q.slice(1), 36) * 100; return N; }

  /* ---------- Repetir ----------
     Cada passo são dois caracteres: o comando arredondado a uma grelha de 45 por 45 e o botão. Quem joga já anda com o comando arredondado, para o servidor chegar ao mesmo sítio. */
  const AB = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_", K = 22, le = c => AB.indexOf(c);
  function escreve(k) {
    const f = Math.sqrt(k.x * k.x + k.z * k.z), v = f > 1 ? 1 / f : 1; let x = Math.round(k.x * v * K), z = Math.round(k.z * v * K); if (f <= F.LIMIAR && x * x + z * z > F.LIMIAR * F.LIMIAR * K * K) { x = Math.trunc(k.x * K); z = Math.trunc(k.z * K); } /* arredondar nunca faz correr quem ia a andar */
    const n = ((x + K) * 45 + z + K) * 2 + (k.acao ? 1 : 0); return AB[n >> 6] + AB[n & 63];
  }
  function comando(log, i) { const a = le(log[i]), b = le(log[i + 1]), n = a * 64 + b; if (a < 0 || b < 0 || n >= 4050) return null; const q = n >> 1; return { x: ((q / 45 | 0) - K) / K, z: (q % 45 - K) / K, acao: !!(n & 1) }; }
  const pontos = S => { const e = F.estrelas(S), ms = Math.round(S.t * 1000), falta = 3 - e.filter(Boolean).length; return { ms, e: e.map(Number), total: ms + falta * POR_ESTRELA }; };
  function repetir({ dia, log }) {
    if (typeof log !== "string" || !log || log.length % 2 || log.length > MAX * 2) return { erro: "log" };
    const S = F.nova(doDia(dia)); for (let i = 0; i < log.length; i += 2) { if (S.fim) return { erro: "log" }; const k = comando(log, i); if (!k) return { erro: "log" }; F.passo(S, k); } return S.fim === "fugiu" ? pontos(S) : { erro: "por acabar" };
  }
  L.fugaDia = { monta, numero, doDia, escreve, comando, pontos, repetir, CICLO, LOTE, MAX, POR_ESTRELA, SALAS, PARTIDA, SAIDA };
})(typeof globalThis !== "undefined" ? globalThis : self);
