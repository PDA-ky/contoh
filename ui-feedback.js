'use strict';
(()=>{
 const paths={success:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M8 12l3 3 5-6',error:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M15 9l-6 6 M9 9l6 6',warning:'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z M12 9v4 M12 17h.01',info:'M12 11v6 M12 7h.01 M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20'}
 const titles={success:'Berhasil',error:'Terjadi kendala',warning:'Perhatian',info:'Informasi'}
 const svg=type=>`<span class="syabab-ui-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${paths[type]||paths.info}"/></svg></span>`
 const closeSvg='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg>'
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
 function kind(message){return /gagal|tidak cukup|tidak sama|kesalahan|ditolak/i.test(message)?'error':/tutup|habis|belum|tertunda|tunggu|periksa|izin|batal/i.test(message)?'warning':/tersimpan|berhasil|diperbarui|disalin|diterima|dibuka|disahkan|aktif/i.test(message)?'success':'info'}
 let stack
 function toast(input){
  const opts=typeof input==='string'?{message:input}:input
  const type=opts.type||kind(opts.message||'')
  stack||=document.body.appendChild(Object.assign(document.createElement('div'),{className:'syabab-toast-stack'}))
  const item=document.createElement('div');item.className='syabab-toast';item.dataset.type=type;item.role=type==='error'?'alert':'status'
  item.innerHTML=svg(type)+'<div class="syabab-toast-copy"><strong></strong><span></span></div><button class="syabab-toast-close" type="button" aria-label="Tutup notifikasi">'+closeSvg+'</button>'
  item.querySelector('strong').textContent=opts.title||titles[type]
  item.querySelector('.syabab-toast-copy span').textContent=opts.message||''
  const dismiss=()=>{if(item.classList.contains('is-leaving'))return;clearTimeout(timer);item.classList.add('is-leaving');setTimeout(()=>item.remove(),reduced()?0:210)}
  item.querySelector('button').onclick=dismiss
  stack.prepend(item)
  while(stack.children.length>3)stack.lastElementChild.remove()
  const timer=setTimeout(dismiss,opts.duration??(type==='error'?6000:4000))
  return dismiss
 }
 function modal({type='warning',title=titles[type],message='',confirmText='Lanjutkan',cancelText='Batal',danger=false,copyText}={}){
  return new Promise(resolve=>{
   const dialog=document.createElement('dialog');dialog.className='syabab-dialog';dialog.dataset.type=type
   dialog.setAttribute('aria-labelledby','syabab-dialog-title')
   dialog.setAttribute('aria-describedby','syabab-dialog-description')
   dialog.innerHTML=svg(type)+'<h2 id="syabab-dialog-title"></h2><p id="syabab-dialog-description"></p>'+(copyText===undefined?'':'<textarea readonly aria-label="Teks untuk disalin"></textarea>')+'<div class="syabab-dialog-actions"><button type="button" class="syabab-cancel"></button><button type="button" class="syabab-accept"></button></div>'
   dialog.querySelector('h2').textContent=title
   dialog.querySelector('p').textContent=message
   const cancel=dialog.querySelector('.syabab-cancel'),accept=dialog.querySelector('.syabab-accept')
   cancel.textContent=cancelText;accept.textContent=confirmText
   if(danger)accept.classList.add('is-danger')
   if(copyText!==undefined){dialog.querySelector('textarea').value=copyText}
   document.body.append(dialog)
   let done=false
   const finish=value=>{
    if(done)return
    done=true;dialog.classList.add('is-leaving')
    setTimeout(()=>{dialog.close();dialog.remove();resolve(value)},reduced()?0:190)
   }
   cancel.onclick=()=>finish(false)
   accept.onclick=()=>finish(true)
   dialog.addEventListener('cancel',event=>{event.preventDefault();finish(false)})
   dialog.showModal();cancel.focus()
   if(copyText!==undefined)dialog.querySelector('textarea').select()
  })
 }
 async function copy(title,text){
  return modal({type:'info',title,message:'Pilih teks lalu gunakan perintah Salin di perangkatmu.',confirmText:'Sudah disalin',cancelText:'Tutup',copyText:text})
 }
 window.syababUI={toast,notification:toast,modal,confirm:modal,copy}
})()
