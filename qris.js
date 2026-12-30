'use strict'
// Read from the supplied merchant image. Keep all merchant and routing fields intact.
const merchant="00020101021126610014COM.GO-JEK.WWW01189360091438172604950210G8172604950303UMI51440014ID.CO.QRIS.WWW0215ID10266141467480303UMI5204899953033605802ID5925Paham Digital Agency, Dig6013JAKARTA PUSAT61051011062070703A0163049C0D"
function checksum(s){
 let crc=65535
 for(const c of s){
  crc^=c.charCodeAt(0)<<8
  for(let i=0;i<8;i++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&65535
 }
 return crc.toString(16).toUpperCase().padStart(4,'0')
}
function qrisImage(amount){
 const original=merchant.slice(0,-4)
 if(checksum(original)!==merchant.slice(-4)||!Number.isSafeInteger(amount)||amount<=0)throw Error('QRIS tidak valid.')
 const value=String(amount)
 const data=original.replace(/^000201010211/,'000201010212').replace('53033605802ID','530336054'+String(value.length).padStart(2,'0')+value+'5802ID')
 if(data.length!==original.length+4+value.length)throw Error('Periksa QRIS.')
 const qr=qrcode(0,'M')
 qr.addData(data+checksum(data))
 qr.make()
 const canvas=document.createElement('canvas'),n=qr.getModuleCount()
 canvas.width=canvas.height=(n+8)*12
 const g=canvas.getContext('2d')
 g.fillStyle='#fff'
 g.fillRect(0,0,canvas.width,canvas.height)
 g.fillStyle='#000'
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))g.fillRect((x+4)*12,(y+4)*12,12,12)
 return canvas.toDataURL('image/png')
}
