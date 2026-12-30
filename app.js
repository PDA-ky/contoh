'use strict'
const money=n=>'Rp'+n.toLocaleString('id-ID')
const byCode=resolveItem
const branchWhatsApp={aphen:'6282247878070','kuta-padang':'6285191156592'}
const cloudflarePages=location.hostname.endsWith('.pages.dev')
function orderWhatsApp(data,result){
  const entries=Object.entries(data.items||{})
  const items=entries.map(([code,qty])=>{
    const row=byCode(code)
    return `${qty} × ${row.kind} ${row.variant}\n   Keterangan: ${row.detail||'Sesuai racikan menu'}${row.note?'\n   Catatan: '+row.note:''}`
  })
  const localTotal=entries.reduce((sum,[code,qty])=>sum+((byCode(code)?.price||0)*qty),0)
  const lines=[
    'Halo Kebab Syabab, saya ingin memesan.',
    result?.number?'Nomor pesanan: '+result.number:'Pesanan dari website',
    'Gerobak: '+branches[data.branch],
    'Nama: '+data.name,
    'WhatsApp pelanggan: '+data.phone,
    'Layanan: '+(data.service==='delivery'?'Diantar':'Ambil sendiri'),
    ...(data.service==='delivery'?['Alamat: '+data.address]:[]),
    '', 'Daftar pesanan:', ...items,
    'Total: '+money(result?.total||localTotal)
  ]
  return 'https://wa.me/'+branchWhatsApp[data.branch]+'?text='+encodeURIComponent(lines.join('\n'))
}
const form=$('#order'), bag=$('#bag'), custom=$('#custom')
const storage='syabab.order.v2'
let basket={}, selected='', notification, ticket
const branchInventory=new Map()
const stockForSelected=()=>branchInventory.get(selected)?.opening?.remaining
const ingredientsForSelected=()=>branchInventory.get(selected)?.opening?.ingredients
function menuAvailability(){
 const site=branchInventory.get(selected)
 for(const btn of all('.grid article button')){
  const group=btn.closest('article').id.slice(5)
  const unavailable=site&&(!site.opened||!site.opening?.products?.[group])
  btn.disabled=!!unavailable
  btn.textContent=unavailable?(site.opened?'Stok habis':'Gerobak tutup'):'Racik +'
  const card=btn.closest('article')
  let label=card.querySelector('.menu-stock')
  if(!label){label=document.createElement('small');label.className='menu-stock';card.querySelector('h3').after(label)}
  const remaining=site?.opening?.remaining
  const variants=menu.filter(row=>row.group===group)
  const available=remaining?Math.max(...variants.map(row=>{
    // Milk is optional for both breads.
    const base=isToastGroup(group)?{...row,picks:[]}:row
    return ingredientUnavailable(base,ingredientsForSelected())?0:availableServings(row,remaining)
  })):null
  label.textContent=remaining?(group==='kebab'?'Mini '+(remaining['Tortila · Mini']||0)+' · Sedang '+(remaining['Tortila · Sedang']||0)+' · Besar '+(remaining['Tortila · Besar']||0):'Stok tersedia '+available):''
 }
}
function basketShortage(items){
 const site=branchInventory.get(selected)
 if(!site)return null
 for(const code of Object.keys(items)){
  const row=byCode(code)
  if(row){const unavailable=ingredientUnavailable(row,site.opening?.ingredients);if(unavailable)return unavailable}
 }
 return stockShortage(items,site.opening?.remaining||{})
}
function restore(){
  try{
    const saved=JSON.parse(localStorage.getItem(storage))
    selected=Object.hasOwn(branches,saved?.branch)?saved.branch:''
    basket={}
    for(const [code,n] of Object.entries(saved?.items||{})){
      if(byCode(code)&&Number.isInteger(n)&&n>0&&n<=99)basket[code]=n
    }
  }catch{}
  syncCart()
}
function toast(text){
  if(window.syababUI)return window.syababUI.toast({message:text})
  clearTimeout(notification)
  $('#toast').textContent=text
  notification=setTimeout(()=>$('#toast').textContent='',2600)
}
function refreshCount(){
  const n=Object.values(basket).reduce((a,b)=>a+b,0)
  all('.count').forEach(b=>b.textContent=n)
  all('.open-cart').forEach(b=>b.setAttribute('aria-label','Keranjang, '+n+' item'))
}
function save(deferCount=false){
  ticket=null
  try{localStorage.setItem(storage,JSON.stringify({items:basket,branch:selected}))}catch{}
  syncCart(deferCount)
}
function syncCart(deferCount=false){
  if(!deferCount)refreshCount()
  $('#branch').value=selected
  menuAvailability()
  all('#opening-list button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===selected)))
  all('#branches button').forEach(b=>{
    const chosen=b.dataset.id===selected
    b.setAttribute('aria-pressed',String(chosen))
    b.querySelector('span').textContent=chosen?'Terpilih ✓':'Pilih gerobak'
  })
}
function registerBranch(id,name){
  if(!Array.from($('#branch').options).some(option=>option.value===id))$('#branch').add(new Option(name,id))
  if(!$('#branches')||$('#branches').querySelector('[data-id="'+id+'"]'))return
  const button=document.createElement('button')
  button.dataset.id=id
  button.innerHTML='<svg class="cart" aria-hidden="true"><use href="#cart"/></svg><strong>'+name+'</strong><span></span>'
  button.onclick=()=>{
    selected=id
    save()
    if(Object.keys(basket).length)openBag()
    else{toast(name+' dipilih');location.assign('/menu?v=20261229')}
  }
  $('#branches').append(button)
}
for(const [id,name] of Object.entries(branches))registerBranch(id,name)
$('#branch').onchange=e=>{selected=e.target.value;save()}
for(const link of all('[data-choose]')){
  link.addEventListener('click',()=>{
    selected=link.dataset.choose
    save()
  })
}
restore()
addEventListener('pageshow',e=>{if(e.persisted)restore()})
function counter(n,min,max,name,update){
  const div=document.createElement('div')
  div.className='qty'
  div.innerHTML='<button type="button" aria-label="Kurangi '+name+'">−</button><span>'+n+'</span><button type="button" aria-label="Tambah '+name+'">+</button>'
  const [minus,plus]=div.querySelectorAll('button')
  minus.disabled=n<=min
  plus.disabled=n>=max
  minus.onclick=()=>update(n-1,0)
  plus.onclick=()=>update(n+1,1)
  return div
}
// The order is already saved. Only the visual counter waits for the landing.
async function flyToBag(source, start){
  const badge=$('header .count')
  const icon=$('header .open-cart .i')
  if(reduced.matches || !source.animate || (source instanceof HTMLImageElement&&!source.naturalWidth) || !icon || !start.width){
    refreshCount()
    openBag()
    return
  }
  const target=icon.getBoundingClientRect()
  const x=start.left+start.width/2, y=start.top+start.height/2
  const dx=target.left+target.width/2-x, dy=target.top+target.height/2-y
  const size=start.width
  const flyer=source.cloneNode(true)
  if(source instanceof HTMLCanvasElement)flyer.getContext('2d').drawImage(source,0,0)
  flyer.removeAttribute('id')
  flyer.classList.add('flying-dish')
  flyer.setAttribute('aria-hidden','true')
  Object.assign(flyer.style,{width:size+'px',height:size+'px',left:(x-size/2)+'px',top:(y-size/2)+'px'})
  document.body.append(flyer)

  // Sample a quadratic arc once, leaving only transform and opacity to animate.
  const bend=-Math.min(innerWidth*.13,105)
  const lift=Math.min(135,Math.abs(dy)*.46)
  const frames=Array.from({length:33},(_,i)=>{
    const t=i/32, arc=4*t*(1-t)
    const tx=dx*t+bend*arc
    const ty=dy*t-lift*arc*.5
    const scale=1-(1-18/size)*t**1.25
    return {
      transform:'translate3d('+tx+'px,'+ty+'px,0) rotate('+(arc*14+28*t)+'deg) scale('+scale+')',
      opacity:1-smooth((t-.88)/.12)
    }
  })
  const listeners=new AbortController()
  const running=[]
  let interrupted=false
  function stop(){
    interrupted=true
    for(const animation of running)animation.cancel()
    flyer.remove()
    refreshCount()
  }
  for(const type of ['pointerdown','keydown','wheel','resize','pagehide']){
    window.addEventListener(type,stop,{capture:true,passive:true,signal:listeners.signal})
  }
  reduced.addEventListener('change',stop,{signal:listeners.signal})
  try{
    const flight=flyer.animate(frames,{
      duration:phone.matches?570:650,easing:'cubic-bezier(.3,.02,.45,1)',fill:'forwards'
    })
    running.push(flight)
    await flight.finished
    flyer.remove()
    refreshCount()
    const bounce=badge.animate([
      {transform:'scale(.85)'},
      {transform:'translateY(-6px) scale(1.32)',offset:.32},
      {transform:'translateY(1px) scale(.93)',offset:.65},
      {transform:'translateY(-1px) scale(1.05)',offset:.84},
      {transform:'none'}
    ],{duration:370,easing:'ease-out'})
    running.push(bounce,icon.animate([
      {transform:'scale(1)'},{transform:'scale(1.22) rotate(-10deg)'},{transform:'scale(1)'}
    ],{duration:270,easing:'ease-out'}))
    await bounce.finished
  }catch(error){
    if(!interrupted)console.warn('Animasi keranjang dilewati',error)
  }finally{
    listeners.abort()
    flyer.remove()
    if(!interrupted){
      refreshCount()
      openBag()
    }
  }
}
if($('.grid'))for(const d of dishes){
 const article=document.createElement('article')
 article.id='menu-'+d.id
 const prices=menu.filter(row=>row.group===d.id).map(row=>row.price)
 const low=Math.min(...prices)
 article.style.setProperty('--bg',d.light)
 article.style.setProperty('--edge',d.fill)
 article.innerHTML='<img loading="lazy" src="'+asset(d.id)+'" alt=""><h3>'+d.name+'</h3><span>'+(Math.max(...prices)>low?'Mulai ':'')+money(low)+'</span><div><button class="btn red" aria-label="Racik '+d.name+'">Racik +</button></div>'
 article.querySelector('button').onclick=()=>customize(d)
 $('.grid').append(article)
}
const more=document.createElement('a')
more.href='/menu?v=20261229'
more.textContent='+ Tambah menu'
$('#summary').after(more)
function drawBag(){
  const lines=Object.entries(basket)
  $('#empty').hidden=lines.length>0
  form.hidden=!lines.length
  $('#items').replaceChildren()
  let sum=0
  for(const [code,n] of lines){
    const row=byCode(code)
    sum+=row.price*n
    const item=document.createElement('div')
    item.className='item'
    item.innerHTML=basketPhoto(row)+'<strong>'+row.kind+'<small>'+row.variant+'</small>'+(row.detail?'<small>'+row.detail+'</small>':'')+money(n*row.price)+'</strong>'
    if(row.note){
      const note=document.createElement('small')
      note.className='kitchen-note'
      note.textContent='Catatan · '+row.note
      item.querySelector('strong').append(note)
    }
    item.append(counter(n,0,99,row.kind+' '+row.variant,(value,btn)=>{
      if(value)basket[code]=value
      else delete basket[code]
      save()
      drawBag()
      const inputs=all('#items .qty')
      const next=inputs[Math.min(lines.findIndex(l=>l[0]===code),inputs.length-1)]
      if(next)next.querySelectorAll('button')[btn].focus({preventScroll:true})
      else $('#empty a').focus()
    }))
    const edit=document.createElement('button')
    edit.type='button'
    edit.className='mix-edit'
    edit.textContent='Ubah racikan'
    edit.onclick=async()=>{
      bagFromMenu=false
      await closeBag()
      customize(dishes.find(d=>d.id===row.group),code)
    }
    item.querySelector('strong').append(edit)
    $('#items').append(item)
  }
  const delivery=form.elements.service.value==='delivery'
  $('#address').hidden=!delivery
  form.elements.address.required=delivery
  $('#summary').textContent=(delivery?'Subtotal menu ':'Total ')+money(sum)
  $('#help').textContent=(delivery?'Ongkir ditentukan gerobak. ':'')+'Total QRIS akan ditambah kode unik Rp100–999. Periksa total akhir sebelum membayar.'
  $('#fail').textContent=''
  if(location.protocol==='file:'){
    $('#help').textContent+=' Buka situs lewat server untuk mengirim, atau salin dan bagikan pesanan ini.'
    $('#send').textContent='Salin Pesanan'
  }
}
const bagBody=bag.querySelector('.bag-body')
const bagHead=bag.querySelector('.bag-head')
let pull=null,bagFromMenu=false

function openBag(){
  if(bag.open)return
  bagFromMenu=mobileNav.matches&&pageClasses.contains('menu-open')
  $('#bagTitle').textContent='Keranjang'
  $('#success').hidden=true
  drawBag()
  if(bagFromMenu)header.querySelector('.open-cart').focus({preventScroll:true})
  bag.showModal()
  bagBody.scrollTop=0
  // Lay out the sheet offscreen, then start both motions in the same frame.
  bag.getBoundingClientRect()
  bag.classList.add('shown')
  if(bagFromMenu)closeNavigation({openingBag:true})
}
function resetPull(){
  pull=null
  bag.classList.remove('dragging')
  bag.style.removeProperty('--pull')
  bag.style.removeProperty('--shade')
  navPanel.classList.remove('bag-preview')
  navPanel.style.removeProperty('--reveal')
}
async function closeBag(destination){
  if(!bag.classList.contains('shown')||form.inert)return
  // An explicit link (Pilih Menu / Tambah menu) takes precedence over returning.
  const restoreMenu=bagFromMenu&&mobileNav.matches&&!destination
  if(restoreMenu){
    nav(true)
    pageClasses.add('bag-to-menu')
    if(pull?.progress){
      pageClasses.add('swipe-return')
      document.documentElement.style.setProperty('--return-time',Math.max(160,380*(1-pull.progress))+'ms')
    }
  }
  bag.classList.remove('shown')
  resetPull()
  if(!reduced.matches&&bag.getAnimations){
    const exit=bag.getAnimations().filter(a=>a.transitionProperty==='transform')
    await Promise.allSettled(exit.map(a=>a.finished))
  }
  bag.close()
  bagFromMenu=false
  pageClasses.remove('bag-to-menu','swipe-return')
  document.documentElement.style.removeProperty('--return-time')
  if(destination)location.assign(destination)
}
all('.open-cart').forEach(b=>b.onclick=openBag)
bindDialog(custom,()=>custom.close())
bindDialog(bag,closeBag)
$('#success button').onclick=()=>closeBag()
more.onclick=$('#empty a').onclick=event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
  event.preventDefault()
  closeBag(event.currentTarget.href)
}

// A drag on the handle always works. In the list, native scrolling gets priority.
function startPull(event,point){
  if(!mobileNav.matches||form.inert||!bag.classList.contains('shown')||
    event.target.closest('button,a,input,textarea,select,label')||
    !(bagHead.contains(event.target)||(bagBody.contains(event.target)&&bagBody.scrollTop<=0)))return
  const height=bag.offsetHeight
  pull={x:point.clientX,y:point.clientY,last:point.clientY,time:event.timeStamp,
    height,distance:0,speed:0,offset:Math.max(0,bag.getBoundingClientRect().bottom-innerHeight)}
}
function movePull(event,point){
  if(!pull)return
  const dy=point.clientY-pull.y
  if(!bag.classList.contains('dragging')){
    if(Math.hypot(point.clientX-pull.x,dy)<6)return
    if(dy<=Math.abs(point.clientX-pull.x)||!event.cancelable){pull=null;return}
    bag.classList.add('dragging')
  }
  if(event.cancelable)event.preventDefault()
  const elapsed=event.timeStamp-pull.time
  if(elapsed>0)pull.speed=(point.clientY-pull.last)/elapsed
  pull.last=point.clientY
  pull.time=event.timeStamp
  pull.distance=Math.max(0,dy)
  if(reduced.matches)return
  const offset=Math.min(pull.height,pull.offset+pull.distance)
  pull.progress=offset/pull.height
  bag.style.setProperty('--pull',offset+'px')
  bag.style.setProperty('--shade',String(1-(bagFromMenu?1:.85)*pull.progress))
  if(bagFromMenu){
    // Preview the menu without making it interactive until the swipe commits.
    if(pageClasses.contains('menu-closing'))nav(false)
    navPanel.classList.add('bag-preview')
    navPanel.style.setProperty('--reveal',String(pull.progress))
  }
}
function endPull(event){
  if(!pull)return
  const flick=pull.distance>32&&pull.speed>.55&&event.timeStamp-pull.time<90
  if(!form.inert&&(flick||pull.distance>Math.min(120,pull.height*.27)))closeBag()
  else resetPull()
}
bag.addEventListener('touchstart',event=>{
  if(event.touches.length===1)startPull(event,event.touches[0])
  else resetPull()
},{passive:true})
bag.addEventListener('touchmove',event=>movePull(event,event.touches[0]),{passive:false})
bag.addEventListener('touchend',endPull)
bag.addEventListener('touchcancel',resetPull)
// The handle also supports stylus and mouse drags in narrow windows.
bagHead.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch'||event.button!==0)return
  startPull(event,event)
  if(pull)bagHead.setPointerCapture(event.pointerId)
})
bagHead.addEventListener('pointermove',event=>{
  if(bagHead.hasPointerCapture(event.pointerId)&&event.pointerType!=='touch')movePull(event,event)
})
bagHead.addEventListener('pointerup',event=>{
  if(event.pointerType!=='touch')endPull(event)
})
bagHead.addEventListener('pointercancel',event=>{
  if(event.pointerType!=='touch')resetPull()
})
mobileNav.addEventListener('change',()=>{
  bagFromMenu=false
  resetPull()
})
form.elements.service.onchange=drawBag
form.oninput=()=>{ticket=null;$('#fail').textContent=''}
form.onsubmit=async e=>{
  e.preventDefault()
  if(!bag.classList.contains('shown')||form.inert)return
  const data=Object.fromEntries(new FormData(form))
  data.branch=selected
  data.items=basket
  const completeItems=Object.entries(data.items).every(([code,qty])=>{
    const row=byCode(code)
    return row&&row.kind&&row.variant&&row.detail&&Number.isInteger(qty)&&qty>0
  })
  if(!data.branch||!completeItems){
    $('#fail').textContent='Lengkapi gerobak dan keterangan setiap produk terlebih dahulu.'
    return
  }
  if(data.service==='pickup')data.address=''
  const shortage=basketShortage(basket)
  if(shortage){
    $('#fail').textContent='Stok '+shortage+' tidak cukup di '+branches[selected]+'. Ubah racikan, jumlah, atau gerobak.'
    return
  }
  if(data.service==='delivery'&&data.address.trim().length<5){
    $('#fail').textContent='Lengkapi alamat pengantaran.'
    form.elements.address.focus()
    return
  }
  const send=$('#send')
  if(location.protocol==='file:'){
    const summary=[branches[selected],data.name+' • '+data.phone,data.address?'Diantar ke '+data.address:'Ambil sendiri',...Object.entries(basket).map(([code,n])=>{
      const row=byCode(code)
      return n+' × '+row.kind+' '+row.variant+(row.detail?' ('+row.detail+')':'')+(row.note?' — '+row.note:'')
    }),$('#summary').textContent,data.note].join('\n')
    const target=orderWhatsApp(data)
    try{await navigator.clipboard.writeText(summary)}catch{await syababUI.copy('Salin pesanan',summary)}
    window.open(target,'_blank','noopener,noreferrer')||location.assign(target)
    $('#fail').textContent='Ringkasan disalin dan WhatsApp gerobak dibuka untuk dikonfirmasi.'
    return
  }
  ticket ||= crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(18)), b=>b.toString(16).padStart(2,'0')).join('')
  data.id=ticket
  const original=send.textContent
  send.textContent='Mengirim…'
  form.inert=true
  bag.querySelector('.close').disabled=true
  const keepOpen=e=>e.stopImmediatePropagation()
  bag.addEventListener('click',keepOpen,true)
  try{
    const response=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(12000)})
    const result=await response.json()
    if(!response.ok){$('#fail').textContent=result.error||'Pesanan belum tersimpan.';return}
    if(result.key){
      try{
        const recent=JSON.parse(localStorage.getItem('syabab.receipts')||'[]')
        recent.unshift({number:result.number,key:result.key})
        localStorage.setItem('syabab.receipts',JSON.stringify(recent.slice(0,8)))
      }catch{}
      basket={}
      save()
      form.reset()
      location.assign('/bayar#'+result.key)
      return
    }
    $('#bagTitle').textContent=result.preview?'Simulasi selesai':'Pesanan tercatat'
    $('#success h3').textContent=result.number
    const detail=branches[selected]+' • '+money(result.total)+(data.service==='delivery'?' di luar ongkir':'')
    $('#success p').textContent=detail+(result.preview?'. Pesanan uji tidak disimpan atau dikirim ke gerobak.':'. Simpan nomor pesanan ini. '+(result.local?'Ini uji coba lokal. Pesanan belum diteruskan ke gerobak.':'Tunggu konfirmasi gerobak.'))
    if(!result.preview){
      const target=orderWhatsApp(data,result)
      location.assign(target)
    }
    $('#success').hidden=false
    basket={}
    form.reset()
    save()
    form.hidden=true
    bagBody.scrollTop=0
    $('#success button').focus()
  }catch(err){
    $('#fail').textContent='Belum ada konfirmasi. Periksa data dan koneksi, lalu coba lagi.'
  }finally{
    bag.removeEventListener('click',keepOpen,true)
    bag.querySelector('.close').disabled=false
    form.inert=false
    send.textContent=original
  }
}

const wifiPreview=/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname)
if(wifiPreview)$('#localNotice').textContent='Pratinjau Wi-Fi. Gunakan data uji. Pesanan hanya tersimpan sementara di laptop.'
const publicPreview=location.hostname.endsWith('.ts.net')||(['127.0.0.1','localhost'].includes(location.hostname)&&location.port==='1954')
if(publicPreview){
  $('#localNotice').textContent='Pratinjau publik. Gunakan data uji. Pesanan tidak disimpan atau dikirim ke gerobak.'
  $('#send').firstChild.textContent='Coba Pesan '
}
if(publicPreview||wifiPreview||['127.0.0.1','localhost'].includes(location.hostname))$('#localNotice').hidden=false
const liveSite=cloudflarePages||location.hostname.endsWith('kebabsyabab.my.id')
if(liveSite||['localhost','127.0.0.1'].includes(location.hostname)){
  function openingText(c){
    if(!c.opening)return c.opened?'Jam buka belum tercatat':c.opens?'Jadwal buka '+c.opens+' WIB':'Belum buka hari ini'
    const at=new Date((c.opening.at+25200)*1000)
    return (c.opening.today?'Buka hari ini ':'Buka sejak '+at.toLocaleDateString('id-ID',{timeZone:'UTC',day:'numeric',month:'short'})+' · ')+at.toISOString().slice(11,16)+' WIB'
  }
  function renderOpening(c){
    const host=$('#opening-list')
    if(!host)return
    let card=host.querySelector('[data-id="'+c.branch+'"]')
    if(!card){
      card=document.createElement('button')
      card.type='button'
      card.dataset.id=c.branch
      card.onclick=()=>{
        selected=c.branch
        save()
        toast(branches[selected]+' dipilih')
      }
      host.append(card)
    }
    card.disabled=!c.opened
    card.setAttribute('aria-pressed',String(c.branch===selected))
    const stamp=JSON.stringify(c)
    if(stamp===card.dataset.snapshot)return
    card.dataset.snapshot=stamp
    const stock=c.opening?.products
    const products=dishes.filter(d=>stock?.[d.id])
    card.innerHTML='<span class="branch-name"><b>'+branches[c.branch]+'</b><strong>'+(c.opened?'Buka':'Tutup')+'</strong></span><span class="open-hour"></span><span class="first-products"></span>'
    card.querySelector('.open-hour').textContent=openingText(c)
    const list=card.querySelector('.first-products')
    if(!stock||!products.length){
      list.textContent=stock?'Belum ada menu dengan stok awal.':c.opened?'Menunggu catatan stok awal.':''
    }else{
      list.innerHTML='<small>Menu dengan stok tersedia</small>'+products.map(d=>'<span><img src="'+asset(d.id)+'" alt="">'+d.name+'</span>').join('')
    }
  }
  async function showAvailability(){
    if(document.hidden)return
    try{
      const response=await fetch('/api/branches')
      if(!response.ok)return
      for(const status of await response.json()){
        const {branch,opened}=status
        branches[branch]=status.name||branches[branch]||branch
        if(status.phone)branchWhatsApp[branch]=status.phone
        registerBranch(branch,branches[branch])
        branchInventory.set(branch,status)
        const option=Array.from($('#branch').options).find(o=>o.value===branch)
        if(!option||!Object.hasOwn(branches,branch))continue
        renderOpening(status)
        const label=branches[branch]+(opened?' · Buka':' · Tutup')
        option.textContent=label+(opened&&status.opening?' · '+openingText(status).split(' ').slice(-2).join(' '):'')
        option.disabled=!opened
        const button=all('#branches button').find(b=>b.dataset.id===branch)
        if(button){
          button.querySelector('strong').textContent=label
          button.disabled=!opened
          let clock=button.querySelector('small')
          if(!clock){clock=document.createElement('small');button.querySelector('strong').append(clock)}
          clock.textContent=openingText(status)
        }
      }
      menuAvailability()
    }catch{}
  }
  showAvailability()
  setInterval(showAvailability,20000)
  document.addEventListener('visibilitychange',showAvailability)
}
if(liveSite){
  $('#localNotice').textContent='Pesanan dibuat setelah pembayaran QRIS dikonfirmasi.'
  $('#send').firstChild.textContent='Kirim permintaan '
  try{
    const latest=JSON.parse(localStorage.getItem('syabab.receipts')||'[]')[0]
    if(/^[0-9a-f]{64}$/.test(latest?.key)){
      const link=document.createElement('a')
      link.href='/bayar#'+latest.key
      link.textContent='Lihat status pesanan terakhir ↗'
      link.style.cssText='display:block;padding:12px 0;text-align:center;font-weight:650;text-decoration:underline'
      form.before(link)
    }
  }catch{}
  $('#localNotice').hidden=false
}

const contact=$('#contact-form')
if(contact){
  const switches=all('[data-place]')
  const requestPin=$('.map-note a')
  const showPlace=button=>{
    const panel=document.getElementById(button.getAttribute('aria-controls'))
    const frame=panel.querySelector('iframe')
    if(frame.dataset.src){
      frame.addEventListener('load',()=>frame.classList.add('loaded'),{once:true})
      frame.src=frame.dataset.src
      delete frame.dataset.src
    }
    for(const choice of switches){
      choice.setAttribute('aria-pressed',String(choice===button))
      document.getElementById(choice.getAttribute('aria-controls')).inert=choice!==button
    }
    const name=branches[button.dataset.place]
    requestPin.href='https://wa.me/6285358760123?text='+encodeURIComponent('Halo Kebab Syabab! Boleh minta pin lokasi '+name+'?')
  }
  switches.forEach(button=>button.addEventListener('click',()=>showPlace(button)))
  const preferred=switches.find(button=>button.dataset.place===selected)
  showPlace(preferred||switches[0])
  const note=$('#message-note'),status=contact.querySelector('[role=status]')
  const send=contact.querySelector('button')
  for(const [id,name] of Object.entries(branches))contact.elements.branch.add(new Option(name,id))
  if(location.protocol==='file:'){
    send.disabled=true
    note.textContent='Buka situs melalui server untuk mengirim pesan.'
  }else if(publicPreview){
    note.textContent='Pratinjau publik. Gunakan data uji. Pesan tidak disimpan atau dikirim ke gerobak.'
    send.firstChild.textContent='Coba Formulir '
  }else if(!$('#localNotice').hidden){
    note.textContent=wifiPreview?'Pratinjau Wi-Fi. Gunakan data uji. Pesan hanya tersimpan sementara di laptop.':'Mode uji coba. Pesan hanya disimpan di server lokal.'
    send.firstChild.textContent='Simpan Pesan '
  }
  contact.addEventListener('input',()=>{status.textContent=''})
  contact.onsubmit=async event=>{
    event.preventDefault()
    if(send.disabled)return
    const data=Object.fromEntries(new FormData(contact))
    if(!data.message.trim()){
      status.textContent='Tulis pesanmu terlebih dahulu.'
      contact.elements.message.focus()
      return
    }
    send.disabled=true
    contact.inert=true
    status.textContent=publicPreview?'Memeriksa pesan…':'Menyimpan pesan…'
    try{
      const response=await fetch(contact.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
      if(!response.ok)throw Error()
      const result=await response.json()
      status.textContent=result.preview?'Simulasi selesai. Pesan tidak disimpan atau dikirim ke gerobak.':result.local?'Pesan tersimpan di server lokal.':'Terima kasih! Pesanmu sudah kami terima.'
      contact.reset()
    }catch{
      status.textContent='Pesan belum tersimpan. Periksa isian dan koneksi, lalu coba lagi.'
    }finally{
      contact.inert=false
      send.disabled=false
    }
  }
}
