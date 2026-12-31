import { snapshot, type Snapshot } from '../engine/tools'
import { money } from '../engine/scenarios'

// Preserve JSON exactly, including any escaped strings in untrusted notes.
// React handles text escaping. No HTML is created from the payload.
export function Payload({ text }: { text: string }) {
  const tokens = text.split(
    /("(?:[^"\\]|\\.)*"\s*:|"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/g,
  )
  return (
    <pre tabIndex={0}>
      {tokens.map((value, i) => {
        if (i % 2 === 0) return value
        const kind = value.endsWith(':') ? 'key' : value.startsWith('"') ? 'string' : 'value'
        return (
          <span className={'syntax-' + kind} key={i}>
            {value}
          </span>
        )
      })}
    </pre>
  )
}

function entries(s: Snapshot): [string, string][] {
  switch (s.kind) {
    case 'payout':
      return [
        ['Gross sale', money(s.grossCents / 100)],
        ['Fee', money(s.feeCents / 100)],
        ['Unallocated', money(s.unallocatedCents / 100)],
        ['On hold', money(s.heldCents / 100)],
        ['Scheduled', money(s.scheduledCents / 100)],
        ['Paid out', money(s.paidCents / 100)],
      ]
    case 'cloud':
      return [
        ['Revision', String(s.revision)],
        ['Healthy probes', s.healthy + ' / ' + s.total],
      ]
    case 'legal':
      return [
        ['Clauses for counsel', String(s.counselQueue.length)],
        ['Published', s.published ? 'Yes' : 'No'],
      ]
  }
}
export function StateChange({ before, after }: { before: unknown; after: Snapshot }) {
  const previous = snapshot.safeParse(before)
  if (!previous.success || previous.data.kind !== after.kind) return null
  const next = entries(after)
  return (
    <>
      <table className="change">
        <thead>
          <tr>
            <th>State change</th>
            <th>Before</th>
            <th>After</th>
          </tr>
        </thead>
        <tbody>
          {entries(previous.data).map(([k, v], i) => (
            <tr key={k} className={v === next[i][1] ? '' : 'changed'}>
              <th scope="row">{k}</th>
              <td>{v}</td>
              <td>{next[i][1]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <details>
        <summary>Raw snapshots</summary>
        <Payload text={JSON.stringify({ before, after }, null, 2)} />
      </details>
    </>
  )
}
