'use strict'
const stages={
 Baru:['Permintaan masuk','Gerobak akan memeriksa pesananmu.'],
 Diterima:['Pesanan diterima','Gerobak sedang mengecek ongkir.'],
 Tagihan:['Ongkir sudah ditetapkan','Periksa total dan bayar dengan QRIS.'],
 Ambil:['Pesanan diterima','Total sudah siap. Silakan bayar dengan QRIS.'],
 Verifikasi:['Bukti sudah dikirim','Gerobak sedang memeriksa pembayaran.'],
 Ulang:['Periksa bukti pembayaran','Kirim ulang bukti yang jelas tanpa membayar lagi.'],
 Dibuat:['Sedang dibuat','Pembayaran berhasil. Tim kami sedang menyiapkan pesananmu.'],
 Diantar:['Sedang diantar','Kurir dalam perjalanan ke alamatmu.'],
 Sampai:['Pesanan sampai!','Konfirmasi setelah pesanan ada di tanganmu.'],
 'Siap diambil':['Siap diambil','Ambil di gerobak, lalu konfirmasi penerimaan.'],
 Selesai:['Sudah diterima','Terima kasih sudah memesan!'],
 Batal:['Pesanan dibatalkan','Hubungi gerobak jika ada pertanyaan.']
}
function phase(o){
 if(o.state!=='Diterima')return o.state
 if(o.paid)return 'Dibuat'
 if(o.reported===1)return 'Verifikasi'
 if(o.reported===2)return 'Ulang'
 if(o.fee===null)return 'Diterima'
 return o.service==='delivery'?'Tagihan':'Ambil'
}