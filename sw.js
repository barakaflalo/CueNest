/* ── AppNest · Cloudflare Pages fix (Oct 2026) ──
   Cloudflare redirects *.html to clean URLs (/index.html -> /). Chrome refuses a
   "redirected" response that a Service Worker hands to a page load (ERR_FAILED).
   This strips the redirect flag from every response the SW fetches or reads from cache. */
(function(){
  var NB={101:1,204:1,205:1,304:1};
  function clean(r){
    if(!r||!r.redirected||NB[r.status])return r;
    return r.blob().then(function(b){return new Response(b,{status:r.status,statusText:r.statusText,headers:r.headers});});
  }
  var _fetch=self.fetch.bind(self);
  self.fetch=function(input,init){
    if(input&&typeof input==='object'&&input.mode==='navigate')input=input.url;
    return _fetch(input,init).then(clean);
  };
  var cm=Cache.prototype.match;
  Cache.prototype.match=function(){return cm.apply(this,arguments).then(clean);};
  var sm=CacheStorage.prototype.match;
  CacheStorage.prototype.match=function(){return sm.apply(this,arguments).then(clean);};
})();

/* CueNest service worker — network-first for pages (never a bare error), cache-first for files */
const VERSION = 'cuenest-2.2.0';
const CORE = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png', 'privacy_policy.html'];
const ART = ["art/hero-c3.webp","art/hero-p10.webp","art/hero-p14.webp","art/hero-p8.webp","art/hero-p9.webp","art/hero-pb.webp","art/hero-snk.webp","art/hero-snk6.webp","art/room-arena.webp","art/room-club.webp","art/room-sky.webp","art/snk-cue.webp","art/snk-felt.webp","art/snk-wood.webp","art/tile-c3.webp","art/tile-p10.webp","art/tile-p14.webp","art/tile-p8.webp","art/tile-p9.webp","art/tile-pb.webp","art/tile-snk.webp","art/tile-snk6.webp","cue3d.js","cast/av-01-happy.webp","cast/av-01-think.webp","cast/av-01-upset.webp","cast/av-01.webp","cast/av-02-happy.webp","cast/av-02-think.webp","cast/av-02-upset.webp","cast/av-02-wow.webp","cast/av-02.webp","cast/av-03-happy.webp","cast/av-03-think.webp","cast/av-03-upset.webp","cast/av-03-wow.webp","cast/av-03.webp","cast/av-04-happy.webp","cast/av-04-think.webp","cast/av-04-upset.webp","cast/av-04.webp","cast/av-05-happy.webp","cast/av-05-think.webp","cast/av-05-upset.webp","cast/av-05.webp","cast/av-06-happy.webp","cast/av-06-think.webp","cast/av-06-upset.webp","cast/av-06.webp","cast/av-07-happy.webp","cast/av-07-think.webp","cast/av-07-upset.webp","cast/av-07.webp","cast/av-08-happy.webp","cast/av-08-think.webp","cast/av-08-upset.webp","cast/av-08.webp","cast/av-09-happy.webp","cast/av-09-think.webp","cast/av-09-upset.webp","cast/av-09.webp","cast/av-10-happy.webp","cast/av-10-think.webp","cast/av-10-upset.webp","cast/av-10.webp","cast/av-11-happy.webp","cast/av-11-think.webp","cast/av-11-upset.webp","cast/av-11-wow.webp","cast/av-11.webp","cast/av-12-happy.webp","cast/av-12-think.webp","cast/av-12-upset.webp","cast/av-12.webp","room/arena.webp","room/club.webp","room/sky.webp"];
const ROOT = new URL('./', self.registration.scope).pathname;
// Cloudflare Pages answers a file it does not have (yet) with the home page and status 200. Such an answer must never be kept or handed out as a picture or a script.
const isPage = u => { const p = new URL(u, self.registration.scope).pathname; return p.endsWith('/') || /\.html$/.test(p) || !/\.[a-z0-9]+$/i.test(p); };
const good = (u, r) => !!r && r.ok && (isPage(u) || !/text\/html/i.test(r.headers.get('content-type') || ''));
const keep = (c, u) => fetch(u, { cache: 'no-cache' }).then(r => good(u, r) ? c.put(u, r) : null);
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => Promise.allSettled(CORE.concat(ART).map(u => keep(c, u)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
function offlinePage() {
  const html = '<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CueNest</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0d;color:#f4efe3;font:18px system-ui,sans-serif;text-align:center"><div><div style="font-size:64px">🎱</div><h1 style="color:#e8b84a;font-size:26px">אין חיבור לאינטרנט</h1><p>CueNest ייפתח ברגע שהחיבור יחזור.<br><span style="opacity:.7">No internet connection right now.</span></p><button onclick="location.reload()" style="font:inherit;padding:12px 26px;border-radius:12px;border:0;background:#e8b84a;color:#1a1405;font-weight:700">נסה שוב · Retry</button></div></body></html>';
  return Promise.resolve(new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
}
function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    const isRoot = url.origin === location.origin && (url.pathname === ROOT || url.pathname === ROOT + 'index.html');
    e.respondWith(Promise.race([fetch(req), timeout(4000)]).then(res => { if (res && res.ok && isRoot) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./', copy)).catch(() => {}); } return res; })
      .catch(() => caches.open(VERSION).then(c => isRoot ? c.match('./') : c.match(req, { ignoreSearch: true })).then(hit => hit || offlinePage())));
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }).then(hit => good(req.url, hit) ? hit : fetch(req).then(res => { if (good(req.url, res)) { c.put(req, res.clone()).catch(() => {}); return res; } return res && res.ok ? new Response('', { status: 404 }) : res; }))).catch(() => fetch(req)));
    return;
  }
  // PeerJS (CDN): keep a copy so the online room can start next time
  if (/cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com/.test(url.hostname)) {
    e.respondWith(fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {}); } return res; }).catch(() => caches.match(req).then(hit => hit || Promise.reject(new Error('offline')))));
  }
});
