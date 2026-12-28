'use strict'
const opPages=['Gerobak','Penjualan','Belanja','Absensi','Ulasan']
let opOffset=0,reviewStars=0,salesRange={},clockDelta=0
const wib=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',weekday:'long',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
const duration=s=>Math.floor(Math.max(0,s)/3600)+' j '+Math.floor(Math.max(0,s)%3600/60)+' m'
function tickWib(){
 const now=Date.now()+clockDelta
 document.getElementById('clock-wib').textContent=wib.format(now).replace(/\./g,':')+' WIB'
 for(const n of document.querySelectorAll('[data-duration]'))n.textContent=duration(now/1000-Number(n.dataset.duration))
}
setInterval(tickWib,1000)
function canRefreshPanel(){
 return !busy&&!document.hidden&&el('ops')&&!view.querySelector('[data-dirty],details[open],form:focus-within')
}
setInterval(()=>{
 if(['Ulasan','Gerobak','Belanja','Absensi'].includes(page)&&canRefreshPanel())refresh(true).catch(()=>notify('Pembaruan tertunda.'))
},20000)
function opShortcuts(){
 const score=data.stars?.score
 return '<div class="shortcuts">'+[['Penjualan','Laporan omzet'],['Gerobak','Jam buka & tutup'],['Belanja',(data.queue||0)+' permintaan'],['Ulasan',score?score.toFixed(1)+' ★ · '+data.stars.n+' ulasan':'Belum ada nilai'],['Absensi','Masuk & pulang']].map(([name,detail])=>'<button data-page="'+name+'">'+icon(name)+'<span><b>'+name+'</b><small>'+detail+'</small></span></button>').join('')+'</div>'
}
const blank=(name,text)=>'<div class="empty">'+icon(name)+'<b>'+text+'</b></div>'
function pager(items){
 if(!opOffset&&items.length<21)return ''
 return '<div class="row pages"><button data-step="-20" '+(!opOffset?'disabled':'')+'>← Kembali</button><small>Halaman '+(opOffset/20+1)+'</small><button data-step="20" '+(items.length<=20?'disabled':'')+'>Berikutnya →</button></div>'
}
const metric=(label,value,info='',tone='')=>'<div class="tile op-stat '+tone+'"><small>'+label+'</small><strong>'+value+'</strong><small>'+info+'</small></div>'
async function loadOps(id,auto){
 const next=await api('operations',{page,branch,offset:opOffset,rating:reviewStars,...salesRange})
 if(id!==serial)return
 clockDelta=next.now*1000-Date.now()
 if(auto&&(!canRefreshPanel()||JSON.stringify({...next,now:0})===JSON.stringify({...data,now:0})))return
 if(auto&&page==='Belanja'&&next.requests.some(r=>!data.requests.some(p=>p.id===r.id)))notify('Ada permintaan belanja baru.')
 data=next
 const ui={Gerobak:hoursView,Absensi:shiftView,Belanja:purchaseView,Penjualan:salesView,Ulasan:reviewsView}
 view.innerHTML='<div id="ops">'+ui[page]()+'</div>'
 view.classList.toggle('enter',!auto)
 const root=el('ops')
 tickWib()
 root.oninput=e=>{const f=e.target.closest('form');if(f)f.dataset.dirty='1'}
 root.onsubmit=e=>{
  e.preventDefault()
  const form=e.target, fields=Object.fromEntries(new FormData(form))
  if(form.id==='range'){
   const from=v=>Date.parse(v+'T00:00:00Z')/86400000
   const start=from(fields.from),end=from(fields.to)
   if(end<start||end-start>92||end>data.today)return notify('Pilih rentang hingga 93 hari sampai hari ini.')
   salesRange={start,end}
   opOffset=0
   return run(()=>refresh())
  }
  if(fields.cost)fields.cost=Number(fields.cost)
  if([...root.querySelectorAll('form[data-dirty]')].some(f=>f!==form)&&!confirm('Isian lain belum disimpan. Lanjutkan?'))return
  saveOp(form.dataset.op,{branch:form.dataset.branch||branch,id:Number(form.dataset.id),...fields})
 }
 root.onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn||busy||btn.type==='submit'&&btn.form)return
  const d=btn.dataset
  if(d.step||d.rating||d.days||d.reload){
   if(!leave())return
   if(d.rating)reviewStars=+d.rating
   if(d.days)salesRange={start:data.today-Number(d.days)+1,end:data.today}
   if(!d.reload)opOffset=d.step?Math.max(0,opOffset+Number(d.step)):0
   run(async()=>{await refresh();el('ops').querySelector(d.step?'.op-history':'h3')?.scrollIntoView({block:'start'})})
  }
  if(d.shift)run(async()=>{
   await api('shift',{branch:data.mine?.branch||branch,start:!data.mine})
   opOffset=0
   await refresh()
   notify('Absensi tersimpan.')
  })
  if(d.op&&leave()&&confirm(d.op==='receiveStock'?'Barang ini sudah diterima gerobak?':'Batalkan permintaan ini?'))saveOp(d.op,{branch:d.branch,id:+d.id})
 }
}
function saveOp(op,fields){
 run(async()=>{
  await api('operations',{...fields,op})
  opOffset=0
  await refresh()
  notify(({hours:'Jadwal gerobak disimpan.',request:'Permintaan masuk ke daftar belanja Sukian.',buy:'Pembelian tercatat. Menunggu penerimaan gerobak.',receiveStock:'Barang diterima.',cancelRequest:'Permintaan dibatalkan.'})[op])
 })
}
const reloadBtn=()=>'<button data-reload="yes" class="refresh-op">Perbarui ↻</button>'
function hoursView(){
 const cards=data.carts.map(c=>{
  const act=c.opened?'Tutup':'Buka'
  const schedule=c.opens?c.opens+' – '+c.closes+' WIB'+(c.opens>c.closes?' · esok hari':''):'Belum dijadwalkan'
  return `<section class="tile clock-card">
   <div class="row"><h3>${icon('store')}${shortBranch(c.branch)}</h3><span class="tag ${c.opened?'open':''}">${c.opened?'Buka':'Tutup'}</span></div>
   <small>Jadwal harian</small><strong>${schedule}</strong>
   <p>${c.changed?'Terakhir '+(c.opened?'dibuka':'ditutup')+' '+date(c.changed):'Belum ada laporan stok.'}</p>
   ${me.branch==='finance'?'':'<button class="primary" data-page="Stok" data-branch="'+c.branch+'" data-sheet="'+act+'">'+act+' gerobak '+icon('arrow')+'</button>'}
   ${me.branch==='all'?`<details><summary>Atur jadwal</summary><form data-op="hours" data-branch="${c.branch}" class="op-form"><label>Buka<input required type="time" name="opens" value="${c.opens||''}"></label><label>Tutup<input type="time" name="closes" required value="${c.closes||''}"></label><button class="primary">Simpan jadwal</button></form></details>`:''}
  </section>`
 }).join('')
 return '<div class="op-grid">'+cards+'</div><p class="muted">Jadwal menggunakan WIB. Status gerobak berubah saat petugas menyimpan laporan stok buka atau tutup.</p><section class="tile op-history"><div class="row"><h3>Riwayat buka dan tutup</h3>'+reloadBtn()+'</div>'+
 (data.events.slice(0,20).map(s=>'<div class="line"><b class="tag '+(s.kind==='Buka'?'open':'')+'">'+s.kind+'</b><span>'+shortBranch(s.branch)+' · '+safe(s.author)+'</span><small>'+date(s.created)+'</small></div>').join('')||blank('Gerobak','Belum ada aktivitas'))+pager(data.events)+'</section>'
}
function shiftView(){
 const s=data.mine
 const card=metric(s?'Sedang bertugas di '+shortBranch(s.branch):'Absensi pribadi',s?'<span data-duration="'+s.arrived+'"></span>':safe(me.name),s?'Masuk '+date(s.arrived):branch==='all'?'Pilih gerobak untuk absen.':shortBranch(branch),'leaf')
 return '<div class="op-grid"><div class="tile punch">'+card+(s||branch!=='all'?'<button data-shift="yes">'+(s?'Absen pulang':'Absen masuk')+'</button>':'')+'</div><section class="tile"><div class="row"><h3>Aktif sekarang · '+data.present.length+'</h3>'+reloadBtn()+'</div>'+
 (data.present.map(p=>'<div class="line"><b class="avatar">'+initials(p.name)+'</b><span>'+safe(p.name)+'<small>'+shortBranch(p.branch)+'</small></span><b data-duration="'+p.arrived+'"></b></div>').join('')||blank('Absensi','Belum ada yang bertugas'))+'</section></div>'+
 '<section class="tile op-history"><h3>Riwayat absensi</h3>'+ (data.logs.slice(0,20).map(p=>'<div class="line"><span><b>'+safe(p.name)+'</b><small>'+shortBranch(p.branch)+'</small></span><span>Masuk '+date(p.arrived)+'<small>'+(p.departed?'Pulang '+date(p.departed):'Sedang bertugas')+'</small></span><b>'+(p.departed?duration(p.departed-p.arrived):'<span data-duration="'+p.arrived+'"></span>')+'</b></div>').join('')||blank('Absensi','Belum ada absensi'))+pager(data.logs)+'</section>'
}
function purchaseView(){
 const privileged=['all','finance'].includes(me.branch)
 const needs=data.requests.filter(r=>r.state==='Diminta')
 const kinds=new Set(Object.entries(me.materials.Tutup).flatMap(([g,items])=>items.map(i=>['Roti','Tortila'].includes(g)?g+' '+i:i.replace('Kondisi ',''))))
 const select=branch==='all'?'<label>Gerobak<select name="branch" required><option value="">Pilih gerobak</option>'+Object.entries(branches).map(([b,name])=>'<option value="'+b+'">'+name+'</option>').join('')+'</select></label>':''
 const request=`<section class="tile"><h3>${icon('plus')}Ajukan kebutuhan</h3>
  <form class="op-form" data-op="request">${select}<label>Bahan<input list="materials" name="item" maxlength="80" placeholder="Contoh, telur" required></label>
  <datalist id="materials">${[...kinds].map(m=>'<option value="'+safe(m)+'"></option>').join('')}</datalist>
  <label>Jumlah & satuan<input name="qty" required maxlength="40" placeholder="2 papan"></label>
  <label>Catatan<input name="note" maxlength="180" placeholder="Opsional"></label>
  <button class="primary">Kirim permintaan</button></form></section>`
 function card(r){
  const ident=' data-id="'+r.id+'" data-branch="'+r.branch+'"'
  const item=r.item.replace(/^(Roti|Tortila) /,'')
  const art=stockImage(item==='daging kebab'?'Daging':'',item==='gas'?'Gas':item)
  const waiting=r.state==='Diminta'
  return `<article class="supply-card">
   <div class="row"><b class="tag ${waiting?'':'open'}">${r.state}</b><small>${shortBranch(r.branch)}</small></div>
   <div class="line">${art}<span><b>${safe(r.item)}</b><small>${safe(r.qty||'Jumlah belum ditentukan')}</small></span></div>
   <small>${safe(r.author)} · ${date(r.created)}</small>
   ${r.note?'<p>'+safe(r.note)+'</p>':''}
   ${r.buyer?'<p><b>'+money(r.cost)+'</b> · '+safe(r.buyer)+'<small>'+date(r.purchased)+'</small></p>':''}
   ${r.received?'<small>'+r.state+' · '+safe(r.receiver)+' · '+date(r.received)+'</small>':''}
   ${waiting&&privileged?`<details><summary>Catat pembelian</summary><form class="op-form" data-op="buy"${ident}><label>Jumlah dibeli<input required maxlength="40" name="qty" value="${safe(r.qty)}" placeholder="Jumlah dan satuan"></label><label>Total biaya (Rp)<input required type="number" min="1" max="999999999" inputmode="numeric" name="cost"></label><button class="primary">Sudah dibeli</button></form><button data-op="cancelRequest"${ident}>Batalkan permintaan</button></details>`:''}
   ${r.state==='Dibeli'&&me.branch!=='finance'?'<button class="primary" data-op="receiveStock"'+ident+'>Barang diterima</button>':''}
   </article>`
 }
 return '<div class="op-grid">'+metric('Perlu dibeli',needs.length+' bahan','Permintaan aktif','leaf')+metric('Menunggu diterima',data.requests.length-needs.length,'Sudah dibeli')+metric('Belanja hari ini',money(data.spend.total),'Berdasarkan waktu pembelian')+'</div>'+request+
 '<section class="tile"><div class="row"><h3>'+icon('Belanja')+(me.branch==='finance'?'Daftar belanja Sukian':'Permintaan belanja')+'</h3>'+reloadBtn()+'</div><p class="muted">Konfirmasi barang saat sudah tiba. Jumlah stok aktual tetap dicatat saat buka dan tutup.</p><div class="purchase-list">'+(data.requests.map(card).join('')||blank('Belanja','Semua permintaan sudah ditangani'))+'</div></section>'+
 '<section class="tile op-history"><h3>Riwayat belanja</h3><div class="purchase-list">'+(data.archive.slice(0,20).map(card).join('')||blank('Belanja','Belum ada riwayat'))+'</div>'+pager(data.archive)+'</section>'
}
function reviewsView(){
 const stats=(b)=>{
  const entries=data.scores.filter(s=>!b||s.branch===b)
  const n=entries.reduce((t,s)=>t+s.n,0)
  return metric(b?shortBranch(b):'Rata-rata',n?(entries.reduce((t,s)=>t+s.n*s.rating,0)/n).toFixed(1)+' ★':'—',n+' ulasan',b?'':'leaf')
 }
 const list=data.feedback.slice(0,20).map(r=>'<article class="op-review"><div class="row"><b>KS-'+r.ticket+' · '+shortBranch(r.branch)+'</b><span aria-label="'+r.rating+' bintang">'+'★'.repeat(r.rating)+'☆'.repeat(5-r.rating)+'</span></div><p>'+safe(r.comment||'Tanpa komentar')+'</p><small>'+date(r.created)+'</small></article>').join('')
 return '<div class="op-grid">'+stats()+(branch==='all'?Object.keys(branches).map(stats).join(''):'')+'</div><section class="tile op-history"><div class="row"><h3>Ulasan pelanggan</h3>'+reloadBtn()+'</div><div class="chips">'+[0,5,4,3,2,1].map(n=>'<button aria-pressed="'+(n===reviewStars)+'" data-rating="'+n+'">'+(n?n+' ★':'Semua')+'</button>').join('')+'</div>'+(list||blank('Ulasan','Belum ada ulasan untuk pilihan ini'))+pager(data.feedback)+'</section>'
}
function salesView(){
 const iso=day=>new Date(day*86400000).toISOString().slice(0,10)
 const total=k=>data.daily.reduce((t,s)=>t+s[k],0)
 const amt=total('amount'),fees=total('shipping'),codes=total('codes')
 const info=metric('Omzet produk',money(amt),total('n')+' transaksi selesai','leaf')+metric('Ongkir',money(fees),'Kode unik '+money(codes))+metric('Total diterima',money(amt+fees+codes),'Produk, ongkir dan kode unik')
 const methods=['QRIS','Tunai'].map(method=>{
  const list=data.daily.filter(r=>r.method===method)
  const received=list.reduce((n,r)=>n+r.amount+r.shipping+r.codes,0)
  return '<div class="line"><span>'+method+'<small>'+list.reduce((n,r)=>n+r.n,0)+' transaksi</small></span><b>'+money(received)+'</b></div>'
 }).join('')
 const sales=data.receipts.slice(0,20).map(r=>'<div class="line"><span><b>KS-'+r.id+' · '+shortBranch(r.branch)+'</b><small>'+date(r.created)+'</small></span><b class="tag">'+safe(r.method||'Lainnya')+'</b><b>'+money(r.total+(r.fee||0)+r.pay_code)+'</b></div>').join('')
 const best=data.best.map(m=>'<div class="ranking"><div class="row"><b>'+safe(m.name)+'</b><small>'+m.qty+' porsi</small></div><i style="--level:'+100*m.qty/data.best[0].qty+'%"></i></div>').join('')
 const outlets=Object.keys(branches).filter(b=>branch==='all'||branch===b).map(b=>{
  const rows=data.daily.filter(r=>r.branch===b)
  return '<div class="line"><span>'+shortBranch(b)+'<small>'+rows.reduce((n,r)=>n+r.n,0)+' transaksi</small></span><b>'+money(rows.reduce((n,r)=>n+r.amount,0))+'</b></div>'
 }).join('')
 return `<section class="tile"><div class="row"><h3>Periode penjualan</h3><div class="chips">${[1,7,30].map(n=>'<button data-days="'+n+'" aria-pressed="'+(data.end===data.today&&data.start===data.today-n+1)+'">'+(n===1?'Hari ini':n+' hari')+'</button>').join('')}</div></div>
 <form class="op-form" id="range"><label>Dari<input type="date" required name="from" max="${iso(data.today)}" value="${iso(data.start)}"></label><label>Sampai<input type="date" required name="to" max="${iso(data.today)}" value="${iso(data.end)}"></label><button class="primary">Tampilkan</button></form></section>
 <div class="op-grid">${info}</div><div class="op-grid"><section class="tile"><h3>Omzet per gerobak</h3>${outlets}</section><section class="tile"><h3>Penerimaan per metode</h3>${methods}</section><section class="tile"><h3>Menu terlaris</h3>${best||blank('Penjualan','Belum ada penjualan')}</section></div>
 <section class="tile op-history"><h3>Transaksi selesai</h3><p class="muted">Berdasarkan tanggal pesanan dalam WIB.</p>${sales||blank('Penjualan','Belum ada transaksi selesai')}${pager(data.receipts)}</section>`
}