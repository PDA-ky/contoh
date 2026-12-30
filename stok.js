'use strict'
const stockArt={
 Burger:0,Bandung:'bandung-panggang',Classic:'biasa-panggang',Mini:2,Sedang:2,Besar:2,'Daging burger':6,Telur:7,
 Mayones:14,'Saus tomat':12,'Saus cabai':13,Meses:11,Mentega:17,Keju:8,Abon:9,'Susu putih':16,'Susu coklat':15,
 Selada:3,Timun:5,Tomat:4,Nanas:21,Pandan:19,Srikaya:18,Strawberry:23,'Blue Berry':20,Kacang:22,
 'Roti yang berjamur':'roti-biasa'
}
const supplyArt={
 'Tisu':'M3 11h18v10H3z M7 14h10 M8 11C9 7 4 4 4 4q5-2 8 2 5-4 8-2-5 4-4 7',
 'Kotak kebab baru':'M2 8l6-5h14l-6 5z M2 8v12h14V8 M16 20l6-5V3 M7 12h4',
 'Kertas bungkus':'M5 3h10l5 5v13H5z M15 3v6h5 M9 13h7 M9 17h5',
 'Plastik':'M4 4h4v5h8V4h4l1 17H3z M8 14q4 4 8 0',
 'Sarung tangan':'M7 21q-6-7-5-10 1-2 4 2V5q1-3 3 0v5-7q2-2 3 0v7-6q2-2 3 0v7-4q3-2 3 1v9l-2 4z',
 'Clink pembersih kaca':'M8 2h11v3l-5 2v4q4 2 3 10H6q-1-8 4-11V6H8z M16 6l3 4 M4 3h1 M3 6h1',
 'Sabun cuci':'M10 6V2h7 M7 10q0-4 5-4t5 4v11H7z M10 13h4 M10 16h4',
 'Mata pisau':'M2 4h20v7L2 17z M10 7h5',
 Gas:'M8 7V3h8v4 M5 11q0-4 7-4t7 4v7q0 3-7 3t-7-3z M12 10q-6 7 0 8 5-1 0-8z'
}
function stockImage(group,label){
 const i=group==='Daging'?6:stockArt[label]
 let img
 if(typeof i==='number'){
  const line=Math.floor(i/3)
  const y=[57,345,666,978,62,366,682,985][line]
  const [x,w]=[[0,422],[423,404],[828,426]][i%3]
  const h=[246,236,242,246,213,220,220,224][line]
  img=`<i style="aspect-ratio:${w}/${h};background-image:url(/assets/${i<12?'racik':'olesan'}.webp);background-size:${125400/w}% ${125400/h}%;background-position:${x*100/(1254-w)}% ${y*100/(1254-h)}%"></i>`
 }else if(i)img='<img alt="" src="/assets/'+i+'.webp">'
 else img='<svg viewBox="0 0 24 24"><path d="'+(supplyArt[label]||supplyArt[group]||shapes.Stok)+'"/></svg>'
 return '<span class="stock-img" aria-hidden="true">'+img+'</span>'
}
const timeWib=seconds=>new Date((seconds+25200)*1000).toISOString().slice(11,19)+' WIB'
function startLabel(c){
 if(!c.opening)return c.opened?'Jam buka belum dicatat':'Belum buka hari ini'
 return c.opening.today?'Buka hari ini · '+timeWib(c.opening.at):'Buka sejak '+date(c.opening.at)
}
function shiftButtons(c,one=false){
 if(me.branch==='finance')return ''
 const button=(action,label)=>'<button type="button" class="'+(action==='Tutup'?'stop-shift':'primary')+'" '+(one?'id="'+action+'" ':'')+'data-page="Stok" data-branch="'+c.branch+'" data-sheet="'+action+'" aria-label="'+label+' · '+shortBranch(c.branch)+'">'+label+'</button>'
 const record=!c.opening?button('Buka',c.opened?'Catat buka sekarang':'Buka'):!c.opened?button('Buka','Buka'):!c.opening.entries.length?button('Isi','Isi stok buka'):''
 return '<div class="shift-actions">'+record+(c.opened?button('Tutup','Tutup'):'')+'</div>'
}
function openingBoard(){
 return '<div class="stock-today">'+data.carts.map(c=>{
  const counted=new Set((c.opening?.entries||[]).filter(([,value])=>/^\d+$/.test(value)).map(([key])=>key))
  const rows=Object.entries(c.opening?.remaining||{}).filter(([key])=>counted.has(key))
  const chips=rows.filter(([k])=>!k.startsWith('Pemeriksaan')).map(([k,v])=>{
   const [g,l]=k.split(' · ')
   const name=g==='Tortila'?'Tortila '+l.toLowerCase():g==='Roti'?'Roti '+l:l
   return '<div class="initial-item">'+stockImage(g,l)+'<span>'+safe(name)+'</span><b class="'+(+v===0?'zero':'')+'">'+safe(v)+'</b></div>'
  }).join('')
  return `<section class="tile opening-card"><div class="row"><h3>${icon('Stok')}Sisa stok · ${shortBranch(c.branch)}</h3><span class="state ${c.opened?'Selesai':'Batal'}">${c.opened?'Buka':'Tutup'}</span></div>
   <small>${startLabel(c)}</small>
   ${chips?'<div class="initial-grid">'+chips+'</div><small>Sisa setelah transaksi kasir dan reservasi pesanan online.</small>':'<p class="muted">'+(c.opened?'Stok awal belum diisi.':'Belum ada laporan stok buka hari ini.')+'</p>'}
   ${shiftButtons(c)}</section>`
 }).join('')+'</div>'
}
function closingList(expenses=[],wages=[]){
 const line=(name,value)=>'<div><span>'+safe(name)+'</span><b>'+money(value)+'</b></div>'
 const expense=expenses.map(x=>line(x.name+(x.source==='Kas'?'':' · '+x.source),x.amount)).join('')
 const payroll=wages.map(w=>line(w.name+(w.choice==='Simpan'?' · '+money(w.amount)+' disimpan':' · Diambil'),w.choice==='Simpan'?0:w.amount)).join('')
 return '<section class="closing-list"><h4>Pengeluaran</h4>'+(expense||'<p>Belum ada pengeluaran.</p>')+
  line('Total pengeluaran',expenses.reduce((sum,x)=>sum+x.amount,0))+
  (payroll?'<h4>Gaji yang diambil</h4>'+payroll:'')+'</section>'
}
function stock(showFirst=false,edit){
 const admin=me.branch!=='finance',one=branch!=='all'
 view.innerHTML=`<div id="inventory"><div class="supply-link"><div><b>Perlu isi ulang?</b><small>Stok nol, habis, atau bertanda Beli masuk ke daftar belanja saat laporan disimpan.</small></div><button data-page="Belanja">${icon('Belanja')} Belanja</button></div><div class="sites">${data.carts.map(c=>{
  return `<div class="site-card"><div class="row"><h3>${icon('store')}${shortBranch(c.branch)}</h3><span class="state ${c.opened?'Selesai':'Batal'}">${c.opened?'Buka':'Tutup'}</span></div>
   <small>${startLabel(c)}</small>
   ${shiftButtons(c,one)}</div>`
 }).join('')}</div>
 ${admin?'<div class="stock-adjustments">'+data.carts.filter(c=>c.opened&&c.opening?.remaining).map(c=>'<section class="tile egg-adjust"><div><b>Telur · '+shortBranch(c.branch)+'</b><small>Sisa tersedia '+(c.opening.remaining['Protein · Telur']||0)+' butir</small></div><div class="stock-step"><button type="button" data-egg="-1" data-branch="'+c.branch+'" aria-label="Kurangi stok telur '+shortBranch(c.branch)+'">−</button><strong>'+(c.opening.remaining['Protein · Telur']||0)+'</strong><button type="button" data-egg="1" data-branch="'+c.branch+'" aria-label="Tambah stok telur '+shortBranch(c.branch)+'">+</button></div></section>').join('')+'</div>':''}
 <div id="sheet"></div>
 ${one&&['finance','all'].includes(me.branch)?'<details id="stock-limits" class="tile"><summary>Pengaturan batas aman</summary><p>Batas aman hanya menjadi peringatan saat stok menipis.</p><div></div></details>':''}
 <div class="row history-head"><h3>Riwayat stok</h3><div id="stock-tabs">${['Semua','Buka','Tutup'].map((v,i)=>'<button aria-pressed="'+(!i)+'">'+v+'</button>').join('')}</div></div>
 <div id="stock-history"></div></div>`
 function history(kind){
  const rows=data.reports.filter(r=>kind==='Semua'||r.kind===kind)
  el('stock-history').innerHTML=rows.map((r,i)=>{
   const text=report(r),items=JSON.parse(r.stock)
   const detail=r.kind==='Tutup'&&r.detail?JSON.parse(r.detail):null
   const figures=detail?items.filter(([key,value])=>/^\d+$/.test(value)&&Number.isFinite(detail.system[key])).map(([key,value])=>{
    const initial=detail.opening[key]??'—',used=detail.used[key]??0,system=detail.system[key],difference=Number(value)-system
    return '<div><span>'+safe(key)+'</span><small>Awal '+safe(initial)+' · Terpakai '+used+' · Sistem '+system+' · Aktual '+safe(value)+' · Selisih '+(difference>=0?'+':'')+difference+'</small></div>'
   }).join(''):''
   if(!items.length)return '<details><summary><span class="tag open">Buka</span><span>'+shortBranch(r.branch)+'<small>'+date(r.created)+' · '+safe(r.author)+'</small></span>'+icon('down')+'</summary><p>Jam buka tercatat. Stok awal belum diisi.</p></details>'
   return `<details ${showFirst&&!i?'open':''}>
    <summary><span class="tag ${r.kind==='Buka'?'open':''}">${r.kind}</span><span>${shortBranch(r.branch)}<small>${date(r.created)} · ${safe(r.author)}</small></span>${icon('down')}</summary>
    <div class="report-list">${items.map(([k,v])=>{const [g,l]=k.split(' · ');return '<div>'+stockImage(g,l)+'<span>'+safe(k)+'</span><b>'+safe(v)+'</b></div>'}).join('')}</div>
    ${figures?'<details class="report-calculation"><summary>Lihat perhitungan stok</summary>'+figures+'</details>':''}
    ${detail?.expenses?closingList(detail.expenses,detail.wages):''}
    ${detail?.finance?'<details class="report-calculation"><summary>Lihat hasil usaha dan kas</summary>'+Object.entries({
      'Uang laku':detail.finance.sales,'Tunai':detail.finance.cashSales,'QRIS':detail.finance.qrisSales,'Transfer':detail.finance.transferSales||0,
      'Pengeluaran':detail.finance.cashExpenses+detail.finance.otherExpenses,'Gaji hari ini':detail.finance.salaryTotal,
      'Gaji dibayar':detail.finance.salaryPaidCash+detail.finance.salaryPaidOther,'Gaji disimpan':detail.finance.salarySaved,
      'Selisih kas':detail.finance.difference,'Uang pecah besok':detail.finance.nextChange,'Setoran tunai':detail.finance.deposit,
      [detail.finance.resultLabel]:detail.finance.operatingResult
     }).map(([k,v])=>'<div><span>'+safe(k)+'</span><b>'+money(v)+'</b></div>').join('')+'</details>':''}
    <div class="share-stock"><a class="primary" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(text)}">Kirim ke grup WhatsApp ${icon('arrow')}</a><button data-copy="${i}">Salin laporan</button></div>
    <small>Pilih grup tujuan di WhatsApp, lalu tekan Kirim.</small>
   </details>`
  }).join('')||'<div class="tile empty">'+icon('Stok')+'Belum ada laporan stok.</div>'
  for(const btn of el('stock-history').querySelectorAll('[data-copy]'))btn.onclick=async()=>{
   const text=report(rows[btn.dataset.copy])
   try{await navigator.clipboard.writeText(text);notify('Laporan disalin.')}catch{await syababUI.copy('Salin laporan',text)}
  }
 }
 for(const btn of el('stock-tabs').children)btn.onclick=()=>{
  for(const b of el('stock-tabs').children)b.setAttribute('aria-pressed',b===btn)
  history(btn.textContent)
 }
 history('Semua')
 for(const button of view.querySelectorAll('[data-egg]'))button.onclick=()=>run(async()=>{
  await api('adjustStock',{branch:button.dataset.branch,item:'Protein · Telur',delta:Number(button.dataset.egg),id:crypto.randomUUID()})
  await refresh()
  notify('Stok telur '+shortBranch(button.dataset.branch)+' diperbarui.')
 })
 const limits=el('stock-limits')
 if(limits)limits.ontoggle=async()=>{
  if(!limits.open||limits.dataset.loaded)return
  const site=branch,host=limits.querySelector('div')
  try{
   const targets=await api('targets',{branch:site})
   host.innerHTML='<form class="stock-form"><div class="supplies">'+Object.entries(targets).map(([key,n])=>'<label class="supply">'+safe(key)+'<input required type="number" min="1" max="999999" name="'+safe(key)+'" value="'+Number(n)+'"></label>').join('')+'</div><button class="primary">Simpan batas aman</button></form>'
   limits.dataset.loaded='1'
   host.firstChild.onsubmit=e=>{
    e.preventDefault()
    const values=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,Number(v)]))
    run(async()=>{await api('targets',{branch:site,values});notify('Batas aman tersimpan.')})
   }
  }catch(error){host.textContent=error.message}
 }
 if(!one||!admin||!edit)return
 const c=data.carts[0],kind=edit==='Tutup'?'Tutup':'Buka'
 if(!c.opened||kind==='Buka'&&(!c.opening||c.opening.entries.length))return
 {
  const active=(me.catalog?.[branch]||[]).filter(item=>item.item_active&&item.branch_active)
  const opening=kind==='Buka'
  const items=opening?me.openingKeys.map(key=>active.find(i=>i.legacy_key===key)).filter(Boolean)
    .map(item=>({...item,input_type:'number',group_name:item.legacy_key.split(' · ')[0]})):active
  const groups=items.length||opening?Object.entries(items.reduce((all,item)=>{(all[item.group_name]??=[]).push(item);return all},{})):Object.entries(me.materials[kind]).map(([group,fields])=>[group,fields.map(name=>({legacy_key:group+' · '+name,name,group_name:group,input_type:['Gas','Daging'].includes(group)?'condition':'number'}))])
  const field=item=>{
   const name=item.legacy_key
   const [originalGroup,originalLabel]=name.split(' · ')
   const cond=item.input_type==='condition'
   const status=item.input_type==='status'
   const title=item.group_name==='Tortila'?'Tortila '+item.name:item.name
   const caption=cond?'Kondisi barang':status?'Kondisi barang':'Jumlah stok yang '+(kind==='Buka'?'ada saat buka':'tersisa')
   const attrs='name="'+safe(name)+'" aria-label="'+safe(title)+'"'
   const control=cond?'<select data-stock-field required '+attrs+'><option value="">Pilih kondisi</option><option>Masih banyak</option><option>Setengah lagi</option><option>Sedikit lagi</option><option>Habis total</option></select>':
    status?'<div class="stock-status" data-stock-field role="radiogroup" aria-label="'+title+'">'+['Aman','Beli','Habis'].map((value,i)=>'<label><input type="radio" '+attrs+' value="'+value+'" '+(!i?'required':'')+'><span>'+value+'</span></label>').join('')+'</div>':
    '<input data-stock-field required '+attrs+' type="number" inputmode="numeric" min="0" max="999999" step="1" placeholder="Isi jumlah">'
   const art=item.custom_image?'<span class="stock-img" aria-hidden="true"><img alt="" src="/api/material-image?id='+encodeURIComponent(item.id)+'"></span>':item.image?'<span class="stock-img" aria-hidden="true"><img alt="" src="/assets/'+safe(item.image)+'"></span>':stockImage(originalGroup,originalLabel)
   return '<div class="supply stock-entry">'+art+'<b>'+safe(title)+'</b><label class="stock-caption">'+caption+(cond||status?'':' · '+safe(item.unit||'unit'))+'</label>'+control+(cond||status?'':'<small>Isi 0 jika habis.</small>')+'</div>'
  }
  el('sheet').innerHTML=`<form class="stock-form enter"><div class="row"><h3>Stok ${kind.toLowerCase()} · ${shortBranch(branch)}</h3><button type="button" id="discard">Batal</button></div>
   <p class="opening-stamp">${startLabel(c)}</p>
   <p class="muted">${opening?'Hitung stok yang layak dijual. Bahan lain dianggap tersedia saat buka.':'Isi jumlah sebenarnya atau pilih satu kondisi untuk setiap barang.'}</p>
   ${groups.map(([g,fields])=>'<h4>'+safe(({ 'Stok sisa':'Bahan stok umum',Daging:'Kondisi daging kebab',Gas:'Kondisi gas' }[g]||g))+'</h4><div class="supplies">'+fields.map(field).join('')+'</div>').join('')}
   ${opening?'<label class="mold-note">Roti yang berjamur<input name="mold" maxlength="160" placeholder="Jika tidak ada, kosongkan"></label>':''}
   ${kind==='Tutup'?'<section id="close-finance" class="tile close-finance" aria-live="polite">Memuat ringkasan kas…</section>':''}
   <div id="stock-needs" role="status"></div>
   <div class="stock-save"><span id="progress" role="status"></span><button class="primary">${kind==='Buka'?'Simpan stok buka':'Simpan &amp; tutup gerobak'}</button></div></form>`
  const f=el('sheet').firstChild,fields=[...f.querySelectorAll('[data-stock-field]')]
  async function renderCash(){
   const result=await api('finance',{branch,op:'preview'})
   if(result.opening.id!==c.opening?.id||result.opening.status!=='Buka')throw Error('Sesi berubah, periksa halaman stok.')
   if(!f.isConnected)return
   const t=result.totals,workers=result.workers.map(w=>'<li>'+safe(w.name)+' · '+(w.complete?'Absensi lengkap':'Perlu pemeriksaan')+' · '+safe(w.choice||'Pilihan gaji belum diisi')+'</li>').join('')
   const host=el('close-finance')
   const old=Object.fromEntries(new FormData(f))
   host.innerHTML=closingList(result.expenses,result.pay)+
    '<div class="expense-quick"><label>Nama produk<input id="expense-name" maxlength="100" placeholder="Contoh: Telur"></label><label>Harga (Rp)<input id="expense-amount" type="number" inputmode="numeric" placeholder="28000" min="1" max="999999999"></label><button type="button" id="expense-save">Tambah dari kas</button></div>'+
    '<h4>Rekap kas otomatis</h4><div class="finance-lines">'+[
    ['Uang laku',t.sales],['Total gaji',t.salaryTotal],
    ['Kas awal',t.openingCash],['Penjualan tunai',t.cashSales],['Penjualan QRIS',t.qrisSales],['Transfer',t.transferSales||0],['Pengeluaran dari kas',t.cashExpenses],['Gaji dibayar dari kas',t.salaryPaidCash],['Gaji disimpan',t.salarySaved],['Kas seharusnya',t.expectedCash]
   ].map(([name,n])=>'<div><span>'+name+'</span><b>'+money(n)+'</b></div>').join('')+'</div>'+
   (result.payrollWarning?'<p class="finance-warning">'+safe(result.payrollWarning)+'</p>':'')+
   (workers?'<details><summary>Absensi dan pilihan gaji</summary><ul>'+workers+'</ul></details>':'')+
   '<div class="finance-inputs"><label>Uang tunai aktual di kasir (Rp)<input required type="number" inputmode="numeric" min="0" max="999999999" name="actualCash" placeholder="Hitung uang fisik"></label><label>Uang pecah untuk besok (Rp)<input required type="number" inputmode="numeric" min="0" max="999999999" name="nextChange" value="'+t.openingCash+'"></label><label>Catatan selisih kas<input maxlength="300" name="varianceNote" placeholder="Diisi jika kas tidak cocok"></label></div><p class="finance-difference" role="status"></p>'
   const actual=f.elements.actualCash,change=f.elements.nextChange,note=f.elements.varianceNote,display=f.querySelector('.finance-difference')
   for(const field of [actual,change,note])if(old[field.name]!=null)field.value=old[field.name]
   const product=el('expense-name'),price=el('expense-amount'),btn=el('expense-save')
   let requestId=crypto.randomUUID()
   product.oninput=price.oninput=()=>{requestId=crypto.randomUUID()}
   btn.onclick=()=>run(async()=>{
    const name=product.value.trim()
    if(name.length<2){product.focus();return notify('Isi nama produk.','warning')}
    if(!price.value||!price.reportValidity()){price.focus();return notify('Isi harga produk dalam rupiah.','warning')}
    btn.disabled=true
    try{
     await api('finance',{op:'expense',branch:c.branch,openingId:c.opening.id,id:requestId,name,amount:Number(price.value),source:'Kas'})
     product.value=price.value=''
     await renderCash()
     notify('Pengeluaran masuk laporan tutup.','success')
    }finally{btn.disabled=false}
   })
   for(const field of [product,price])field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();btn.click()}}
   const update=()=>{
    const value=actual.value===''?null:Number(actual.value),next=change.value===''?null:Number(change.value)
    const difference=value===null?null:value-t.expectedCash
    change.setCustomValidity(next!==null&&value!==null&&next>value?'Uang pecah tidak boleh lebih dari kas aktual.':'')
    display.textContent=difference===null?'Isi uang tunai yang benar-benar tersisa.':
     (difference===0?'Kas cocok · Selisih Rp0':(difference<0?'Kekurangan kas ':'Kelebihan kas ')+money(Math.abs(difference)))+
     (next!==null&&next<=value?' · Setoran '+money(value-next):'')
    note.required=difference!==null&&difference!==0
   }
   actual.oninput=change.oninput=update;update()
  }
  if(!opening)renderCash().catch(error=>{if(f.isConnected)el('close-finance').textContent='Rekap kas belum tersedia. '+error.message})
  function progress(){
   const n=fields.filter(i=>i.matches('input,select')?i.value!==''&&i.validity.valid:!!i.querySelector(':checked')).length
   el('progress').textContent=n+' / '+fields.length+' terisi'
   const needed=[...new FormData(f)].filter(([k,v])=>k.includes(' · ')&&['0','Beli','Habis','Habis total'].includes(v)).map(([key])=>key.split(' · ')[1])
   el('stock-needs').textContent=needed.length?'Perlu dibeli · '+[...new Set(needed)].join(', '):'Belum ada barang habis atau bertanda Beli.'
  }
  progress()
  f.oninput=()=>{f.dataset.dirty='1';progress()}
  f.onchange=f.oninput
  f.onclick=async e=>{
   const btn=e.target.closest('button[type=button]')
   if(btn?.id==='discard'&&await leave())el('sheet').innerHTML=''
  }
  f.onsubmit=async e=>{
   e.preventDefault()
   if(busy)return
   if(!opening&&(el('expense-name')?.value.trim()||el('expense-amount')?.value))return notify('Tambahkan pengeluaran atau kosongkan kedua kolomnya dahulu.','warning')
   if(kind==='Tutup'&&!f.elements.actualCash)return notify('Tunggu ringkasan kas selesai dimuat.')
   if(!await syababUI.confirm({type:'warning',title:kind==='Buka'?'Simpan stok awal?':'Tutup gerobak?',message:(kind==='Buka'?'Simpan stok awal ':'Tutup dan simpan laporan ')+branches[branch]+'?',confirmText:kind==='Buka'?'Simpan stok':'Tutup gerobak',cancelText:'Periksa lagi'}))return
   run(async()=>{
    const entries=Object.fromEntries(new FormData(f))
    const finance=kind==='Tutup'?{actualCash:Number(entries.actualCash),nextChange:Number(entries.nextChange),varianceNote:entries.varianceNote}:undefined
    delete entries.actualCash;delete entries.nextChange;delete entries.varianceNote
    const mold=entries.mold
    delete entries.mold
    const result=await api('stock',{branch:c.branch,kind,openingId:c.opening?.id,shortOpening:opening,mold,stock:entries,finance})
    delete f.dataset.dirty
    await refresh()
    stock(true)
    el('stock-history').scrollIntoView({block:'start'})
    notify('Laporan tersimpan.'+(result.requested?' '+result.requested+' bahan ditambahkan ke Belanja.':''))
   })
  }
 }
}
