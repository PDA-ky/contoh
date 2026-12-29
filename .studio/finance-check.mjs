import assert from 'node:assert/strict'
import {closingTotals,salaryRate} from '../finance.mjs'

assert.equal(salaryRate('kuta-padang',1),90000)
assert.equal(salaryRate('kuta-padang',2),50000)
assert.equal(salaryRate('aphen',1),100000)
assert.equal(salaryRate('aphen',2),50000)
assert.equal(salaryRate('aphen',3),null)
const base={openingCash:50000,cashSales:500000,qrisSales:200000,cashExpenses:30000,
 otherExpenses:0,salaryTotal:90000,actualCash:420000,nextChange:50000}
const paid=closingTotals({...base,salaryPaidCash:90000})
assert.equal(paid.expectedCash,430000)
assert.equal(paid.difference,-10000)
assert.equal(paid.deposit,370000)
assert.equal(paid.sales,700000)
assert.equal(paid.operatingResult,570000)
assert.equal(paid.resultLabel,'Sisa hasil usaha sementara')
const saved=closingTotals({...base,salaryPaidCash:0})
assert.equal(saved.expectedCash,520000)
assert.equal(saved.salarySaved,90000)
assert.equal(closingTotals({...base,actualCash:520000,salaryPaidCash:0,oldSalaryPayoutCash:10000}).expectedCash,510000)
assert.throws(()=>closingTotals({...base,nextChange:500000}),/Uang pecah/)
console.log('OK: wage rates, cash match, shortage, deposit, QRIS separation, saved wage and prior payout')
