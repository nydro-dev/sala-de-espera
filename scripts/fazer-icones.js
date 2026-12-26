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
  /* O dos avisos, para a barra do Android, que só aproveita a silhueta: a senha a branco, com o número recortado, sem fundo. */
  const [senha, riscos, um] = [/<path d="M26 16[^>]*>/, /<path d="M32 26[^>]*>/, /<path fill="#101B36"[^>]*>/].map(r => svg.match(r)[0].replace(/(fill|stroke)="#\w+"/, '$1="#000"'));
  const p = await b.newPage({ viewport: { width: 96, height: 96 } });
  await p.setContent("<style>body{margin:0}svg{display:block;width:96px;height:96px}</style>" + '<svg viewBox="12 12 76 76"><mask id="m">' + senha.replace("#000", "#fff") + riscos + um + '</mask><g transform="rotate(-9 50 50)"><rect width="100" height="100" fill="#fff" mask="url(#m)"/></g></svg>');
  await p.screenshot({ path: path.join(raiz, "icone-aviso.png"), omitBackground: true });
  await b.close();
})();
