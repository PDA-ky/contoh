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
   <div class="row menu-head"><h3>Daftar menu</h3><div id="categories">${['Semua','Gurih','Manis'].map((name,i)=>'<button aria-pressed="'+(!i)+'" data-group="'+i+'">'+name+'</button>').join('')}</div></div>
   <div id="products">${products.map((r,i)=>`<button class="product" data-food="${r.group}" data-type="${recipe(r).sweet?2:1}" style="--index:${i}">
    ${picture(r.group)}<span class="caption"><span><b>${r.kind}</b><small>Mulai ${money(r.price)}</small></span><span class="add-icon">${icon('plus')}</span></span>
   </button>`).join('')}</div>
  </div>
  <div id="bill" class="tile">
   <div class="row"><h3>${icon('Pesanan')} Pesanan saat ini</h3><span id="count"></span></div>
   <div id="lines"></div>
   <div class="row sum"><b>Total</b><strong id="total">Rp0</strong></div>
   <div id="pay-method" role="group" aria-label="Metode pembayaran">
    <button data-payment="Tunai" aria-pressed="true">Tunai</button>
    <button data-payment="Transfer" aria-pressed="false">Transfer</button>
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
  for(const btn of el('products').children){
   const group=btn.dataset.food
   btn.disabled=!opened||!inventory()?.products?.[group]
   const row=products.find(r=>r.group===group)
   btn.querySelector('small').textContent=opened&&btn.disabled?'Stok habis':'Mulai '+money(row.price)
  }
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
  pay.disabled=!total||(method==='Transfer'?!proof:short)||!opened||!!missing
  for(const id of ['take-proof','pick-proof'])el(id).disabled=!total||!opened
  pay.lastChild.textContent=missing?' Stok kurang · '+missing:method==='Transfer'?' Periksa transfer':' Catat pembayaran'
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
 function update(){
  clearPhoto()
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
  if(count)lines.dataset.dirty='1'
  else {delete lines.dataset.dirty;cash.value=''}
  el('count').textContent=count+' item'
  el('total').textContent=money(total)
  el('dock').hidden=!count
  el('dock').innerHTML=icon('Pesanan')+'<span>Lihat pesanan · '+count+'</span><b>'+money(total)+'</b>'
  const higher=[10000,20000,50000,100000,150000,200000,Math.ceil((total+1)/50000)*50000].filter(v=>v>total)
  el('denoms').innerHTML=[total,...new Set(higher.sort((a,b)=>a-b))].slice(0,4).map((v,i)=>'<button data-value="'+v+'" '+(!total?'disabled':'')+'>'+(i?compact(v):'Pas')+'</button>').join('')
  receipt=''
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
   }else{
    html=block(group==='kebab'?'Ukuran':spec.sweet?'Rasa':'Varian',variants.map(r=>{
     if(bread)return flavorOption(recipe(r).flavor[0],r.price,'data-variant',r.code,r.code===row.code)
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
  }
  dialog.onclick=e=>{
   const btn=e.target.closest('button')
   if(!btn||btn.id==='dismiss'||dialog.classList.contains('closing'))return
   const d=btn.dataset
   if(d.variant){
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
  const transfer=method==='Transfer'
  if(pay.disabled||!opened||!total||(transfer?!proof:paid<total))return
  const back=paid-total,paidAtSale=paid
  if(transfer){
   if(!await syababUI.confirm({type:'warning',title:'Dana sudah masuk?',message:branches[branch]+' · '+money(total)+'\nPeriksa mutasi rekening penerima. Foto bukti saja belum memastikan pembayaran.',confirmText:'Dana sudah masuk',cancelText:'Periksa lagi'}))return
  }else if(!await syababUI.confirm({type:'warning',title:'Konfirmasi pembayaran tunai',message:branches[branch]+'\nTotal '+money(total)+'\nTunai '+money(paid)+'\nKembalian '+money(back)+'\n\nPembayaran sudah diterima?',confirmText:'Pembayaran diterima',cancelText:'Periksa lagi'}))return
  receipt||=crypto.randomUUID()
  register.inert=true
  try{
   const photo=proof
   const result=await api('pos',{items:cart,branch,id:receipt,method,...(transfer?{confirmed:true,confirmedTotal:total,proof:photo}:{})})
   cart={}
   update()
   if(transfer){
    setPayment('Tunai')
    showTransferReceipt(result.number,branch,result.total,photo)
    await refresh(true)
    return
   }
   dialog.innerHTML='<div class="done"><h3>'+safe(result.number)+' tersimpan</h3><p>Tunai '+money(paidAtSale)+' · Total '+money(result.total)+'</p><b>Kembalian '+money(back)+'</b><button class="primary">Transaksi berikutnya</button></div>'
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
