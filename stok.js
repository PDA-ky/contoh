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
  const rows=Object.entries(c.opening?.remaining||{})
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
function stock(showFirst=false,edit){
 const admin=me.branch!=='finance',one=branch!=='all'
 view.innerHTML=`<div id="inventory"><div class="supply-link"><div><b>Perlu isi ulang?</b><small>Stok nol, habis, atau bertanda Beli masuk ke daftar belanja saat laporan disimpan.</small></div><button data-page="Belanja">${icon('Belanja')} Belanja</button></div><div class="sites">${data.carts.map(c=>{
  return `<div class="site-card"><div class="row"><h3>${icon('store')}${shortBranch(c.branch)}</h3><span class="state ${c.opened?'Selesai':'Batal'}">${c.opened?'Buka':'Tutup'}</span></div>
   <small>${startLabel(c)}</small>
   ${shiftButtons(c,one)}</div>`
 }).join('')}</div>
 ${admin?'<div class="stock-adjustments">'+data.carts.filter(c=>c.opened&&c.opening?.remaining).map(c=>'<section class="tile egg-adjust"><div><b>Telur · '+shortBranch(c.branch)+'</b><small>Sisa tersedia '+(c.opening.remaining['Protein · Telur']||0)+' butir</small></div><div class="stock-step"><button type="button" data-egg="-1" data-branch="'+c.branch+'" aria-label="Kurangi stok telur '+shortBranch(c.branch)+'">−</button><strong>'+(c.opening.remaining['Protein · Telur']||0)+'</strong><button type="button" data-egg="1" data-branch="'+c.branch+'" aria-label="Tambah stok telur '+shortBranch(c.branch)+'">+</button></div></section>').join('')+'</div>':''}
 <div id="sheet"></div>
 ${one&&['finance','all'].includes(me.branch)?'<details id="stock-limits" class="tile"><summary>Atur batas aman roti dan tortila</summary><div></div></details>':''}
 <div class="row history-head"><h3>Riwayat stok</h3><div id="stock-tabs">${['Semua','Buka','Tutup'].map((v,i)=>'<button aria-pressed="'+(!i)+'">'+v+'</button>').join('')}</div></div>
 <div id="stock-history"></div></div>`
 function history(kind){
  const rows=data.reports.filter(r=>kind==='Semua'||r.kind===kind)
  el('stock-history').innerHTML=rows.map((r,i)=>{
   const text=report(r),items=JSON.parse(r.stock)
   if(!items.length)return '<details><summary><span class="tag open">Buka</span><span>'+shortBranch(r.branch)+'<small>'+date(r.created)+' · '+safe(r.author)+'</small></span>'+icon('down')+'</summary><p>Jam buka tercatat. Stok awal belum diisi.</p></details>'
   return `<details ${showFirst&&!i?'open':''}>
    <summary><span class="tag ${r.kind==='Buka'?'open':''}">${r.kind}</span><span>${shortBranch(r.branch)}<small>${date(r.created)} · ${safe(r.author)}</small></span>${icon('down')}</summary>
    <div class="report-list">${items.map(([k,v])=>{const [g,l]=k.split(' · ');return '<div>'+stockImage(g,l)+'<span>'+safe(k)+'</span><b>'+safe(v)+'</b></div>'}).join('')}</div>
    <div class="share-stock"><a class="primary" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(text)}">Kirim ke grup WhatsApp ${icon('arrow')}</a><button data-copy="${i}">Salin laporan</button></div>
    <small>Pilih grup tujuan di WhatsApp, lalu tekan Kirim.</small>
   </details>`
  }).join('')||'<div class="tile empty">'+icon('Stok')+'Belum ada laporan stok.</div>'
  for(const btn of el('stock-history').querySelectorAll('[data-copy]'))btn.onclick=async()=>{
   const text=report(rows[btn.dataset.copy])
   try{await navigator.clipboard.writeText(text);notify('Laporan disalin.')}catch{prompt('Salin laporan',text)}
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
  const groups=Object.entries(me.materials[kind])
  const beginning=Object.fromEntries(c.opening?.entries||[])
  const sales=(data.orders||[]).filter(o=>o.branch===branch&&o.opening_id===c.opening?.id&&o.paid&&o.state!=='Batal')
  const used={}
  for(const sale of sales){
   for(const [key,n] of Object.entries(JSON.parse(sale.stock_use||'{}')))used[key]=(used[key]||0)+n
  }
  const cashSales=sales.filter(o=>o.method==='Tunai')
  const qrSales=sales.filter(o=>o.method==='QRIS')
  const sum=rows=>rows.reduce((n,o)=>n+o.total+(o.fee||0)+(o.pay_code||0),0)
  const closeStats=kind==='Tutup'?'<div class="closing-stats"><div><small>Transaksi</small><strong>'+sales.length+'</strong></div><div><small>Tunai</small><strong>'+money(sum(cashSales))+'</strong></div><div><small>QRIS</small><strong>'+money(sum(qrSales))+'</strong></div></div>':''
  const field=(group,label)=>{
   const name=group+' · '+label
   const cond=['Daging','Gas'].includes(group)
   const note=group==='Pemeriksaan'
   const free=kind==='Tutup'&&!cond
   const attrs='required aria-label="'+name+'" name="'+name+'"'
   const control=cond?'<select '+attrs+'><option value="">Pilih kondisi</option><option>Masih banyak</option><option>Setengah lagi</option><option>Sedikit lagi</option><option>Habis total</option></select>':
    note?'<input '+attrs+' maxlength="100" placeholder="Jumlah atau –">':
    '<div class="stock-step"><button type="button" data-delta="-1" aria-label="Kurangi '+label+'">−</button><input '+attrs+' inputmode="numeric" placeholder="–" maxlength="'+(free?100:6)+'" '+(free?'':'pattern="[0-9]{1,6}"')+'><button type="button" data-delta="1" aria-label="Tambah '+label+'">+</button></div>'
   const expected=c.opening?.remaining?.[name]
   const comparison=kind==='Tutup'&&Number.isFinite(expected)?'<div class="stock-compare"><small>Awal '+(beginning[name]||0)+'</small><small>Terpakai '+(used[name]||0)+'</small><small>Sistem '+expected+'</small><small class="variance">Selisih —</small></div>':''
   return '<div class="supply">'+stockImage(group,label)+'<b>'+label+'</b>'+comparison+control+(free?'<div class="marks"><button type="button">Aman</button><button type="button">Habis</button><button type="button">Beli</button></div>':'')+'</div>'
  }
  el('sheet').innerHTML=`<form class="stock-form enter"><div class="row"><h3>Stok ${kind.toLowerCase()} · ${shortBranch(branch)}</h3><button type="button" id="discard">Batal</button></div>
   <p class="opening-stamp">${startLabel(c)}</p>
   ${closeStats}
   <p class="muted">${kind==='Tutup'?'Hitung sisa fisik. Isi jumlah atau pilih Aman, Beli, atau Habis. Catat kondisi masing-masing tabung gas.':'Isi jumlah aktual. Gunakan 0 jika tidak tersisa.'}</p>
   ${groups.map(([g,fields])=>'<h4>'+g+'</h4><div class="supplies">'+fields.map(l=>field(g,l)).join('')+'</div>').join('')}
   <div class="stock-save"><span id="progress"></span><button class="primary">${kind==='Buka'?'Simpan stok buka':'Simpan &amp; tutup gerobak'}</button></div></form>`
  const f=el('sheet').firstChild,fields=[...f.querySelectorAll('[name]')]
  let targets={}
  api('targets',{branch}).then(values=>{targets=values;progress()}).catch(()=>{})
  function progress(){
   const n=fields.filter(i=>i.value.trim()&&i.validity.valid).length
   el('progress').textContent=n+' / '+fields.length+' terisi'
   for(const input of fields){
    const expected=c.opening?.remaining?.[input.name]
    const variance=input.closest('.supply').querySelector('.variance')
    if(variance){
     const actual=/^\d+$/.test(input.value)?Number(input.value):null
     variance.textContent=actual===null?'Selisih —':'Selisih '+(actual-expected>=0?'+':'')+(actual-expected)
    }
    if(!targets[input.name])continue
    const parent=input.closest('.supply')
    let hint=parent.querySelector('.target-hint')
    if(!hint){hint=document.createElement('small');hint.className='target-hint';parent.append(hint)}
    const count=/^\d+$/.test(input.value)?Number(input.value):['Beli','Habis'].includes(input.value)?0:null
    const gap=targets[input.name]-(count??0)
    hint.textContent='Batas aman '+targets[input.name]+(count===null?'':gap>0?' · Kurang '+gap:' · Aman')
   }
  }
  progress()
  f.oninput=e=>{
   f.dataset.dirty='1'
   const field=e.target.closest('.supply')
   for(const btn of field.querySelectorAll('.marks button'))btn.setAttribute('aria-pressed',btn.textContent===e.target.value)
   progress()
  }
  f.onclick=e=>{
   const btn=e.target.closest('button[type=button]')
   if(!btn)return
   if(btn.id==='discard'){if(leave())el('sheet').innerHTML='';return}
   const input=btn.closest('.supply').querySelector('input')
   input.value=btn.dataset.delta?Math.min(999999,Math.max(0,(Number(input.value)||0)+Number(btn.dataset.delta))):btn.textContent
   input.dispatchEvent(new Event('input',{bubbles:true}))
   if(!matchMedia('(prefers-reduced-motion:reduce)').matches)input.animate([{scale:1},{scale:1.12},{scale:1}],{duration:215})
  }
  f.onsubmit=e=>{
   e.preventDefault()
   if(!confirm((kind==='Buka'?'Simpan stok awal ':'Tutup dan simpan laporan ')+branches[branch]+'?'))return
   run(async()=>{
    const result=await api('stock',{branch,kind,openingId:kind==='Buka'?c.opening.id:undefined,stock:Object.fromEntries(new FormData(f))})
    delete f.dataset.dirty
    await refresh()
    stock(true)
    el('stock-history').scrollIntoView({block:'start'})
    notify('Laporan tersimpan.'+(result.requested?' '+result.requested+' bahan ditambahkan ke Belanja.':''))
   })
  }
 }
}
