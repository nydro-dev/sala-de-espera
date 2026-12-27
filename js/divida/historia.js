/* Dívida — a história: quem é quem, onde está e o que diz. Tudo inventado; do sítio verdadeiro só ficam as ruas.
   As cenas passam-se sempre à beira da estrada, nunca à porta de uma casa ou de um negócio que exista. */
export const DIVIDA = 80000;
export const QUEM = {
  rafa: { nome: "Rafa", cor: "#E9AE2B" }, beto: { nome: "Beto", cor: "#8FB4D9" }, nelinho: { nome: "Nelinho", cor: "#F08A3C" }, albertina: { nome: "Dona Albertina", cor: "#C9A2D8" }, estranho: { nome: "Homem do casaco", cor: "#B9BCC4" },
  homem: { nome: "Homem do gorro", cor: "#C9BFA6" }, mulher: { nome: "Mulher do cachecol", cor: "#E39AA8" }, mota: { nome: "Homem de braços cruzados", cor: "#A9C7B4" }, narra: { nome: "", cor: "#F6F4EC" }
};
/* x e z são metros a contar do meio do mapa (js/data/delaes.js) */
export const SITIOS = { casa: [-351, 410], beto: [68, 751], pombal: [-533, -327], nelinho: [-26, 520], covelos: [-115, -407], sol: [502, 1018], mata: [-832, -881], garagem: [-156, 995] };

/* pessoa: quem lá está, e em que sítio. radio: o que se ouve a conduzir, [segundos, quem, o quê]. */
export const MISSOES = [
  { id: "caixa", nome: "A primeira caixa", paga: 1500, onde: "casa", passos: [
    { t: "fala", pessoa: ["estranho", "casa"], f: [
      ["narra", "Delães, duas da manhã. O funeral do teu irmão Tiago foi hoje à tarde."], ["estranho", "Rafael, não é? Os meus sentimentos. Bom rapaz, o Tiago."], ["rafa", "Conhecia-o de onde?"], ["estranho", "De nos dever oitenta mil euros. Agora deves tu."],
      ["rafa", "Eu vivo em França. Não tenho nada que ver com isso."], ["estranho", "Tens trinta dias. A Dona Albertina aprecia quem trabalha de noite."], ["estranho", "Fala com o Beto. Era o melhor amigo do teu irmão. Agora é o teu."]] },
    { t: "vai", em: "beto", pessoa: "beto", sitio: "Avenida da Portela", txt: "Vai ter com o Beto", radio: [[9, "rafa", "Um acidente de carro. Foi o que me disseram ao telefone."], [16, "rafa", "Mas o carro do Tiago é este. E não tem um risco."]] },
    { t: "fala", pessoa: ["beto", "beto"], f: [["beto", "Rafa! Dá cá um abraço. Grande carro, esse."], ["rafa", "É o do Tiago. Estava na garagem, inteiro."], ["beto", "Pois... Não mexas nisso agora. Primeiro sobrevives, depois percebes."], ["beto", "Tens aqui uma caixa. Rua do Pombal, está lá um homem à espera."], ["rafa", "E o que é que leva?"], ["beto", "Leva fita-cola. É tudo o que precisas de saber. Nunca se abre a caixa."]] },
    { t: "vai", em: "pombal", pessoa: "homem", sitio: "Rua do Pombal", txt: "Leva a caixa", raio: 7, radio: [[7, "beto", "Guia como gente crescida. Quem anda a abrir de noite dá nas vistas."]] },
    { t: "fala", pessoa: ["homem", "pombal"], f: [["homem", "Vens no lugar do Tiago."], ["rafa", "Venho em meu nome."], ["homem", "Ele também dizia isso. Pousa a caixa e não olhes para trás."]] }] },
  { id: "portas", nome: "Duas portas e um aviso", paga: 2500, onde: "beto", passos: [
    { t: "fala", tel: true, f: [["beto", "Rafa, hoje são duas entregas. As moradas estão com o Nelinho, na Albino Marques."], ["rafa", "E como é que eu o reconheço?"], ["beto", "Ele é que te reconhece a ti."]] },
    { t: "vai", em: "nelinho", pessoa: "nelinho", sitio: "Avenida Albino Marques", txt: "Vai ter com o Nelinho" },
    { t: "fala", pessoa: ["nelinho", "nelinho"], f: [["nelinho", "Alto lá! Portagem."], ["rafa", "Portagem?"], ["nelinho", "Entre as duas e as cinco, esta avenida está concessionada. A mim."], ["nelinho", "Apresento-te a Vanessa. Dá dezoito à hora a descer e nunca chumbou numa inspeção."], ["nelinho", "Tu és o irmão do Tiago. Ontem passaste aqui três vezes, a última às doze e cinquenta e dois, com o banco puxado à frente."], ["rafa", "Tu contas os carros?"], ["nelinho", "Conto tudo. As pessoas falam à minha frente como se eu fosse um candeeiro. É a melhor profissão do mundo."], ["nelinho", "Duas portas: Rua de Covêlos e Rua Sol Nascente. Uma das caixas é de vidro. Conduz como se levasses a avó, e a avó fosse de vidro."]] },
    { t: "vai", em: "covelos", pessoa: "mulher", sitio: "Rua de Covêlos", txt: "Primeira caixa, sem a partir", fragil: 90, tempo: 170, radio: [[8, "nelinho", "Sou eu. Não perguntes como arranjei o número: disseste-o alto ao meu lado."]] },
    { t: "fala", pessoa: ["mulher", "covelos"], f: [["mulher", "Tens a cara dele. O Tiago também entregava aqui."], ["mulher", "Na última noite vinha com medo."], ["rafa", "Medo de quem?"], ["mulher", "De quem lhe dava as caixas, rapaz. Vai-te embora."]] },
    { t: "vai", em: "sol", pessoa: "mota", sitio: "Rua Sol Nascente", txt: "Segunda caixa, sem a partir", fragil: 140, tempo: 300, radio: [[12, "rafa", "Quem lhe dava as caixas era o Beto."], [19, "rafa", "Não. O Beto levou o caixão comigo."]] },
    { t: "fala", pessoa: ["mota", "sol"], f: [["mota", "Está inteira. Bom."], ["mota", "Trago um recado: andas a fazer perguntas."], ["rafa", "Fiz uma."], ["mota", "O Tiago também começou por uma."]] }] },
  { id: "mal", nome: "A terceira corre mal", paga: 0, onde: "nelinho", passos: [
    { t: "fala", tel: true, f: [["albertina", "Boa noite, Rafael. Fala a Albertina. Dizem-me que conduz muito bem."], ["rafa", "Dizem-me que a senhora não gosta de perguntas."], ["albertina", "Gosto imenso de perguntas. Das respostas é que nem sempre. Leve a caixa ao pinhal, no caminho de cima, e espere."]] },
    { t: "vai", em: "mata", sitio: "Caminho do pinhal", txt: "Leva a caixa ao pinhal", raio: 9, radio: [[10, "nelinho", "Rafa, ao pinhal não se entrega nada. Ao pinhal vai-se buscar cogumelos, e não é a esta hora."]] },
    { t: "fala", tel: true, f: [["narra", "Não há ninguém. Só marcas de pneus na terra e um telemóvel a tocar no chão."], ["narra", "Atendes. Do outro lado, alguém respira e desliga."], ["narra", "Atrás de ti, acendem-se dois faróis."]] },
    { t: "foge", segundos: 5, txt: "Despista o carro preto", radio: [[3, "nelinho", "Tens um carro preto atrás de ti! Vira nas ruas pequenas, que ele é largo."], [22, "nelinho", "Não pares, homem. A Vanessa já o tinha despistado."]] },
    { t: "fala", tel: true, f: [["nelinho", "Perdeste-os. Vem ter comigo à garagem velha, para sul da Portela. Deixei o portão aberto."], ["rafa", "Porque é que me estás a ajudar?"], ["nelinho", "Porque o teu irmão pagava a portagem."]] },
    { t: "vai", em: "garagem", pessoa: "nelinho", sitio: "Garagem velha", txt: "Vai ter com o Nelinho" },
    { t: "fala", pessoa: ["nelinho", "garagem"], f: [["nelinho", "Dezoito à hora, e cheguei primeiro. Reflete sobre isso."], ["narra", "A caixa abriu-se na fuga. Lá dentro, só um caderno."], ["rafa", "É a letra do Tiago. Nomes, matrículas, valores... São as contas verdadeiras."], ["nelinho", "Vira a última folha."], ["rafa", "É o meu nome. Com a data da véspera de ele morrer."], ["nelinho", "Nessa noite vi-o passar às três e dez. Ia num carro que não era o dele."], ["nelinho", "E não ia ao volante."]] }] }
];
export const FINAIS = ["O homem do gorro contou as notas duas vezes e pagou uma.", "Entregaste as duas caixas e trouxeste um aviso.", "A Dona Albertina não paga caixas que não chegam. Fim do primeiro ato: a história continua."];
/* o que o Nelinho diz a quem para ao pé dele */
export const CONVERSA = ["Hoje passaram quarenta e um carros. Trinta e nove iam depressa demais e dois eram tu.", "A Vanessa levou pneus novos. Agora ando a poupar para o turbo.", "Portagem! Aceito pastéis de nata. Dinheiro também, mas perco-lhe o respeito.", "Se vires o senhor da carrinha branca, diz-lhe que eu sei.", "Passo aqui tantas horas que o candeeiro já me trata por tu.", "Tenho boa memória. É uma pena para muita gente.", "Fiz uma corrida com o autocarro. Ele parou nas paragens todas. Ganhei com mérito.", "O teu irmão parava sempre aqui. Falava pouco, mas ria-se das piadas certas."];

/* ---------- Retratos ----------
     Desenhos simples, de cartaz, para a caixa das conversas. */
const PE = "#D9A67C", busto = (fundo, casaco, resto, pele = PE) => `<svg viewBox="0 0 80 80" aria-hidden="true"><rect width="80" height="80" fill="${fundo}"/><path d="M8 80c2-18 14-24 32-24s30 6 32 24z" fill="${casaco}"/><path d="M33 46h14v12q-7 6-14 0z" fill="${pele}"/><path d="M27 30q0-14 13-14t13 14v6q-2 16-13 16T27 36z" fill="${pele}"/><path d="M40 16q13 0 13 14v6q-2 16-13 16z" fill="#1a1206" opacity=".22"/>${resto}</svg>`;
const olhos = (y = 34) => `<path d="M33 ${y}h4M43 ${y}h4" stroke="#15120f" stroke-width="2.6" stroke-linecap="round"/>`, boca = d => `<path d="${d}" fill="none" stroke="#5c2a1c" stroke-width="2" stroke-linecap="round"/>`;
export const RETRATO = {
  rafa: busto("#3a2a14", "#4a5a4a", `<path d="M26 31q-1-17 14-17t14 17q-3-8-7-8-10 2-16-1-3 3-5 9z" fill="#2a1d14"/>${olhos()}${boca("M36 45h8")}<path d="M29 41q11 14 22 0-2 11-11 11t-11-11z" fill="#2a1d14" opacity=".35"/>`),
  beto: busto("#1d2c3e", "#34445a", `<path d="M26 32q-2-18 14-18t14 18l-3-7H29z" fill="#3a2a1e"/>${olhos()}<path d="M28 38q0 16 12 16t12-16q-4 5-7 4-5-2-10 0-3 1-7-4z" fill="#3a2a1e"/><path d="M36 46q5 3 9-1" fill="none" stroke="#e9d9c9" stroke-width="2" stroke-linecap="round"/>`),
  nelinho: busto("#4a2410", "#C9572A", `<path d="M25 28q2-15 15-15t15 15z" fill="#E3C93C"/><path d="M38 24h23q3 0 2 4H38z" fill="#B99A1E"/>${olhos(35)}<path d="M31 30.500l6 1M43 31.500l6-2" stroke="#6d645c" stroke-width="2.400"/><path d="M28 40q1 13 12 13t12-13q-5 3-12 3t-12-3z" fill="#7a7068"/>${boca("M34 45q7 5 13-1")}<path d="M10 72h60" stroke="#EBEBD2" stroke-width="4"/>`),
  albertina: busto("#2b1a33", "#17131c", `<path d="M22 40q-3-28 18-28t18 28q-3 6-6 2 0-14-6-17-10 4-17 0-3 5-2 16-3 4-5-1z" fill="#B9B4BC"/>${olhos()}<path d="M31 29h7M43 29h7" stroke="#6d6570" stroke-width="2"/>${boca("M36 45q4 1 8 0")}<path d="M29 57q11 9 22 0" fill="none" stroke="#F1EBDC" stroke-width="3" stroke-dasharray=".1 4.600" stroke-linecap="round"/>`, "#E2BFA0"),
  estranho: busto("#1b1d22", "#0c0d10", `<path d="M27 30q-1-16 13-16t13 16q-4-7-13-7t-13 7z" fill="#8f9096"/><path d="M29 32h9v5q-4 3-9 0zM42 32h9v5q-5 3-9 0zM38 33h4" fill="#08090b" stroke="#08090b"/>${boca("M36 45h8")}<path d="M30 58l10 14 10-14" fill="none" stroke="#2c2f36" stroke-width="3"/>`),
  homem: busto("#332e22", "#5a5548", `<path d="M25 30q0-19 15-19t15 19z" fill="#39414f"/><path d="M25 27h30v6H25z" fill="#4c5668"/>${olhos(38)}${boca("M36 47h8")}`), mulher: busto("#3d1c26", "#6e3242", `<path d="M23 44q-3-31 17-31t17 31q-4 2-5-3 0-12-7-16-9 4-15 1-3 6-2 15-2 5-5 3z" fill="#4c2c20"/>${olhos()}${boca("M37 45h6")}<path d="M27 54q13 10 26 0l2 9q-15 8-30 0z" fill="#C7B28F"/>`, "#E0B492"),
  mota: busto("#1c2f26", "#1a1d22", `<path d="M25 29q2-15 15-15t15 15z" fill="#4a4e55"/><path d="M22 28h30v3H22z" fill="#33363c"/>${olhos(36)}<path d="M29 41q1 13 11 13t11-13q-4 3-11 3t-11-3z" fill="#2a2019"/>`), narra: ""
};
