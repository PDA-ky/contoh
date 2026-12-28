import {resolveItem,stockIngredients} from '../../menu.js'
const branches=['aphen','kuta-padang']
const materials={
 Buka:{},
 Tutup:{'Stok sisa':['Mayones','Saus tomat','Saus cabai','Tisu','Meses','Mentega','Keju','Abon','Kotak kebab baru','Susu putih','Susu coklat','Kertas bungkus','Plastik','Sarung tangan','Clink pembersih kaca','Sabun cuci','Mata pisau'],Roti:['Burger','Bandung','Classic'],Daging:['Kondisi daging kebab'],Tortila:['Mini','Sedang','Besar'],Protein:['Daging burger','Telur'],Sayur:['Selada','Timun','Tomat'],Selai:['Nanas','Pandan','Srikaya','Strawberry','Blue Berry','Meses','Kacang','Keju'],Gas:['Kondisi gas']}
}
materials.Tutup.Gas=['Gas Kompor','Gas Masak Daging Kebab']
materials.Buka=materials.Tutup
const statusItems=new Set(['Stok sisa · Kertas bungkus','Stok sisa · Plastik','Stok sisa · Sarung tangan','Stok sisa · Clink pembersih kaca','Stok sisa · Sabun cuci','Stok sisa · Mata pisau','Sayur · Selada','Sayur · Timun','Selai · Srikaya','Selai · Strawberry'])
const conditionGroups=new Set(['Gas','Daging'])
const targetKeys=Object.entries(materials.Tutup).flatMap(([g,items])=>items.map(k=>g+' · '+k))
function stockTargets(branch,rows){
 const targets=Object.fromEntries(targetKeys.map(k=>[k,1]))
 if(branch==='kuta-padang')Object.assign(targets,{'Roti · Burger':10,'Roti · Bandung':10,'Roti · Classic':2})
 return Object.assign(targets,Object.fromEntries(rows.map(r=>[r.item,r.target])))
}
const enc=new TextEncoder()
const hex=buf=>Array.from(new Uint8Array(buf),v=>v.toString(16).padStart(2,'0')).join('')
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)))
async function derive(password,salt){
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256))
}
function check(ok,message='Data belum lengkap.',status=400){
 if(!ok)throw {message,status}
}
function reply(data,status=200,cookie){
 const headers={'Cache-Control':'no-store'}
 if(cookie)headers['Set-Cookie']=cookie
 return Response.json(data,{status,headers})
}
const cookie=(token,seconds)=>'__Host-syabab='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+seconds

// Empty Web Push signals carry no customer data. Bind a device to the current login.
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const vapidCurve={name:'ECDSA',namedCurve:'P-256'}
async function getPushKey(stmt){
 const lookup=()=>stmt('SELECT private_key,public_key FROM push_keys WHERE id=1').first()
 const existing=await lookup()
 if(existing)return existing
 const pair=await crypto.subtle.generateKey(vapidCurve,true,['sign','verify'])
 const secret=JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey))
 const publicKey=b64(await crypto.subtle.exportKey('raw',pair.publicKey))
 await stmt('INSERT OR IGNORE INTO push_keys VALUES(1,?,?)',secret,publicKey).run()
 return lookup()
}
function endpointOK(v){
 if(typeof v!=='string'||v.length>3000)return false
 try{
  const u=new URL(v)
  return !u.username&&!u.password&&!u.hash&&u.protocol==='https:'&&!u.port&&(
   (u.hostname==='fcm.googleapis.com'&&/^\/(fcm|wp)\//.test(u.pathname))||
   (u.hostname==='updates.push.services.mozilla.com'&&u.pathname.startsWith('/wpush/'))||
   u.hostname==='web.push.apple.com'||u.hostname.endsWith('.notify.windows.com'))
 }catch{return false}
}
async function signalOrders(stmt,list,branch,now){
 const targets=await list(`SELECT p.endpoint FROM push_devices p JOIN sessions s ON p.session=s.token
  JOIN users u ON s.email=u.email WHERE s.expires>? AND u.initial=0
  AND u.branch IN (?, 'all','finance') LIMIT 32`,now,branch)
 return sendPush(stmt,targets,now)
}
async function sendPush(stmt,targets,now,branchTarget=true){
 if(!targets.length)return
 const pair=await getPushKey(stmt)
 const key=await crypto.subtle.importKey('jwk',JSON.parse(pair.private_key),vapidCurve,false,['sign'])
 const pack=value=>b64(enc.encode(JSON.stringify(value)))
 await Promise.allSettled(targets.map(async({endpoint})=>{
  if(!endpointOK(endpoint))return
  const head=pack({typ:'JWT',alg:'ES256'})+'.'+pack({aud:new URL(endpoint).origin,exp:now+3600,sub:'https://www.kebabsyabab.my.id/kontak'})
  const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(head))
  const res=await fetch(endpoint,{method:'POST',redirect:'error',headers:{
   Authorization:'vapid t='+head+'.'+b64(sig)+', k='+pair.public_key,TTL:'120',Urgency:'high'
  },body:new Uint8Array(0)})
  if(branchTarget && [404,410].includes(res.status))await stmt('DELETE FROM push_devices WHERE endpoint=?',endpoint).run()
 }))
}
// Reserve the nominal in the same statement that releases the bill.
// Both carts collect into the same merchant account. Avoid recent amounts too.
const quoteSQL=`WITH RECURSIVE codes(n) AS (
 VALUES(100) UNION ALL SELECT n+1 FROM codes WHERE n<999
), available AS (
 SELECT n FROM codes WHERE (?+n) NOT IN (
  SELECT total+fee+pay_code FROM orders WHERE fee IS NOT NULL
  AND (state NOT IN ('Selesai','Batal') OR created>=unixepoch()-86400)
 )
 ORDER BY random() LIMIT 1
)
UPDATE orders SET pay_code=(SELECT n FROM available),fee=?,state='Diterima'
WHERE id=? AND branch=? AND tracking IS NOT NULL AND service=? AND state=?
 AND reported=0 AND paid=0 AND pay_code=0 AND (service='pickup' OR fee IS NULL)
 AND EXISTS(SELECT 1 FROM available) RETURNING notify_endpoint`
function validProof(s){
 if(typeof s!=='string'||s.length>=1400000)return false
 const [type,data]=s.split(',',2)
 if(!data||s.length!==type.length+1+data.length||data.length%4||/[^A-Za-z0-9+/=]/.test(data))return false
 try{
  const raw=atob(data)
  if(type==='data:application/pdf;base64')return /^%PDF-[12]\.\d/.test(raw)&&/%%EOF\s*$/.test(raw.slice(-1024))
  return (type==='data:image/jpeg;base64'&&data.startsWith('/9j/')&&raw.endsWith('\xff\xd9'))||
   (type==='data:image/png;base64'&&data.startsWith('iVBORw0KGgo')&&raw.slice(-8,-4)==='IEND')
 }catch{return false}
}
// WIB has a fixed UTC+7 offset. Always retain the actual opening event,
// even if the checklist is submitted later or the shift spans midnight.
const wibDay=t=>Math.floor((t+25200)/86400)
async function cartStatus(list,branch,now,publicOnly=false){
 const rows=await list(`SELECT c.branch,c.opened,s.opens,s.closes,r.id,r.created,r.stock,
 (SELECT json_group_object(item,remaining) FROM inventory_balance WHERE opening_id=r.id) AS balances,
 (SELECT max(created) FROM reports WHERE branch=c.branch) AS changed
 FROM carts c LEFT JOIN schedules s ON s.branch=c.branch
 LEFT JOIN reports r ON r.id=(SELECT id FROM reports WHERE branch=c.branch AND kind='Buka' ORDER BY id DESC LIMIT 1)
 WHERE c.branch=? OR ?='all' ORDER BY c.branch`,branch,branch)
 return rows.map(({branch,opened,opens,closes,changed,id,created,stock,balances})=>{
  const today=!!id&&wibDay(created)===wibDay(now)
  const row={branch,opened,opens,closes}
  if(!publicOnly)row.changed=changed
  if(!id||(!opened&&!today))return row
  const entries=JSON.parse(stock)
  const remaining=JSON.parse(balances)
  const has=(g,k)=>remaining[g+' · '+k]>0
  const egg=has('Protein','Telur')
  const bun=has('Roti','Burger')
  const products=entries.length?{
   kebab:['Mini','Sedang','Besar'].some(k=>has('Tortila',k)),
   burger:bun&&(egg||has('Protein','Daging burger')),
   omelet:egg,bakar:has('Roti','Bandung'),biasa:has('Roti','Classic'),bulat:bun
  }:null
  row.opening={at:created,today,products,remaining}
  if(!publicOnly)Object.assign(row.opening,{id,entries})
  return row
 })
}
export async function onRequest({request:r,env:{DB},params,waitUntil}){
 try{
 const action=params.action
 const stmt=(sql,...args)=>args.length?DB.prepare(sql).bind(...args):DB.prepare(sql)
 const list=async(...args)=>(await stmt(...args).all()).results
 if(action==='branches'&&r.method==='GET')return reply(await cartStatus(list,'all',Math.floor(Date.now()/1000),true))
 check(r.method==='POST'&&r.headers.get('Origin')===new URL(r.url).origin&&r.headers.get('Content-Type')?.startsWith('application/json'), 'Permintaan ditolak.',403)
 const raw=await r.text()
 check(raw.length<=(action==='track'?1450000:32000))
 const d=JSON.parse(raw)
 const now=Math.floor(Date.now()/1000)
 async function throttle(max){
  const bucket=Math.floor(now/300)
  const id=action+':'+bucket+':'+await hash(r.headers.get('CF-Connecting-IP')||'')
  const row=await stmt('INSERT INTO limits VALUES(?,1) ON CONFLICT(id) DO UPDATE SET n=n+1 RETURNING n',id).first()
  check(row.n<=max,'Terlalu banyak percobaan. Tunggu lima menit.',429)
  if(row.n===1)await stmt('DELETE FROM limits WHERE id LIKE ?',action+':'+(bucket-1)+':%').run()
 }
 // Keep only short-lived status events. No customer address, phone, or tracking token in a push.
 async function announce(id,stage,endpoint){
  if(!endpointOK(endpoint)||!waitUntil)return
  const device=await hash(endpoint)
  try{
   await stmt('DELETE FROM delivery_alerts WHERE created<?',now-300).run()
   await stmt('INSERT INTO delivery_alerts(device,ticket,stage,created) VALUES(?,?,?,?)',device,id,stage,now).run()
   waitUntil(sendPush(stmt,[{endpoint}],now,false).catch(()=>console.warn('Status notification unavailable')))
   if(stage==='Selesai'||stage==='Batal'){
    await stmt('UPDATE orders SET notify_endpoint=NULL WHERE id=? AND notify_endpoint=?',id,endpoint).run()
   }
  }catch{console.warn('Status notification unavailable')}
 }
 if(action==='updates'){
  check(endpointOK(d.endpoint))
  const device=await hash(d.endpoint)
  const event=await stmt('DELETE FROM delivery_alerts WHERE id=(SELECT id FROM delivery_alerts WHERE device=? AND created>=? ORDER BY id LIMIT 1) RETURNING ticket,stage',device,now-300).first()
  return reply(event||{})
 }
 if(action==='track'){
  check(typeof d.key==='string'&&/^[0-9a-f]{64}$/.test(d.key),'Tautan tidak valid.',404)
  const get=()=>stmt("SELECT id,branch,service,items,total,state,created,fee,pay_code,method,reported,paid,received,(SELECT rating FROM reviews WHERE ticket=orders.id) AS rating,(SELECT comment FROM reviews WHERE ticket=orders.id) AS comment FROM orders WHERE tracking=? AND source='Web'",d.key).first()
  const o=await get()
  check(o,'Pesanan tidak ditemukan.',404)
  if(d.op==='review'){
   check(o.state==='Selesai'&&o.paid&&o.received,'Konfirmasi penerimaan terlebih dahulu.',409)
   check(Number.isInteger(d.rating)&&d.rating>=1&&d.rating<=5&&typeof d.comment==='string'&&d.comment.length<=600,'Beri 1 sampai 5 bintang dan ulasan hingga 600 karakter.')
   const saved=await stmt('INSERT OR IGNORE INTO reviews(ticket,branch,rating,comment) VALUES (?,?,?,?)',o.id,o.branch,d.rating,d.comment.trim()).run()
   check(saved.meta.changes,'Ulasan sudah dikirim.',409)
   return reply(await get())
  }
  if(d.op==='notify'){
   check(!['Batal','Selesai'].includes(o.state),'Pesanan sudah ditutup.',409)
   if(!d.endpoint)return reply({key:(await getPushKey(stmt)).public_key})
   check(endpointOK(d.endpoint))
   if(d.remove){
    await stmt('UPDATE orders SET notify_endpoint=NULL WHERE id=? AND notify_endpoint=?',o.id,d.endpoint).run()
    await stmt('DELETE FROM delivery_alerts WHERE ticket=? AND device=?',o.id,await hash(d.endpoint)).run()
    return reply({ok:true})
   }
   const saved=await stmt("UPDATE orders SET notify_endpoint=? WHERE id=? AND state NOT IN ('Batal','Selesai')",d.endpoint,o.id).run()
   check(saved.meta.changes,'Periksa kembali status pembayaran.',409)
   return reply({ok:true})
  }
  if(d.op){
   check(!['Batal','Selesai'].includes(o.state),'Permintaan sudah ditutup.',409)
   let result
   if(d.op==='receive'){
    check(o.state===(o.service==='delivery'?'Sampai':'Siap diambil')&&o.paid,'Pesanan belum siap diterima.')
    result=await stmt("UPDATE orders SET received=1,state='Selesai' WHERE id=? AND state=? AND paid=1 AND received=0 RETURNING notify_endpoint",o.id,o.state).first()
   }else{
    check(d.op==='report'&&o.state==='Diterima'&&o.fee!==null&&d.amount===o.total+o.fee+o.pay_code,'Periksa kembali ongkir dan total.',409)
    check(validProof(d.proof),'Unggah bukti JPG, PNG, atau PDF yang valid.')
    result=await stmt("UPDATE orders SET proof=?,proof_ref=?,reported=1 WHERE id=? AND fee=? AND state='Diterima' AND reported IN (0,2) AND paid=0 RETURNING notify_endpoint",d.proof,crypto.randomUUID(),o.id,o.fee).first()
   }
   check(result,'Pesanan sudah berubah. Periksa kembali.',409)
   await announce(o.id,d.op==='receive'?'Selesai':'Verifikasi',result.notify_endpoint)
   return reply(await get())
  }
  return reply(o)
 }
 if(action==='login'){
  await throttle(20)
  check(typeof d.password==='string'&&d.password.length<=128)
  const u=await stmt('SELECT * FROM users WHERE email=?',String(d.email).trim().toLowerCase()).first()
  const digest=await derive(d.password,u?.salt||crypto.randomUUID())
  check(u&&crypto.subtle.timingSafeEqual(enc.encode(digest),enc.encode(u.digest)),'Email atau kata sandi salah.',401)
  const token=crypto.randomUUID()+crypto.randomUUID()
  await DB.batch([stmt('DELETE FROM sessions WHERE expires<=?',now),stmt('INSERT INTO sessions SELECT ?,email,? FROM users WHERE email=? AND digest=?',await hash(token),now+43200,u.email,u.digest)])
  return reply({ok:true},200,cookie(token,43200))
 }
 let user,token
 if(action!=='orders'){
  token=await hash(r.headers.get('Cookie')?.match(/(?:^|; *)__Host-syabab=([^;]+)/)?.[1]||'')
  user=await stmt('SELECT u.* FROM sessions s JOIN users u ON s.email=u.email WHERE s.token=? AND expires>?',token,now).first()
  check(user,'Masuk kembali untuk melanjutkan.',401)
  if(action==='logout'){
   await stmt('DELETE FROM sessions WHERE token=?',token).run()
   return reply({},200,cookie('',0))
  }
  if(action==='password'){
   await throttle(10)
   check(typeof d.next==='string'&&d.next.trim().length>=12&&d.next.length<=128&&d.next!==d.old,'Gunakan kata sandi baru minimal 12 karakter.')
   check(await derive(String(d.old),user.salt)===user.digest,'Kata sandi saat ini salah.')
   const salt=crypto.randomUUID()
   await DB.batch([stmt('UPDATE users SET salt=?,digest=?,initial=0 WHERE email=? AND digest=?',salt,await derive(d.next,salt),user.email,user.digest),stmt('DELETE FROM sessions WHERE email=?',user.email)])
   return reply({},200,cookie('',0))
  }
  if(action==='me'){
   const latest=user.initial?null:await stmt("SELECT id FROM orders WHERE source='Web' AND (branch=? OR ? IN ('all','finance')) ORDER BY id DESC LIMIT 1",user.branch,user.branch).first()
   return reply({name:user.name,branch:user.branch,initial:user.initial,materials,lastWeb:latest?.id||0})
  }
  check(!user.initial,'Ganti kata sandi dahulu.',403)
 }
 if(action==='alerts'){
  check(Number.isSafeInteger(d.after)&&d.after>=0)
  return reply(await list("SELECT id,branch,state FROM orders WHERE source='Web' AND id>? AND (branch=? OR ? IN ('all','finance')) ORDER BY id LIMIT 50",d.after,user.branch,user.branch))
 }
 if(action==='push'){
  if(d.key)return reply({key:(await getPushKey(stmt)).public_key})
  check(endpointOK(d.endpoint))
  if(d.remove)await stmt('DELETE FROM push_devices WHERE session=? AND endpoint=?',token,d.endpoint).run()
  else{
   await stmt('DELETE FROM push_devices WHERE session NOT IN (SELECT token FROM sessions WHERE expires>?)',now).run()
   await stmt('INSERT OR REPLACE INTO push_devices VALUES(?,?)',d.endpoint,token).run()
  }
  return reply({ok:true})
 }
 const b=d.branch
 const finance=user?.branch==='finance'
 const boss=user?.branch==='all'||finance
 check(!finance||['data','operations','shift','targets'].includes(action),'Akses baca saja.',403)
 check(branches.includes(b)||(boss&&b==='all'&&['data','operations'].includes(action)))
 check(!user||boss||user.branch===b,'Gerobak tidak sesuai.',403)
 if(action==='adjustStock'){
  check(!finance&&d.item==='Protein · Telur'&&Number.isSafeInteger(d.delta)&&Math.abs(d.delta)===1&&typeof d.id==='string'&&/^[a-f0-9-]{36}$/.test(d.id),'Perubahan stok tidak valid.')
  const result=await stmt("INSERT INTO inventory_adjustments(id,branch,opening_id,item,delta,author) SELECT ?,b.branch,b.opening_id,b.item,?,? FROM inventory_balance b JOIN carts c ON c.branch=b.branch WHERE b.branch=? AND b.item=? AND c.opened=1 AND b.remaining+?>=0 ON CONFLICT(id) DO NOTHING",d.id,d.delta,user.name,b,d.item,d.delta).run()
  if(!result.meta.changes){
   const existing=await stmt('SELECT id FROM inventory_adjustments WHERE id=? AND branch=?',d.id,b).first()
   check(existing,'Stok telur tidak cukup atau gerobak tutup.',409)
  }
  const row=await stmt('SELECT remaining FROM inventory_balance WHERE branch=? AND item=?',b,d.item).first()
  return reply({remaining:row?.remaining||0})
 }
 if(action==='targets'){
  if(d.values){
   check(boss,'Hanya pengelola yang dapat mengatur batas aman.',403)
   const writes=Object.entries(d.values).map(([k,n])=>{
    check(targetKeys.includes(k),'Barang tidak dikenal.')
    check(Number.isSafeInteger(n)&&n>=1&&n<=999999,'Batas aman harus berupa jumlah positif.')
    return stmt('INSERT INTO inventory_targets(branch,item,target) VALUES(?,?,?) ON CONFLICT(branch,item) DO UPDATE SET target=excluded.target',b,k,n)
   })
   await DB.batch(writes)
  }
  return reply(stockTargets(b,await list('SELECT item,target FROM inventory_targets WHERE branch=?',b)))
 }
 if(action==='operations'){
  const where=" WHERE (branch=? OR ?='all')"
  const base=[b,b]
  const today=Math.floor((now+25200)/86400)
  const offset=Number.isSafeInteger(d.offset)&&d.offset>=0?d.offset:0
  const txt=(v,n)=>typeof v==='string'?v.trim().slice(0,n):''
  if(d.op){
   check(branches.includes(b))
   if(d.op==='hours'){
    check(user.branch==='all','Jadwal hanya bisa diubah pemilik.',403)
    check([d.opens,d.closes].every(v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v))&&d.opens!==d.closes,'Periksa jam buka dan tutup.')
    await stmt('INSERT OR REPLACE INTO schedules(branch,opens,closes,author,updated) VALUES(?,?,?,?,?)',b,d.opens,d.closes,user.name,now).run()
   }else if(d.op==='request'){
    const item=txt(d.item,80),qty=txt(d.qty,40)
    check(item&&qty,'Isi bahan dan jumlah kebutuhan.')
    const result=await stmt('INSERT OR IGNORE INTO purchases(branch,item,qty,note,author) VALUES(?,?,?,?,?)',b,item,qty,txt(d.note,180),user.name).run()
    check(result.meta.changes,'Bahan ini masih ada dalam daftar belanja.',409)
   }else if(d.op==='buy'){
    check(boss,'Hanya bagian keuangan atau pemilik yang dapat mencatat biaya.',403)
    check(Number.isSafeInteger(d.cost)&&d.cost>0&&d.cost<=999999999&&txt(d.qty,40),'Isi jumlah dan total belanja yang benar.')
    const result=await stmt("UPDATE purchases SET state='Dibeli',qty=?,cost=?,buyer=?,purchased=? WHERE id=? AND branch=? AND state='Diminta'",txt(d.qty,40),d.cost,user.name,now,d.id,b).run()
    check(result.meta.changes,'Permintaan sudah berubah.',409)
   }else if(d.op==='receiveStock'||d.op==='cancelRequest'){
    const cancel=d.op==='cancelRequest'
    check(cancel?boss:!finance,'Akses tidak sesuai.',403)
    const result=await stmt('UPDATE purchases SET state=?,receiver=?,received=? WHERE id=? AND branch=? AND state=?',cancel?'Batal':'Diterima',user.name,now,d.id,b,cancel?'Diminta':'Dibeli').run()
    check(result.meta.changes,'Periksa status belanja.',409)
    if(!cancel){
     const purchased=await stmt('SELECT item,qty FROM purchases WHERE id=? AND branch=?',d.id,b).first()
     const translated=Object.entries(materials.Buka).flatMap(([group,items])=>items.map(item=>[group+' '+item,group+' · '+item]))
     const key=translated.find(([label])=>label.toLowerCase()===purchased.item.toLowerCase())?.[1]
     const quantity=Number(purchased.qty)
     if(key&&Number.isSafeInteger(quantity)&&quantity>0){
      await stmt("INSERT OR IGNORE INTO stock_receipts(purchase_id,opening_id,item,quantity) SELECT ?,r.id,?,? FROM reports r JOIN carts c ON c.branch=r.branch WHERE r.branch=? AND r.kind='Buka' AND c.opened=1 ORDER BY r.id DESC LIMIT 1",d.id,key,quantity,b).run()
     }
    }
   }else check(false)
   return reply({ok:true})
  }
  let panel={}
  if(d.page==='Ulasan'){
   const stars=Number.isInteger(d.rating)&&d.rating>=1&&d.rating<=5?d.rating:0
   panel.scores=await list('SELECT branch,rating,count(*) AS n FROM reviews'+where+' GROUP BY branch,rating',...base)
   panel.feedback=await list('SELECT * FROM reviews'+where+' AND (?=0 OR rating=?) ORDER BY created DESC,ticket DESC LIMIT 21 OFFSET ?',...base,stars,stars,offset)
  }else if(d.page==='Penjualan'){
   const start=d.start??today-6,end=d.end??today
   check(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&start<=end&&end-start<=92&&end<=today,'Pilih rentang hingga 93 hari sampai hari ini.')
   const sales=where+" AND state='Selesai' AND created>=? AND created<?"
   const args=[...base,start*86400-25200,(end+1)*86400-25200]
   const daily=await list('SELECT branch,CAST((created+25200)/86400 AS INTEGER) AS day,method,count(*) AS n,sum(total) AS amount,sum(coalesce(fee,0)) AS shipping,sum(pay_code) AS codes FROM orders'+sales+' GROUP BY branch,day,method ORDER BY day DESC',...args)
   const best=await list("SELECT json_extract(j.value,'$.name') AS name,sum(json_extract(j.value,'$.n')) AS qty FROM orders,json_each(orders.items) j"+sales+" GROUP BY name ORDER BY qty DESC LIMIT 10",...args)
   const receipts=await list('SELECT id,branch,total,fee,pay_code,method,created FROM orders'+sales+' ORDER BY id DESC LIMIT 21 OFFSET ?',...args,offset)
   panel={start,end,daily,best,receipts}
  }else if(d.page==='Belanja'){
   panel.requests=await list("SELECT * FROM purchases"+where+" AND state IN ('Diminta','Dibeli') ORDER BY id DESC",...base)
   panel.archive=await list("SELECT * FROM purchases"+where+" AND state IN ('Diterima','Batal') ORDER BY received DESC,id DESC LIMIT 21 OFFSET ?",...base,offset)
   panel.spend=await stmt('SELECT coalesce(sum(cost),0) AS total FROM purchases'+where+' AND purchased>=?',...base,today*86400-25200).first()
  }else if(d.page==='Gerobak'){
   panel.carts=await cartStatus(list,b,now)
   panel.events=await list('SELECT id,branch,author,kind,created FROM reports'+where+' ORDER BY id DESC LIMIT 21 OFFSET ?',...base,offset)
  }else if(d.page==='Absensi'){
   const shifts=" FROM attendance a JOIN users u ON a.email=u.email WHERE (a.branch=? OR ?='all') AND (?=1 OR a.email=?)"
   const args=[...base,+boss,user.email]
   panel.mine=await stmt('SELECT branch,arrived FROM attendance WHERE email=? AND departed IS NULL',user.email).first()
   panel.present=await list('SELECT u.name,a.branch,a.arrived'+shifts+' AND departed IS NULL ORDER BY arrived',...args)
   panel.logs=await list('SELECT u.name,a.branch,a.arrived,a.departed'+shifts+' ORDER BY a.id DESC LIMIT 21 OFFSET ?',...args,offset)
  }else check(false)
  return reply({...panel,today,now})
 }
 if(action==='proof'){
  const order=await stmt('SELECT proof,proof_ref FROM orders WHERE id=? AND branch=? AND reported=1',d.id,b).first()
  check(order?.proof,'Bukti tidak tersedia.',404)
  return reply(order)
 }
 if(action==='orders'||action==='pos'){
  const pos=action==='pos'
  if(!pos)await throttle(25)
  check(typeof d.id==='string'&&/^[a-f0-9-]{32,40}$/.test(d.id))
  const entries=Object.entries(d.items||{})
  check(entries.length&&entries.length<=60)
  let total=0
  const usage={}
  const items=entries.map(([code,n])=>{
   const row=resolveItem(code)
   check(row&&Number.isInteger(n)&&n>0&&n<=99)
   for(const item of stockIngredients(row))usage[item]=(usage[item]||0)+n
   total+=row.price*n
   return {name:row.kind+' '+row.variant,detail:row.detail||'',note:row.note||'',n,price:row.price}
  })
  const name=String(d.name||'').trim().slice(0,60)
  const address=String(d.address||'').trim().slice(0,400)
  check(pos||(name&&/^(?:\+62|62|0)8[0-9]{7,11}$/.test(d.phone)&&['pickup','delivery'].includes(d.service)&&(d.service!=='delivery'||address.length>=5)))
  const ticket=(pos?'pos':'web')+d.id
  const key=pos?null:hex(crypto.getRandomValues(new Uint8Array(32)))
  const fee=pos||d.service==='pickup'?0:null
  // The balance check and reservation share one SQLite write statement.
  const needed=JSON.stringify(usage)
  const inserted=await stmt(`INSERT INTO orders(ticket,branch,source,customer,phone,address,service,items,total,state,tracking,fee,method,paid,note,opening_id,stock_use)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,r.id,?
    FROM carts c JOIN reports r ON r.id=(SELECT max(id) FROM reports WHERE branch=c.branch AND kind='Buka')
    WHERE c.branch=? AND c.opened=1 AND NOT EXISTS (
      SELECT 1 FROM json_each(?) need
      LEFT JOIN inventory_balance balance ON balance.opening_id=r.id AND balance.item=need.key
      WHERE need.value>coalesce(balance.remaining,0)
    ) ON CONFLICT(ticket) DO NOTHING`,
    ticket,b,pos?'Kasir · '+user.name:'Web',name||'Pelanggan',pos?'':d.phone,pos?'':address,
    pos?'pickup':d.service,JSON.stringify(items),total,pos?'Selesai':'Baru',key,fee,pos?'Tunai':'QRIS',+pos,
    String(d.note||'').trim().slice(0,240),needed,b,needed).run()
  const order=await stmt('SELECT id,total,tracking FROM orders WHERE ticket=? AND branch=?',ticket,b).first()
  if(!order){
   const [cart]=await cartStatus(list,b,now,true)
   check(cart?.opened,'Gerobak sedang tutup. Silakan pilih gerobak lain.',409)
   check(cart.opening?.products,'Stok buka belum diisi. Pilih gerobak lain.',409)
   const missing=Object.keys(usage).find(k=>usage[k]>(cart.opening.remaining[k]||0))
   check(false,missing?'Stok '+missing.replace(' · ',' ')+' tidak cukup. Kurangi jumlah atau ganti menu.':'Stok berubah. Periksa kembali pesanan.',409)
  }
  if(!pos&&inserted.meta?.changes&&waitUntil)waitUntil(signalOrders(stmt,list,b,now).catch(()=>console.warn('Push delivery unavailable')))
  return reply({number:'KS-'+order.id,total:order.total,key:order.tracking})
 }
 if(action==='data'){
  const where=" WHERE (branch=? OR ?='all')"
  if(d.summary){
   // Group by the order's local date in Meulaboh (UTC+7).
   const today=Math.floor((now+25200)/86400)
   const [carts,daily,recent,active,shifts]=await Promise.all([
    cartStatus(list,b,now),
    list(`SELECT CAST((created+25200)/86400 AS INTEGER) AS day,
      COUNT(*) AS orders, SUM(state='Selesai') AS done,
      SUM(CASE WHEN state='Selesai' THEN total ELSE 0 END) AS revenue
      FROM orders`+where+' AND created>=? GROUP BY day',b,b,(today-13)*86400-25200),
    list('SELECT id,branch,source,total+coalesce(fee,0)+pay_code AS total,state,created FROM orders'+where+' ORDER BY id DESC LIMIT 4',b,b),
    stmt("SELECT COUNT(*) AS n FROM orders"+where+" AND state IN ('Baru','Diterima','Diproses','Dibuat','Diantar','Sampai','Siap diambil')",b,b).first(),
    list(`SELECT u.name,a.branch FROM attendance a JOIN users u ON u.email=a.email
      WHERE (a.branch=? OR ?='all') AND (?=1 OR a.email=?) AND departed IS NULL ORDER BY a.arrived`,b,b,+boss,user.email)
   ])
   const queue=await stmt("SELECT count(*) AS n FROM purchases"+where+" AND state='Diminta'",b,b).first()
   const stars=await stmt('SELECT count(*) AS n,avg(rating) AS score FROM reviews'+where,b,b).first()
   return reply({today,carts,daily,recent,active:active.n,shifts,queue:queue.n,stars})
  }
  const [carts,orders,reports,shifts]=await Promise.all([
   cartStatus(list,b,now),
   list('SELECT id,branch,source,'+(finance?"'' AS customer,'' AS phone,'' AS address":"customer,phone,address")+',service,items,total,state,created,opening_id,stock_use,tracking IS NOT NULL AS tracked,fee,pay_code,method,reported,paid,received,note,proof_ref FROM orders'+where+" ORDER BY (state IN ('Baru','Diterima','Diproses','Dibuat','Diantar','Sampai','Siap diambil')) DESC,id DESC LIMIT 150",b,b),
   list('SELECT * FROM reports'+where+' ORDER BY id DESC LIMIT 40',b,b),
   list("SELECT a.*,u.name FROM attendance a JOIN users u ON u.email=a.email WHERE (a.branch=? OR ?='all') AND (?=1 OR a.email=?) ORDER BY departed IS NULL DESC,a.id DESC LIMIT 100",b,b,+boss,user.email)
  ])
  return reply({carts,orders,reports,shifts,email:user.email})
 }
 async function quote(service,fee,before){
  const o=await stmt('SELECT total FROM orders WHERE id=? AND branch=?',d.id,b).first()
  check(o,'Pesanan tidak ditemukan.',404)
  const result=await stmt(quoteSQL,o.total+fee,fee,d.id,b,service,before).first()
  check(result,'Tagihan sudah berubah atau kode unik tidak tersedia. Periksa kembali.',409)
  await announce(d.id,service==='pickup'?'Ambil':'Tagihan',result.notify_endpoint)
 }
 if(action==='fee'){
  check(Number.isSafeInteger(d.fee)&&d.fee>=0&&d.fee<=9999999,'Masukkan ongkir dalam rupiah.')
  await quote('delivery',d.fee,'Diterima')
 }else if(action==='paid'||action==='reject'){
  check(typeof d.ref==='string'&&d.ref.length===36,'Periksa bukti pembayaran terlebih dahulu.')
  const update=action==='paid'?"paid=1,state='Dibuat'":"reported=2,proof=NULL,proof_ref=NULL"
  const result=await stmt(`UPDATE orders SET ${update} WHERE id=? AND branch=? AND tracking IS NOT NULL AND state='Diterima'
   AND method='QRIS' AND total+fee+pay_code=? AND paid=0 AND reported=1 AND proof_ref=? RETURNING notify_endpoint`,d.id,b,d.amount,d.ref).first()
  check(result,'Bukti atau status pembayaran sudah berubah.',409)
  await announce(d.id,action==='paid'?'Dibuat':'Ulang',result.notify_endpoint)
 }else if(action==='status'){
  const o=await stmt('SELECT tracking IS NOT NULL AS tracked,service FROM orders WHERE id=? AND branch=?',d.id,b).first()
  check(o,'Pesanan tidak ditemukan.',404)
  if(o.tracked&&o.service==='pickup'&&d.before==='Baru'&&d.state==='Diterima'){
   await quote('pickup',0,'Baru')
   return reply({ok:true})
  }
  const next=o.tracked?{Baru:'Diterima',Diterima:'Dibuat',Dibuat:o.service==='delivery'?'Diantar':'Siap diambil',Diantar:'Sampai'}:{Baru:'Diterima',Diterima:'Diproses',Diproses:'Selesai'}
  const cancel=d.state==='Batal'
  check(cancel?['Baru','Diterima','Diproses','Dibuat','Diantar','Sampai','Siap diambil'].includes(d.before):Object.hasOwn(next,d.before)&&next[d.before]===d.state,'Urutan status tidak sesuai.')
  const result=await stmt(`UPDATE orders SET state=? WHERE id=? AND branch=? AND state=?
    AND (?<>'Batal' OR (paid=0 AND reported<>1 AND received=0))
    AND (? NOT IN ('Dibuat','Diantar','Sampai','Siap diambil') OR (fee IS NOT NULL AND paid=1 AND reported=1)) RETURNING notify_endpoint`,d.state,d.id,b,d.before,d.state,d.state).first()
  check(result,'Periksa status, ongkir, dan metode pembayaran.',409)
  if(o.tracked)await announce(d.id,d.state,result.notify_endpoint)
 }else if(action==='shift'){
  check(typeof d.start==='boolean')
  const changed=d.start?await stmt('INSERT OR IGNORE INTO attendance(email,branch) VALUES(?,?)',user.email,b).run():
   await stmt('UPDATE attendance SET departed=? WHERE email=? AND branch=? AND departed IS NULL',now,user.email,b).run()
  check(changed.meta.changes,'Absensi sudah berubah. Periksa giliran aktif.',409)
 }else if(action==='openCart'){
  const [event]=await DB.batch([
   stmt(`INSERT INTO reports(branch,author,kind,stock,created)
    SELECT branch,?,'Buka','[]',? FROM carts c WHERE branch=?
    AND (opened=0 OR NOT EXISTS(SELECT 1 FROM reports WHERE branch=c.branch AND kind='Buka'))`,user.name,now,b),
   stmt('UPDATE carts SET opened=1 WHERE branch=? AND opened=0',b)
  ])
  check(event.meta.changes,'Gerobak sudah dibuka. Periksa stok buka.',409)
  return reply({at:now})
 }else if(action==='stock'){
  check(['Buka','Tutup'].includes(d.kind))
  const values=Object.entries(materials[d.kind]).flatMap(([group,fields])=>fields.map(field=>{
   const key=group+' · '+field
   const v=String(d.stock?.[key]??'').trim()
   check(v&&v.length<=100)
   if(conditionGroups.has(group))check(['Masih banyak','Setengah lagi','Sedikit lagi','Habis total'].includes(v))
   else if(statusItems.has(key))check(['Aman','Beli','Habis'].includes(v))
   else check(/^\d{1,6}$/.test(v),'Isi jumlah barang dengan angka, termasuk 0 jika habis.')
   return [key,v]
  }))
  const open=+(d.kind==='Buka')
  let detail=null
  if(!open){
   const opening=await stmt("SELECT id,created,stock FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1",b).first()
   const [used,system,sales]=await Promise.all([
    opening?list("SELECT j.key AS item,sum(j.value) AS qty FROM orders o,json_each(o.stock_use) j WHERE o.opening_id=? AND o.paid=1 AND o.state<>'Batal' GROUP BY j.key",opening.id):[],
    opening?list('SELECT item,physical FROM inventory_balance WHERE opening_id=?',opening.id):[],
    opening?list("SELECT method,count(*) AS count,sum(total+coalesce(fee,0)+pay_code) AS total FROM orders WHERE opening_id=? AND paid=1 AND state<>'Batal' GROUP BY method",opening.id):[]
   ])
   detail=JSON.stringify({openingAt:opening?.created||null,opening:Object.fromEntries(JSON.parse(opening?.stock||'[]')),used:Object.fromEntries(used.map(row=>[row.item,row.qty])),system:Object.fromEntries(system.map(row=>[row.item,row.physical])),sales})
  }
  const targets=stockTargets(b,await list('SELECT item,target FROM inventory_targets WHERE branch=?',b))
  const shortages=new Map()
  for(const [k,v] of values){
   if(k.startsWith('Pemeriksaan'))continue
   const count=/^\d+$/.test(v)?Number(v):/^(?:habis(?: total)?|beli)$/i.test(v)?0:null
   if(count===null||count>0)continue
   const gap=targets[k]||1
   const [group,label]=k.split(' · ')
   const item=['Tortila','Roti','Gas'].includes(group)?group+' '+label:label.replace(/^Kondisi /,'')
   shortages.set(item,Math.max(gap,shortages.get(item)||0))
  }
  const missing=[...shortages]
  if(open&&d.openingId!=null){
   check(Number.isSafeInteger(d.openingId))
   const pending="branch=? AND id=? AND kind='Buka' AND stock='[]' AND id=(SELECT max(id) FROM reports WHERE branch=?)"
   const batch=await DB.batch([
    ...missing.map(([item,qty])=>stmt("INSERT INTO purchases(branch,item,qty,note,author) SELECT branch,?,?,'Laporan stok buka',? FROM reports WHERE "+pending+" ON CONFLICT DO UPDATE SET qty=excluded.qty WHERE purchases.state='Diminta'",item,String(qty),user.name,b,d.openingId,b)),
    stmt("UPDATE reports SET stock=? WHERE "+pending,JSON.stringify(values),b,d.openingId,b)
   ])
   check(batch.at(-1).meta.changes,'Stok sudah diisi atau gerobak telah ditutup.',409)
   return reply({ok:true,requested:batch.slice(0,-1).filter(r=>r.meta.changes).length})
  }
  const [report,...results]=await DB.batch([
   stmt('INSERT INTO reports(branch,author,kind,stock,detail) SELECT branch,?,?,?,? FROM carts WHERE branch=? AND opened<>?',user.name,d.kind,JSON.stringify(values),detail,b,open),
   ...missing.map(([item,qty])=>stmt("INSERT INTO purchases(branch,item,qty,note,author) SELECT branch,?,?,?,? FROM carts WHERE branch=? AND opened<>? ON CONFLICT DO UPDATE SET qty=excluded.qty WHERE purchases.state='Diminta'",item,String(qty),'Laporan stok '+d.kind.toLowerCase(),user.name,b,open)),
   stmt('UPDATE carts SET opened=? WHERE branch=? AND opened<>?',open,b,open)
  ])
  check(report.meta.changes,'Status gerobak sudah berubah. Periksa Ringkasan.',409)
  return reply({ok:true,requested:results.slice(0,-1).filter(r=>r.meta.changes).length})
 }else check(false,'Tidak ditemukan.',404)
 return reply({ok:true})
 }catch(e){return reply({error:e.status?e.message:'Permintaan gagal. Silakan coba lagi.'},e.status||500)}
}
