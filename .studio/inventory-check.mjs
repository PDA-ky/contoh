import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {onRequest} from '../functions/api/[action].js'
import {resolveItem, stockIngredients, stockShortage, availableServings, ingredientRequirements} from '../menu.js'

const db=new DatabaseSync(':memory:')
db.exec(readFileSync('schema.sql','utf8'))
db.exec("INSERT INTO users(email,name,branch,initial) VALUES('test','Local','all',0)")
const token=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('local'))
db.prepare("INSERT INTO sessions VALUES(?,'test',unixepoch()+600)").run(Buffer.from(token).toString('hex'))
const DB={
 prepare(sql){
  const s=db.prepare(sql)
  return {bind(...args){
   return {first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})}
  }}
 },
 batch:stmts=>stmts.map(s=>s.run())
}
const branch='kuta-padang'
async function request(action,body,expected=200){
 const init=body?{method:'POST',headers:{Origin:'http://localhost','Content-Type':'application/json',Cookie:'__Host-syabab=local'},body:JSON.stringify(body)}:{}
 const response=await onRequest({request:new Request('http://localhost/api/'+action,init),env:{DB},params:{action}})
 const result=await response.json()
 assert.equal(response.status,expected,action+' '+JSON.stringify(result))
 return result
}
function basket(items,location=branch){
 return {id:crypto.randomUUID(),branch:location,items,name:'Tes',phone:'081234567890',service:'pickup'}
}
async function current(location=branch){
 return (await request('branches')).find(c=>c.branch===location).opening
}
const bun='Roti · Burger',classic='Roti · Classic',egg='Protein · Telur',patty='Protein · Daging burger'
const statusNames=new Set(['Kertas bungkus','Plastik','Sarung tangan','Clink pembersih kaca','Sabun cuci','Mata pisau','Selada','Timun','Srikaya','Strawberry'])
const groups=(await request('me',{})).materials.Buka
const initial=Object.fromEntries(Object.entries(groups).flatMap(([group,items])=>items.map(item=>[group+' · '+item,['Gas','Daging'].includes(group)?'Masih banyak':statusNames.has(item)?'Aman':'1'])))
Object.assign(initial,{[bun]:2,'Roti · Bandung':10,[classic]:1,'Tortila · Mini':1,'Tortila · Sedang':2,'Tortila · Besar':3,[egg]:3,[patty]:1})
async function open(location){
 const {at}=await request('openCart',{branch:location,openingCash:0,changeSource:''})
 assert(at)
 const {id}=db.prepare('SELECT max(id) AS id FROM reports WHERE branch=?').get(location)
 await request('stock',{branch:location,kind:'Buka',openingId:id,stock:initial})
}
const purchase=item=>db.prepare('SELECT qty,state FROM purchases WHERE branch=? AND item=?').get(branch,item)
const ingredients=code=>stockIngredients(resolveItem(code))
assert.deepEqual(ingredients('kebab-sedang~telur|pedas'),['Tortila · Sedang',egg])
assert.deepEqual(ingredients('kebab-spesial-komplit'),['Tortila · Besar',egg])
assert.deepEqual(ingredients('omelet-daging-abon'),[egg,patty])
assert.deepEqual(ingredients('bandung-coklat.keju/pandan~putih'),['Roti · Bandung'])
await request('pos',basket({'burger-telur-abon':1}),409)
await open('aphen')
await open(branch)
assert.equal(availableServings(resolveItem('roti-bulat-coklat'),(await current()).remaining),2)
assert.equal(availableServings(resolveItem('kebab-kecil'),(await current()).remaining),1)
assert.equal(availableServings(resolveItem('kebab-sedang'),(await current()).remaining),2)
assert.equal(availableServings(resolveItem('kebab-besar'),(await current()).remaining),3)
assert.equal(availableServings(resolveItem('omelet-abon'),(await current()).remaining),3)
const adjustment={branch,item:egg,delta:-1,id:crypto.randomUUID()}
await request('adjustStock',adjustment)
await request('adjustStock',adjustment)
assert.equal((await current()).remaining[egg],2)
await request('adjustStock',{branch,item:egg,delta:1,id:crypto.randomUUID()})
assert.equal((await current()).remaining[egg],3)
assert.equal(purchase('Roti Burger'),undefined)
const shared={'burger-telur-abon':1,'roti-bulat-coklat':2}
assert.equal(stockShortage(shared,initial),bun)
await request('orders',basket(shared),409)
assert.equal((await current()).remaining[bun],2)
const pos=basket({'burger-daging-abon':1})
const sale=await request('pos',pos)
assert.deepEqual(await request('pos',pos),sale)
assert.equal((await current()).remaining[bun],1)
assert.equal((await current()).remaining[patty],0)
assert.equal(purchase('Daging burger').qty,'1')
assert.equal((await current('aphen')).remaining[bun],2)
await request('pos',basket({'burger-daging-abon':1}),409)
assert.equal(purchase('Roti Burger'),undefined)
const web=basket({'burger-telur-abon':1})
const order=await request('orders',web)
assert.deepEqual(await request('orders',web),order)
assert.equal((await current()).products.bulat,false)
assert.equal((await current()).remaining[egg],2)
assert.equal(purchase('Roti Burger'),undefined)
const id=Number(order.number.slice(3))
await request('status',{branch,id,before:'Baru',state:'Batal'})
assert.equal((await current()).remaining[egg],3)
assert.equal((await current()).remaining[bun],1)
const last=await request('orders',basket({'roti-bulat-coklat':1}))
const number=Number(last.number.slice(3))
const ref=crypto.randomUUID()
db.prepare("UPDATE orders SET reported=1,state='Diterima',proof_ref=? WHERE id=?").run(ref,number)
await request('paid',{branch,id:number,amount:last.total,ref})
assert.equal((await current()).remaining[bun],0)
assert.equal(purchase('Roti Burger').qty,'10')
assert.equal((await current()).products.burger,false)
const race=await Promise.allSettled([
 request('orders',basket({'roti-biasa-coklat':1})),
 request('pos',basket({'roti-biasa-keju':1}))
])
assert.equal(race.filter(r=>r.status==='fulfilled').length,1)
assert.match(race.find(r=>r.status==='rejected').reason.message,/Stok Roti Classic tidak cukup/)
assert.equal((await current()).remaining[classic],0)
await request('targets',{branch,values:{
 [bun]:10,'Roti · Bandung':10,[classic]:2,'Tortila · Mini':7,'Tortila · Sedang':2,'Tortila · Besar':3
}})
await request('pos',basket({'kebab-kecil':1}))
assert.equal(purchase('Tortila Mini').qty,'7')
db.prepare("UPDATE purchases SET state='Dibeli',qty='4' WHERE branch=? AND item='Tortila Mini'").run(branch)
const delivery=db.prepare("SELECT id FROM purchases WHERE branch=? AND item='Tortila Mini'").get(branch)
await request('operations',{branch,page:'Belanja',op:'receiveStock',id:delivery.id})
assert.equal((await current()).remaining['Tortila · Mini'],4)
await request('operations',{branch,page:'Belanja',op:'receiveStock',id:delivery.id},409)
const held=await request('orders',basket({'kebab-sedang':2}))
db.exec("UPDATE carts SET opened=0 WHERE branch='kuta-padang'")
await request('pos',basket({'omelet-abon':1}),409)
await open(branch)
await request('status',{branch,id:Number(held.number.slice(3)),before:'Baru',state:'Batal'})
assert.equal((await current()).remaining['Tortila · Sedang'],2)
await request('pos',basket({'kebab-kecil':1}))
assert.equal(purchase('Tortila Mini').qty,'4')
assert.equal(purchase('Tortila Mini').state,'Diterima')
assert.equal((await current()).remaining[bun],2)
assert.equal((await current()).remaining[patty],1)
assert.equal((await current()).remaining[classic],1)
const closing={...initial,
 'Stok sisa · Mayones':'1','Stok sisa · Saus tomat':'0','Stok sisa · Keju':'0',
 'Roti · Burger':'4','Roti · Bandung':'1','Roti · Classic':'1',
 'Tortila · Mini':'2','Tortila · Sedang':'9','Tortila · Besar':'7',
 'Protein · Daging burger':'11','Protein · Telur':'5',
 'Sayur · Selada':'Habis','Sayur · Timun':'Habis',
 'Selai · Srikaya':'Beli',
 'Daging · Kondisi daging kebab':'Habis total',
 'Gas · Gas Kompor':'Setengah lagi','Gas · Gas Masak Daging Kebab':'Habis total'
}
await request('stock',{branch,kind:'Tutup',stock:{...closing,'Stok sisa · Mayones':''}},400)
await request('stock',{branch,kind:'Tutup',stock:closing,finance:{actualCash:0,nextChange:0,varianceNote:'Periksa kas dummy'}})
assert.equal(purchase('Saus tomat').state,'Diminta')
assert.equal(purchase('Keju').state,'Diminta')
assert.equal(purchase('Srikaya').state,'Diminta')
assert.equal(purchase('daging kebab').state,'Diminta')
assert.equal(purchase('Mayones'),undefined)
assert.equal(purchase('Gas Gas Kompor'),undefined)
assert.equal(purchase('Gas Gas Masak Daging Kebab').state,'Diminta')
assert.equal(db.prepare("SELECT count(*) AS n FROM reports WHERE branch=? AND kind='Tutup'").get(branch).n,1)
const closingDetail=JSON.parse(db.prepare("SELECT detail FROM reports WHERE branch=? AND kind='Tutup'").get(branch).detail)
assert.equal(closingDetail.opening[bun],'2')
assert.equal(closingDetail.system[classic],1)
assert(closingDetail.openingAt)
await request('stock',{branch,kind:'Tutup',stock:closing,finance:{actualCash:0,nextChange:0,varianceNote:'Periksa kas dummy'}},409)
console.log('OK: recipes, branches, opening, combined stock, retry, reservation, cancellation, physical sale, purchases, oversell and reset')

// Exercise both checkout paths with every spread, including the legacy code names.
const spreads=[
 ['nanas','nanas','Nanas'],['pandan','pandan','Pandan'],['srikaya-kuning','srikaya','Srikaya'],
 ['strawberry','stroberi','Strawberry'],['blue-berry','beri','Blue Berry'],['coklat','coklat','Meses'],
 ['kacang','kacang','Kacang'],['keju','keju','Keju']
]
const breads={}
for(const [slug,key,stock] of spreads){
 const premium=['keju','kacang'].includes(key)
 for(const [code,base] of [['roti-biasa-'+slug+'~putih',13000],['bandung-'+key+'/'+key+'~sucok',18000]]){
  const row=resolveItem(code)
  assert.equal(row.price,base+(premium?5000:0))
  assert(ingredientRequirements(row).includes('Selai · '+stock))
  breads[code]=1
 }
}
Object.assign(initial,{[classic]:20,'Roti · Bandung':20})
await open(branch)
for(const action of ['orders','pos'])assert.equal((await request(action,basket(breads))).total,268000)
for(const key of [classic,'Roti · Bandung'])assert.equal((await current()).remaining[key],4)
assert.equal(resolveItem('bandung-coklat.keju/beri.kacang~putih.sucok').price,23000)
db.prepare('UPDATE carts SET opened=0 WHERE branch=?').run(branch)
Object.assign(initial,{'Selai · Strawberry':'Habis','Selai · Blue Berry':0,'Stok sisa · Susu putih':0})
await open(branch)
for(const action of ['orders','pos']){
 for(const code of ['roti-biasa-strawberry~sucok','bandung-beri/beri~sucok','roti-biasa-nanas~putih']){
  await request(action,basket({[code]:1}),409)
 }
 assert.equal((await request(action,basket({'roti-biasa-nanas~sucok':1,'bandung-pandan/pandan~':1}))).total,31000)
}
for(const key of [classic,'Roti · Bandung'])assert.equal((await current()).remaining[key],18)
console.log('OK: eight spreads per bread, both channels, premium mix, unavailable spreads and optional milk')

// A Classic mix consumes one loaf, checks both spreads and charges the premium once.
const combos=['coklat','srikaya','pandan','beri','nanas','stroberi','keju','kacang']
for(const [i,a] of combos.entries())for(const b of combos.slice(i+1)){
 const mix=resolveItem('classic-mix-'+a+'.'+b+'~putih')
 assert.equal(mix.price,['keju','kacang'].includes(b)?18000:13000)
 assert.deepEqual(stockIngredients(mix),[classic])
 assert.equal(ingredientRequirements(mix).filter(k=>k.startsWith('Selai · ')).length,2)
}
assert.equal(resolveItem('classic-mix-nanas.nanas~'),undefined)
for(const action of ['pos','orders']){
 await request(action,basket({'classic-mix-pandan.stroberi~sucok':1}),409)
 await request(action,basket({'classic-mix-beri.nanas~':1}),409)
 assert.equal((await request(action,basket({'classic-mix-coklat.keju~sucok':1,'classic-mix-pandan.nanas~':1}))).total,31000)
}
assert.equal((await current()).remaining[classic],14)
console.log('OK: 28 Classic combinations, stock, both channels and premium charged once')
