/* Sala de Espera — Bólide, as corridas sem ecrã: a grelha, os adversários, as ultrapassagens, os toques, o cone de ar e a classificação.
   Todos os carros são iguais ao de quem joga e andam com a física de bolide.js: não há carros mais rápidos, há quem trave mais tarde e curve mais depressa.
   Como lá, só há somas, produtos, divisões e raízes, e a sorte sai de uma conta: a mesma semente e os mesmos comandos dão sempre a mesma corrida.
   Nas corridas com amigos, cada aparelho guia o carro de quem lá joga e o servidor os do computador; os outros chegam pela rede (k.longe) e andam aqui com o último comando que se
   soube deles. Assim, a corrida é a mesma para todos, e é este o código que corre em todo o lado. O que vai pela rede está em js/logic/rede.js. */
(function (raiz) {
  "use strict";
  const LG = raiz.SalaLogica, B = LG.bolide, { DT } = B, lim = (v, a, b) => v < a ? a : v > b ? b : v, mist = (a, b, t) => a + (b - a) * t;

  /* ---------- Níveis e adversários ----------
     mao: de quanto da aderência do carro se servem nas curvas e nas travagens, o pior e o melhor da grelha; erra: quantas vezes falham uma curva; garra: quanto arriscam
     a passar; tapa: se defendem o lugar; larga: quanto demoram a reagir às luzes (s); espera: quanto abrandam os que vão muito à frente de quem joga, e aceleram os que ficam muito para trás. */
  const NIVEIS = [
    { id: "facil", nome: "Fácil", mao: [.385, .465], erra: .07, garra: .35, tapa: 0, larga: [.4, .8], espera: .06 },
    { id: "medio", nome: "Médio", mao: [.53, .615], erra: .05, garra: .6, tapa: 0, larga: [.3, .6], espera: .035 },
    { id: "dificil", nome: "Difícil", mao: [.655, .745], erra: .035, garra: .85, tapa: .5, larga: [.2, .45], espera: .015 },
    { id: "extremo", nome: "Extremo", mao: [.77, .85], erra: .022, garra: 1, tapa: 1, larga: [.15, .3], espera: 0 }
  ];
  /* Por ordem de chamada: com menos carros na pista, correm os primeiros. jeito: de 0 a 1, o melhor e o pior dos nove; curto: o que se escreve por cima do carro. */
  const RIVAIS = [
    { id: "maximo", nome: "Máximo Estapeno", curto: "Estapeno", jeito: 1, garra: 1 },
    { id: "valter", nome: "Valter Botas", curto: "Botas", jeito: .86, garra: .6 },
    { id: "luis", nome: "Luís Hamiltão", curto: "Hamiltão", jeito: .93, garra: .85 },
    { id: "lanca", nome: "Lança Passeio", curto: "Passeio", jeito: 0, garra: .7 },
    { id: "carlos", nome: "Carlos do Clero", curto: "do Clero", jeito: .78, garra: .75 },
    { id: "fernando", nome: "Fernando Afonso", curto: "Afonso", jeito: .62, garra: 1 },
    { id: "jorge", nome: "Jorge Russo", curto: "Russo", jeito: .5, garra: .7 },
    { id: "oscar", nome: "Óscar Pastor", curto: "Pastor", jeito: .7, garra: .5 },
    { id: "felix", nome: "Félix da Encosta", curto: "da Encosta", jeito: .28, garra: .8 }
  ];
  const ACELERA = B.codigo(B.comando(0, 1, 0)), MAX = RIVAIS.length + 1, LUGAR = 8, COMP = 5.3, LARG = 2; /* carros na pista, metros entre lugares da grelha, e o tamanho de um carro para os toques */

  /* ---------- A que velocidade se pode ir ----------
     Para cada nível, quanto se anda em cada sítio pela trajetória ideal e ao lado dela (a tantos metros, sem sair da pista), com a aderência do pior e a do melhor.
     Quem vai a passar por dentro trava mais cedo e curva mais devagar, como a sério. Nas retas vão todos a fundo. */
  const AFASTA = [-5, -2.5, 0, 2.5, 5], BEIRA = 1.05, feitos = new Map();
  /* A trajetória ideal chegada para o lado: onde a pista acaba, vai pela beira, e as quinas que isso faz limam-se. */
  function ao_lado(P, m) {
    if (!m) return P.linha; const n = P.n, V = 10; let a = Float64Array.from(P.linha, (q, i) => lim(q + m, BEIRA - P.meia[i], P.meia[i] - BEIRA));
    for (let r = 0; r < 2; r++) { const b = new Float64Array(n); let t = 0; for (let j = -V; j <= V; j++) t += a[(j + n) % n]; for (let i = 0; i < n; i++) { b[i] = t / (2 * V + 1); t += a[(i + V + 1) % n] - a[(i - V + n) % n]; } a = b; } return a;
  }
  function perfil(P, li, g) {
    const n = P.n, S = 4, gt = .5 + .5 * g, /* a travar arriscam mais do que a curvar: senão, quem vem atrás dava-lhes sempre por trás */ x = new Float64Array(n), z = new Float64Array(n), k = new Float64Array(n), dl = new Float64Array(n), vi = new Float32Array(n), v2 = new Float64Array(n);
    for (let i = 0; i < n; i++) { x[i] = P.x[i] - P.tz[i] * li[i]; z[i] = P.z[i] + P.tx[i] * li[i]; }
    for (let i = 0; i < n; i++) {
      const a = (i + n - S) % n, b = (i + S) % n, q = (i + 1) % n, x1 = x[i] - x[a], z1 = z[i] - z[a], x2 = x[b] - x[i], z2 = z[b] - z[i], x3 = x[b] - x[a], z3 = z[b] - z[a], ex = x[q] - x[i], ez = z[q] - z[i];
      k[i] = Math.abs(2 * (x1 * z2 - z1 * x2) / Math.sqrt((x1 * x1 + z1 * z1) * (x2 * x2 + z2 * z2) * (x3 * x3 + z3 * z3))); dl[i] = Math.sqrt(ex * ex + ez * ez);
      let v = 92; for (let r = 0; r < 6; r++) v = Math.min(92, Math.sqrt(B.LADO(v) * B.peso(P.lomba[i], v) * .97 * g / Math.max(1e-4, k[i]))); v2[i] = v;
    }
    for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) { const v = v2[(i + 1) % n], p = B.peso(P.lomba[i], v), c = lim(k[i] * v * v / (B.LADO(v) * p * g), 0, 1); v2[i] = Math.min(v2[i], Math.sqrt(v * v + 2 * dl[i] * (B.TRAVA(v) * p * .95 * gt * Math.sqrt(Math.max(.04, 1 - c * c)) + B.ARRASTO * v * v + 9.8 * P.sobe[i]))); }
    for (let i = 0; i < n; i++) vi[i] = v2[i] > 91 ? 99 : v2[i]; return vi;
  }
  function perfis(P, N) {
    const id = P.id + ":" + N.id; let r = feitos.get(id); if (r) return r; const l = AFASTA.map(m => ao_lado(P, m));
    r = N.mao.map(g => l.map(q => perfil(P, q, g))); feitos.set(id, r); return r;
  }

  /* Em cada sítio, a velocidade da parte mais lenta que aí vem, até onde já é preciso ir a pensar nela. */
  function lento(P, N) { const n = P.n, a = perfis(P, N)[0][2], w = Math.round(100 / N.mao[0] / P.ds), o = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 99; for (let j = 0; j < w; j += 2) { const q = a[(i + j) % n]; if (q < m) m = q; } o[i] = m; } return o; }

  /* ---------- Uma corrida ----------
     o: { nivel, voltas, carros (2 a 10), lugar (o de quem joga na grelha, a contar de 1), semente, eu: false para correrem só adversários }
     grelha: os ids de todos ("eu" é quem joga) pela ordem em que partem, quando já está decidida, como no campeonato (js/logic/campeonato.js); sem ela, a dos adversários sai à sorte.
     Com amigos: { gente: [{ id, nome, curto }] pela ordem em que partem, juntos, a partir de lugar; rivais: os ids dos adversários; meu: o id de quem joga neste aparelho (no servidor, nenhum) } */
  const sorte = R => { R.sem = R.sem * 16807 % 2147483647; return R.sem / 2147483647; };
  function nova(o) {
    const P = B.ideal(), N = NIVEIS.find(q => q.id === o.nivel) || NIVEIS[1], n = lim(Math.round(o.carros) || MAX, 2, MAX), gente = o.gente || (o.eu === false ? [] : [{ id: "eu", nome: o.nome || "Tu", curto: "Tu" }]), meu = o.gente ? o.meu : "eu", R = { P, N, voltas: Math.max(1, Math.round(o.voltas) || 3), t: 0, k: 0, fase: "grelha", vencedor: null, melhor: null, sem: lim(Math.round(o.semente) || 1, 1, 2147483646), perfis: perfis(P, N), lento: lento(P, N), carros: [], ordem: [], gente: [], eu: null, avisos: [] };
    for (let j = 0; j < 5; j++) sorte(R);
    const l = (o.rivais ? RIVAIS.filter(q => o.rivais.includes(q.id)) : RIVAIS.slice(0, n - gente.length)).map(q => ({ quem: q, mao: lim(q.jeito + (sorte(R) - .5) * .4, 0, 1), garra: q.garra * N.garra, tempo: q.jeito + (sorte(R) - .5) * 1.6 })); l.sort((a, b) => b.tempo - a.tempo); /* nem os dias nem a qualificação são sempre iguais: há quem ande depressa e parta de trás */
    l.splice(lim(Math.round(o.lugar) || 1, 1, l.length + 1) - 1, 0, ...gente.map(q => ({ gente: true, eu: q.id === meu, quem: q, mao: o.gente ? ((NIVEIS[0].mao[0] + NIVEIS[0].mao[1]) / 2 - N.mao[0]) / (N.mao[1] - N.mao[0]) : .5, garra: .5 }))); /* com amigos, o carro de quem se ausentou vai a passo de Fácil, seja qual for o nível: esconder a aplicação nunca é a melhor maneira de ganhar */
    if (o.grelha) l.sort((a, b) => o.grelha.indexOf(a.quem.id) - o.grelha.indexOf(b.quem.id));
    l.forEach((q, j) => {
      const s = P.grelha - 3.7 - LUGAR * j, c = B.novo(s, j % 2 ? -P.polo : P.polo, 0), i = c.i, resto = s - Math.round(s / P.ds) * P.ds; c.x += P.tx[i] * resto; c.z += P.tz[i] * resto; c.s += resto; c.dist += resto;
      const k = Object.assign(q, { n: j, c, g: mist(N.mao[0], N.mao[1], q.mao), hora: new Float32Array(P.n), vai: 0, vf: 0, forma: 0, tenta: -1, arrisca: 0, grelha: j + 1, pos: j + 1, prog: s, f: 0, desv: c.d - P.linha[i], mania: (sorte(R) - .5) * .7, reage: mist(N.larga[0], N.larga[1], sorte(R)), alvo: null, lado: 0, tA: 0, curva: -1, erro: 0, fora: 0, tapa: -1, preso: 0, imune: 0, toque: 0, ar: 0, feitas: 0, tVolta: 0, ultima: 0, melhor: 0, fim: 0 });
      if (q.eu) R.eu = k; if (q.gente) R.gente.push(k); R.carros.push(k); R.ordem.push(k);
    });
    return R;
  }
  const larga = R => { R.fase = "corre"; };

  /* Metros de a até b pelo caminho mais curto: positivo se b vai à frente. */
  const entre = (P, a, b) => { let d = b.s - a.s; if (d > P.L / 2) d -= P.L; else if (d < -P.L / 2) d += P.L; return d; };
  /* O mesmo, mas a sério quando estão perto: por dentro de um gancho, dez metros do eixo da pista são cinco para quem lá vai. */
  const perto = (P, a, b) => { const ds = entre(P, a, b); if (ds > 16 || ds < -16) return ds; const x = b.x - a.x, z = b.z - a.z, d = b.d - a.d, m = Math.sqrt(Math.max(0, x * x + z * z - d * d)); return ds < 0 ? -m : m; };
  /* A curva em que se está ou a que vem a seguir, e quantos metros faltam (negativo lá dentro). */
  function proxima(P, s) { let m = null, falta = 1e9; for (const q of P.curvas) { let f = q.a - s; if (f < q.a - q.b) f += P.L; if (f < falta) { falta = f; m = q; } } return [m, falta]; }

  /* ---------- A cabeça de um adversário ----------
     Segue a trajetória ideal a uma certa distância dela (desv). Primeiro decide o que quer fazer (ir atrás, sair para passar, tapar a porta), depois vê o que os outros lhe
     deixam fazer: ao lado, conta com o sítio onde cada um vai estar daqui a nada e não com aquele onde está; à frente, guarda o tempo de que precisa para a curva mais lenta
     que aí vem. Numa curva não cabem todos: tem prioridade quem vai por dentro com o carro ao lado, e o outro levanta o pé. */
  const VIZ = [];
  function pensa(R, k) {
    const { P, N } = R, c = k.c, n = P.n, li = P.linha, i = c.i, v = c.v, a = B.frente(c), ma = P.meia[a] - BEIRA, idx = (i + Math.round(v * .05 / P.ds)) % n, decide = (R.k + k.n * 3) % 6 === 0, [curva, falta] = proxima(P, c.s), chega = falta < 20 + v * .7;
    let quer = k.mania, fr = null, frd = 1e9, atras = null, atd = 1e9, par = 0; VIZ.length = 0;
    for (const o of R.carros) {
      if (o === k || o.imune > 0) continue; const q = o.c, ds = perto(P, c, q); if (ds > 160 || ds < -45 || Math.abs(q.d) > P.meia[q.i] + 2.5) continue; o.ds = ds; VIZ.push(o); if (ds < COMP + 1 && ds > -COMP - 1) par++;
      if (ds > 1 && ds < frd && ds < 120 && (Math.abs(o.f - k.f) < LARG + .3 || Math.abs(o.f - k.desv) < LARG + .3)) { fr = o; frd = ds; } if (ds < 0 && -ds < atd) { atras = o; atd = -ds; }
    }

    /* falhar uma curva: alarga na saída e perde tempo. Com alguém colado atrás, falha-se mais. */
    if (k.curva !== curva.n && falta < 90) { k.curva = curva.n; if (falta > -20 && !par && sorte(R) < N.erra * (1.5 - k.quem.jeito) * (atras && atd < 8 + v * .5 ? 2.5 : 1)) { k.erro = 1.2 + sorte(R) * .8; k.fora = -curva.lado * (1.6 + sorte(R) * 1.6); } }
    if (k.erro > 0) { k.erro -= DT; quer += k.fora; }

    /* passar: vai no cone de ar de quem está à frente até ganhar velocidade, e só sai de trás dele se houver espaço e se conseguir pôr-se ao lado antes da curva */
    if (k.alvo) {
      const o = k.alvo, ds = perto(P, c, o.c), g = v - o.c.v; k.tA += DT;
      if (ds < -COMP - 1.5 - .04 * v || ds > 125 || k.tA > 9 || o.fim || k.erro > 0) k.alvo = null;
      else if (decide && ds > COMP + .3 && (!cabe(R, k, o, k.lado, chega) || g < -1 && ds > COMP + 3 || chega && k.arrisca <= 0 && ds - g * Math.max(0, falta) / Math.max(10, v) > 2.5) && !lentoDeMais(R, k, o)) k.alvo = null; else quer = o.f + k.lado * (LARG + (o.gente ? 1.2 : .9));
    }
    if (!k.alvo && fr && k.erro <= 0) {
      const folga = frd - COMP, g = v - fr.c.v, pode = lentoDeMais(R, k, fr) ? ritmo(R, k, i, 0) - fr.c.v : 0; if (frd < 60 && falta > 60 + v && v > 35) quer = fr.f;
      if (decide && k.toque <= 0 && (pode > (chega ? 8 : 4) && folga < 9 + Math.max(0, g) * 1.6 || !chega && folga < 3 + g * 1.4 && g * Math.min(2.6, .8 * falta / v) > folga + 3 - 2 * k.garra)) { /* fora do cone, o que se traz a mais gasta-se em 2 ou 3 segundos */
        let m = 0, mp = -4; for (const l of [-1, 1]) { const p = cabe(R, k, fr, l, chega); if (!p) continue; const q = p - Math.abs(fr.f + l * 2.5 - k.f) + (falta < 260 && falta > -10 && curva.lado * l > 0 ? 2.5 : 0); if (q > mp) { mp = q; m = l; } }
        if (m) { k.alvo = fr; k.lado = m; k.tA = 0; }
      } else if (k.toque <= 0 && k.tenta !== curva.n && falta > 0 && falta < 1.5 * v && folga < 10) { /* ou arrisca: trava mais tarde, por dentro */
        k.tenta = curva.n; if (sorte(R) < k.garra * .6 && cabe(R, k, fr, curva.lado, false)) { k.alvo = fr; k.lado = curva.lado; k.tA = 0; k.arrisca = 1.6; }
      }
    }
    /* tapar a porta: uma vez por reta, a quem vem colado, e paga-se com uma curva mais apertada */
    if (N.tapa && R.t > 20 && !k.alvo && atras && k.tapa !== curva.n && falta > 80 && falta < 320 && atd - COMP < 3 + v * .12 && atras.c.v > v - 1 && decide && sorte(R) < N.tapa * k.garra * .2) k.tapa = curva.n;
    if (k.tapa === curva.n && falta > 15 && !k.alvo && atd > COMP + 1) quer = curva.lado * (P.meia[a] - 2.6) - li[a];

    /* o caminho: aproxima-se do que quer sem guinar, dentro da pista, e deixa sempre espaço a quem está ao lado, ou vai estar */
    const ritmoL = lim(.055 * v, .3, 3.8), taxa = ritmoL * DT, larga = k.erro > 0 ? 1.8 : 0; let dmin = -ma - larga, dmax = ma + larga; k.desv += lim(quer - k.desv, -taxa, taxa);
    for (const o of VIZ) {
      const q = o.c, ds = o.ds, g = v - q.v; if (ds > COMP + 1 + (g > 0 ? g * .5 : 0) || ds < -COMP - 1 + (g < 0 ? g * .3 : 0)) continue; const r = k.f - o.f; if (ds > COMP - 1 && Math.abs(r) < 1) continue; /* mesmo à frente: segue-se, não se contorna */
      const dir = r > 0 || r === 0 && k.n % 2 > 0, fo = dir ? Math.max(o.f, o.vai) : Math.min(o.f, o.vai), fora = Math.abs(q.d) > P.meia[q.i], od = lim(li[a] + fo, fora ? -99 : -ma, fora ? 99 : ma);
      const lig = LARG + (o.gente ? .6 : .35); if (dir) dmin = Math.max(dmin, od + lig); else dmax = Math.min(dmax, od - lig);
    }
    const d = dmin > dmax ? (dmin + dmax) / 2 : lim(li[a] + k.desv, dmin, dmax), f1 = k.vai = d - li[a]; if (Math.abs(f1 - k.desv) > .6) k.desv += lim(f1 - k.desv, -taxa * 1.5, taxa * 1.5);

    /* a velocidade: fora da trajetória ideal anda-se menos */
    let vt = ritmo(R, k, idx, f1);
    /* quem vai muito à frente de quem joga abranda um nada, e quem fica muito para trás aperta: assim há sempre com quem correr. Com várias pessoas, conta a que vai mais perto. */
    const p = N.espera ? chegado(R, k) : null; if (p) { const g = (k.prog - p.prog) / Math.max(25, v); vt *= g > 2.5 ? 1 - N.espera * lim((g - 2.5) / 6, 0, 1) : g < -2.5 ? 1 + N.espera * .5 * lim((-g - 2.5) / 6, 0, 1) : 1; }
    /* entre adversários, quem perdeu o da frente por pouco vai atrás dele: a corrida não se desfaz em carros sozinhos */
    const f = R.ordem[k.pos - 2]; if (f && !f.gente && !f.fim) { const g = (f.prog - k.prog) / Math.max(25, v); if (g > .5 && g < 8) vt *= 1 + .022 * lim((g - .5) / 1.2, 0, 1); }
    if (k.arrisca > 0) { k.arrisca -= DT; if (k.alvo && k.alvo.ds > 0) vt *= 1.07; } if (k.erro > 0) vt *= .91; if (k.fim) vt *= 1 - .16 * lim((R.t - k.fim) / 8, 0, 1); /* depois da meta levanta o pé devagar: atrás ainda há quem corra */
    /* Os outros. Se nos próximos instantes não houver sítio para os dois, um tem de ficar atrás: quem não tem a prioridade guarda o tempo que na próxima curva lenta dá um
       carro de distância, nunca chega mais depressa do que consegue travar e, se já vai ao lado, deixa-se cair. */
    const vai = Math.abs(f1 - k.desv) > .3 ? f1 : quer, w = Math.round(v * .4 / P.ds); let aperta = 0, vl = 99;
    for (const o of VIZ) {
      const ds = o.ds; if (ds <= (curva.lado * (k.f - o.f) > 0 ? 2.5 : -2.5)) continue; const q = o.c, folga = ds - COMP, g = v - q.v, tt = g > .3 ? Math.max(0, folga) / g : 9, u = Math.min(1, tt / .35), an = Math.max(0, tt - .3) * ritmoL, m = LARG + (o.gente ? .5 : .25) - (ds < COMP ? .15 : 0);
      let r = Math.abs(mist(k.f, f1, u) + lim(vai - f1, -an, an) - mist(o.f, o.vai, u)); /* tt: quanto falta para lhe chegar; r: a que distância dele, de lado, lá se vai chegar */
      for (let j = 1; j < 4 && r >= m; j++) { const z = (i + w * j) % n, mz = P.meia[z] - BEIRA, l = li[z]; r = Math.min(r, Math.abs(lim(l + mist(k.f, f1, Math.min(1, j * 1.2)), -mz, mz) - lim(l + (o.gente ? regressa(o.vai, j * Math.max(1.4, Math.abs(o.vf) * .4)) : o.vai), -mz, mz))); }
      if (r >= m) continue;
      const at = Math.min(.6, (COMP + 1.3) / R.lento[i]) - atraso(R, o, c); if (at > aperta && ds > COMP) aperta = at;
      const vo = Math.max(0, q.v + Math.min(0, q.ax) * .2), e = folga - .8, reta = falta > 30 + 1.4 * v && q.ax > -6, vs = e > 0 ? Math.max(Math.sqrt(vo * vo + B.TRAVA(v) * k.g * e), reta ? vo + Math.sqrt(14 * e) : 0) : Math.max(0, vo + Math.max(-6, e * 1.5)); if (vs < vl) { vl = vs; if (ds < COMP + 1 && k.alvo && k.alvo.ds > 1) k.alvo = null; }
    }
    vt *= 1 - lim(aperta * 1.2, 0, .25); if (vl < v) vl = v - (v - vl) * 2.2; vt = Math.max(5, Math.min(vt, vl)); return B.piloto(c, vt / P.vi[idx], d);
  }
  /* A pessoa ainda em corrida que vai mais perto deste adversário, à frente ou atrás. */
  function chegado(R, k) { let m = null, d = 1e9; for (const o of R.gente) { const q = o === k || o.fim ? 1e9 : Math.abs(o.prog - k.prog); if (q < d) { d = q; m = o; } } return m; }
  /* Quem joga e saiu da trajetória há de querer voltar para ela: daqui a nada estará m metros mais perto. */
  const regressa = (f, m) => f > m ? f - m : f < -m ? f + m : 0;
  /* Vai o carro o muito mais devagar do que devia, ali onde está? Só assim se passa a meio de uma curva. */
  const lentoDeMais = (R, k, o) => o.c.v < ritmo(R, k, o.c.i, o.f) * .78;
  /* Há quanto tempo o carro o passou no sítio onde o c está agora. */
  function atraso(R, o, c) { const P = R.P, i = c.i, u = lim(c.s / P.ds - i + .5, 0, 1); return R.t - mist(o.hora[i], o.hora[(i + 1) % P.n], u); }
  /* A que velocidade este adversário passaria na amostra i, a f metros da trajetória ideal, se fosse sozinho. */
  function ritmo(R, k, i, f) { const q = lim(f / 2.5, -2, 2) + 2, j = q < 3 ? Math.floor(q) : 3, t = q - j, A = R.perfis[0], Z = R.perfis[1]; return mist(mist(A[j][i], A[j + 1][i], t), mist(Z[j][i], Z[j + 1][i], t), k.mao + k.forma); }
  /* Há espaço para passar o carro o pelo lado l? Devolve quanto (0 se não há). chega: já se está a chegar à curva, onde não cabem três. */
  function cabe(R, k, o, l, chega) {
    const { P } = R, f = o.f + l * (LARG + .55), li = P.linha, c = k.c, q = o.c, sep = i => { const m = P.meia[i] - BEIRA, d = lim(li[i] + f, -m, m); return Math.abs(d - li[i] - o.f); };
    const a = sep(c.i), b = sep(q.i), e = sep((q.i + Math.round(24 / P.ds)) % P.n); if (a < LARG + .1 || b < LARG + .1) return 0;
    for (const z of VIZ) if (z !== o && z.ds > -COMP - 2.5 && z.ds < o.ds + COMP + 3 && (Math.abs(z.f - f) < LARG + .1 || (chega || P.meia[q.i] < 6.5) && Math.abs(z.ds - o.ds) < COMP + 2)) return 0;
    return e < LARG ? .1 : 1.5;
  }

  /* ---------- Cone de ar ----------
     Colado a outro carro, o ar trava menos: é o que deixa chegar perto na reta e sair para passar. Vale para todos por igual. */
  function cone(R, k) {
    const c = k.c, P = R.P; let m = 0; if (c.v > 30 && c.piso < 2) for (const o of R.carros) { if (o === k) continue; const ds = entre(P, c, o.c); if (ds < COMP - 1 || ds > 85 || o.c.v < 25) continue; const q = Math.min(1, (85 - ds) / 50) * lim(1.5 - Math.abs(o.c.d - c.d) / 1.6, 0, 1); if (q > m) m = q; }
    k.ar += (Math.min(1, m) - k.ar) * .08; if (k.ar < .01 || c.v > 95) return; const g = B.ARRASTO * c.v * .46 * k.ar * DT; c.vx += c.vx * g; c.vz += c.vz * g; c.v += c.v * g;
  }

  /* ---------- Toques ----------
     Os carros nunca fazem pião: ao lado, empurram-se devagar; por trás, quem bate perde mais do que quem leva. Só se atravessa quem está imune: quem está parado, anda ao
     contrário ou acabou de voltar à pista, e enquanto estiver em cima de alguém. Cada máquina só mexe nos carros que conduz: a parte do outro faz-se onde ele é conduzido. */
  function toques(R) {
    const l = R.carros, P = R.P; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const A = l[i], Z = l[j], a = A.c, b = Z.c, rx = b.x - a.x, rz = b.z - a.z; if (rx > 6 || rx < -6 || rz > 6 || rz < -6 || A.longe && Z.longe) continue;
      let tx = a.vx + b.vx, tz = a.vz + b.vz; const m = Math.sqrt(tx * tx + tz * tz); if (m > 8) { tx /= m; tz /= m; } else { tx = P.tx[a.i]; tz = P.tz[a.i]; } /* os carros estão virados para onde vão, não para onde vai a pista */
      const ao = rx * tx + rz * tz, la = rz * tx - rx * tz, px = COMP - Math.abs(ao), pl = LARG - Math.abs(la); if (px <= 0 || pl <= 0) continue; if (A.imune > 0 || Z.imune > 0) { if (A.imune > 0) A.imune = Math.max(A.imune, .1); if (Z.imune > 0) Z.imune = Math.max(Z.imune, .1); continue; } const gira = (a.r + b.r) / 2, wx = b.vx - a.vx + gira * rz, wz = b.vz - a.vz - gira * rx; let forca = 0; /* a que velocidade se chegam um ao outro, descontando a curva que fazem os dois */
      if (pl < .5 || pl / LARG < px / COMP) { /* de raspão conta como de lado */
        const sg = la < 0 ? -1 : 1, chega = -(wz * tx - wx * tz) * sg, u = pl * .09 * sg, g = chega > 0 ? chega * .5 * sg : 0; forca = chega;
        if (!A.longe) { a.x += tz * u; a.z -= tx * u; if (g) { a.vx += tz * g; a.vz -= tx * g; } } if (!Z.longe) { b.x -= tz * u; b.z += tx * u; if (g) { b.vx -= tz * g; b.vz += tx * g; } }
      } else {
        const sg = ao < 0 ? -1 : 1, chega = -(wx * tx + wz * tz) * sg, [T, F] = sg > 0 ? [A, Z] : [Z, A], t = T.c, f = F.c; forca = chega;
        if (!T.longe) { t.x -= tx * px * .12; t.z -= tz * px * .12; if (chega > 0) { t.vx -= tx * chega * .68; t.vz -= tz * chega * .68; } } if (!F.longe) { f.x += tx * px * .05; f.z += tz * px * .05; if (chega > 0) { f.vx += tx * chega * .32; f.vz += tz * chega * .32; } }
      }
      for (const q of [a, b]) q.v = Math.sqrt(q.vx * q.vx + q.vz * q.vz); if (forca > .4) { if (A.toque <= 0 || Z.toque <= 0) R.avisos.push({ tipo: "toque", a: A, b: Z, forca }); A.toque = Z.toque = .5; }
    }
  }

  /* ---------- Um passo de todos ----------
     m: o comando de quem joga (sem ele, guia por si um adversário médio). Em R.avisos fica o que aconteceu de novo; quem chama esvazia-os.
     k.longe: um carro que outra máquina conduz; tem anda(R, k), que o põe onde deve estar neste passo (js/logic/rede.js). As voltas dele contam-se quando chega a notícia, com volta(). */
  function passo(R, m) {
    if (R.fase === "grelha") return R; const { P } = R; R.t += DT; R.k++; for (const k of R.carros) { const f = k.c.d - P.linha[k.c.i]; if (k.gente || k.longe) { k.vf += ((f - k.f) / DT - k.vf) * .2; k.vai = f + lim(k.vf * .3, -2.5, 2.5); if (k.longe || m && k.eu) k.desv = f; } k.f = f; }
    const anda = (k, m) => {
      const c = k.c; if (k.imune > 0) k.imune -= DT; if (k.toque > 0) k.toque -= DT; if (m) k.reage = 0; else if (k.reage > 0) { k.reage -= DT; m = B.comando(0, 0, 0); } else { m = pensa(R, k); if (k.preso > 3 && !k.fim) { k.preso = 0; m.repor = true; } }
      k.salto = m.repor; k.cod = m.repor ? ACELERA : B.codigo(m); k.preso = c.v < 4 || c.contra ? k.preso + DT : 0; if (k.preso > 1.5 && k.imune < .5) k.imune = .5;
      if (m.repor) k.imune = 2.5; const ia = c.i; B.passo(c, m); if (c.i !== ia) k.hora[c.i] = R.t; cone(R, k);
      if (c.ms && !k.fim) volta(R, k, R.t - c.t); conta(k);
    }, conta = k => { k.prog = (k.c.voltas ? (k.c.voltas - 1) * P.L : 0) + k.c.dist; };
    if (R.eu) anda(R.eu, m); for (const k of R.carros) if (k.longe) { if (k.toque > 0) k.toque -= DT; k.longe.anda(R, k); conta(k); } else if (k !== R.eu) anda(k);
    toques(R); ordena(R); if (R.carros.every(k => k.fim)) R.fase = "fim"; return R;
  }
  /* O carro k passou a meta com t segundos de corrida. Acaba quem deu as voltas todas; depois de haver vencedor, acaba cada um quando lá passar. */
  function volta(R, k, t) {
    k.forma = (sorte(R) - .5) * .7; k.ultima = t - k.tVolta; k.tVolta = t; k.feitas++; if (!k.melhor || k.ultima < k.melhor) k.melhor = k.ultima; if (!R.melhor || k.ultima < R.melhor.tempo) { R.melhor = { quem: k, tempo: k.ultima, volta: k.feitas }; } R.avisos.push({ tipo: "volta", a: k });
    if (k.feitas >= R.voltas || R.vencedor) { k.fim = t; if (!R.vencedor) R.vencedor = k; R.avisos.push({ tipo: "fim", a: k }); }
  }
  /* Primeiro quem já acabou, com mais voltas e por ordem de chegada; depois quem vai mais à frente. */
  const antes = (a, b) => a.fim && b.fim ? b.feitas - a.feitas || a.fim - b.fim : a.fim ? -1 : b.fim ? 1 : b.prog - a.prog;
  function ordena(R) { const l = R.ordem; for (let i = 1; i < l.length; i++) for (let j = i; j > 0 && antes(l[j - 1], l[j]) > 0; j--) { const t = l[j]; l[j] = l[j - 1]; l[j - 1] = t; if (R.k > 60) R.avisos.push({ tipo: "passa", a: l[j - 1], b: l[j] }); } for (let i = 0; i < l.length; i++) l[i].pos = i + 1; }

  /* Uma cópia da corrida tal como está, para se poder ir ver como acaba sem lhe mexer: quando quem joga já passou a meta não há mais comandos, e o resto é conta certa. */
  function copia(R) {
    const m = new Map(), novo = k => k ? m.get(k) : null; for (const k of R.carros) m.set(k, Object.assign({}, k, { c: Object.assign({}, k.c), hora: k.hora.slice() })); for (const k of m.values()) k.alvo = novo(k.alvo);
    return Object.assign({}, R, { carros: R.carros.map(novo), ordem: R.ordem.map(novo), gente: R.gente.map(novo), eu: novo(R.eu), vencedor: novo(R.vencedor), melhor: R.melhor && Object.assign({}, R.melhor, { quem: novo(R.melhor.quem) }), avisos: [] });
  }

  LG.corrida = { NIVEIS, RIVAIS, MAX, COMP, LARG, nova, larga, passo, copia, volta, ordena, entre, atraso, perfis, guia: R => pensa(R, R.eu) }; /* guia: o que um adversário faria no lugar de quem joga */
  if (typeof module !== "undefined" && module.exports) module.exports = LG.corrida;
})(typeof globalThis !== "undefined" ? globalThis : this);
