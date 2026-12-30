import {resolveItem,stockIngredients,ingredientUnavailable} from '../../menu.js'
import {closingTotals,salaryRate} from '../../finance.mjs'
const branches=['aphen','kuta-padang']
const materials={
 Buka:{},
 Tutup:{'Stok sisa':['Mayones','Saus tomat','Saus cabai','Tisu','Meses','Mentega','Keju','Abon','Kotak kebab baru','Susu putih','Susu coklat','Kertas bungkus','Plastik','Sarung tangan','Clink pembersih kaca','Sabun cuci','Mata pisau'],Roti:['Burger','Bandung','Classic'],Daging:['Kondisi daging kebab'],Tortila:['Mini','Sedang','Besar'],Protein:['Daging burger','Telur'],Sayur:['Selada','Timun','Tomat'],Selai:['Nanas','Pandan','Srikaya','Strawberry','Blue Berry','Meses','Kacang','Keju'],Gas:['Kondisi gas']}
}
materials.Tutup.Gas=['Gas Kompor','Gas Masak Daging Kebab']
materials.Buka=materials.Tutup
const openingKeys=['Roti · Burger','Roti · Bandung','Roti · Classic','Tortila · Mini','Tortila · Sedang','Tortila · Besar','Protein · Daging burger','Protein · Telur']
const moldKey='Pemeriksaan · Roti yang berjamur'
// Opening stock only counts unit-based items. Keep other available ingredients out of inventory_balance.
function availableIngredients(entries,detail){
 const assumed=detail?JSON.parse(detail).assumed||[]:[]
 return Object.fromEntries([...assumed.map(key=>[key,true]),...entries.filter(([key])=>key!==moldKey).map(([key,value])=>
  [key,/^\d+$/.test(value)?Number(value)>0:value==='Aman'||['Masih banyak','Setengah lagi','Sedikit lagi'].includes(value)])])
}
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
 const rows=await list(`SELECT c.branch,c.opened,s.opens,s.closes,bs.name,bs.location,bs.phone,r.id,r.created,r.stock,r.detail,
 (SELECT json_group_object(item,remaining) FROM inventory_balance WHERE opening_id=r.id) AS balances,
 (SELECT max(created) FROM reports WHERE branch=c.branch) AS changed
 FROM carts c JOIN branch_settings bs ON bs.id=c.branch AND bs.active=1 LEFT JOIN schedules s ON s.branch=c.branch
 LEFT JOIN reports r ON r.id=(SELECT id FROM reports WHERE branch=c.branch AND kind='Buka' ORDER BY id DESC LIMIT 1)
 WHERE c.branch=? OR ?='all' ORDER BY c.branch`,branch,branch)
 return rows.map(({branch,opened,opens,closes,name,location,phone,changed,id,created,stock,detail,balances})=>{
  const today=!!id&&wibDay(created)===wibDay(now)
  const row={branch,name,location,phone,opened,opens,closes}
  if(!publicOnly)row.changed=changed
  if(!id||(!opened&&!today))return row
  const entries=JSON.parse(stock)
  const remaining=JSON.parse(balances)
  const ingredients=availableIngredients(entries,detail)
  const has=(g,k)=>remaining[g+' · '+k]>0
  const egg=has('Protein','Telur')
  const bun=has('Roti','Burger')
  const products=entries.length?{
   kebab:['Mini','Sedang','Besar'].some(k=>has('Tortila',k)),
   burger:bun&&(egg||has('Protein','Daging burger')),
   omelet:egg,bakar:has('Roti','Bandung'),biasa:has('Roti','Classic'),bulat:bun
  }:null
  row.opening={at:created,today,products,remaining,ingredients}
  if(!publicOnly)Object.assign(row.opening,{id,entries})
  return row
 })
}
export async function onRequest({request:r,env:{DB},params,waitUntil}){
 try{
 const action=params.action
 const stmt=(sql,...args)=>args.length?DB.prepare(sql).bind(...args):DB.prepare(sql)
 const list=async(...args)=>(await stmt(...args).all()).results
 async function ensureCatalog(site){
  const found=await stmt('SELECT 1 FROM branch_stock_items WHERE branch=? LIMIT 1',site).first()
  if(found)return
  const defaults=Object.entries(materials.Buka).flatMap(([group,items])=>items.map(name=>{
   const key=group+' · '+name
   const type=conditionGroups.has(group)?'condition':statusItems.has(key)?'status':'number'
   const unit=group==='Tortila'?'lembar':group==='Roti'?'pcs':group==='Protein'?'buah':group==='Stok sisa'&&/^(?:Mayones|Saus|Susu)/.test(name)?'botol':group==='Selai'?'wadah':'unit'
   return {key,group,name,type,unit}
  }))
  await DB.batch(defaults.flatMap(item=>[
   stmt('INSERT OR IGNORE INTO stock_items(id,legacy_key,name,group_name,unit,input_type) VALUES(?,?,?,?,?,?)',item.key,item.key,item.name,item.group,item.unit,item.type),
   stmt('INSERT OR IGNORE INTO branch_stock_items(branch,item_id,target) VALUES(?,?,?)',site,item.key,site==='kuta-padang'&&item.key==='Roti · Burger'?10:site==='kuta-padang'&&item.key==='Roti · Bandung'?10:site==='kuta-padang'&&item.key==='Roti · Classic'?2:1)
  ]))
 }
 const catalog=site=>list('SELECT i.id,i.legacy_key,i.name,i.group_name,i.unit,i.input_type,i.image,i.image_data IS NOT NULL AS custom_image,i.active AS item_active,b.active AS branch_active,b.target FROM stock_items i JOIN branch_stock_items b ON b.item_id=i.id WHERE b.branch=? ORDER BY i.created,i.rowid',site)
 if(action==='branches'&&r.method==='GET')return reply(await cartStatus(list,'all',Math.floor(Date.now()/1000),true))
 if(action==='material-image'&&r.method==='GET'){
  const id=new URL(r.url).searchParams.get('id')
  check(id&&id.length<=120,'Gambar tidak ditemukan.',404)
  const row=await stmt('SELECT image_data FROM stock_items WHERE id=?',id).first()
  check(row?.image_data,'Gambar tidak ditemukan.',404)
  const [header,data]=row.image_data.split(',',2)
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  return new Response(bytes,{headers:{'Content-Type':header.slice(5,-7),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 }
 check(r.method==='POST'&&r.headers.get('Origin')===new URL(r.url).origin&&r.headers.get('Content-Type')?.startsWith('application/json'), 'Permintaan ditolak.',403)
 const raw=await r.text()
 check(raw.length<=(action==='track'||action==='pos'?1450000:action==='settings'?350000:action==='shift'?250000:32000))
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
   const sites=await list('SELECT * FROM branch_settings WHERE active=? ORDER BY id',1)
   for(const site of sites)await ensureCatalog(site.id)
   const items=Object.fromEntries(await Promise.all(sites.map(async site=>[site.id,await catalog(site.id)])))
   return reply({name:user.name,branch:user.branch,initial:user.initial,materials,openingKeys,catalog:items,sites,lastWeb:latest?.id||0})
  }
  check(!user.initial,'Ganti kata sandi dahulu.',403)
 }
 const unreadNotices=()=>list(`SELECT n.id,n.branch,n.opening_id,n.kind,n.created,s.amount,s.choice
  FROM team_notifications n LEFT JOIN salary_entries s ON n.kind='Gaji' AND s.opening_id=n.opening_id AND s.email=n.recipient
  WHERE n.recipient=? AND n.read_at IS NULL ORDER BY n.id DESC LIMIT 25`,user.email)
 const wageNotice=openingId=>stmt(`INSERT OR IGNORE INTO team_notifications(recipient,branch,opening_id,kind)
  SELECT email,branch,opening_id,'Gaji' FROM salary_entries WHERE opening_id=?`,openingId)
 function signalClose(openingId,includeFinance){
  if(!waitUntil)return
  waitUntil((async()=>{
   const targets=await list(`SELECT DISTINCT p.endpoint FROM push_devices p JOIN sessions s ON p.session=s.token
    JOIN team_notifications n ON n.recipient=s.email WHERE s.expires>? AND n.opening_id=?
    AND (n.kind='Gaji' OR (?=1 AND n.kind='Tutup')) AND n.read_at IS NULL LIMIT 32`,now,openingId,+includeFinance)
   await sendPush(stmt,targets,now,false)
  })().catch(()=>console.warn('Closing notification unavailable')))
 }
 if(action==='alerts'){
  check(Number.isSafeInteger(d.after)&&d.after>=0)
  const orders=await list("SELECT id,branch,state FROM orders WHERE source='Web' AND id>? AND (branch=? OR ? IN ('all','finance')) ORDER BY id LIMIT 50",d.after,user.branch,user.branch)
  if(d.wage===true){
   const wage=(await unreadNotices()).find(n=>n.kind==='Gaji')
   return reply({orders,wage:wage||null})
  }
  return reply(orders)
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
 if(action==='notifications'){
  if(d.read){
   check(Number.isSafeInteger(d.read),'Notifikasi tidak valid.')
   await stmt('UPDATE team_notifications SET read_at=? WHERE id=? AND recipient=? AND read_at IS NULL',now,d.read,user.email).run()
  }
  return reply(await unreadNotices())
 }
 const b=d.branch
 const finance=user?.branch==='finance'
 const boss=user?.branch==='all'||finance
 check(!finance||['data','operations','shift','targets','finance','attendancePhoto','settings','transferProof','orderHistory'].includes(action),'Akses baca saja.',403)
 const siteExists=typeof b==='string'&&!!(await stmt('SELECT 1 FROM carts WHERE branch=?',b).first())
 check(siteExists||(boss&&b==='all'&&['data','operations','settings','orderHistory'].includes(action)),'Gerobak tidak tersedia.',403)
 check(!user||boss||user.branch===b,'Gerobak tidak sesuai.',403)
 if(action==='settings'){
  check(boss,'Pengaturan hanya untuk pengelola.',403)
  const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max+1):''
  if(d.op){
   if(d.op==='addBranch'){
    check(user.branch==='all','Hanya pemilik dapat menambah gerobak.',403)
    const id=clean(d.id,40),name=clean(d.name,80),location=clean(d.location,250),phone=clean(d.phone,20)
    check(/^[a-z0-9-]{3,40}$/.test(id)&&name.length>=3&&location.length>=5&&/^62\d{9,13}$/.test(phone),'Lengkapi ID, nama, lokasi, dan nomor WhatsApp gerobak.')
    const changed=await stmt('INSERT OR IGNORE INTO carts(branch,opened) VALUES(?,0)',id).run()
    check(changed.meta.changes,'ID gerobak sudah digunakan.',409)
    await stmt('INSERT INTO branch_settings(id,name,location,phone) VALUES(?,?,?,?)',id,name,location,phone).run()
    await ensureCatalog(id)
    await stmt('INSERT INTO setting_audit(actor,entity,entity_id,after) VALUES(?,?,?,?)',user.email,'branch',id,JSON.stringify({name,location,phone,active:1})).run()
    return reply({id})
   }
   if(d.op==='editBranch'){
    check(user.branch==='all','Hanya pemilik dapat mengubah gerobak.',403)
    const id=clean(d.id,40),name=clean(d.name,80),location=clean(d.location,250),phone=clean(d.phone,20)
    check(name.length>=3&&location.length>=5&&/^62\d{9,13}$/.test(phone)&&typeof d.active==='boolean')
    const before=await stmt('SELECT * FROM branch_settings WHERE id=?',id).first()
    check(before,'Gerobak tidak ditemukan.',404)
    if(!d.active){const opened=await stmt('SELECT opened FROM carts WHERE branch=?',id).first();check(!opened?.opened,'Tutup gerobak sebelum diarsipkan.',409)}
    await stmt('UPDATE branch_settings SET name=?,location=?,phone=?,active=? WHERE id=?',name,location,phone,+d.active,id).run()
    await stmt('INSERT INTO setting_audit(actor,entity,entity_id,before,after) VALUES(?,?,?,?,?)',user.email,'branch',id,JSON.stringify(before),JSON.stringify({name,location,phone,active:d.active})).run()
    return reply({ok:true})
   }
   const site=clean(d.site,40)
   check(!!(await stmt('SELECT 1 FROM carts WHERE branch=?',site).first()),'Gerobak tidak ditemukan.',404)
   await ensureCatalog(site)
   if(d.op==='addItem'){
    const id=crypto.randomUUID(),key='Tambahan · '+id
    const name=clean(d.name,80),group=clean(d.group,50),unit=clean(d.unit,20),type=clean(d.type,15),image=clean(d.image,80)
    check(name.length>=2&&group.length>=2&&unit.length>=1&&['number','status','condition'].includes(type)&&(!image||/^[a-z0-9-]+\.webp$/.test(image)),'Periksa rincian barang.')
    check(!d.imageData||typeof d.imageData==='string'&&d.imageData.length<=300000&&/^data:image\/(?:jpeg|png);base64,/.test(d.imageData)&&validProof(d.imageData),'Gambar harus JPG atau PNG yang valid.')
    check(Number.isSafeInteger(d.target)&&d.target>=1&&d.target<=999999)
    await DB.batch([stmt('INSERT INTO stock_items(id,legacy_key,name,group_name,unit,input_type,image,image_data) VALUES(?,?,?,?,?,?,?,?)',id,key,name,group,unit,type,image,d.imageData||null),stmt('INSERT INTO branch_stock_items(branch,item_id,target) VALUES(?,?,?)',site,id,d.target)])
    await stmt('INSERT INTO setting_audit(actor,entity,entity_id,after) VALUES(?,?,?,?)',user.email,'item',id,JSON.stringify({site,name,group,unit,type,image,target:d.target})).run()
    return reply({id})
   }
   if(d.op==='editItem'){
    const id=clean(d.id,120),before=await stmt('SELECT i.*,b.active AS branch_active,b.target FROM stock_items i JOIN branch_stock_items b ON b.item_id=i.id WHERE i.id=? AND b.branch=?',id,site).first()
    check(before,'Barang belum terdaftar di gerobak.',404)
    const name=clean(d.name,80),group=clean(d.group,50),unit=clean(d.unit,20),type=clean(d.type,15),image=clean(d.image,80)
    check(name.length>=2&&group.length>=2&&unit.length>=1&&['number','status','condition'].includes(type)&&(!image||/^[a-z0-9-]+\.webp$/.test(image))&&typeof d.active==='boolean')
    check(!d.imageData||typeof d.imageData==='string'&&d.imageData.length<=300000&&/^data:image\/(?:jpeg|png);base64,/.test(d.imageData)&&validProof(d.imageData),'Gambar harus JPG atau PNG yang valid.')
    check(Number.isSafeInteger(d.target)&&d.target>=1&&d.target<=999999)
    if(type!==before.input_type||!d.active){const cart=await stmt('SELECT opened FROM carts WHERE branch=?',site).first();check(!cart?.opened,'Ubah jenis input atau arsipkan barang setelah gerobak tutup.',409)}
    await DB.batch([stmt('UPDATE stock_items SET name=?,group_name=?,unit=?,input_type=?,image=?,image_data=coalesce(?,image_data) WHERE id=?',name,group,unit,type,image,d.imageData||null,id),stmt('UPDATE branch_stock_items SET active=?,target=? WHERE branch=? AND item_id=?',+d.active,d.target,site,id),stmt('INSERT INTO inventory_targets(branch,item,target) VALUES(?,?,?) ON CONFLICT(branch,item) DO UPDATE SET target=excluded.target',site,before.legacy_key,d.target)])
    await stmt('INSERT INTO setting_audit(actor,entity,entity_id,before,after) VALUES(?,?,?,?,?)',user.email,'item',id,JSON.stringify(before),JSON.stringify({site,name,group,unit,type,image,active:d.active,target:d.target})).run()
    return reply({ok:true})
   }
   if(d.op==='attachItem'){
    const id=clean(d.id,120)
    check(await stmt('SELECT 1 FROM stock_items WHERE id=? AND active=1',id).first(),'Barang tidak ditemukan.',404)
    await stmt('INSERT OR IGNORE INTO branch_stock_items(branch,item_id) VALUES(?,?)',site,id).run()
    await stmt('INSERT INTO setting_audit(actor,entity,entity_id,after) VALUES(?,?,?,?)',user.email,'item',id,JSON.stringify({site,attached:true})).run()
    return reply({ok:true})
   }
   check(false,'Pengaturan tidak dikenal.')
  }
  const sites=await list('SELECT c.branch,c.opened,b.name,b.location,b.phone,b.active FROM carts c JOIN branch_settings b ON b.id=c.branch WHERE b.active IN (?,0) ORDER BY c.branch',1)
  for(const site of sites)await ensureCatalog(site.branch)
  const items=await list('SELECT i.id,i.legacy_key,i.name,i.group_name,i.unit,i.input_type,i.image,i.image_data IS NOT NULL AS custom_image,i.active AS item_active,b.branch,b.active AS branch_active,b.target FROM stock_items i JOIN branch_stock_items b ON b.item_id=i.id WHERE b.active IN (?,0) ORDER BY b.branch,i.created,i.rowid',1)
  return reply({sites,items})
 }
 if(action==='attendancePhoto'){
  check(Number.isSafeInteger(d.id),'Absensi tidak ditemukan.')
  const record=await stmt('SELECT a.email,a.branch,a.arrived,a.departed FROM attendance a WHERE a.id=?',d.id).first()
  check(record&&(record.email===user.email||boss)&&record.branch===b,'Foto absensi tidak tersedia.',403)
  const photo=await stmt('SELECT photo FROM attendance_photos WHERE attendance_id=? AND kind=?',d.id,d.kind).first()
  check(photo,'Foto absensi tidak tersedia.',404)
  return reply(photo)
 }
 async function financeSnapshot(opening,actualCash=0,nextChange=0){
  const [cashRows,expenses,workers,rate,preferences,oldPayouts]=await Promise.all([
   list("SELECT method,sum(total+coalesce(fee,0)+pay_code) AS total FROM orders WHERE opening_id=? AND paid=1 AND state<>'Batal' GROUP BY method",opening.id),
   list('SELECT id,name,amount,source,note,created FROM daily_expenses WHERE opening_id=? ORDER BY created DESC,id',opening.id),
   list(`SELECT a.email,u.name,a.arrived,a.departed,
     EXISTS(SELECT 1 FROM attendance_photos p WHERE p.attendance_id=a.id AND p.kind='Masuk') AS in_photo,
     EXISTS(SELECT 1 FROM attendance_photos p WHERE p.attendance_id=a.id AND p.kind='Pulang') AS out_photo
     FROM attendance a JOIN users u ON u.email=a.email
     WHERE a.branch=? AND a.opening_id=?`,opening.branch,opening.id),
   stmt('SELECT single,two FROM salary_rates WHERE branch=?',opening.branch).first(),
   list('SELECT email,choice FROM salary_preferences WHERE opening_id=?',opening.id),
   stmt("SELECT coalesce(sum(amount),0) AS amount FROM salary_payouts WHERE paid_opening_id=? AND source='Kas'",opening.id).first()
  ])
  const pref=Object.fromEntries(preferences.map(p=>[p.email,p.choice]))
  const unique=[...new Map(workers.map(w=>[w.email,w])).values()]
  const rateEach=salaryRate(opening.branch,unique.length,rate)
  const payrollReady=rateEach!==null&&unique.every(w=>w.departed&&w.in_photo&&w.out_photo)
  const pay=payrollReady?unique.map(w=>({email:w.email,name:w.name,amount:rateEach,choice:pref[w.email]||'Simpan'})):[]
  const amount=key=>cashRows.find(r=>r.method===key)?.total||0
  const expense=key=>expenses.reduce((sum,row)=>sum+(row.source===key?row.amount:0),0)
  const totals=closingTotals({openingCash:opening.opening_cash||0,cashSales:amount('Tunai'),qrisSales:amount('QRIS'),transferSales:amount('Transfer'),
   cashExpenses:expense('Kas'),otherExpenses:expense('Lainnya'),salaryTotal:pay.reduce((n,p)=>n+p.amount,0),
   salaryPaidCash:pay.filter(p=>p.choice==='Ambil').reduce((n,p)=>n+p.amount,0),
   oldSalaryPayoutCash:oldPayouts?.amount||0,actualCash,nextChange})
  return {totals,pay,expenses,payrollReady,payrollWarning:payrollReady?'':unique.length>2?'Lebih dari dua karyawan; Bang Sukian perlu memeriksa gaji.':'Lengkapi absensi foto masuk dan pulang. Bang Sukian perlu memeriksa gaji.',workers:unique.map(w=>({name:w.name,email:w.email,arrived:w.arrived,departed:w.departed,choice:pref[w.email]||'Simpan',complete:!!(w.departed&&w.in_photo&&w.out_photo)}))}
 }
 if(action==='finance'){
  if(d.op==='previous'){
   const previous=await stmt("SELECT next_change,closed_at FROM shift_finance WHERE branch=? AND status<>'Buka' ORDER BY closed_at DESC LIMIT 1",b).first()
   return reply({nextChange:previous?.next_change||0,closedAt:previous?.closed_at||null})
  }
  const opening=await stmt(`SELECT r.id,r.branch,r.created,coalesce(f.opening_cash,0) AS opening_cash,f.status,f.summary,f.actual_cash,f.next_change,f.closed_at
   FROM reports r LEFT JOIN shift_finance f ON f.opening_id=r.id WHERE r.branch=? AND r.kind='Buka' ORDER BY r.id DESC LIMIT 1`,b).first()
  check(opening,'Belum ada sesi gerobak.',404)
  if(d.op==='preview'){
   const snapshot=await financeSnapshot(opening,0,0)
   const choice=await stmt('SELECT choice FROM salary_preferences WHERE opening_id=? AND email=?',opening.id,user.email).first()
   const previous=await stmt("SELECT next_change FROM shift_finance WHERE branch=? AND status<>'Buka' AND opening_id<>? ORDER BY closed_at DESC LIMIT 1",b,opening.id).first()
   return reply({...snapshot,opening,choice:choice?.choice||null,previousChange:previous?.next_change||0})
  }
  if(d.op==='expense'){
   check(!finance,'Pengeluaran gerobak dicatat oleh petugas gerobak.',403)
   if(d.openingId!=null)check(d.openingId===opening.id,'Sesi gerobak sudah berubah. Muat ulang sebelum mencatat pengeluaran.',409)
   const name=String(d.name||'').trim(),note=String(d.note||'').trim()
   check(name.length>=2&&name.length<=100&&note.length<=300&&Number.isSafeInteger(d.amount)&&d.amount>0&&d.amount<=999999999&&['Kas','Lainnya'].includes(d.source))
   check(typeof d.id==='string'&&/^[a-f0-9-]{36}$/.test(d.id))
   const result=await stmt("INSERT OR IGNORE INTO daily_expenses(id,branch,opening_id,name,amount,source,note,author) SELECT ?,?,?, ?,?,?,?,? FROM carts WHERE branch=? AND opened=1 AND EXISTS(SELECT 1 FROM shift_finance WHERE opening_id=? AND status='Buka')",d.id,b,opening.id,name,d.amount,d.source,note,user.name,b,opening.id).run()
   check(result.meta.changes,'Pengeluaran sudah tercatat atau gerobak tutup.',409)
   return reply({ok:true})
  }
  if(d.op==='salaryChoice'){
   check(!finance&&['Ambil','Simpan'].includes(d.choice),'Pilih Ambil atau Simpan.',403)
   const shift=await stmt('SELECT id FROM attendance WHERE email=? AND branch=? AND opening_id=? ORDER BY id DESC LIMIT 1',user.email,b,opening.id).first()
   check(shift,'Absen masuk dahulu untuk memilih gaji.',409)
   const result=await stmt("INSERT INTO salary_preferences(opening_id,email,choice) SELECT ?,?,? FROM carts WHERE branch=? AND opened=1 ON CONFLICT(opening_id,email) DO UPDATE SET choice=excluded.choice,created=unixepoch()",opening.id,user.email,d.choice,b).run()
   check(result.meta.changes,'Gerobak sudah tutup.',409)
   return reply({ok:true})
  }
  if(d.op==='rates'){
   check(user.branch==='all','Tarif hanya dapat diubah pemilik.',403)
   check([d.single,d.two].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=9999999),'Tarif tidak valid.')
   await stmt('INSERT INTO salary_rates(branch,single,two,author) VALUES(?,?,?,?) ON CONFLICT(branch) DO UPDATE SET single=excluded.single,two=excluded.two,updated=unixepoch(),author=excluded.author',b,d.single,d.two,user.name).run()
   return reply({ok:true})
  }
  if(d.op==='payrollDetail'){
   check(boss,'Hanya pengelola yang dapat memeriksa gaji.',403)
   const shift=await stmt("SELECT opening_id,summary,status FROM shift_finance WHERE opening_id=? AND branch=? AND status='Menunggu pemeriksaan'",d.openingId,b).first()
   check(shift,'Laporan tidak menunggu pemeriksaan.',409)
   const workers=await list(`SELECT a.email,u.name,a.departed,
    EXISTS(SELECT 1 FROM attendance_photos p WHERE p.attendance_id=a.id AND p.kind='Masuk') AS in_photo,
    EXISTS(SELECT 1 FROM attendance_photos p WHERE p.attendance_id=a.id AND p.kind='Pulang') AS out_photo,
    (SELECT choice FROM salary_preferences WHERE opening_id=? AND email=a.email) AS choice
    FROM attendance a JOIN users u ON u.email=a.email WHERE a.opening_id=? AND a.branch=?`,d.openingId,d.openingId,b)
   const rate=await stmt('SELECT single,two FROM salary_rates WHERE branch=?',b).first()
   return reply({workers,rate,summary:JSON.parse(shift.summary||'{}')})
  }
  if(d.op==='verifyPayroll'){
   check(boss,'Hanya pengelola yang dapat memeriksa gaji.',403)
   const reason=String(d.reason||'').trim()
   check(reason.length>=8&&reason.length<=300,'Tulis alasan verifikasi gaji minimal 8 huruf.')
   const shift=await stmt("SELECT opening_id,summary,status,actual_cash,next_change FROM shift_finance WHERE opening_id=? AND branch=? AND status='Menunggu pemeriksaan'",d.openingId,b).first()
   check(shift,'Laporan tidak menunggu pemeriksaan.',409)
   const existing=await stmt('SELECT count(*) AS n FROM salary_entries WHERE opening_id=?',d.openingId).first()
   check(!existing.n,'Gaji sesi ini sudah dicatat. Koreksi perlu pemeriksaan terpisah.',409)
   const workers=await list('SELECT DISTINCT a.email,u.name FROM attendance a JOIN users u ON u.email=a.email WHERE a.opening_id=? AND a.branch=?',d.openingId,b)
   check(workers.length>0&&workers.length<=6&&Array.isArray(d.entries)&&d.entries.length===workers.length,'Daftar karyawan tidak sesuai absensi.')
   const allowed=new Set(workers.map(w=>w.email)),seen=new Set()
   for(const entry of d.entries){
    check(allowed.has(entry.email)&&!seen.has(entry.email)&&Number.isSafeInteger(entry.amount)&&entry.amount>=0&&entry.amount<=9999999&&['Ambil','Simpan'].includes(entry.choice),'Periksa nominal dan pilihan gaji.')
    seen.add(entry.email)
   }
   const before=JSON.parse(shift.summary||'{}')
   const salaryTotal=d.entries.reduce((n,x)=>n+x.amount,0)
   const salaryPaidCash=d.entries.filter(x=>x.choice==='Ambil').reduce((n,x)=>n+x.amount,0)
   const after=closingTotals({openingCash:before.openingCash,cashSales:before.cashSales,qrisSales:before.qrisSales,transferSales:before.transferSales,
    cashExpenses:before.cashExpenses,otherExpenses:before.otherExpenses,oldSalaryPayoutCash:before.oldSalaryPayoutCash,
    salaryTotal,salaryPaidCash,actualCash:shift.actual_cash,nextChange:shift.next_change})
   after.payrollReady=true;after.payrollVerified=true
   const wages=d.entries.map(x=>({name:workers.find(w=>w.email===x.email).name,amount:x.amount,choice:x.choice}))
   await DB.batch([
    stmt("UPDATE shift_finance SET summary=? WHERE opening_id=? AND branch=? AND status='Menunggu pemeriksaan' AND json_extract(summary,'$.payrollReady')=0",JSON.stringify(after),d.openingId,b),
    ...d.entries.map(x=>stmt("INSERT INTO salary_entries(opening_id,email,branch,amount,choice,paid,source,status) VALUES(?,?,?,?,?,?,?,'Diverifikasi')",d.openingId,x.email,b,x.amount,x.choice,x.choice==='Ambil'?x.amount:0,x.choice==='Ambil'?'Kas':'',)),
    wageNotice(d.openingId),
    stmt(`UPDATE reports SET detail=json_set(detail,'$.finance',json(?),'$.wages',json(?),'$.payrollWarning','')
      WHERE branch=? AND kind='Tutup' AND json_extract(detail,'$.openingId')=?`,JSON.stringify(after),JSON.stringify(wages),b,d.openingId),
    stmt('INSERT INTO finance_corrections(opening_id,actor,reason,before,after) VALUES(?,?,?,?,?)',d.openingId,user.name,reason,JSON.stringify(before),JSON.stringify(after))
   ])
   signalClose(d.openingId,false)
   return reply({ok:true})
  }
  if(d.op==='review'){
   check(boss,'Hanya pengelola yang dapat mengesahkan laporan.',403)
   const result=await stmt("UPDATE shift_finance SET status='Selesai',reviewer=?,reviewed_at=? WHERE opening_id=? AND branch=? AND status='Menunggu pemeriksaan' AND json_extract(summary,'$.payrollReady')=1",user.name,now,d.openingId,b).run()
   check(result.meta.changes,'Laporan sudah berubah.',409)
   return reply({ok:true})
  }
  if(d.op==='payout'){
   check(boss,'Hanya pengelola yang dapat mencairkan gaji.',403)
   check(typeof d.id==='string'&&/^[a-f0-9-]{36}$/.test(d.id)&&Number.isSafeInteger(d.amount)&&d.amount>0&&['Kas','Lainnya'].includes(d.source),'Data pencairan tidak valid.')
   const entry=await stmt('SELECT amount,paid,opening_id,email,branch FROM salary_entries WHERE opening_id=? AND email=? AND branch=?',d.salaryOpeningId,d.email,b).first()
   check(entry,'Gaji tersimpan tidak ditemukan.',404)
   const already=await stmt('SELECT coalesce(sum(amount),0) AS n FROM salary_payouts WHERE opening_id=? AND email=?',entry.opening_id,entry.email).first()
   check(entry.amount-entry.paid-already.n>=d.amount,'Saldo gaji tersimpan tidak cukup.',409)
   if(d.source==='Kas'&&opening.status!=='Buka')check(JSON.parse(opening.summary||'{}').deposit>=d.amount,'Setoran kas tidak cukup untuk pencairan ini.',409)
   const result=await stmt('INSERT OR IGNORE INTO salary_payouts(id,opening_id,email,branch,amount,source,paid_opening_id,author) VALUES(?,?,?,?,?,?,?,?)',d.id,entry.opening_id,entry.email,b,d.amount,d.source,d.source==='Kas'?opening.id:null,user.name).run()
   check(result.meta.changes,'Pencairan sudah tercatat.',409)
   return reply({ok:true})
  }
  check(!d.op,'Operasi tidak dikenal.')
  const history=await list('SELECT f.*,r.created AS opened_at FROM shift_finance f JOIN reports r ON r.id=f.opening_id WHERE f.branch=? ORDER BY f.opening_id DESC LIMIT 30',b)
  const rates=await stmt('SELECT single,two FROM salary_rates WHERE branch=?',b).first()
  const salaries=boss?await list('SELECT s.*,u.name,(SELECT coalesce(sum(amount),0) FROM salary_payouts WHERE opening_id=s.opening_id AND email=s.email) AS cashed FROM salary_entries s JOIN users u ON u.email=s.email WHERE s.branch=? ORDER BY s.created DESC LIMIT 60',b):await list('SELECT s.*,u.name,(SELECT coalesce(sum(amount),0) FROM salary_payouts WHERE opening_id=s.opening_id AND email=s.email) AS cashed FROM salary_entries s JOIN users u ON u.email=s.email WHERE s.branch=? AND s.email=? ORDER BY s.created DESC LIMIT 30',b,user.email)
  return reply({history,rates,salaries})
 }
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
  await ensureCatalog(b)
  const configured=await catalog(b)
  if(d.values){
   check(boss,'Hanya pengelola yang dapat mengatur batas aman.',403)
   const writes=Object.entries(d.values).map(([k,n])=>{
    check(configured.some(item=>item.legacy_key===k),'Barang tidak dikenal.')
    check(Number.isSafeInteger(n)&&n>=1&&n<=999999,'Batas aman harus berupa jumlah positif.')
    return stmt('INSERT INTO inventory_targets(branch,item,target) VALUES(?,?,?) ON CONFLICT(branch,item) DO UPDATE SET target=excluded.target',b,k,n)
   })
   await DB.batch(writes)
  }
  return reply({...Object.fromEntries((await catalog(b)).filter(item=>item.input_type==='number').map(item=>[item.legacy_key,item.target])),...Object.fromEntries((await list('SELECT item,target FROM inventory_targets WHERE branch=?',b)).map(row=>[row.item,row.target]))})
 }
 if(action==='operations'){
  const where=" WHERE (branch=? OR ?='all')"
  const base=[b,b]
  const today=Math.floor((now+25200)/86400)
  const offset=Number.isSafeInteger(d.offset)&&d.offset>=0?d.offset:0
  const txt=(v,n)=>typeof v==='string'?v.trim().slice(0,n):''
  if(d.op){
   check(siteExists)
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
   panel.salaryChoice=await stmt("SELECT p.choice FROM salary_preferences p WHERE p.email=? AND p.opening_id=(SELECT id FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1)",user.email,b).first()
   panel.present=await list('SELECT u.name,a.branch,a.arrived'+shifts+' AND departed IS NULL ORDER BY arrived',...args)
   panel.logs=await list('SELECT a.id,u.name,a.email,a.branch,a.arrived,a.departed'+shifts+' ORDER BY a.id DESC LIMIT 21 OFFSET ?',...args,offset)
  }else check(false)
  return reply({...panel,today,now})
 }
 if(action==='transferProof'){
  check(Number.isSafeInteger(d.id)&&siteExists,'Transaksi tidak valid.')
  const order=await stmt("SELECT proof FROM orders WHERE id=? AND branch=? AND method='Transfer' AND tracking IS NULL AND paid=1",d.id,b).first()
  check(order?.proof,'Foto transfer tidak tersedia.',404)
  return reply(order)
 }
 if(action==='proof'){
  const order=await stmt('SELECT proof,proof_ref FROM orders WHERE id=? AND branch=? AND reported=1',d.id,b).first()
  check(order?.proof,'Bukti tidak tersedia.',404)
  return reply(order)
 }
 if(action==='orders'||action==='pos'){
  const pos=action==='pos'
  if(!pos)await throttle(25)
  const method=pos?(d.method??'Tunai'):'QRIS'
  const transfer=method==='Transfer'
  if(pos)check(['Tunai','Transfer','QRIS'].includes(method),'Metode kasir tidak valid.')
  if(pos&&method!=='Tunai')check(d.confirmed===true,'Periksa dana masuk sebelum mencatat pembayaran.')
  if(transfer){
   check(validProof(d.proof)&&d.proof.startsWith('data:image/jpeg;base64,'),'Lampirkan foto bukti transfer yang valid.')
  }
  check(typeof d.id==='string'&&/^[a-f0-9-]{32,40}$/.test(d.id))
  const entries=Object.entries(d.items||{})
  check(entries.length&&entries.length<=60)
  let total=0
  const usage={}
  const chosenRows=[]
  const items=entries.map(([code,n])=>{
   const row=resolveItem(code)
   check(row&&Number.isInteger(n)&&n>0&&n<=99)
   chosenRows.push(row)
   for(const item of stockIngredients(row))usage[item]=(usage[item]||0)+n
   total+=row.price*n
   return {name:row.kind+' '+row.variant,detail:row.detail||'',note:row.note||'',n,price:row.price}
  })
  const name=String(d.name||'').trim().slice(0,60)
  const address=String(d.address||'').trim().slice(0,400)
  check(pos||(name&&/^(?:\+62|62|0)8[0-9]{7,11}$/.test(d.phone)&&['pickup','delivery'].includes(d.service)&&(d.service!=='delivery'||address.length>=5)))
  if(pos&&method!=='Tunai')check(d.confirmedTotal===total,'Total berubah. Periksa kembali nominal pembayaran.',409)
  const ticket=(pos?'pos':'web')+d.id
  const existing=await stmt('SELECT id FROM orders WHERE ticket=? AND branch=?',ticket,b).first()
  if(!existing){
   const opening=await stmt("SELECT r.stock,r.detail FROM reports r JOIN carts c ON c.branch=r.branch WHERE r.branch=? AND r.kind='Buka' AND c.opened=1 ORDER BY r.id DESC LIMIT 1",b).first()
   if(opening?.stock){
    const ingredients=availableIngredients(JSON.parse(opening.stock),opening.detail)
    for(const row of chosenRows){const missing=ingredientUnavailable(row,ingredients);check(!missing,missing?'Bahan '+missing.replace(' · ',' ')+' habis. Ubah racikan atau pilih gerobak lain.':'Bahan tersedia.',409)}
   }
  }
  const key=pos?null:hex(crypto.getRandomValues(new Uint8Array(32)))
  const fee=pos||d.service==='pickup'?0:null
  // The balance check and reservation share one SQLite write statement.
  const needed=JSON.stringify(usage)
  const inserted=await stmt(`INSERT INTO orders(ticket,branch,source,customer,phone,address,service,items,total,state,tracking,fee,method,paid,note,opening_id,stock_use,proof,proof_ref)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,r.id,?,?,?
    FROM carts c JOIN reports r ON r.id=(SELECT max(id) FROM reports WHERE branch=c.branch AND kind='Buka')
    WHERE c.branch=? AND c.opened=1 AND NOT EXISTS (
      SELECT 1 FROM json_each(?) need
      LEFT JOIN inventory_balance balance ON balance.opening_id=r.id AND balance.item=need.key
      WHERE need.value>coalesce(balance.remaining,0)
    ) ON CONFLICT(ticket) DO NOTHING`,
    ticket,b,pos?'Kasir · '+user.name:'Web',name||'Pelanggan',pos?'':d.phone,pos?'':address,
    pos?'pickup':d.service,JSON.stringify(items),total,pos?'Selesai':'Baru',key,fee,method,+pos,
    String(d.note||'').trim().slice(0,240),needed,transfer?d.proof:null,transfer?crypto.randomUUID():null,b,needed).run()
  const order=await stmt('SELECT id,total,tracking,method FROM orders WHERE ticket=? AND branch=?',ticket,b).first()
  if(!order){
   const [cart]=await cartStatus(list,b,now,true)
   check(cart?.opened,'Gerobak sedang tutup. Silakan pilih gerobak lain.',409)
   check(cart.opening?.products,'Stok buka belum diisi. Pilih gerobak lain.',409)
   const missing=Object.keys(usage).find(k=>usage[k]>(cart.opening.remaining[k]||0))
   check(false,missing?'Stok '+missing.replace(' · ',' ')+' tidak cukup. Kurangi jumlah atau ganti menu.':'Stok berubah. Periksa kembali pesanan.',409)
  }
  if(pos)check(order.method===method&&order.total===total,'Transaksi sudah tercatat dengan pembayaran berbeda. Periksa riwayat pesanan.',409)
  if(!pos&&inserted.meta?.changes&&waitUntil)waitUntil(signalOrders(stmt,list,b,now).catch(()=>console.warn('Push delivery unavailable')))
  return reply({number:'KS-'+order.id,total:order.total,key:order.tracking})
 }
 if(action==='orderHistory'){
  // Scope by creation date in WIB, independent of the live queue limit and status filter.
  const today=wibDay(now),day=d.day===undefined?today:d.day
  check(Number.isSafeInteger(day)&&day>=0&&day<=today,'Pilih tanggal hingga hari ini.')
  const start=day*86400-25200
  const before=d.before??Number.MAX_SAFE_INTEGER
  check(Number.isSafeInteger(before)&&before>0)
  const rows=await list(`SELECT id,branch,created,source='Web' AS online,items,state,paid,method,total,fee,pay_code
    FROM orders WHERE (branch=? OR ?='all') AND created>=? AND created<? AND id<? ORDER BY id DESC LIMIT 51`,
    b,b,start,start+86400,before)
  const more=rows.length>50
  if(more)rows.pop()
  return reply({day,today,before:more?rows[rows.length-1].id:null,rows:rows.map(o=>({...o,
   items:JSON.parse(o.items).map(({name,n,price,detail})=>({name,n,price,detail}))}))})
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
   const notices=finance?await list('SELECT id,branch,opening_id,created FROM team_notifications WHERE recipient=? AND read_at IS NULL ORDER BY id DESC LIMIT 10',user.email):[]
   return reply({today,carts,daily,recent,active:active.n,shifts,queue:queue.n,stars,notices})
  }
  const [carts,orders,reports,shifts,orderCounts]=await Promise.all([
   cartStatus(list,b,now),
   list('SELECT id,branch,source,'+(finance?"'' AS customer,'' AS phone,'' AS address":"customer,phone,address")+',service,items,total,state,created,opening_id,stock_use,tracking IS NOT NULL AS tracked,fee,pay_code,method,reported,paid,received,note,proof_ref FROM orders'+where+" ORDER BY (state IN ('Baru','Diterima','Diproses','Dibuat','Diantar','Sampai','Siap diambil')) DESC,id DESC LIMIT 150",b,b),
   list('SELECT * FROM reports'+where+' ORDER BY id DESC LIMIT 40',b,b),
   list("SELECT a.*,u.name FROM attendance a JOIN users u ON a.email=u.email WHERE (a.branch=? OR ?='all') AND (?=1 OR a.email=?) ORDER BY departed IS NULL DESC,a.id DESC LIMIT 100",b,b,+boss,user.email),
   list('SELECT state,count(*) AS n FROM orders'+where+' GROUP BY state',b,b)
  ])
  return reply({carts,orders,reports,shifts,orderCounts,email:user.email})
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
  check(!finance&&typeof d.photo==='string'&&d.photo.startsWith('data:image/jpeg;base64,')&&d.photo.length<=225000&&validProof(d.photo),'Ambil foto wajah yang jelas sebelum absen.',400)
  const changed=d.start?await stmt("INSERT OR IGNORE INTO attendance(email,branch,opening_id) VALUES(?,?,(SELECT r.id FROM reports r JOIN carts c ON c.branch=r.branch WHERE r.branch=? AND r.kind='Buka' AND c.opened=1 ORDER BY r.id DESC LIMIT 1)) RETURNING id",user.email,b,b).first():
   await stmt('UPDATE attendance SET departed=? WHERE email=? AND branch=? AND departed IS NULL RETURNING id',now,user.email,b).first()
  check(changed,'Absensi sudah berubah. Periksa giliran aktif.',409)
  await stmt('INSERT OR IGNORE INTO attendance_photos(attendance_id,kind,photo) VALUES(?,?,?)',changed.id,d.start?'Masuk':'Pulang',d.photo).run()
 }else if(action==='openCart'){
  check(Number.isSafeInteger(d.openingCash)&&d.openingCash>=0&&d.openingCash<=999999999,'Isi uang pecah awal dengan angka.')
  check(typeof d.changeSource==='string'&&d.changeSource.trim().length<=160,'Periksa sumber uang pecah.')
  const [event]=await DB.batch([
   stmt(`INSERT INTO reports(branch,author,kind,stock,created)
    SELECT branch,?,'Buka','[]',? FROM carts c WHERE branch=?
    AND (opened=0 OR NOT EXISTS(SELECT 1 FROM reports WHERE branch=c.branch AND kind='Buka'))`,user.name,now,b),
   stmt('UPDATE carts SET opened=1 WHERE branch=? AND opened=0',b),
   stmt("INSERT OR IGNORE INTO shift_finance(opening_id,branch,opening_cash,change_source) SELECT id,branch,?,? FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1",d.openingCash,d.changeSource.trim(),b),
   stmt("UPDATE attendance SET opening_id=(SELECT id FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1) WHERE branch=? AND departed IS NULL AND opening_id IS NULL",b,b)
  ])
  check(event.meta.changes,'Gerobak sudah dibuka. Periksa stok buka.',409)
  return reply({at:now})
 }else if(action==='stock'){
  check(['Buka','Tutup'].includes(d.kind))
  await ensureCatalog(b)
  const activeItems=(await catalog(b)).filter(item=>item.item_active&&item.branch_active)
  const short=d.kind==='Buka'&&d.shortOpening===true
  const recorded=short?openingKeys.map(key=>activeItems.find(item=>item.legacy_key===key)).filter(Boolean):activeItems
  const values=recorded.map(item=>{
   const key=item.legacy_key
   const v=String(d.stock?.[key]??'').trim()
   check(v&&v.length<=100)
   if(short)check(/^\d{1,6}$/.test(v),'Isi jumlah stok buka, termasuk 0 jika habis.')
   else if(item.input_type==='condition')check(['Masih banyak','Setengah lagi','Sedikit lagi','Habis total'].includes(v))
   else if(item.input_type==='status')check(['Aman','Beli','Habis'].includes(v))
   else check(/^\d{1,6}$/.test(v),'Isi jumlah barang dengan angka, termasuk 0 jika habis.')
   return [key,v]
  })
  const open=+(d.kind==='Buka')
  let detail=null
  if(short){
   check(Number.isSafeInteger(d.openingId),'Sesi buka tidak valid.')
   const mold=String(d.mold||'').trim()||'-'
   check(mold.length<=160,'Catatan roti berjamur terlalu panjang.')
   values.push([moldKey,mold])
   detail=JSON.stringify({assumed:activeItems.map(i=>i.legacy_key).filter(k=>!openingKeys.includes(k))})
  }
  if(!open){
   const opening=await stmt("SELECT id,created,stock FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1",b).first()
   check(opening&&(!d.openingId||opening.id===d.openingId),'Sesi gerobak sudah berubah.',409)
   const [used,system,sales]=await Promise.all([
    opening?list("SELECT j.key AS item,sum(j.value) AS qty FROM orders o,json_each(o.stock_use) j WHERE o.opening_id=? AND o.paid=1 AND o.state<>'Batal' GROUP BY j.key",opening.id):[],
    opening?list('SELECT item,physical FROM inventory_balance WHERE opening_id=?',opening.id):[],
    opening?list("SELECT method,count(*) AS count,sum(total+coalesce(fee,0)+pay_code) AS total FROM orders WHERE opening_id=? AND paid=1 AND state<>'Batal' GROUP BY method",opening.id):[]
   ])
   const actual=Number(d.finance?.actualCash),change=Number(d.finance?.nextChange)
   check(Number.isSafeInteger(actual)&&actual>=0&&Number.isSafeInteger(change)&&change>=0,'Isi kas aktual dan uang pecah besok.')
   const snapshot=await financeSnapshot({...opening,branch:b,opening_cash:(await stmt('SELECT opening_cash FROM shift_finance WHERE opening_id=?',opening?.id).first())?.opening_cash||0},actual,change)
   check(snapshot.totals.difference===0||typeof d.finance?.varianceNote==='string'&&d.finance.varianceNote.trim().length>=5,'Tulis catatan jika kas tidak cocok.')
   detail=JSON.stringify({openingAt:opening?.created||null,opening:Object.fromEntries(JSON.parse(opening?.stock||'[]')),used:Object.fromEntries(used.map(row=>[row.item,row.qty])),system:Object.fromEntries(system.map(row=>[row.item,row.physical])),sales,openingId:opening.id,expenses:snapshot.expenses.map(({name,amount,source})=>({name,amount,source})),wages:snapshot.pay.map(({name,amount,choice})=>({name,amount,choice})),finance:snapshot.totals,payrollWarning:snapshot.payrollWarning})
   d.financeSnapshot=snapshot
   d.openingId=opening.id
  }
  const targets={...Object.fromEntries(activeItems.map(item=>[item.legacy_key,item.target])),...Object.fromEntries((await list('SELECT item,target FROM inventory_targets WHERE branch=?',b)).map(row=>[row.item,row.target]))}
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
    stmt("UPDATE reports SET stock=?,detail=? WHERE "+pending,JSON.stringify(values),detail,b,d.openingId,b)
   ])
   check(batch.at(-1).meta.changes,'Stok sudah diisi atau gerobak telah ditutup.',409)
   return reply({ok:true,requested:batch.slice(0,-1).filter(r=>r.meta.changes).length})
  }
  const financeWrites=open?[]:[
   stmt("INSERT OR IGNORE INTO shift_finance(opening_id,branch) SELECT id,branch FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1",b),
   stmt("UPDATE shift_finance SET actual_cash=?,next_change=?,summary=?,status='Menunggu pemeriksaan',closed_at=?,variance_note=? WHERE opening_id=(SELECT id FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1) AND status='Buka'",d.financeSnapshot.totals.actualCash,d.financeSnapshot.totals.nextChange,JSON.stringify({...d.financeSnapshot.totals,payrollReady:d.financeSnapshot.payrollReady,payrollVerified:false}),now,String(d.finance.varianceNote||'').trim().slice(0,300),b),
   ...d.financeSnapshot.pay.map(p=>stmt("INSERT OR IGNORE INTO salary_entries(opening_id,email,branch,amount,choice,paid,source,status) SELECT id,?,?, ?,?,?,?,'Menunggu pemeriksaan' FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1",p.email,b,p.amount,p.choice,p.choice==='Ambil'?p.amount:0,p.choice==='Ambil'?'Kas':'',b)),
   wageNotice(d.openingId),
   stmt("INSERT OR IGNORE INTO team_notifications(recipient,branch,opening_id,kind) SELECT email,?,(SELECT id FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1),'Tutup' FROM users WHERE branch='finance'",b,b)
  ]
  const [report,...results]=await DB.batch([
   stmt('INSERT INTO reports(branch,author,kind,stock,detail) SELECT branch,?,?,?,? FROM carts WHERE branch=? AND opened<>?',user.name,d.kind,JSON.stringify(values),detail,b,open),
   ...missing.map(([item,qty])=>stmt("INSERT INTO purchases(branch,item,qty,note,author) SELECT branch,?,?,?,? FROM carts WHERE branch=? AND opened<>? ON CONFLICT DO UPDATE SET qty=excluded.qty WHERE purchases.state='Diminta'",item,String(qty),'Laporan stok '+d.kind.toLowerCase(),user.name,b,open)),
   ...financeWrites,
   stmt('UPDATE carts SET opened=? WHERE branch=? AND opened<>?',open,b,open)
  ])
  check(report.meta.changes,'Status gerobak sudah berubah. Periksa Ringkasan.',409)
  if(!open)signalClose(d.openingId,true)
  return reply({ok:true,requested:results.slice(0,missing.length).filter(r=>r.meta.changes).length})
 }else check(false,'Tidak ditemukan.',404)
 return reply({ok:true})
 }catch(e){return reply({error:e.status?e.message:'Permintaan gagal. Silakan coba lagi.'},e.status||500)}
}
