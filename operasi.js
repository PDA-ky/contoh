'use strict'
const opPages=['Gerobak','Penjualan','Keuangan','Belanja','Absensi','Ulasan','Pengaturan']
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
 if(page==='Keuangan')return loadFinance(id,auto)
 if(page==='Pengaturan')return loadSettings(id)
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
 root.onsubmit=async e=>{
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
  if([...root.querySelectorAll('form[data-dirty]')].some(f=>f!==form)&&!await syababUI.confirm({type:'warning',title:'Isian lain belum disimpan',message:'Lanjutkan tanpa menyimpan isian lain?',cancelText:'Lanjut mengisi',confirmText:'Lanjutkan',danger:true}))return
  saveOp(form.dataset.op,{branch:form.dataset.branch||branch,id:Number(form.dataset.id),...fields})
 }
 root.onclick=async e=>{
  const btn=e.target.closest('button')
  if(!btn||busy||btn.type==='submit'&&btn.form)return
  const d=btn.dataset
  if(d.photo)return run(async()=>{
   const result=await api('attendancePhoto',{branch:d.branch,id:Number(d.photo),kind:d.kind})
   const dialog=document.createElement('dialog');dialog.className='attendance-dialog'
   dialog.innerHTML='<div class="row"><h3>Bukti absen '+safe(d.kind)+'</h3><button class="circle" aria-label="Tutup">×</button></div><img class="attendance-proof" alt="Bukti foto absensi" src="'+result.photo+'"><p>Foto hanya untuk pemeriksaan petugas berwenang.</p>'
   el('team').append(dialog);dialog.onclose=()=>dialog.remove();dialog.querySelector('button').onclick=()=>dialog.close();dialog.showModal()
  })
  if(d.step||d.rating||d.days||d.reload){
   if(!await leave())return
   if(d.rating)reviewStars=+d.rating
   if(d.days)salesRange={start:data.today-Number(d.days)+1,end:data.today}
   if(!d.reload)opOffset=d.step?Math.max(0,opOffset+Number(d.step)):0
   run(async()=>{await refresh();el('ops').querySelector(d.step?'.op-history':'h3')?.scrollIntoView({block:'start'})})
  }
  if(d.shift)run(async()=>{
   const photo=await captureAttendance(!data.mine)
   if(!photo)return
   await api('shift',{branch:data.mine?.branch||branch,start:!data.mine,photo})
   opOffset=0
   await refresh()
   notify('Absensi tersimpan.')
  })
  if(d.salary)run(async()=>{
   await api('finance',{branch:data.mine?.branch||branch,op:'salaryChoice',choice:d.salary})
   await refresh()
   notify('Pilihan gaji '+d.salary.toLowerCase()+' tersimpan.')
  })
  if(d.op&&await leave()&&await syababUI.confirm({type:'warning',title:d.op==='receiveStock'?'Konfirmasi barang diterima':'Batalkan permintaan',message:d.op==='receiveStock'?'Barang ini sudah diterima gerobak?':'Permintaan ini akan dibatalkan.',confirmText:d.op==='receiveStock'?'Ya, sudah diterima':'Batalkan permintaan',cancelText:'Kembali',danger:d.op!=='receiveStock'}))saveOp(d.op,{branch:d.branch,id:+d.id})
 }
}
async function captureAttendance(start){
 if(!navigator.mediaDevices?.getUserMedia)throw Error('Kamera tidak tersedia di perangkat ini.')
 const dialog=document.createElement('dialog')
 dialog.className='attendance-dialog'
 dialog.innerHTML='<div class="row"><h3>'+(start?'Absen masuk':'Absen pulang')+'</h3><button type="button" class="circle" data-close aria-label="Tutup">×</button></div><p>Posisikan wajah di dalam lingkaran, menghadap kamera, dengan cahaya yang cukup.</p><div class="camera-frame"><video autoplay playsinline muted></video><img alt="Pratinjau foto absensi" hidden><span aria-hidden="true"></span></div><p class="camera-status" role="status">Meminta izin kamera…</p><div class="row"><button type="button" data-capture>Ambil foto</button><button type="button" class="primary" data-confirm disabled>Konfirmasi absensi</button></div>'
 el('team').append(dialog)
 const video=dialog.querySelector('video'),preview=dialog.querySelector('img'),status=dialog.querySelector('.camera-status')
 let stream,photo=null
 const cleanup=()=>{stream?.getTracks().forEach(t=>t.stop());dialog.remove()}
 const result=new Promise(resolve=>{
  dialog.onclose=()=>{cleanup();resolve(null)}
  dialog.querySelector('[data-close]').onclick=()=>dialog.close()
  dialog.querySelector('[data-capture]').onclick=async()=>{
   if(!video.videoWidth)return
   try{
    if('FaceDetector' in window){
     const faces=await new FaceDetector({fastMode:true,maxDetectedFaces:2}).detect(video)
     if(faces.length!==1){status.textContent='Pastikan tepat satu wajah terlihat jelas.';return}
    }
    const canvas=document.createElement('canvas');canvas.width=480;canvas.height=480
    const side=Math.min(video.videoWidth,video.videoHeight),x=(video.videoWidth-side)/2,y=(video.videoHeight-side)/2
    canvas.getContext('2d').drawImage(video,x,y,side,side,0,0,480,480)
    photo=canvas.toDataURL('image/jpeg',.67)
    if(photo.length>225000){status.textContent='Foto terlalu besar. Coba lagi.';photo=null;return}
    preview.src=photo;preview.hidden=false;video.hidden=true
    dialog.querySelector('[data-confirm]').disabled=false
    status.textContent='Periksa foto, lalu konfirmasi. Foto ini adalah bukti absensi, bukan verifikasi identitas otomatis.'
   }catch{status.textContent='Deteksi wajah belum tersedia. Pastikan wajah terlihat jelas lalu coba lagi.'}
  }
  dialog.querySelector('[data-confirm]').onclick=()=>{if(photo){dialog.onclose=null;cleanup();resolve(photo)}}
 })
 dialog.showModal()
 try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:720}}});video.srcObject=stream;status.textContent='Kamera siap. Pastikan wajah terlihat jelas.'}
 catch{status.textContent='Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser lalu coba lagi.';dialog.querySelector('[data-capture]').disabled=true}
 return result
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
  const schedule=c.opens?c.opens+' – '+c.closes+' WIB'+(c.opens>c.closes?' · esok hari':''):'Belum dijadwalkan'
  return `<section class="tile clock-card">
   <div class="row"><h3>${icon('store')}${shortBranch(c.branch)}</h3><span class="tag ${c.opened?'open':''}">${c.opened?'Buka':'Tutup'}</span></div>
   <small>Jadwal harian</small><strong>${schedule}</strong>
   <p>${c.changed?'Terakhir '+(c.opened?'dibuka':'ditutup')+' '+date(c.changed):'Belum ada laporan stok.'}</p>
   <b>${startLabel(c)}</b>
   ${shiftButtons(c)}
   ${me.branch==='all'?`<details><summary>Atur jadwal</summary><form data-op="hours" data-branch="${c.branch}" class="op-form"><label>Buka<input required type="time" name="opens" value="${c.opens||''}"></label><label>Tutup<input type="time" name="closes" required value="${c.closes||''}"></label><button class="primary">Simpan jadwal</button></form></details>`:''}
  </section>`
 }).join('')
 return '<div class="op-grid">'+cards+'</div><p class="muted">Jadwal menggunakan WIB. Jam buka tercatat ketika tombol Buka ditekan. Gerobak tutup saat laporan tutup disimpan.</p><section class="tile op-history"><div class="row"><h3>Riwayat buka dan tutup</h3>'+reloadBtn()+'</div>'+
 (data.events.slice(0,20).map(s=>'<div class="line"><b class="tag '+(s.kind==='Buka'?'open':'')+'">'+s.kind+'</b><span>'+shortBranch(s.branch)+' · '+safe(s.author)+'</span><small>'+date(s.created)+'</small></div>').join('')||blank('Gerobak','Belum ada aktivitas'))+pager(data.events)+'</section>'
}
function shiftView(){
 const s=data.mine
 const card=metric(s?'Sedang bertugas di '+shortBranch(s.branch):'Absensi pribadi',s?'<span data-duration="'+s.arrived+'"></span>':safe(me.name),s?'Masuk '+date(s.arrived):branch==='all'?'Pilih gerobak untuk absen.':shortBranch(branch),'leaf')
 const salary=s?'<div class="salary-choice"><b>Gaji sesi ini</b><p>Pilih sebelum tutup. Jika belum memilih, gaji disimpan. Uangnya tetap di kas dan saldo bisa dicairkan lewat Bang Sukian.</p><div><button type="button" data-salary="Ambil" aria-pressed="'+(data.salaryChoice?.choice==='Ambil')+'">Ambil gaji</button><button type="button" data-salary="Simpan" aria-pressed="'+(data.salaryChoice?.choice==='Simpan')+'">Simpan gaji</button></div></div>':''
 return '<div class="op-grid"><div class="tile punch">'+card+(s||branch!=='all'?'<button data-shift="yes">'+(s?'Absen pulang':'Absen masuk')+'</button>':'')+salary+'</div><section class="tile"><div class="row"><h3>Aktif sekarang · '+data.present.length+'</h3>'+reloadBtn()+'</div>'+
 (data.present.map(p=>'<div class="line"><b class="avatar">'+initials(p.name)+'</b><span>'+safe(p.name)+'<small>'+shortBranch(p.branch)+'</small></span><b data-duration="'+p.arrived+'"></b></div>').join('')||blank('Absensi','Belum ada yang bertugas'))+'</section></div>'+
 '<section class="tile op-history"><h3>Riwayat absensi</h3>'+ (data.logs.slice(0,20).map(p=>'<div class="line"><span><b>'+safe(p.name)+'</b><small>'+shortBranch(p.branch)+'</small></span><span>Masuk '+date(p.arrived)+'<small>'+(p.departed?'Pulang '+date(p.departed):'Sedang bertugas')+'</small></span><div><b>'+(p.departed?duration(p.departed-p.arrived):'<span data-duration="'+p.arrived+'"></span>')+'</b><div class="photo-actions"><button data-photo="'+p.id+'" data-kind="Masuk" data-branch="'+p.branch+'">Foto masuk</button>'+(p.departed?'<button data-photo="'+p.id+'" data-kind="Pulang" data-branch="'+p.branch+'">Foto pulang</button>':'')+'</div></div></div>').join('')||blank('Absensi','Belum ada absensi'))+pager(data.logs)+'</section>'
}
async function loadFinance(id,auto){
 const sites=branch==='all'?Object.keys(branches):[branch]
 const rows=await Promise.all(sites.map(async site=>{
  const history=await api('finance',{branch:site})
  const preview=await api('finance',{branch:site,op:'preview'}).catch(()=>null)
  return {site,...history,preview}
 }))
 const notices=me.branch==='finance'?await api('notifications'):[]
 if(id!==serial)return
 if(auto&&view.querySelector('[data-dirty],form:focus-within,details[open]'))return
 data={finance:rows,notices}
 const admin=['all','finance'].includes(me.branch)
 view.innerHTML='<div id="ops" class="finance-page">'+
 (notices.length?'<section class="tile finance-notices"><h3>Perlu diperiksa · '+notices.length+'</h3>'+notices.map(n=>'<button data-review="'+n.opening_id+'" data-notice="'+n.id+'" data-branch="'+n.branch+'">Laporan tutup '+safe(shortBranch(n.branch))+' · '+date(n.created)+' →</button>').join('')+'</section>':'')+
 rows.map(({site,history,preview,rates,salaries})=>{
  const latest=history[0],current=preview?.opening?.status==='Buka',t=preview?.totals
  const expense=current&&me.branch!=='finance'?'<section class="tile"><h3>Catat pengeluaran · '+safe(shortBranch(site))+'</h3><p>Pengeluaran hari ini otomatis masuk laporan tutup.</p><form data-finance="expense" data-branch="'+site+'" data-opening="'+preview.opening.id+'" class="op-form"><label>Nama produk<input required minlength="2" name="name" maxlength="100" placeholder="Contoh: Srikaya dan meses"></label><label>Harga (Rp)<input required type="number" min="1" max="999999999" inputmode="numeric" name="amount" placeholder="46000"></label><details class="extra-expense"><summary>Sumber dana dan catatan (opsional)</summary><label>Sumber<select name="source"><option>Kas</option><option>Lainnya</option></select></label><label>Catatan<input name="note" maxlength="300" placeholder="Opsional"></label></details><button class="primary">Simpan pengeluaran</button></form><div class="finance-expenses" aria-label="Riwayat pengeluaran hari ini">'+(preview.expenses.length?preview.expenses.map(x=>'<div><span>'+safe(x.name)+' · '+safe(x.source)+'</span><b>'+money(x.amount)+'</b></div>').join(''):'<p>Belum ada pengeluaran. Rp0.</p>')+'</div></section>':''
  const summary=history.filter(h=>h.closed_at).slice(0,10).map(h=>{
   const s=h.summary?JSON.parse(h.summary):null
   return '<article class="finance-report"><div class="row"><b>'+date(h.closed_at)+'</b><span class="tag '+(h.status==='Selesai'?'open':'')+'">'+safe(h.status)+'</span></div>'+
   (s?'<div class="finance-lines">'+[['Uang laku',s.sales],['Tunai',s.cashSales],['QRIS',s.qrisSales],['Transfer',s.transferSales||0],['Pengeluaran',s.cashExpenses+s.otherExpenses],['Gaji hari ini',s.salaryTotal],['Gaji disimpan',s.salarySaved],['Kas seharusnya',s.expectedCash],['Kas aktual',s.actualCash],['Selisih',s.difference],['Uang pecah besok',s.nextChange],['Setoran tunai',s.deposit],[s.resultLabel,s.operatingResult]].map(([k,v])=>'<div><span>'+safe(k)+'</span><b>'+money(v)+'</b></div>').join('')+'</div>':'')+
   (h.variance_note?'<p>Catatan: '+safe(h.variance_note)+'</p>':'')+
   (admin&&h.status==='Menunggu pemeriksaan'?(s?.payrollReady?'<button class="primary" data-review="'+h.opening_id+'" data-branch="'+site+'">Sahkan laporan</button>':'<p class="finance-alert">Gaji perlu diverifikasi sebelum laporan disahkan.</p><button class="primary" data-payroll="'+h.opening_id+'" data-branch="'+site+'">Periksa gaji</button>'):'')+'</article>'
  }).join('')
  const salary=salaries.map(s=>{
   const balance=s.amount-s.paid-s.cashed
   return '<div class="salary-row"><span><b>'+safe(s.name)+'</b><small>'+date(s.created)+' · '+safe(s.choice)+'</small></span><span>Gaji '+money(s.amount)+'<small>Tersimpan '+money(balance)+'</small></span>'+
   (admin&&balance>0?'<form data-finance="payout" data-branch="'+site+'" data-salary-opening="'+s.opening_id+'" data-email="'+safe(s.email)+'" class="op-form"><label>Cairkan (Rp)<input type="number" min="1" max="'+balance+'" name="amount" value="'+balance+'" required></label><label>Sumber<select name="source"><option>Kas</option><option>Lainnya</option></select></label><button>Cairkan</button></form>':'')+'</div>'
  }).join('')
  return '<section class="finance-branch"><div class="row"><h3>'+icon('Keuangan')+'Keuangan · '+safe(shortBranch(site))+'</h3><span class="tag '+(current?'open':'')+'">'+(current?'Buka':'Tutup')+'</span></div>'+
   (t?'<div class="finance-summary-title">Ringkasan keuangan hari ini</div><div class="op-grid finance-metrics">'+metric(icon('Kasir')+'Penjualan tunai',money(t.cashSales),'Sesi berjalan')+metric(icon('Keuangan')+'Penjualan QRIS',money(t.qrisSales),'Tidak termasuk kas fisik')+metric(icon('Keuangan')+'Transfer',money(t.transferSales||0),'Tidak termasuk kas fisik')+metric(icon('Penjualan')+'Pengeluaran kas',money(t.cashExpenses),'Tercatat otomatis')+'</div>':'')+
   expense+'<section class="tile"><h3>Gaji karyawan</h3>'+(salary||'<p>Belum ada gaji tercatat.</p>')+'</section>'+
   (me.branch==='all'?'<details class="tile"><summary>Atur tarif gaji</summary><form data-finance="rates" data-branch="'+site+'" class="op-form"><label>Satu karyawan (Rp)<input type="number" min="0" name="single" value="'+rates.single+'" required></label><label>Dua karyawan, per orang (Rp)<input type="number" min="0" name="two" value="'+rates.two+'" required></label><button class="primary">Simpan tarif</button></form></details>':'')+
   '<section class="tile"><h3>Laporan tutup</h3>'+(summary||'<p>Belum ada laporan tutup.</p>')+'</section></section>'
 }).join('')+'</div>'
 view.classList.toggle('enter',!auto)
 const root=el('ops')
 root.oninput=e=>{
  const f=e.target.closest('form')
  if(f){f.dataset.dirty='1';if(f.dataset.finance==='expense')delete f.dataset.id}
 }
 root.onsubmit=e=>{
  const f=e.target.closest('form[data-finance]');if(!f)return
  e.preventDefault()
  const d=Object.fromEntries(new FormData(f)),site=f.dataset.branch,op=f.dataset.finance
  for(const key of ['amount','single','two'])if(d[key]!=null)d[key]=Number(d[key])
  if(op==='expense'){d.id=f.dataset.id||=crypto.randomUUID();d.openingId=Number(f.dataset.opening)}
  if(op==='payout')d.id=crypto.randomUUID()
  if(op==='payout'){d.salaryOpeningId=Number(f.dataset.salaryOpening);d.email=f.dataset.email}
  run(async()=>{await api('finance',{branch:site,op,...d});delete f.dataset.dirty;await refresh();notify('Data keuangan tersimpan.')})
 }
 root.onclick=async e=>{
  const payroll=e.target.closest('[data-payroll]')
  if(payroll){
   run(async()=>{
    const site=payroll.dataset.branch,openingId=Number(payroll.dataset.payroll)
    const detail=await api('finance',{branch:site,op:'payrollDetail',openingId})
    const per=detail.workers.length===1?detail.rate.single:detail.workers.length===2?detail.rate.two:0
    const dialog=document.createElement('dialog');dialog.className='attendance-dialog payroll-dialog'
    dialog.innerHTML='<div class="row"><h3>Verifikasi gaji</h3><button type="button" class="circle" data-close aria-label="Tutup">×</button></div><p>Periksa bukti absensi sebelum menetapkan gaji. Koreksi ini tercatat dalam riwayat.</p><form class="op-form">'+detail.workers.map((w,i)=>'<div class="payroll-worker"><b>'+safe(w.name)+'</b><small>Foto masuk '+(w.in_photo?'ada':'tidak ada')+' · foto pulang '+(w.out_photo?'ada':'tidak ada')+'</small><input type="hidden" name="email'+i+'" value="'+safe(w.email)+'"><label>Gaji (Rp)<input type="number" name="amount'+i+'" min="0" max="9999999" value="'+per+'" required></label><label>Pilihan<select name="choice'+i+'"><option '+(w.choice==='Ambil'?'selected':'')+'>Ambil</option><option '+(w.choice==='Simpan'?'selected':'')+'>Simpan</option></select></label></div>').join('')+'<label>Alasan verifikasi<textarea name="reason" minlength="8" maxlength="300" required placeholder="Contoh: absensi pulang lupa difoto, dikonfirmasi oleh pengelola"></textarea></label><button class="primary">Simpan verifikasi gaji</button></form>'
    el('team').append(dialog);dialog.onclose=()=>dialog.remove();dialog.querySelector('[data-close]').onclick=()=>dialog.close()
    dialog.querySelector('form').onsubmit=ev=>{ev.preventDefault();const form=new FormData(ev.target);const entries=detail.workers.map((_,i)=>({email:form.get('email'+i),amount:Number(form.get('amount'+i)),choice:form.get('choice'+i)}));run(async()=>{await api('finance',{branch:site,op:'verifyPayroll',openingId,entries,reason:form.get('reason')});dialog.close();await refresh();notify('Gaji diverifikasi. Periksa selisih kas sebelum mengesahkan laporan.')})}
    dialog.showModal()
   })
   return
  }
  const button=e.target.closest('[data-review]');if(!button)return
  if(!await syababUI.confirm({type:'warning',title:'Sahkan laporan',message:'Sahkan laporan tutup gerobak ini?',confirmText:'Sahkan laporan',cancelText:'Periksa lagi'}))return
  run(async()=>{await api('finance',{branch:button.dataset.branch,op:'review',openingId:Number(button.dataset.review)});if(button.dataset.notice)await api('notifications',{read:Number(button.dataset.notice)});await refresh();notify('Laporan disahkan.')})
 }
}
let settingsSite=''
async function imageForCatalog(file){
 if(!file?.size)return null
 if(!/^image\/(?:png|jpeg)$/.test(file.type)||file.size>5000000)throw Error('Pilih gambar JPG atau PNG maksimal 5 MB.')
 const bitmap=await createImageBitmap(file)
 const canvas=document.createElement('canvas'),scale=Math.min(1,480/Math.max(bitmap.width,bitmap.height))
 canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale))
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
 let quality=.8,url
 do{url=canvas.toDataURL('image/jpeg',quality);quality-=.12}while(url.length>300000&&quality>.32)
 if(url.length>300000)throw Error('Gambar masih terlalu besar. Pilih foto lain.')
 return url
}
async function loadSettings(id){
 const result=await api('settings',{branch:'all'})
 if(id!==serial)return
 data=result
 const sites=result.sites.filter(s=>s.active)
 if(!sites.some(s=>s.branch===settingsSite))settingsSite=branch!=='all'&&sites.some(s=>s.branch===branch)?branch:sites[0]?.branch||''
 const canBranch=me.branch==='all'
 const options='<option value="">Pilih gambar bawaan</option>'+['kebab-syabab.webp','burger-abon.webp','omelet.webp','bandung-panggang.webp','biasa-panggang.webp','bulat-wijen.webp','tomat.webp','daun.webp','cabai.webp','cokelat.webp'].map(v=>'<option>'+v+'</option>').join('')
 const branchCards=canBranch?'<section class="tile"><h3>Daftar gerobak</h3><p>ID tetap sama walau nama atau alamat berubah.</p>'+result.sites.map(s=>'<details><summary>'+safe(s.name)+' · '+(s.active?'Aktif':'Diarsipkan')+'</summary><form data-setting="editBranch" data-id="'+safe(s.branch)+'" class="op-form"><label>Nama<input name="name" required value="'+safe(s.name)+'"></label><label>Lokasi<input name="location" required value="'+safe(s.location)+'"></label><label>WhatsApp 62…<input name="phone" required value="'+safe(s.phone)+'"></label><label class="setting-check"><input type="checkbox" name="active" '+(s.active?'checked':'')+'>Aktif</label><button class="primary">Simpan gerobak</button></form></details>').join('')+'<details><summary>+ Tambah gerobak</summary><form data-setting="addBranch" class="op-form"><label>ID permanen<input name="id" required pattern="[a-z0-9-]{3,40}" placeholder="contoh: kota-baru"></label><label>Nama<input name="name" required placeholder="Gerobak Kota Baru"></label><label>Lokasi<input name="location" required></label><label>WhatsApp 62…<input name="phone" required placeholder="628…"></label><button class="primary">Tambah gerobak</button></form></details></section>':''
 const rows=result.items.filter(item=>item.branch===settingsSite)
 const attached=new Set(rows.map(item=>item.id))
 const missing=[...new Map(result.items.filter(item=>!attached.has(item.id)).map(item=>[item.id,item])).values()]
 const editor=rows.map(item=>{
  const [oldGroup,oldName]=item.legacy_key.split(' · ')
  const photo=item.custom_image?'<img src="/api/material-image?id='+encodeURIComponent(item.id)+'" alt="">':item.image?'<img src="/assets/'+safe(item.image)+'" alt="">':stockImage(oldGroup,oldName)
  return '<details class="setting-item"><summary>'+photo+'<span><b>'+safe(item.name)+'</b><small>'+safe(item.group_name)+' · '+safe(item.unit)+' · '+(item.branch_active?'Aktif':'Diarsipkan')+'</small></span></summary><form data-setting="editItem" data-id="'+safe(item.id)+'" data-site="'+safe(settingsSite)+'" class="op-form"><label>Nama barang<input name="name" required value="'+safe(item.name)+'"></label><label>Kategori<input name="group" required value="'+safe(item.group_name)+'"></label><label>Satuan<input name="unit" required value="'+safe(item.unit)+'"></label><label>Jenis input<select name="type">'+['number','status','condition'].map(v=>'<option value="'+v+'" '+(v===item.input_type?'selected':'')+'>'+({number:'Jumlah angka',status:'Aman / Beli / Habis',condition:'Kondisi empat tingkat'}[v])+'</option>').join('')+'</select></label><label>Batas aman<input name="target" type="number" min="1" max="999999" value="'+item.target+'" required></label><label>Gambar bawaan<select name="image">'+options.replace('<option>'+item.image+'</option>','<option selected>'+item.image+'</option>')+'</select></label><label>Unggah gambar<input name="imageFile" type="file" accept="image/png,image/jpeg"></label><label class="setting-check"><input type="checkbox" name="active" '+(item.branch_active?'checked':'')+'>Aktif di gerobak ini</label><button class="primary">Simpan barang</button></form></details>'
 }).join('')
 view.innerHTML='<div id="ops" class="settings-page"><section class="tile"><h3>Pengaturan stok</h3><p>Nama dan gambar dapat diperbaiki tanpa mengubah ID, resep, stok, atau laporan lama.</p><div class="chips setting-sites">'+sites.map(s=>'<button data-site="'+s.branch+'" aria-pressed="'+(settingsSite===s.branch)+'">'+safe(s.name)+'</button>').join('')+'</div></section>'+branchCards+
 '<section class="tile"><h3>Tambah barang · '+safe(shortBranch(settingsSite))+'</h3><form data-setting="addItem" data-site="'+safe(settingsSite)+'" class="op-form"><label>Nama barang<input name="name" required></label><label>Kategori<input name="group" required placeholder="Contoh: Selai"></label><label>Satuan<input name="unit" required placeholder="pcs"></label><label>Jenis input<select name="type"><option value="number">Jumlah angka</option><option value="status">Aman / Beli / Habis</option><option value="condition">Kondisi empat tingkat</option></select></label><label>Batas aman<input name="target" type="number" min="1" max="999999" value="1" required></label><label>Gambar bawaan<select name="image">'+options+'</select></label><label>Unggah gambar<input name="imageFile" type="file" accept="image/png,image/jpeg"></label><button class="primary">Tambah barang</button></form></section>'+
 (missing.length?'<section class="tile"><h3>Barang dari gerobak lain</h3><p>Tambahkan tanpa membuat ID baru.</p>'+missing.map(item=>'<button class="setting-attach" data-attach="'+safe(item.id)+'">+ '+safe(item.name)+'</button>').join('')+'</section>':'')+
 '<section class="tile"><h3>Daftar barang · '+safe(shortBranch(settingsSite))+'</h3><div class="setting-list">'+editor+'</div></section></div>'
 view.classList.add('enter')
 const root=el('ops')
 root.onclick=async e=>{
  const site=e.target.closest('[data-site]:not(form)')
  if(site){if(!await leave())return;settingsSite=site.dataset.site;run(()=>refresh());return}
  const attach=e.target.closest('[data-attach]')
  if(attach)run(async()=>{await api('settings',{branch:'all',op:'attachItem',site:settingsSite,id:attach.dataset.attach});me=await api('me');await refresh();notify('Barang terhubung ke gerobak.')})
 }
 root.oninput=e=>{const f=e.target.closest('form');if(f)f.dataset.dirty='1'}
 root.onsubmit=e=>{
  const f=e.target.closest('form[data-setting]');if(!f)return
  e.preventDefault()
  run(async()=>{
   const values=Object.fromEntries(new FormData(f)),op=f.dataset.setting
   const file=values.imageFile;delete values.imageFile
   const imageData=await imageForCatalog(file)
   if(imageData)values.imageData=imageData
   if(op==='addItem'||op==='editItem'){values.site=f.dataset.site;values.target=Number(values.target)}
   if(op==='editItem'||op==='editBranch'){values.id=f.dataset.id;values.active=!!f.elements.active.checked}
   await api('settings',{branch:'all',op,...values})
   delete f.dataset.dirty
   me=await api('me')
   for(const site of me.sites)branches[site.id]=site.name
   await refresh()
   notify('Pengaturan tersimpan.')
  })
 }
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
 const methods=['QRIS','Tunai','Transfer'].map(method=>{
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
