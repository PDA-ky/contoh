'use strict'
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
// Never persist team pages, customer data or POST requests offline.
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate'||new URL(event.request.url).pathname!=='/dashboard')return
 event.respondWith(fetch(event.request).catch(()=>new Response(`<!doctype html><html lang="id"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Syabab Tim</title><body style="font:18px system-ui;padding:10%;color:#153328"><h1>Koneksi terputus</h1><p>Sambungkan kembali internet untuk melihat pesanan terbaru.</p><a href="/dashboard">Coba lagi</a></body></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})))
})
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let notice
 try{
  const res=await fetch('/api/notifications',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:'{}'})
  if(res.ok){
   const recent=(await res.json()).find(n=>Math.abs(Date.now()/1000-n.created)<130)
   if(recent&&!(await self.registration.getNotifications({tag:'syabab-notice-'+recent.id})).length)notice=recent
  }
 }catch{}
 const salary=notice?.kind==='Gaji'
 const title=salary?'Gaji Anda Rp'+notice.amount.toLocaleString('id-ID'):notice?'Laporan gerobak perlu diperiksa':'Pesanan baru • Kebab Syabab'
 const body=salary?(notice.choice==='Simpan'?'Gaji disimpan, uang tetap di kas.':'Gaji tercatat diambil dari kas.'):notice?'Ketuk untuk membuka laporan keuangan.':'Ketuk untuk melihat antrean pesanan.'
 await self.registration.showNotification(title,{
  body,icon:'/assets/team-192.png',tag:notice?'syabab-notice-'+notice.id:'syabab-orders',renotify:true,
  data:{page:notice?'Keuangan':'Pesanan'}
 })
 const tabs=await self.clients.matchAll({type:'window'})
 tabs.filter(tab=>new URL(tab.url).pathname==='/dashboard').forEach(tab=>tab.postMessage(salary?'wage-notice':notice?'finance-notice':'incoming'))
})()))
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil((async()=>{
  const tabs=await self.clients.matchAll({type:'window'})
  const tab=tabs.find(t=>new URL(t.url).pathname==='/dashboard')
  const page=event.notification.data?.page==='Keuangan'?'Keuangan':'Pesanan'
  if(tab){tab.postMessage(page==='Keuangan'?'show-finance':'show-orders');return tab.focus()}
  return self.clients.openWindow('/dashboard?tab='+page)
 })())
})
