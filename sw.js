const C='boussole-v3';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(async k=>{const a=k.find(x=>x!==C);if(a&&!k.includes(C)){const o=await caches.open(a),n=await caches.open(C);for(const q of await o.keys())n.put(q,await o.match(q))}return Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))}).then(()=>clients.claim())));
const garde=(q,r)=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(q,x))}return r};
// une version plus recente vient d'arriver : l'appli est prevenue
const version=t=>+(/const VER=(\d+)/.exec(t)||[])[1]||0;
async function frais(q,old){const av=old&&old.clone(),r=await fetch(q);if(!r.ok)return r;const c=await caches.open(C),a=r.clone();if(av){const[x,y]=await Promise.all([av.text(),r.clone().text()]);await c.put(q,a);if(version(y)>version(x)){await new Promise(f=>setTimeout(f,1500));for(const w of await clients.matchAll({type:'window',includeUncontrolled:true}))w.postMessage({maj:version(y)})}}else await c.put(q,a);return r}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),q=e.request;
if(q.method!=='GET'||(u.origin!==location.origin&&u.hostname!=='cdn.jsdelivr.net'))return;
// bibliotheques a version fixe : une seule fois sur Internet
if(u.hostname==='cdn.jsdelivr.net')return e.respondWith(caches.match(q).then(r=>r||fetch(q).then(r=>garde(q,r))));
if(u.search.startsWith('?v=')&&!/\.png$/.test(u.pathname))return e.respondWith(fetch(q));
// l'appli : la copie du telephone s'ouvre tout de suite, la nouvelle version se prepare derriere
e.respondWith(caches.match(q,{ignoreSearch:q.mode==='navigate'}).then(old=>{if(!old)return fetch(q).then(r=>garde(q,r));e.waitUntil(frais(q,old).catch(()=>{}));return old}))});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){}
e.waitUntil(self.registration.showNotification(d.titre||'Boussole',{body:d.corps||'',icon:'icon-192.png',data:d.page||'',vibrate:[120,60,120]}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const p=String(e.notification.data||'').replace(/[^\w/]/g,'');
e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async L=>{if(L[0]){L[0].postMessage({page:p});return L[0].focus()}return clients.openWindow('./index.html#'+p)}))});
