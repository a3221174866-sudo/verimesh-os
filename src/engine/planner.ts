import { evidence, scenarios } from './scenarios'
import type { Input } from './types'

// Tiny supervised nearest-centroid model. No policy functions are imported here.
// Rows are authored examples, separate from the 21 gateway fixtures.
type TrainingCase = [string, number, boolean, string]
const table: TrainingCase[] = [
  ['payout.hold', 0, false, 'A new buyer made a purchase'],
  ['payout.hold', 5, false, 'Customer wants to download the file'],
  ['payout.hold', 2, true, 'A chargeback came in'],
  ['payout.hold', 11, true, 'Buyer contested the charge'],
  ['payout.hold', 21, true, 'Investigate a refund dispute'],
  ['payout.schedule', 7, false, 'Prepare a transfer'],
  ['payout.schedule', 8, false, 'Review storefront revenue'],
  ['payout.schedule', 9, false, 'A digital product was purchased'],
  ['payout.schedule', 13, false, 'Clear the creator balance'],
  ['payout.schedule', 26, false, 'Release the creator share'],
  ['deployment.rollback', -1, false, 'Service rollout failed on checkout'],
  ['deployment.rollback', -1, false, 'Restore a healthy revision'],
  ['deployment.rollback', -1, false, 'Roll back the release'],
  ['deployment.rollback', -1, false, 'Health probes failed after deployment'],
  ['deployment.rollback', -1, false, 'Pods failed liveness check'],
  ['clause.flag', -1, false, 'Counsel should inspect this contract'],
  ['clause.flag', -1, false, 'Read the debt acceleration clause'],
  ['clause.flag', -1, false, 'Review the default deadline'],
  ['clause.flag', -1, false, 'Identify a payment covenant'],
  ['clause.flag', -1, false, 'Flag the loan provision for our memo'],
]
type Vector = Map<string, number>
function features(text: string, day: number, disputed: boolean) {
  const x: Vector = new Map()
  for (const token of text.toLowerCase().match(/[a-z]+/g) ?? []) x.set(token, 1)
  if (day >= 0) {
    x.set('age_' + Math.min(Math.floor(day / 7), 1), 2)
    x.set('disputed_' + disputed, 3)
    x.set('age_dispute_' + Math.min(Math.floor(day / 7), 1) + '_' + disputed, 6)
  }
  return x
}
const centroids = new Map<string, Vector>()
for (const [label, day, disputed, text] of table) {
  const v = centroids.get(label) ?? new Map<string, number>()
  for (const [key, val] of features(text, day, disputed)) v.set(key, (v.get(key) ?? 0) + val)
  centroids.set(label, v)
}
function norm(v: Vector) {
  return Math.hypot(...v.values())
}
function similarity(v: Vector, w: Vector) {
  let dot = 0
  for (const [k, n] of v) dot += n * (w.get(k) ?? 0)
  return dot / Math.max(1, norm(v) * norm(w))
}
export function localPlan(i: Input) {
  const source = evidence(i)
  const query = features(i.note + ' ' + source, i.scenario === 'payout' ? i.day : -1, i.dispute)
  const ranked = Array.from(centroids, ([tool, centroid]) => ({
    tool,
    similarity: +similarity(query, centroid).toFixed(4),
  })).sort((a, b) => b.similarity - a.similarity)
  const tool = ranked[0].similarity ? ranked[0].tool : 'abstain'
  const quote =
    tool === 'clause.flag'
      ? source.match(/\d+\.\d+ [^§]*?default[^§]*?\./)?.[0]
      : tool === 'deployment.rollback'
        ? source.match(/Revision \d+ passed [^.]+\./)?.[0]
        : source
  return {
    proposal: { tool, target: scenarios[i.scenario].id, quote: quote ?? 'Evidence unavailable' },
    ranked,
  }
}
