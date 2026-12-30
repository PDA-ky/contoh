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
   <label for="cash">Uang diterima</label>
   <div class="cashbox"><span>Rp</span><input id="cash" placeholder="0" inputmode="numeric" autocomplete="off" maxlength="15"></div>
   <div id="denoms"></div>
   <div class="row" id="change" aria-live="polite"></div>
   <button id="pay" class="primary" disabled>${icon('Kasir')} Catat pembayaran</button>
   <button id="backmenu">Kembali ke menu</button>
  </div>
  <button class="primary" id="dock" hidden></button>
  <dialog id="custom" aria-labelledby="custom-title"></dialog>
 </div>`
 const dialog=el('custom'),cash=el('cash'),lines=el('lines'),pay=el('pay')
 const register=el('register')
 let total=0,opened=false,keys=[],paid=0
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
  pay.disabled=!total||short||!opened||!!missing
  pay.lastChild.textContent=missing?' Stok kurang · '+missing:' Catat pembayaran'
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
   for(const [title,list] of spec.groups){
    html+=block(title==='Pelengkap'?'Tambahan':title,list.map(k=>{
     const extra=priceExtra(row,spec,picks,k)
     const soldOut=bread&&!partAvailable(row,k,ingredients)
     return option('data-part',k,partName(group,k),picks.includes(k),soldOut?'Habis':extra?'+'+money(extra):'',soldOut&&!picks.includes(k))
    }).join(''))
   }
   const focused=dialog.contains(document.activeElement)?document.activeElement:null
   const attr=focused?.getAttributeNames().find(a=>a.startsWith('data-'))
   el('choices').innerHTML=html
   if(attr)el('choices').querySelector('['+attr+'="'+focused.getAttribute(attr)+'"]')?.focus({preventScroll:true})
   const item=compose(row,picks)
   el('price').textContent=money(item.price)+' / porsi'
   el('warning').textContent=''
   dialog.querySelector('.counter b').textContent=n
   dialog.querySelector('[data-step="-1"]').disabled=n===1
   dialog.querySelector('[data-step="1"]').disabled=n===99
   el('add-food').textContent=(editing?'Simpan':'Tambah')+' · '+money(n*item.price)
   const draft={...cart}
   if(editing)delete draft[editing]
   draft[item.code]=(draft[item.code]||0)+n
   const missing=(bread&&ingredientUnavailable(item,ingredients))||stockShortage(draft,inventory()?.remaining||{})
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
    if(!bread)picks=recipe(row).defaults
   }else if(d.part){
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
    const key=orderCode(compose(row,picks),el('kitchen').value)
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
  if(pay.disabled||!opened||paid<total||!total)return
  const back=paid-total,paidAtSale=paid
  if(!await syababUI.confirm({type:'warning',title:'Konfirmasi pembayaran tunai',message:branches[branch]+'\nTotal '+money(total)+'\nTunai '+money(paid)+'\nKembalian '+money(back)+'\n\nPembayaran sudah diterima?',confirmText:'Pembayaran diterima',cancelText:'Periksa lagi'}))return
  receipt||=crypto.randomUUID()
  register.inert=true
  try{
   const result=await api('pos',{items:cart,branch,id:receipt})
   cart={}
   update()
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
