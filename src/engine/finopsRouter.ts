import type { BudgetState, Route } from './types'
// All spend is modeled in integer microdollars. Neither rate is a provider quote.
export function ledger(limit: number): BudgetState {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error('Invalid allocation')
  return { limit, spent: 0, naive: 0, latency: 0, baseline: 0 }
}
export function route(b: BudgetState): Route | 'stop' {
  if (b.spent >= b.limit) return 'stop'
  return b.spent * 5 >= b.limit * 4 ? 'adaption-small-8b' : 'frontier-large'
}
export function charge(b: BudgetState, tokens: number) {
  const tier = route(b)
  if (!Number.isSafeInteger(tokens) || tokens <= 0 || tier === 'stop') return null
  const cost = tokens * (tier === 'frontier-large' ? 10 : 1)
  if (cost > b.limit - b.spent) return null
  b.naive += tokens * 10
  b.spent += cost
  b.baseline += Math.ceil(tokens * 0.8)
  b.latency += Math.ceil(tokens * (tier === 'frontier-large' ? 0.8 : 0.25))
  return { tokens, cost, route: tier }
}
export const usd = (v: number) => '$' + (v / 1e6).toFixed(5)
