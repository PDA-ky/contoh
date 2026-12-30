'use strict'
let installPrompt, registration, ctx, lastWeb=0, listening=false, polling=false, pushEnabled=false, sound=true, alertTimer, orderFilter='Aktif'
const inApp=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone
const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('/team-sw.js',{scope:'/dashboard',updateViaCache:'none'})
  .then(()=>navigator.serviceWorker.ready).then(reg=>{registration=reg}).catch(()=>{})
 navigator.serviceWorker.addEventListener('message',async e=>{
  if(e.data==='incoming'||e.data==='wage-notice')checkAlerts()
  if(e.data==='finance-notice'&&me?.branch==='finance'){
   notify('Ada laporan tutup gerobak yang perlu diperiksa.')
   if(page==='Keuangan'&&!busy)refresh(true).catch(()=>{})
  }
  if(e.data==='show-finance'&&me&&!me.initial&&!busy&&await leave())run(()=>go('Keuangan'))
  if(e.data==='show-orders'&&me&&!me.initial&&!busy&&await leave()){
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
function showWage(w){
 const box=el('wage-notice')
 if(!w){box.hidden=true;delete box.dataset.notice;return}
 if(box.dataset.notice===String(w.id))return
 box.dataset.notice=w.id
 const title='Gaji Anda '+money(w.amount)
 const description=w.choice==='Simpan'?'Gaji disimpan. Uang tetap di kas dan saldo bisa dicairkan melalui Bang Sukian.':'Gaji tercatat diambil dari kas.'
 box.innerHTML=icon('Keuangan')+'<div><small>'+safe(shortBranch(w.branch))+' · '+date(w.created)+'</small><b>'+title+'</b><span>'+description+'</span></div><button type="button">Sudah dibaca</button>'
 box.hidden=false
 box.querySelector('button').onclick=()=>run(async()=>{
  const pending=await api('notifications',{read:w.id})
  showWage(pending.find(n=>n.kind==='Gaji'))
 })
 if(!document.hidden){notify(title+' · '+w.choice);chime()}
}
async function checkAlerts(){
 if(!listening||polling||!me||me.initial)return
 polling=true
 try{
  const result=await api('alerts',{after:lastWeb,wage:me.branch!=='finance'})
  const events=Array.isArray(result)?result:result.orders
  if(!Array.isArray(result))showWage(result.wage)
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
const activeState=o=>!['Batal','Selesai'].includes(o.state)
function ticketButtons(o){
 const live=activeState(o),staff=me.branch!=='finance'
 const delivery=o.service==='delivery'
 const next=o.tracked?{Baru:['Terima','Diterima'],Diterima:['Mulai buat','Dibuat'],Dibuat:delivery?['Antar','Diantar']:['Siap diambil','Siap diambil'],Diantar:['Tandai sampai','Sampai']}[o.state]:transitions[o.state]
 const cancel=live&&staff&&!o.paid&&o.reported!==1&&!o.received
 const locked=o.tracked&&o.state==='Diterima'&&!o.paid
 const amount=o.total+(o.fee||0)+(o.pay_code||0)
 const feeEdit=staff&&delivery&&o.tracked&&o.fee===null&&o.state==='Diterima'
 const verify=live&&staff&&!o.paid&&o.reported===1
 return `${o.note?'<p class="note">'+safe(o.note)+'</p>':''}
 ${o.tracked?`<div class="bill-info">
  <div class="row">Produk <b>${money(o.total)}</b></div>
  ${delivery?'<div class="row">Ongkir <b>'+(o.fee===null?'Belum ditetapkan':money(o.fee))+'</b></div>':''}
  ${o.pay_code?'<div class="row">Kode unik <b>+'+money(o.pay_code)+'</b></div>':''}
  ${feeEdit?`<form data-fee><input name="fee" required aria-label="Ongkir KS-${o.id}" inputmode="numeric" pattern="[0-9]{1,7}" maxlength="7" placeholder="Ongkir (Rp)" value="${o.fee??''}"><button>Simpan</button></form>`:''}
  <p>${o.method||'Belum pilih metode'} · ${o.paid?'Lunas':o.reported===1?'Periksa dana masuk':o.reported===2?'Menunggu bukti baru':'Belum dibayar'}</p>
  ${verify?'<button data-proof>Periksa bukti '+money(amount)+'</button>':''}
  ${live&&!next?'<p>'+(o.received?'Pelanggan sudah menerima pesanan.':'Menunggu konfirmasi penerimaan pelanggan.')+'</p>':''}
  ${locked?'<small>Pembuatan dimulai setelah dana masuk dikonfirmasi.</small>':''}
 </div>`:''}
 ${o.method==='Transfer'&&o.proof_ref?'<div class="bill-info"><button data-transfer-proof>Transfer · Lihat bukti</button></div>':''}
 <div class="row ticket-total"><span>${o.tracked&&o.fee===null?'Subtotal produk':'Total pesanan'}</span><b>${money(amount)}</b></div>
 ${staff&&(cancel||next)?'<div class="ticket-actions">'+(cancel?'<button data-status="Batal">Batal</button>':'')+(next?'<button class="primary" data-status="'+next[1]+'" '+(locked?'disabled':'')+'>'+next[0]+icon('arrow')+'</button>':'')+'</div>':''}`
}
function reviewProof(o){
 run(async()=>{
  const result=await api('proof',{id:o.id,branch:o.branch})
  const dialog=document.createElement('dialog')
  dialog.id='check-qr'
  dialog.innerHTML='<div class="row"><h3>KS-'+o.id+' · '+money(o.total+o.fee+(o.pay_code||0))+'</h3><button class="circle" aria-label="Tutup">×</button></div><img alt="Bukti pembayaran QRIS"><p>Cocokkan nominal dan transaksi di akun penerima sebelum menyatakan lunas.</p><div class="row"><button data-choice="reject">Minta ulang</button><button class="primary" data-choice="paid">Lunas &amp; buat</button></div>'
  const img=dialog.querySelector('img')
  if(result.proof.startsWith('data:application/pdf;base64,')){
   const file=document.createElement('a')
   file.download='Bukti-KS-'+o.id+'.pdf'
   file.href=result.proof
   file.className='proof-file'
   file.textContent='Unduh bukti PDF ↓'
   img.replaceWith(file)
  }else img.src=result.proof
  el('team').append(dialog)
  dialog.onclose=()=>dialog.remove()
  dialog.onclick=async e=>{
   const btn=e.target.closest('button')
   if(!btn)return
   const action=btn.dataset.choice
   if(!action)return dialog.close()
   if(!await syababUI.confirm({type:'warning',title:action==='paid'?'Konfirmasi pembayaran QRIS':'Minta bukti baru',message:action==='paid'?'Saldo QRIS sudah bertambah '+money(o.total+o.fee+(o.pay_code||0))+' untuk KS-'+o.id+'? Pesanan akan langsung masuk tahap pembuatan.':'Tolak bukti ini dan minta pelanggan mengunggah ulang?',confirmText:action==='paid'?'Dana sudah masuk':'Minta unggah ulang',cancelText:'Periksa lagi',danger:action!=='paid'}))return
   run(async()=>{
    await api(action,{id:o.id,branch:o.branch,ref:result.proof_ref,amount:o.total+o.fee+(o.pay_code||0)})
    dialog.close()
    notify(action==='paid'?'Pembayaran berhasil · KS-'+o.id+' sedang dibuat.':'Pelanggan diminta mengunggah ulang.')
    await refresh(true)
   })
  }
  dialog.showModal()
 })
}
async function processOrder(e){
 const btn=e.type==='submit'?e.target.querySelector('button'):e.target.closest('[data-status],[data-proof],[data-transfer-proof]')
 if(!btn)return
 e.preventDefault()
 const id=Number(btn.closest('[data-ticket]').dataset.ticket)
 const o=data.orders.find(item=>item.id===id)
 if(!o||busy)return
 if(btn.hasAttribute('data-transfer-proof'))return run(async()=>{
  const {proof}=await api('transferProof',{id,branch:o.branch})
  showTransferReceipt('KS-'+id,o.branch,o.total,proof)
 })
 const body={id,branch:o.branch,before:o.state}
 let action='status',message=body.state=btn.dataset.status
 if(e.type==='submit'){
  action='fee'
  body.before=o.fee
  body.fee=Number(e.target.elements.fee.value)
  message='Ongkir '+money(body.fee)
  if(!await syababUI.confirm({type:'warning',title:'Tetapkan ongkir',message:'Tetapkan '+message+' untuk KS-'+id+'? Setelah ditambah kode unik Rp100–999, total dikirim ke pelanggan dan tidak bisa diubah.',confirmText:'Tetapkan ongkir',cancelText:'Periksa lagi'}))return
 }else if(btn.hasAttribute('data-proof')){
  return reviewProof(o)
 }else if(body.state==='Sampai'&&!await syababUI.confirm({type:'warning',title:'Pesanan sudah sampai?',message:'Pesanan KS-'+id+' sudah sampai di alamat pelanggan? Pelanggan akan diminta mengonfirmasi penerimaan.',confirmText:'Sudah sampai',cancelText:'Belum'}))return
 else if(body.state==='Batal'&&!await syababUI.confirm({type:'warning',title:'Batalkan pesanan?',message:'Batalkan pesanan KS-'+id+'?',confirmText:'Batalkan pesanan',cancelText:'Kembali',danger:true}))return
 run(async()=>{
  el('incoming').hidden=true
  serial++
  btn.disabled=true
  try{
   await api(action,body)
   notify('KS-'+id+' · '+message)
  }finally{btn.disabled=false;await refresh(true)}
 })
}
function orderCard(o){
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
  ${ticketButtons(o)}
 </article>`
}
function orders(auto=false){
 const list=data.orders
 const tabs=['Aktif','Baru','Diterima','Dibuat','Diantar','Sampai','Siap diambil','Selesai','Batal']
 const matches=(o,t)=>t==='Aktif'?activeState(o):(o.state==='Diproses'?'Dibuat':o.state)===t
 if(!auto||!el('queue')){
  view.innerHTML=`<div class="queue-toolbar">
    <div class="branch-list">${data.carts.map(badge).join('')}</div>
    <div class="alert-tools"><button class="today-orders">${icon('Pesanan')} Riwayat pesanan</button><span id="sync">Terhubung</span><button id="audio-toggle"></button><button id="push-toggle"></button></div>
   </div><div id="queue-tabs" aria-label="Filter pesanan"></div><div id="queue"></div>`
  updateControls()
  el('audio-toggle').onclick=()=>{
   sound=!sound
   localStorage.setItem('syabab-audio',sound?'on':'off')
   if(sound){unlock();setTimeout(chime,90)}
   updateControls()
  }
  el('push-toggle').onclick=togglePush
  view.querySelector('.today-orders').onclick=openTodayOrders
  el('queue-tabs').onclick=e=>{
   const t=e.target.closest('[data-tab]')
   if(t){orderFilter=t.dataset.tab;orders(true);el('queue-tabs').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
  }
  el('queue').onclick=processOrder
  el('queue').onsubmit=processOrder
 }
 view.querySelector('.branch-list').innerHTML=data.carts.map(badge).join('')
 const tabsEl=el('queue-tabs')
 const offset=tabsEl.scrollLeft
 const counts=Object.fromEntries((data.orderCounts||[]).map(row=>[row.state,row.n]))
 const total=t=>t==='Aktif'?Object.entries(counts).reduce((n,[state,count])=>n+(!['Batal','Selesai'].includes(state)?count:0),0):t==='Dibuat'?(counts.Dibuat||0)+(counts.Diproses||0):counts[t]||0
 tabsEl.innerHTML=tabs.map(t=>'<button data-tab="'+t+'" aria-pressed="'+(t===orderFilter)+'">'+t+'<span>'+total(t)+'</span></button>').join('')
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
  const signature=[o.state,o.fee,o.pay_code,o.method,o.reported,o.paid,o.received,o.proof_ref].join('|')
  if(!card||card.dataset.signature!==signature){
   const tpl=document.createElement('template')
   tpl.innerHTML=orderCard(o)
   const next=tpl.content.firstElementChild
   card?.replaceWith(next)
   card=next
   card.dataset.signature=signature
   card.style.setProperty('--index',Math.min(i,4))
  }
  if(card!==queue.children[i])queue.insertBefore(card,queue.children[i]||null)
  prev.delete(String(o.id))
 })
 for(const old of prev.values())old.remove()
}

function recapOrders(rows,day,site,sites){
 const dateLabel=new Date(day*86400000).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
 const groups=new Map()
 const counters=()=>({paid:0,cancelled:0,unpaid:0,received:0,methods:{Tunai:0,Transfer:0,QRIS:0},
  units:{Kebab:0,Burger:0,Omelet:0,Roti:0},bread:{Biasa:0,Bandung:0,Bulat:0}})
 const overall=counters()
 for(const key of site==='all'?sites:[site])groups.set(key,counters())
 const details=[]
 for(const o of rows){
  if(!groups.has(o.branch))groups.set(o.branch,counters())
  const sum=o.total+(o.fee||0)+(o.pay_code||0)
  for(const g of [groups.get(o.branch),overall]){
   if(o.state==='Batal'){g.cancelled++;continue}
   if(!o.paid){g.unpaid++;continue}
   g.paid++
   g.received+=sum
   const method=['Tunai','Transfer','QRIS'].includes(o.method)?o.method:'Lainnya'
   g.methods[method]=(g.methods[method]||0)+sum
   for(const item of o.items){
    const product=/^(Kebab|Burger|Omelet|Roti)\b/i.exec(item.name)?.[1]?.toLowerCase()
    const kind=product?product[0].toUpperCase()+product.slice(1):'Lainnya'
    g.units[kind]=(g.units[kind]||0)+item.n
    if(kind==='Roti'){
     const type=/Bandung/i.test(item.name)?'Bandung':/Bulat/i.test(item.name)?'Bulat':/Biasa|Classic/i.test(item.name)?'Biasa':'Lainnya'
     g.bread[type]=(g.bread[type]||0)+item.n
    }
   }
  }
  const time=new Date(o.created*1000).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  const header='*KS-'+o.id+'* · '+time+' · '+(site==='all'?shortBranch(o.branch)+' · ':'')+(o.online?'Web':'Kasir')
  const items=o.items.map(i=>'• '+i.n+' × '+i.name+' · '+money(i.n*i.price)+(i.detail?'\n  '+i.detail:''))
  const charges=[]
  if(o.fee)charges.push('Ongkir '+money(o.fee))
  else if(o.fee===null&&o.online&&o.state!=='Batal')charges.push('Ongkir belum ditetapkan')
  if(o.pay_code)charges.push('Kode unik '+money(o.pay_code))
  const state=o.state==='Batal'?'Batal':o.state+' · '+(o.paid?'Lunas':'Belum lunas')+(o.method?' · '+o.method:'')
  details.push([header,...items,...charges,money(sum)+' · '+state].join('\n'))
 }
 function section(title,g){
  const counts=obj=>Object.entries(obj).map(([key,n])=>key+' '+n).join(' · ')
  return ['*'+title+'*',g.paid+' lunas · '+g.unpaid+' belum lunas · '+g.cancelled+' batal',
   'Terjual (porsi)',counts(g.units),'Rincian roti · '+counts(g.bread),
   ...Object.entries(g.methods).map(([key,value])=>key+' '+money(value)),
   '*Total lunas '+money(g.received)+'*'].join('\n')
 }
 const blocks=['*Kebab Syabab · Rekap pesanan*\n'+dateLabel+' · WIB']
 for(const [key,g] of groups)blocks.push(section(branches[key]||key,g))
 if(site==='all'&&groups.size>1)blocks.push(section('Semua gerobak',overall))
 return {summary:blocks.join('\n\n'),details:details.join('\n\n')}
}

function openTodayOrders(){
 if(busy||el('today-orders'))return
 const site=branch,sites=data.carts.map(c=>c.branch)
 const sheet=document.createElement('dialog')
 sheet.id='today-orders'
 sheet.setAttribute('aria-labelledby','today-title')
 sheet.innerHTML='<div class="row"><h3 id="today-title">Riwayat pesanan</h3><button class="circle" aria-label="Tutup riwayat">×</button></div>'+
  '<div class="history-date"><label>Tanggal (WIB)<input type="date" id="history-date" required disabled></label><button id="history-now">Hari ini</button></div>'+
  '<div class="history-modes" role="group" aria-label="Isi laporan"><button aria-pressed="true">Rekap</button><button aria-pressed="false">Rekap + rincian</button></div>'+
  '<textarea aria-label="Riwayat untuk WhatsApp" readonly></textarea><small role="status"></small>'+
  '<div class="today-actions"><button>Salin rekap</button><a class="primary" target="_blank" rel="noopener noreferrer">Buka WhatsApp</a></div>'
 const dateField=sheet.querySelector('input'),field=sheet.querySelector('textarea')
 const info=sheet.querySelector('small'),wa=sheet.querySelector('a'),copy=sheet.querySelector('.today-actions button')
 const modes=sheet.querySelectorAll('.history-modes button')
 let current,version=0,full=false
 function preview(){
  const text=current?current.summary+(full&&current.details?'\n\n*Rincian pesanan*\n'+current.details:''):''
  field.value=text
  field.scrollTop=0
  copy.textContent=full?'Salin riwayat':'Salin rekap'
  copy.disabled=!text
  wa.removeAttribute('href')
  wa.onclick=null
  wa.setAttribute('aria-disabled',String(!text))
  wa.textContent='Buka WhatsApp'
  if(!text)return
  const short=encodeURIComponent(text).length<1800
  wa.href=short?'https://wa.me/?text='+encodeURIComponent(text):'https://web.whatsapp.com/'
  info.textContent=!current.details?'Tidak ada pesanan pada tanggal ini.':short?'Hanya pesanan lunas yang dihitung.':'Salin laporan lengkap, lalu tempel di WhatsApp.'
  if(!short&&navigator.share){
   wa.textContent='Bagikan'
   info.textContent='Pilih Bagikan, lalu pilih WhatsApp dan penerima.'
   wa.onclick=async e=>{
    e.preventDefault()
    try{await navigator.share({text})}
    catch(err){if(err.name!=='AbortError')info.textContent='Salin riwayat, lalu tempel di WhatsApp.'}
   }
  }
 }
 const iso=day=>new Date(day*86400000).toISOString().slice(0,10)
 async function loadDay(day){
  const request=++version
  current=null
  preview()
  info.textContent='Memuat pesanan…'
  const rows=[]
  let before
  try{
   do{
    const page=await api('orderHistory',{branch:site,day,before})
    if(request!==version||!sheet.open)return
    dateField.max=iso(page.today)
    dateField.value=iso(page.day)
    dateField.disabled=false
    rows.push(...page.rows)
    day=page.day
    before=page.before
   }while(before)
   current=recapOrders(rows.reverse(),day,site,sites)
   preview()
  }catch(error){if(request===version)info.textContent=error.message}
 }
 dateField.onchange=()=>{
  if(!dateField.validity.valid){
   version++
   current=null
   preview()
   info.textContent='Pilih tanggal hingga hari ini.'
  }else loadDay(dateField.valueAsNumber/86400000)
 }
 sheet.querySelector('#history-now').onclick=()=>loadDay()
 modes.forEach((btn,i)=>btn.onclick=()=>{
  full=!!i
  modes.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
  preview()
 })
 copy.onclick=async()=>{
  try{
   await navigator.clipboard.writeText(field.value)
   info.textContent='Tersalin. Tempel di kontak atau grup WhatsApp pilihanmu.'
  }catch{
   field.focus()
   field.select()
   info.textContent='Teks dipilih. Gunakan perintah Salin di perangkatmu.'
  }
 }
 sheet.querySelector('.circle').onclick=()=>sheet.close()
 sheet.onclose=()=>sheet.remove()
 el('team').append(sheet)
 sheet.showModal()
 loadDay()
}
