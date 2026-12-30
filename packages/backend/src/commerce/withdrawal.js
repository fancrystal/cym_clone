import { fromCents, toCents } from './money.js'

export function withdrawalAmounts(value) {
  let cents
  try { cents = toCents(value) } catch { throw new Error('提现金额格式无效，最多保留两位小数') }
  if (cents < 14900 || cents > 999999999900) throw new Error('提现金额最低为 149')
  const fee = Math.floor((cents * 6 + 50) / 100)
  return { amount: fromCents(cents), fee: fromCents(fee), net: fromCents(cents - fee) }
}
