import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {onRequest} from '../functions/api/[action].js'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('schema.sql','utf8'))
db.exec("INSERT INTO users(email,name,branch,initial) VALUES ('local','Kasir uji','all',0)")
db.prepare('INSERT INTO sessions VALUES(?,?,unixepoch()+600)').run(Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('demo'))).toString('hex'),'local')
const DB={batch:stmts=>stmts.map(s=>s.run()),prepare(sql){
 const s=db.prepare(sql)
 return {first:()=>s.get(),bind(...args){return {first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})}}}
}}

import {createServer} from 'node:http'
db.exec(`CREATE TABLE IF NOT EXISTS push_keys(id INTEGER PRIMARY KEY CHECK(id=1),private_key TEXT NOT NULL,public_key TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS push_devices(endpoint TEXT PRIMARY KEY,session TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS orders_web_id ON orders(source,id);`)
async function api(action,data){
 const request=new Request('http://localhost/api/'+action,{method:'POST',headers:{'Content-Type':'application/json',Origin:'http://localhost',Cookie:'__Host-syabab=demo'},body:JSON.stringify(data)})
 return onRequest({waitUntil:()=>{},request,env:{DB},params:{action}})
}
const server=createServer(async(req,res)=>{
 const pathname=req.url.split('?')[0]
 if(pathname.startsWith('/api/')){
  let body=''
  for await(const chunk of req)body+=chunk
  const r=pathname==='/api/branches'?await onRequest({request:new Request('http://localhost/api/branches'),env:{DB},params:{action:'branches'}}):await api(pathname.split('/')[2],JSON.parse(body||"{}"))
  res.writeHead(r.status,{'Content-Type':'application/json'})
  res.end(await r.text())
  return
 }
 const file=['/dashboard','/bayar','/menu'].includes(pathname)?pathname.slice(1)+'.html':pathname.slice(1)
 if(!/^(assets\/)?[a-z0-9.-]+\.(js|css|webmanifest|html|woff2|svg|png|jpg|webp)$/.test(file)){res.writeHead(404);res.end();return}
 const mime={js:'text/javascript',css:'text/css',webmanifest:'application/manifest+json',html:'text/html',svg:'image/svg+xml',woff2:'font/woff2',jpg:'image/jpeg',png:'image/png',webp:'image/webp'}
 try{const bytes=readFileSync(file);res.writeHead(200,{'Content-Type':mime[file.split('.').at(-1)]+'; charset=utf-8'});res.end(bytes)}
 catch{res.writeHead(404);res.end()}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launchPersistentContext('',{channel:'chrome',headless:true})

let p
try{
 const branch='kuta-padang'
 db.exec('UPDATE carts SET opened=0')
 const keys=(await (await api('me',{})).json()).openingKeys
 assert.equal((await api('openCart',{branch,openingCash:0,changeSource:''})).status,200)
 const openingId=db.prepare('SELECT max(id) id FROM reports WHERE branch=?').get(branch).id
 const stock=Object.fromEntries(keys.map(k=>[k,30]))
 assert.equal((await api('stock',{branch,kind:'Buka',openingId,stock,shortOpening:true,mold:'-'})).status,200)
 for(const width of [320,390,1366]){
  p=await browser.newPage()
  p.setDefaultTimeout(4500)
  const errors=[]
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  await p.setViewportSize({width,height:840})
  await p.emulateMedia({reducedMotion:'reduce'})
  const click=x=>p.locator(x).first().click()
  const noOverflow=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.goto(origin+'/dashboard')
  await p.waitForSelector('.overview')
  await click('nav [data-page=Kasir]')
  await click('#outlets [data-branch=kuta-padang]')

  const count=()=>db.prepare('SELECT count(*) n FROM orders').get().n
  const before=count()
  const units=()=>db.prepare("SELECT remaining FROM inventory_balance WHERE opening_id=? AND item='Tortila · Mini'").get(openingId).remaining
  const start=units()
  const label=async value=>{await p.fill('#bill-label',value);await click('[data-apply]')}
  const tab=n=>click('[data-bill="'+n+'"]')
  const plus='#manage-bill [data-step="1"]'
  const total=async n=>assert.equal(await p.textContent('#total'),'Rp'+n+'.000')
  await click('#rename-bill')
  await label('Andi')
  await click('[data-food=kebab]')
  await click('[data-heat=pedas]')
  await p.fill('#kitchen','Potong dua')
  await click('#custom [data-step="1"]')
  await click('#custom [data-step="1"]')
  await click('#add-food')
  await total(36)
  await click('#new-bill')
  await p.fill('#bill-label','andi')
  assert(await p.isDisabled('[data-apply]'))
  await label('Rina')
  assert(await p.locator('#lines[data-dirty]').count())
  await click('[data-food=burger]')
  await click('#add-food')
  await click('[data-payment=Transfer]')
  const photo=await p.screenshot()
  await p.locator('#proof-gallery').setInputFiles({name:'demo.png',mimeType:'image/png',buffer:photo})
  await p.waitForSelector('#proof-preview:visible')
  await tab(1)
  await total(36)
  assert(await p.isHidden('#proof-panel'))
  await click('#split-bill')
  await click(plus)
  await click('[data-cancel]')
  await total(36)
  await click('#split-bill')
  assert(await p.isDisabled('[data-apply]'))
  await click(plus)
  await click(plus)
  await click(plus)
  assert(await p.isDisabled('[data-apply]'))
  await click('#manage-bill [data-step="-1"]')
  await click('#manage-bill [data-step="-1"]')
  await p.fill('#bill-label','Maya')
  assert.equal(await p.textContent('#left-total'),'Rp24.000')
  assert.equal(await p.textContent('#new-total'),'Rp12.000')
  await click('[data-apply]')
  await total(12)
  assert.match(await p.textContent('#lines'),/Potong dua/)
  assert.equal(count(),before)
  assert.equal(units(),start)
  await tab(1)
  await total(24)
  await p.fill('#cash','50000')
  await tab(3)
  assert.equal(await p.inputValue('#cash'),'')
  await noOverflow()
  await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
  await tab(2)
  assert(await p.isVisible('#proof-preview'))
  await click('#pay')
  await p.getByText('Dana sudah masuk',{exact:true}).click()
  await p.waitForSelector('.transfer-receipt[open]')
  await p.keyboard.press('Escape')
  await total(24)
  assert.equal(await p.inputValue('#cash'),'50.000')
  for(let i=0;i<2;i++){
   if(i)await click('#denoms button')
   await click('#pay')
   await p.getByText('Pembayaran diterima',{exact:true}).click()
   await click('#custom .done button')
  }
  assert.equal(count(),before+3)
  assert.equal(units(),start-3)
  const rows=db.prepare('SELECT customer,total,items,method,proof FROM orders ORDER BY id DESC LIMIT 3').all()
  assert.deepEqual(rows.map(o=>[o.customer,o.total,o.method,!!o.proof]),[['Maya',12000,'Tunai',false],['Andi',24000,'Tunai',false],['Rina',12000,'Transfer',true]])
  assert.equal(JSON.parse(rows[1].items)[0].n,2)
  assert.equal(JSON.parse(rows[0].items)[0].note,'Potong dua')
  assert.match(rows[0].items,/Pedas/)
  assert.equal(await p.locator('[data-bill]').count(),1)
  assert.deepEqual(errors,[])
  console.log('OK split bills, draft switching, receipt isolation, cash and transfer',width)
  await p.close()
 }
}catch(e){console.error((await p?.locator('body').innerText())?.slice(-430));throw e}
finally{await browser.close();server.close()}
