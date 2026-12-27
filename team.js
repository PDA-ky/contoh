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
el('out').onclick=()=>run(async()=>{await api('logout');location.reload()})
const pages=['Pesanan','Kasir','Stok','Absensi','Akun']
async function boot(){
 me=await api('me')
 document.querySelector('main').hidden=true
 el('team').hidden=false
 document.title='Dashboard | Kebab Syabab'
 el('person').textContent=me.name
 const admin=['all','finance'].includes(me.branch)
 branch=admin?'all':me.branch
 filter.innerHTML=Object.entries({all:'Semua gerobak',...branches}).filter(([id])=>admin||id===branch).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')
 filter.disabled=!admin
 nav.innerHTML=pages.filter(p=>me.branch!=='finance'||p!=='Kasir').map(p=>'<button>'+p+'</button>').join('')
 await go(me.initial?'Akun':'Pesanan')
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
nav.onclick=e=>{
 if(e.target.matches('button')&&leave())run(()=>go(e.target.textContent))
}
async function go(next){
 page=next
 serial++
 nav.hidden=!!me.initial
 filter.hidden=page==='Akun'
 el('heading').textContent=me.initial?'Buat kata sandi baru':page
 for(const btn of nav.children)btn.setAttribute('aria-current',btn.textContent===page)
 view.innerHTML='Memuat…'
 if(page==='Akun')return account()
 await refresh()
}
async function refresh(auto=false){
 const id=++serial
 const next=await api('data',{branch})
 if(id!==serial)return
 if(auto&&JSON.stringify(data)===JSON.stringify(next))return
 data=next
 if(!auto){
  view.classList.remove('enter')
  requestAnimationFrame(()=>view.classList.add('enter'))
 }
 if(page==='Pesanan')orders()
 if(page==='Absensi')attendance()
 if(page==='Stok')stock()
 if(page==='Kasir')pos()
}
setInterval(()=>{
 if(me&&!busy&&!document.hidden&&page==='Pesanan')refresh(true).catch(()=>notify('Pembaruan pesanan tertunda.'))
},15000)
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
