'use strict'
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('push',e=>e.waitUntil(Promise.all([
 self.registration.showNotification('Pembayaran berhasil',{
  body:'Gerobak sudah mengonfirmasi pembayaran. Pesanan masuk tahap pembuatan.',
  icon:'/assets/team-192.png',tag:'syabab-paid',renotify:true
 }),
 self.clients.matchAll({type:'window'}).then(pages=>pages.forEach(p=>p.postMessage('paid')))
])))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil(self.clients.openWindow('/bayar'))
})