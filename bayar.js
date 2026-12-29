'use strict'
const $=id=>document.getElementById(id)
const money=n=>'Rp'+n.toLocaleString('id-ID')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const outlets={aphen:['Alphen','6282247878070'],'kuta-padang':['Kuta Padang','6285191156592']}
const photos={'Kebab':'kebab-syabab','Burger':'burger-abon','Omelet':'omelet','Roti Bandung':'bandung-panggang','Roti Biasa':'biasa-panggang','Roti Bulat':'bulat-wijen'}
let recent=[]
try{recent=JSON.parse(localStorage.getItem('syabab.receipts')||'[]').filter(o=>/^[0-9a-f]{64}$/.test(o.key)&&/^KS-\d+$/.test(o.number))}catch{recent=[]}
const requested=new URLSearchParams(location.search).get('ks')
let preferred=recent.find(r=>r.number==='KS-'+requested)?.key
if(requested&&!preferred&&/^\d+$/.test(requested))try{preferred=localStorage.getItem('ks-order-'+requested)}catch{}
const key=location.hash.slice(1)||(requested?preferred:recent[0]?.key)||''
let order,busy=false,version=0
addEventListener('hashchange',()=>location.reload())
// Read from the supplied merchant image. Keep all merchant and routing fields intact.
const merchant="00020101021126610014COM.GO-JEK.WWW01189360091438172604950210G8172604950303UMI51440014ID.CO.QRIS.WWW0215ID10266141467480303UMI5204899953033605802ID5925Paham Digital Agency, Dig6013JAKARTA PUSAT61051011062070703A0163049C0D"
function checksum(s){
 let crc=65535
 for(const c of s){
  crc^=c.charCodeAt(0)<<8
  for(let i=0;i<8;i++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&65535
 }
 return crc.toString(16).toUpperCase().padStart(4,'0')
}
function showQR(amount,id){
 const original=merchant.slice(0,-4)
 if(checksum(original)!==merchant.slice(-4)||!Number.isSafeInteger(amount)||amount<=0)throw Error('QRIS tidak valid.')
 const value=String(amount)
 const data=original.replace(/^000201010211/,'000201010212').replace('53033605802ID','530336054'+String(value.length).padStart(2,'0')+value+'5802ID')
 if(data.length!==original.length+4+value.length)throw Error('Periksa QRIS.')
 const qr=qrcode(0,'M')
 qr.addData(data+checksum(data))
 qr.make()
 const canvas=document.createElement('canvas'),n=qr.getModuleCount()
 canvas.width=canvas.height=(n+8)*12
 const g=canvas.getContext('2d')
 g.fillStyle='#fff'
 g.fillRect(0,0,canvas.width,canvas.height)
 g.fillStyle='#000'
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))g.fillRect((x+4)*12,(y+4)*12,12,12)
 $('qr').src=canvas.toDataURL('image/png')
 $('save-qr').download='QRIS-KS-'+id+'-'+amount+'.png'
 $('save-qr').href=$('qr').src
}
const supportsPush='Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window
const subscriptionFlag='ks-alerts-'+key.slice(-14)
let enabled=false,noticeTimer
try{enabled=supportsPush&&Notification.permission==='granted'&&localStorage.getItem(subscriptionFlag)==='on'}catch{}
if(supportsPush){
 navigator.serviceWorker.addEventListener('message',e=>{
  if(e.data==='paid'||e.data?.type==='update'&&(!e.data.id||e.data.id===order?.id))sync()
 })
 navigator.serviceWorker.register('/bayar-sw.js',{scope:'/bayar',updateViaCache:'none'}).catch(()=>{})
}
function controls(){
 const button=$('enable-push'),speaker=$('ring')
 if(!speaker)return
 speaker.setAttribute('aria-pressed',String(ringer))
 speaker.textContent=ringer?'Bunyi aktif':'Bunyi mati'
 speaker.onclick=()=>{
  ringer=!ringer
  if(ringer){startAudio();setTimeout(()=>ring('Baru'),100)}
  try{localStorage.setItem('ks-ring',ringer?'on':'off')}catch{}
  controls()
 }
 button.setAttribute('aria-pressed',String(enabled))
 button.querySelector('span').textContent=enabled?'Notifikasi aktif':'Aktifkan notifikasi'
 button.onclick=notifyMe
}
async function notifyMe(){
 const button=$('enable-push'),label=$('push-message')
 button.disabled=true
 try{
  if(!supportsPush||Notification.permission==='denied'||await Notification.requestPermission()!=='granted')throw Error()
  const post=async (endpoint,remove=false)=>{
   const r=await fetch('/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,op:'notify',endpoint,remove})})
   if(!r.ok)throw Error()
   return r.json()
  }
  const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(reject,8000))])
  const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:(await post()).key})
  await post(sub.endpoint,enabled)
  enabled=!enabled
  try{
   if(enabled){
    localStorage.setItem(subscriptionFlag,'on')
    localStorage.setItem('ks-order-'+order.id,key)
   }else localStorage.removeItem(subscriptionFlag)
  }catch{}
  label.textContent=enabled?'Pembaruan akan dikirim ke perangkat ini.':'Notifikasi perangkat dinonaktifkan.'
 }catch{
  label.textContent=/iPhone|iPad/.test(navigator.userAgent)?'Tambahkan halaman ini ke Layar Utama, buka dari sana, lalu izinkan notifikasi.':'Izinkan notifikasi di pengaturan browser. Status tetap diperbarui di halaman ini.'
 }finally{button.disabled=false;controls()}
}
function announce(o){
 const stage=phase(o),[title,desc]=stages[stage]
 const pop=$('paid-pop')
 clearTimeout(noticeTimer)
 pop.hidden=true
 pop.querySelectorAll('i').forEach(n=>n.remove())
 pop.querySelector('b').textContent=stage==='Dibuat'?'Pembayaran berhasil!':title
 $('paid-detail').textContent='KS-'+o.id+' · '+(stage==='Dibuat'?money(bill(o))+' · Pesanan sedang dibuat':desc)
 void pop.offsetHeight
 pop.hidden=false
 ring(stage)
 if(['Dibuat','Sampai','Selesai','Siap diambil'].includes(stage)&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
  for(let i=0;i<20;i++){
   const dot=document.createElement('i')
   const a=i*Math.PI/10
   pop.append(dot)
   dot.style.background=['#ffc422','#db4531','#078658'][i%3]
   dot.animate([{transform:'translate(0,0)',opacity:1},{transform:'translate('+Math.cos(a)*112+'px,'+(Math.sin(a)*76+25)+'px) rotate(240deg)',opacity:0}],{duration:860,delay:100+i*6,easing:'ease-out',fill:'both'}).onfinish=()=>dot.remove()
  }
 }
 noticeTimer=setTimeout(()=>{pop.hidden=true},4700)
}
const bill=o=>o.total+o.fee+(o.pay_code||0)
let upload=''

function thankYou(o,branch){
 const stars=[1,2,3,4,5].map(n=>'<label><input type="radio" name="rating" value="'+n+'" aria-label="'+n+' bintang" required><span aria-hidden="true">★</span></label>').join('')
 const body=o.rating?'<div class="my-stars" aria-label="'+o.rating+' bintang">'+'★'.repeat(o.rating)+'☆'.repeat(5-o.rating)+'</div><p>Ulasan sudah diterima tim '+branch+'.</p>'+(o.comment?'<blockquote>'+esc(o.comment)+'</blockquote>':''):
  '<form id="review"><fieldset><legend>Bagaimana pesananmu dari '+branch+'?</legend><div class="stars">'+stars+'</div></fieldset><p id="feeling" aria-live="polite">Pilih 1–5 bintang</p><label for="comment">Ceritakan pengalamanmu <small>(opsional)</small></label><textarea id="comment" maxlength="600" rows="3" placeholder="Misalnya, rasa makanan atau pelayanan…"></textarea><button type="submit" disabled>Kirim ulasan</button><p role="alert" id="review-error"></p></form>'
 return '<div class="box gratitude"><div class="medal" aria-hidden="true">♥</div><h2>Terima kasih!</h2>'+body+'</div>'
}
function rateOrder(){
 const form=$('review')
 if(!form)return
 const stars=form.querySelector('.stars')
 const paint=n=>stars.querySelectorAll('label').forEach((l,i)=>l.classList.toggle('gold',i<n))
 form.onchange=()=>{
  const n=Number(form.elements.rating.value)
  paint(n)
  $('feeling').textContent=['Pilih 1–5 bintang','Sangat kurang','Kurang','Cukup','Puas','Sangat puas'][n]
  form.querySelector('button').disabled=!n
 }
 stars.onpointerover=e=>{const l=e.target.closest('label');if(l&&e.pointerType==='mouse')paint(+l.firstChild.value)}
 stars.onpointerleave=()=>paint(+form.elements.rating.value)
 form.onsubmit=async e=>{
  e.preventDefault()
  const btn=form.querySelector('button')
  btn.disabled=true
  btn.textContent='Mengirim…'
  try{
   const r=await fetch('/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,op:'review',rating:Number(form.elements.rating.value),comment:$('comment').value.trim()}),signal:AbortSignal.timeout(12000)})
   const next=await r.json()
   if(!r.ok)throw Error(next.error)
   order=next
   render(order)
   document.querySelector('.gratitude').scrollIntoView({block:'nearest'})
  }catch(err){
   $('review-error').textContent=err.message||'Ulasan gagal dikirim. Coba lagi.'
   btn.disabled=false;btn.textContent='Kirim ulasan'
  }
 }
}
function render(o){
 upload=""
 const delivery=o.service==='delivery',done=o.state==='Selesai',cancel=o.state==='Batal'
 const steps=['Baru','Diterima','Dibuat',...(delivery?['Diantar','Sampai']:['Siap diambil']),'Selesai']
 const stage=phase(o),[title,description]=stages[stage]
 const canReceive=o.paid&&!o.received&&o.state===(delivery?'Sampai':'Siap diambil')
 const labels={Baru:'Permintaan masuk',Diterima:'Diterima gerobak',Dibuat:'Sedang dibuat',Diantar:'Diantar',Sampai:'Sampai di tujuan',Selesai:'Diterima pelanggan'}
 const i=steps.indexOf(o.state)
 const [branch,phone]=outlets[o.branch]
 const total=bill(o)
 const ready=o.fee!==null
 const chat=text=>'https://wa.me/'+phone+'?text='+encodeURIComponent('Halo Gerobak '+branch+', pesanan KS-'+o.id+'. '+text)
 const wa=(text,label)=>'<a class="btn" target="_blank" rel="noopener noreferrer" href="'+chat(text)+'">'+label+' ↗</a>'
 const items=JSON.parse(o.items)
 const rows=items.map(item=>{
  const pic=photos[Object.keys(photos).find(k=>item.name.startsWith(k))]||'icon'
  return `<div class="product"><img alt="" src="/assets/${pic}.webp"><div><b>${item.n} × ${esc(item.name)}</b><small>${esc(item.detail)}</small>${item.note?'<small>'+esc(item.note)+'</small>':''}</div><b>${money(item.n*item.price)}</b></div>`
 }).join('')
 let payment=''
 if(!cancel){
  if(o.paid)payment='<p class="hint ok">Lunas · Pembayaran QRIS dikonfirmasi</p>'
  else if(!ready||o.state==='Baru')payment='<p class="hint">'+(delivery?'Gerobak akan mengecek ongkir terlebih dahulu.':'Menunggu gerobak menerima permintaan.')+' QRIS akan tampil otomatis setelah total dikonfirmasi.</p>'
  else if(o.reported===1)payment='<div class="hint">Bukti sudah dikirim. Tunggu gerobak memeriksa dana masuk. Jangan bayar dua kali.</div>'
  else payment=`<div class="pay-box">
   ${o.reported===2?'<p class="hint">Bukti belum bisa diverifikasi. Unggah ulang bukti yang jelas atau hubungi gerobak. Jangan membayar ulang.</p>':''}
   <h3>Bayar dengan QRIS</h3>
   <p class="merchant">Paham Digital Agency, Digital &amp; Kreatif</p>
   <img id="qr" alt="QRIS KS-${o.id} senilai ${money(total)}">
   <small id="scan-tip">Pindai QR dan cek nama penerima serta nominal sebelum membayar.</small>
   <div class="tools"><a id="save-qr">Unduh QRIS ↓</a><button id="copy">Salin nominal</button></div>
   <details id="fallback"><summary>QR tidak terbaca?</summary>
    <p>Gunakan QRIS asli ini dan masukkan <b>${money(total)}</b> secara manual. Jika sudah membayar, cukup kirim bukti.</p>
    <div class="qr-window"><img src="/assets/qris-paham.jpg" alt="QRIS tanpa nominal"></div>
    <a href="/assets/qris-paham.jpg" download="QRIS-Paham.jpg">Unduh QRIS asli ↓</a>
   </details>
   <div class="upload">
    <label for="proof"><b>Unggah bukti pembayaran</b></label>
    <small>JPG, PNG, WebP hingga 12 MB atau PDF hingga 1 MB. Tampilkan nominal dan nomor transaksi. Tutupi informasi pribadi lainnya.</small>
    <label class="pick"><input id="proof" type="file" accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 16v4h14v-4M12 15V3m-5 5 5-5 5 5"/></svg> Pilih gambar atau PDF</label>
    <img id="preview" alt="Pratinjau bukti" hidden>
    <p id="file-name"></p>
    <p id="problem" role="alert"></p>
    <button id="submit-proof" data-op="report" disabled>Kirim bukti</button>
   </div></div>`
 }
 const heroPic=photos[Object.keys(photos).find(k=>items[0]?.name.startsWith(k))]||'kebab-syabab'
 const art=scene(stage,heroPic)
 document.title=title+' · KS-'+o.id
 $('number').textContent='KS-'+o.id
 $('order-view').innerHTML=`<div class="grid"><div>
  ${done&&o.received?thankYou(o,branch):''}
  <div class="box hero ${art.startsWith('<svg')?'art':''} ${canReceive||done?'arrived':''}" data-stage="${stage}">${art}<p>Gerobak ${branch} · ${delivery?'Antar':'Ambil sendiri'}</p><b>${title}</b><p>${description}</p></div>
  ${canReceive?'<button data-op="receive">Konfirmasi pesanan diterima</button>':''}
  ${cancel||done?'':`<div class="prefs"><button id="enable-push"><svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 17h18l-2-4V9a7 7 0 0 0-14 0v4zM10 20q2 3 4 0"/></svg><span>Aktifkan notifikasi</span></button><button id="ring"></button><small id="push-message" role="status"></small></div>`}
  ${cancel?'':`<div class="box journey"><h2>Perjalanan pesanan</h2><ol>${steps.map((s,j)=>`<li class="${j<=i?'active':''}" ${j===i&&!done?'aria-current="step"':''}><i>${j<=i?'✓':j+1}</i>${labels[s]||s}</li>`).join('')}</ol></div>`}
 </div><div><div class="box bill"><h2>Rincian pesanan</h2>${rows}
  <div class="row">Harga produk <b>${money(o.total)}</b></div>
  ${delivery?'<div class="row">Ongkir <b>'+(ready?money(o.fee):'Menunggu gerobak')+'</b></div>':''}
  ${o.pay_code&&!cancel?'<div class="row">Kode unik <b>+'+money(o.pay_code)+'</b></div>':''}
  ${ready&&!cancel&&o.state!=='Baru'?'<div class="row total">Total bayar <b>'+money(total).replace(/(\d{3})$/,'<mark>$1</mark>')+'</b></div>':''}
  ${payment.includes('pay-box')?'</div><div class="box payment">':''}
  ${payment}
  ${wa('Saya ingin menanyakan pesanan saya.','Hubungi gerobak')}
 </div></div></div>`
 controls()
 rateOrder()
 if($('proof')){
  const grid=$('order-view').firstElementChild
  grid.classList.add('checkout')
  grid.querySelector('.hero').after(grid.querySelector('.bill'))
  $('proof').onchange=prepareProof
  try{showQR(total,o.id)}catch{
   $('qr').hidden=$('save-qr').hidden=true
   $('scan-tip').textContent='Pakai QRIS asli di bawah ini.'
   $('fallback').open=true
  }
  $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText(String(total));syababUI.toast({type:'success',message:'Nominal disalin.'})}
   catch{await syababUI.copy('Salin nominal',String(total))}
  }
 }
 $('recent').innerHTML=recent.filter(r=>r.key!==key).map(r=>'<a href="/bayar#'+r.key+'">'+r.number+'</a>').join('')
}
async function prepareProof(){
 const input=$('proof'),preview=$('preview'),send=$('submit-proof'),problem=$('problem')
 upload=''
 $('file-name').textContent=''
 send.disabled=true
 preview.hidden=true
 preview.removeAttribute('src')
 problem.textContent=''
 const file=input.files[0]
 if(!file)return
 if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
  if(file.size>1000000){problem.textContent='Ukuran PDF maksimal 1 MB.';return}
  input.disabled=true
  try{
   if(!(await file.slice(0,5).text()).startsWith('%PDF-'))throw Error()
   const reader=new FileReader()
   const data=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)})
   if(!input.isConnected)return
   upload='data:application/pdf;base64,'+data.split(',')[1]
   $('file-name').textContent='PDF · '+file.name+' · '+Math.ceil(file.size/1000)+' KB'
   send.disabled=false
  }catch{problem.textContent='PDF tidak dapat dibaca.'}
  finally{input.disabled=false}
  return
 }
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12582912){
  problem.textContent='Pilih JPG, PNG, atau WebP hingga 12 MB.'
  return
 }
 input.disabled=true
 const url=URL.createObjectURL(file)
 try{
  const image=new Image()
  image.src=url
  await image.decode()
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,1600/Math.max(image.width,image.height))
  canvas.width=Math.round(image.width*scale)
  canvas.height=Math.round(image.height*scale)
  const g=canvas.getContext('2d')
  g.fillStyle='#fff'
  g.fillRect(0,0,canvas.width,canvas.height)
  g.drawImage(image,0,0,canvas.width,canvas.height)
  let jpg=canvas.toDataURL('image/jpeg',.86)
  if(jpg.length>=1400000)jpg=canvas.toDataURL('image/jpeg',.62)
  if(jpg.length>=1400000)throw Error()
  if(!input.isConnected)return
  upload=jpg
  preview.src=jpg
  preview.hidden=false
  send.disabled=false
 }catch{problem.textContent='Gambar tidak terbaca atau terlalu besar. Coba tangkapan layar lain.'}
 finally{URL.revokeObjectURL(url);input.disabled=false}
}
async function sync(op,proof){
 if(busy && (!op || busy!=='poll'))return
 if(!key){$('order-view').textContent=requested?'Buka tautan asli pesanan dari perangkat yang digunakan saat memesan.':'Buka tautan pembayaran setelah membuat pesanan.';return}
 const current=++version
 busy=op||'poll'
 try{
  const r=await fetch('/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,op,proof,amount:order&&bill(order)}),signal:AbortSignal.timeout(12000)})
  const next=await r.json()
  if(current!==version)return
  if(!r.ok)throw Error(next.error)
  $('message').textContent=''
  if(JSON.stringify(order)!==JSON.stringify(next)){
   const y=scrollY
   render(next)
   if(order&&phase(next)!==phase(order)){
    announce(next)
    if(next.paid||next.state==='Batal'||next.reported===1)scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
   }else if(order)scrollTo(0,y)
   order=next
  }
 }catch(e){
  if(current!==version)return
  if(!order)$('order-view').textContent=''
  if(op&&$('problem'))$('problem').textContent=e.message
  $('message').textContent=e.message||'Periksa koneksi internet.'
 }finally{if(current===version)busy=false}
}
$('order-view').onclick=async e=>{
 const btn=e.target.closest('button')
 if(!btn||(busy&&busy!=='poll'))return
 const op=btn.dataset.op
 if(op==='receive'){
  if(await syababUI.confirm({type:'warning',title:'Konfirmasi penerimaan',message:'Pesanan sudah benar-benar kamu terima?',confirmText:'Ya, sudah diterima',cancelText:'Belum'}))sync(op)
 }else if(op==='report'&&upload){
  btn.disabled=true
  btn.textContent='Mengirim bukti…'
  sync(op,upload).finally(()=>{btn.disabled=false;btn.textContent='Kirim bukti'})
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!order?.received)sync()})
setInterval(()=>{if(!document.hidden&&!['Selesai','Batal'].includes(order?.state))sync()},3000)
sync()
