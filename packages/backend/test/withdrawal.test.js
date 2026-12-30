import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withdrawalAmounts } from '../src/commerce/withdrawal.js'
test('提现最低149并支持两位小数，手续费按分四舍五入',()=>{
 assert.deepEqual(withdrawalAmounts('149'),{amount:'149.00',fee:'8.94',net:'140.06'})
 assert.deepEqual(withdrawalAmounts('149.09'),{amount:'149.09',fee:'8.95',net:'140.14'})
 assert.deepEqual(withdrawalAmounts('151'),{amount:'151.00',fee:'9.06',net:'141.94'})
 for(const x of ['148.99','0','-149','abc','149.001'])assert.throws(()=>withdrawalAmounts(x))
})
