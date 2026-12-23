/* Faz os ícones PNG a partir de scripts/icone.svg (a senha na parede de azulejo): node scripts/fazer-icones.js
   No "maskable" a senha é mais pequena, para caber no círculo que o Android garante. Ao mudar o desenho, mudar também os
   nomes dos ficheiros: os aparelhos só vão buscar um ícone novo quando o endereço muda. */
const fs = require("fs"), path = require("path"), { chromium } = require("playwright"), raiz = path.join(__dirname, "..");
const svg = fs.readFileSync(path.join(__dirname, "icone.svg"), "utf8"), menor = svg.replace("scale(1.07)", "scale(.9)");
if (menor === svg) throw new Error("icone.svg sem a escala da senha");
(async () => {
  const b = await chromium.launch();
  for (const [nome, lado, s] of [["icone-senha-192", 192, svg], ["icone-senha-512", 512, svg], ["icone-senha-maskable-512", 512, menor], ["icone-senha-apple", 180, svg]]) {
    const p = await b.newPage({ viewport: { width: lado, height: lado } });
    await p.setContent("<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>" + s);
    await p.screenshot({ path: path.join(raiz, nome + ".png") }); await p.close();
  }
  await b.close();
})();
