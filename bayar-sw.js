'use strict'
importScripts('/tahap.js?v=1')
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
async function alertCustomer(){
 const pages=await self.clients.matchAll({type:'window'})
 let ticket,stage
 try{
  const sub=await self.registration.pushManager.getSubscription()
  const response=await fetch('/api/updates',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:sub.endpoint})})
  if(response.ok)({ticket,stage}=await response.json())
 }catch{}
 const [title,body]=stages[stage]||['Status pesanan berubah','Ketuk untuk melihat pembaruan.']
 const id=Number.isSafeInteger(ticket)?ticket:0
 for(const p of pages)p.postMessage({type:'update',id})
 await self.registration.showNotification(title,{
  body:(id?'KS-'+id+' · ':'')+body,icon:'/assets/team-192.png',
  tag:'ks-'+id+'-'+(stage||'update'),renotify:true,
  data:{id},...(pages.some(p=>p.focused&&p.visibilityState==='visible')?{silent:true}:{})
 })
}
self.addEventListener('push',e=>e.waitUntil(alertCustomer()))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 const id=e.notification.data?.id
 e.waitUntil(self.clients.openWindow('/bayar'+(Number.isSafeInteger(id)&&id?'?ks='+id:'')))
})