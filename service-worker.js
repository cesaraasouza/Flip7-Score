const CACHE_NAME='flip7-score-v2-final';
const ASSETS=['./','./index.html','./style.css','./app.js','./manifest.json','./logo.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{e.respondWith(fetch(e.request).then(resp=>{if(e.request.method==='GET'&&resp.ok&&!e.request.url.includes('version.json')){const copy=resp.clone();caches.open(CACHE_NAME).then(c=>c.put(e.request,copy));}return resp;}).catch(()=>caches.match(e.request)));});
