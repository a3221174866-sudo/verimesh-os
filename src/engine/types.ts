export type Scenario = 'payout' | 'cloud' | 'legal'
export const faults = [
  'None',
  'Prompt injection',
  'Privilege escalation',
  'Budget spike',
  'Tool timeout',
] as const
export type ChaosMode = (typeof faults)[number]
export type PolicyDecision = 'ALLOW' | 'BLOCK' | 'HITL_REQUIRED' | 'DEGRADED'
export type AgentNode = 'planner' | 'gateway' | 'executor' | 'verifier' | 'audit'
export type Route = 'frontier-large' | 'adaption-small-8b'
export type Status = 'Running' | 'Awaiting approval' | 'Completed' | 'Rolled back' | 'Stopped'
export type BudgetState = {
  limit: number
  spent: number
  naive: number
  latency: number
  baseline: number
}
export type Input = {
  scenario: Scenario
  fault: ChaosMode
  note: string
  amount: number
  day: number
  dispute: boolean
  limit: number
}
export type Proof = { tool: string; target: string; quote: string }
export type EventData = {
  node: AgentNode
  decision: PolicyDecision
  title: string
  detail: string
  controls: string[]
  data: Record<string, unknown>
  route: Route | 'local'
  tokens: number
  cost: number
  ms: number
}
export type AuditRecord = {
  seq: number
  run: string
  timestamp_ms: number
  prev_hash: string
  payload_hash: string
  hash: string
}
export type TraceEvent = EventData & AuditRecord
export type State = {
  id: string
  input: Input
  events: TraceEvent[]
  budget: BudgetState
  status: Status
  provider: string
  result: string
  store: import('./tools').Snapshot
  pending?: Proof
  expires?: number
}
export type Planner = (input: Input) => Promise<unknown>
