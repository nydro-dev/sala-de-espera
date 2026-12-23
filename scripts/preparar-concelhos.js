/* Gera js/data/concelhos.js: os contornos dos 308 concelhos, para os Concelhos e o Passaporte.
   Fonte: Carta Administrativa Oficial de Portugal (CAOP 2020), Direção-Geral do Território, CC BY 4.0
   (https://www.dgterritorio.gov.pt/dados-abertos), lida em GeoJSON do pacote npm @cartography/pt 0.0.6.
   O que se muda: os contornos ficam simplificados e saem ilhéus e pedaços distantes.
   Uso (numa pasta à parte, com "npm pack @cartography/pt@0.0.6" aberto e o mapshaper 0.6 instalado):
     node scripts/preparar-concelhos.js <pasta dist do pacote> <pasta node_modules com o mapshaper>
   A ordem dos concelhos (distrito a distrito, por ordem alfabética) e não pode mudar: o concelho do dia e o
   Passaporte de cada jogador guardam a posição na lista. */
const fs = require("fs"), path = require("path");
const [, , DIST, MODULOS] = process.argv;
const mapshaper = require(path.resolve(MODULOS, "mapshaper"));
const ler = f => JSON.parse(fs.readFileSync(path.join(DIST, f), "utf8"));
/* Os concelhos de cada distrito (1 a 18, como nos códigos oficiais) e de cada ilha (31 a 49). */
const DISTRITOS = {
  1: "Águeda,Albergaria-a-Velha,Anadia,Arouca,Aveiro,Castelo de Paiva,Espinho,Estarreja,Ílhavo,Mealhada,Murtosa,Oliveira de Azeméis,Oliveira do Bairro,Ovar,Santa Maria da Feira,São João da Madeira,Sever do Vouga,Vagos,Vale de Cambra",
  2: "Aljustrel,Almodôvar,Alvito,Barrancos,Beja,Castro Verde,Cuba,Ferreira do Alentejo,Mértola,Moura,Odemira,Ourique,Serpa,Vidigueira",
  3: "Amares,Barcelos,Braga,Cabeceiras de Basto,Celorico de Basto,Esposende,Fafe,Guimarães,Póvoa de Lanhoso,Terras de Bouro,Vieira do Minho,Vila Nova de Famalicão,Vila Verde,Vizela",
  4: "Alfândega da Fé,Bragança,Carrazeda de Ansiães,Freixo de Espada à Cinta,Macedo de Cavaleiros,Miranda do Douro,Mirandela,Mogadouro,Torre de Moncorvo,Vila Flor,Vimioso,Vinhais",
  5: "Belmonte,Castelo Branco,Covilhã,Fundão,Idanha-a-Nova,Oleiros,Penamacor,Proença-a-Nova,Sertã,Vila de Rei,Vila Velha de Ródão",
  6: "Arganil,Cantanhede,Coimbra,Condeixa-a-Nova,Figueira da Foz,Góis,Lousã,Mira,Miranda do Corvo,Montemor-o-Velho,Oliveira do Hospital,Pampilhosa da Serra,Penacova,Penela,Soure,Tábua,Vila Nova de Poiares",
  7: "Alandroal,Arraiolos,Borba,Estremoz,Évora,Montemor-o-Novo,Mora,Mourão,Portel,Redondo,Reguengos de Monsaraz,Vendas Novas,Viana do Alentejo,Vila Viçosa",
  8: "Albufeira,Alcoutim,Aljezur,Castro Marim,Faro,Lagoa,Lagos,Loulé,Monchique,Olhão,Portimão,São Brás de Alportel,Silves,Tavira,Vila do Bispo,Vila Real de Santo António",
  9: "Aguiar da Beira,Almeida,Celorico da Beira,Figueira de Castelo Rodrigo,Fornos de Algodres,Gouveia,Guarda,Manteigas,Mêda,Pinhel,Sabugal,Seia,Trancoso,Vila Nova de Foz Côa",
  10: "Alcobaça,Alvaiázere,Ansião,Batalha,Bombarral,Caldas da Rainha,Castanheira de Pera,Figueiró dos Vinhos,Leiria,Marinha Grande,Nazaré,Óbidos,Pedrógão Grande,Peniche,Pombal,Porto de Mós",
  11: "Alenquer,Amadora,Arruda dos Vinhos,Azambuja,Cadaval,Cascais,Lisboa,Loures,Lourinhã,Mafra,Odivelas,Oeiras,Sintra,Sobral de Monte Agraço,Torres Vedras,Vila Franca de Xira",
  12: "Alter do Chão,Arronches,Avis,Campo Maior,Castelo de Vide,Crato,Elvas,Fronteira,Gavião,Marvão,Monforte,Nisa,Ponte de Sor,Portalegre,Sousel",
  13: "Amarante,Baião,Felgueiras,Gondomar,Lousada,Maia,Marco de Canaveses,Matosinhos,Paços de Ferreira,Paredes,Penafiel,Porto,Póvoa de Varzim,Santo Tirso,Trofa,Valongo,Vila do Conde,Vila Nova de Gaia",
  14: "Abrantes,Alcanena,Almeirim,Alpiarça,Benavente,Cartaxo,Chamusca,Constância,Coruche,Entroncamento,Ferreira do Zêzere,Golegã,Mação,Ourém,Rio Maior,Salvaterra de Magos,Santarém,Sardoal,Tomar,Torres Novas,Vila Nova da Barquinha",
  15: "Alcácer do Sal,Alcochete,Almada,Barreiro,Grândola,Moita,Montijo,Palmela,Santiago do Cacém,Seixal,Sesimbra,Setúbal,Sines",
  16: "Arcos de Valdevez,Caminha,Melgaço,Monção,Paredes de Coura,Ponte da Barca,Ponte de Lima,Valença,Viana do Castelo,Vila Nova de Cerveira",
  17: "Alijó,Boticas,Chaves,Mesão Frio,Mondim de Basto,Montalegre,Murça,Peso da Régua,Ribeira de Pena,Sabrosa,Santa Marta de Penaguião,Valpaços,Vila Pouca de Aguiar,Vila Real",
  18: "Armamar,Carregal do Sal,Castro Daire,Cinfães,Lamego,Mangualde,Moimenta da Beira,Mortágua,Nelas,Oliveira de Frades,Penalva do Castelo,Penedono,Resende,Santa Comba Dão,São João da Pesqueira,São Pedro do Sul,Sátão,Sernancelhe,Tabuaço,Tarouca,Tondela,Vila Nova de Paiva,Viseu,Vouzela",
  31: "Calheta,Câmara de Lobos,Funchal,Machico,Ponta do Sol,Porto Moniz,Ribeira Brava,Santa Cruz,Santana,São Vicente",
  32: "Porto Santo",
  41: "Vila do Porto",
  42: "Lagoa,Nordeste,Ponta Delgada,Povoação,Ribeira Grande,Vila Franca do Campo",
  43: "Angra do Heroísmo,Praia da Vitória",
  44: "Santa Cruz da Graciosa",
  45: "Calheta,Velas",
  46: "Lajes do Pico,Madalena,São Roque do Pico",
  47: "Horta",
  48: "Lajes das Flores,Santa Cruz das Flores",
  49: "Corvo"
};
/* No pacote, os nomes vêm com maiúsculas a mais, e as duas Lagoas (Algarve e São Miguel) vêm juntas. */
const chave = n => n.toLowerCase().replace("pêra", "pera");
const CALHETA = "calheta de são jorge";
const poligonos = g => !g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : (g.geometries || []).flatMap(poligonos);
const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(a / 2); };
const caixa = ps => ps.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e9, 1e9, -1e9, -1e9]);
const dentro = ([x, y], r) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const KM = 111.32, plano = ([x, y], lat) => [x * KM * Math.cos(lat * Math.PI / 180), -y * KM];

/* Visvalingam: tira sempre o ponto que menos muda a forma, até restarem n. */
function simplifica(r, n) {
  const p = r.slice(0, -1), ant = p.map((_, i) => (i || p.length) - 1), seg = p.map((_, i) => (i + 1) % p.length), vivo = p.map(() => true);
  const tri = i => area([p[ant[i]], p[i], p[seg[i]]]); let a = p.map((_, i) => tri(i)), fica = p.length;
  const fila = a.map((v, i) => [v, i]); const sobe = i => { while (i) { const q = i - 1 >> 1; if (fila[q][0] <= fila[i][0]) break; [fila[q], fila[i]] = [fila[i], fila[q]]; i = q; } };
  const desce = i => { for (;;) { let m = i; for (const f of [2 * i + 1, 2 * i + 2]) if (f < fila.length && fila[f][0] < fila[m][0]) m = f; if (m === i) return; [fila[m], fila[i]] = [fila[i], fila[m]]; i = m; } };
  for (let i = fila.length >> 1; i >= 0; i--) desce(i);
  while (fica > n && fila.length) {
    const [v, i] = fila[0], u = fila.pop(); if (fila.length) { fila[0] = u; desce(0); }
    if (!vivo[i] || v !== a[i]) continue;
    vivo[i] = false; fica--; const x = ant[i], y = seg[i]; seg[x] = y; ant[y] = x;
    for (const k of [x, y]) { a[k] = Math.max(v, tri(k)); fila.push([a[k], k]); sobe(fila.length - 1); }
  }
  return p.filter((_, i) => vivo[i]);
}
/* Caminho SVG em inteiros, com passos relativos: ocupa menos de metade. */
function caminho(aneis) {
  return aneis.map(r => {
    const q = r.map(([x, y]) => [Math.round(x), Math.round(y)]).filter((p, i, l) => !i || p[0] !== l[i - 1][0] || p[1] !== l[i - 1][1]); if (q.length < 3) return "";
    return "M" + q[0].join(" ") + "l" + q.slice(1).map((p, i) => [p[0] - q[i][0], p[1] - q[i][1]].join(" ")).join(" ").replace(/ -/g, "-") + "z";
  }).join("");
}

(async () => {
  const falta = new Map(); for (const f of ler("municipalities.json").features) {
    const n = chave(f.properties.name), p = poligonos(f.geometry); if (n !== "lagoa") { falta.set(n, p); continue; }
    falta.set("lagoa 8", p.filter(q => q[0][0][0] > -10)); falta.set("lagoa 42", p.filter(q => q[0][0][0] < -20));
  }
  const NOME = {}, fonte = { type: "FeatureCollection", features: [] };
  for (const d in DISTRITOS) DISTRITOS[d].split(",").forEach((nome, k) => {
    const n = nome === "Lagoa" ? "lagoa " + d : nome === "Calheta" && d === "45" ? CALHETA : chave(nome), c = d.padStart(2, "0") + String(k + 1).padStart(2, "0"), p = falta.get(n);
    if (!p || !p.length) throw new Error("sem contorno: " + nome); falta.delete(n); NOME[c] = nome;
    fonte.features.push({ type: "Feature", properties: { c }, geometry: { type: "MultiPolygon", coordinates: p } });
  });
  if (falta.size) throw new Error("sem distrito: " + [...falta.keys()]);
  const corre = async (cmd, o) => JSON.parse((await mapshaper.applyCommands("-i f.json snap " + cmd + " -o s.json format=geojson", o))["s.json"]);
  const cheios = await corre("-dissolve2 c", { "f.json": JSON.stringify(fonte) });
  const leves = await corre("-simplify visvalingam weighted interval=700 keep-shapes -clean", { "f.json": JSON.stringify(cheios) });
  const lista = cheios.features.map(f => ({ c: f.properties.c, p: poligonos(f.geometry) })).sort((a, b) => a.c < b.c ? -1 : 1);
  if (lista.length !== 308) throw new Error("concelhos: " + lista.length);

  const cantos = new Map(); lista.forEach((l, i) => l.p.flat(2).forEach(p => { const k = p.map(v => v.toFixed(5)).join(); (cantos.get(k) || cantos.set(k, new Set()).get(k)).add(i); }));
  const comum = new Map(); for (const s of cantos.values()) if (s.size > 1) for (const a of s) for (const b of s) if (a < b) comum.set(a + "," + b, (comum.get(a + "," + b) || 0) + 1);
  const viz = lista.map(() => []); for (const [k, n] of comum) if (n > 1) { const [a, b] = k.split(",").map(Number); viz[a].push(b); }

  const REGIOES = { cont: l => l.c < "30", mad: l => /^3/.test(l.c), oci: l => /^4[89]/.test(l.c), cen: l => /^4[3-7]/.test(l.c), ori: l => /^4[12]/.test(l.c) };
  const leve = new Map(leves.features.map(f => [f.properties.c, poligonos(f.geometry)]));
  const mapa = {}, ate = {};
  for (const r in REGIOES) {
    const l = lista.filter(REGIOES[r]), lat = r === "cont" ? 39.6 : r === "mad" ? 32.8 : r === "ori" ? 37.5 : r === "oci" ? 39.5 : 38.5;
    /* As Selvagens (Funchal) ficavam sozinhas a 280 km: não cabem no mapa. */
    const s = l.map(x => [x.c, (leve.get(x.c) || []).filter(p => p[0][0][1] > 31).map(p => p.map(a => a.map(q => plano(q, lat).map(v => v * 4))))]);
    const b = caixa(s.flatMap(x => x[1]).flat(2)); ate[r] = [Math.ceil(b[2] - b[0]), Math.ceil(b[3] - b[1])];
    s.forEach(([c, p]) => { mapa[c] = caminho(p.flat().map(a => a.slice(0, -1).map(([x, y]) => [x - b[0], y - b[1]]))); });
  }
  const linhas = lista.map((l, i) => {
    const maior = l.p.reduce((m, p) => area(p[0]) > area(m[0]) ? p : m), lat = maior[0][0][1];
    /* Centro (média pesada pela área) do pedaço principal; é daqui que se medem as distâncias. */
    let A = 0, X = 0, Y = 0; const m = maior[0]; for (let k = 0, j = m.length - 1; k < m.length; j = k++) { const f = m[j][0] * m[k][1] - m[k][0] * m[j][1]; A += f; X += (m[j][0] + m[k][0]) * f; Y += (m[j][1] + m[k][1]) * f; }
    const centro = [X / (3 * A), Y / (3 * A)];
    /* Ficam o pedaço maior, os que se lhe comparam (o Montijo são dois) e os que estão perto e se veem. */
    const P = l.p.map(p => p.map(a => a.map(q => plano(q, lat)))), M = P[l.p.indexOf(maior)], aM = area(M[0]), bM = caixa(M[0]), diag = Math.hypot(bM[2] - bM[0], bM[3] - bM[1]);
    const longe = b => Math.hypot(Math.max(0, bM[0] - b[2], b[0] - bM[2]), Math.max(0, bM[1] - b[3], b[1] - bM[3]));
    const fica = P.filter(p => p === M || area(p[0]) > aM * .1 && longe(caixa(p[0])) < diag * 1.5 || area(p[0]) > aM * .006 && longe(caixa(p[0])) < diag * .3);
    const b = caixa(fica.flat(2)), k = 1000 / Math.max(b[2] - b[0], b[3] - b[1]), tot = fica.reduce((s, p) => s + area(p[0]), 0);
    const an = fica.flatMap(p => p.filter((a, j) => !j || area(a) > tot * .002).map(a => simplifica(a.map(([x, y]) => [(x - b[0]) * k, (y - b[1]) * k]), Math.max(12, Math.round(170 * Math.sqrt(area(a) / tot))))));
    return { c: l.c, linha: [NOME[l.c], +l.c.slice(0, 2), Math.round(centro[1] * 1000), Math.round(centro[0] * 1000), Math.round(1000 / k * 100), Math.round((b[2] - b[0]) * k), Math.round((b[3] - b[1]) * k), viz[i], caminho(an), mapa[l.c]] };
  });
  fs.writeFileSync(path.join(__dirname, "../js/data/concelhos.js"), "/* Contornos dos 308 concelhos: Carta Administrativa Oficial de Portugal (CAOP 2020), Direção-Geral do Território, CC BY 4.0,\n" +
    "   simplificados por scripts/preparar-concelhos.js. Nunca reordenar nem inserir a meio: a posição na lista é o que fica guardado.\n" +
    "   Cada linha: nome, distrito ou ilha, latitude e longitude do centro (milésimos de grau), lado maior (centésimos de km),\n" +
    "   largura e altura do contorno (o lado maior tem 1000), vizinhos com número maior, contorno e lugar no mapa (4 unidades por km). */\n" +
    "window.SALA_CONCELHOS = { mapa: " + JSON.stringify(ate) + ", lista: [\n" + linhas.map(x => JSON.stringify(x.linha)).join(",\n") + "\n] };\n");
  console.log(ate, linhas.map(x => x.c + " " + x.linha[0]).join("; "));
})();
