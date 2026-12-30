'use strict'
// Loaded alongside menu.js. Use the same recipe codes as the web checkout and D1.
let updateRegisterStatus
function pos(){
 const photos={kebab:'kebab-syabab',burger:'burger-abon',omelet:'omelet',bakar:'bandung-panggang',biasa:'biasa-panggang',bulat:'bulat-wijen'}
 const picture=group=>'<span class="dish-photo '+group+'"><img src="/assets/'+photos[group]+'.webp" alt=""></span>'
 const products=Object.keys(photos).map(group=>menu.find(r=>r.group===group))
 const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches
 const pulse=node=>{
  if(motion())node.animate([{transform:'scale(1)'},{transform:'scale(1.045)'},{transform:'scale(1)'}],{duration:310,easing:'ease-out'})
 }
 const qty=(n,label)=>'<div class="counter"><button data-step="-1" aria-label="Kurangi '+label+'">−</button><b>'+n+'</b><button data-step="1" aria-label="Tambah '+label+'">+</button></div>'
 view.innerHTML=`<div id="register">
  <div class="shop">
   <div id="outlets"></div>
   <div role="region" class="ticket-strip" aria-label="Pesanan kasir" id="ticket-strip" hidden>
    <div class="row"><strong>Pesanan terbuka</strong><button id="new-bill">${icon('plus')} Pesanan baru</button></div>
    <div id="open-bills" role="group" aria-label="Pilih pesanan"></div>
   </div>
   <div class="row menu-head"><h3>Daftar menu</h3><div id="categories">${['Semua','Gurih','Manis'].map((name,i)=>'<button aria-pressed="'+(!i)+'" data-group="'+i+'">'+name+'</button>').join('')}</div></div>
   <div id="products">${products.map((r,i)=>`<button class="product" data-food="${r.group}" data-type="${recipe(r).sweet?2:1}" style="--index:${i}">
    ${picture(r.group)}<span class="caption"><span><b>${r.kind}</b><small>Mulai ${money(r.price)}</small></span><span class="add-icon">${icon('plus')}</span></span>
   </button>`).join('')}</div>
  </div>
  <div id="bill" class="tile">
   <div class="row"><h3>${icon('Pesanan')} <span id="bill-name"></span></h3><span id="count"></span></div>
   <div id="bill-tools" hidden><button id="rename-bill">Ubah nama</button><button id="split-bill">Pisah tagihan</button><button id="remove-bill">Hapus</button></div>
   <div id="lines"></div>
   <div class="row sum"><b>Total</b><strong id="total">Rp0</strong></div>
   <div id="pay-method" role="group" aria-label="Metode pembayaran">
    <button data-payment="Tunai" aria-pressed="true">Tunai</button>
    <button data-payment="Transfer" aria-pressed="false">Transfer</button>
    <button data-payment="QRIS" aria-pressed="false">QRIS</button>
   </div>
   <div id="qris-panel" hidden>
    <button id="zoom-qr" aria-label="Perbesar QRIS"><img id="pos-qr" alt="Kode QRIS pembayaran"></button>
    <b>Paham Digital Agency, Digital &amp; Kreatif</b>
    <small role="status" id="qr-hint"></small>
   </div>
   <div id="proof-panel" hidden>
    <b>Bukti transfer</b>
    <button id="proof-zoom" class="proof-zoom" aria-label="Perbesar foto bukti" hidden><img id="proof-preview" alt="Pratinjau bukti transfer"></button>
    <div class="proof-actions">
     <button id="take-proof">Foto bukti</button>
     <button id="pick-proof">Pilih gambar</button>
    </div>
    <input type="file" id="proof-camera" accept="image/*" capture="environment" hidden>
    <input type="file" id="proof-gallery" accept="image/*" hidden>
    <small id="proof-hint" role="status"></small>
   </div>
   <div id="cash-panel">
   <label for="cash">Uang diterima</label>
   <div class="cashbox"><span>Rp</span><input id="cash" placeholder="0" inputmode="numeric" autocomplete="off" maxlength="15"></div>
   <div id="denoms"></div>
   <div class="row" id="change" aria-live="polite"></div>
   </div>
   <button id="pay" class="primary" disabled>${icon('Kasir')} Catat pembayaran</button>
   <button id="backmenu">Kembali ke menu</button>
  </div>
  <button class="primary" id="dock" hidden></button>
  <dialog id="manage-bill" aria-labelledby="manage-title"></dialog>
  <dialog id="custom" aria-labelledby="custom-title"></dialog>
 </div>`
 const dialog=el('custom'),cash=el('cash'),lines=el('lines'),pay=el('pay')
 const register=el('register')
 let total=0,opened=false,keys=[],paid=0
 let method='Tunai',proof='',photoVersion=0
 const preview=el('proof-preview'),zoom=el('proof-zoom'),hint=el('proof-hint')
 zoom.onclick=()=>viewTransferPhoto(proof)
 function clearPhoto(){
  photoVersion++
  proof=''
  zoom.hidden=true
  preview.removeAttribute('src')
  hint.textContent='Foto bukti atau pilih dari galeri setelah memeriksa dana masuk.'
 }
 const qrPanel=el('qris-panel'),qrImage=el('pos-qr'),qrHint=el('qr-hint')
 let qrAmount=0
 function renderQR(ready){
  qrPanel.hidden=method!=='QRIS'
  if(qrPanel.hidden||!ready){
   qrAmount=0
   qrImage.removeAttribute('src')
   el('zoom-qr').hidden=true
   qrHint.textContent=total?'Periksa stok dan status gerobak.':'Tambahkan menu untuk menampilkan QRIS.'
   if(el('qr-viewer')?.open)el('qr-viewer').close()
   return
  }
  if(qrAmount===total)return
  try{
   qrImage.src=qrisImage(total)
   qrImage.alt='QRIS senilai '+money(total)
   el('zoom-qr').hidden=false
   qrAmount=total
   qrHint.textContent='Pindai untuk membayar '+money(total)+'. Ketuk kode untuk memperbesar.'
  }catch{
   qrAmount=0
   qrImage.removeAttribute('src')
   el('zoom-qr').hidden=true
   qrHint.textContent='QRIS belum tersedia. Muat ulang atau pilih metode lain.'
  }
 }
 el('zoom-qr').onclick=()=>{
  if(!qrAmount||qrAmount!==total)return
  const viewer=document.createElement('dialog')
  viewer.id='qr-viewer'
  viewer.setAttribute('aria-label','Pembayaran QRIS')
  viewer.innerHTML='<b>Paham Digital Agency, Digital &amp; Kreatif</b><strong>'+money(total)+'</strong><img alt="QRIS pembayaran"><button>Tutup</button>'
  viewer.querySelector('img').src=qrImage.src
  viewer.querySelector('button').onclick=()=>viewer.close()
  viewer.onclose=()=>viewer.remove()
  el('team').append(viewer)
  viewer.showModal()
 }
 function setPayment(value){
  method=value
  clearPhoto()
  for(const btn of el('pay-method').children)btn.setAttribute('aria-pressed',btn.dataset.payment===value)
  el('cash-panel').hidden=value!=='Tunai'
  el('proof-panel').hidden=value!=='Transfer'
  change()
 }
 for(const btn of el('pay-method').children)btn.onclick=()=>{
  if(method!==btn.dataset.payment)setPayment(btn.dataset.payment)
 }
 for(const [button,input] of [['take-proof','proof-camera'],['pick-proof','proof-gallery']]){
  el(button).onclick=()=>el(input).click()
  el(input).onchange=async e=>{
   const file=e.target.files[0]
   if(!file)return
   e.target.value=''
   clearPhoto()
   change()
   hint.textContent='Menyiapkan foto…'
   const version=photoVersion
   try{
    const photo=await transferPhoto(file)
    if(version!==photoVersion||!register.isConnected)return
    preview.src=proof=photo
    zoom.hidden=false
    hint.textContent='Ketuk foto untuk memperbesar. Periksa nominal dan penerima.'
    change()
   }catch{
    if(version===photoVersion)hint.textContent='Foto tidak terbaca. Coba foto ulang atau pilih JPG atau PNG.'
   }
  }
 }
 const inventory=()=>data.carts.find(c=>c.branch===branch)?.opening
 function scrollToPart(id){
  el(id).scrollIntoView({block:'start',behavior:motion()?'smooth':'instant'})
 }
 el('dock').onclick=()=>scrollToPart('bill')
 el('backmenu').onclick=()=>scrollToPart('register')
 const observer=new IntersectionObserver(([entry])=>{register.classList.toggle('at-bill',entry.isIntersecting)},{rootMargin:'0px 0px -28% 0px'})
 observer.observe(el('bill'))
 const outlets=el('outlets')
 if(branch!=='all')filter.parentNode.before(outlets)
 register.dispose=()=>{observer.disconnect();outlets.remove()}
 updateRegisterStatus=()=>{
  opened=!!data.carts.find(c=>c.branch===branch)?.opened
  el('outlets').innerHTML=branch==='all'?'<p>Pilih gerobak untuk mulai</p>'+data.carts.map(c=>
   '<button data-page="'+(c.opened?'Kasir':'Stok')+'" data-branch="'+c.branch+'">'+icon('store')+shortBranch(c.branch)+'<span class="state '+(c.opened?'Selesai':'Batal')+'">'+(c.opened?'Buka':'Tutup')+'</span></button>').join(''):
   '<span class="state '+(opened?'Selesai':'Batal')+'">'+(opened?'Buka':'Tutup')+'</span>'+(opened?'':'<button data-page="Stok">Lihat stok</button>')
  const history=document.createElement('button')
  history.className='today-orders'
  history.innerHTML=icon('Pesanan')+' Riwayat pesanan'
  history.onclick=openTodayOrders
  outlets.append(history)
  for(const btn of el('products').children){
   const group=btn.dataset.food
   btn.disabled=!opened||!inventory()?.products?.[group]
   const row=products.find(r=>r.group===group)
   btn.querySelector('small').textContent=opened&&btn.disabled?'Stok habis':'Mulai '+money(row.price)
  }
  el('ticket-strip').hidden=el('bill-tools').hidden=branch==='all'
  el('new-bill').disabled=el('rename-bill').disabled=!opened
  el('split-bill').disabled=!opened||Object.values(cart).reduce((sum,n)=>sum+n,0)<2
  if(!opened&&el('manage-bill').open)el('manage-bill').close()
  cash.disabled=!opened
  for(const b of el('denoms').children)b.disabled=!opened||!total
  if(!opened&&dialog.open){dialog.close();notify('Gerobak sudah tutup.')}
  change()
 }
 for(const btn of el('categories').children)btn.onclick=()=>{
  for(const b of el('categories').children)b.setAttribute('aria-pressed',b===btn)
  for(const card of el('products').children)card.hidden=btn.dataset.group!=='0'&&card.dataset.type!==btn.dataset.group
 }
 function change(){
  paid=Number(cash.value.replace(/\D/g,''))
  const short=paid<total
  const missing=opened&&stockShortage(cart,inventory()?.remaining||{})
  const ready=total>0&&opened&&!missing
  renderQR(ready)
  pay.disabled=!ready||(method==='QRIS'?qrAmount!==total:method==='Transfer'?!proof:short)
  for(const id of ['take-proof','pick-proof'])el(id).disabled=!total||!opened
  pay.lastChild.textContent=missing?' Stok kurang · '+missing:method==='QRIS'?' Konfirmasi QRIS':method==='Transfer'?' Periksa transfer':' Catat pembayaran'
  el('change').classList.toggle('short',short&&!!paid)
  el('change').innerHTML='<span>'+(paid&&short?'Kekurangan':'Kembalian')+'</span><b>'+money(total&&paid?Math.abs(paid-total):0)+'</b>'
  for(const b of el('denoms').children)b.setAttribute('aria-pressed',paid===Number(b.dataset.value)&&paid>0)
 }
 cash.oninput=()=>{
  const digits=cash.value.replace(/\D/g,'').slice(0,12)
  cash.value=digits?Number(digits).toLocaleString('id-ID'):''
  change()
 }
 el('denoms').onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn||!opened)return
  cash.value=btn.dataset.value
  cash.oninput()
  pulse(el('change'))
 }
 // Keep drafts isolated in this register, including any pending payment and retry ID.
 let sequence=0
 const newBill=(name,items={})=>({id:++sequence,name:name||'Pesanan '+sequence,items})
 let active=newBill('',cart)
 const bills=[active]
 const amount=items=>Object.entries(items).reduce((sum,[key,n])=>sum+n*resolveItem(key).price,0)
 const tabs=el('open-bills'),manager=el('manage-bill')
 function renderBills(count){
  el('bill-name').textContent=active.name
  el('split-bill').disabled=count<2||!opened
  el('split-bill').title=count<2?'Tambahkan minimal dua porsi untuk memisahkan tagihan.':''
  el('remove-bill').disabled=!count&&bills.length===1
  tabs.innerHTML=bills.map(b=>'<button data-bill="'+b.id+'" aria-pressed="'+(b===active)+'"><b>'+safe(b.name)+'</b><small>'+money(amount(b.items))+'</small></button>').join('')
  const tab=tabs.querySelector('[aria-pressed=true]')
  if(tab)tabs.scrollTo({left:tab.offsetLeft-(tabs.clientWidth-tab.offsetWidth)/2,behavior:motion()?'smooth':'instant'})
  if(bills.some(b=>Object.keys(b.items).length))lines.dataset.dirty='1'
  else delete lines.dataset.dirty
 }
 function activate(next){
  if(next===active)return
  if(bills.includes(active))Object.assign(active,{tender:cash.value,method,proof,receipt})
  active=next
  cart=next.items
  cash.value=next.tender||''
  setPayment(next.method||'Tunai')
  receipt=next.receipt||''
  if(next.proof){
   preview.src=proof=next.proof
   zoom.hidden=false
   hint.textContent='Ketuk foto untuk memperbesar. Periksa nominal dan penerima.'
  }
  update(true)
  lines.scrollTop=0
 }
 function retireBill(){
  const index=bills.indexOf(active)
  bills.splice(index,1)
  if(!bills.length)bills.push(newBill())
  activate(bills.find(b=>Object.keys(b.items).length)||bills[0])
 }
 tabs.onclick=e=>{
  const btn=e.target.closest('[data-bill]')
  if(!btn||busy)return
  activate(bills.find(b=>b.id===Number(btn.dataset.bill)))
  tabs.querySelector('[aria-pressed=true]').focus({preventScroll:true})
 }
 el('remove-bill').onclick=()=>run(async()=>{
  if(total&&!await syababUI.confirm({type:'warning',title:'Hapus pesanan ini?',message:active.name+' · '+money(total)+' akan dihapus dari kasir.',cancelText:'Kembali',confirmText:'Hapus pesanan',danger:true}))return
  retireBill()
  scrollToPart('register')
 })
 function manage(mode){
  if(busy||!opened)return
  const split=mode==='split',rename=mode==='rename'
  const counts=keys.map(()=>0)
  manager.innerHTML='<div class="manage-body"><h3 id="manage-title">'+(split?'Pisah tagihan':rename?'Ubah nama':'Pesanan baru')+'</h3>'+
   '<label for="bill-label">Nama pelanggan atau meja</label><input id="bill-label" maxlength="40" autocomplete="off" placeholder="Contoh: Meja 2">'+
   (split?'<p>Pilih porsi dari '+safe(active.name)+' untuk tagihan baru. Sisakan minimal satu porsi di tagihan asal.</p>'+
    keys.map((key,i)=>{
     const r=resolveItem(key)
     return '<div class="split-line" data-index="'+i+'"><b>'+safe(r.kind+' '+r.variant)+'</b><small>'+safe([r.detail,r.note].filter(Boolean).join(' · '))+'</small><div class="row"><span>'+cart[key]+' × '+money(r.price)+'</span>'+qty(0,r.kind)+'</div></div>'
    }).join('')+(proof||paid?'<p>Nominal berubah. Isi ulang pembayaran untuk kedua tagihan.</p>':''):'')+
   '</div><div class="manage-foot">'+(split?'<div aria-live="polite"><div class="row">Sisa tagihan asal<b id="left-total"></b></div><div class="row">Tagihan baru<b id="new-total"></b></div></div>':'')+
   '<small role="alert"></small><div class="row"><button data-cancel>Batal</button><button class="primary" data-apply>'+(split?'Pisahkan':rename?'Simpan nama':'Buka pesanan')+'</button></div></div>'
  const label=el('bill-label'),apply=manager.querySelector('[data-apply]')
  let nextNumber=sequence+1
  while(bills.some(b=>b.name.toLowerCase()==='pesanan '+nextNumber))nextNumber++
  label.value=rename?active.name:'Pesanan '+nextNumber
  function validate(){
   const name=label.value.trim()
   const duplicate=bills.some(b=>(!rename||b!==active)&&b.name.toLowerCase()===name.toLowerCase())
   const error=!name?'Isi nama pesanan.':duplicate?'Nama sudah dipakai. Pilih nama lain.':''
   manager.querySelector('[role=alert]').textContent=error
   apply.disabled=!!error
   if(!split)return
   const sum=counts.reduce((value,n,i)=>value+n*resolveItem(keys[i]).price,0)
   el('left-total').textContent=money(total-sum)
   el('new-total').textContent=money(sum)
   if(sum===0||sum===total)apply.disabled=true
   manager.querySelectorAll('.split-line').forEach((row,i)=>{
    row.querySelector('.counter b').textContent=counts[i]
    row.querySelector('[data-step="-1"]').disabled=!counts[i]
    row.querySelector('[data-step="1"]').disabled=counts[i]>=cart[keys[i]]
   })
  }
  label.oninput=validate
  label.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)apply.click()}
  manager.onclick=e=>{
   const btn=e.target.closest('button')
   if(!btn||busy||!manager.open)return
   if(btn.hasAttribute('data-cancel'))return manager.close()
   if(btn.dataset.step){
    const i=Number(btn.closest('.split-line').dataset.index)
    counts[i]+=Number(btn.dataset.step)
    return validate()
   }
   if(btn!==apply||apply.disabled)return
   const name=label.value.trim()
   manager.close()
   if(rename){
    active.name=name
    update(true)
    return
   }
   const next=newBill(name)
   if(split){
    counts.forEach((n,i)=>{
     if(!n)return
     const key=keys[i]
     next.items[key]=n
     cart[key]-=n
     if(!cart[key])delete cart[key]
    })
    cash.value=''
    clearPhoto()
    receipt=''
   }
   bills.push(next)
   activate(next)
   scrollToPart(split?'bill':'register')
  }
  validate()
  manager.showModal()
  label.focus()
  label.select()
 }
 el('new-bill').onclick=()=>manage('new')
 el('rename-bill').onclick=()=>manage('rename')
 el('split-bill').onclick=()=>manage('split')
 function update(restore=false){
  if(!restore){clearPhoto();receipt=''}
  keys=Object.keys(cart)
  let count=0
  total=0
  lines.innerHTML=keys.map((key,i)=>{
   const r=resolveItem(key),n=cart[key]
   total+=n*r.price
   count+=n
   return `<div class="bill-line" data-row="${i}">
    <button class="edit" aria-label="Ubah ${safe(r.kind)}">${picture(r.group)}<span><b>${safe(r.kind+' '+r.variant)}</b><small>${safe(r.detail)}</small>${r.note?'<small class="kitchen-note">'+safe(r.note)+'</small>':''}<u>Ubah</u></span></button>
    <div class="row">${qty(n,r.kind)}<b>${money(n*r.price)}</b></div>
   </div>`
  }).join('')||'<div class="empty">'+icon('Pesanan')+'<b>Pesanan masih kosong</b><p>Pilih menu untuk mulai.</p></div>'
  if(!count)cash.value=''
  renderBills(count)
  el('count').textContent=count+' item'
  el('total').textContent=money(total)
  el('dock').hidden=!count
  el('dock').innerHTML=icon('Pesanan')+'<span>Lihat pesanan · '+count+'</span><b>'+money(total)+'</b>'
  const higher=[10000,20000,50000,100000,150000,200000,Math.ceil((total+1)/50000)*50000].filter(v=>v>total)
  el('denoms').innerHTML=[total,...new Set(higher.sort((a,b)=>a-b))].slice(0,4).map((v,i)=>'<button data-value="'+v+'" '+(!total?'disabled':'')+'>'+(i?compact(v):'Pas')+'</button>').join('')
  change()
 }
 lines.onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn||busy)return
  const key=keys[btn.closest('[data-row]').dataset.row]
  if(btn.matches('.edit')){
   if(opened)customize(resolveItem(key),key)
   return
  }
  const next=cart[key]+Number(btn.dataset.step)
  if(next>99)return notify('Maksimal 99 porsi per racikan.')
  if(next)cart[key]=next
  else delete cart[key]
  update()
 }
 function closeSheet(){
  if(!motion())return dialog.close()
  dialog.classList.add('closing')
  setTimeout(()=>{dialog.close();dialog.classList.remove('closing')},175)
 }
 dialog.oncancel=e=>{e.preventDefault();closeSheet()}
 for(const card of el('products').children)card.onclick=()=>customize(products.find(r=>r.group===card.dataset.food))
 function customize(start,editing){
  const group=start.group,layered=group==='bakar'
  const variants=menu.filter(r=>r.group===group)
  const bread=isToastGroup(group)
  let row=catalog.get(start.baseCode||start.code)||start
  if(!editing)row=bread?firstToast(variants,inventory()?.remaining,inventory()?.ingredients)
    :variants.find(option=>availableServings(option,inventory()?.remaining)>0)||row
  if(layered)row=bandungRow(recipe(row).fillings)
  let picks=start.picks||(bread?toastMilk(row,inventory()?.ingredients):recipe(row).defaults),n=cart[editing]||1
  let heat=editing?start.heat||'':defaultHeat(row,inventory()?.ingredients)
  if(heat)picks=heatPicks(row,picks,heat)
  const classic=group==='biasa'
  let mixed=classic&&recipe(row).flavor.length===2
  let separate=layered&&row.fillings[0].join()!==row.fillings[1].join()
  dialog.innerHTML=`<div class="custom-head">${bread?'<div class="pos-toast-preview" aria-hidden="true"></div>':picture(group)}<div><h3 id="custom-title">${row.kind}</h3><small id="price"></small></div><button class="circle" id="dismiss" aria-label="Tutup">×</button></div>
   <div class="options"><div id="choices"></div><label>Catatan<input id="kitchen" maxlength="160" placeholder="Misalnya, potong dua"></label></div>
   <p role="alert" id="warning"></p>
   <div class="custom-foot">${qty(n,'jumlah')}<button id="add-food" class="primary"></button></div>`
  el('kitchen').value=start.note||''
  el('dismiss').onclick=closeSheet
  const option=(attr,value,label,on,price,disabled=false)=>'<button '+attr+'="'+value+'" aria-pressed="'+on+'"'+(disabled?' disabled':'')+'>'+label+(price?'<small>'+price+'</small>':'')+'</button>'
  const block=(label,html)=>'<div class="option-group"><b>'+label+'</b><div>'+html+'</div></div>'
  function paint(){
   const spec=recipe(row)
   const ingredients=inventory()?.ingredients
   const flavorOption=(key,price,attr,value,on,mixed=false)=>{
    const stock=toastStock(row,key,inventory()?.remaining,ingredients)
    const removable=mixed&&on
    return option(attr,value,toastSprite(key)+toastFlavorName(key),on,money(price)+'<br>'+stock.label,stock.empty&&!removable)
   }
   if(bread){
    const layers=[group,...spec.fillings[0],...(layered?['tengah',...spec.fillings[1]]:[]),'roti']
    dialog.querySelector('.pos-toast-preview').innerHTML=layers.map(toastSprite).join('')
   }
   let html=''
   if(layered){
    const floor=i=>block((i?'Isian bawah':'Isian atas')+' · pilih 1 atau 2 rasa',bandungFlavors.map(f=>flavorOption(f.key,f.price,'data-floor',i+'-'+f.key,row.fillings[i].includes(f.key),row.fillings[i].length===2)).join(''))
    html=floor(0)+block('Lapisan bawah',option('data-separate',0,'Sama dengan atas',!separate)+option('data-separate',1,'Beda rasa',separate))+(separate?floor(1):'')+'<small>Keju atau kacang cukup tambah Rp5.000 sekali per roti.</small>'
   }else if(classic){
    const selected=spec.flavor
    html=block('Jenis isian',option('data-mode','single','Single · 1 rasa',!mixed)+option('data-mode','mix','Mix · 2 rasa',mixed))+
     block(mixed?'Rasa ('+selected.length+'/2)':'Rasa',classicFlavors.map(f=>flavorOption(f.key,f.price,'data-classic',f.key,selected.includes(f.key),mixed)).join(''))+
     '<small>Mix dua rasa mulai Rp13.000. Dengan keju atau kacang, total Rp18.000.</small>'
   }else{
    html=block(group==='kebab'?'Ukuran':spec.sweet?'Rasa':'Varian',variants.map(r=>{
     const count=availableServings(r,inventory()?.remaining)
     return option('data-variant',r.code,r.variant,r.code===row.code,money(r.price)+(count===null?'':' · '+count+' tersedia'),count===0)
    }).join(''))
   }
   if(group==='kebab'){
    html+=block('Protein',[['daging','Daging'],['telur','Telur'],['daging.telur','Keduanya']].map(([v,label])=>option('data-protein',v,label,picks.filter(k=>spec.protein.includes(k)).join('.')===v,v.includes('.')&&!spec.included.includes('telur')?'+4 rb':'')).join(''))
   }
   if(!spec.sweet){
    html+=block('Tingkat kepedasan',Object.entries(heatLevels).map(([key,level])=>{
     const ok=canSeason(row,key,ingredients)
     return option('data-heat',key,level.name,heat===key,ok?level.hint:'Saus habis',!ok)
    }).join(''))
   }
   for(const [title,list] of spec.groups){
    html+=block(title==='Pelengkap'?'Tambahan':title,list.map(k=>{
     const extra=priceExtra(row,spec,picks,k)
     const soldOut=(bread||list===spec.sauces)&&!partAvailable(row,k,ingredients)
     return option('data-part',k,partName(group,k),picks.includes(k),soldOut?'Habis':extra?'+'+money(extra):'',soldOut&&!picks.includes(k))
    }).join(''))
   }
   const focused=dialog.contains(document.activeElement)?document.activeElement:null
   const attr=focused?.getAttributeNames().find(a=>a.startsWith('data-'))
   el('choices').innerHTML=html
   if(attr)el('choices').querySelector('['+attr+'="'+focused.getAttribute(attr)+'"]')?.focus({preventScroll:true})
   const item=compose(row,picks,heat)
   el('price').textContent=money(item.price)+' / porsi'
   el('warning').textContent=''
   dialog.querySelector('.counter b').textContent=n
   dialog.querySelector('[data-step="-1"]').disabled=n===1
   dialog.querySelector('[data-step="1"]').disabled=n===99
   el('add-food').textContent=(editing?'Simpan':'Tambah')+' · '+money(n*item.price)
   const draft={...cart}
   if(editing)delete draft[editing]
   draft[item.code]=(draft[item.code]||0)+n
   const missing=ingredientUnavailable(item,ingredients)||stockShortage(draft,inventory()?.remaining||{})
   el('add-food').disabled=!!missing
   if(missing)el('warning').textContent='Stok kurang · '+missing
   if(mixed&&spec.flavor.length!==2){
    el('add-food').disabled=true
    el('warning').textContent='Pilih dua rasa untuk Mix.'
   }
  }
  dialog.onclick=e=>{
   const btn=e.target.closest('button')
   if(!btn||btn.id==='dismiss'||dialog.classList.contains('closing'))return
   const d=btn.dataset
   if(d.mode){
    if(mixed===(d.mode==='mix'))return
    mixed=d.mode==='mix'
    const first=recipe(row).flavor[0]
    row=mixed?classicRow([]):first?classicRow([first]):firstToast(variants,inventory()?.remaining,inventory()?.ingredients)
   }else if(d.classic){
    const keys=recipe(row).flavor
    row=classicRow(!mixed?[d.classic]:keys.includes(d.classic)?keys.filter(k=>k!==d.classic):[...keys.slice(-1),d.classic])
   }else if(d.variant){
    if(d.variant===row.code)return
    row=catalog.get(d.variant)
    if(!bread){
     const {defaults,sauces}=recipe(row)
     picks=defaults.filter(k=>!sauces.includes(k)).concat(picks.filter(k=>sauces.includes(k)))
    }
   }else if(d.heat){
    heat=d.heat
    picks=heatPicks(row,picks,heat)
   }else if(d.part){
    if(recipe(row).sauces.includes(d.part))heat=''
    picks=picks.includes(d.part)?picks.filter(k=>k!==d.part):[...picks,d.part]
   }else if(d.protein){
    picks=[...d.protein.split('.'),...picks.filter(k=>!['daging','telur'].includes(k))]
   }else if(d.separate!==undefined){
    separate=d.separate==='1'
    if(!separate)row=bandungRow([row.fillings[0],row.fillings[0]])
   }else if(d.floor){
    const [index,k]=d.floor.split('-')
    const floors=row.fillings.map(keys=>[...keys]),keys=floors[index]
    if(keys.includes(k)){
     if(keys.length===1)return
     keys.splice(keys.indexOf(k),1)
    }else{
     if(keys.length===2){el('warning').textContent='Lepas satu rasa dulu untuk menggantinya.';return}
     keys.push(k)
    }
    if(!separate)floors[1]=floors[0]
    row=bandungRow(floors)
   }else if(d.step)n+=Number(d.step)
   else if(btn.id==='add-food'){
    const key=orderCode(compose(row,picks,heat),el('kitchen').value)
    const amount=n+(editing===key?0:cart[key]||0)
    if(amount>99||(!editing&&!cart[key]&&keys.length>=60)){
     el('warning').textContent='Maksimal 99 porsi per racikan dan 60 racikan per pesanan.'
     return
    }
    if(editing)delete cart[editing]
    cart[key]=amount
    update()
    if(!editing&&matchMedia('(min-width:811px)').matches)lines.scrollTop=lines.scrollHeight
    closeSheet()
    pulse(el('total'))
    pulse(el('dock'))
    return
   }else return
   paint()
  }
  paint()
  dialog.showModal()
 }
 pay.onclick=()=>run(async()=>{
  const transfer=method==='Transfer',qris=method==='QRIS'
  if(pay.disabled||!opened||!total||(qris?qrAmount!==total:transfer?!proof:paid<total))return
  const back=paid-total,paidAtSale=paid
  if(qris){
   if(!await syababUI.confirm({type:'warning',title:'Pembayaran QRIS diterima?',message:active.name+' · '+branches[branch]+' · '+money(total)+'\nPastikan transaksi ini berhasil di riwayat QRIS Paham Digital Agency dan belum dicatat sebelumnya.',confirmText:'Dana sudah masuk',cancelText:'Periksa lagi'}))return
  }else if(transfer){
   if(!await syababUI.confirm({type:'warning',title:'Dana sudah masuk?',message:active.name+' · '+branches[branch]+' · '+money(total)+'\nPeriksa mutasi rekening penerima. Foto bukti saja belum memastikan pembayaran.',confirmText:'Dana sudah masuk',cancelText:'Periksa lagi'}))return
  }else if(!await syababUI.confirm({type:'warning',title:'Konfirmasi pembayaran tunai',message:active.name+' · '+branches[branch]+'\nTotal '+money(total)+'\nTunai '+money(paid)+'\nKembalian '+money(back)+'\n\nPembayaran sudah diterima?',confirmText:'Pembayaran diterima',cancelText:'Periksa lagi'}))return
  receipt||=crypto.randomUUID()
  register.inert=true
  try{
   const photo=proof,name=active.name
   const result=await api('pos',{items:cart,branch,id:receipt,name,method,...(transfer||qris?{confirmed:true,confirmedTotal:total}:{}),...(transfer?{proof:photo}:{})})
   retireBill()
   if(transfer){
    showTransferReceipt(result.number,branch,result.total,photo)
    await refresh(true)
    return
   }
   dialog.innerHTML='<div class="done"><h3>'+safe(result.number+' · '+name)+' tersimpan</h3>'+(qris?'<p>QRIS · Lunas</p><b>'+money(result.total)+'</b>':'<p>Tunai '+money(paidAtSale)+' · Total '+money(result.total)+'</p><b>Kembalian '+money(back)+'</b>')+'<button class="primary">Transaksi berikutnya</button></div>'
   dialog.onclick=()=>{closeSheet();scrollToPart('register')}
   dialog.showModal()
   await refresh(true)
  }catch(err){
   if(/tutup|stok/i.test(err.message))await refresh(true)
   throw err
  }finally{register.inert=false}
 })
 update()
 updateRegisterStatus()
}

async function transferPhoto(file){
 const url=URL.createObjectURL(file)
 try{
  const image=new Image()
  image.src=url
  await image.decode()
  const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale))
  canvas.height=Math.max(1,Math.round(image.naturalHeight*scale))
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  for(const quality of [.88,.76,.6,.45]){
   const result=canvas.toDataURL('image/jpeg',quality)
   if(result.length<1350000&&result.startsWith('data:image/jpeg;'))return result
  }
  throw Error('Foto terlalu besar')
 }finally{URL.revokeObjectURL(url)}
}

function viewTransferPhoto(photo){
 const viewer=document.createElement('dialog')
 viewer.className='photo-viewer'
 viewer.setAttribute('aria-label','Foto bukti transfer')
 viewer.innerHTML='<button>Tutup foto</button><img alt="Bukti transfer">'
 viewer.querySelector('img').src=photo
 viewer.querySelector('button').onclick=()=>viewer.close()
 viewer.onclose=()=>viewer.remove()
 el('team').append(viewer)
 viewer.showModal()
}

function showTransferReceipt(number,site,total,photo){
 const text=['Bukti transfer · Kebab Syabab',branches[site],number,'Total '+money(total)].join('\n')
 const file=new File([Uint8Array.from(atob(photo.split(',')[1]),c=>c.charCodeAt(0))],'Bukti-'+number+'.jpg',{type:'image/jpeg'})
 const share={files:[file],text}
 const sheet=document.createElement('dialog')
 sheet.className='transfer-receipt'
 sheet.setAttribute('aria-labelledby','transfer-title')
 sheet.innerHTML='<h3 id="transfer-title">Transfer tercatat</h3><p>'+safe(number+' · '+branches[site])+'</p><strong>'+money(total)+'</strong>'+
  '<button class="proof-zoom" aria-label="Perbesar foto bukti"><img alt="Bukti transfer"></button><small role="status">Pilih WhatsApp, lalu pilih kontak atau grup penerima.</small>'+
  '<button class="primary">Bagikan ke WhatsApp</button>'+
  '<div hidden><a download>Simpan foto</a><a target="_blank" rel="noopener noreferrer">Buka WhatsApp</a></div>'+
  '<button>Tutup</button>'
 sheet.querySelector('img').src=photo
 const [download,wa]=sheet.querySelectorAll('a')
 download.href=photo
 download.download=file.name
 wa.href='https://wa.me/?text='+encodeURIComponent(text)
 const [zoom,send,close]=sheet.querySelectorAll('button')
 zoom.onclick=()=>viewTransferPhoto(photo)
 function fallback(){
  send.hidden=true
  download.parentNode.hidden=false
  sheet.querySelector('small').textContent='Simpan foto, buka WhatsApp, lalu lampirkan foto bersama ringkasan transaksi.'
 }
 if(!navigator.share||!navigator.canShare?.({files:[file]}))fallback()
 send.onclick=async()=>{
  send.disabled=true
  try{await navigator.share(share)}
  catch(error){if(error.name!=='AbortError')fallback()}
  finally{send.disabled=false}
 }
 close.onclick=()=>sheet.close()
 sheet.onclose=()=>sheet.remove()
 el('team').append(sheet)
 sheet.showModal()
}
