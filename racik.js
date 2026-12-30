'use strict'
// Each atlas is 1254px square. Isolate the cutouts with CSS, keeping their native aspect ratio.
const tiles=[
  'atas','alas','kulit','selada','tomat','timun','daging','telur','keju','abon','roti','coklat',
  'merah','pedas','mayo','sucok','putih','mentega','srikaya','pandan','beri','nanas','kacang','stroberi'
]
function partArt(group,key){
  if(key==='timun'&&group==='kebab')return 'cincang'
  if(key==='tutup')return group
  return key
}
function sprite(key){
  if(Array.isArray(key))return key.length===1?sprite(key[0]):'<span class="pair-part">'+key.map(sprite).join('')+'</span>'
  const photo={cincang:'cincang'}[key]
  if(photo)return '<img alt="" draggable="false" class="cutout art-'+key+'" src="'+asset(photo)+'">'
  const i=tiles.indexOf(key)
  const y=[57,345,666,978,62,366,682,985][Math.floor(i/3)]
  const [x,w]=[[0,422],[423,404],[828,426]][i%3]
  const h=[246,236,242,246,213,220,220,224][Math.floor(i/3)]
  return '<span aria-hidden="true" class="cutout" style="aspect-ratio:'+w+'/'+h+';background-image:url(/assets/'+(i<12?'racik':'olesan')+'.webp?v=20261228-1);background-size:'+125400/w+'% '+125400/h+'%;background-position:'+x*100/(1254-w)+'% '+y*100/(1254-h)+'%"></span>'
}
// The same SVG path draws the finished dressing and guides the moving stream.
const toppings={
  merah:['#9b1309','#e6240e','#ff7752','M16 75 Q7 65 39 39 T69 36 L49 89 Q42 112 72 81 L114 23 Q130 6 126 32 L105 99 Q101 120 122 96 L175 24 Q194 5 184 40 L163 101 Q159 120 181 94 L232 36 Q249 17 243 47 L226 91 Q220 110 243 90 L285 55'],
  pedas:['#ba3306','#fa5610','#ffb636','M14 56 Q32 31 54 79 T76 74 L69 32 Q68 6 92 37 L135 98 Q151 121 145 86 L126 25 Q122 4 141 27 L202 96 Q225 120 213 86 L190 27 Q180 6 206 33 L257 84 Q275 101 266 70 L257 42 Q254 26 286 67'],
  mayo:['#c78e54','#fff7dc','#ffffff','M13 74 Q11 55 52 30 Q68 21 57 52 L38 89 Q33 105 53 92 L124 24 Q150 1 134 33 L88 96 Q73 121 105 98 L186 22 Q212 0 196 32 L149 98 Q132 125 164 100 L246 34 Q267 14 253 43 L211 92 Q190 118 222 99 L287 56'],
  sucok:['#40120b','#702a1b','#c37d48','M16 49 Q66 116 60 83 L55 39 Q53 8 74 36 L131 94 Q150 119 142 88 L119 27 Q110 4 138 30 L202 95 Q222 117 213 86 L192 25 Q185 6 208 31 L259 87 Q279 106 269 78 L257 41 Q250 20 285 61'],
  putih:['#c79b65','#fff1c6','#ffffff','M14 75 Q28 54 59 36 Q75 28 60 54 L40 87 Q31 104 53 91 L114 31 Q141 5 128 33 L87 96 Q76 119 104 98 L184 23 Q208 4 194 34 L149 99 Q137 121 164 102 L240 34 Q263 12 249 43 L209 94 Q197 113 223 98 L286 55']
}
function ribbon(key){
  const [shade,color,shine,path]=toppings[key]
  return `<svg viewBox="0 0 300 126" class="sauce-art" aria-hidden="true" style="--shade:${shade};--sauce:${color};--shine:${shine}">
    <g class="ribbon" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 1">
      <path pathLength="1" d="${path}" stroke="var(--shade)" stroke-width="16" transform="translate(0 2)"/>
      <path pathLength="1" d="${path}" stroke="var(--sauce)" stroke-width="14"/>
      <path pathLength="1" d="${path}" stroke="var(--shine)" stroke-width="5" opacity=".68" transform="translate(-1 -3)"/>
      <path pathLength="1" d="${path}" stroke="#fff" stroke-width="1.6" opacity=".6" transform="translate(-2 -4)"/>
    </g>
  </svg>`
}
// The nozzle is the bottle's local origin so tilt and squeeze never detach the stream.
const bottleArt=`<g class="pour-rig">
  <defs>
    <linearGradient id="bottle-glass">
      <stop stop-color="#280a01" stop-opacity=".38"/><stop offset=".18" stop-color="#fff" stop-opacity=".06"/>
      <stop offset=".34" stop-color="#fff" stop-opacity=".33"/><stop offset=".53" stop-color="#fff" stop-opacity="0"/>
      <stop offset=".85" stop-color="#491704" stop-opacity=".16"/><stop offset="1" stop-color="#351401" stop-opacity=".43"/>
    </linearGradient>
    <linearGradient id="nozzle">
      <stop stop-color="#97633c"/><stop offset=".18" stop-color="#ffe4b5"/><stop offset=".4" stop-color="#fffef1"/>
      <stop offset=".74" stop-color="#fff5df"/><stop offset="1" stop-color="#b98254"/>
    </linearGradient>
    <path id="squeeze-body" d="M-21-44Q-36-49-36-65V-146Q-36-159-25-160Q0-164 25-160Q36-159 36-146V-65Q36-49 21-44Z"/>
  </defs>
  <g class="pour-stream" fill="none" stroke-linecap="round">
    <path stroke="var(--shade)" stroke-width="9"/>
    <path stroke="var(--sauce)" stroke-width="7.5"/>
    <path stroke="var(--shine)" stroke-width="2.5" transform="translate(-1.4 0)"/>
  </g>
  <g class="pour-drop" fill="var(--sauce)" stroke="var(--shade)" stroke-width="1.4">
    <path d="M0-10C-2-7-6-3-6 1A6 6 0 0 0 6 1Q6-3 0-10"/>
    <circle cx="-2" cy="0" r="2" fill="var(--shine)" stroke="none"/>
  </g>
  <g class="squeeze">
    <g class="bottle-body">
      <use href="#squeeze-body" fill="var(--sauce)" stroke="#53210e" stroke-width="2"/>
      <path fill="#fff2cb" d="M-36-135Q0-127 36-135V-72Q0-65-36-72Z"/>
      <path fill="none" d="M-36-131Q0-123 36-131M-36-76Q0-69 36-76" stroke="#e7a517" stroke-width="2.8"/>
      <image href="/assets/icon.webp" x="-25" y="-126" width="50" height="50"/>
      <use href="#squeeze-body" fill="url(#bottle-glass)"/>
      <path stroke="#fff" opacity=".55" stroke-linecap="round" stroke-width="4" fill="none" d="M-26-143q0-9 7-9h17M-27-128v40"/>
      <path stroke="var(--shade)" stroke-width="3" opacity=".5" fill="none" d="M-34-142Q0-135 34-142M-33-63Q0-57 33-63"/>
    </g>
    <g fill="url(#nozzle)" stroke="#733712" stroke-width="1.5">
      <path d="M-12-34L-4 0H4L12-34Z"/>
      <rect x="-24" y="-49" width="48" height="19" rx="5"/>
      <path stroke-width="1" opacity=".32" d="M-18-45v11m6-11v11m6-11v11m6-11v11m6-11v11m6-11v11m6-11v11"/>
    </g>
    <path stroke="#fff9df" stroke-width="5" stroke-linecap="round" fill="none" d="M-52-121l-14-10m13 27-20-1m21 17-14 9"/>
  </g>
</g>`

function sauceMotion(){
  const stack=$('.stacked')
  let queue=[],current,frame,elapsed=0,stamp
  const layer=key=>stack.querySelector('[data-key="'+key+'"]')
  function clear(){
    cancelAnimationFrame(frame)
    current?.rig.remove()
    current=null
    queue=[]
    stack.classList.remove('pouring')
    for(const el of stack.querySelectorAll('.drizzle')){
      el.classList.remove('dispensing','waiting')
      el.querySelector('.ribbon').removeAttribute('stroke-dashoffset')
    }
  }
  function begin(){
    if(!queue.length||!custom.open||reduced.matches)return clear()
    const key=queue.shift()
    const target=layer(key)
    if(!target)return begin()
    const svg=target.querySelector('svg')
    svg.insertAdjacentHTML('beforeend',bottleArt)
    const rig=svg.querySelector('.pour-rig')
    const stripe=svg.querySelector('.ribbon')
    const path=stripe.firstElementChild
    current={key,target,rig,stripe,path,length:path.getTotalLength(),bottle:rig.querySelector('.squeeze'),
      body:rig.querySelector('.bottle-body'),drop:rig.querySelector('.pour-drop'),stream:rig.querySelectorAll('.pour-stream path')}
    stripe.setAttribute('stroke-dashoffset',1)
    target.classList.add('dispensing')
    target.classList.remove('waiting')
    elapsed=0
    stamp=performance.now()
    draw(stamp)
  }
  function draw(now){
    if(!custom.open||reduced.matches)return clear()
    const {target,rig,stripe,path,length,bottle,body,drop,stream}=current
    elapsed+=(now-stamp)*(queue.length?1.5:1)
    stamp=now
    const t=elapsed
    if(t>=1750){
      stripe.removeAttribute('stroke-dashoffset')
      target.classList.remove('dispensing')
      rig.remove()
      current=null
      return begin()
    }
    const enter=1-(1-limit(t/380))**3
    const leave=limit((t-1430)/320)**2
    const flow=limit((t-420)/970)
    const progress=flow-.055*Math.sin(2*Math.PI*flow)
    const tip=path.getPointAtLength(progress*length)
    const wrist=limit((t-340)/990)
    const x=23+247*wrist+8*Math.sin(wrist*10*Math.PI)
    const y=-39+11*Math.sin(wrist*10*Math.PI)-5*Math.cos(wrist*4*Math.PI)
    const tilt=39-24*wrist+4*Math.sin(wrist*10*Math.PI)
    bottle.setAttribute('transform',`translate(${x+86*(1-enter)+56*leave} ${y-115*(1-enter)-106*leave}) rotate(${tilt+36*(1-enter)+42*leave})`)
    bottle.setAttribute('opacity',Math.min(enter*2,1-leave))
    const pressure=Math.sin(Math.PI*flow)
    const pinch=pressure*(.095+.045*Math.cos(wrist*10*Math.PI))
    body.setAttribute('transform',`translate(0 -46) scale(${1-pinch} ${1+pinch*.35}) translate(0 46)`)
    stripe.setAttribute('stroke-dashoffset',1-progress)
    // A short falling tail pinches off before the final drop lands.
    const fall=limit((t-310)/110)**2
    const release=limit((t-1390)/90)**2
    const ax=x+(tip.x-x)*release,ay=y+(tip.y-y)*release
    const bx=x+(tip.x-x)*fall,by=y+(tip.y-y)*fall
    const curve=3*Math.sin(wrist*10*Math.PI)
    const d=t<=310||t>=1480?'':`M${ax} ${ay} Q${ax+curve} ${ay+(by-ay)*.66} ${bx} ${by}`
    for(const stroke of stream)stroke.setAttribute('d',d)
    const end=limit((t-1430)/165)
    drop.setAttribute('transform',`translate(${x+(tip.x-x)*end} ${y+(tip.y-y)*end*end}) scale(${Math.sin(Math.PI*end)**.45})`)
    frame=requestAnimationFrame(draw)
  }
  function pour(keys){
    if(reduced.matches||!keys.length)return
    for(const key of keys){
      if(current?.key===key||queue.includes(key)||!layer(key))continue
      queue.push(key)
      layer(key).classList.add('waiting')
    }
    stack.classList.add('pouring')
    if(!current)begin()
  }
  function sync(selected){
    if(!current)return
    queue=queue.filter(key=>selected.includes(key))
    if(!selected.includes(current.key)){
      cancelAnimationFrame(frame)
      current.rig.remove()
      current=null
      begin()
    }
  }
  return {clear,pour,sync}
}

function spreadingTool(key){
  // Dry toppings fall onto the toast. The same timing drives the knife and jam reveal.
  if(['coklat','keju','kacang'].includes(key)){
    return '<span aria-hidden="true" class="sprinkle">'+Array.from({length:22},(_,i)=>
      '<i style="left:'+(4+i*4.3)+'%;top:'+(i*43%41+30)+'%;animation-delay:'+(i*17+i*79%120)+'ms;rotate:'+(i*73%180)+'deg"></i>'
    ).join('')+'</span>'
  }
  return '<span aria-hidden="true" class="spreader"><i></i></span>'
}
// Identical ingredients can occur once on each floor, including butter.
function layerSlot(layers,i){
  return (i<layers.indexOf('tengah')?'bottom-':'top-')+layers[i]
}
function breadPosition(layers,i,packed){
  const key=layers[i]
  const middle=layers.indexOf('tengah')
  const lower=i<middle
  if(middle>0){
    if(key==='tutup')return packed?34:15
    if(key==='tengah')return 51
    if(key==='roti')return packed?66:83
    if(toppings[key])return packed?43:31
    const y=lower?(packed?59:74):(packed?44:40)
    if(key==='mentega')return y+4
    const offset=packed?2.2:3.5
    if(toastTiles.indexOf(layers[i+1])>=4)return y+offset
    if(toastTiles.indexOf(layers[i-1])>=4)return y-offset
    return y
  }
  if(key==='tutup')return packed?41:21
  if(key==='roti')return packed?59:76
  if(toppings[key])return packed?51:44
  const y=packed?53:64
  if(key==='mentega')return y+3
  if(toastTiles.indexOf(layers[i+1])>=4)return y+(packed?2:4)
  if(toastTiles.indexOf(layers[i-1])>=4)return y-(packed?2:4)
  return y
}
function basketPhoto(item){
  if(!item.layers?.includes('tutup'))return '<img alt="" src="'+asset(item.group)+'">'
  const pieces=item.layers.map((k,i)=>{
    if(toppings[k]||k==='mentega')return ''
    const double=item.fillings?.[i<item.layers.indexOf('tengah')?1:0].length===2&&toastTiles.indexOf(k)>=4
    return '<span style="top:'+breadPosition(item.layers,i,true)+'%;scale:1 '+(double?.56:1)+'">'+toastSprite(partArt(item.group,k))+'</span>'
  })
  return '<span class="toast-thumb" aria-hidden="true">'+pieces.join('')+'</span>'
}

function showLayers(item,packed){
  const stack=$('.stacked')
  const spec=recipe(item)
  const toast=spec.base==='roti'
  stack.classList.toggle('toast-stack',toast)
  stack.classList.toggle('compressed',packed)
  const sizes={kulit:98,roti:78,tutup:78,alas:73,atas:74,selada:79,telur:74,keju:79,merah:65,pedas:62,mayo:64,putih:64,sucok:65,mentega:68}
  const {layers}=item
  const selected=new Set(layers.map((_,i)=>layerSlot(layers,i)))
  for(const child of [...stack.children]){
    if(!child.dataset.slot||selected.has(child.dataset.slot))continue
    child.removeAttribute('data-slot')
    child.removeAttribute('data-key')
    if(reduced.matches)child.remove()
    else child.animate([{opacity:1},{opacity:0,translate:'18% -8%',scale:'.68'}],{duration:210,fill:'forwards'}).finished.then(()=>child.remove())
  }
  const last=layers.length-1
  const filling=layers.filter(k=>!spec.sauces.includes(k)&&k!==spec.top)
  const topOfFilling=Math.min(65,57+5/Math.max(1,filling.length-1))
  const spread=Math.min(item.group==='kebab'?58:63,last*17)
  const weights=layers.map((k,i)=>!i?0:k==='atas'?15:k==='tutup'?11:spec.sauces.includes(k)?1.7:k==='daging'?7:4.2)
  const height=weights.reduce((a,b)=>a+b,0)
  const gaps=layers.map((k,i)=>!i?0:k===spec.top?2.3:spec.sauces.includes(k)?0.7:1)
  const space=gaps.reduce((a,b)=>a+b,0)
  let rise=0,distance=0
  layers.forEach((key,i)=>{
    rise+=weights[i]
    distance+=gaps[i]
    const slot=layerSlot(layers,i)
    let layer=stack.querySelector('[data-slot="'+slot+'"]')
    if(!layer){
      layer=document.createElement('div')
      layer.dataset.key=key
      layer.dataset.slot=slot
      layer.className='food-layer'
      const art=partArt(item.group,key)
      layer.innerHTML=spec.sauces.includes(key)?ribbon(key):toast?toastSprite(art):sprite(art)
      if(toast&&spec.flavor.includes(key))layer.insertAdjacentHTML('beforeend',spreadingTool(key))
      stack.append(layer)
    }
    const y=toast?breadPosition(layers,i,packed):packed?54+height*.5-rise:49+spread/2-(space?spread*distance/space:0)
    const x=packed||toast?0:!i||i===last?0:i%2?2:-2
    layer.style.zIndex=i+1
    const spreadArt=toast&&spec.flavor.includes(key)
    layer.classList.toggle('toast-spread',spreadArt)
    if(spreadArt){
      const floor=i<layers.indexOf('tengah')?1:0
      layer.dataset.floor=floor?'bottom':'top'
      layer.classList.toggle('double-spread',spec.fillings[floor].length===2)
    }
    layer.style.width=(toast&&!toppings[key]?(spreadArt?81:84):sizes[key]||70)+'%'
    layer.style.top=y+'%'
    layer.style.left=50+x+'%'
    layer.style.rotate=(packed?0:toast?(key==='tutup'?-4:0):(i%2?2:-2))+'deg'
    layer.classList.toggle('drizzle',spec.sauces.includes(key))
    layer.classList.toggle('lid',key===spec.top)
    const pourY=spec.sauces.includes(key)?55:key===spec.top?10:
      topOfFilling+(filling.length-1-i)*Math.min(7,(75-topOfFilling)/Math.max(1,filling.length-1))
    layer.style.setProperty('--pour-y',(toast&&key!=='tutup'&&!toppings[key]?breadPosition(layers,i,true)+12:pourY)+'%')
  })
  $('#assembly').setAttribute('aria-label','Susunan '+item.kind+' dari bawah, '+layers.map(k=>partName(item.group,k)).join(', '))
}
function mixGroup(title,options,active,change,id){
  const field=document.createElement('fieldset')
  if(id)field.id=id
  field.className='mix-options'
  field.innerHTML='<legend>'+title+'</legend><div class="option-grid"></div>'
  const grid=field.lastElementChild
  for(const [value,label,sub,icon,unavailable] of options){
    const el=document.createElement('label')
    el.innerHTML='<input type="radio" name="'+id+'">'+(value.group==='biasa'?toastSprite(icon[0]):icon?sprite(icon):'')+'<span>'+label+(sub?'<small>'+sub+'</small>':'')+'</span>'
    const input=el.firstChild
    input.checked=value===active
    input.disabled=!!unavailable
    input.onchange=()=>{
      const focused=document.activeElement===input
      change(value)
      if(focused&&!input.isConnected)$('#'+id+' input:checked')?.focus({preventScroll:true})
    }
    if(icon)dragPart(el,icon,()=>{if(!input.checked)input.click()})
    grid.append(el)
  }
  return field
}
// A tile always supports single taps. Only the picture captures vertical touch drags.
function dragPart(el,key,drop){
  let dragged=false
  el.addEventListener('click',e=>{
    if(!dragged||!e.detail)return
    e.preventDefault()
    e.stopImmediatePropagation()
    dragged=false
  },true)
  el.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    dragged=false
    if(e.pointerType==='touch'&&!e.target.closest('.cutout,.pair-part'))return
    const {clientX:x,clientY:y,pointerId}=e
    const board=$('#assembly')
    if(e.pointerType==='mouse')el.setPointerCapture(pointerId)
    let ghost
    const inside=ev=>{
      const rect=board.getBoundingClientRect()
      return ev.clientX>=rect.left&&ev.clientX<=rect.right&&ev.clientY>=rect.top&&ev.clientY<=rect.bottom
    }
    el.onpointermove=ev=>{
      if(ev.pointerId!==pointerId)return
      if(!ghost){
        if(Math.hypot(ev.clientX-x,ev.clientY-y)<7)return
        dragged=true
        el.setPointerCapture(pointerId)
        ghost=document.createElement('div')
        ghost.className='mix-ghost'
        ghost.innerHTML=sprite(key)
        custom.append(ghost)
      }
      const rect=custom.getBoundingClientRect()
      ghost.style.transform='translate3d('+(ev.clientX-rect.left)+'px,'+(ev.clientY-rect.top)+'px,0) translate(-50%,-50%)'
      board.classList.toggle('ready',inside(ev))
    }
    el.onpointerup=el.onpointercancel=el.onlostpointercapture=ev=>{
      if(ev.pointerId!==pointerId||(ev.type==='lostpointercapture'&&ev.target!==el))return
      el.onpointermove=el.onpointerup=el.onpointercancel=el.onlostpointercapture=null
      if(!ghost)return
      ghost.remove()
      board.classList.remove('ready')
      if(ev.type==='pointerup'&&inside(ev))drop()
    }
  }
}
// The cooking scene shares the browser animation clock with the closing layers.
// Positions use a 600-unit square, independent of viewport size and pixel density.
const prepImages=new Map()
function prepImage(group){
  const key=group==='burger'?'burger-racik':['biasa','bakar'].includes(group)?'lapis':null
  if(!key)return
  if(!prepImages.has(key)){
    const img=new Image()
    img.src=key==='lapis'?toastAtlas:asset(key)
    prepImages.set(key,img)
  }
  return prepImages.get(key)
}
function kitchenArt(canvas,item,img){
  const c=canvas.getContext('2d')
  const pi=Math.PI
  const tween=(t,a,b)=>smooth((t-a)/(b-a))
  const arc=(p)=>4*p*(1-p)
  function gradient(x,y,u,v,...colors){
    const g=c.createLinearGradient(x,y,u,v)
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
    return g
  }
  function box(x,y,w,h,r,fill){
    c.beginPath()
    c.roundRect(x,y,w,h,r)
    c.fillStyle=fill
    c.fill()
  }
  function dot(x,y,w,h,fill){
    c.fillStyle=fill
    c.beginPath()
    c.ellipse(x,y,w,h,0,0,2*pi)
    c.fill()
  }
  function line(x,y,u,v,width,color){
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.strokeStyle=color
    c.lineWidth=width
    c.lineCap='round'
    c.stroke()
  }
  function metal(x,y,w,h){
    return gradient(x,y,x+w,y+h,'#716e71','#e6e3dc','#a1a2a1','#fffcf4','#8d8b89')
  }
  function handle(x,y,w,h){
    box(x-2,y-2,w+4,h+4,9,'#301711')
    box(x,y,w,h,8,gradient(x,y,x+w,y,'#34160d','#b75422','#73321a','#482312'))
    for(const f of [.17,.81])dot(x+w*.5,y+h*f,3.5,3.5,'#ffe4ac')
  }
  function griddle(t){
    const enter=tween(t,420,880),out=tween(t,2170,2520)
    if(enter<=0||out>=1)return
    c.save()
    c.translate(-625*(1-enter),out*340)
    c.globalAlpha=1-out
    dot(300,491,264,33,'#832a1528')
    box(18,345,564,148,26,'#231614')
    box(21,348,558,133,24,metal(0,346,0,130))
    box(31,399,538,74,13,gradient(30,398,30,475,'#40170f','#c93213','#811608'))
    box(10,305,580,128,36,'#1f1514')
    box(14,301,572,121,33,metal(20,300,0,120))
    box(20,306,560,108,29,gradient(10,300,10,406,'#181619','#464344','#252330'))
    for(let n=0;n<21;n++){
      const x=53+n*25
      line(x,318,x-15,404,9,'#131113')
      line(x,318,x-15,404,4,'#585359')
    }
    const heat=.7+.28*Math.sin(t/54)
    box(171,438,258,19,9,'#441511')
    for(let i=0;i<14;i++)box(180+i*17.7,442,12,10,3,'rgba(255,193,47,'+heat+')')
    for(const x of [88,512]){
      dot(x,450,26,23,metal(x,426,0,46))
      dot(x,450,21,19,'#2f2320')
      line(x,448,x+6,436,4,'#ffcf4c')
    }
    c.restore()
  }
  function board(t){
    const intro=tween(t,2100,2520),exit=tween(t,3480,3820)
    if(!intro||exit===1)return
    c.save()
    c.translate(620*(1-intro),exit*235)
    c.globalAlpha=1-exit
    dot(305,445,266,26,'#59281532')
    box(14,328,572,118,34,'#703316')
    box(15,317,570,121,32,gradient(0,320,0,440,'#edbb78','#a35c2a'))
    box(15,315,570,104,33,'#ffda96')
    box(25,323,550,88,26,'#a85825')
    box(28,326,544,82,24,'#e9ac60')
    for(let i=0;i<12;i++)line(58,332+i*6,540,332+i*6,2,i%2?'#ffde9c68':'#ba6c3436')
    c.restore()
  }
  function steam(t){
    if(t<640||t>2450)return
    for(let i=0;i<6;i++){
      const p=((t-640+i*164)%750)/750
      const x=110+i*77,y=290-180*p
      c.save()
      c.globalAlpha=.83*Math.sin(pi*p)*tween(t,640,960)*(1-tween(t,2120,2450))
      c.beginPath()
      c.moveTo(x,y)
      c.bezierCurveTo(x-38,y-47,x+40,y-61,x+10,y-109)
      c.strokeStyle='#fffbe7'
      c.lineWidth=8+4*p
      c.stroke()
      c.restore()
    }
  }
  function turner(t,at){
    const u=(t-at)/510
    if(u<0||u>1)return
    c.save()
    const entry=tween(u,0,.29)-tween(u,.50,1)
    c.globalAlpha=entry
    c.translate(274+172*(1-entry),380-97*arc(tween(u,.22,.75)))
    c.rotate(-.58+.91*arc(tween(u,.24,.74)))
    c.scale(.76+entry*.24,.76+entry*.24)
    box(-90,-11,256,23,9,metal(0,-10,0,21))
    box(-101,-26,178,53,13,metal(0,-28,0,53))
    for(let i=-1;i<=1;i++)line(-80,i*13,38,i*13,5,'#573723')
    c.rotate(-pi/2)
    handle(-18,138,36,144)
    c.restore()
  }
  // Texture each face once. Project the depth and the front separately during a flip.
  function toast(){
    const mix=item.layers.includes('tengah')
    const [top,bottom]=recipe(item).fillings
    const h=mix?156:112,depth=164
    function texture(surface){
      const sheet=document.createElement('canvas')
      sheet.width=640
      sheet.height=surface?180:240
      const ctx=sheet.getContext('2d')
      function piece(key,y,height,sideOnly=false){
        const [x0,y0,w0,h0]=toastCrop(key)
        const trim=sideOnly?127:9
        ctx.drawImage(img,x0+10,y0+trim,w0-20,h0-trim-9,0,y,640,height)
      }
      ctx.beginPath()
      ctx.roundRect(0,0,640,sheet.height,17)
      ctx.clip()
      ctx.fillStyle='#e4ad67'
      ctx.fillRect(0,0,640,sheet.height)
      if(surface){
        const [x0,y0]=toastCrop(item.group)
        ctx.drawImage(img,x0+32,y0+27,590,112,0,0,640,180)
      }
      else{
        function filling(keys,y,height){
          if(keys.length===1)return piece(keys[0],y,height)
          piece(keys[0],y+height*.28,height*.72)
          piece(keys[1],y,height*.72)
        }
        piece('roti',mix?162:129,mix?85:118)
        if(mix){
          filling(bottom,117,85)
          piece('tengah',67,84)
        }
        filling(top,mix?31:60,mix?79:105)
        if(item.picks.length){
          ctx.fillStyle=item.picks.includes('putih')?'#fff5cb':'#54301e'
          for(let i=0;i<7;i++)ctx.fillRect(50+i*90,mix?64:97,38,5)
        }
        piece(item.group,-4,mix?80:116,true)
      }
      return sheet
    }
    const face=texture(false),crust=texture(true)
    const cuts=[2680,2970,3260]
    canvas.dataset.pieces=4
    function slice(t,i,angle,heat,x,y,rotation){
      c.save()
      c.translate(x,y)
      c.rotate(rotation)
      const a=Math.cos(angle),b=Math.sin(angle)
      const front=Math.abs(h*a),roof=Math.abs(depth*b)
      const high=(front+roof)/2
      const first=a*b>=0
      const round=item.group==='biasa'?42:19
      const edgeL=i===0?round:4,edgeR=i===3?round:4
      c.beginPath()
      c.roundRect(-60,-high,121,high*2,[edgeL,edgeR,edgeR*.6,edgeL*.6])
      c.clip()
      function panel(source,at,size,reverse,side){
        if(size<.2)return
        c.save()
        c.translate(-60,at+(reverse?size:0))
        if(reverse)c.scale(1,-1)
        c.drawImage(source,i*160,0,160,source.height,0,0,120.5,size+.55)
        c.fillStyle='rgba(255,239,198,'+(.56*(1-heat))+')'
        c.fillRect(0,0,121,side?size*.28:size)
        c.fillStyle=side?gradient(0,0,0,size,'#35120012','#270b003e'):
          gradient(0,0,0,size,'#ffb64629','#ffefbc20','#9d420924')
        c.fillRect(0,0,121,size)
        if(heat>0){
          c.fillStyle='rgba(142,46,0,'+heat*(side ? .09 : .22)+')'
          c.fillRect(0,0,121,size)
          if(!side){
            for(let k=0;k<4;k++){
              const x=10+30*k
              c.fillStyle=gradient(x,0,x+12,0,'#54150200','rgba(83,23,0,'+heat*.52+')','#54150200')
              c.fillRect(x,0,12,size)
            }
          }
        }
        if(side){
          c.fillStyle=gradient(0,0,0,size,'#fff7c34a','#ffffff00','#ffffff00','#5d210f2b')
          c.fillRect(0,0,121,size)
        }
        c.restore()
      }
      panel(crust,-high+(first?0:front),roof+.5,b<0,false)
      panel(face,-high+(first?roof:0),front,a<0,true)
      if(i&&t>cuts[i-1])line(-59,-high+1,-59,high-1,3,'#76330c88')
      c.restore()
    }
    function chop(t){
      if(t<2390||t>3470)return
      const pos=tween(t,2700,2950)+tween(t,2990,3240)
      const x=180+pos*120
      const height=cuts.reduce((sum,at)=>sum+arc(tween(t,at-133,at+133)),0)
      c.save()
      c.translate(x,158+(mix?-12:15)+height*(mix?249:218)-250*(1-tween(t,2390,2570)+tween(t,3300,3470)))
      c.rotate(.25-.19*height+.05*Math.sin(pos*pi*2))
      c.beginPath()
      c.moveTo(0,0)
      c.lineTo(0,-162)
      c.lineTo(43,-162)
      c.quadraticCurveTo(44,-59,0,0)
      c.fillStyle=metal(0,0,44,4)
      c.fill()
      line(1,-158,1,-4,3,'#fff6e8')
      handle(2,-278,40,126)
      c.restore()
      for(const at of cuts){
        const f=tween(t,at-50,at+230)
        if(f===0||f===1)continue
        for(let j=0;j<10;j++){
          const xx=180+120*cuts.indexOf(at)+(j%2?1:-1)*(15+j*6)*f
          dot(xx,355-arc(f)*(42+11*j)+45*f,5*(1-f),4*(1-f),j%2?'#fff19f':'#bd580d')
        }
      }
    }
    return t=>{
      griddle(t)
      board(t)
      steam(t)
      turner(t,870)
      turner(t,1570)
      const a=limit((t-1030)/560),b=limit((t-1730)/540)
      const jump=arc(a)+arc(b)
      const transfer=arc(tween(t,2140,2570))
      const lift=tween(t,3470,3810)
      const angle=.34+pi*(a+b)-.07*lift
      const resting=(Math.abs(h*Math.cos(angle))+Math.abs(depth*Math.sin(angle)))*.5
      const bounce=arc(tween(t,1590,1710))+arc(tween(t,2270,2390))
      const y=387-resting-127*jump-47*transfer-10*bounce+(resting-87)*lift
      const gaps=cuts.map(at=>tween(t,at-33,at+140))
      const heat=tween(t,740,2170)
      c.save()
      c.globalAlpha=1-lift
      dot(300,388,243-55*jump,16-6*jump,'#26100a48')
      c.restore()
      for(let i=0;i<4;i++){
        const gap=gaps.reduce((s,p,j)=>s+(i<=j?-1:1)*p*7,0)
        const hop=i?arc(tween(t,cuts[i-1]-25,cuts[i-1]+180)):arc(tween(t,cuts[0]-25,cuts[0]+180))
        const wave=arc(tween(t,3440+42*i,3770+42*i))
        const theta=(i-1.5)*.052*lift+.05*hop
        slice(t,i,angle,heat,120+i*120+gap,y-hop*12-30*wave+lift*(i%2?5:-5),theta)
      }
      chop(t)
    }
  }
  function burger(){
    const has=k=>item.picks.includes(k)
    const steps=[]
    const add=(key,duration,draw)=>{
      if(has(key))steps.push({duration,draw})
    }
    function tile(i,x,y,size,r=0,sx=1){
      c.save()
      c.translate(x,y)
      c.rotate(r)
      c.scale(sx,1)
      c.drawImage(img,i%3*418,Math.floor(i/3)*418,418,418,-size/2,-size/2,size,size)
      c.restore()
    }
    function sauce(key,radius,phase){
      add(key,405,(p,tools)=>{
        const [shade,color,shine]=toppings[key]
        const path=new Path2D()
        let x,y
        for(let i=0;i<=66;i++){
          const a=i*p/66,r=radius*(.12+a*.88),angle=phase+a*pi*4.5
          x=r*Math.cos(angle)
          y=r*Math.sin(angle)
          if(!i)path.moveTo(x,y)
          else path.lineTo(x,y)
        }
        c.lineCap='round'
        for(const [width,paint] of [[16,shade],[13,color],[4,shine]]){
          c.lineWidth=width
          c.strokeStyle=paint
          c.stroke(path)
          if(width===13)c.translate(-1,-2)
        }
        c.translate(1,2)
        if(p>=1)return
        tools.push(()=>{
          const q=Math.min(tween(p,0,.14),1-tween(p,.83,1))
          const ax=x*.53+16,ay=y*.63-43
          line(ax,ay,x,y,8,color)
          c.save()
          c.translate(ax,ay)
          c.rotate(.62)
          c.scale(q,q)
          box(-32,-151,64,110,15,gradient(-32,0,32,0,shade,color,shine,color,shade))
          box(-32,-122,64,49,3,'#fff4d4')
          dot(0,-98,17,17,color)
          dot(-4,-102,5,5,shine)
          box(-21,-49,42,16,4,metal(-21,0,42,0))
          box(-5,-38,10,39,4,'#fff6e0')
          c.restore()
        })
      })
    }
    function drop(key,i,size,points){
      add(key,225,(p)=>{
        points.forEach(([x,y,r],n)=>{
          const u=tween(p,n*.16,.67+n*.16)
          if(!u)return
          c.globalAlpha=Math.min(1,4*u)
          tile(i,x+(1-u)*(n%2?-100:87),y-175*(1-u),size*(1+.35*arc(u)),r+(1-u)*.68)
          c.globalAlpha=1
        })
      })
    }
    sauce('merah',116,0)
    drop('selada',1,326,[[0,2,-.14]])
    drop('timun',2,161,[[-53,-33,.2],[51,-33,-.4],[2,48,.7]])
    drop('tomat',3,160,[[-34,-44,-.23],[27,29,.45]])
    add('abon',315,(p,tools)=>{
      const u=tween(p,0,.81)
      tile(4,0,0,218*u,.12)
      if(p===1)return
      for(let n=0;n<32;n++){
        const f=(p+n*.267)%1
        const x=Math.cos(n*2.4)*f*119
        dot(x,105*(1-f)+Math.sin(n*2.4)*f*114,5*(1-p),6*(1-p),'#9b4210')
      }
      tools.push(()=>{
        c.save()
        c.translate(34+180*(1-u),54+293*(1-Math.sin(pi*p)))
        c.rotate(-.49)
        box(-13,2,26,192,11,'#ef7012')
        box(-57,-34,114,95,22,gradient(0,-34,0,61,'#ffce5b','#ff8716','#dd5007'))
        tile(4,0,-15,115*(1-u))
        c.restore()
      })
    })
    sauce('pedas',103,.84)
    sauce('mayo',82,2)
    add('daging',395,p=>{
      const strips=[[853,94],[948,94],[1042,88],[1131,100]]
      for(let i=0;i<4;i++){
        const u=tween(p,i*.15,.54+i*.15)
        if(!u)continue
        c.save()
        c.globalAlpha=Math.min(1,4*u)
        c.translate((i-1.5)*51+85*(1-u),-235*(1-u)+(i%2?15:-11))
        c.rotate((i%2?-.16:.14)+.59*(1-u))
        c.drawImage(img,strips[i][0],430,strips[i][1],397,-34,-150,68,300)
        c.restore()
      }
    })
    drop('telur',6,289,[[0,0,.1]])
    drop('keju',7,255,[[0,0,.22]])
    const close=440+steps.reduce((total,s)=>total+s.duration,0)
    const duration=close+730
    function draw(t){
      const opening=tween(t,0,390),flip=tween(t,close,close+495)
      const press=arc(tween(t,close+490,close+690))
      const x=167+flip*133,y=326-press*3
      c.save()
      c.translate(x,y)
      c.scale(.88+.27*flip+.06*press,.88+.27*flip-.055*press)
      dot(0,18,158,151,'#9a481629')
      tile(0,0,0,332,-.12)
      const tools=[]
      let at=420
      for(const step of steps){
        const p=limit((t-at)/step.duration)
        if(p)step.draw(p,tools)
        at+=step.duration
      }
      for(const tool of tools)tool()
      c.restore()
      c.save()
      c.translate(300+opening*133-flip*133,326-139*arc(flip)-press*3)
      const w=Math.cos(pi*flip),s=.88+flip*.27
      c.scale(s+.06*press,s-.055*press)
      if(flip<.1)dot(0,18,158,151,'#9a481629')
      dot(0,0,Math.max(26,Math.abs(w)*130),145,'#d58532')
      tile(w>=0?0:8,0,0,332,.12*(1-flip),w)
      c.restore()
    }
    return {duration,draw}
  }
  const scene=item.group==='burger'?burger():{duration:3950,draw:toast()}
  return {duration:scene.duration,draw:t=>{
    c.setTransform(canvas.width/600,0,0,canvas.height/600,0,0)
    c.clearRect(0,0,600,600)
    scene.draw(t)
  }}
}

// Keep the ingredients on the same stage while the cook closes the dish.
function finishMotion(){
  const stack=$('.stacked'), photo=$('#finished-dish')
  const animations=[]
  let frame,canvas,revision=0
  function reset(){
    revision++
    cancelAnimationFrame(frame)
    canvas?.remove()
    canvas=null
    for(const a of animations)a.cancel()
    animations.length=0
    stack.querySelector('.fold-wings')?.remove()
    custom.classList.remove('cooked','sandwich')
  }
  function play(el,frames,duration,delay=0,easing='cubic-bezier(.25,.7,.24,1)'){
    const a=el.animate(frames,{duration,delay,easing,fill:'both'})
    animations.push(a)
    return a
  }
  function prepare(item,img){
    const burger=item.group==='burger'
    canvas=document.createElement('canvas')
    canvas.className='cook-scene '+(burger?'burger-build':'grill-finish')
    canvas.setAttribute('aria-hidden','true')
    canvas.width=canvas.height=Math.min(920,Math.max(500,Math.round(stack.offsetWidth*devicePixelRatio*1.15)))
    const scene=kitchenArt(canvas,item,img)
    $('#assembly').append(canvas)
    const duration=scene.duration
    const from=burger?0:430
    const transition=burger?260:310
    const sceneFrames=[{opacity:0,offset:from/duration},{opacity:1,offset:(from+transition)/duration}]
    if(burger)sceneFrames.push({opacity:1,offset:1-230/duration},{opacity:0})
    else sceneFrames.push({opacity:1})
    const clock=play(canvas,sceneFrames,duration,0,'linear')
    play(stack,sceneFrames.map(k=>({...k,opacity:1-k.opacity})),duration,0,'linear')
    play($('.mix-plate'),[{opacity:1},{opacity:0,offset:.23},{opacity:0,offset:.87},{opacity:1}],duration)
    const burst=burger?duration-290:duration-410
    for(const spark of all('.mix-ray'))play(spark,[
      {transform:'translateX(0) scaleX(.1)',opacity:0},
      {transform:'translateX(75%) scaleX(1)',opacity:1,offset:.4},
      {transform:'translateX(160%) scaleX(.1)',opacity:0}
    ],280,burst)
    function draw(){
      const t=clock.currentTime||0
      scene.draw(t)
      if(t<duration)frame=requestAnimationFrame(draw)
    }
    draw()
    return Promise.allSettled(animations.map(a=>a.finished)).then(()=>{
      if(clock.playState==='finished'){
        cancelAnimationFrame(frame)
        scene.draw(duration)
      }
    })
  }
  function wrap(base){
    // Split the same tortilla along three creases. Each flap has its own hinge.
    const wings=document.createElement('div')
    wings.className='fold-wings'
    wings.innerHTML=['end','far','near'].map(side=>
      '<div class="flap '+side+'">'+sprite('kulit')+'</div>').join('')+'<div class="roll">'+sprite('kulit')+'</div>'
    stack.append(wings)
    const [end,far,near,roll]=wings.children
    play(wings,[{opacity:0},{opacity:1}],30,290)
    play(base,[{clipPath:'inset(0)'},{clipPath:'inset(0 0 0 20%)',offset:.02},{clipPath:'inset(31% 0 0 20%)',offset:.44},{clipPath:'inset(31% 5% 30% 20% round 15%)'}],310,300,'steps(1,end)')
    play(end,[{transform:'perspective(650px) rotateY(0deg)'},{transform:'perspective(650px) rotateY(154deg)'}],340,300)
    play(far,[{transform:'perspective(650px) rotateX(0deg)'},{transform:'perspective(650px) rotateX(-161deg)'}],370,435)
    play(near,[{transform:'perspective(650px) rotateX(0deg)'},{transform:'perspective(650px) rotateX(154deg)'}],410,610)
    play(end,[{opacity:1},{opacity:0}],155,740)
    // The seam travels up and around the roll, then the open end turns toward the viewer.
    play(roll,[
      {transform:'translateY(58%) scaleY(.16)',opacity:0},
      {transform:'translateY(26%) scaleY(.66)',opacity:1,offset:.42},
      {transform:'translateY(-4%) scaleY(1)',opacity:1}
    ],390,810)
    play(roll.firstChild,[{transform:'translateY(-43%)'},{transform:'translateY(0)'}],470,810,'ease-in-out')
  }
  function closeDish(item){
    const kebab=item.group==='kebab',omelet=item.group==='omelet'
    const sandwich=!kebab&&!omelet
    const still=reduced.matches||!stack.animate
    const order=item.group==='burger'?['alas','selada','timun','tomat','abon','merah','pedas','mayo','daging','telur','keju','atas'].filter(k=>item.layers.includes(k)):item.layers
    const layers=order.map((_,i)=>stack.querySelector('[data-slot="'+layerSlot(order,i)+'"]'))
    const toast=item.layers.includes('tutup')
    const rise=layers.map((el,i)=>{
      if(!i)return 0
      if(el.classList.contains('lid'))return toast?(item.group==='biasa'?9:10):16
      if(el.classList.contains('drizzle'))return 1.3
      return toast?3.5:el.dataset.key==='daging'?7:4.5
    })
    const height=rise.reduce((a,b)=>a+b,0)
    const side=stack.offsetWidth
    const positions=layers.map(el=>[el.offsetLeft,el.offsetTop,getComputedStyle(el).rotate,getComputedStyle(el).opacity])
    custom.classList.add('cooked')
    custom.classList.toggle('sandwich',sandwich)
    let level=0
    layers.forEach((el,i)=>{
      const [left,top,angle,opacity]=positions[i]
      level+=rise[i]
      const lid=el.classList.contains('lid')
      const x=kebab&&i?56:50
      const y=toast?breadPosition(item.layers,i,true):kebab?52-i*.58:omelet?55-i*1.65:50+height*.5-level
      const scale=kebab&&i ? .83 : omelet&&i ? .72 : 1
      el.style.left=x+'%'
      el.style.zIndex=i+1
      el.style.top=y+'%'
      el.style.rotate='0deg'
      if(still)return
      const dx=left-side*x/100,dy=top-side*y/100
      const frames=[{transform:'translate3d('+dx+'px,'+dy+'px,0)',rotate:angle,opacity}]
      if(lid)frames.push({transform:'translate3d(0,'+Math.min(dy-side*.025,-side*.12)+'px,0)',rotate:toast?'4deg':'-8deg',opacity:1,offset:.31})
      frames.push({transform:'scale('+scale+')',rotate:'0deg',opacity:1})
      const upper=toast&&item.layers.includes('tengah')&&i>=item.layers.indexOf('tengah')
      play(el,frames,lid?510:kebab?310:370,lid?(upper?255:130):upper?115:i*9,lid?'cubic-bezier(.36,.05,.46,1)':'ease-out')
    })
    if(still)return Promise.resolve()
    const img=prepImage(item.group)
    if(img){
      const current=revision
      const begin=()=>current===revision&&custom.open&&img.naturalWidth?prepare(item,img):undefined
      if(img.complete&&img.naturalWidth)return begin()
      if(!img.complete)return img.decode().then(begin,()=>undefined)
    }
    if(kebab)wrap(layers[0])
    if(omelet){
      const flap=document.createElement('div')
      flap.className='fold-wings egg-fold'
      flap.innerHTML=sprite('telur')
      stack.append(flap)
      play(flap,[{opacity:0,transform:'perspective(600px) rotateX(0deg)'},{opacity:1,offset:.14},
        {opacity:1,transform:'perspective(600px) rotateX(161deg)'}],400,345)
    }
    const land=kebab?1040:omelet?660:item.layers.includes('tengah')?740:610
    play(stack,kebab?[
      {transform:'rotate(0deg)'},{transform:'translateY(-5%) rotate(-16deg) scale(.96)',offset:.62},
      {transform:'rotate(-33deg) scale(.94)'}
    ]:[{transform:'scale(1)'},{transform:'scale(1.055,.9)',offset:.29},{transform:'scale(.98,1.04)',offset:.64},{transform:'scale(1)'}],
      kebab?430:340,kebab?820:land-40,'ease-in-out')
    play($('.mix-plate'),[{scale:'1'},{scale:'1.28 .8'},{scale:'1'}],370,land)
    for(const spark of all('.mix-ray')){
      play(spark,[{transform:'translateX(0) scaleX(.1)',opacity:0},
        {transform:'translateX(75%) scaleX(1)',opacity:1,offset:.42},
        {transform:'translateX(160%) scaleX(.1)',opacity:0}],320,land+40)
    }
    if(sandwich)return Promise.allSettled(animations.map(a=>a.finished))
    play(stack,[{opacity:1},{opacity:0}],200,land,'ease-in-out')
    play(photo,[
      {transform:kebab?'rotate(32deg) scale(.78)':'scale(.93,.76)',opacity:0},
      {transform:kebab?'rotate(14deg) scale(.93)':'scale(1.04,.92)',opacity:1,offset:.34},
      {transform:'rotate(-4deg) scale(.98,1.055)',opacity:1,offset:.69},
      {transform:'rotate(0deg) scale(1)',opacity:1}
    ],490,land,'ease-in-out')
    return Promise.allSettled(animations.map(a=>a.finished))
  }
  return {reset,closeDish}
}

function customize(d,editCode){
  prepImage(d.id)
  const previous=editCode&&byCode(editCode)
  const options=menu.filter(r=>r.group===d.id)
  const box=$('#variants')
  const review=$('.mix-review'),note=$('#mix-note'),photo=$('#finished-dish')
  const finish=$('#finish'),add=$('#add')
  const cooking=finishMotion()
  let closing,reviewing=false
  note.value=previous?.note||''
  note.placeholder=recipe(options[0]).sweet?'Misalnya, panggang lebih garing':'Misalnya, sausnya dipisah'
  photo.src=asset(d.id)
  let row=previous?catalog.get(previous.baseCode||editCode)||previous:options[0]
  const isToast=isToastGroup(d.id)
  const defaultBread=()=>firstToast(options,stockForSelected(),ingredientsForSelected())
  if(!previous&&isToast)row=defaultBread()
  else if(!previous&&stockForSelected())row=options.find(option=>availableServings(option,stockForSelected())>0&&!ingredientUnavailable(option,ingredientsForSelected()))||row
  const bandung=d.id==='bakar'
  let floors,side,linked
  function initFloors(){
    if(!isToast)return
    const [top,bottom]=recipe(row).fillings
    side=0
    linked=!bandung||top.join('.')===bottom.join('.')
    floors=[top,linked?[]:bottom].map(keys=>({keys,mix:keys.length===2}))
  }
  initFloors()
  const defaultPicks=()=>isToast?toastMilk(row,ingredientsForSelected()):recipe(row).defaults
  let picks=previous?.picks||defaultPicks()
  let heat=previous?previous.heat||'':defaultHeat(row,ingredientsForSelected())
  if(heat)picks=heatPicks(row,picks,heat)
  let n=basket[editCode]||1,packed=false,item,submitted=false
  $('#title').textContent=d.name
  custom.style.setProperty('--flavour',d.fill)
  custom.style.setProperty('--sunlight',d.light)
  $('.stacked').replaceChildren()
  $('#assembly').classList.remove('ready')
  const motion=sauceMotion()
  const activeSauces=()=>recipe(row).sauces.filter(key=>picks.includes(key))
  const replay=()=>motion.pour(activeSauces())
  function announce(message){$('.mix-live').textContent=message}
  function amount(focus){
    const code=orderCode(item,note.value)
    const remaining=99-(editCode===code?0:basket[code]||0)
    const control=counter(n,1,remaining,row.kind,(value,btn)=>{n=value;amount(btn)})
    $('#units').replaceChildren(control)
    if(focus!=null)control.querySelectorAll('button')[focus].focus({preventScroll:true})
    add.disabled=n>remaining
    const draft={...basket}
    if(editCode)delete draft[editCode]
    draft[code]=(draft[code]||0)+n
    const shortage=basketShortage(draft)
    if(shortage){
      add.disabled=true
      add.textContent='Stok kurang · '+shortage
      announce(add.textContent)
      return
    }
    add.textContent=add.disabled?(remaining?'Maksimal '+remaining+' porsi lagi':'Sudah 99 di keranjang'):
      (editCode?'Simpan':'Tambah ke keranjang')+' · '+money(item.price*n)
    announce(add.textContent)
  }
  function refresh(){
    item=compose(row,picks,heat)
    for(const btn of box.querySelectorAll('[data-heat]'))btn.setAttribute('aria-pressed',String(btn.dataset.heat===heat))
    if(box.querySelector('.heat-description'))box.querySelector('.heat-description').textContent=heat?heatLevels[heat].hint:'Saus diatur sendiri'
    const pending=isToast?floors.findIndex((f,i)=>(!i||!linked)&&f.keys.length!==(f.mix?2:1)):-1
    const unavailable=ingredientUnavailable(item,ingredientsForSelected())
    finish.disabled=pending!==-1||!!unavailable
    $('#pack').disabled=finish.disabled
    finish.firstElementChild.textContent=pending!==-1?(bandung?'Lengkapi rasa '+(pending?'bawah':'atas'):'Pilih '+(floors[0].mix?'dua rasa':'satu rasa')):unavailable?'Bahan '+unavailable.replace(' · ',' ')+' habis':'Selesai racik'
    $('#mix-total').textContent=money(item.price)
    $('#mix-name').textContent=bandung?row.fillings.map((keys,i)=>(i?'Bawah · ':'Atas · ')+(flavorNames(keys)||'…')).join(' / '):row.kind+' '+row.variant
    $('#mix-price').textContent=money(row.price)+(item.additions?' + '+money(item.additions):'')+' / porsi'
    $('#pack').setAttribute('aria-pressed',String(packed))
    $('#pack span').textContent=packed?'Pisahkan':'Rapatkan'
    for(const el of box.querySelectorAll('[data-part]')){
      el.setAttribute('aria-pressed',String(picks.includes(el.dataset.part)))
    }
    const sauces=activeSauces()
    motion.sync(sauces)
    showLayers(item,packed)
    $('.stacked').dataset.heat=heat
    if($('#repour'))$('#repour').disabled=!sauces.length
    announce(item.detail+'. '+money(item.price))
  }
  function selectRow(next){
    const current=picks
    const keep=[...recipe(row).sauces,'selada','timun','tomat']
    if(!row.variant.includes('Komplit')&&!next.variant.includes('Komplit'))keep.push('keju','abon')
    if(d.id==='kebab'&&row.variant!=='Spesial Komplit'&&next.variant!=='Spesial Komplit'){
      row=next
      refresh()
      return
    }
    row=next
    const spec=recipe(row)
    picks=spec.keys.filter(k=>keep.includes(k)?current.includes(k):spec.defaults.includes(k))
    const top=box.scrollTop
    render()
    box.scrollTop=top
  }
  function renderToast(){
    const active=floors[side]
    const top=floors[0],bottom=linked?top:floors[1]
    row=bandung?bandungRow([top.keys,bottom.keys]):classicRow(top.keys)
    const complete=f=>f.keys.length===(f.mix?2:1)
    function update(focus,reset=false){
      motion.clear()
      packed=false
      const scroll=reset?0:box.scrollTop
      render()
      box.scrollTop=scroll
      if(focus)box.querySelector(focus)?.focus({preventScroll:true})
    }
    let relation
    if(bandung){
      function openFloor(index){
        if(index)linked=false
        side=index
        update(index?'#lower-choice':'#upper-choice',true)
      }
      const strip=document.createElement('div')
      strip.className='floor-select'
      function toggle(index){
        const button=document.createElement('button')
        button.type='button'
        button.id=index?'lower-choice':'upper-choice'
        button.disabled=index===1&&!complete(top)
        button.setAttribute('aria-pressed',String(side===index))
        const label=index&&linked?'Sama dengan atas':flavorNames(row.fillings[index])||'Pilih rasa'
        button.innerHTML='<small>'+(index?'2 · Bawah':'1 · Atas')+'</small><strong>'+label+'</strong>'
        button.onclick=()=>openFloor(index)
        return button
      }
      const swap=document.createElement('button')
      swap.id='swap-layers'
      swap.type='button'
      swap.title='Tukar rasa atas dan bawah'
      swap.setAttribute('aria-label',swap.title)
      swap.disabled=linked||!complete(top)||!complete(bottom)
      swap.innerHTML='<svg class="i" aria-hidden="true"><path d="M8 20V4L3 9M16 4v16l5-5"/></svg>'
      swap.onclick=()=>{
        floors.reverse()
        update('#swap-layers',true)
      }
      strip.append(toggle(0),swap,toggle(1))
      box.append(strip)
      relation=mixGroup('Rasa lapisan bawah',[['same','Sama dengan atas'],['different','Racik berbeda']],
        linked?'same':'different',value=>{
          linked=value==='same'
          side=linked?0:1
          update(linked?'#upper-choice':'#lower-choice',true)
        },'lower-mode')
      if(side)box.append(relation)
    }
    const position=side?'bawah':'atas'
    box.append(mixGroup(bandung?'Lapisan '+position:'Jenis isian',[['single','Single · 1 rasa'],['mix','Mix · 2 rasa']],
      active.mix?'mix':'single',mode=>{
        active.mix=mode==='mix'
        active.keys=active.mix?[]:active.keys.slice(0,1)
        update('#mode input:checked',true)
      },'mode'))
    const choices=document.createElement('fieldset')
    choices.id='flavors'
    const title=(bandung?'Rasa '+position:'Rasa')+(active.mix?' ('+active.keys.length+'/2)':'')
    choices.innerHTML='<legend>'+title+'</legend><div class="option-grid"></div>'
    for(const {key,price} of (bandung?bandungFlavors:classicFlavors)){
      const el=document.createElement('label')
      const stock=toastStock(row,key,stockForSelected(),ingredientsForSelected())
      el.innerHTML='<input name="filling" value="'+key+'" type="'+(active.mix?'checkbox':'radio')+'">'+
        toastSprite(key)+'<span>'+toastFlavorName(key)+'<small>'+money(price)+'<br>'+stock.label+'</small></span>'
      const input=el.firstChild
      input.disabled=stock.empty
      input.checked=active.keys.includes(key)
      input.onchange=()=>{
        if(!active.mix)active.keys=[key]
        else if(!input.checked)active.keys=active.keys.filter(k=>k!==key)
        else active.keys=[...active.keys.slice(-1),key]
        update('#flavors input[value="'+key+'"]')
      }
      dragPart(el,key,()=>{if(!input.checked)input.click()})
      choices.lastElementChild.append(el)
    }
    box.append(choices)
    if(bandung&&!side)box.append(relation)
    const hint=document.createElement('p')
    hint.className='mix-hint'
    hint.textContent=!bandung?'Mix dua rasa mulai Rp13.000. Dengan keju atau kacang, total Rp18.000.':'Keju atau kacang hanya menambah Rp5.000 sekali per roti, termasuk jika dipilih di kedua lapisan.'
    box.append(hint)
  }

  function render(){
    box.replaceChildren()
    if(isToast)renderToast()
    const spec=recipe(row)
    if(!isToast){
      const available=stockForSelected()
      const variants=options.map(r=>{
        const base=recipe(r)
        let icon=spec.sweet?base.flavor:null
        if(d.id==='burger')icon=base.protein
        if(d.id==='omelet')icon=base.protein.length?['daging','telur']:'telur'
        if(d.id!=='kebab'&&r.variant.includes('Komplit'))icon=['keju','daging']
        const count=recipe(r).sweet&&ingredientUnavailable(r,ingredientsForSelected())?0:availableServings(r,available)
        return [r,r.variant,money(r.price)+(count===null?'':' · '+count+' tersedia'),icon,count===0]
      })
      const title=spec.sweet?'Rasa':d.id==='kebab'?'Ukuran':'Varian'
      box.append(mixGroup(title,variants,row,selectRow,'flavors'))
    }
    if(d.id==='kebab'){
      const both=picks.includes('telur')&&picks.includes('daging')
      box.append(mixGroup('Protein',[['daging','Daging','','daging'],['telur','Telur','','telur'],
        ['both','Keduanya',spec.included.includes('telur')?'Termasuk':'+'+money(extras.telur),['telur','daging']]],
        both?'both':picks.includes('telur')?'telur':'daging',key=>{
          picks=picks.filter(k=>!spec.protein.includes(k)).concat(key==='both'?spec.protein:[key])
          refresh()
        },'protein'))
    }
    if(spec.butter){
      const info=document.createElement('div')
      info.className='auto-butter'
      info.innerHTML=sprite('mentega')+'Termasuk olesan mentega'
      box.append(info)
    }
    const hint=document.createElement('p')
    hint.className='mix-hint'
    hint.textContent='Ketuk untuk pasang atau lepas. Seret gambar ke racikan untuk menambah.'
    box.append(hint)
    if(!spec.sweet){
      const field=document.createElement('fieldset')
      field.className='heat-options'
      field.innerHTML='<legend>Tingkat kepedasan</legend><div class="option-grid"></div><p class="heat-description" aria-live="polite"></p>'
      for(const [key,level] of Object.entries(heatLevels)){
        const btn=document.createElement('button')
        btn.type='button'
        btn.dataset.heat=key
        btn.disabled=!canSeason(row,key,ingredientsForSelected())
        btn.innerHTML='<span>'+level.name+(btn.disabled?'<small>Saus habis</small>':'')+'</span>'
        btn.onclick=()=>{
          heat=key
          picks=heatPicks(row,picks,key)
          motion.clear()
          refresh()
          replay()
        }
        field.querySelector('.option-grid').append(btn)
      }
      box.append(field)
    }
    for(const [name,keys] of spec.groups){
      const field=document.createElement('fieldset')
      field.innerHTML='<legend>'+name+'</legend><div class="option-grid"></div>'
      const sauceGroup=keys===spec.sauces
      if(sauceGroup){
        field.className='sauce-options'
        const again=document.createElement('button')
        again.type='button'
        again.id='repour'
        again.innerHTML='<svg class="i" aria-hidden="true"><path d="M12 2C10 6 5 10 5 15a7 7 0 1 0 14 0c0-5-5-9-7-13ZM9 15q0 3 3 3"/></svg>Tuang lagi'
        again.onclick=replay
        field.insertBefore(again,field.lastElementChild)
      }
      for(const key of keys){
        const btn=document.createElement('button')
        btn.type='button'
        btn.dataset.part=key
        const add=priceExtra(row,spec,picks,key)
        const art=partArt(d.id,key)
        btn.innerHTML=sprite(art)+'<span>'+partName(d.id,key)+(add?'<small>+'+money(add)+'</small>':'')+'</span>'
        btn.disabled=!picks.includes(key)&&!partAvailable(row,key,ingredientsForSelected())
        if(btn.disabled)btn.title='Bahan sedang habis di gerobak ini'
        btn.onclick=()=>{
          if(sauceGroup&&!spec.sweet)heat=''
          picks=picks.includes(key)?picks.filter(k=>k!==key):[...picks,key]
          refresh()
          if(sauceGroup&&picks.includes(key))motion.pour([key])
        }
        dragPart(btn,art,()=>{
          if(!picks.includes(key))btn.click()
          else if(sauceGroup)motion.pour([key])
        })
        field.lastElementChild.append(btn)
      }
      box.append(field)
    }
    refresh()
  }
  $('#pack').onclick=()=>{motion.clear();packed=!packed;refresh()}
  $('#restart').onclick=()=>{
    motion.clear()
    row=isToast?defaultBread():options[0]
    initFloors()
    picks=defaultPicks()
    heat=defaultHeat(row,ingredientsForSelected())
    if(heat)picks=heatPicks(row,picks,heat)
    packed=false
    n=1
    note.value=''
    render()
    box.scrollTop=0
    replay()
  }
  function step(next){
    reviewing=next
    box.hidden=finish.hidden=next
    review.hidden=add.hidden=!next
    $('.mix-tools').inert=next
    $('#mix-action').textContent=next?'Pesan':'Racik'
  }
  finish.onclick=()=>{
    if(reviewing||!custom.open||finish.disabled)return
    motion.clear()
    const scroll=box.scrollTop
    step(true)
    $('#review-name').textContent=row.kind+' '+row.variant
    $('#review-parts').textContent=item.detail||'Telur'
    $('#unit-price').textContent=money(item.price)+' / porsi'
    review.scrollTop=0
    amount()
    $('#revise').focus({preventScroll:true})
    closing=cooking.closeDish(item)
    $('#revise').onclick=()=>{
      closing=null
      cooking.reset()
      step(false)
      showLayers(item,packed)
      box.scrollTop=scroll
      finish.focus({preventScroll:true})
    }
  }
  note.oninput=()=>amount()
  let sending=false
  add.onclick=async()=>{
    if(!custom.open||!reviewing||sending||add.disabled)return
    sending=true
    review.inert=true
    add.disabled=true
    if(!reduced.matches&&prepImage(item.group))add.textContent=item.group==='burger'?'Menyusun burger…':'Menyiapkan roti…'
    const code=orderCode(item,note.value)
    const run=closing
    await run
    if(!custom.open||closing!==run)return
    const source=custom.querySelector('.grill-finish')||(custom.classList.contains('sandwich')?$('.stacked'):photo)
    const start=source.getBoundingClientRect()
    if(editCode)delete basket[editCode]
    basket[code]=(basket[code]||0)+n
    submitted=true
    save(true)
    custom.close()
    flyToBag(source,start)
  }
  const stopMotion=()=>{
    motion.clear()
    if(reduced.matches&&reviewing){
      cooking.reset()
      cooking.closeDish(item)
    }
  }
  reduced.addEventListener('change',stopMotion)
  custom.onclose=()=>{
    closing=null
    motion.clear()
    cooking.reset()
    reduced.removeEventListener('change',stopMotion)
    custom.querySelector('.mix-ghost')?.remove()
    if(!submitted&&editCode)openBag()
  }
  step(false)
  review.inert=false
  render()
  custom.showModal()
  box.scrollTop=0
  motion.pour(activeSauces().slice(-1))
}
