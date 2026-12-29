'use strict';
// Keep the native select as the single source of form values and existing change handlers.
(()=>{
 const controls=new WeakMap()
 let current=null,sequence=0
 const check='<svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="m4 10 4 4 8-8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
 const chevron='<svg class="ks-select-chevron" aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="m4 7 6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
 const options=select=>[...select.options]
 function sync(select){
  const state=controls.get(select)
  if(!state)return
  const selected=select.selectedOptions[0]
  const label=selected?.textContent||'Pilih pilihan'
  if(state.value.textContent!==label)state.value.textContent=label
  state.trigger.dataset.empty=String(!select.value)
  state.trigger.setAttribute('aria-disabled',String(select.disabled))
  state.trigger.tabIndex=select.disabled?-1:0
  if(current?.select===select)render(current)
 }
 function render(state){
  const list=options(state.select)
  state.panel.replaceChildren()
  list.forEach((option,index)=>{
   const item=document.createElement('button')
   item.type='button';item.className='ks-select-option';item.id=state.id+'-option-'+index
   item.role='option';item.dataset.index=index;item.disabled=option.disabled
   item.setAttribute('aria-selected',String(option.selected))
   item.textContent=option.textContent
   item.insertAdjacentHTML('beforeend',check)
   if(index===state.highlight)item.classList.add('is-highlighted')
   state.panel.append(item)
  })
  state.trigger.setAttribute('aria-activedescendant',state.id+'-option-'+state.highlight)
 }
 function position(state){
  if(matchMedia('(max-width:680px)').matches)return
  const rect=state.trigger.getBoundingClientRect(),spaceBelow=innerHeight-rect.bottom
  const panelHeight=Math.min(state.panel.scrollHeight,320,innerHeight*.55)
  const above=spaceBelow<panelHeight+12&&rect.top>spaceBelow
  state.panel.style.setProperty('--ks-panel-width',Math.max(rect.width,190)+'px')
  state.panel.style.left=Math.max(8,Math.min(rect.left,innerWidth-Math.max(rect.width,190)-8))+'px'
  state.panel.style.top=(above?Math.max(8,rect.top-panelHeight-7):Math.min(innerHeight-panelHeight-8,rect.bottom+7))+'px'
 }
 function close(focus=false){
  if(!current)return
  const state=current,panel=state.panel;current=null
  state.trigger.setAttribute('aria-expanded','false')
  state.trigger.removeAttribute('aria-activedescendant')
  panel.classList.remove('is-visible');panel.classList.add('is-closing')
  panel.removeAttribute('id')
  panel.querySelectorAll('[id]').forEach(item=>item.removeAttribute('id'))
  if(focus&&state.trigger.isConnected)state.trigger.focus({preventScroll:true})
  setTimeout(()=>{if(panel.matches(':popover-open'))panel.hidePopover();panel.remove()},170)
 }
 function open(state){
  if(state.select.disabled)return
  if(current===state){close(true);return}
  close()
  state.highlight=Math.max(0,state.select.selectedIndex)
  state.panel=document.createElement('div')
  state.panel.className='ks-select-panel';state.panel.id=state.id+'-list'
  state.panel.role='listbox';state.panel.setAttribute('aria-label',state.select.getAttribute('aria-label')||state.select.name||'Pilihan')
  state.panel.setAttribute('popover','manual')
  ;(state.select.closest('dialog')||document.body).append(state.panel)
  current=state
  state.trigger.setAttribute('aria-expanded','true')
  render(state)
  state.panel.showPopover()
  position(state)
  requestAnimationFrame(()=>state.panel.classList.add('is-visible'))
 }
 function choose(state,index){
  const option=state.select.options[index]
  if(!option||option.disabled)return
  state.select.selectedIndex=index
  state.select.dispatchEvent(new Event('input',{bubbles:true}))
  state.select.dispatchEvent(new Event('change',{bubbles:true}))
  sync(state.select)
  close(true)
 }
 function move(state,step){
  const list=options(state.select),count=list.length
  if(!count)return
  let next=state.highlight
  for(let i=0;i<count;i++){
   next=(next+step+count)%count
   if(!list[next].disabled)break
  }
  state.highlight=next
  render(state)
  state.panel.children[next]?.scrollIntoView({block:'nearest'})
 }
 function enhance(select){
  if(controls.has(select))return
  const id='ks-select-'+(++sequence),trigger=document.createElement('div'),value=document.createElement('span')
  trigger.className='ks-select-trigger';trigger.id=id;trigger.role='combobox';trigger.tabIndex=0
  trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false')
  trigger.setAttribute('aria-controls',id+'-list')
  trigger.setAttribute('aria-label',select.getAttribute('aria-label')||select.closest('label')?.firstChild?.textContent?.trim()||select.name||'Pilihan')
  value.className='ks-select-value';trigger.append(value)
  trigger.insertAdjacentHTML('beforeend',chevron)
  select.classList.add('ks-native-select');select.tabIndex=-1;select.setAttribute('aria-hidden','true')
  select.after(trigger)
  const state={id,select,trigger,value,panel:null,highlight:0}
  controls.set(select,state);sync(select)
  trigger.addEventListener('click',e=>{e.preventDefault();open(state)})
  const host=select.closest('label')
  host?.addEventListener('click',e=>{
   if(trigger.contains(e.target)||e.target.closest('input,textarea,button'))return
   e.preventDefault();open(state)
  })
  trigger.addEventListener('keydown',e=>{
   if(['ArrowDown','ArrowUp','Home','End','Enter',' '].includes(e.key))e.preventDefault()
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return}
   if(e.key==='Tab'){close();return}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    if(current!==state)open(state)
    else move(state,e.key==='ArrowDown'?1:-1)
   }else if(e.key==='Home'||e.key==='End'){
    if(current!==state)open(state)
    state.highlight=e.key==='Home'?0:select.options.length-1;render(state)
   }else if(e.key==='Enter'||e.key===' '){current===state?choose(state,state.highlight):open(state)}
  })
  select.addEventListener('change',()=>sync(select))
  select.addEventListener('invalid',()=>{trigger.focus();trigger.setAttribute('aria-invalid','true')})
  trigger.addEventListener('click',()=>trigger.removeAttribute('aria-invalid'))
 }
 function scan(){
  if(current&&!current.select.isConnected)close()
  document.querySelectorAll('#team select').forEach(select=>{
   enhance(select)
   sync(select)
  })
 }
 document.addEventListener('click',e=>{
  if(!current)return
  const option=e.target.closest('.ks-select-option')
  if(option&&current.panel.contains(option)){choose(current,Number(option.dataset.index));return}
  if(!current.trigger.contains(e.target)&&!current.panel.contains(e.target))close()
 })
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&current){e.preventDefault();e.stopPropagation();close(true)}})
 addEventListener('resize',()=>{if(current)position(current)})
 addEventListener('scroll',e=>{if(current&&!current.panel.contains(e.target))close()},true)
 const observer=new MutationObserver(records=>{
  if(records.every(record=>record.target.closest?.('.ks-select-panel')))return
  scan()
 })
 observer.observe(document.getElementById('team'),{childList:true,subtree:true})
 window.syncDashboardDropdowns=scan
 scan()
})()
