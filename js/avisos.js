/* Sala de Espera — avisos no telemóvel: um amigo desafiou-me, ou acabou um duelo comigo.
   Só para quem tem conta e os liga (Definições ou Amigos), um aparelho de cada vez. Com a app fechada, quem os recebe e mostra é o
   sw.js; quem os manda é server/lib/avisos.js. No iPhone só existem na app instalada (iOS 16.4 ou mais recente).
   sde:avisos = { de: alcunha, destino, s: fim do código da sessão, em } quando estão ligados neste aparelho. */
(function () {
  "use strict";
  const { el, toast, store, sound, standalone } = Sala, OL = Sala.online;
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const HA = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const TEXTO = "Quando um amigo te desafia ou joga um duelo contigo, mesmo com a app fechada.";
  const REPETE = 7 * 864e5; /* de semana a semana confirma-se ao servidor que este aparelho continua à espera de avisos */

  const eu = () => (OL.conta() || {}).alcunha || "", fimS = () => (OL.sessao() || "").slice(-6);
  const guardado = () => store.get("avisos", null);
  const ligados = () => { const g = guardado(); return !!(HA && g && OL.ligado() && g.de === eu() && Notification.permission === "granted"); };

  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  /* O service worker regista-se uns segundos depois de a app abrir; se não vier, não se fica à espera para sempre. */
  const sw = () => Promise.race([navigator.serviceWorker.ready, new Promise((ok, nao) => setTimeout(() => nao(new Error("sem service worker")), 12000))]);

  /* Inscreve o aparelho (ou aproveita a inscrição que já tem, se for da mesma chave) e diz ao servidor. */
  async function inscreve(prova) {
    const s = OL.sessao(), k = await OL.api("GET", "avisos", null, s);
    if (!k.ok) return k;
    const chave = unb64(k.data.chave), pm = (await sw()).pushManager;
    let i = await pm.getSubscription();
    if (i && i.options.applicationServerKey && b64(i.options.applicationServerKey) !== k.data.chave) { await i.unsubscribe(); i = null; }
    if (!i) i = await pm.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
    const r = await OL.api("POST", "avisos", { destino: i.endpoint, chave: b64(i.getKey("p256dh")), segredo: b64(i.getKey("auth")), prova }, s);
    if (r.ok && s === OL.sessao()) store.set("avisos", { de: eu(), destino: i.endpoint, s: fimS(), em: Date.now() });
    else await i.unsubscribe().catch(() => {});
    return r;
  }
  async function liga() {
    /* A pergunta do sistema tem de vir logo do toque: o iPhone não a mostra se antes se esperar por alguma coisa. */
    const p = await Notification.requestPermission();
    if (p !== "granted") { toast(p === "denied" ? "Os avisos estão bloqueados. Liga-os nas definições do aparelho, em Notificações." : "Sem a tua autorização, não há avisos.", 5000); return false; }
    let r; try { r = await inscreve(true); } catch (e) { r = { ok: false, status: 1, data: {} }; }
    if (r.status === 401) { OL.sessaoTerminou(); return false; }
    if (!r.ok) { toast(OL.erroDe(r, "Este aparelho não conseguiu ligar os avisos. Tenta outra vez."), 5000); return false; }
    sound.sino(); toast("Avisos ligados neste aparelho."); return true;
  }
  /* Deixa de receber: neste aparelho, logo; no servidor também, se houver rede (sem ela, o destino deixa de existir e ele apaga-o). */
  async function esquece() {
    if (!guardado()) return; store.del("avisos");
    try { const r = await navigator.serviceWorker.getRegistration(), i = r && await r.pushManager.getSubscription(); if (i) await i.unsubscribe(); } catch (e) {}
  }
  async function desliga() { const s = OL.sessao(); await Promise.all([esquece(), OL.api("DELETE", "avisos", null, s)]); toast("Avisos desligados neste aparelho."); }

  /* Ao abrir a app e ao entrar na conta: se a sessão ou a inscrição mudaram, diz-se ao servidor. */
  let aVer = false;
  async function acerta() {
    const g = guardado(); if (!HA || !g || aVer || !OL.ligado()) return;
    if (g.de !== eu() && g.s !== fimS()) return void esquece(); /* outra conta; quem só mudou de alcunha tem a mesma sessão */
    if (Notification.permission !== "granted") { await esquece(); return void OL.api("DELETE", "avisos", null, OL.sessao()); }
    aVer = true;
    try {
      const i = await (await sw()).pushManager.getSubscription();
      if (!i || i.endpoint !== g.destino || g.s !== fimS() || g.de !== eu() || Date.now() - g.em > REPETE) await inscreve(false);
    } catch (e) {} finally { aVer = false; }
  }

  /* A linha com o interruptor, para as Definições e para Amigos. Null quando não há nada a dizer. */
  let aMudar = null; /* para onde vai o interruptor, enquanto se espera: a janela pode ser desenhada outra vez a meio */
  function campo(id) {
    if (!OL.ligado()) return null;
    const falta = IOS && !standalone() ? "No iPhone e no iPad, só com a app instalada: no Safari, toca em Partilhar e em “Adicionar ao ecrã principal”." :
      !HA ? (IOS ? "Precisam do iOS 16.4 ou mais recente." : "") : Notification.permission === "denied" ? "Estão bloqueados. Liga-os nas definições do aparelho ou do browser, em Notificações." : null;
    if (falta === "") return null;
    const f = el("div", { class: "field" }, '<div><span class="lbl" id="' + id + '">Avisos dos duelos</span><small>' + (falta || TEXTO) + "</small></div>");
    if (falta) return f;
    const b = el("button", { type: "button", class: "switch", role: "switch", "aria-checked": String(aMudar == null ? ligados() : aMudar), "aria-labelledby": id });
    b.onclick = async () => {
      if (aMudar != null) return; aMudar = !ligados(); b.setAttribute("aria-checked", String(aMudar));
      try { await (aMudar ? liga() : desliga()); } catch (e) {}
      aMudar = null; b.setAttribute("aria-checked", String(ligados()));
    };
    f.appendChild(b); return f;
  }

  /* Recados do sw.js: chegou um aviso com a app aberta (a lista atualiza-se), ou tocou-se num (abre-se Amigos, por cima do que estiver). */
  if (HA) navigator.serviceWorker.addEventListener("message", e => {
    const a = e.data && e.data.aviso; if (!a) return;
    if (a === "abre") Sala.amigos.mostrar(); else Sala.amigos.atualiza(true);
  });
  Sala.avisos = { campo, ligados, acerta, esquece };
  setTimeout(acerta, 5000);
})();
