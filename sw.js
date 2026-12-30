const C='boussole-v2';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
const garde=(q,r)=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(q,x))}return r};
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),q=e.request;
if(q.method!=='GET'||(u.origin!==location.origin&&u.hostname!=='cdn.jsdelivr.net'))return;
// bibliotheques a version fixe : une seule fois sur Internet
if(u.hostname==='cdn.jsdelivr.net')return e.respondWith(caches.match(q).then(r=>r||fetch(q).then(r=>garde(q,r))));
if(u.search.startsWith('?v=')&&!/\.png$/.test(u.pathname))return e.respondWith(fetch(q));
// l'appli : Internet d'abord, mais 1,5 s au maximum si une copie existe
const net=fetch(q).then(r=>garde(q,r));e.waitUntil(net.catch(()=>{}));
e.respondWith(caches.match(q).then(old=>old?Promise.race([net.catch(()=>old),new Promise(f=>setTimeout(()=>f(old),1500))]):net))});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){}
e.waitUntil(self.registration.showNotification(d.titre||'Boussole',{body:d.corps||'',icon:'icon-192.png',data:d.page||'',vibrate:[120,60,120]}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const p=String(e.notification.data||'').replace(/[^\w/]/g,'');
e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async L=>{if(L[0]){L[0].postMessage({page:p});return L[0].focus()}return clients.openWindow('./index.html#'+p)}))});
