// Guarda a app para funcionar offline. Sobe a versão a cada publicação (sala-v40 → sala-v41).
const VERSION = "sala-v40";
const CORE = [
  "./", "index.html", "privacidade.html", "manifest.webmanifest",
  "css/base.css", "css/sala.css", "css/concelho.css", "js/logic/base.js", "js/logic/sudoku.js", "js/logic/minas.js", "js/logic/dobra.js", "js/logic/solitario.js", "js/logic/palavras.js", "js/logic/concelho.js", "js/logic/nata.js", "js/logic/sueca.js", "js/logic/bisca.js", "js/logic/mesa.js",
  "js/core.js", "js/backup.js", "js/online.js", "js/mudanca.js", "js/cartazes.js", "js/mesa.js", "js/mesas.js", "js/app.js", "js/natal.js", "js/painel.js", "js/sala.js", "js/data/concelhos.js", "js/passaporte.js", "js/games/concelho.js", "js/games/sudoku.js", "js/games/minas.js",
  "js/games/dobra.js", "js/games/palavras.js", "js/data/validas.js", "js/data/solucoes.js",
  "js/data/validas-4.js", "js/data/solucoes-4.js", "js/data/validas-6.js", "js/data/solucoes-6.js", "js/data/validas-7.js", "js/data/solucoes-7.js",
  "js/games/casino.js", "js/games/blackjack.js", "js/games/roleta.js",
  "js/games/solitario.js", "js/games/cobra.js", "js/games/nata.js", "js/games/sueca.js", "js/games/bisca.js", "js/amigos.js",
  "fonts/jost.woff2", "fonts/cartaz.woff2",
  "img/parede-dia.webp", "img/parede-noite.webp",
  "img/sala-dia.webp", "img/sala-fim.webp", "img/sala-noite.webp", "img/sala-larga-dia.webp", "img/sala-larga-fim.webp", "img/sala-larga-noite.webp",
  "js/games/bolide.js", "css/bolide.css", "js/bolide/jogo.js", "js/bolide/cena.js", "js/bolide/mundo.js", "js/bolide/terreno.js", "js/bolide/carro.js", "js/bolide/luz.js", "js/bolide/fita.js", "js/bolide/som.js", "js/bolide/motor.js", "js/logic/bolide.js", "js/data/circuito-barlavento.js", "js/data/circuito-barlavento-mapa.js", "js/bolide/cenario-barlavento.js", "js/data/circuito-linha.js", "js/data/circuito-linha-mapa.js", "js/bolide/cenario-linha.js",
  "js/sala3d.js", "js/natal3d.js", "js/presepio3d.js", "js/vendor/three.js",
  "icone-senha-192.png", "icone-senha-512.png", "icone-senha-maskable-512.png", "icone-senha-apple.png"
];

// O alojamento encaminha index.html para "/" e privacidade.html para "privacidade", e o browser recusa abrir uma página
// a partir de uma resposta encaminhada (a app não abria sem rede). Guarda-se uma cópia limpa, lida até ao fim logo que
// chega: com respostas por ler, as ligações ficam ocupadas e as restantes nunca começam.
// As regras de segurança da página (_headers) vão com a cópia.
const limpa = r => r.blob().then(b => {
  const h = { "Content-Type": r.headers.get("Content-Type") || b.type }, regras = r.headers.get("Content-Security-Policy");
  if (regras) h["Content-Security-Policy"] = regras;
  return new Response(b, { headers: h });
});
const guardado = req => caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }));

self.addEventListener("install", e => {
  // "reload" evita apanhar cópias antigas da cache HTTP do browser. Ou entra tudo, ou não entra nada.
  e.waitUntil(
    Promise.all(CORE.map(u => fetch(new Request(u, { cache: "reload" })).then(r => { if (!r.ok) throw new Error(u + ": " + r.status); return limpa(r); })))
      .then(rs => caches.open(VERSION).then(c => Promise.all(rs.map((r, i) => c.put(CORE[i], r)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// A página pergunta a versão em uso (aparece nas definições).
self.addEventListener("message", e => {
  if (e.data === "version" && e.ports && e.ports[0]) e.ports[0].postMessage(VERSION);
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // O servidor (/api) nunca passa pela cache.
  if (url.pathname.startsWith("/api/")) return;

  // Página: rede primeiro (para receber atualizações). Sem rede, ou com a rede parada há 4 segundos, abre a cópia guardada.
  if (req.mode === "navigate") {
    const copia = () => guardado(req).then(r => r || guardado(url.pathname + ".html")).then(r => r || guardado("./"));
    const rede = fetch(req).then(res => {
      // Só a página da app: privacidade.html e moderar.html não podem ficar no lugar dela.
      if (res.ok && /\/(index\.html)?$/.test(url.pathname)) { const nova = res.clone(); caches.open(VERSION).then(c => c.put("./", nova)); }
      return res;
    });
    const espera = new Promise(ok => setTimeout(ok, 4000)).then(copia).then(r => r || rede);
    e.respondWith(Promise.race([rede, espera]).catch(copia)); espera.catch(() => {});
    return;
  }

  // Ficheiros da app: responde com a cópia guardada e atualiza-a em segundo plano.
  if (url.origin === location.origin) {
    e.respondWith(
      caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }).then(hit => {
        const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      }))
    );
    return;
  }
});
