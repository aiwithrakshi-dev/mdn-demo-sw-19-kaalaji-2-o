/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
const CACHE='kaalaji-shell-v1';
self.addEventListener('install',event=>{self.skipWaiting();event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(['/logo.svg','/icon-192.png','/manifest.webmanifest'])))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))));self.clients.claim()});
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')||url.pathname.startsWith('/manus-storage/'))return;if(['/logo.svg','/icon-192.png','/manifest.webmanifest'].includes(url.pathname))event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)))});
self.addEventListener('push',event=>{const data=event.data?.json()||{title:'Kaalaji care update',body:'Open your family app to read the latest update.'};event.waitUntil(self.registration.showNotification(data.title,{body:data.body,icon:'/icon-192.png',data:{url:'/app/alerts'}}))});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(self.clients.openWindow('/app/alerts'))});
