import {resolveItem} from '../../menu.js'
const branches=['aphen','kuta-padang']
const materials={
 Buka:{Roti:['Burger','Bandung','Classic'],Tortila:['Mini','Sedang','Besar'],Protein:['Daging burger','Telur'],Pemeriksaan:['Roti yang berjamur']},
 Tutup:{'Stok sisa':['Mayones','Saus tomat','Saus cabai','Tisu','Meses','Mentega','Keju','Abon','Kotak kebab baru','Susu putih','Susu coklat','Kertas bungkus','Plastik','Sarung tangan','Clink pembersih kaca','Sabun cuci','Mata pisau'],Roti:['Burger','Bandung','Classic'],Daging:['Kondisi daging kebab'],Tortila:['Mini','Sedang','Besar'],Protein:['Daging burger','Telur'],Sayur:['Selada','Timun','Tomat'],Selai:['Nanas','Pandan','Srikaya','Strawberry','Blue Berry','Meses','Kacang','Keju'],Gas:['Kondisi gas']}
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
export async function onRequest({request:r,env:{DB},params}){
 try{
 const action=params.action
 const stmt=(sql,...args)=>args.length?DB.prepare(sql).bind(...args):DB.prepare(sql)
 const list=async(...args)=>(await stmt(...args).all()).results
 if(action==='branches'&&r.method==='GET')return reply(await list('SELECT * FROM carts'))
 check(r.method==='POST'&&r.headers.get('Origin')===new URL(r.url).origin&&r.headers.get('Content-Type')?.startsWith('application/json'), 'Permintaan ditolak.',403)
 const raw=await r.text()
 check(raw.length<=32000)
 const d=JSON.parse(raw)
 const now=Math.floor(Date.now()/1000)
 async function throttle(max){
  const bucket=Math.floor(now/300)
  const id=action+':'+bucket+':'+await hash(r.headers.get('CF-Connecting-IP')||'')
  const row=await stmt('INSERT INTO limits VALUES(?,1) ON CONFLICT(id) DO UPDATE SET n=n+1 RETURNING n',id).first()
  check(row.n<=max,'Terlalu banyak percobaan. Tunggu lima menit.',429)
  if(row.n===1)await stmt('DELETE FROM limits WHERE id LIKE ?',action+':'+(bucket-1)+':%').run()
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
  if(action==='me')return reply({name:user.name,branch:user.branch,initial:user.initial,materials})
  check(!user.initial,'Ganti kata sandi dahulu.',403)
 }
 const b=d.branch
 const finance=user?.branch==='finance'
 const boss=user?.branch==='all'||finance
 check(!finance||action==='data','Akses baca saja.',403)
 check(branches.includes(b)||(boss&&b==='all'&&action==='data'))
 check(!user||boss||user.branch===b,'Gerobak tidak sesuai.',403)
 if(action==='orders'||action==='pos'){
  const pos=action==='pos'
  if(!pos)await throttle(25)
  check(typeof d.id==='string'&&/^[a-f0-9-]{32,40}$/.test(d.id))
  const entries=Object.entries(d.items||{})
  check(entries.length&&entries.length<=60)
  let total=0
  const items=entries.map(([code,n])=>{
   const row=resolveItem(code)
   check(row&&Number.isInteger(n)&&n>0&&n<=99)
   total+=row.price*n
   return {name:row.kind+' '+row.variant,detail:row.detail||'',note:row.note||'',n,price:row.price}
  })
  const name=String(d.name||'').trim().slice(0,60)
  const address=String(d.address||'').trim().slice(0,400)
  check(pos||(name&&/^(?:\+62|62|0)8[0-9]{7,11}$/.test(d.phone)&&['pickup','delivery'].includes(d.service)&&(d.service!=='delivery'||address.length>=5)))
  const ticket=(pos?'pos':'web')+d.id
  await stmt("INSERT OR IGNORE INTO orders(ticket,branch,source,customer,phone,address,service,items,total,state) SELECT ?,?,?,?,?,?,?,?,?,? FROM carts WHERE branch=? AND opened=1",ticket,b,pos?'Kasir · '+user.name:'Web',name||'Pelanggan',pos?'':d.phone,pos?'':address,pos?'pickup':d.service,JSON.stringify(items),total,pos?'Selesai':'Baru',b).run()
  const order=await stmt('SELECT id,total FROM orders WHERE ticket=? AND branch=?',ticket,b).first()
  check(order,'Gerobak sedang tutup. Silakan pilih gerobak lain.',409)
  return reply({number:'KS-'+order.id,total:order.total})
 }
 if(action==='data'){
  const where=" WHERE (branch=? OR ?='all')"
  if(d.summary){
   // Group by the order's local date in Meulaboh (UTC+7).
   const today=Math.floor((now+25200)/86400)
   const [carts,daily,recent,active,shifts]=await Promise.all([
    list('SELECT * FROM carts'+where+' ORDER BY branch',b,b),
    list(`SELECT CAST((created+25200)/86400 AS INTEGER) AS day,
      COUNT(*) AS orders, SUM(state='Selesai') AS done,
      SUM(CASE WHEN state='Selesai' THEN total ELSE 0 END) AS revenue
      FROM orders`+where+' AND created>=? GROUP BY day',b,b,(today-13)*86400-25200),
    list('SELECT id,branch,source,total,state,created FROM orders'+where+' ORDER BY id DESC LIMIT 4',b,b),
    stmt("SELECT COUNT(*) AS n FROM orders"+where+" AND state IN ('Baru','Diproses')",b,b).first(),
    list(`SELECT u.name,a.branch FROM attendance a JOIN users u ON u.email=a.email
      WHERE (a.branch=? OR ?='all') AND (?=1 OR a.email=?) AND departed IS NULL ORDER BY a.arrived`,b,b,+boss,user.email)
   ])
   return reply({today,carts,daily,recent,active:active.n,shifts})
  }
  const [carts,orders,reports,shifts]=await Promise.all([
   list('SELECT * FROM carts'+where,b,b),
   list('SELECT id,branch,source,'+(finance?"'' AS customer,'' AS phone,'' AS address":"customer,phone,address")+',service,items,total,state,created FROM orders'+where+" ORDER BY (state IN ('Baru','Diproses')) DESC,id DESC LIMIT 150",b,b),
   list('SELECT * FROM reports'+where+' ORDER BY id DESC LIMIT 40',b,b),
   list("SELECT a.*,u.name FROM attendance a JOIN users u ON u.email=a.email WHERE (a.branch=? OR ?='all') AND (?=1 OR a.email=?) ORDER BY departed IS NULL DESC,a.id DESC LIMIT 100",b,b,+boss,user.email)
  ])
  return reply({carts,orders,reports,shifts,email:user.email})
 }
 if(action==='status'){
  check(['Diproses','Selesai','Batal'].includes(d.state))
  const result=await stmt("UPDATE orders SET state=? WHERE id=? AND branch=? AND state IN ('Baru','Diproses') AND state=?",d.state,d.id,b,d.before).run()
  check(result.meta.changes,'Pesanan sudah berubah.')
 }else if(action==='shift'){
  if(d.start)await stmt('INSERT OR IGNORE INTO attendance(email,branch) VALUES(?,?)',user.email,b).run()
  else await stmt('UPDATE attendance SET departed=? WHERE email=? AND branch=? AND departed IS NULL',now,user.email,b).run()
 }else if(action==='stock'){
  check(['Buka','Tutup'].includes(d.kind))
  const values=Object.entries(materials[d.kind]).flatMap(([group,fields])=>fields.map(field=>{
   const key=group+' · '+field
   const v=String(d.stock?.[key]??'').trim()
   check(v&&v.length<=100)
   if(['Gas','Daging'].includes(group))check(['Masih banyak','Setengah lagi','Sedikit lagi','Habis total'].includes(v))
   if(d.kind==='Buka'&&group!=='Pemeriksaan')check(/^\d{1,6}$/.test(v))
   return [key,v]
  }))
  await DB.batch([stmt('INSERT INTO reports(branch,author,kind,stock) VALUES(?,?,?,?)',b,user.name,d.kind,JSON.stringify(values)),stmt('UPDATE carts SET opened=? WHERE branch=?',+(d.kind==='Buka'),b)])
 }else check(false,'Tidak ditemukan.',404)
 return reply({ok:true})
 }catch(e){return reply({error:e.status?e.message:'Permintaan gagal. Silakan coba lagi.'},e.status||500)}
}
