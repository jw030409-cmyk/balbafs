/* 발바FS 서비스 워커 — 인터넷이 되면 항상 최신 앱을, 안 되면 저장해 둔 앱을 열어요 */
const VERSION = 'balbafs-v5';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, {cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'balbafs-fonts').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
self.addEventListener('fetch', e => {
  const req = e.request; if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'){
    e.respondWith(caches.open('balbafs-fonts').then(async c => { const hit = await c.match(req); if(hit) return hit; try{ const r = await fetch(req); c.put(req, r.clone()); return r; }catch(err){ return Response.error(); } }));
    return;
  }
  if(url.origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if(isPage){
    /* network first: a fresh deploy shows up on the next open */
    e.respondWith(caches.open(VERSION).then(async c => {
      try{ const r = await timeout(fetch(req, {cache:'no-cache'}), 4000); if(r && r.ok){ c.put('./index.html', r.clone()); return r; } throw 0; }
      catch(err){ return (await c.match('./index.html')) || (await c.match(req)) || Response.error(); }
    }));
    return;
  }
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(req, {ignoreSearch:true});
    const net = fetch(req).then(r => { if(r && r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || Response.error();
  }));
});
