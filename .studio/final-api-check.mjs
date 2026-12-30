import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {onRequest} from '../functions/api/[action].js'

const db=new DatabaseSync(':memory:')
db.exec(readFileSync('schema.sql','utf8'))
for(const [email,name,branch] of [['boss','Fandi','all'],['finance','Sukian','finance'],['harun','Harun','kuta-padang'],['kholid','Kholid','kuta-padang']]){
 db.prepare('INSERT INTO users(email,name,branch,initial) VALUES(?,?,?,0)').run(email,name,branch)
 const token=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email))).toString('hex')
 db.prepare('INSERT INTO sessions VALUES(?,?,unixepoch()+3600)').run(token,email)
}
const DB={prepare(sql){const s=db.prepare(sql);return {first:()=>s.get(),all:()=>({results:s.all()}),run:()=>({meta:s.run()}),bind(...args){return {first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})}}}},batch:stmts=>stmts.map(s=>s.run())}
async function call(action,body,user='boss',status=200){
 const request=new Request('http://localhost/api/'+action,{method:'POST',headers:{Origin:'http://localhost','Content-Type':'application/json',Cookie:'__Host-syabab='+user},body:JSON.stringify(body)})
 const response=await onRequest({request,env:{DB},params:{action},waitUntil:()=>{}})
 const data=await response.json()
 assert.equal(response.status,status,action+' '+JSON.stringify(data))
 return data
}
const branch='kuta-padang'
const me=await call('me',{})
assert.equal(me.catalog[branch].length,39)
await call('settings',{branch:'all',op:'editItem',site:branch,id:'Stok sisa · Mayones',name:'Mayones segar',group:'Bahan umum',unit:'botol',type:'number',image:'',active:true,target:2})
const corrected=(await call('settings',{branch:'all'})).items.find(x=>x.branch===branch&&x.id==='Stok sisa · Mayones')
assert.equal(corrected.name,'Mayones segar')
assert.equal(corrected.legacy_key,'Stok sisa · Mayones')
const added=await call('settings',{branch:'all',op:'addItem',site:branch,name:'Garam',group:'Bahan umum',unit:'bungkus',type:'number',image:'',target:1})
assert.match(added.id,/^[a-f0-9-]{36}$/)
await call('settings',{branch:'all',op:'addBranch',id:'uji-gerobak',name:'Gerobak Uji',location:'Jl. Uji No. 1',phone:'6281234567890'})
await call('settings',{branch:'all',op:'editBranch',id:'uji-gerobak',name:'Gerobak Uji Baru',location:'Jl. Uji No. 2',phone:'6281234567890',active:false})
assert.equal(db.prepare("SELECT active FROM branch_settings WHERE id='uji-gerobak'").get().active,0)
await call('settings',{branch:'all'},'harun',403)

await call('openCart',{branch,openingCash:50000,changeSource:'Dari saldo uang pecah kemarin'})
const open=db.prepare("SELECT id,created FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1").get(branch)
const catalog=(await call('me',{})).catalog[branch].filter(x=>x.item_active&&x.branch_active)
const initial=Object.fromEntries(catalog.map(item=>[item.legacy_key,item.input_type==='condition'?'Masih banyak':item.input_type==='status'?'Aman':'10']))
await call('stock',{branch,kind:'Buka',openingId:open.id,stock:initial})
db.prepare("INSERT INTO attendance(email,branch,opening_id,arrived,departed) VALUES(?,?,?,?,?)").run('harun',branch,open.id,open.created,open.created)
const attendance=db.prepare('SELECT id FROM attendance WHERE email=?').get('harun').id
db.prepare('INSERT INTO attendance_photos VALUES(?,?,?)').run(attendance,'Masuk','dummy-photo-in')
db.prepare('INSERT INTO attendance_photos VALUES(?,?,?)').run(attendance,'Pulang','dummy-photo-out')
await call('finance',{branch,op:'salaryChoice',choice:'Ambil'},'harun')
await call('finance',{branch,op:'expense',id:crypto.randomUUID(),name:'Es batu',amount:30000,source:'Kas',note:'Hari ini'},'harun')
for(const [method,total] of [['Tunai',500000],['QRIS',200000]])db.prepare("INSERT INTO orders(ticket,branch,source,items,total,state,opening_id,method,paid) VALUES(?,?,'POS','[]',?,'Selesai',?,?,1)").run(crypto.randomUUID(),branch,total,open.id,method)
const preview=await call('finance',{branch,op:'preview'})
assert.equal(preview.payrollReady,true)
assert.equal(preview.totals.expectedCash,430000)
const close={branch,kind:'Tutup',stock:initial,finance:{actualCash:420000,nextChange:50000,varianceNote:'Kas kurang Rp10.000, perlu diperiksa'}}
await call('stock',close)
const report=db.prepare("SELECT detail FROM reports WHERE branch=? AND kind='Tutup' ORDER BY id DESC LIMIT 1").get(branch)
assert.equal(JSON.parse(report.detail).finance.deposit,370000)
assert.equal(db.prepare('SELECT amount,paid FROM salary_entries WHERE opening_id=?').get(open.id).paid,90000)
assert.equal(db.prepare('SELECT status FROM shift_finance WHERE opening_id=?').get(open.id).status,'Menunggu pemeriksaan')
assert.equal(db.prepare('SELECT count(*) n FROM team_notifications WHERE kind=\'Tutup\' AND opening_id=?').get(open.id).n,1)
await call('stock',close,'boss',409)
await call('finance',{branch,op:'review',openingId:open.id},'finance')
assert.equal(db.prepare('SELECT status FROM shift_finance WHERE opening_id=?').get(open.id).status,'Selesai')
await call('openCart',{branch,openingCash:50000,changeSource:'Saldo kemarin'})
const next=db.prepare("SELECT id FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1").get(branch).id
await call('stock',{branch,kind:'Buka',openingId:next,stock:initial})
for(const email of ['harun','kholid']){
 db.prepare('INSERT INTO attendance(email,branch,opening_id,arrived,departed) VALUES(?,?,?,unixepoch(),unixepoch())').run(email,branch,next)
 const id=db.prepare('SELECT id FROM attendance WHERE email=? ORDER BY id DESC').get(email).id
 db.prepare('INSERT INTO attendance_photos VALUES(?,?,?)').run(id,'Masuk','dummy-in')
 db.prepare('INSERT INTO attendance_photos VALUES(?,?,?)').run(id,'Pulang','dummy-out')
 await call('finance',{branch,op:'salaryChoice',choice:'Simpan'},email)
}
const saved=await call('finance',{branch,op:'preview'})
assert.equal(saved.payrollReady,true)
assert.equal(saved.totals.salaryTotal,100000)
assert.equal(saved.totals.salarySaved,100000)
assert.equal(saved.totals.expectedCash,50000)
await call('stock',{branch,kind:'Tutup',stock:initial,finance:{actualCash:50000,nextChange:0,varianceNote:''}})
const beforePayout=JSON.parse(db.prepare('SELECT summary FROM shift_finance WHERE opening_id=?').get(next).summary)
assert.equal(beforePayout.deposit,50000)
await call('finance',{branch,op:'payout',id:crypto.randomUUID(),salaryOpeningId:next,email:'harun',amount:20000,source:'Kas'},'finance')
const afterPayout=JSON.parse(db.prepare('SELECT summary FROM shift_finance WHERE opening_id=?').get(next).summary)
assert.equal(afterPayout.deposit,30000)
assert.equal(afterPayout.postCloseSalaryCash,20000)
assert.equal(afterPayout.operatingResult,beforePayout.operatingResult)
await call('openCart',{branch,openingCash:0,changeSource:''})
const third=db.prepare("SELECT id FROM reports WHERE branch=? AND kind='Buka' ORDER BY id DESC LIMIT 1").get(branch).id
await call('stock',{branch,kind:'Buka',openingId:third,stock:initial})
db.prepare('INSERT INTO attendance(email,branch,opening_id,arrived) VALUES(?,?,?,unixepoch())').run('harun',branch,third)
await call('stock',{branch,kind:'Tutup',stock:initial,finance:{actualCash:0,nextChange:0,varianceNote:''}})
assert.equal(JSON.parse(db.prepare('SELECT summary FROM shift_finance WHERE opening_id=?').get(third).summary).payrollReady,false)
await call('finance',{branch,op:'review',openingId:third},'finance',409)
const detail=await call('finance',{branch,op:'payrollDetail',openingId:third},'finance')
assert.equal(detail.workers.length,1)
await call('finance',{branch,op:'verifyPayroll',openingId:third,reason:'Absensi pulang terlewat, sudah diverifikasi',entries:[{email:'harun',amount:90000,choice:'Simpan'}]},'finance')
await call('finance',{branch,op:'verifyPayroll',openingId:third,reason:'Ulangi verifikasi',entries:[{email:'harun',amount:90000,choice:'Simpan'}]},'finance',409)
assert.equal(JSON.parse(db.prepare('SELECT summary FROM shift_finance WHERE opening_id=?').get(third).summary).salarySaved,90000)
await call('finance',{branch,op:'review',openingId:third},'finance')
console.log('OK: catalog IDs, branch archive, access, opening cash, expenses, wage, cash difference, saved wage, payout and review')

// Short opening, itemized expenses, two workers taking different payment options.
db.prepare("UPDATE users SET name='Jasman' WHERE email='kholid'").run()
await call('openCart',{branch,openingCash:50000,changeSource:'Uang pecah'})
const id=db.prepare('SELECT max(id) id FROM reports WHERE branch=?').get(branch).id
const counts=Object.fromEntries(me.openingKeys.map((key,i)=>[key,[9,10,2,20,20,20,0,15][i]]))
const short={branch,kind:'Buka',shortOpening:true,openingId:id,stock:counts,mold:'-'}
await call('stock',{...short,stock:{...counts,'Protein · Telur':''}},'harun',400)
await call('stock',short,'harun')
const savedOpening=JSON.parse(db.prepare('SELECT stock FROM reports WHERE id=?').get(id).stock)
assert.equal(savedOpening.length,9)
assert.deepEqual(savedOpening.at(-1),['Pemeriksaan · Roti yang berjamur','-'])
const testBasket={branch,items:{'bandung-beri/beri~putih':1},id:crypto.randomUUID(),name:'Tes',service:'pickup',phone:'081234567890'}
const reserved=await call('orders',testBasket)
await call('status',{branch,id:Number(reserved.number.slice(3)),before:'Baru',state:'Batal'})
await call('pos',{branch,id:crypto.randomUUID(),items:{'burger-daging-abon':1}},'harun',409)
for(const email of ['harun','kholid']){
 const event=db.prepare('INSERT INTO attendance(email,branch,opening_id,arrived,departed) VALUES(?,?,?,unixepoch(),unixepoch())').run(email,branch,id)
 for(const kind of ['Masuk','Pulang'])db.prepare('INSERT INTO attendance_photos VALUES(?,?,?)').run(event.lastInsertRowid,kind,'dummy')
 await call('finance',{branch,op:'salaryChoice',choice:email==='harun'?'Ambil':'Simpan'},email)
}
for(const [name,amount] of [['Srikaya dan meses',46000],['Telur',28000],['Mayones',25000],['Air',6000]]){
 const entry={branch,op:'expense',openingId:id,id:crypto.randomUUID(),name,amount,source:'Kas'}
 await call('finance',entry,'harun')
 await call('finance',entry,'harun',409)
}
db.prepare("INSERT INTO orders(ticket,branch,source,items,total,state,opening_id,method,paid) VALUES(?,?,'POS','[]',405000,'Selesai',?,'Tunai',1)").run(crypto.randomUUID(),branch,id)
const finish={branch,kind:'Tutup',stock:initial,openingId:id,finance:{actualCash:300000,nextChange:50000,varianceNote:''}}
await call('stock',finish,'harun')
await call('stock',finish,'harun',409)
const closed=JSON.parse(db.prepare("SELECT detail FROM reports WHERE kind='Tutup' AND branch=? ORDER BY id DESC LIMIT 1").get(branch).detail)
assert.equal(closed.expenses.length,4)
for(const [k,v] of Object.entries({sales:405000,cashExpenses:105000,salaryTotal:100000,salaryPaidCash:50000,salarySaved:50000,expectedCash:300000,difference:0,deposit:250000,operatingResult:200000}))assert.equal(closed.finance[k],v,k)
assert.deepEqual(closed.wages.find(w=>w.name==='Jasman'),{name:'Jasman',amount:50000,choice:'Simpan'})
const harun=(await call('alerts',{after:0,wage:true},'harun')).wage
assert.equal(harun.choice,'Ambil')
assert.equal(harun.amount,50000)
const jasman=await call('notifications',{read:harun.id},'kholid')
assert.equal(jasman[0].choice,'Simpan')
assert.equal(jasman[0].amount,50000)
assert.equal(jasman.filter(w=>w.opening_id===id).length,1)
assert.equal((await call('notifications',{},'harun'))[0].id,harun.id)
assert.equal((await call('notifications',{read:harun.id},'harun')).some(w=>w.id===harun.id),false)
assert.equal((await call('notifications',{},'finance')).some(w=>w.kind==='Gaji'),false)
console.log('OK: eight counts, mold, web stock, itemized expenses, cash reconciliation and private salary alerts')

// Exercise the web push handler without contacting real devices.
const handlers={},shown=[]
let unread=[{...jasman[0],created:Math.floor(Date.now()/1000)}]
const registration={getNotifications:async()=>[],showNotification:async(title,options)=>shown.push({title,options})}
runInNewContext(readFileSync('team-sw.js','utf8'),{
 self:{registration,clients:{matchAll:async()=>[]},addEventListener:(type,fn)=>handlers[type]=fn},
 fetch:async()=>({ok:true,json:async()=>unread})
})
const simulate=()=>handlers.push({waitUntil:task=>task})
await simulate()
assert.match(shown[0].title,/Rp50.000/)
assert.match(shown[0].options.body,/tetap di kas/)
assert.equal(shown[0].options.data.page,'Keuangan')
unread=[]
await simulate()
assert.equal(shown[1].options.data.page,'Pesanan')
console.log('OK: simulated salary and order push notifications')

// Counter transfers require explicit verification and are never counted as cash.
await call('openCart',{branch,openingCash:0,changeSource:''})
const shift=db.prepare('SELECT max(id) id FROM reports WHERE branch=?').get(branch).id
await call('stock',{...short,openingId:shift,stock:{...counts,'Protein · Daging burger':5}})
const spicy='burger-daging-abon~daging.selada.timun.tomat.abon.merah.pedas.mayo!sangat'
const transfer={branch,id:crypto.randomUUID(),method:'Transfer',confirmed:true,confirmedTotal:12000,
 proof:'data:image/jpeg;base64,'+Buffer.from([255,216,255,224,0,255,217]).toString('base64'),items:{[spicy]:1}}
for(const invalid of [{proof:''},{proof:'data:image/jpeg;base64,AAAA'},{confirmed:false},{method:'Lainnya'},{items:{[spicy.replace('!sangat','!tidak')]:1}}]){
 await call('pos',{...transfer,...invalid},'harun',400)
}
await call('pos',{...transfer,confirmedTotal:100},'harun',409)
const sale=await call('pos',transfer,'harun')
assert.equal((await call('pos',transfer,'harun')).number,sale.number)
await call('pos',{...transfer,method:'Tunai'},'harun',409)
const lookup={branch,id:Number(sale.number.slice(3))}
await call('transferProof',{...lookup,branch:'aphen'},'harun',403)
await call('transferProof',lookup,'anon',401)
assert.equal((await call('transferProof',lookup,'finance')).proof,transfer.proof)
assert.match(db.prepare('SELECT items FROM orders WHERE id=?').get(lookup.id).items,/Sangat pedas/)
await call('pos',{branch,id:crypto.randomUUID(),items:{'kebab-kecil~daging.merah!tidak':1}},'harun')
await call('orders',{branch,id:crypto.randomUUID(),name:'Uji',phone:'081234567890',service:'pickup',items:{'omelet-abon~abon.merah.pedas.mayo!sedang':1}})
const counterQR={branch,id:crypto.randomUUID(),items:{'kebab-kecil':2},method:'QRIS',confirmedTotal:24000,confirmed:true}
await call('pos',{...counterQR,confirmed:false},'harun',400)
await call('pos',{...counterQR,confirmedTotal:12000},'harun',409)
const qrSale=await call('pos',counterQR,'harun')
assert.equal((await call('pos',counterQR,'harun')).number,qrSale.number)
await call('stock',{branch,kind:'Tutup',stock:initial,openingId:shift,finance:{actualCash:12000,nextChange:0,varianceNote:''}})
const totals=JSON.parse(db.prepare('SELECT summary FROM shift_finance WHERE opening_id=?').get(shift).summary)
for(const [k,v] of Object.entries({sales:48000,cashSales:12000,qrisSales:24000,transferSales:12000,expectedCash:12000,difference:0}))assert.equal(totals[k],v,k)
console.log('OK: manual transfer, scoped photo, retry, sauce validation, web order and cash separation')

// The daily WhatsApp export must not depend on the live queue's 150-row window.
await call('orderHistory',{branch:'aphen'},'harun',403)
await call('orderHistory',{branch:'all'},'harun',403)
const dayId=(await call('orderHistory',{branch:'all'},'finance')).day
const boundary=dayId*86400-25200
const insert=db.prepare("INSERT INTO orders(branch,source,created,items,state,total,phone,customer,address,proof) VALUES (?,'Web',?,?,'Baru',13000,'private','private','private','private')")
const sample=JSON.stringify([{name:'Test',detail:'Mix',n:1,price:13000,note:'private'}])
const yesterday=insert.run(branch,boundary-1,sample).lastInsertRowid
const other=insert.run('aphen',boundary,sample).lastInsertRowid
const expected=Array.from({length:155},()=>insert.run(branch,boundary,sample).lastInsertRowid)
const found=new Set()
let cursor
do{
 const page=await call('orderHistory',{branch,day:dayId,before:cursor},'harun')
 assert(!JSON.stringify(page).includes('private'))
 for(const row of page.rows){
  assert.equal(row.branch,branch)
  assert(!found.has(row.id))
  found.add(row.id)
 }
 cursor=page.before
}while(cursor)
assert(expected.every(id=>found.has(id)))
assert(!found.has(yesterday)&&!found.has(other))
console.log('OK: paginated history, WIB midnight, private fields, per-branch permissions')

const previousDay=await call('orderHistory',{branch,day:dayId-1},'harun')
assert(previousDay.rows.some(row=>row.id===yesterday))
assert(previousDay.rows.every(row=>row.created>=boundary-86400&&row.created<boundary&&row.branch===branch))
for(const day of [dayId+1,-1,dayId-0.5,null,'2026-12-01'])await call('orderHistory',{branch,day},'harun',400)
await call('orderHistory',{branch:'all',day:dayId-1},'harun',403)
console.log('OK: prior dates, invalid dates, QRIS amount, confirmation, idempotency and cash separation')
