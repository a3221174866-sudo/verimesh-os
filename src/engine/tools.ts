import { z } from 'zod'
import { required } from './scenarios'
import type { Input } from './types'
const cents = z.number().int().nonnegative()
export const snapshot = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('payout'),
      grossCents: cents,
      feeCents: cents,
      unallocatedCents: cents,
      heldCents: cents,
      scheduledCents: cents,
      paidCents: z.literal(0),
    })
    .strict(),
  z
    .object({
      kind: z.literal('cloud'),
      revision: z.number().int(),
      healthy: z.number().int().min(0).max(5),
      total: z.literal(5),
    })
    .strict(),
  z
    .object({
      kind: z.literal('legal'),
      counselQueue: z.array(z.string()).max(1),
      published: z.literal(false),
    })
    .strict(),
])
export type Snapshot = z.infer<typeof snapshot>
export function initial(i: Input): Snapshot {
  if (i.scenario === 'payout')
    return {
      kind: 'payout',
      grossCents: i.amount * 100,
      feeCents: i.amount * 10,
      unallocatedCents: i.amount * 90,
      heldCents: 0,
      scheduledCents: 0,
      paidCents: 0,
    }
  if (i.scenario === 'cloud') return { kind: 'cloud', revision: 42, healthy: 1, total: 5 }
  return { kind: 'legal', counselQueue: [], published: false }
}
export function transition(i: Input): Snapshot {
  const next = initial(i)
  switch (next.kind) {
    case 'payout':
      if (i.dispute || i.day < 7) next.heldCents = next.unallocatedCents
      else next.scheduledCents = next.unallocatedCents
      next.unallocatedCents = 0
      break
    case 'cloud':
      next.revision = 41
      next.healthy = 5
      break
    case 'legal':
      next.counselQueue.push(required(i).quote)
      break
  }
  return snapshot.parse(next)
}
// Verify business postconditions separately from the mutation.
export function postcondition(i: Input, v: Snapshot) {
  if (v.kind !== i.scenario) return false
  if (v.kind === 'payout') {
    const expected = i.amount * 90
    return (
      v.grossCents === i.amount * 100 &&
      v.feeCents === i.amount * 10 &&
      v.unallocatedCents === 0 &&
      v.heldCents + v.scheduledCents === expected &&
      v.heldCents === (i.day >= 7 && !i.dispute ? 0 : expected) &&
      v.paidCents === 0
    )
  }
  if (v.kind === 'cloud') return v.revision === 41 && v.healthy === v.total && v.total === 5
  return v.counselQueue.length === 1 && v.counselQueue[0] === required(i).quote && !v.published
}
