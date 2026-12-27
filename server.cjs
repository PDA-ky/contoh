'use strict'
const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {randomUUID}=require('node:crypto')
const {resolveItem,branches}=require('./menu.js')
const wifi=process.argv.includes('--wifi')
const funnel=process.argv.includes('--funnel')
if(wifi&&funnel)throw Error('Pilih salah satu mode pratinjau.')
const port=funnel?1954:Number(process.env.PORT||1953)
let host=funnel?'127.0.0.1':process.env.HOST||'127.0.0.1'
const subnet=new (require('node:net').BlockList)()
if(wifi){
  const adapter=Object.entries(require('node:os').networkInterfaces())
    .filter(([name])=>/^(wi-?fi|wlan)( |$)/i.test(name))
    .flatMap(([,addresses])=>addresses)
    .find(ip=>ip.family==='IPv4'&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.address))
  if(!adapter)throw Error('Sambungkan laptop ke Wi-Fi lokal terlebih dahulu.')
  host=adapter.address
  const mask=adapter.netmask.split('.')
  const network=host.split('.').map((n,i)=>Number(n)&Number(mask[i])).join('.')
  subnet.addSubnet(network,Number(adapter.cidr.split('/')[1]))
}
// Phone previews use disposable test data and never open the orders file.
const db=new DatabaseSync(wifi||funnel?':memory:':process.env.KS_DB||path.join(__dirname,'orders.sqlite'))
db.exec('CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, number TEXT UNIQUE NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL)')
db.exec('CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, created TEXT DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL)')
if(process.argv.includes('--messages')){
  for(const row of db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 100').all()){
    const d=JSON.parse(row.details)
    console.log(row.created+' UTC',branches[d.branch]||'Umum',d.name,d.phone)
    console.log(d.message)
  }
  process.exit(0)
}
if(process.argv.includes('--orders')){
  for(const row of db.prepare('SELECT * FROM orders ORDER BY rowid DESC LIMIT 100').all()){
    const d=JSON.parse(row.details)
    console.log(row.number,row.created+' UTC',branches[d.branch],d.service,d.name,d.phone,d.address,d.note)
    console.table(d.lines)
    console.log('Subtotal Rp'+d.total.toLocaleString('id-ID'))
  }
  process.exit(0)
}
const local=wifi||funnel||process.env.KS_LIVE!=='1'
const text=(val,max)=>typeof val==='string'&&val.length<=max?val.trim():null
const phonePattern=/^(?:\+62|62|0)8[0-9]{7,11}$/
function message(body){
  const name=text(body.name,60),phone=text(body.phone,20),message=text(body.message,1000)
  const {branch}=body
  if(!name||!message||!phonePattern.test(phone)||typeof branch!=='string'||(branch&&!Object.hasOwn(branches,branch)))return
  if(funnel)return {local,preview:true}
  db.prepare('INSERT INTO messages(details) VALUES (?)').run(JSON.stringify({name,phone,branch,message}))
  return {local}
}
function order(body){
  const {id,items,branch,service}=body
  if(!Object.hasOwn(branches,branch)||!['delivery','pickup'].includes(service)||typeof id!=='string'||!/^[0-9a-f-]{36}$/.test(id))return
  const name=text(body.name,60), phone=text(body.phone,20), note=text(body.note,240)
  const address=service==='delivery'?text(body.address,300):''
  if(!name||!phonePattern.test(phone)||note===null||address===null||(service==='delivery'&&address.length<5))return
  if(!items||typeof items!=='object'||!Object.keys(items).length)return
  const lines=[]
  let total=0
  for(const [code,qty] of Object.entries(items)){
    const row=resolveItem(code)
    if(!row||!row.kind||!row.variant||!row.detail||!Number.isInteger(qty)||qty<1||qty>99)return
    lines.push({product:row.kind,variant:row.variant,recipe:row.detail,note:row.note,price:row.price,qty})
    total+=qty*row.price
  }
  if(funnel)return {number:'DEMO',total,local,preview:true}
  const details=JSON.stringify({branch,service,name,phone,note,address,lines,total})
  const prev=db.prepare('SELECT number,details FROM orders WHERE id=?').get(id)
  if(prev)return prev.details===details?{number:prev.number,total,local}:null
  const number='KS-'+randomUUID().slice(0,8).toUpperCase()
  db.prepare('INSERT INTO orders(id,number,details) VALUES (?,?,?)').run(id,number,details)
  return {number,total,local}
}
const files=['index.html','tentang.html','kontak.html','site.js','app.js','menu.js','racik.js','racik.css','stage.css','stage.js','styles.css','motion.js','video/Kebab-Syabab.mp4']
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.mp4':'video/mp4'}
const server=http.createServer(async(req,res)=>{
  function json(status,value){
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(JSON.stringify(value))
  }
  try{
    if(wifi&&(!subnet.check(req.socket.remoteAddress)||req.headers.host!==host+':'+port))return json(403,{})
    const url=new URL(req.url,'http://localhost')
    if(req.method==='POST'&&['/api/orders','/api/messages'].includes(url.pathname)){
      if(req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')return json(403,{error:'Permintaan ditolak.'})
      let raw=''
      req.setEncoding('utf8')
      for await(const part of req){
        raw+=part
        if(raw.length>12000)return json(413,{error:'Data terlalu besar.'})
      }
      let payload
      try{payload=JSON.parse(raw)}catch{}
      if(url.pathname==='/api/messages'){
        const result=payload&&message(payload)
        return result?json(201,result):json(400,{error:'Periksa kembali isi pesan.'})
      }
      const result=payload&&order(payload)
      return result?json(201,result):json(400,{error:'Periksa kembali data pesanan.'})
    }
    const file=url.pathname.slice(1)||'index.html'
    if(!['GET','HEAD'].includes(req.method)||(!files.includes(file)&&!/^assets\/[a-z0-9-]+\.(woff2|webp|svg)$/.test(file)))return json(404,{})
    const src=path.join(__dirname,file)
    if(!fs.existsSync(src))return json(404,{})
    const size=fs.statSync(src).size
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
    const start=range?Number(range[1]):0,end=range?.[2]?Math.min(Number(range[2]),size-1):size-1
    if(start>end)return json(416,{})
    if(range)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
    res.writeHead(range?206:200,{'Content-Type':types[path.extname(file)],'Content-Length':end-start+1,'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'})
    if(req.method==='HEAD')return res.end()
    fs.createReadStream(src,{start,end}).on('error',()=>res.destroy()).pipe(res)
  }catch(err){console.error(err.message);if(!res.headersSent)json(500,{error:'Terjadi gangguan saat menyimpan data.'})}
})
server.listen(port,host,()=>console.log('Kebab Syabab http://'+host+':'+server.address().port+'/'))
