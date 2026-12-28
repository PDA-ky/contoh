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
function render(o){
 const delivery=o.service==='delivery',done=o.state==='Selesai',cancel=o.state==='Batal'
 const steps=['Baru','Diterima','Dibuat',delivery?'Diantar':'Siap diambil','Selesai']
 const i=steps.indexOf(o.state)
 const [branch,phone]=outlets[o.branch]
 const total=o.total+o.fee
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
  else if(o.reported===1)payment='<p class="hint">Bukti sudah dikirim. Tunggu gerobak memeriksa dana masuk. Jangan bayar dua kali.</p>'
  else payment=`<div class="pay-box">
   ${o.reported===2?'<p class="hint">Bukti belum bisa diverifikasi. Unggah ulang bukti yang jelas atau hubungi gerobak. Jangan membayar ulang.</p>':''}
   <h3>Bayar dengan QRIS</h3>
   <p>Pindai dan masukkan nominal <b>${money(total)}</b>. Pastikan nama penerima sesuai.</p>
   <div class="qr-window"><img src="/assets/qris-paham.jpg" alt="QRIS Paham Digital Agency"></div>
   <p class="merchant">Paham Digital Agency, Digital &amp; Kreatif</p>
   <a href="/assets/qris-paham.jpg" download="QRIS-Paham.jpg">Unduh gambar QRIS ↓</a>
   <div class="upload">
    <label for="proof"><b>Unggah bukti pembayaran</b></label>
    <small>Tampilkan nominal dan nomor transaksi. Tutupi informasi pribadi yang tidak diperlukan.</small>
    <input id="proof" type="file" accept="image/jpeg,image/png,image/webp">
    <img id="preview" alt="Pratinjau bukti" hidden>
    <p id="problem" role="alert"></p>
    <button id="submit-proof" data-op="report" disabled>Kirim bukti</button>
   </div></div>`
 }
 $('number').textContent='KS-'+o.id
 $('order-view').innerHTML=`<div class="grid"><div>
  <div class="box hero"><img src="/assets/kebab-syabab.webp" alt=""><p>Gerobak ${branch} · ${delivery?'Antar':'Ambil sendiri'}</p><b>${cancel?'Pesanan dibatalkan':o.received?'Sudah diterima':o.state==='Baru'?'Permintaan masuk':o.state==='Diterima'?(o.paid?'Lunas':!ready?'Cek ongkir':o.reported===1?'Verifikasi pembayaran':'Menunggu pembayaran'):o.state}</b><p>${cancel?'Hubungi gerobak jika ada pertanyaan.':done?'Terima kasih sudah memesan!':'Status diperbarui otomatis.'}</p></div>
  ${cancel?'':`<div class="box"><h2>Perjalanan pesanan</h2><ol>${steps.map((s,j)=>`<li class="${j<=i||j===4&&o.received?'active':''}"><i>${j<=i||j===4&&o.received?'✓':j+1}</i>${['Permintaan masuk','Diterima gerobak','Dibuat',steps[3],'Diterima pelanggan'][j]}</li>`).join('')}</ol>
  ${i===3&&!o.received?'<button data-op="receive">Saya sudah menerima pesanan</button>':''}</div>`}
 </div><div><div class="box"><h2>Rincian pesanan</h2>${rows}
  <div class="row">Harga produk <b>${money(o.total)}</b></div>
  ${delivery?'<div class="row">Ongkir <b>'+(ready?money(o.fee):'Menunggu gerobak')+'</b></div>':''}
  ${ready&&!cancel?'<div class="row total">Total <b>'+money(total)+'</b></div>':''}
  ${payment}
  ${wa('Saya ingin menanyakan pesanan saya.','Hubungi gerobak')}
 </div></div></div>`
 if($('proof'))$('proof').onchange=prepareProof
 $('recent').innerHTML=recent.filter(r=>r.key!==key).map(r=>'<a href="/bayar#'+r.key+'">'+r.number+'</a>').join('')
}
async function prepareProof(){
 const input=$('proof'),preview=$('preview'),send=$('submit-proof'),problem=$('problem')
 send.disabled=true
 preview.hidden=true
 preview.removeAttribute('src')
 problem.textContent=''
 const file=input.files[0]
 if(!file)return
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
  const r=await fetch('/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,op,proof,amount:order&&order.total+order.fee}),signal:AbortSignal.timeout(12000)})
  const next=await r.json()
  if(current!==version)return
  if(!r.ok)throw Error(next.error)
  $('message').textContent=''
  if(JSON.stringify(order)!==JSON.stringify(next)){
   const y=scrollY
   render(next)
   if(order)scrollTo(0,y)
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
 }else if($('preview')?.src){
  btn.disabled=true
  btn.textContent='Mengirim bukti…'
  sync(op,$('preview').src).finally(()=>{btn.disabled=false;btn.textContent='Kirim bukti'})
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
setInterval(()=>{if(!document.hidden&&!['Selesai','Batal'].includes(order?.state))sync()},6000)
sync()