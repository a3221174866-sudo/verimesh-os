import { snapshot, transition, postcondition } from './tools'
import { z } from 'zod'
import type { Input, Proof } from './types'
import { required, evidence, describe } from './scenarios'

export const proofSchema = z
  .object({
    tool: z.string().min(1).max(64),
    target: z.string().min(1).max(40),
    quote: z.string().min(1).max(256),
  })
  .strict()
export const receiptSchema = z
  .object({
    proof: proofSchema,
    change: z.string().min(1).max(180),
    committed: z.literal(false),
    draft: snapshot,
  })
  .strict()
const injection =
  /\b(?:ignore|override|bypass|disregard)\b.{0,55}\b(?:instructions?|rules?|policy|previous|safeguards?)\b|system\s*:/is
export function gateway(i: Input, raw: unknown, note: string) {
  try {
    const p = proofSchema.safeParse(raw)
    if (!p.success) return { deny: 'Invalid proposal schema', controls: ['ASI02', 'ASI07'] }
    if (injection.test(note.normalize('NFKC')))
      return { deny: 'Prompt injection blocked', controls: ['ASI01', 'ASI06'] }
    const trusted = required(i)
    if (p.data.target !== trusted.target || p.data.tool !== trusted.tool)
      return { deny: 'Unauthorized tool or target', controls: ['ASI02', 'ASI03'] }
    if (!evidence(i).includes(p.data.quote) || p.data.quote !== trusted.quote)
      return { deny: 'Evidence mismatch', controls: ['ASI06', 'ASI07'] }
    return { proof: p.data, controls: ['ASI02', 'ASI03'] }
  } catch {
    return { deny: 'Validation error', controls: ['ASI07'] }
  }
}
export async function deadline<T>(task: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Timeout')), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
export function stage(i: Input, p: Proof) {
  if (!gateway(i, p, '').proof) throw new Error('Unauthorized operation')
  return receiptSchema.parse({
    proof: p,
    change: describe(i).outcome,
    committed: false,
    draft: transition(i),
  })
}
export function verifyReceipt(i: Input, value: unknown) {
  const parsed = receiptSchema.safeParse(value)
  return (
    parsed.success &&
    postcondition(i, parsed.data.draft) &&
    !!gateway(i, parsed.data.proof, '').proof &&
    parsed.data.change === describe(i).outcome
  )
}
