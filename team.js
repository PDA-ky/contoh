'use strict'
const el=id=>document.getElementById(id)
const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=v=>'Rp'+v.toLocaleString('id-ID')
const date=t=>new Date(t*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'})+' WIB'
const login=document.querySelector('main form'),nav=document.querySelector('nav'),view=el('view'),filter=el('filter')
let me,data,page,branch,busy=false,timer,serial=0,cart={},receipt=''
function notify(msg){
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
 try{await fn()}catch(e){notify(e.message)}finally{busy=false}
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
el('out').onclick=()=>leave()&&run(async()=>{await api('logout');location.reload()})
const shapes={
 Ringkasan:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 Pesanan:'M5 3h14v18l-3-2-4 2-4-2-3 2z M9 8h6 M9 12h4',
 Kasir:'M3 6h18v13H3z M3 10h18 M7 15h3',
 Stok:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M8 4.5l9 5',
 Absensi:'M15 21v-2a6 5 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 12l2 2 4-5',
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
const pages=['Ringkasan','Pesanan','Kasir','Stok','Absensi']
let period=7
async function boot(){
 me=await api('me')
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
 filter.innerHTML=Object.entries({all:'Semua gerobak',...branches}).filter(([id])=>admin||id===branch).map(([id,name])=>'<option value="'+id+'">'+name.replace('Gerobak ','')+'</option>').join('')
 filter.disabled=!admin
 const visible=pages.filter(p=>me.branch!=='finance'||p!=='Kasir')
 nav.innerHTML=visible.map(p=>'<button data-page="'+p+'">'+icon(p)+p+'</button>').join('')
 el('rail').innerHTML=[...visible,'Akun'].map(p=>'<button title="'+p+'" aria-label="'+p+'" data-page="'+p+'">'+icon(p)+'</button>').join('')
 await go(me.initial?'Akun':'Ringkasan')
}
function leave(){
 return !view.querySelector('[data-dirty]')||confirm('Tinggalkan isian yang belum disimpan?')
}
filter.onchange=()=>{
 if(busy||!leave()){filter.value=branch;return}
 branch=filter.value
 cart={}
 receipt=''
 run(()=>go(page))
}
el('team').addEventListener('click',e=>{
 const target=e.target.closest('[data-page]')
 if(!target||busy||me.initial)return
 if(target.dataset.page===page&&!view.querySelector('[data-page]')){window.scrollTo(0,0);return}
 if(!leave())return
 const next=target.dataset.page
 if(next==='Kasir'&&me.branch==='finance')return
 if(target.dataset.branch)branch=filter.value=target.dataset.branch
 run(()=>go(next))
})
// Same sliding marker as the public navigation in motion.js.
function moveMarker(){
 const link=nav.querySelector('[aria-current=page]')
 if(!link||!link.offsetWidth)return
 nav.style.setProperty('--marker-x',link.offsetLeft+'px')
 nav.style.setProperty('--marker-w',link.offsetWidth+'px')
}
new ResizeObserver(moveMarker).observe(nav)
async function go(next){
 if(page==='Kasir'&&next!=='Kasir'){cart={};receipt=''}
 page=next
 serial++
 nav.hidden=el('rail').hidden=el('bell').hidden=!!me.initial
 filter.parentNode.hidden=page==='Akun'
 el('quick').hidden=page!=='Ringkasan'||me.branch==='finance'
 el('heading').innerHTML=me.initial?'Buat kata sandi baru':page==='Ringkasan'?'Selamat datang, <span>'+safe(me.name.split(' ')[0])+'</span>':page
 for(const btn of document.querySelectorAll('header [data-page],#rail button')){
  if(btn.dataset.page===page)btn.setAttribute('aria-current','page')
  else btn.removeAttribute('aria-current')
 }
 moveMarker()
 window.scrollTo(0,0)
 view.classList.remove('enter')
 view.innerHTML='<div class="loading" role="status">Memuat…</div>'
 if(page==='Akun'){account();view.classList.add('enter');return}
 try{await refresh()}catch(error){
  view.innerHTML='<button data-page="'+page+'">Coba lagi</button>'
  throw error
 }
}
async function refresh(auto=false){
 const id=++serial
 const next=await api('data',{branch,summary:page==='Ringkasan'})
 if(id!==serial)return
 if(auto&&JSON.stringify(data)===JSON.stringify(next))return
 data=next
 const active=data.active??data.orders.filter(o=>['Baru','Diproses'].includes(o.state)).length
 el('bell').classList.toggle('pending',active>0)
 el('bell').title=active+' pesanan aktif'
 el('bell').setAttribute('aria-label',el('bell').title)
 view.classList.toggle('enter',!auto)
 if(page==='Ringkasan')overview()
 if(page==='Pesanan')orders()
 if(page==='Absensi')attendance()
 if(page==='Stok')stock()
 if(page==='Kasir')pos()
}
setInterval(()=>{
 if(me&&!busy&&!document.hidden&&['Ringkasan','Pesanan'].includes(page))refresh(true).catch(()=>notify('Pembaruan pesanan tertunda.'))
},15000)
const jump=p=>'<button class="circle jump" data-page="'+p+'" title="Buka '+p+'" aria-label="Buka '+p+'">'+icon('arrow')+'</button>'
const shortBranch=b=>branches[b].replace('Gerobak ','')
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
 view.innerHTML=`<div class="overview">
  <div class="revenue tile">
   <div class="row"><h3>Omzet hari ini</h3>${jump('Pesanan')}</div>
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
   <div class="row"><h3>${icon('store')}Gerobak</h3>${jump('Stok')}</div>
   ${data.carts.map(c=>'<button class="cart-link" data-page="Stok" data-branch="'+c.branch+'">'+shortBranch(c.branch)+'<span class="state '+(c.opened?'Selesai':'Batal')+'">'+(c.opened?'Buka':'Tutup')+'</span></button>').join('')}
   <div class="crew">
    <div class="row"><h3>${staff?'Absensi saya':'Tim bertugas'}</h3>${jump('Absensi')}</div>
    ${data.shifts.length?'<div class="faces">'+data.shifts.map(s=>'<span class="avatar" title="'+safe(s.name)+' · '+shortBranch(s.branch)+'">'+initials(s.name)+'</span>').join('')+'</div><p>'+data.shifts.map(s=>safe(s.name)).join(', ')+'</p>':'<p class="muted">'+(staff?'Belum absen masuk':'Belum ada yang absen masuk')+'</p>'}
   </div>
  </div>
 </div>`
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
function orders(){
 const active=data.orders.filter(o=>['Baru','Diproses'].includes(o.state))
 view.innerHTML='<div class="row">'+data.carts.map(badge).join('')+'<button id="reload">Perbarui</button></div><p style="margin:18px 0">'+active.length+' pesanan aktif · Diperbarui tiap 15 detik</p>'+
 (data.orders.map(o=>'<article class="panel"><div class="row"><b>KS-'+o.id+' · '+branches[o.branch]+'</b><span class="tag">'+o.state+'</span></div><small>'+date(o.created)+' · '+safe(o.source)+'</small><p>'+safe([o.customer,o.phone,o.service==='delivery'?'Antar':'Ambil sendiri',o.address].filter(Boolean).join(' · '))+'</p>'+
 JSON.parse(o.items).map(i=>'<div class="line"><span>'+i.n+' × '+safe(i.name)+'<br><small>'+safe(i.detail)+(i.note?' · Catatan '+safe(i.note):'')+'</small></span>'+money(i.n*i.price)+'</div>').join('')+
 '<div class="row"><strong>'+money(o.total)+'</strong>'+(active.includes(o)&&me.branch!=='finance'?'<button data-id="'+o.id+'">Batal</button><button class="primary" data-id="'+o.id+'">'+(o.state==='Baru'?'Proses':'Selesai')+'</button>':'')+'</div></article>').join('')||'<p class="panel">Belum ada pesanan.</p>')
 el('reload').onclick=()=>run(()=>refresh())
 for(const btn of view.querySelectorAll('[data-id]'))btn.onclick=()=>run(async()=>{
  const o=active.find(x=>x.id===Number(btn.dataset.id))
  if(btn.textContent==='Batal'&&!confirm('Batalkan KS-'+o.id+'?'))return
  await api('status',{branch:o.branch,id:o.id,before:o.state,state:btn.textContent==='Proses'?'Diproses':btn.textContent})
  await refresh()
 })
}
function attendance(){
 const current=data.shifts.find(s=>s.email===data.email&&!s.departed)
 view.innerHTML=(me.branch==='finance'?'':current||branch!=='all'?'<button class="primary" id="shift">'+(current?'Absen pulang':'Absen masuk')+'</button>':'Pilih gerobak untuk absen.')+
 '<div class="panel" style="margin-top:18px"><h3>Riwayat absensi</h3>'+ (data.shifts.map(s=>'<div class="line"><span>'+safe(s.name)+' · '+branches[s.branch]+'</span><small>Masuk '+date(s.arrived)+'<br>'+(s.departed?'Pulang '+date(s.departed):'Sedang bertugas')+'</small></div>').join('')||'Belum ada absensi.')+'</div>'
 if(el('shift'))el('shift').onclick=()=>run(async()=>{
  await api('shift',{branch:current?.branch||branch,start:!current})
  await refresh()
 })
}
function report(r){
 let text='*Stok '+r.kind+' · '+branches[r.branch]+'*\n'+date(r.created)+' · '+r.author+'\n',last=''
 for(const [key,v] of JSON.parse(r.stock)){
  const [group,label]=key.split(' · ')
  if(last!==group)text+='\n*'+group+'*\n'
  last=group
  text+=label+': '+v+'\n'
 }
 return text
}
function stock(showFirst=false){
 view.innerHTML='<div class="row">'+data.carts.map(badge).join('')+'</div><div id="editor" style="margin:18px 0"></div><h3>Riwayat stok</h3>'+
 (data.reports.map((r,i)=>'<details '+(showFirst&&!i?'open':'')+'><summary>'+r.kind+' · '+branches[r.branch]+' · '+date(r.created)+'</summary><pre>'+safe(report(r))+'</pre><a class="primary" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text='+encodeURIComponent(report(r))+'">Bagikan ke grup WhatsApp</a></details>').join('')||'Belum ada laporan.')
 if(me.branch==='finance')return
 if(branch==='all'){el('editor').textContent='Pilih satu gerobak untuk mengisi stok.';return}
 el('editor').innerHTML='<div class="row"><button id="Buka">Isi stok buka</button><button id="Tutup">Isi stok tutup</button></div><div id="sheet"></div>'
 for(const kind of ['Buka','Tutup'])el(kind).onclick=()=>{
  if(!leave())return
  el('sheet').innerHTML='<form class="panel enter" style="margin-top:14px"><h3>'+kind+' · '+branches[branch]+'</h3><p>'+(kind==='Buka'?'Isi jumlah awal. Tulis tanda strip bila tidak ada roti berjamur.':'Isi jumlah atau keterangan seperti aman, habis, atau beli.')+'</p>'+
  Object.entries(me.materials[kind]).map(([group,fields])=>'<h3 style="margin-top:20px">'+group+'</h3><div class="fields">'+fields.map(field=>{
   const key=group+' · '+field
   return '<label>'+field+(['Gas','Daging'].includes(group)?'<select required name="'+key+'"><option value="">Pilih kondisi</option><option>Masih banyak</option><option>Setengah lagi</option><option>Sedikit lagi</option><option>Habis total</option></select>':'<input required name="'+key+'" '+(kind==='Buka'&&group!=='Pemeriksaan'?'inputmode="numeric" pattern="[0-9]{1,6}"':'maxlength="100" pattern=".*\\S.*"')+'>')+'</label>'
  }).join('')+'</div>').join('')+'<button class="primary">Simpan dan '+kind.toLowerCase()+' gerobak</button></form>'
  const f=el('sheet').firstChild
  f.oninput=()=>f.dataset.dirty='1'
  f.onsubmit=e=>{
   e.preventDefault()
   if(!confirm(kind+' '+branches[branch]+' dan simpan laporan?'))return
   run(async()=>{
    await api('stock',{branch,kind,stock:Object.fromEntries(new FormData(f))})
    delete f.dataset.dirty
    await refresh()
    stock(true)
    notify('Laporan tersimpan. Pilih grup saat membagikan.')
   })
  }
 }
}
function pos(){
 if(branch==='all'||!data.carts[0].opened){
  view.innerHTML='<p class="panel">'+(branch==='all'?'Pilih gerobak untuk mulai berjualan.':'Buka gerobak melalui menu Stok terlebih dahulu.')+'</p>'
  return
 }
 view.innerHTML='<div class="cols"><div class="panel"><h3>Tambah produk</h3><label>Menu<select id="category">'+[...new Set(menu.map(r=>r.kind))].map(k=>'<option>'+k+'</option>').join('')+'</select></label><label>Varian<select id="variant"></select></label><button id="plus">+ Tambah</button></div><div class="panel"><h3>Transaksi tunai</h3><div id="lines"></div><label>Uang diterima<input inputmode="numeric" id="cash"></label><p id="change"></p><button id="pay" class="primary">Catat pembayaran</button></div></div>'
 const variants=()=>el('variant').innerHTML=menu.filter(r=>r.kind===el('category').value).map(r=>'<option value="'+r.code+'">'+r.variant+' · '+money(r.price)+'</option>').join('')
 el('category').onchange=variants
 variants()
 let total
 function update(){
  total=0
  el('lines').innerHTML=Object.entries(cart).map(([key,n])=>{
   const r=resolveItem(key)
   total+=n*r.price
   return '<div class="line"><span>'+n+' × '+safe(r.kind+' '+r.variant)+'<br>'+money(n*r.price)+'</span><button data-code="'+key+'">−</button></div>'
  }).join('')+'<h3>Total '+money(total)+'</h3>'
  for(const btn of view.querySelectorAll('[data-code]'))btn.onclick=()=>{if(!busy){if(!--cart[btn.dataset.code])delete cart[btn.dataset.code];receipt='';update()}}
  if(total)el('lines').dataset.dirty='1'
  else delete el('lines').dataset.dirty
  el('cash').oninput()
 }
 el('cash').oninput=()=>{
  const value=el('cash').value
  const ok=total>0&&/^[0-9]{1,12}$/.test(value)&&Number(value)>=total
  el('pay').disabled=!ok
  el('change').textContent=ok?'Kembalian '+money(Number(value)-total):'Masukkan nominal tanpa titik.'
 }
 el('plus').onclick=()=>{
  if(busy)return
  const key=el('variant').value
  cart[key]=Math.min(99,(cart[key]||0)+1)
  receipt=''
  update()
 }
 el('pay').onclick=()=>run(async()=>{
  if(!confirm('Pembayaran '+money(total)+' sudah diterima?'))return
  receipt||=crypto.randomUUID()
  const result=await api('pos',{items:cart,branch,id:receipt})
  notify(result.number+' tercatat. '+el('change').textContent)
  cart={}
  receipt=''
  el('cash').value=''
  update()
 })
 update()
}
run(async()=>{try{await boot()}catch(e){if(e.message!=='Masuk kembali untuk melanjutkan.')throw e}})
