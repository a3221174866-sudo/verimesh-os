// Independent offline verifier. Requires no package installation.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const encode = (x) =>
  Array.isArray(x)
    ? '[' + x.map(encode).join(',') + ']'
    : x !== null && typeof x === 'object'
      ? '{' +
        Object.keys(x)
          .sort()
          .map((k) => JSON.stringify(k) + ':' + encode(x[k]))
          .join(',') +
        '}'
      : JSON.stringify(x)
const sha256 = (value) => createHash('sha256').update(encode(value)).digest('hex')
try {
  const [, , path, anchor] = process.argv
  assert(path, 'Pass an audit JSON file and optionally a separately retained head.')
  const { events, head } = JSON.parse(readFileSync(path, 'utf8'))
  assert(Array.isArray(events) && events.length > 0, 'No events')
  let last = '0'.repeat(64)
  for (const [i, row] of events.entries()) {
    const { seq, run, timestamp_ms, prev_hash, payload_hash, hash, ...data } = row
    assert(
      seq === i + 1 && run === events[0].run && prev_hash === last,
      'Sequence mismatch at record ' + (i + 1),
    )
    assert(payload_hash === sha256(data), 'Payload mismatch at record ' + seq)
    assert(
      hash === sha256({ seq, run, timestamp_ms, prev_hash, payload_hash }),
      'Link mismatch at record ' + seq,
    )
    last = hash
  }
  assert(head === last && (!anchor || anchor === last), 'Head mismatch')
  console.log(
    events.length +
      ' records verified. ' +
      (anchor ? 'Independent head matched.' : 'No independent head provided.'),
  )
} catch (err) {
  console.error('Verification failed. ' + err.message)
  process.exitCode = 1
}
