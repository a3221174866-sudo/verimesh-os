import type { TraceEvent, EventData } from './types'
const genesis = '0'.repeat(64)
function stable(v: unknown): string {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']'
  if (v !== null && typeof v === 'object')
    return (
      '{' +
      Object.keys(v)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + stable((v as Record<string, unknown>)[k]))
        .join(',') +
      '}'
    )
  if (v === undefined) throw new Error('Unserializable payload')
  return JSON.stringify(v)
}
async function digest(obj: unknown) {
  const result = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stable(obj)))
  return Array.from(new Uint8Array(result), (n) => n.toString(16).padStart(2, '0')).join('')
}
export async function seal(
  prev: TraceEvent | undefined,
  run: string,
  payload: EventData,
  timestamp_ms = Date.now(),
): Promise<TraceEvent> {
  const body = structuredClone(payload)
  const meta = {
    prev_hash: prev?.hash ?? genesis,
    run,
    seq: (prev?.seq ?? 0) + 1,
    timestamp_ms,
    payload_hash: await digest(body),
  }
  return { ...body, ...meta, hash: await digest(meta) }
}
export async function verifyChain(events: TraceEvent[], expectedHead?: string) {
  try {
    if (!events.length) return false
    let previous: TraceEvent | undefined
    for (const e of events) {
      const { seq, run, timestamp_ms, prev_hash, payload_hash, hash, ...body } = e
      const check = await seal(previous, events[0].run, body, timestamp_ms)
      if (
        run !== check.run ||
        seq !== check.seq ||
        prev_hash !== check.prev_hash ||
        payload_hash !== check.payload_hash ||
        hash !== check.hash
      )
        return false
      previous = e
    }
    return !expectedHead || previous?.hash === expectedHead
  } catch {
    return false
  }
}
