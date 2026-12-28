'use strict'
const $=id=>document.getElementById(id)
const money=n=>'Rp'+n.toLocaleString('id-ID')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const outlets={aphen:['Alphen','6282247878070'],'kuta-padang':['Kuta Padang','6285191156592']}
const photos={'Kebab':'kebab-syabab','Burger':'burger-abon','Omelet':'omelet','Roti Bandung':'bandung-panggang','Roti Biasa':'biasa-panggang','Roti Bulat':'bulat-wijen'}
let recent=[]
try{recent=JSON.parse(localStorage.getItem('syabab.receipts')||'[]').filter(o=>/^[0-9a-f]{64}$/.test(o.key)&&/^KS-\d+$/.test(o.number))}catch{recent=[]}
const key=location.hash.slice(1)||recent[0]?.key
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
if(supportsPush)navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='paid')sync()})
async function notifyMe(){
 const button=$('enable-push')
 button.disabled=true
 try{
  if(await Notification.requestPermission()!=='granted')throw Error()
  const post=async endpoint=>{
   const r=await fetch('/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,op:'notify',endpoint})})
   if(!r.ok)throw Error()
   return r.json()
  }
  await navigator.serviceWorker.register('/bayar-sw.js',{scope:'/bayar'})
  const reg=await navigator.serviceWorker.ready
  const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:(await post()).key})
  await post(sub.endpoint)
  button.textContent='Notifikasi pembayaran aktif ✓'
  try{localStorage.setItem('alert-KS-'+order.id,'1')}catch{}
 }catch{
  button.textContent='Notifikasi tidak tersedia. Pantau halaman ini.'
  button.disabled=false
  sync()
 }
}
function succeeded(o){
 const pop=$('paid-pop')
 $('paid-detail').textContent='KS-'+o.id+' · '+money(bill(o))+' · '+(o.state==='Dibuat'?'Pesanan sedang dibuat':o.state)
 pop.hidden=false
 document.title='Pembayaran berhasil • KS-'+o.id
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
  for(let i=0;i<20;i++){
   const dot=document.createElement('i')
   const a=i*Math.PI/10
   pop.append(dot)
   dot.style.background=['#ffc422','#db4531','#078658'][i%3]
   dot.animate([{transform:'translate(0,0)',opacity:1},{transform:'translate('+Math.cos(a)*112+'px,'+(Math.sin(a)*76+25)+'px) rotate(240deg)',opacity:0}],{duration:860,delay:100+i*6,easing:'ease-out',fill:'both'}).onfinish=()=>dot.remove()
  }
 }
 setTimeout(()=>{pop.hidden=true},4700)
}
const bill=o=>o.total+o.fee+(o.pay_code||0)
let upload=''

function render(o){
 upload=""
 const delivery=o.service==='delivery',done=o.state==='Selesai',cancel=o.state==='Batal'
 const steps=['Baru','Diterima','Dibuat',delivery?'Diantar':'Siap diambil','Selesai']
 const i=steps.indexOf(o.state)
 const [branch,phone]=outlets[o.branch]
 const total=bill(o)
 const ready=o.fee!==null
 const chat=text=>'https://wa.me/'+phone+'?text='+encodeURIComponent('Halo Gerobak '+branch+', pesanan KS-'+o.id+'. '+text)
 const wa=(text,label)=>'<a class="btn" target="_blank" rel="noopener noreferrer" href="'+chat(text)+'">'+label+' ↗</a>'
 const rows=JSON.parse(o.items).map(item=>{
  const pic=photos[Object.keys(photos).find(k=>item.name.startsWith(k))]||'icon'
  return `<div class="product"><img alt="" src="/assets/${pic}.webp"><div><b>${item.n} × ${esc(item.name)}</b><small>${esc(item.detail)}</small>${item.note?'<small>'+esc(item.note)+'</small>':''}</div><b>${money(item.n*item.price)}</b></div>`
 }).join('')
 let payment=''
 if(!cancel){
  if(o.paid)payment='<p class="hint ok">Lunas · Pembayaran QRIS dikonfirmasi</p>'
  else if(!ready||o.state==='Baru')payment='<p class="hint">'+(delivery?'Gerobak akan mengecek ongkir terlebih dahulu.':'Menunggu gerobak menerima permintaan.')+' QRIS akan tampil otomatis setelah total dikonfirmasi.</p>'
  else if(o.reported===1)payment='<div class="hint">Bukti sudah dikirim. Tunggu gerobak memeriksa dana masuk. Jangan bayar dua kali.'+(supportsPush?'<button id="enable-push">Aktifkan notifikasi pembayaran</button>':'')+'</div>'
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
 $('number').textContent='KS-'+o.id
 $('order-view').innerHTML=`<div class="grid"><div>
  <div class="box hero"><img src="/assets/kebab-syabab.webp" alt=""><p>Gerobak ${branch} · ${delivery?'Antar':'Ambil sendiri'}</p><b>${cancel?'Pesanan dibatalkan':o.received?'Sudah diterima':o.state==='Dibuat'?'Sedang dibuat':o.state==='Baru'?'Permintaan masuk':o.state==='Diterima'?(o.paid?'Lunas':!ready?'Cek ongkir':o.reported===1?'Verifikasi pembayaran':'Menunggu pembayaran'):o.state}</b><p>${cancel?'Hubungi gerobak jika ada pertanyaan.':done?'Terima kasih sudah memesan!':'Status diperbarui otomatis.'}</p></div>
  ${cancel?'':`<div class="box journey"><h2>Perjalanan pesanan</h2><ol>${steps.map((s,j)=>`<li class="${j<=i||j===4&&o.received?'active':''}"><i>${j<=i||j===4&&o.received?'✓':j+1}</i>${['Permintaan masuk','Diterima gerobak','Sedang dibuat',steps[3],'Diterima pelanggan'][j]}</li>`).join('')}</ol>
  ${i===3&&!o.received?'<button data-op="receive">Saya sudah menerima pesanan</button>':''}</div>`}
 </div><div><div class="box bill"><h2>Rincian pesanan</h2>${rows}
  <div class="row">Harga produk <b>${money(o.total)}</b></div>
  ${delivery?'<div class="row">Ongkir <b>'+(ready?money(o.fee):'Menunggu gerobak')+'</b></div>':''}
  ${o.pay_code&&!cancel?'<div class="row">Kode unik <b>+'+money(o.pay_code)+'</b></div>':''}
  ${ready&&!cancel&&o.state!=='Baru'?'<div class="row total">Total bayar <b>'+money(total).replace(/(\d{3})$/,'<mark>$1</mark>')+'</b></div>':''}
  ${payment.includes('pay-box')?'</div><div class="box payment">':''}
  ${payment}
  ${wa('Saya ingin menanyakan pesanan saya.','Hubungi gerobak')}
 </div></div></div>`
 if($('enable-push')){
  $('enable-push').onclick=notifyMe
  try{if(localStorage.getItem('alert-KS-'+o.id)&&Notification.permission==='granted')$('enable-push').textContent='Notifikasi pembayaran aktif ✓'}catch{}
 }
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
   try{await navigator.clipboard.writeText(String(total));$('copy').textContent='Tersalin ✓'}
   catch{prompt('Salin nominal',String(total))}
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
 if(!key){$('order-view').textContent='Buka tautan pembayaran setelah membuat pesanan.';return}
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
   if(next.paid&&order&&!order.paid){
    succeeded(next)
    scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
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
$('order-view').onclick=e=>{
 const btn=e.target.closest('button')
 if(!btn||(busy&&busy!=='poll'))return
 const op=btn.dataset.op
 if(op==='receive'){
  if(confirm('Pesanan sudah benar-benar kamu terima?'))sync(op)
 }else if(op==='report'&&upload){
  btn.disabled=true
  btn.textContent='Mengirim bukti…'
  sync(op,upload).finally(()=>{btn.disabled=false;btn.textContent='Kirim bukti'})
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
setInterval(()=>{if(!document.hidden&&!['Selesai','Batal'].includes(order?.state))sync()},3500)
sync()