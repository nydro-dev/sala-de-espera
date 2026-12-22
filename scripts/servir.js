/* Servidor de ficheiros local para os testes e para as fotografias da sala. */
const http = require("http"), fs = require("fs"), path = require("path"), raiz = path.join(__dirname, "..");
const TIPO = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
module.exports = () => new Promise(ok => {
  const s = http.createServer((q, r) => {
    let f = decodeURIComponent(new URL(q.url, "http://x").pathname); if (f === "/") f = "/index.html";
    const c = path.join(raiz, f); if (!c.startsWith(raiz + path.sep) || !fs.existsSync(c) || fs.statSync(c).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "Content-Type": TIPO[path.extname(c)] || "application/octet-stream", "Cache-Control": "no-store" }); fs.createReadStream(c).pipe(r);
  }).listen(0, "127.0.0.1", () => ok({ url: "http://127.0.0.1:" + s.address().port + "/", fechar: () => s.close() }));
});
