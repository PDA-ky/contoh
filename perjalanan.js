'use strict'
// Shared stage artwork in a 200 × 160 viewport. Each part moves independently.
function scene(stage,pic){
 const bag=`<g stroke="#441f12" stroke-width="4" stroke-linejoin="round">
  <path fill="none" d="M-10 -22v-9a10 10 0 0 1 20 0v9"/>
  <path fill="#fff8de" d="M-22-24h44l5 48h-54z"/><path fill="#f69225" d="M18-24h5l6 48H17z"/>
  <path stroke="#cf2717" stroke-linecap="round" fill="none" stroke-width="6" d="m-13 0 7 7L7-7"/></g>`
 const wheel=x=>`<g transform="translate(${x} 121)"><circle r="22" fill="#402319"/><circle r="12" fill="#fff6dc"/><path class="spin-road" d="M-10 0h20M0-10v20" stroke="#cd9a53" stroke-width="4"/><circle r="5" fill="#402319"/></g>`
 let drawing
 if(stage==='Dibuat'){
  drawing=`<g fill="none" stroke="#fffdf1" stroke-width="6" stroke-linecap="round">
   <path class="steam" d="M60 58c-20-16 16-21 1-37"/><path class="steam" d="M91 48c-18-14 14-26 1-39"/><path class="steam" d="M121 54c-17-19 14-23 0-37"/>
   </g><g class="grill">
   <path d="M131 105l56-31" stroke="#422214" stroke-width="14" stroke-linecap="round"/>
   <ellipse cx="89" cy="99" rx="69" ry="18" fill="#341a12"/>
   <g class="toss"><image href="/assets/${pic}.webp" x="37" y="21" width="103" height="91"/></g>
   <path fill="#c52419" stroke="#422214" stroke-linejoin="round" stroke-width="5" d="M20 99q67 26 138 0l-16 24q-7 10-53 10t-53-10z"/>
   <path d="M46 114l6 7 17 2" stroke="#ffbd66" fill="none" stroke-width="5" stroke-linecap="round"/></g>`
 }else if(stage==='Diantar'){
  drawing=`<g stroke="white" stroke-width="5" stroke-linecap="round">
    <path class="wind" d="M6 31h34M12 43h9M165 24h19"/><path class="wind" d="M128 53h25M1 100h14"/></g>
   <path class="road" d="M-15 145H220" stroke="#c97821" stroke-width="4" stroke-dasharray="26 12"/>
   ${wheel(51)}${wheel(151)}
   <g class="ride" stroke="#402319" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
    <path fill="#de3119" d="M21 110q2-29 35-29h22l21 31h20l8-42-9-13 12-6q19 17 23 40 19 4 24 18-36-11-47 12H73q-13-22-52-11Z"/>
    <rect x="9" y="53" width="46" height="34" rx="6" fill="#fff8db"/><path d="M8 63h47"/><path stroke="#d63219" d="M26 72h9"/>
    <path stroke-width="12" d="M55 85h34"/><path stroke-width="16" d="M79 78l28 6-9 22h10"/>
    <path fill="#ba2115" d="M59 76q8-33 25-35l15 8-7 31z"/>
    <path fill="#ffcb93" d="M77 34a19 19 0 1 1 34-8v17q-3 13-18 7Z"/>
    <path fill="#fdf5dc" d="M70 34q-2-28 22-28 17 0 23 18H95v15z"/><circle cx="104" cy="33" r="2"/>
    <path fill="none" stroke-width="11" d="M84 55l14 13 28-9"/><path stroke="#ffbf86" stroke-width="6" d="M100 68l25-9"/>
   </g>`
 }else if(['Sampai','Selesai','Siap diambil'].includes(stage)){
  drawing=`<g stroke="#472316" stroke-width="4" stroke-linejoin="round">
    <path fill="#fff6d5" d="M53 78h101v57H53z"/><path fill="#ed4422" d="m38 82 65-51 64 51h-17l-47-33-47 33Z"/>
    <path fill="#693720" d="M91 135V88h26v47z"/><rect x="63" y="90" width="16" height="19" fill="#ffc63b"/>
    <path d="M32 136h143" stroke-linecap="round"/>
   </g>
   <g class="pin"><path d="M53 66C43 55 30 42 30 29a23 23 0 1 1 46 0c0 13-13 26-23 37Z" fill="#ce2515" stroke="#fff5d7" stroke-width="4"/><circle cx="53" cy="29" r="9" fill="#ffefba"/></g>
   <g transform="translate(145 109) scale(1.23)"><g class="land">${bag}</g></g>`
 }else return '<img src="/assets/'+pic+'.webp" alt="">'
 return `<svg aria-hidden="true" class="scene" viewBox="0 0 200 160"><ellipse cx="102" cy="141" rx="76" ry="7" fill="#ab541e" opacity=".2"/>${drawing}</svg>`
}
let tones,ringer=true
try{ringer=localStorage.getItem('ks-ring')!=='off'}catch{}
function startAudio(){
 try{
  tones||=new (window.AudioContext||window.webkitAudioContext)()
  if(tones.state!=='running')tones.resume().catch(()=>{})
 }catch{}
}
for(const ev of ['pointerdown','keydown','click'])addEventListener(ev,()=>{if(ringer)startAudio()},{passive:true})
function ring(stage){
 if(!ringer||document.hidden||tones?.state!=='running')return
 const notes=({Dibuat:[523,659,784],Diantar:[784,988],Sampai:[659,784,1047,1319],Selesai:[1047,784,1047],'Siap diambil':[659,784,1047]})[stage]||[587,880]
 notes.forEach((f,i)=>{
  const t=tones.currentTime+.125*i,osc=tones.createOscillator(),gain=tones.createGain()
  osc.frequency.value=f
  gain.gain.setValueAtTime(.0001,t)
  gain.gain.exponentialRampToValueAtTime(.13,t+.018)
  gain.gain.exponentialRampToValueAtTime(.0001,t+.43)
  osc.connect(gain).connect(tones.destination)
  osc.start(t);osc.stop(t+.45)
 })
}