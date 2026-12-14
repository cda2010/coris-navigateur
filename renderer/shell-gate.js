/** Script de référence pour les index.html des apps payment-2. */
(function () {
  var shell = window.fortexiShell;
  var uaOk = /FortexiBrowser\//.test(navigator.userAgent || "");
  if (shell && shell.present === true && uaOk) return;
  try {
    window.stop();
  } catch (e) {}
  var mark =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
    '<path d="M32 6c7.5 3.2 16.5 6.2 19 7.2 1 .4 1.6 1.3 1.6 2.3v15.8c0 13.2-8.2 22.4-20.6 26.2C19.6 53.7 11.4 44.5 11.4 31.3V15.5c0-1 .6-1.9 1.6-2.3C15.5 12.2 24.5 9.2 32 6z" fill="#0B1220"/>' +
    '<path d="M32 10c6.4 2.7 13.8 5.2 16 6.1.5.2.8.7.8 1.2v14c0 10.8-6.6 18.4-16.8 21.6C21.8 49.7 15.2 42.1 15.2 31.3v-14c0-.5.3-1 .8-1.2C18.2 15.2 25.6 12.7 32 10z" fill="#122033" stroke="#3B82F6" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<rect x="23.5" y="20" width="5.2" height="24" rx="2.6" fill="#F8FAFC"/>' +
    '<rect x="23.5" y="20" width="17.5" height="5.2" rx="2.6" fill="#F8FAFC"/>' +
    '<rect x="23.5" y="30.2" width="13.2" height="5" rx="2.5" fill="#F8FAFC"/>' +
    '<path d="M36.5 36.5c3.8 0 7.6.8 10.5 2.4-2.6 2.8-5.8 5.4-9.2 7.2 1.2-2.8 1.6-5.8 1.2-8.6 1.8-.6 3.8-1 5.8-1-2.8-.2-5.6-.2-8.3 0z" fill="#00D9C0"/>' +
    '<circle cx="44.5" cy="39.2" r="2.2" fill="#60A5FA"/>' +
    "</svg>";
  document.documentElement.innerHTML =
    '<head><meta charset="utf-8"><title>Fortexi Browser requis</title>' +
    '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600&family=Plus+Jakarta+Sans:wght@700;800&display=swap" rel="stylesheet">' +
    "<style>html,body{margin:0;min-height:100%;}body{display:grid;place-items:center;" +
    "font-family:Inter,sans-serif;background:linear-gradient(155deg,#e8eef8,#F8FAFC 42%,#e6f7f4);color:#0B1220}" +
    ".box{max-width:28rem;padding:2rem;text-align:center}" +
    ".mark{width:56px;height:56px;margin:0 auto 1rem;display:block}" +
    "h1{margin:0 0 .5rem;font-family:'Plus Jakarta Sans',sans-serif;font-size:1.5rem;letter-spacing:-.03em}" +
    "p{margin:0;color:#64748b;line-height:1.45}</style></head>" +
    '<body><div class="box">' +
    mark +
    "<h1>Fortexi Browser requis</h1>" +
    "<p>Cette application ne s’ouvre que dans <strong>Fortexi Browser</strong>.</p>" +
    "</div></body>";
  throw new Error("Fortexi Browser requis");
})();
