const C='boussole-v1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
if(e.request.method!=='GET'||(u.origin!==location.origin&&u.hostname!=='cdn.jsdelivr.net'))return;
e.respondWith(fetch(e.request).then(r=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(e.request,x))}return r}).catch(()=>caches.match(e.request)))});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){}
e.waitUntil(self.registration.showNotification(d.titre||'Boussole',{body:d.corps||'',icon:'icon-192.png',data:d.page||'',vibrate:[120,60,120]}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const p=String(e.notification.data||'').replace(/[^\w/]/g,'');
e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async L=>{if(L[0]){L[0].postMessage({page:p});return L[0].focus()}return clients.openWindow('./index.html#'+p)}))});
