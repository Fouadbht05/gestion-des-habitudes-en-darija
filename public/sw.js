// Opens without a connection, and shows the reminders the server sends.
const C="awaydi-1",F=["/","/app.css","/dialects.js","/content.js","/carpet.js","/platform-server.js","/app.js","/icon-192.png"];
addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));skipWaiting()});
addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||!F.includes(u.pathname))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(C).then(x=>x.put(u.pathname,c)))}return r}).catch(()=>caches.match(u.pathname)))});
addEventListener("push",e=>{const m=e.data.json();e.waitUntil(registration.showNotification(m.title,{body:m.body,icon:"/icon-192.png",badge:"/icon-192.png",tag:m.tag,dir:"rtl",lang:"ar"}))});
addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(clients.matchAll({type:"window"}).then(w=>w[0]?w[0].focus():clients.openWindow("/#today")))});
