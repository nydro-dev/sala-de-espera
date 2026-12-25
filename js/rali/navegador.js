/* Rali — o navegador: lê as notas do troço em voz alta, uns segundos antes de cada curva, e tem uma palavra para o resto.
   A voz é sintética, em português de Portugal, e foi gravada uma vez só: um ficheiro com todas as frases seguidas (sons/rali-navegador.mp3)
   e um índice que diz onde está cada uma (js/data/rali-voz.js). Quem mudar as notas de um troço tem de gravar as frases novas: testes/rali.teste.mjs avisa. */
const NUM = ["", "um", "dois", "três", "quatro", "cinco", "seis"], lim = (v, a, b) => v < a ? a : v > b ? b : v;
const longe = d => { const l = [[45, "quarenta"], [55, "cinquenta"], [65, "sessenta"], [75, "setenta"], [90, "oitenta"], [110, "cem"], [135, "cento e vinte"], [175, "cento e cinquenta"]].find(([m]) => d < m); return l ? l[1] : "duzentos"; };
const nome = n => n.tipo === "salto" ? ["", "salto", "salto grande", "salto enorme"][n.n] : n.tipo === "agua" ? "água" : (n.gancho ? "gancho à " + (n.lado > 0 ? "direita" : "esquerda") : (n.lado > 0 ? "direita " : "esquerda ") + NUM[n.n]) + (n.fecha ? ", fecha" : n.abre ? ", abre" : n.longa && !n.gancho ? ", longa" : "");
const maiuscula = t => t[0].toUpperCase() + t.slice(1);
/* O resto do que diz, por ocasião */
export const FALAS = { c5: "Cinco!", c4: "Quatro!", c3: "Três!", c2: "Dois!", c1: "Um!", vai: "Vai, vai, vai!", vila: "Aldeia, estrada estreita!", nevoa: "Nevoeiro, confia nas notas!", ponte: "Atenção à ponte!", chuva: "Vem aí chuva, cuidado!", meta: "Meta à vista, a fundo!",
  salto: ["Boa! Que grande salto!", "Isto é que é voar!"], bate: ["Cuidado com o carro!", "Segue, segue, estamos bem!", "Esse muro não saiu do sítio!"], ganha: ["Estamos a ganhar tempo!", "Boa, continua assim!"], perde: ["Estamos a perder tempo!", "Vamos lá, mais depressa!"],
  fim: ["Meta! Boa passagem!", "Meta! Já podes respirar!"], melhor: ["Meta! É o nosso melhor tempo!"], volta: "Volta para trás, é para o outro lado!" };
/* As notas do troço em frases: duas curvas muito juntas dizem-se de seguida. Cada uma traz o sítio de onde se conta (s) e as notas a que se refere (de, ate). */
export function frases(P) {
  const l = [], N = P.notas; for (let i = 0; i < N.length;) {
    let j = i, t = nome(N[i]); const falta = k => (N[k + 1] ? N[k + 1].s : P.meta) - N[k].fim;
    if (N[i + 1] && falta(i) <= 32 && N[i].tipo === "curva") { j = i + 1; t += ", e logo " + nome(N[j]); }
    t += N[j + 1] ? falta(j) <= 32 ? "" : ", " + longe(falta(j)) : ", para a meta"; l.push({ texto: maiuscula(t) + (N[i].tipo === "salto" ? "!" : "."), s: N[i].s, de: i, ate: j }); i = j + 1;
  }
  return l;
}
export function todas(trocos) { const s = new Set(); for (const P of trocos) for (const f of frases(P)) s.add(f.texto); for (const k in FALAS) [].concat(FALAS[k]).forEach(t => s.add(t)); return [...s]; }

/* A que distância do sítio se diz: o tempo da frase mais o de a pôr em prática, conforme a velocidade. */
export const avisa = (v, dur) => lim(v * (dur + 1.9), 45, 175);
