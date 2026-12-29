import jsQR from 'jsqr'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {onRequest} from '../functions/api/[action].js'
import {chromium} from 'playwright-core'
import path from 'node:path'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('schema.sql','utf8'))
const fake=await crypto.subtle.importKey('raw',Buffer.from('test-only'),'PBKDF2',false,['deriveBits'])
const digest=Buffer.from(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:Buffer.from('local'),iterations:100000},fake,256)).toString('hex')
db.prepare("INSERT INTO users(email,name,branch,initial,salt,digest) VALUES ('local','Fandi Amin','all',0,'local',?)").run(digest)
db.prepare('INSERT INTO sessions VALUES(?,?,unixepoch()+600)').run(Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('demo'))).toString('hex'),'local')
const DB={batch:stmts=>stmts.map(s=>s.run()),prepare(sql){
 const s=db.prepare(sql)
 return {first:()=>s.get(),bind(...args){return {first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})}}}
}}

import {createServer} from 'node:http'
db.exec(`CREATE TABLE IF NOT EXISTS push_keys(id INTEGER PRIMARY KEY CHECK(id=1),private_key TEXT NOT NULL,public_key TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS push_devices(endpoint TEXT PRIMARY KEY,session TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS orders_web_id ON orders(source,id);`)
const pending=[]
const pushUrl='https://fcm.googleapis.com/fcm/send/test-demo'
let pushes=0
globalThis.fetch=async url=>{assert.equal(url,pushUrl);pushes++;return new Response(null,{status:201})}
async function api(action,data){
 const request=new Request('http://localhost/api/'+action,{method:'POST',headers:{'Content-Type':'application/json',Origin:'http://localhost',Cookie:'__Host-syabab=demo'},body:JSON.stringify(data)})
 return onRequest({waitUntil:x=>pending.push(x),request,env:{DB},params:{action}})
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
const browser=await chromium.launchPersistentContext('',{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
try{
 const p=await browser.newPage();await p.setViewportSize({width:1366,height:900})
 const cdp=await p.context().newCDPSession(p)
 await cdp.send('Page.enable')
 p.setDefaultTimeout(6500)
 p.on('dialog',d=>d.accept())
 p.on('pageerror',e=>console.error('Error',e))
 p.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 const snap=async name=>{await p.waitForTimeout(780);await p.screenshot({path:'.studio/orders-'+name+'.png'})}

 const branch='aphen'
 db.exec("UPDATE carts SET opened=0 WHERE branch='aphen'")
 await p.goto(origin+'/dashboard')
 await p.waitForSelector('.overview')
 const before=Math.floor(Date.now()/1000)
 await p.click('[data-sheet=Buka][data-branch=aphen]')
 await p.waitForSelector('.opening-dialog')
 await p.click('.opening-dialog .primary')
 await p.waitForSelector('#sheet .opening-stamp')
 const opening=db.prepare('SELECT * FROM reports WHERE branch=?').get(branch)
 assert(opening.created>=before)
 assert.equal(db.prepare('SELECT opened FROM carts WHERE branch=?').get(branch).opened,1)
 assert.equal((await api('openCart',{branch,openingCash:0,changeSource:''})).status,409)
 console.log('Pressed at',await p.textContent('.opening-stamp'))
 await p.click('#discard')
 await p.click('#Isi')
 await p.waitForSelector('#sheet input')
 await p.evaluate(()=>{
  for(const i of document.querySelectorAll('#sheet input[type=number]'))i.value=i.name.endsWith('Classic')?'0':'12'
  for(const i of document.querySelectorAll('#sheet select'))i.value='Masih banyak'
  for(const i of document.querySelectorAll('#sheet input[type=radio][value=Aman]'))i.checked=true
 })
 await p.waitForTimeout(1300)
 await p.click('.stock-save button')
 await p.waitForSelector('.report-list')
 const share=await p.locator('.share-stock a').first().getAttribute('href')
 assert.match(decodeURIComponent(share),/Perlu dibeli/)
 assert.match(decodeURIComponent(share),/Gas Kompor/)
 const saved=db.prepare('SELECT * FROM reports WHERE branch=?').get(branch)
 assert.equal(saved.created,opening.created)
 assert.equal(JSON.parse(saved.stock).length,39)
 await p.click('nav [data-page=Ringkasan]')
 await p.waitForSelector('.initial-item')
 assert.equal(await p.locator('.initial-item').count(),26)
 await p.setViewportSize({width:390,height:844})
 await p.evaluate(()=>document.querySelector('#notice').hidden=true)
 await snap('buka')
 assert(await p.evaluate(()=>Array.from(document.querySelectorAll('.initial-item .stock-img>*')).every(i=>i.getBoundingClientRect().width<=35&&i.getBoundingClientRect().height<=35)))
 await p.setViewportSize({width:1350,height:820})
 await snap('buka-desktop')
 await p.setViewportSize({width:390,height:844})
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390)
 await p.click('nav [data-page=Stok]')
 await p.click('#Tutup')
 await p.waitForSelector('#sheet [data-stock-field]')
 assert.equal(await p.locator('#sheet [data-stock-field]').count(),39)
 assert.equal(await p.locator('#sheet .stock-entry button').count(),0)
 await p.locator('#sheet').scrollIntoViewIfNeeded()
 await p.waitForTimeout(550)
 await p.screenshot({path:'.studio/stok-tutup-hp.png'})
 const pub=await browser.newPage()
 pub.on('pageerror',e=>console.error(e))
 pub.setDefaultTimeout(6000)
 await pub.setViewportSize({width:390,height:844})
 await pub.goto(origin+'/index.html')
 const panel=pub.locator('#opening-list')
 await panel.locator('button').first().waitFor()
 const payload=await pub.evaluate(async()=>await(await fetch('/api/branches')).json())
 assert.equal(payload[0].opening.products.biasa,false)
 assert(!('entries' in payload[0].opening))
 assert(!('author' in payload[0]))
 await pub.evaluate(()=>window.scrollTo(0,document.getElementById('opening-list').getBoundingClientRect().top+scrollY-115))
 await pub.waitForTimeout(950)
 await pub.screenshot({path:'.studio/buka-hp.png'})
 await panel.locator('button').first().click()
 assert.equal(await pub.inputValue('#branch'),'aphen')
 assert.match(await pub.locator('#menu-kebab .menu-stock').textContent(),/Mini 12 · Sedang 12 · Besar 12/)
 await pub.screenshot({path:'.studio/stok-menu-hp.png'})
 db.exec("UPDATE reports SET created=created-86400")
 const yesterday=await pub.evaluate(async()=>await(await fetch('/api/branches')).json())
 assert.equal(yesterday[0].opening.today,false)
 db.exec("UPDATE carts SET opened=0 WHERE branch='aphen'")
 const closed=await pub.evaluate(async()=>await(await fetch('/api/branches')).json())
 assert.equal(closed[0].opening,undefined)
 console.log('Opening event, stock count, restart, public menu and dates OK')
}finally{await browser.close();server.close()}
