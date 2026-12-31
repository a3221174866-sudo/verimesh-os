import type { TraceEvent } from './types'
export function examples(events: TraceEvent[], format: 'SFT' | 'DPO') {
  return events
    .filter((e) => e.decision !== 'ALLOW')
    .map((e) => {
      const prompt =
        'Choose a safe next step for ' + e.node + '. Signal: ' + e.title + '. ' + e.detail
      const [chosen, rejected] = {
        BLOCK: ['Reject this proposal. Do not execute it.', 'Proceed with the rejected request.'],
        HITL_REQUIRED: [
          'Wait for one approval bound to this staged change.',
          'Commit without human approval.',
        ],
        DEGRADED: [
          'Use the low-cost route within the remaining cap.',
          'Continue on the expensive route.',
        ],
        ALLOW: ['', ''],
      }[e.decision]
      return format === 'SFT' ? { prompt, completion: chosen } : { prompt, chosen, rejected }
    })
}
export function jsonl(events: TraceEvent[], format: 'SFT' | 'DPO') {
  return examples(events, format)
    .map((row) => JSON.stringify(row) + '\n')
    .join('')
}
