'use strict'
// Harga dalam rupiah. Satu kode mewakili satu kombinasi yang dapat dipesan.
// Keep the original key for saved carts and orders.
const branches = {aphen:'Gerobak Alphen','kuta-padang':'Gerobak Kuta Padang'}
const menu = []
function savory(group,kind,options){
  for (const [variant,price] of Object.entries(options)) {
    menu.push({group,kind,variant,price:price*1000})
  }
}
savory('kebab','Kebab',{'Kecil':12,'Sedang':16,'Besar':20,'Spesial Komplit':24})
savory('burger','Burger',{'Telur Abon':12,'Daging Abon':12,'Telur Daging Abon':16,'Spesial Komplit':20})
savory('omelet','Omelet',{'Abon':12,'Daging Abon':16,'Komplit':20})
function bread(kind,price,flavors){
  const group=kind==='Roti Bulat'?'bulat':kind==='Roti Biasa'?'biasa':'bakar'
  const mix=kind==='Roti Bandung'
  flavors.forEach(a=>{
    menu.push({group,kind,price:price*1000,variant:mix?'Single · '+a:a})
    // Legacy carts encoded two separate single fillings as "Mix".
    if(mix)for(const b of flavors)if(a!==b)menu.push({group,kind,price:price*1000,variant:'Mix · '+a+' + '+b})
  })
}
const regular=['Coklat','Srikaya Kuning','Pandan','Strawberry','Nanas']
bread('Roti Bandung',18,[...regular,'Blue Berry'])
bread('Roti Bandung',23,['Keju','Kacang'])
bread('Roti Biasa',13,['Coklat','Srikaya Kuning','Pandan','Blue Berry','Nanas','Strawberry'])
bread('Roti Biasa',18,['Keju','Kacang'])
bread('Roti Bulat',8,regular)
bread('Roti Bulat',10,['Keju','Kacang'])
for(const row of menu)row.code=(row.kind+'-'+row.variant).toLowerCase().replace(/[^a-z0-9]+/g,'-')

// Both the browser and server rebuild a recipe from the menu and allowed ingredients.
const parts={
  kulit:'Kulit kebab',alas:'Roti wijen',atas:'Roti wijen',roti:'Roti bakar',tengah:'Roti tengah',tutup:'Roti bakar',
  selada:'Selada',timun:'Timun',tomat:'Tomat',telur:'Telur',daging:'Daging',
  keju:'Keju',abon:'Abon',merah:'Saus tomat',pedas:'Saus pedas',mayo:'Mayones',
  mentega:'Mentega',coklat:'Coklat',srikaya:'Srikaya Kuning',pandan:'Pandan',beri:'Blue Berry',
  nanas:'Nanas',kacang:'Kacang',stroberi:'Strawberry',putih:'Susu putih',sucok:'Susu coklat'
}
const extras={keju:3000,abon:2000,telur:4000}
const catalog=new Map(menu.map(r=>[r.code,r]))
const bandungFlavors=menu.filter(r=>r.group==='bakar'&&r.variant.startsWith('Single')).map(r=>({
  key:Object.keys(parts).find(k=>parts[k]===r.variant.slice(9)),price:r.price
}))
// Preserve legacy order codes and stock keys while sharing labels and artwork in both checkouts.
const isToastGroup=group=>group==='biasa'||group==='bakar'
const toastFlavorName=key=>({coklat:'Meses',beri:'Blueberry',srikaya:'Srikaya'})[key]||parts[key]
const flavorNames=keys=>keys.map(toastFlavorName).join(' + ')
// One Classic loaf, two distinct fillings. Preserve the original codes for singles.
const classicFlavors=menu.filter(r=>r.group==='biasa').map(row=>({key:recipe(row).flavor[0],price:row.price,row}))
function classicRow(keys){
  const selected=classicFlavors.filter(f=>keys.includes(f.key))
  if(selected.length===1)return selected[0].row
  const flavor=selected.map(f=>f.key)
  return {group:'biasa',kind:'Roti Biasa',variant:'Mix · '+(flavorNames(flavor)||'Pilih rasa'),
    price:Math.max(classicFlavors[0].price,...selected.map(f=>f.price)),
    fillings:[flavor],code:'classic-mix-'+flavor.join('.')}
}
for(const [i,a] of classicFlavors.entries())for(const b of classicFlavors.slice(i+1)){
  const row=classicRow([a.key,b.key])
  catalog.set(row.code,row)
}
const toastAtlas='/assets/lapis.webp?v=roti8'
// Each toast piece is cut from the same sheet so the edges line up when it closes.
const toastTiles=['bakar','biasa','tengah','roti','coklat','stroberi','pandan','srikaya','nanas','beri','keju','kacang']
function toastCrop(key){
  const i=toastTiles.indexOf(key),row=Math.floor(i/2)
  const [y,h]=[[35,219],[278,158],[473,171],[668,150],[843,157],[1023,155]][row]
  return [i%2*656,y,656,h]
}
function toastSprite(key){
  if(key==='mentega')return '<span class="butter-glaze"></span>'
  const [x,y,w,h]=toastCrop(key)
  return '<span aria-hidden="true" class="cutout art-'+key+'" style="aspect-ratio:'+w+'/'+h+';background-image:url('+toastAtlas+');background-size:200% '+119900/h+'%;background-position:'+x*100/w+'% '+y*100/(1199-h)+'%"></span>'
}

function toastStock(row,key,remaining,ingredients){
  const empty=availableServings(row,remaining)===0||!partAvailable(row,key,ingredients)
  return {empty,label:empty?'Habis':ingredients?'Tersedia':'Pilih gerobak'}
}
function firstToast(options,remaining,ingredients){
  return options.find(row=>{
    const {flavor}=recipe(row)
    return flavor.length===1&&!toastStock(row,flavor[0],remaining,ingredients).empty
  })||options[0]
}
function toastMilk(row,ingredients){
  return recipe(row).defaults.filter(key=>partAvailable(row,key,ingredients))
}

function bandungRow(floors){
  // Canonical order within a filling, but never interchange the two floors.
  const selected=floors.map(keys=>bandungFlavors.filter(f=>keys.includes(f.key)))
  const fillings=selected.map(list=>list.map(f=>f.key))
  const modes=fillings.map(keys=>keys.length===2?'Mix':'Single')
  const same=fillings[0].join('.')===fillings[1].join('.')
  return {group:'bakar',kind:'Roti Bandung',fillings,
    variant:same?modes[0]+' · '+flavorNames(fillings[0]):modes[0]+' atas · '+modes[1]+' bawah',
    price:Math.max(bandungFlavors[0].price,...selected.flat().map(f=>f.price)),
    code:'bandung-'+fillings.map(keys=>keys.join('.')).join('/')}
}
function bandungFromCode(base){
  if(!base.startsWith('bandung-'))return
  const floors=base.slice(8).split('/').map(s=>s.split('.'))
  if(floors.length!==2||floors.some(keys=>keys.length>2))return
  const row=bandungRow(floors)
  if(row.code===base&&row.fillings.every(keys=>keys.length))return row
}
function recipe(row){
  const {group,variant}=row
  const toast=group==='bakar'||group==='biasa'
  const sweet=group==='bulat'||toast
  const full=variant.includes('Komplit')
  const flavor=row.fillings?row.fillings.flat():sweet?variant.replace(/^(Mix|Single) · /,'').split(' + ').map(name=>Object.keys(parts).find(k=>parts[k]===name)):[]
  const fillings=row.fillings||(group==='bakar'?[[flavor[0]],[flavor[1]||flavor[0]]]:[flavor])
  const butter=toast&&flavor.some(k=>k==='coklat'||k==='keju')
  const base=toast?'roti':{burger:'alas',kebab:'kulit',omelet:'telur',bulat:'alas'}[group]
  const top=toast?'tutup':{burger:'atas',bulat:'atas'}[group]
  const veggies=group==='burger'?['selada','timun','tomat']:['selada','timun']
  const sauces=sweet?['putih','sucok']:['merah','pedas','mayo']
  const groups=sweet?[['Susu',sauces]]:[
    ['Sayur',veggies],['Pelengkap',['keju','abon']],['Saus',sauces]
  ]
  const included=sweet?[]:[
    ...veggies,...sauces,
    ...(group==='kebab'||full||variant.includes('Daging')?['daging']:[]),
    ...(group!=='omelet'&&(full||variant.includes('Telur'))?['telur']:[]),
    ...(group!=='kebab'||full?['abon']:[]),...(full?['keju']:[])
  ]
  const protein=group==='kebab'?['daging','telur']:included.filter(k=>['daging','telur'].includes(k))
  const keys=[...protein,...groups.flatMap(g=>g[1])]
  const defaults=keys.filter(k=>included.includes(k)||k==='putih')
  return {sweet,groups,keys,defaults,included,base,top,flavor,fillings,butter,sauces,protein}
}
function priceExtra(row,spec,chosen,key){
  if(spec.included.includes(key))return 0
  if(row.group==='kebab'&&key==='telur'&&!chosen.includes('daging'))return 0
  return extras[key]||0
}
function toastLayers([upper,lower],milk){
  const spread=keys=>[...(keys.some(k=>k==='coklat'||k==='keju')?['mentega']:[]),...keys]
  return ['roti',...(lower?[...spread(lower),'tengah']:[]),...spread(upper),...milk,'tutup']
}
// Older saved orders and custom sauce combinations have no level suffix.
const heatLevels={
  tidak:{name:'Tidak pedas',hint:'Saus tomat saja',sauces:['merah']},
  sedang:{name:'Sedang',hint:'Semua saus, sedikit',sauces:['merah','pedas','mayo']},
  pedas:{name:'Pedas',hint:'Banyak saus cabai',sauces:['merah','pedas','mayo']},
  sangat:{name:'Sangat pedas',hint:'Ekstra banyak saus cabai',sauces:['merah','pedas','mayo']}
}
function heatPicks(row,picks,level){
  const {sauces}=recipe(row)
  return [...picks.filter(k=>!sauces.includes(k)),...heatLevels[level].sauces]
}
function canSeason(row,level,stock){
  return heatLevels[level].sauces.every(k=>partAvailable(row,k,stock))
}
function defaultHeat(row,stock){
  if(recipe(row).sweet)return ''
  return ['sedang','tidak'].find(key=>canSeason(row,key,stock))||''
}
function compose(row,chosen,heat=''){
  const spec=recipe(row)
  const picks=spec.keys.filter(k=>chosen.includes(k))
  if(row.group!=='kebab'&&spec.protein.some(k=>!picks.includes(k)))return
  if(['kebab','burger'].includes(row.group)&&!picks.some(k=>k==='daging'||k==='telur'))return
  const additions=picks.reduce((sum,key)=>sum+priceExtra(row,spec,picks,key),0)
  const milk=spec.sauces.filter(k=>picks.includes(k))
  if(heat&&(spec.sweet||!Object.hasOwn(heatLevels,heat)||milk.join()!==heatLevels[heat].sauces.join()))return
  const layers=spec.base==='roti'?toastLayers(spec.fillings,milk):[spec.base,...spec.flavor,
    ...['selada','timun','tomat','daging','telur','keju','abon',...spec.sauces].filter(k=>picks.includes(k)),
    ...(spec.top?[spec.top]:[])]
  const description=row.group==='bakar'?
    ['Atas · '+flavorNames(spec.fillings[0]),'bawah · '+flavorNames(spec.fillings[1]),...(spec.butter?['Mentega']:[]),...milk.map(k=>parts[k])]:
    layers.slice(1,spec.top?-1:undefined).map(k=>partName(row.group,k))
  if(!spec.sauces.some(k=>picks.includes(k)))description.push(spec.sweet?'Tanpa susu':'Tanpa saus')
  if(heat)description.unshift(heatLevels[heat].name+' ('+heatLevels[heat].hint.toLowerCase()+')')
  return {...row,baseCode:row.code,code:row.code+'~'+picks.join('.')+(heat?'!'+heat:''),heat,picks,layers,
    detail:description.join(', '),price:row.price+additions,additions}
}
function partName(group,key){
  if(isToastGroup(group))return toastFlavorName(key)
  return group==='kebab'&&key==='timun'?'Timun cincang':parts[key]
}
// A kitchen note distinguishes two otherwise identical portions. Plain codes stay compatible.
function orderCode(item,note){
  const clean=note.trim()
  return item.code+(clean?'|'+clean:'')
}
function resolveItem(code){
  if(catalog.has(code))return catalog.get(code)
  if(typeof code!=='string'||code.length>341)return
  const at=code.indexOf('|')
  if(at!==-1){
    const note=code.slice(at+1)
    if(!note||note.length>160||note!==note.trim()||/[\x00-\x08\x0b-\x1f\x7f]/.test(note))return
    const item=resolveItem(code.slice(0,at))
    if(item?.picks)return {...item,code,note}
    return
  }
  if(code.length>180)return
  const [base,ingredients]=code.split('~')
  const row=catalog.get(base)||bandungFromCode(base)
  if(!row||ingredients===undefined)return
  const [partsCode,heat]=ingredients.split('!')
  const item=compose(row,partsCode.split('.'),heat)
  if(item?.code===code)return item
}
// Only items counted individually on the opening checklist are sold by unit.
function stockIngredients(row){
  const {group,variant}=row
  const picks=row.picks||recipe(row).defaults
  const used=[]
  if(group==='kebab'){
    const size=variant==='Kecil'?'Mini':variant==='Sedang'?'Sedang':'Besar'
    used.push('Tortila · '+size)
  }
  if(group==='burger'||group==='bulat')used.push('Roti · Burger')
  if(group==='bakar')used.push('Roti · Bandung')
  if(group==='biasa')used.push('Roti · Classic')
  if(group==='omelet'||picks.includes('telur'))used.push('Protein · Telur')
  if((group==='burger'||group==='omelet')&&picks.includes('daging'))used.push('Protein · Daging burger')
  return used
}
const ingredientStock={selada:'Sayur · Selada',timun:'Sayur · Timun',tomat:'Sayur · Tomat',
 keju:'Stok sisa · Keju',abon:'Stok sisa · Abon',merah:'Stok sisa · Saus tomat',pedas:'Stok sisa · Saus cabai',mayo:'Stok sisa · Mayones',
 putih:'Stok sisa · Susu putih',sucok:'Stok sisa · Susu coklat',mentega:'Stok sisa · Mentega',
 coklat:'Selai · Meses',nanas:'Selai · Nanas',pandan:'Selai · Pandan',srikaya:'Selai · Srikaya',stroberi:'Selai · Strawberry',beri:'Selai · Blue Berry',kacang:'Selai · Kacang'}
function partStockKey(row,key){return key==='keju'&&recipe(row).sweet?'Selai · Keju':ingredientStock[key]||null}
function partAvailable(row,key,availability){
 if(!availability)return true
 const stock=partStockKey(row,key)
 return (!stock||availability[stock]===true)&&!(recipe(row).sweet&&['coklat','keju'].includes(key)&&availability['Stok sisa · Mentega']!==true)
}
function ingredientRequirements(row){
 const spec=recipe(row),picks=row.picks||spec.defaults
 const keys=spec.sweet?[...spec.flavor,...picks.filter(k=>spec.sauces.includes(k))]:[...picks]
 if(spec.butter)keys.push('mentega')
 if(row.group==='kebab'&&picks.includes('daging'))keys.push('kebabMeat')
 return [...new Set(keys.map(key=>key==='kebabMeat'?'Daging · Kondisi daging kebab':
  key==='keju'&&spec.sweet?'Selai · Keju':ingredientStock[key]).filter(Boolean))]
}
function ingredientUnavailable(row,availability){
 if(!availability)return null
 return ingredientRequirements(row).find(key=>availability[key]!==true)||null
}
function stockShortage(items,remaining){
  const left={...remaining}
  for(const [code,n] of Object.entries(items)){
    const row=resolveItem(code)
    if(!row)return 'Menu'
    for(const key of stockIngredients(row)){
      if(!(left[key]>=n))return key
      left[key]-=n
    }
  }
  return null
}
function availableServings(row,remaining){
  if(!remaining)return null
  return Math.max(0,Math.min(...stockIngredients(row).map(key=>Number(remaining[key])||0)))
}
if(typeof module!=='undefined')module.exports={menu,branches,resolveItem,stockIngredients,stockShortage,availableServings,ingredientRequirements,ingredientUnavailable,partAvailable}
