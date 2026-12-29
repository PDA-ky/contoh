import assert from 'node:assert/strict'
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
assert.equal(db.prepare('SELECT count(*) n FROM team_notifications WHERE opening_id=?').get(open.id).n,1)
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
