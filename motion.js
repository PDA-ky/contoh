'use strict'
const $ = selector=>document.querySelector(selector)
const all = selector=>[...document.querySelectorAll(selector)]
const stage=$('.stage')
const paint=stage&&buildStage($('.poster'),stage)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const journey=$('.journey')
const header=$('header')
// Keep the navbar in place when the next document comes from this site.
if(document.referrer&&new URL(document.referrer).origin===location.origin){
  document.documentElement.classList.add('from-site')
}
const navPanel=$('#links')
const navToggle=$('.toggle')
const mobileNav=matchMedia('(max-width:900px)')
const pageClasses=document.documentElement.classList
// Land on the menu before the first frame instead of scrolling through the hero.
if(journey&&(location.hash==='#menu'||location.pathname==='/menu'||location.pathname==='/menu/')){
  pageClasses.add('menu-landing')
  addEventListener('pageshow',()=>requestAnimationFrame(()=>{if(location.pathname==='/menu'||location.pathname==='/menu/')$('#menu').scrollIntoView({block:'start',behavior:'instant'});pageClasses.remove('menu-landing')}),{once:true})
}
const links=all('#links a')
const pageIndex=links.findIndex(a=>!a.hash&&a.pathname===location.pathname)
const phone=matchMedia('(max-width:900px), (pointer:coarse)')
let currentLink=-1, navPending=true
function moveMarker(link){
  if(mobileNav.matches||!link||!link.offsetWidth)return
  $('#links').style.setProperty('--marker-x',link.offsetLeft+'px')
  $('#links').style.setProperty('--marker-w',link.offsetWidth+'px')
}
function updateHeader(){
  navPending=false
  const line=Math.min(260,innerHeight*.32)
  const index=journey ? ($('#menu').getBoundingClientRect().top<=line ? 1 : 0) : pageIndex
  // A small dead band prevents flicker as touch scrolling settles near the top.
  header.classList.toggle('compact',scrollY>(header.classList.contains('compact')?4:16))
  if(index===currentLink)return
  currentLink=index
  links.forEach((a,i)=>i===index?a.setAttribute('aria-current',journey?'location':'page'):a.removeAttribute('aria-current'))
  moveMarker(links[index])
}
document.fonts.ready.then(()=>moveMarker(links[currentLink]))
for(const link of links){
  link.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')moveMarker(link)})
  link.addEventListener('focus',()=>moveMarker(link))
}
$('#links').addEventListener('pointerleave',()=>moveMarker(links[currentLink]))
$('#links').addEventListener('focusout',()=>moveMarker(links[currentLink]))
if('ResizeObserver' in window){
  new ResizeObserver(()=>moveMarker(links[currentLink])).observe($('#links'))
}
let active=-1, scheduled=false, position=0, transition=null
// Animate after the menu is populated. All controls work without an observer.
addEventListener('DOMContentLoaded',()=>{
  const cards=all('.grid article')
  const sections=all('.block h2,.block h2 + p,#prices,.grid article,#branches button,.sign,.question,.footer-grid>div,.footer-bottom,[data-arrival]')
  if('IntersectionObserver' in window){
    const visibility=new IntersectionObserver(entries=>{
      for(const entry of entries)entry.target.classList.toggle('resting',!entry.isIntersecting)
    },{rootMargin:'50px 0px'})
    for(const el of [stage,...cards,...all('#branches button,.alphen-scene,.contact,.inbox-copy')])if(el)visibility.observe(el)
    const arrival=new IntersectionObserver(entries=>{
      const rows=new Map()
      for(const entry of entries){
        if(!entry.isIntersecting)continue
        const el=entry.target
        const row=Math.round(entry.boundingClientRect.top)
        const order=rows.get(row)||0
        rows.set(row,order+1)
        el.style.setProperty('--delay',order*(phone.matches?50:75)+'ms')
        el.classList.add('arrive')
        arrival.unobserve(el)
      }
    },{threshold:.01,rootMargin:'0px 0px 24px'})
    sections.forEach(el=>arrival.observe(el))
  }
  const fine=matchMedia('(hover:hover) and (pointer:fine)')
  for(const card of cards){
    card.addEventListener('pointermove',event=>{
      if(reduced.matches||!fine.matches)return
      const rect=card.getBoundingClientRect()
      const x=limit((event.clientX-rect.left)/rect.width)
      const y=limit((event.clientY-rect.top)/rect.height)
      card.style.setProperty('--light-x',x*100+'%')
      card.style.setProperty('--light-y',y*100+'%')
      card.style.setProperty('--lean',(x-.5)*12+'deg')
      card.style.setProperty('--offset',(x-.5)*14+'px')
    })
  }
})
const questions=all('.question button')
questions.forEach(button=>button.addEventListener('click',()=>{
  const expand=button.getAttribute('aria-expanded')==='false'
  for(const other of questions){
    const open=other===button&&expand
    other.setAttribute('aria-expanded',String(open))
    other.nextElementSibling.inert=!open
  }
}))
if(stage)$('.tabs').innerHTML=dishes.map(d=>'<button><img src="'+asset(d.id)+'" alt=""><span>'+d.name+'</span></button>').join('')
const tabs=all('.tabs button')
function display(pos,destination){
  if(!stage)return
  const fraction=pos-Math.floor(pos)
  const t=destination!==undefined && fraction>=.5 ? destination : Math.round(pos)
  const delta=pos-Math.round(pos)
  paint(pos,reduced.matches?0:Math.sin(pos*Math.PI*2)*.45,destination)
  const label=$('.caption')
  label.style.opacity=1-smooth(Math.abs(delta)*2)
  label.style.transform='rotate('+(-8+delta*20)+'deg)'
  if(t===active)return
  active=t
  const startPrice=Math.min(...menu.filter(item=>item.group===dishes[t].id).map(item=>item.price))
  $('#hero-price strong').textContent='Rp'+startPrice.toLocaleString('id-ID')
  label.classList.toggle("first",t===0)
  $('.caption span').textContent=dishes[t].name
  tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===t)))
}
function runway(){return journey.offsetHeight-$('.poster').offsetHeight}
// A critically damped follower keeps wheel steps and touch reversals continuous.
let lastTick=0, velocity=0, leavingHero=false
// Skip the unused slides for a section link. Native anchor scrolling still
// handles focus, history, and touch interruption.
document.addEventListener('click',event=>{
  const link=event.target.closest('#links a,.actions a,.skip')
  if(!journey||!link||pageClasses.contains('menu-closing')||!['#menu','/menu'].includes(link.getAttribute('href'))||reduced.matches||event.defaultPrevented||
    event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
  const end=runway()
  if(scrollY>=end)return
  transition=null
  velocity=0
  leavingHero=true
  if(link.getAttribute('href')==='/menu')history.pushState({menu:true},'', '/menu')
  scrollTo({top:end,behavior:'instant'})
})
function onScroll(now){
  scheduled=false
  if(navPending)updateHeader()
  if(!journey||reduced.matches)return
  const height=runway()
  if(transition){
    const {from,to,start,scroll}=transition
    const progress=limit((now-start)/860)
    if(progress<1 && Math.abs(scrollY-scroll)<2){
      display(from+progress,to)
      schedule()
      return
    }
    transition=null
    position=to
    display(to)
  }
  if(height<=0)return
  const offset=-journey.getBoundingClientRect().top
  if(leavingHero){
    if(offset>=height-1&&offset<height+innerHeight)return
    leavingHero=false
  }
  const v=limit(offset/height)*(dishes.length-1)
  const target=Math.floor(v)+limit((v%1-.1)/.8)
  if(target===position&&!velocity)return
  const dt=Math.min(48,now-lastTick)
  lastTick=now
  const gap=position-target
  if(!now||pageClasses.contains('menu-closing')||offset>height+innerHeight||
     (Math.abs(gap)<.001&&Math.abs(velocity)<.00004)){
    position=target
    velocity=0
    display(target)
    return
  }
  const rate=phone.matches ? .015 : .017
  const decay=Math.exp(-rate*dt)
  const slope=velocity+rate*gap
  position=Math.max(0,Math.min(dishes.length-1,target+(gap+slope*dt)*decay))
  velocity=(velocity-rate*slope*dt)*decay
  display(position)
  schedule()
}
function schedule(){
  if(!scheduled){scheduled=true;requestAnimationFrame(onScroll)}
}
function change(target){
  leavingHero=false
  const i=(target+dishes.length)%dishes.length
  const height=runway()
  if(transition?.to===i)return
  if(height>0&&!reduced.matches){
    // Move the sticky section to its new anchor and animate only the selected pair.
    scrollTo({top:journey.offsetTop+height*i/(dishes.length-1),behavior:'instant'})
  }
  velocity=0
  transition=null
  if(reduced.matches||i===active){
    position=i
    display(i)
    return
  }
  transition={from:active,to:i,start:performance.now(),scroll:scrollY}
  schedule()
}
tabs.forEach((b,i)=>b.onclick=()=>change(i))
if(stage)$('.prev').onclick=()=>change((transition?.to??active)-1)
if(stage)$('.next').onclick=()=>change((transition?.to??active)+1)
function viewChanged(){
  navPending=true
  schedule()
}
addEventListener('scroll',viewChanged,{passive:true})
addEventListener('resize',viewChanged)
addEventListener('pageshow',viewChanged)
addEventListener('pagereveal',event=>{
  if(!event.viewTransition)return
  document.documentElement.classList.add('from-site','page-blend')
  updateHeader()
})
reduced.addEventListener('change',()=>{
  leavingHero=false
  transition=null
  velocity=0
  position=active
  display(position)
  schedule()
})
display(0)
onScroll(0)
let navCycle=0
function updateToggle(open){
  navToggle.setAttribute('aria-expanded',open)
  navToggle.setAttribute('aria-label',open?'Tutup navigasi':'Buka navigasi')
  $('.toggle use').setAttribute('href',open?'#i-close':'#i-menu')
}
function nav(open){
  navCycle++
  pageClasses.remove('menu-closing','menu-to-bag')
  pageClasses.toggle('menu-open',open)
  for(const region of all('main,footer,.skip'))region.inert=open
  navPanel.inert=mobileNav.matches&&!open
  updateToggle(open)
}
async function closeNavigation({openingBag=false}={}){
  const cycle=++navCycle
  pageClasses.toggle('menu-to-bag',openingBag)
  pageClasses.add('menu-closing')
  navPanel.inert=true
  updateToggle(false)
  if(!openingBag)navToggle.focus({preventScroll:true})
  if(!reduced.matches&&navPanel.getAnimations){
    const exits=navPanel.getAnimations().filter(a=>a.transitionProperty==='opacity')
    await Promise.allSettled(exits.map(a=>a.finished))
  }
  if(cycle!==navCycle)return
  nav(false)
}
function positionNavigation(){
  nav(false)
  if(mobileNav.matches){
    // Keep the full-screen layer outside the header's transform and blur.
    header.after(navPanel)
    for(const img of all('.nav-art img:not([src])'))img.src=asset(img.dataset.food)
  }else{
    navToggle.after(navPanel)
    moveMarker(links[currentLink])
  }
}
positionNavigation()
mobileNav.addEventListener('change',positionNavigation)
// Release the overlay after the browser has captured the departing page.
addEventListener('pagehide',()=>{
  if(pageClasses.contains('menu-open'))nav(false)
})
navToggle.addEventListener('click',()=>{
  if(navToggle.getAttribute('aria-expanded')==='true')closeNavigation()
  else nav(true)
})
document.addEventListener('click',event=>{
  if(!pageClasses.contains('menu-open')||event.defaultPrevented||
    event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
  const target=event.target.closest('header a,#links a')
  if(!target)return
  if(reduced.matches){nav(false);return}
  // Let the browser follow the original link immediately. For a new document,
  // the outgoing menu is captured as separate layers by View Transitions.
  if(target.pathname!==location.pathname&&'onpageswap' in window)return
  if(!pageClasses.contains('menu-closing'))closeNavigation()
},true)
document.addEventListener('keydown',e=>{
  if(navToggle.getAttribute('aria-expanded')!=='true'||$('dialog[open]'))return
  if(e.key==='Escape')closeNavigation()
  if(e.key==='Tab'){
    const first=header.querySelector('a'),last=links[links.length-1]
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
    if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  }
})
function bindDialog(dialog,close){
  dialog.querySelector('.close').onclick=()=>close()
  dialog.addEventListener('cancel',event=>{
    event.preventDefault()
    close()
  })
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return
    const box=dialog.getBoundingClientRect()
    if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)close()
  })
}
