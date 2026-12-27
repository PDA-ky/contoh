'use strict'
const dishes = [
  {id:'kebab', name:'Kebab', fill:'#ffca17', light:'#ffe573', edge:'#ffb506', size:.89, tilt:4, parts:['cabai','daun','tomat','bawang']},
  {id:'burger', name:'Burger', fill:'#ff9753', light:'#ffd083', edge:'#ff7937', size:.79, tilt:-9, parts:['tomat','bawang','daun','cabai']},
  {id:'omelet', name:'Omelet', fill:'#c6e65f', light:'#eef9a1', edge:'#9fc744', size:.91, tilt:8, parts:['bawang','tomat','daun','cabai']},
  {id:'bakar', name:'Roti Bandung', fill:'#ffb67a', light:'#ffe3a3', edge:'#ff9644', size:.9, tilt:-8, parts:['cokelat','stroberi','cokelat','stroberi']},
  {id:'biasa', name:'Roti Biasa', fill:'#ffc94d', light:'#fff1bb', edge:'#ffa91f', size:.9, tilt:9, parts:['stroberi','cokelat','stroberi','cokelat']},
  {id:'bulat', name:'Roti Bulat', fill:'#ffabb0', light:'#ffdfbb', edge:'#ff858e', size:.8, tilt:9, parts:['stroberi','cokelat','stroberi','cokelat']}
]
const limit = x => Math.max(0, Math.min(1, x))
function smooth(x) {
  const u = limit(x)
  return u*u*(3-2*u)
}
const foodFiles={kebab:'kebab-syabab',burger:'burger-abon',bakar:'bandung-panggang',biasa:'biasa-panggang',bulat:'bulat-wijen',lapis:'lapis-racik',lapis:'lapis-racik'}
// Versioned asset URLs prevent an older Cloudflare/browser 404 from hiding
// newly uploaded food images after a deployment.
const asset = id => 'assets/'+(foodFiles[id]||id)+'.webp?v=20261227-2'
function buildStage(surface, stage) {
  const layers = dishes.map((food, i) => {
    const set = document.createElement('div')
    set.className = 'set'
    set.innerHTML = '<div class="ground"></div>' + [food.id,...food.parts].map((id,j) =>
      '<img draggable="false" class="'+(j?'ingredient item'+j:'dish')+'" alt="" src="'+asset(id)+'">').join('')
    stage.append(set)
    return {set, dish:set.querySelector('.dish'), shadow:set.firstChild, parts:[...set.querySelectorAll('.ingredient')]}
  })
  const accents = document.createElement('div')
  accents.className = 'accents'
  accents.innerHTML = '<svg viewBox="0 0 500 500" fill="#fff9df"><path d="M424 43Q430 1 440 8Q450 13 429 45Q423 51 424 43M440 53Q476 18 481 28Q488 40 443 58Q436 60 440 53M450 70Q488 60 488 69Q490 79 450 75Q444 74 450 70"/><path d="M48 277Q52 260 55 278Q74 282 55 285Q50 305 48 285Q29 282 48 277M161 50Q164 38 167 50Q180 53 167 56Q163 70 161 56Q147 53 161 50M368 343Q372 324 376 343Q396 347 376 351Q371 370 368 351Q348 347 368 343"/></svg>'
  // Separately animated stars keep their own centres while the whole group turns.
  const sparks=accents.querySelector('path:last-child')
  for(const shape of sparks.getAttribute('d').split('M').filter(Boolean)){
    const star=sparks.cloneNode()
    star.setAttribute('d','M'+shape)
    star.classList.add('spark')
    sparks.before(star)
  }
  sparks.remove()
  const trails=document.createElement('div')
  trails.className='trails'
  trails.innerHTML='<svg viewBox="0 0 500 500" fill="none" stroke="#fffbe0" stroke-linecap="round"><path pathLength="1" stroke-width="7" d="M41 278C10 88 248 5 389 97"/><path pathLength="1" stroke-width="3" d="M46 208Q70 92 228 71"/><path pathLength="1" stroke-width="5" d="M453 215C503 356 276 461 106 400"/><path pathLength="1" stroke-width="3" d="M452 293Q421 398 264 415"/></svg>'
  stage.append(trails,accents)
  const wipe = surface.querySelector('.wash')
  function palette(node,i){
    const d=dishes[i]
    node.style.setProperty('--gold',d.fill)
    node.style.setProperty('--shine',d.light)
    node.style.setProperty('--edge',d.edge)
  }
  const coords = [[.08,.16,23,-26],[.97,.47,20,33],[.81,.83,23,51],[.025,.67,14,-27]]
  const interactive=surface.classList.contains('poster')
  let previous=-1, next=-1
  return function paint(time, drift=0, destination) {
    const from = Math.floor(time)%layers.length, to=destination??(from+1)%layers.length
    const t = time-Math.floor(time)
    if(previous!==from||next!==to){
      palette(surface,from)
      palette(wipe,to)
      previous=from
      next=to
    }
    const p=smooth(t)
    if(interactive)wipe.style.opacity=p
    else wipe.style.clipPath='circle('+(p*110)+'% at 72% 47%)'
    wipe.hidden=!p
    const arc=Math.sin(p*Math.PI)
    trails.hidden=!arc
    if(arc){
      trails.style.transform='rotate('+(from*77+p*74-35)+'deg)'
      trails.style.opacity=arc
      trails.style.strokeDashoffset=1-2*p
    }
    accents.style.transform='rotate('+(-12*Math.sin(p*Math.PI)+drift*2)+'deg)'
    layers.forEach(({set, dish,shadow,parts},i)=>{
      const entering = i===to
      const s = entering ? 1-p : p
      set.hidden=!(i===from || entering) || s===1
      if(set.hidden) return
      const dir=entering?1:-1, d=dishes[i]
      // A different reversible trajectory for each change, including the film loop.
      const swing=Math.sin(s*Math.PI)
      const bounce=Math.sin(s*2*Math.PI)*(1-s)
      const [x,y,turn]=[
        [s*40,-swing*(entering?22:15)+5*bounce,(entering?36:-36)*s],
        [s*48,-swing*6,-96*s],
        [s*34,swing*17-4*bounce,24*s],
        [s*51,8*bounce,155*s],
        [s*41,-swing*18+6*bounce,-58*s],
        [s*42,swing*14,77*s]
      ][from].map(value=>value*dir)
      const scale=d.size*(1-.78*s+(interactive ? .055 : .092)*Math.sin(s*Math.PI*2))
      const tilt=d.tilt+turn+drift*2.8
      dish.style.transform='translate('+x+'%,'+(y+drift*1.65)+'%) rotate('+tilt+'deg) scale('+scale+')'
      dish.style.opacity=interactive?1-smooth((s-.32)/.62):1-smooth((s-.45)/.5)
      shadow.style.transform='translateX('+x+'%) scale('+(1-s+drift*.06)+')'
      shadow.style.opacity=(1-s)*(.8+drift*.15)
      parts.forEach((part,j)=>{
        const [a,b,w,r]=i===2 && j===3 ? [-.005,.46,17,-27] : coords[j]
        const phase=(j+1)*1.63
        const theta=dir*s*(1.2+.22*j)*(from===1?-1:1)+drift*.07
        const dx=(a-.5)*Math.cos(theta)-(b-.5)*Math.sin(theta)
        const dy=(a-.5)*Math.sin(theta)+(b-.5)*Math.cos(theta)
        const k=1-.44*s
        part.style.width=w+'%'
        part.style.transform='translate(-50%,-50%) translate('+((dx*k+drift*.018*Math.cos(phase))*10000/w)+'%,'+((dy*k+.025*drift*Math.sin(phase))*10000/w)+'%) rotate('+(r+theta*70)+'deg) scale('+(1-s*.65)+')'
        part.style.opacity=1-smooth((s-.15)/.68)
      })
    })
    return p
  }
}


