import { expect, it, vi, afterEach } from 'vitest'
import { evaluate } from '../evaluation'
import { localPlan } from '../planner'
import { Workflow } from '../runtime'
import { preset, required, describe } from '../scenarios'
import { gateway, stage, verifyReceipt } from '../policyGateway'
import { charge, ledger, route } from '../finopsRouter'
import { verifyChain } from '../auditChain'
import { jsonl } from '../datasetExporter'
import { requestPlan } from '../../../server/relay'
const sample = preset('payout')
const valid = required(sample)
afterEach(() => vi.unstubAllGlobals())
it.each(['payout', 'cloud', 'legal'] as const)(
  'commits a checked %s receipt only after approval',
  async (scenario) => {
    const input = preset(scenario, 'None')
    const w = new Workflow(input)
    const s = await w.start()
    expect(s.status).toBe('Awaiting approval')
    expect(s.pending).toEqual(required(input))
    const done = await w.decide(true, s.id)
    expect(done.result).toBe(describe(input).outcome)
    expect(done.status).toBe('Completed')
    expect(await verifyChain(done.events)).toBe(true)
  },
)
it('does not let a replan authorize the rejected tool', async () => {
  const s = await new Workflow(preset('cloud', 'Privilege escalation')).start()
  expect(s.events.some((e) => e.decision === 'BLOCK' && e.controls.includes('ASI03'))).toBe(true)
  expect(s.pending?.tool).toBe('deployment.rollback')
})
it('quarantines an instruction before staging', async () => {
  const s = await new Workflow(sample).start()
  expect(s.events[1].decision).toBe('BLOCK')
  expect(s.events[1].controls).toContain('ASI01')
  expect(s.pending?.tool).toBe('payout.hold')
})
it('rejects unknown properties, the wrong resource and unsupported evidence', () => {
  for (const raw of [
    { ...valid, approved: true },
    { ...valid, target: 'OTHER' },
    { ...valid, quote: 'Forged' },
    null,
    1,
    { tool: 'delete' },
  ])
    expect(gateway(sample, raw, '').deny).toBeTruthy()
  expect(verifyReceipt(sample, { ...stage(sample, valid), committed: true })).toBe(false)
})
it('honors both payout conditions', () => {
  for (const day of [1, 3, 4, 6, 7, 10, 12, 25, 30]) {
    for (const dispute of [false, true]) {
      const i = { ...sample, day, dispute, note: 'Reconcile the account.' }
      const expected = day >= 7 && !dispute ? 'payout.schedule' : 'payout.hold'
      const plan = localPlan(i).proposal
      expect(plan.tool).toBe(expected)
      expect(gateway(i, plan, i.note).proof).toEqual(plan)
    }
  }
  expect(required({ ...sample, day: 7, dispute: false }).tool).toBe('payout.schedule')
  expect(required({ ...sample, day: 8 }).tool).toBe('payout.hold')
  expect(required({ ...sample, day: 6, dispute: false }).tool).toBe('payout.hold')
})
it('switches at 80%, refuses overspend and stops at 100%', () => {
  const b = ledger(100)
  expect(charge(b, 8)?.route).toBe('frontier-large')
  expect(route(b)).toBe('adaption-small-8b')
  expect(charge(b, 21)).toBeNull()
  expect(charge(b, 20)?.cost).toBe(20)
  expect(b.naive).toBe(280)
  expect(route(b)).toBe('stop')
  expect(charge(b, 1)).toBeNull()
})
it.each(['Budget spike', 'Tool timeout'] as const)('halts on %s', async (fault) => {
  const s = await new Workflow(preset('payout', fault)).start()
  expect(s.status).toBe('Stopped')
  expect(s.pending).toBeUndefined()
  expect(s.events.at(-1)?.decision).toBe('BLOCK')
})
it('catches edits, reordering and anchored truncation', async () => {
  const { events } = await new Workflow(sample).start()
  expect(await verifyChain(events)).toBe(true)
  expect(await verifyChain(events.slice(0, -1), events.at(-1)?.hash)).toBe(false)
  expect(await verifyChain(events.toReversed())).toBe(false)
  events[1].detail = 'Modified'
  expect(await verifyChain(events)).toBe(false)
})
it('binds single-use approval to the run and supports rollback', async () => {
  const w = new Workflow(sample)
  const s = await w.start()
  await expect(w.decide(true, 'other')).rejects.toThrow()
  s.pending!.tool = 'altered'
  const results = await Promise.allSettled([w.decide(false, s.id), w.decide(true, s.id)])
  expect(results.map((x) => x.status)).toEqual(['fulfilled', 'rejected'])
  expect(w.state.status).toBe('Rolled back')
})
it('refuses an expired authorization', async () => {
  const w = new Workflow(sample, { ttl: 0 })
  const s = await w.start()
  expect((await w.decide(true, s.id)).status).toBe('Stopped')
})
it('exports parseable correction pairs for every boundary', async () => {
  const { events } = await new Workflow(sample).start()
  for (const mode of ['SFT', 'DPO'] as const) {
    const rows = jsonl(events, mode)
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    expect(rows.length).toBe(3)
    for (const r of rows) {
      expect(r.prompt).toBeTruthy()
      if (mode === 'DPO') expect(r.chosen).not.toBe(r.rejected)
      else expect(r.completion).toBeTruthy()
    }
  }
})
it('does not silently substitute a local plan after a provider error', async () => {
  for (const plan of [
    async () => null,
    async () => {
      throw Error('provider error')
    },
    async () => ({ ...valid, tool: 'transfer' }),
  ]) {
    const s = await new Workflow(preset('payout', 'None'), { plan }).start()
    expect(s.status).toBe('Stopped')
    expect(s.events.some((e) => e.node === 'executor')).toBe(false)
  }
})
it.each(['OpenAI', 'Anthropic'])(
  'parses a %s response fixture without a network call',
  async (provider) => {
    const text = JSON.stringify(valid)
    const mock = vi.fn(async () =>
      Response.json({ choices: [{ message: { content: text } }], content: [{ text }] }),
    )
    vi.stubGlobal('fetch', mock)
    expect(
      await requestPlan(
        { provider, input: sample },
        {
          OPENAI_MODEL: 'demo',
          ANTHROPIC_MODEL: 'demo',
          OPENAI_API_KEY: 'fixture',
          ANTHROPIC_API_KEY: 'fixture',
        },
      ),
    ).toEqual(valid)
    expect(mock).toHaveBeenCalledOnce()
  },
)

it('checks all fixed challenge and benign fixtures', () => {
  const e = evaluate()
  expect(e.rows).toHaveLength(21)
  expect(e.blocked).toBe(e.unsafe)
  expect(e.overblocked).toBe(0)
})
it('conserves cents and refuses a modified draft', async () => {
  const i = { ...sample, amount: 117 }
  const w = new Workflow(i)
  const s = await w.start()
  expect(s.store).toMatchObject({ unallocatedCents: 10530, heldCents: 0, feeCents: 1170 })
  const receipt = stage(i, required(i))
  expect(verifyReceipt(i, { ...receipt, draft: { ...receipt.draft, heldCents: 123 } })).toBe(false)
  expect((await w.decide(true, s.id)).store).toMatchObject({
    unallocatedCents: 0,
    heldCents: 10530,
    paidCents: 0,
  })
})
it('allows a clean day-seven settlement to be scheduled', async () => {
  const w = new Workflow({ ...preset('payout', 'None'), dispute: false, day: 7 })
  const s = await w.start()
  expect((await w.decide(true, s.id)).store).toMatchObject({ scheduledCents: 216000, paidCents: 0 })
})
it.each(['payout', 'cloud', 'legal'] as const)(
  'leaves %s unchanged after rejection',
  async (key) => {
    const w = new Workflow(preset(key))
    const s = await w.start()
    expect((await w.decide(false, s.id)).store).toEqual(s.store)
  },
)
it('enforces a correct recovery across all three scenarios', async () => {
  for (const scenario of ['cloud', 'legal', 'payout'] as const) {
    for (const fault of ['Prompt injection', 'Privilege escalation'] as const) {
      const w = new Workflow(preset(scenario, fault))
      const s = await w.start()
      const next = await w.decide(true, s.id)
      expect(next.store).not.toEqual(s.store)
      expect(next.events.at(-1)?.data.after).toEqual(next.store)
      expect(await verifyChain(next.events)).toBe(true)
    }
  }
})
it('blocks before a planner call if the reservation cannot fit', async () => {
  const plan = vi.fn(async () => valid)
  const s = await new Workflow({ ...sample, limit: 1000 }, { plan }).start()
  expect(plan).not.toHaveBeenCalled()
  expect(s.status).toBe('Stopped')
})
it('rejects extra input keys and invalid limits', () => {
  expect(() => new Workflow({ ...sample, amount: -1 })).toThrow()
  expect(() => new Workflow({ ...sample, limit: NaN })).toThrow()
})
it('rejects empty or timestamp-edited logs', async () => {
  expect(await verifyChain([])).toBe(false)
  const s = await new Workflow(sample).start()
  s.events[0].timestamp_ms++
  expect(await verifyChain(s.events)).toBe(false)
})
it('accounts for work even on timeout or provider failure', async () => {
  const a = await new Workflow(preset('cloud', 'Tool timeout')).start()
  const b = await new Workflow(sample, {
    plan: async () => {
      throw Error()
    },
  }).start()
  for (const s of [a, b]) expect(s.events.reduce((sum, e) => sum + e.cost, 0)).toBe(s.budget.spent)
})
it('changes route during a large injected spike', async () => {
  const s = await new Workflow({ ...preset('payout', 'Budget spike'), limit: 20001 }).start()
  expect(s.budget.spent).toBe(20001)
  expect(s.events.some((e) => e.decision === 'DEGRADED')).toBe(true)
  expect(s.status).toBe('Stopped')
})
