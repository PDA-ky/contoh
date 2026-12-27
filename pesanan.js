'use strict'
let installPrompt, registration, ctx, lastWeb=0, listening=false, polling=false, pushEnabled=false, sound=true, alertTimer, orderFilter='Aktif'
const inApp=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone
const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('/team-sw.js',{scope:'/dashboard',updateViaCache:'none'})
  .then(()=>navigator.serviceWorker.ready).then(reg=>{registration=reg}).catch(()=>{})
 navigator.serviceWorker.addEventListener('message',e=>{
  if(e.data==='incoming')checkAlerts()
  if(e.data==='show-orders'&&me&&!me.initial&&!busy&&leave()){
   orderFilter='Aktif'
   if(['all','finance'].includes(me.branch))branch=filter.value='all'
   run(()=>go('Pesanan'))
  }
 })
}
function updateInstall(){
 el('install').hidden=!!inApp()||!['Ringkasan','Akun'].includes(page)||me.initial===1
}
addEventListener('beforeinstallprompt',e=>{
 e.preventDefault()
 installPrompt=e
 if(document.getElementById('team')&&!el('team').hidden)updateInstall()
})
addEventListener('appinstalled',()=>{installPrompt=null;el('install').hidden=true})
document.getElementById('install').onclick=async()=>{
 if(!installPrompt)return notify(apple?'Di Safari, ketuk Bagikan lalu Tambah ke Layar Utama.':'Buka menu browser lalu pilih Instal aplikasi atau Tambahkan ke layar utama.')
 await installPrompt.prompt()
 await installPrompt.userChoice
 installPrompt=null
}
function unlock(){
 if(!sound)return
 try{
  ctx||=new (window.AudioContext||window.webkitAudioContext)()
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }catch{}
}
for(const event of ['pointerdown','keydown'])addEventListener(event,unlock,{passive:true})
function chime(){
 if(!sound||ctx?.state!=='running')return
 for(const [i,freq] of [659,880,1109].entries()){
  const oscillator=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+.13*i
  oscillator.frequency.value=freq
  gain.gain.setValueAtTime(.0001,t)
  gain.gain.exponentialRampToValueAtTime(.14,t+.015)
  gain.gain.exponentialRampToValueAtTime(.0001,t+.38)
  oscillator.connect(gain).connect(ctx.destination)
  oscillator.start(t);oscillator.stop(t+.4)
 }
}
const canPush=()=>('Notification' in window)&&('PushManager' in window)&&('serviceWorker' in navigator)
async function connectPush(enable){
 const reg=registration||await navigator.serviceWorker.ready
 let sub=await reg.pushManager.getSubscription()
 if(!enable&&!sub)return
 if(!sub){
  const {key}=await api('push',{key:true})
  sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
 }
 await api('push',{endpoint:sub.endpoint,remove:!enable})
 if(!enable)await sub.unsubscribe()
 pushEnabled=enable
 updateControls()
}
function updateControls(){
 if(!el('audio-toggle'))return
 el('audio-toggle').innerHTML=icon('bell')+(sound?'Bunyi aktif':'Bunyi mati')
 el('audio-toggle').setAttribute('aria-pressed',sound)
 el('push-toggle').textContent=pushEnabled?'Notifikasi aktif':'Aktifkan notifikasi'
 el('push-toggle').setAttribute('aria-pressed',pushEnabled)
}
async function togglePush(){
 const btn=el('push-toggle')
 if(!canPush())return notify(apple?'Pasang ke Layar Utama lalu izinkan notifikasi dari aplikasi.':'Browser ini hanya mendukung peringatan di dashboard.')
 btn.disabled=true
 try{
  if(!pushEnabled&&await Notification.requestPermission()!=='granted')return notify('Izinkan notifikasi Syabab di pengaturan browser.')
  if(!registration)return notify('Aplikasi sedang disiapkan. Coba lagi sebentar.')
  await connectPush(!pushEnabled)
  notify(pushEnabled?'Notifikasi perangkat aktif selama sesi masuk.':'Notifikasi perangkat dimatikan.')
 }catch{notify('Notifikasi perangkat gagal diatur. Peringatan dashboard tetap tersedia.')}
 finally{btn.disabled=false}
}
function startAlerts(){
 if(listening)return
 listening=true
 lastWeb=me.lastWeb||0
 sound=localStorage.getItem('syabab-audio')!=='off'
 if(canPush()&&Notification.permission==='granted'){
  navigator.serviceWorker.ready.then(async reg=>{
   if(await reg.pushManager.getSubscription())await connectPush(true)
  }).catch(()=>{})
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkAlerts()})
 addEventListener('online',checkAlerts)
 const tick=async()=>{
  await checkAlerts()
  setTimeout(tick,pushEnabled?12000:document.hidden?10000:3500)
 }
 tick()
}
async function checkAlerts(){
 if(!listening||polling||!me||me.initial)return
 polling=true
 try{
  const events=await api('alerts',{after:lastWeb})
  if(el('sync')){el('sync').textContent='Terhubung';el('sync').classList.remove('offline')}
  if(!events.length)return
  lastWeb=events.at(-1).id
  const fresh=events.filter(o=>o.state==='Baru')
  if(!fresh.length)return
  const latest=fresh.at(-1),banner=el('incoming')
  banner.dataset.branch=fresh.every(o=>o.branch===latest.branch)?latest.branch:'all'
  banner.textContent=(fresh.length>1?fresh.length+' pesanan baru':'Pesanan baru KS-'+latest.id+' · '+shortBranch(latest.branch))+'  →'
  banner.hidden=false
  clearTimeout(alertTimer)
  alertTimer=setTimeout(()=>banner.hidden=true,10000)
  el('bell').classList.add('pending')
  chime()
  if(!busy&&['Pesanan','Kasir','Ringkasan'].includes(page))await refresh(true)
 }catch{if(el('sync')){el('sync').textContent='Menyambung ulang…';el('sync').classList.add('offline')}}
 finally{polling=false}
}
const transitions={Baru:['Terima','Diterima'],Diterima:['Proses','Diproses'],Diproses:['Selesai','Selesai']}
function orderCard(o){
 const next=transitions[o.state]
 const phone=o.phone?.replace(/^0/,'62').replace(/^\+/,'')
 const service=o.service==='delivery'?'Antar':'Ambil sendiri'
 const items=JSON.parse(o.items)
 const photos={'Kebab':'kebab-syabab','Burger':'burger-abon','Omelet':'omelet','Roti Bandung':'bandung-panggang','Roti Biasa':'biasa-panggang','Roti Bulat':'bulat-wijen'}
 const rows=items.map(i=>{
  const pic=photos[Object.keys(photos).find(name=>i.name.startsWith(name))]||'icon'
  return `<div class="meal"><img alt="" src="/assets/${pic}.webp"><div><b>${i.n} × ${safe(i.name)}</b>
   ${i.detail?'<small>'+safe(i.detail)+'</small>':''}
   ${i.note?'<p class="note">'+safe(i.note)+'</p>':''}</div><b>${money(i.price*i.n)}</b></div>`
 }).join('')
 return `<article class="ticket ${o.state}" data-ticket="${o.id}">
  <div class="row"><h3>KS-${o.id} <small>· ${shortBranch(o.branch)}</small></h3><span class="state ${o.state}">${o.state}</span></div>
  <small>${date(o.created)} · ${safe(o.source)}</small>
  <div class="client"><b>${safe(o.customer||service)}</b>${o.customer?'<span>'+service+'</span>':''}
   ${phone&&/^628\d+$/.test(phone)?'<a target="_blank" rel="noopener noreferrer" href="https://wa.me/'+phone+'">'+safe(o.phone)+' ↗</a>':''}
   ${o.address?'<p>'+safe(o.address)+'</p>':''}
  </div>
  <div class="meals">${rows}</div>
  <div class="row ticket-total"><span>Total pesanan</span><b>${money(o.total)}</b></div>
  ${next&&me.branch!=='finance'?'<div class="ticket-actions"><button data-status="Batal">Batal</button><button class="primary" data-status="'+next[1]+'">'+next[0]+icon('arrow')+'</button></div>':''}
 </article>`
}
function orders(auto=false){
 const list=data.orders
 const tabs=['Aktif','Baru','Diterima','Diproses','Selesai','Batal']
 const matches=(o,t)=>t==='Aktif'?!!transitions[o.state]:o.state===t
 if(!auto||!el('queue')){
  view.innerHTML=`<div class="queue-toolbar">
    <div class="branch-list">${data.carts.map(badge).join('')}</div>
    <div class="alert-tools"><span id="sync">Terhubung</span><button id="audio-toggle"></button><button id="push-toggle"></button></div>
   </div><div id="queue-tabs" aria-label="Filter pesanan"></div><div id="queue"></div>`
  updateControls()
  el('audio-toggle').onclick=()=>{
   sound=!sound
   localStorage.setItem('syabab-audio',sound?'on':'off')
   if(sound){unlock();setTimeout(chime,90)}
   updateControls()
  }
  el('push-toggle').onclick=togglePush
  el('queue-tabs').onclick=e=>{
   const t=e.target.closest('[data-tab]')
   if(t){orderFilter=t.dataset.tab;orders(true)}
  }
  el('queue').onclick=e=>{
   const btn=e.target.closest('[data-status]')
   if(!btn)return
   const id=Number(btn.closest('[data-ticket]').dataset.ticket)
   const o=data.orders.find(item=>item.id===id)
   const state=btn.dataset.status
   if(!o||busy||state==='Batal'&&!confirm('Batalkan pesanan KS-'+id+'?'))return
   run(async()=>{
    el('incoming').hidden=true
    serial++
    btn.disabled=true
    try{
     await api('status',{branch:o.branch,id,before:o.state,state})
     notify('KS-'+id+' · '+state)
    }finally{
     btn.disabled=false
     await refresh(true)
    }
   })
  }
 }
 view.querySelector('.branch-list').innerHTML=data.carts.map(badge).join('')
 const tabsEl=el('queue-tabs')
 const offset=tabsEl.scrollLeft
 tabsEl.innerHTML=tabs.map(t=>'<button data-tab="'+t+'" aria-pressed="'+(t===orderFilter)+'">'+t+'<span>'+list.filter(o=>matches(o,t)).length+'</span></button>').join('')
 tabsEl.scrollLeft=offset
 const queue=el('queue')
 const filtered=list.filter(o=>matches(o,orderFilter))
 const prev=new Map([...queue.children].map(node=>[node.dataset.ticket,node]))
 if(!filtered.length){
  queue.innerHTML='<div class="tile empty">'+icon('Pesanan')+'<b>'+(orderFilter==='Aktif'?'Belum ada pesanan aktif':'Tidak ada pesanan '+orderFilter.toLowerCase())+'</b><p>Daftar diperbarui otomatis.</p></div>'
  return
 }
 queue.querySelector('.empty')?.remove()
 filtered.forEach((o,i)=>{
  let card=prev.get(String(o.id))
  if(!card||!card.classList.contains(o.state)){
   const tpl=document.createElement('template')
   tpl.innerHTML=orderCard(o)
   const next=tpl.content.firstElementChild
   card?.replaceWith(next)
   card=next
   card.style.setProperty('--index',Math.min(i,4))
  }
  if(card!==queue.children[i])queue.insertBefore(card,queue.children[i]||null)
  prev.delete(String(o.id))
 })
 for(const old of prev.values())old.remove()
}
