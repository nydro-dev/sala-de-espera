// Guarda a app para funcionar offline e para abrir logo. Sobe a versão a cada publicação (sala-v73 → sala-v74).
// O que se guardou numa versão não muda até à seguinte: por isso scripts/publicar.sh escreve em CONTEUDO um resumo dos
// ficheiros publicados, e uma alteração chega a toda a gente mesmo que o número tenha ficado por subir.
const VERSION = "sala-v74", CONTEUDO = "";
const GUARDA = VERSION + (CONTEUDO && "-" + CONTEUDO);
const CORE = [
  "./", "index.html", "privacidade.html", "manifest.webmanifest",
  "css/base.css", "css/sala.css", "css/concelho.css", "css/trofeus.css", "css/epoca.css", "css/deitado.css", "js/logic/base.js", "js/logic/sudoku.js", "js/logic/minas.js", "js/logic/dobra.js", "js/logic/solitario.js", "js/logic/palavras.js", "js/logic/concelho.js", "js/logic/nata.js", "js/logic/sueca.js", "js/logic/bisca.js", "js/logic/domino.js", "js/logic/mesa.js", "js/logic/fantasma.js", "js/logic/progresso.js", "js/logic/epoca.js",
  "js/core.js", "js/backup.js", "js/online.js", "js/mudanca.js", "js/cartazes.js", "js/mesa.js", "js/mesa-domino.js", "js/mesas.js", "js/app.js", "js/natal.js", "js/painel.js", "js/pecas.js", "js/epoca.js", "js/trofeus.js", "js/progresso.js", "js/sala.js", "js/data/concelhos.js", "js/passaporte.js", "js/games/concelho.js", "js/games/sudoku.js", "js/games/minas.js",
  "js/games/dobra.js", "js/games/palavras.js", "js/data/validas.js", "js/data/solucoes.js",
  "js/data/validas-4.js", "js/data/solucoes-4.js", "js/data/validas-6.js", "js/data/solucoes-6.js", "js/data/validas-7.js", "js/data/solucoes-7.js",
  "js/games/casino.js", "js/games/blackjack.js", "js/games/roleta.js",
  "js/games/solitario.js", "js/games/cobra.js", "js/games/nata.js", "js/games/sueca.js", "js/games/bisca.js", "js/games/domino.js", "css/domino.css", "img/marmore-dia.webp", "img/marmore-noite.webp", "js/fantasma.js", "js/amigos.js", "js/avisos.js",
  "fonts/jost.woff2", "fonts/cartaz.woff2",
  "img/parede-dia.webp", "img/parede-noite.webp",
  "img/sala-dia.webp", "img/sala-fim.webp", "img/sala-noite.webp", "img/sala-larga-dia.webp", "img/sala-larga-fim.webp", "img/sala-larga-noite.webp",
  "js/volante.js",
  "js/games/bolide.js", "css/bolide.css", "js/bolide/jogo.js", "js/bolide/cena.js", "js/bolide/mundo.js", "js/bolide/terreno.js", "js/bolide/carro.js", "js/bolide/luz.js", "js/bolide/fita.js", "js/bolide/som.js", "js/bolide/motor.js", "js/bolide/corrida.js", "js/bolide/rivais.js", "js/logic/bolide.js", "js/logic/corrida.js", "js/data/circuito-barlavento.js", "js/data/circuito-barlavento-mapa.js", "js/bolide/cenario-barlavento.js", "js/data/circuito-linha.js", "js/data/circuito-linha-mapa.js", "js/bolide/cenario-linha.js",
  "js/games/rali.js", "css/rali.css", "js/rali/jogo.js", "js/rali/cena.js", "js/rali/serra.js", "js/rali/noite.js", "js/rali/carro.js", "js/rali/mapa.js", "js/rali/navegador.js", "js/rali/som.js", "js/rali/motor.js", "js/logic/rali.js", "js/data/rali.js", "js/data/rali-voz.js", "sons/rali-navegador.mp3", "js/data/rali-chao.js", "sons/rali-chao.mp3",
  "js/games/divida.js", "css/divida.css", "js/logic/divida.js", "js/divida/jogo.js", "js/divida/cena.js", "js/divida/arvores.js", "js/divida/aviso.js", "js/divida/cabina.js", "js/divida/carros.js", "js/divida/casas.js", "js/divida/cidade.js", "js/divida/estrada.js", "js/divida/fitas.js", "js/divida/folhagem.js", "js/divida/gente.js", "js/divida/historia.js", "js/divida/leve.js", "js/divida/longe.js", "js/divida/malha.js", "js/divida/montras.js", "js/divida/motor.js", "js/divida/mundo.js", "js/divida/nelinho.js", "js/divida/noite.js", "js/divida/obras.js", "js/divida/obreiro.js", "js/divida/pacote.js", "js/divida/relva.js", "js/divida/ronco.js", "js/divida/rua.js", "js/divida/som.js", "js/divida/terra.js", "js/divida/texturas.js", "js/divida/tinta.js", "js/vendor/tres.js",
  "js/games/onda.js", "css/onda.css", "js/onda/jogo.js", "js/onda/cena.js", "js/onda/mar.js", "js/onda/luz.js", "js/onda/lugar.js", "js/onda/surfista.js", "js/onda/som.js", "js/logic/onda.js", "js/data/onda.js",
  "js/games/fuga.js", "css/fuga.css", "js/logic/fuga.js", "js/data/fuga-niveis.js", "js/logic/fuga-dia.js", "js/data/fuga-dias.js", "js/fuga/jogo.js", "js/fuga/cena.js", "js/fuga/obra.js", "js/fuga/gente.js", "js/fuga/som.js",
  "js/sala3d.js", "js/natal3d.js", "js/presepio3d.js", "js/vendor/three.js",
  "icone-senha-192.png", "icone-senha-512.png", "icone-senha-maskable-512.png", "icone-senha-apple.png", "icone-aviso.png"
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
const guardado = req => caches.open(GUARDA).then(c => c.match(req, { ignoreSearch: true }));

self.addEventListener("install", e => {
  // "no-cache" confirma cada ficheiro com o servidor e só traz os que mudaram. Ou entra tudo, ou não entra nada.
  e.waitUntil(
    Promise.all(CORE.map(u => fetch(new Request(u, { cache: "no-cache" })).then(r => { if (!r.ok) throw new Error(u + ": " + r.status); return limpa(r); })))
      .then(rs => caches.open(GUARDA).then(c => Promise.all(rs.map((r, i) => c.put(CORE[i], r)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== GUARDA && k !== "sala-delaes") /* o mundo da Dívida (js/divida/pacote.js) não muda com a versão */.map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// A página pergunta a versão em uso (aparece nas definições).
self.addEventListener("message", e => {
  if (e.data === "version" && e.ports && e.ports[0]) e.ports[0].postMessage(VERSION);
});

// Avisos dos duelos (js/avisos.js liga-os, server/lib/avisos.js manda-os): { t: título, c: texto, g: grupo }.
// Cada um que chega tem de se mostrar, senão o iPhone tira a autorização. O mais recente do mesmo grupo toma o lugar do anterior.
const janelas = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });
self.addEventListener("push", e => {
  let a = {}; try { a = e.data.json() || {}; } catch (x) {}
  e.waitUntil(Promise.all([
    self.registration.showNotification(String(a.t || "Sala de Espera"), { body: String(a.c || "Há novidades nos teus duelos."), icon: "icone-senha-192.png", badge: "icone-aviso.png", lang: "pt-PT", tag: String(a.g || "duelo"), renotify: true }),
    janelas().then(l => l.forEach(j => j.postMessage({ aviso: "chegou" })))
  ]));
});
// Tocar num aviso abre a janela Amigos: na app, se já estiver aberta, sem perder o jogo que lá esteja.
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(janelas().then(l => {
    const app = l.filter(j => /\/(index\.html)?$/.test(new URL(j.url).pathname)), j = app.find(x => x.visibilityState === "visible") || app[0];
    return j ? j.focus().catch(() => j).then(x => (x || j).postMessage({ aviso: "abre" })) : self.clients.openWindow("./#/amigos");
  }));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // O servidor (/api) nunca passa pela cache; os ficheiros grandes da Dívida (delaes/) têm a sua, em js/divida/pacote.js.
  if (url.pathname.startsWith("/api/") || url.pathname.includes("/delaes/")) return;

  // A página da app abre da cópia guardada, sem esperar pela rede. As novidades chegam pelo sw.js, que o browser confirma a
  // cada abertura: instala-se a versão nova inteira e aparece a barra "Atualizar". Página, estilos e código são sempre da mesma versão.
  if (req.mode === "navigate") {
    const app = /\/(index\.html)?$/.test(url.pathname);
    if (app) { e.respondWith(guardado("./").then(r => r || fetch(req))); return; }
    // As outras (privacidade, moderar): rede primeiro; sem rede, ou com ela parada há 4 segundos, a cópia guardada, se houver.
    const copia = () => guardado(req).then(r => r || guardado(url.pathname + ".html"));
    const rede = fetch(req), espera = new Promise(ok => setTimeout(ok, 4000)).then(copia).then(r => r || rede);
    e.respondWith(Promise.race([rede, espera]).catch(() => copia().then(r => r || guardado("./")))); espera.catch(() => {});
    return;
  }

  // Ficheiros da app: a cópia guardada, sem voltar a perguntar. O que não vem em CORE (as fotografias do Natal) guarda-se da primeira vez.
  if (url.origin === location.origin) {
    e.respondWith(guardado(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok && res.status === 200 && !url.pathname.endsWith("/sw.js")) { const nova = res.clone(); e.waitUntil(caches.open(GUARDA).then(c => c.put(req, nova))); }
      return res;
    })));
  }
});
