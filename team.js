'use strict'
const el=id=>document.getElementById(id)
const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=v=>'Rp'+v.toLocaleString('id-ID')
const date=t=>new Date(t*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'})+' WIB'
const login=document.querySelector('main form'),nav=document.querySelector('nav'),view=el('view'),filter=el('filter')
let me,data,page,branch,busy=false,timer,serial=0,cart={},receipt=''
let allowUnload=false
addEventListener('beforeunload',e=>{if(!allowUnload&&view.querySelector('[data-dirty]')){e.preventDefault();e.returnValue=''}})
function notify(msg,type){
 if(window.syababUI)return window.syababUI.toast({message:msg,type})
 clearTimeout(timer)
 el('notice').hidden=false
 el('notice').textContent=msg
 timer=setTimeout(()=>el('notice').hidden=true,4500)
}
async function api(action,body={}){
 const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(r.status===401&&me)location.reload()
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Layanan dashboard belum tersedia.')
 const result=await r.json()
 if(!r.ok)throw Error(result.error)
 return result
}
async function run(fn){
 if(busy)return
 busy=true
 try{await fn()}catch(e){notify(e.message,'error')}finally{busy=false}
}
login.onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
  el('status').textContent='Memeriksa akun…'
  try{
   await api('login',{email:el('email').value,password:password.value})
   login.reset()
   await boot()
  }finally{el('status').textContent=''}
 })
}
el('out').onclick=async()=>{if(await leave())run(async()=>{await api('logout');allowUnload=true;location.reload()})}
const shapes={
 Penjualan:'M3 3v18h18 M7 15l5-6 4 3 5-8 M16 4h5v5',
 Gerobak:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 6v6l4 3',
 Ulasan:'M12 2l3 6.4 7 .9-5 5 1 7-6-3.4-6 3.4 1-7-5-5 7-.9z',
 Belanja:'M3 8h18l-2 12H5L3 8z M7 8a5 5 0 0 1 10 0 M9 13h6',
 Lainnya:'M3 11h2v2H3z M11 11h2v2h-2z M19 11h2v2h-2z',
 Ringkasan:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 Pesanan:'M5 3h14v18l-3-2-4 2-4-2-3 2z M9 8h6 M9 12h4',
 Kasir:'M3 6h18v13H3z M3 10h18 M7 15h3',
 Stok:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M8 4.5l9 5',
 Absensi:'M15 21v-2a6 5 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 12l2 2 4-5',
 Keuangan:'M3 6h18v14H3z M3 10h18 M7 16h5',
 Pengaturan:'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2.1 2.1 M16.3 16.3l2.1 2.1 M18.4 5.6l-2.1 2.1 M7.7 16.3l-2.1 2.1 M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8',
 Akun:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M6 18q6-7 12 0',
 store:'M4 10v10h16V10 M3 7l2-4h14l2 4v2q-3 4-6 0-3 4-6 0-3 4-6 0z M9 20v-6h6v6',
 bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4z M10 20q2 3 4 0',
 out:'M10 4H4v16h6 M9 12h12m-5-5 5 5-5 5',
 arrow:'M6 18 18 6 M7 6h11v11',
 graph:'M4 20V12 M10 20V4 M16 20V8 M22 20V14',
 plus:'M5 12h14 M12 5v14',
 down:'M6 9l6 6 6-6'
}
const icon=key=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+shapes[key]+'"/></svg>'
const initials=name=>safe(name.split(' ').map(s=>s[0]).join('').slice(0,2).toUpperCase())
const pages=['Ringkasan','Pesanan','Kasir','Stok','Absensi','Gerobak','Penjualan','Keuangan','Belanja','Ulasan','Pengaturan']
let period=7
async function boot(){
 me=await api('me')
 for(const site of me.sites||[])branches[site.id]=site.name
 document.querySelector('main').hidden=true
 el('team').hidden=false
 document.querySelector('meta[name=theme-color]').content='#f1f2f2'
 document.title='Dashboard | Kebab Syabab'
 el('person').innerHTML='<span class="avatar">'+initials(me.name)+'</span><span>'+safe(me.name)+'</span>'
 el('person').setAttribute('aria-label','Akun '+me.name)
 el('bell').innerHTML=icon('bell')
 el('out').innerHTML=icon('out')
 el('quick').innerHTML=icon('plus')+' Buka kasir'
 filter.parentNode.insertAdjacentHTML('afterbegin',icon('store'))
 filter.parentNode.insertAdjacentHTML('beforeend',icon('down'))
 const admin=['all','finance'].includes(me.branch)
 branch=admin?'all':me.branch
 filter.innerHTML=Object.entries({all:'Semua gerobak',...Object.fromEntries((me.sites||[]).map(site=>[site.id,site.name]))}).filter(([id])=>admin||id===branch).map(([id,name])=>'<option value="'+id+'">'+safe(name.replace('Gerobak ',''))+'</option>').join('')
 filter.disabled=!admin
 const visible=pages.filter(p=>(me.branch!=='finance'||p!=='Kasir')&&(admin||p!=='Pengaturan'))
 const primary=me.branch==='finance'?['Ringkasan','Belanja','Penjualan','Stok']:visible.slice(0,4)
 nav.innerHTML=primary.map(p=>'<button data-page="'+p+'">'+icon(p)+p+'</button>').join('')+'<button id="more" aria-haspopup="dialog">'+icon('Lainnya')+'Lainnya</button>'
 el('more').onclick=()=>el('menu-team').showModal()
 el('menu-items').innerHTML=[...visible,'Akun'].map(p=>'<button data-page="'+p+'">'+icon(p)+p+'</button>').join('')
 el('menu-team').onclick=e=>{if(e.target.closest('button')||e.target===el('menu-team'))el('menu-team').close()}
 tickWib()
 el('rail').innerHTML=[...visible,'Akun'].map(p=>'<button title="'+p+'" aria-label="'+p+'" data-page="'+p+'">'+icon(p)+'</button>').join('')
 const tab=new URLSearchParams(location.search).get('tab')
 await go(me.initial?'Akun':visible.includes(tab)?tab:'Ringkasan')
 if(!me.initial)startAlerts()
}
async function leave(){
 return !view.querySelector('[data-dirty]')||await syababUI.confirm({type:'warning',title:'Perubahan belum disimpan',message:'Isian yang kamu masukkan akan hilang jika meninggalkan halaman ini.',cancelText:'Lanjut mengisi',confirmText:'Tinggalkan halaman',danger:true})
}
filter.onchange=async()=>{
 if(busy||!await leave()){filter.value=branch;window.syncDashboardDropdowns?.();return}
 branch=filter.value
 cart={}
 receipt=''
 run(()=>go(page))
}
el('team').addEventListener('click',async e=>{
 const target=e.target.closest('[data-page]')
 if(!target||busy||me.initial)return
 if(target.dataset.page===page&&!target.dataset.branch&&!target.matches('.retry,#incoming,#bell')){window.scrollTo(0,0);return}
 if(!await leave())return
 const next=target.dataset.page
 if(next==='Kasir'&&me.branch==='finance')return
 if(target.dataset.branch)branch=filter.value=target.dataset.branch
 if(target.id==='incoming'||target.id==='bell'){
  orderFilter='Aktif'
  el('incoming').hidden=true
 }
 run(async()=>{
  const edit=target.dataset.sheet
  if(edit==='Buka'){
   const setup=await openingSetup(branch)
   if(!setup)return
   const result=await api('openCart',{branch,...setup})
   notify(shortBranch(branch)+' dibuka pukul '+timeWib(result.at))
  }
  await go(next)
  if(edit&&el('sheet')){
   stock(false,edit)
   el('sheet')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
 })
})
async function openingSetup(site){
 const previous=await api('finance',{branch:site,op:'previous'})
 const dialog=document.createElement('dialog')
 dialog.className='opening-dialog'
 dialog.innerHTML='<form method="dialog"><h3>Buka '+safe(shortBranch(site))+'</h3><p>Uang pecah kemarin: <b>'+money(previous.nextChange)+'</b>. Konfirmasi uang yang tersedia untuk kembalian.</p><label>Kas awal / uang pecah (Rp)<input name="openingCash" type="number" min="0" max="999999999" inputmode="numeric" value="'+previous.nextChange+'" required></label><label>Sumber penyesuaian uang pecah<input name="changeSource" maxlength="160" placeholder="Contoh: tambahan dari Bang Sukian"></label><div class="row"><button type="button" data-cancel>Batal</button><button class="primary">Buka gerobak</button></div></form>'
 el('team').append(dialog)
 const answer=new Promise(resolve=>{
  dialog.onclose=()=>{dialog.remove();resolve(null)}
  dialog.querySelector('[data-cancel]').onclick=()=>dialog.close()
  dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   const cash=Number(e.target.elements.openingCash.value)
   if(!Number.isSafeInteger(cash)||cash<0)return
   const source=e.target.elements.changeSource.value.trim()
   if(cash!==previous.nextChange&&!source){e.target.elements.changeSource.setCustomValidity('Jelaskan sumber penyesuaian.');e.target.reportValidity();return}
   dialog.onclose=null;dialog.close();dialog.remove();resolve({openingCash:cash,changeSource:source})
  }
  dialog.querySelector('[name=changeSource]').oninput=e=>e.target.setCustomValidity('')
 })
 dialog.showModal()
 return answer
}
// Same sliding marker as the public navigation in motion.js.
function moveMarker(){
 const link=nav.querySelector('[aria-current=page]')
 if(!link||!link.offsetWidth)return
 nav.style.setProperty('--marker-x',link.offsetLeft+'px')
 nav.style.setProperty('--marker-w',link.offsetWidth+'px')
}
new ResizeObserver(moveMarker).observe(nav)
async function go(next){
 if(page==='Kasir'){el('register')?.dispose();cart={};receipt='';updateRegisterStatus=null}
 page=next
 updateInstall()
 serial++
 nav.hidden=el('rail').hidden=el('bell').hidden=!!me.initial
 filter.parentNode.hidden=page==='Akun'||(page==='Kasir'&&branch==='all')
 el('quick').hidden=page!=='Ringkasan'||me.branch==='finance'
 el('heading').innerHTML=me.initial?'Buat kata sandi baru':page==='Ringkasan'?'Selamat datang, <span>'+safe(me.name.split(' ')[0])+'</span>':page
 for(const btn of document.querySelectorAll('header [data-page],#rail button,#menu-items button')){
  if(btn.dataset.page===page)btn.setAttribute('aria-current','page')
  else btn.removeAttribute('aria-current')
 }
 el('more').removeAttribute('aria-current')
 if(!nav.querySelector('[data-page][aria-current=page]'))el('more').setAttribute('aria-current','page')
 opOffset=0
 reviewStars=0
 moveMarker()
 window.scrollTo(0,0)
 view.classList.remove('enter')
 view.innerHTML='<div class="loading" role="status">Memuat…</div>'
 if(page==='Akun'){account();view.classList.add('enter');return}
 try{await refresh()}catch(error){
  view.innerHTML='<button class="retry" data-page="'+page+'">Coba lagi</button>'
  throw error
 }
}
async function refresh(auto=false){
 const id=++serial
 if(opPages.includes(page))return loadOps(id,auto)
 const next=await api('data',{branch,summary:['Ringkasan','Kasir'].includes(page)})
 if(id!==serial)return
 if(auto&&JSON.stringify(data)===JSON.stringify(next))return
 data=next
 const active=data.active??data.orders.filter(o=>['Baru','Diterima','Diproses','Dibuat','Diantar','Sampai','Siap diambil'].includes(o.state)).length
 el('bell').classList.toggle('pending',active>0)
 el('bell').title=active+' pesanan aktif'
 el('bell').setAttribute('aria-label',el('bell').title)
 view.classList.toggle('enter',!auto)
 if(page==='Ringkasan')overview()
 if(page==='Pesanan')orders(auto)
 if(page==='Stok')stock()
 if(page==='Kasir'){
  if(auto&&el('register'))updateRegisterStatus()
  else pos()
 }
}
setInterval(()=>{
 if(me&&!busy&&!document.hidden&&['Ringkasan','Pesanan','Kasir'].includes(page))refresh(true).catch(()=>notify('Pembaruan pesanan tertunda.'))
},15000)
const jump=p=>'<button class="circle jump" data-page="'+p+'" title="Buka '+p+'" aria-label="Buka '+p+'">'+icon('arrow')+'</button>'
const shortBranch=b=>(branches[b]||b).replace('Gerobak ','')
const dayName=(day,options)=>new Date(day*86400000).toLocaleDateString('id-ID',{timeZone:'UTC',...options})
const dayLabel=day=>dayName(day,{day:'numeric',month:'short'})
const compact=n=>new Intl.NumberFormat('id-ID',{notation:'compact',maximumFractionDigits:1}).format(n)
function chart(days){
 const high=Math.max(...days.map(d=>d.revenue))
 const scale=10**Math.floor(Math.log10(Math.max(1,high/4)))
 const step=high?Math.ceil(high/4/scale)*scale:10000
 const bars=days.map((d,i)=>{
  const label=dayLabel(d.day)+' · '+money(d.revenue)+' · '+d.orders+' pesanan'
  return '<button class="column" aria-label="'+label+'" data-day="'+i+'" aria-pressed="'+(i===period-1)+'" style="--i:'+i+'"><i style="height:'+d.revenue/(step*4)*100+'%"></i><span>'+(period===7?dayName(d.day,{weekday:'short'}):dayName(d.day,{day:'numeric'}))+'</span></button>'
 }).join('')
 return '<div class="row"><h3>'+icon('graph')+'Penjualan</h3><div class="period">'+[7,14].map(n=>'<button data-period="'+n+'" aria-pressed="'+(period===n)+'">'+n+' hari</button>').join('')+'</div></div>'+
 '<p class="muted">'+dayLabel(days[0].day)+' – '+dayLabel(data.today)+' · WIB</p>'+
 '<div class="plot">'+[4,3,2,1,0].map(n=>'<div class="guide"><span>'+compact(n*step)+'</span></div>').join('')+
 '<div class="bars">'+bars+'</div>'+(!high?'<span class="no-sales">Belum ada penjualan</span>':'')+'</div><div id="reading"></div>'
}
function trend(days){
 const max=Math.max(1,...days.map(d=>d.orders))
 const points=days.map((d,i)=>[300*i/(period-1),91-80*d.orders/max])
 const line=points.reduce((s,[x,y],i)=>{
  if(!i)return 'M0 '+y
  const [px,py]=points[i-1],mid=(px+x)/2
  return s+' C'+mid+' '+py+' '+mid+' '+y+' '+x+' '+y
 },'')
 return '<svg class="trend" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs><path d="'+line+' V100H0Z" fill="url(#shade)" stroke="none"/><path d="'+line+'" pathLength="1" vector-effect="non-scaling-stroke"/></svg>'
}
function overview(){
 const days=Array.from({length:period},(_,i)=>{
  const day=data.today-period+1+i
  return data.daily.find(d=>d.day===day)||{day,orders:0,revenue:0,done:0}
 })
 const sum=key=>days.reduce((v,d)=>v+d[key],0)
 const today=days.at(-1)
 const staff=!['all','finance'].includes(me.branch)
 const rows=data.recent.map(o=>'<tr><td><b>KS-'+o.id+'</b><small>'+safe(o.source)+'</small></td><td>'+shortBranch(o.branch)+'</td><td>'+date(o.created).replace(' WIB','')+'</td><td><span class="state '+o.state+'">'+o.state+'</span></td><td>'+money(o.total)+'</td></tr>').join('')
 view.innerHTML=openingBoard()+(data.notices?.length?'<button class="finance-banner" data-page="Keuangan">'+data.notices.length+' laporan tutup menunggu pemeriksaan Bang Sukian →</button>':'')+`<div class="overview">
  <div class="revenue tile">
   <div class="row"><h3>Omzet hari ini</h3>${jump('Penjualan')}</div>
   <div class="wallet">
    <img src="/assets/kebab-syabab.webp" alt="">
    <span>${dayName(data.today,{weekday:'long',day:'numeric',month:'short'})}</span>
    <strong>${money(today.revenue)}</strong>
    <span>${today.done} pesanan selesai</span>
   </div>
  </div>
  <div class="subtotal tile"><p class="muted">Omzet ${period} hari terakhir</p><strong>${money(sum('revenue'))}</strong></div>
  <div class="chart tile">${chart(days)}</div>
  <div class="volume tile">
   <div class="row"><h3>Pesanan masuk</h3>${jump('Pesanan')}</div>
   <p class="muted">Semua status · ${period} hari terakhir</p>
   <strong>${sum('orders')}</strong>
   ${trend(days)}
   <button data-page="Pesanan" class="primary">${data.active} pesanan aktif ${icon('arrow')}</button>
  </div>
  <div class="history tile">
   <div class="row"><h3>Pesanan terbaru</h3>${jump('Pesanan')}</div>
   ${rows?'<table><thead><tr><th>Pesanan</th><th>Gerobak</th><th>Waktu (WIB)</th><th>Status</th><th>Total</th></tr></thead><tbody>'+rows+'</tbody></table>':'<div class="empty">'+icon('Pesanan')+'<b>Belum ada pesanan</b><p>Pesanan web dan kasir akan muncul di sini.</p></div>'}
  </div>
  <div class="ops tile">
   <div class="row"><h3>${icon('store')}Gerobak</h3>${jump('Gerobak')}</div>
   ${data.carts.map(c=>`<div class="outlet-row">
     <span><b>${shortBranch(c.branch)}</b><span class="state ${c.opened?'Selesai':'Batal'}">${c.opened?'Buka':'Tutup'}</span></span>
     <small>${startLabel(c)}</small>
    </div>`).join('')}
   <div class="crew">
    <div class="row"><h3>${staff?'Absensi saya':'Tim bertugas'}</h3>${jump('Absensi')}</div>
    ${data.shifts.length?'<div class="faces">'+data.shifts.map(s=>'<span class="avatar" title="'+safe(s.name)+' · '+shortBranch(s.branch)+'">'+initials(s.name)+'</span>').join('')+'</div><p>'+data.shifts.map(s=>safe(s.name)).join(', ')+'</p>':'<p class="muted">'+(staff?'Belum absen masuk':'Belum ada yang absen masuk')+'</p>'}
   </div>
  </div>
 </div>`
 view.insertAdjacentHTML('beforeend',opShortcuts())
 function selectDay(btn){
  for(const column of view.querySelectorAll('.column'))column.setAttribute('aria-pressed',column===btn)
  el('reading').textContent=btn.getAttribute('aria-label')
 }
 for(const btn of view.querySelectorAll('.column')){
  btn.onclick=btn.onfocus=()=>selectDay(btn)
  btn.onpointerenter=e=>{if(e.pointerType==='mouse')selectDay(btn)}
 }
 selectDay(view.querySelector('.column:last-child'))
 for(const btn of view.querySelectorAll('[data-period]'))btn.onclick=()=>{
  if(period===+btn.dataset.period)return
  period=+btn.dataset.period
  view.classList.remove('enter')
  overview()
  view.querySelector('[data-period="'+period+'"]').focus({preventScroll:true})
 }
}
function account(){
 view.innerHTML='<form class="panel"><h3>'+(me.initial?'Ganti kata sandi sementara untuk mulai bekerja.':'Ganti kata sandi')+'</h3><div class="fields">'+
 ['Saat ini','Baru · minimal 12 karakter','Ulangi kata sandi baru'].map((s,i)=>'<label>'+s+'<input type="password" autocomplete="'+(i?'new-password':'current-password')+'" required maxlength="128" minlength="'+(i?12:1)+'"></label>').join('')+'</div><button class="primary">Simpan dan masuk ulang</button></form>'
 view.firstChild.onsubmit=e=>{
  e.preventDefault()
  const [old,next,repeat]=[...view.querySelectorAll('input')].map(i=>i.value)
  if(next!==repeat)return notify('Kata sandi baru tidak sama.')
  run(async()=>{await api('password',{old,next});location.reload()})
 }
}
const badge=c=>'<span class="tag '+(c.opened?'open':'')+'">'+branches[c.branch]+' · '+(c.opened?'Buka':'Tutup')+'</span>'
function report(r){
 let text='*Stok '+r.kind+' · '+branches[r.branch]+'*\n'+date(r.created)+' · '+r.author+'\n',last=''
 const needed=[]
 for(const [key,v] of JSON.parse(r.stock)){
  const [group,label]=key.split(' · ')
  if(last!==group)text+='\n*'+group+'*\n'
  last=group
  text+=label+': '+v+'\n'
  if(group!=='Pemeriksaan'&&['0','Beli','Habis','Habis total'].includes(v))needed.push(group==='Tortila'?'Tortila '+label:label)
 }
 const detail=r.detail?JSON.parse(r.detail):null
 if(detail?.openingAt)text+='\nBuka: '+date(detail.openingAt)+'\nTutup: '+date(r.created)+'\n'
 if(detail?.finance){
  const t=detail.finance
  text+='\n*Pengeluaran*\n'
  for(const x of detail.expenses||[])text+=x.name+(x.source==='Kas'?'':' ('+x.source+')')+' · '+money(x.amount)+'\n'
  text+='Total pengeluaran · '+money(t.cashExpenses+t.otherExpenses)+'\n\n*Gaji*\n'
  for(const w of detail.wages||[])text+=w.name+' · '+(w.choice==='Simpan'?'Rp0 diambil ('+money(w.amount)+' disimpan)':money(w.amount)+' diambil')+'\n'
  if(detail.payrollWarning)text+='Menunggu pemeriksaan gaji\n'
  text+='Gaji dibayar · '+money(t.salaryPaidCash+t.salaryPaidOther)+'\nGaji disimpan · '+money(t.salarySaved)+'\n'
  text+='\n*Uang pecah* · '+money(t.nextChange)+'\n*Uang laku* · '+money(t.sales)+'\n*Setoran tunai* · '+money(t.deposit)+'\n'
 }
 if(detail?.sales?.length)text+='\n*Penjualan*\n'+detail.sales.map(s=>s.method+': '+s.count+' transaksi · '+money(s.total)).join('\n')+'\n'
 text+='\n*Perlu dibeli*\n'+([...new Set(needed)].join(', ')||'Tidak ada')+'\n'
 return text
}
run(async()=>{try{await boot()}catch(e){if(e.message!=='Masuk kembali untuk melanjutkan.')throw e}})
