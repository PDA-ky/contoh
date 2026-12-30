// Integer rupiah throughout. This module has no database or UI dependencies.
export function salaryRate(branch,workers,rates){
 if(workers!==1&&workers!==2)return null
 const defaults=branch==='aphen'?{single:100000,two:50000}:{single:90000,two:50000}
 const rate=rates||defaults
 return workers===1?rate.single:rate.two
}

export function closingTotals(input){
 const value=(key)=>{
  const n=input[key]??0
  if(!Number.isSafeInteger(n)||n<0)throw Error('Nominal '+key+' tidak valid.')
  return n
 }
 const openingCash=value('openingCash'),cashSales=value('cashSales'),qrisSales=value('qrisSales'),transferSales=value('transferSales')
 const cashExpenses=value('cashExpenses'),otherExpenses=value('otherExpenses')
 const salaryTotal=value('salaryTotal'),salaryPaidCash=value('salaryPaidCash')
 const salaryPaidOther=value('salaryPaidOther'),oldSalaryPayoutCash=value('oldSalaryPayoutCash')
 const actualCash=value('actualCash'),nextChange=value('nextChange')
 if(salaryPaidCash+salaryPaidOther>salaryTotal)throw Error('Pembayaran gaji melebihi gaji hari ini.')
 const expectedCash=openingCash+cashSales-cashExpenses-salaryPaidCash-oldSalaryPayoutCash
 const difference=actualCash-expectedCash
 if(nextChange>actualCash)throw Error('Uang pecah besok melebihi kas aktual.')
 const materialsCost=input.materialsCost==null?null:value('materialsCost')
 const sales=cashSales+qrisSales+transferSales
 const operatingResult=sales-cashExpenses-otherExpenses-salaryTotal-Math.max(0,-difference)-(materialsCost||0)
 return {sales,cashSales,qrisSales,transferSales,cashExpenses,otherExpenses,salaryTotal,
  salaryPaidCash,salaryPaidOther,salarySaved:salaryTotal-salaryPaidCash-salaryPaidOther,
  oldSalaryPayoutCash,openingCash,expectedCash,actualCash,difference,nextChange,
  deposit:actualCash-nextChange,materialsCost,operatingResult,
  resultLabel:materialsCost==null?'Sisa hasil usaha sementara':'Sisa hasil usaha'}
}
