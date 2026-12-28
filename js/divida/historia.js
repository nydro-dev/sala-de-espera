/* Dívida — a história: quem é quem, onde está e o que diz. Tudo inventado; do sítio verdadeiro só ficam as ruas.
   As cenas passam-se sempre à beira da estrada, nunca à porta de uma casa ou de um negócio que exista. */
export const DIVIDA = 80000;
/* Quem se joga: o nome dele e o do carro estão só aqui. Toni é António: assentou azulejo em França doze anos, fala pouco e desconfia de tudo o que brilha. */
export const EU = { nome: "Toni", inteiro: "António", carro: "Rouxinol", ano: 1996 };
export const QUEM = {
  eu: { nome: EU.nome, cor: "#E9AE2B" }, beto: { nome: "Beto", cor: "#8FB4D9" }, nelinho: { nome: "Nelinho", cor: "#F08A3C" }, albertina: { nome: "Dona Albertina", cor: "#C9A2D8" }, estranho: { nome: "Homem do casaco", cor: "#B9BCC4" },
  homem: { nome: "Homem do gorro", cor: "#C9BFA6" }, mulher: { nome: "Mulher do cachecol", cor: "#E39AA8" }, mota: { nome: "Homem de braços cruzados", cor: "#A9C7B4" }, narra: { nome: "", cor: "#F6F4EC" }
};
/* x e z são metros a contar do meio do mapa (delaes/mapa) */
export const SITIOS = { casa: [-351, 410], beto: [68, 751], pombal: [-533, -327], nelinho: [-26, 520], covelos: [-115, -407], sol: [502, 1018], mata: [-832, -881], garagem: [-156, 995] };

/* pessoa: quem lá está, e em que sítio. radio: o que se ouve a conduzir, [segundos, quem, o quê]. A história passa-se sempre de noite. */
export const MISSOES = [
  { id: "caixa", nome: "A primeira caixa", paga: 1500, onde: "casa", passos: [
    { t: "fala", pessoa: ["estranho", "casa"], f: [
      ["narra", "Delães, duas da manhã. O funeral do teu irmão Tiago foi hoje à tarde."], ["estranho", EU.inteiro + ", não é? Os meus sentimentos. Bom rapaz, o Tiago."], ["eu", EU.nome + ". Conhecia-o de onde?"], ["estranho", "De nos dever oitenta mil euros. Agora deves tu."],
      ["eu", "Eu assento azulejo em França há doze anos. Não tenho nada que ver com isso."], ["estranho", "Tens trinta dias. A Dona Albertina aprecia quem trabalha de noite."], ["estranho", "Fala com o Beto. Era o melhor amigo do teu irmão. Agora é o teu."]] },
    { t: "vai", em: "beto", pessoa: "beto", sitio: "Avenida da Portela", txt: "Vai ter com o Beto", radio: [[9, "eu", "Um acidente de carro. Foi o que me disseram ao telefone."], [16, "eu", "Mas o carro do Tiago é este. Está velho, e não tem uma única amolgadela."]] },
    { t: "fala", pessoa: ["beto", "beto"], f: [["beto", EU.nome + "! Dá cá um abraço. Essa relíquia ainda pega?"], ["eu", "Pega à terceira. Era do Tiago. Estava na garagem, inteira."], ["beto", "Pois... Não mexas nisso agora. Primeiro sobrevives, depois percebes."], ["beto", "Tens aqui uma caixa. Rua do Pombal, está lá um homem à espera."], ["eu", "E o que é que leva?"], ["beto", "Leva fita-cola. É tudo o que precisas de saber. Nunca se abre a caixa."]] },
    { t: "vai", em: "pombal", pessoa: "homem", sitio: "Rua do Pombal", txt: "Leva a caixa", raio: 7, radio: [[7, "beto", "Guia como gente crescida. Quem anda a abrir de noite dá nas vistas."]] },
    { t: "fala", pessoa: ["homem", "pombal"], f: [["homem", "Vens no lugar do Tiago."], ["eu", "Venho no meu."], ["homem", "Ele também dizia isso. Pousa a caixa e não olhes para trás."]] }] },
  { id: "portas", nome: "Duas portas e um aviso", paga: 2500, onde: "beto", passos: [
    { t: "fala", tel: true, f: [["beto", EU.nome + ", hoje são duas entregas. As moradas estão com o Nelinho, na Albino Marques."], ["eu", "E como é que eu o reconheço?"], ["beto", "Ele é que te reconhece a ti."]] },
    { t: "vai", em: "nelinho", pessoa: "nelinho", sitio: "Avenida Albino Marques", txt: "Vai ter com o Nelinho" },
    { t: "fala", pessoa: ["nelinho", "nelinho"], f: [["nelinho", "Alto lá! Portagem."], ["eu", "Portagem?"], ["nelinho", "Entre as duas e as cinco, esta avenida está concessionada. A mim."], ["nelinho", "Apresento-te a Vanessa. Dá dezoito à hora a descer e nunca chumbou numa inspeção."], ["nelinho", "Tu és o irmão do Tiago. Ontem passaste aqui três vezes, a última às doze e cinquenta e dois, com o banco puxado à frente."], ["eu", "Tu contas os carros?"], ["nelinho", "Conto tudo. As pessoas falam à minha frente como se eu fosse um candeeiro. É a melhor profissão do mundo."], ["nelinho", "Duas portas: Rua de Covêlos e Rua Sol Nascente. Uma das caixas é de vidro. Conduz como se levasses a avó, e a avó fosse de vidro."]] },
    { t: "vai", em: "covelos", pessoa: "mulher", sitio: "Rua de Covêlos", txt: "Primeira caixa, sem a partir", fragil: 90, tempo: 170, radio: [[8, "nelinho", "Sou eu. Não perguntes como arranjei o número: disseste-o alto ao meu lado."]] },
    { t: "fala", pessoa: ["mulher", "covelos"], f: [["mulher", "Tens a cara dele. O Tiago também entregava aqui."], ["mulher", "Na última noite vinha com medo."], ["eu", "Medo de quem?"], ["mulher", "De quem lhe dava as caixas, rapaz. Vai-te embora."]] },
    { t: "vai", em: "sol", pessoa: "mota", sitio: "Rua Sol Nascente", txt: "Segunda caixa, sem a partir", fragil: 140, tempo: 300, radio: [[12, "eu", "Quem lhe dava as caixas era o Beto."], [19, "eu", "Não. O Beto levou o caixão comigo."]] },
    { t: "fala", pessoa: ["mota", "sol"], f: [["mota", "Está inteira. Bom."], ["mota", "Trago um recado: andas a fazer perguntas."], ["eu", "Fiz uma."], ["mota", "O Tiago também começou por uma."]] }] },
  { id: "mal", nome: "A terceira corre mal", paga: 0, onde: "nelinho", passos: [
    { t: "fala", tel: true, f: [["albertina", "Boa noite, " + EU.inteiro + ". Fala a Albertina. Dizem-me que conduz muito bem."], ["eu", "Dizem-me que a senhora não gosta de perguntas."], ["albertina", "Gosto imenso de perguntas. Das respostas é que nem sempre. Leve a caixa ao pinhal, no caminho de cima, e espere."]] },
    { t: "vai", em: "mata", sitio: "Caminho do pinhal", txt: "Leva a caixa ao pinhal", raio: 9, radio: [[10, "nelinho", EU.nome + ", ao pinhal não se entrega nada. Ao pinhal vai-se buscar cogumelos, e não é a esta hora."]] },
    { t: "fala", tel: true, f: [["narra", "Não há ninguém. Só marcas de pneus na terra e um telemóvel a tocar no chão."], ["narra", "Atendes. Do outro lado, alguém respira e desliga."], ["narra", "Atrás de ti, acendem-se dois faróis."]] },
    { t: "foge", segundos: 5, txt: "Despista o carro preto", radio: [[3, "nelinho", "Tens um carro preto atrás de ti! Vira nas ruas pequenas, que ele é largo."], [22, "nelinho", "Não pares, homem. A Vanessa já o tinha despistado."]] },
    { t: "fala", tel: true, f: [["nelinho", "Perdeste-os. Vem ter comigo à garagem velha, para sul da Portela. Deixei o portão aberto."], ["eu", "Porque é que me estás a ajudar?"], ["nelinho", "Porque o teu irmão pagava a portagem."]] },
    { t: "vai", em: "garagem", pessoa: "nelinho", sitio: "Garagem velha", txt: "Vai ter com o Nelinho" },
    { t: "fala", pessoa: ["nelinho", "garagem"], f: [["nelinho", "Dezoito à hora, e cheguei primeiro. Reflete sobre isso."], ["narra", "A caixa abriu-se na fuga. Lá dentro, só um caderno."], ["eu", "É a letra do Tiago. Nomes, matrículas, valores... São as contas verdadeiras."], ["nelinho", "Vira a última folha."], ["eu", "É o meu nome. Com a data da véspera de ele morrer."], ["nelinho", "Nessa noite vi-o passar às três e dez. Ia num carro que não era o dele."], ["nelinho", "E não ia ao volante."]] }] }
];
export const FINAIS = ["O homem do gorro contou as notas duas vezes e pagou uma.", "Entregaste as duas caixas e trouxeste um aviso.", "A Dona Albertina não paga caixas que não chegam. Fim do primeiro ato: a história continua."];
/* o que o Nelinho diz a quem para ao pé dele */
export const CONVERSA = ["Hoje passaram quarenta e um carros. Trinta e nove iam depressa demais e dois eram tu.", "A Vanessa levou pneus novos. Agora ando a poupar para o turbo.", "Portagem! Aceito pastéis de nata. Dinheiro também, mas perco-lhe o respeito.", "Se vires o senhor da carrinha branca, diz-lhe que eu sei.", "Passo aqui tantas horas que o candeeiro já me trata por tu.", "Tenho boa memória. É uma pena para muita gente.", "Fiz uma corrida com o autocarro. Ele parou nas paragens todas. Ganhei com mérito.", "O teu irmão parava sempre aqui. Falava pouco, mas ria-se das piadas certas."];
/* e a quem lhe apita */
export const BUZINADAS = ["Já te vi, homem! És o único carro que se ouve antes de se ver.", "Apita, apita. A Vanessa também tem, e a dela não desafina.", "Bom dia para ti também! Ou boa noite, já nem sei.", "Calma, que o semáforo sou eu."];

/* A ordem dos retratos na folha delaes/retratos: são as mesmas pessoas que se veem na rua. */
export const RETRATOS = ["eu", "beto", "nelinho", "albertina", "estranho", "homem", "mulher", "mota"];
