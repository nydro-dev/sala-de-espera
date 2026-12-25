/* Servidor de ficheiros local para os testes e para as fotografias da sala. Encaminha como o alojamento a sério:
   index.html vai para "/" e pagina.html vai para "pagina". "demora" (ms) atrasa a página, para imitar uma rede parada. */
const http = require("http"), fs = require("fs"), path = require("path"), raiz = path.join(__dirname, "..");
/* As mesmas regras de segurança do alojamento, para os testes darem por um bloqueio. */
const REGRAS = Object.fromEntries(fs.readFileSync(path.join(raiz, "_headers"), "utf8").split("\n").filter(l => /^ +\S/.test(l)).map(l => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
const TIPO = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webp": "image/webp", ".mp3": "audio/mpeg", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
module.exports = () => new Promise(ok => {
  const eu = { demora: 0 };
  const s = http.createServer((q, r) => {
    let f = decodeURIComponent(new URL(q.url, "http://x").pathname); const limpo = f.replace(/(index)?\.html$/, "");
    if (f !== limpo) { r.writeHead(308, { Location: limpo }); return r.end(); }
    if (f === "/") f = "/index.html"; else if (!path.extname(f) && fs.existsSync(path.join(raiz, f + ".html"))) f += ".html";
    if (f === "/index.html" && eu.demora) return void setTimeout(() => r.destroy(), eu.demora).unref();
    const c = path.join(raiz, f); if (!c.startsWith(raiz + path.sep) || !fs.existsSync(c) || fs.statSync(c).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "Content-Type": TIPO[path.extname(c)] || "application/octet-stream", "Cache-Control": "no-store", ...REGRAS }); fs.createReadStream(c).pipe(r);
  }).listen(0, "127.0.0.1", () => ok(Object.assign(eu, { url: "http://127.0.0.1:" + s.address().port + "/", fechar: () => { s.close(); s.closeAllConnections(); } })));
});
