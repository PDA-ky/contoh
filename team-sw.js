'use strict'
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
// Never persist team pages, customer data or POST requests offline.
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate'||new URL(event.request.url).pathname!=='/dashboard')return
 event.respondWith(fetch(event.request).catch(()=>new Response(`<!doctype html><html lang="id"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Syabab Tim</title><body style="font:18px system-ui;padding:10%;color:#153328"><h1>Koneksi terputus</h1><p>Sambungkan kembali internet untuk melihat pesanan terbaru.</p><a href="/dashboard">Coba lagi</a></body></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})))
})
self.addEventListener('push',event=>event.waitUntil(Promise.all([
 self.registration.showNotification('Pesanan baru • Kebab Syabab',{
  body:'Ketuk untuk melihat antrean pesanan.',icon:'/assets/team-192.png',tag:'syabab-orders',renotify:true
 }),
 self.clients.matchAll({type:'window'}).then(tabs=>tabs.forEach(tab=>tab.postMessage('incoming')))
])))
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil((async()=>{
  const tabs=await self.clients.matchAll({type:'window'})
  const tab=tabs.find(t=>new URL(t.url).pathname==='/dashboard')
  if(tab){tab.postMessage('show-orders');return tab.focus()}
  return self.clients.openWindow('/dashboard?tab=Pesanan')
 })())
})
