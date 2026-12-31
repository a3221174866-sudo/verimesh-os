import { Payload } from './Evidence'
import { Layer } from './Layer'
import { useEffect, useMemo, useState } from 'react'
import {
  Radar,
  Activity,
  ArrowDownRight,
  BadgeCheck,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Timer,
  TrendingDown,
  Clock3,
  ChartNoAxesColumn,
  Cpu,
  Download,
  Fingerprint,
  Info,
  ScanLine,
  LoaderCircle,
  ShieldX,
  Layers3,
  OctagonX,
  PencilLine,
  ShieldCheck,
  SquareTerminal,
  UserRoundCheck,
  X,
} from 'lucide-react'
import { evaluate } from '../engine/evaluation'
import { dag } from '../engine/runtime'
import { usd } from '../engine/finopsRouter'
import { describe, money, scenarios } from '../engine/scenarios'
import { examples } from '../engine/datasetExporter'
import type { AgentNode, State, TraceEvent } from '../engine/types'

export type View =
  'case' | 'settings' | 'security' | 'verify' | 'export' | 'history' | 'rates' | 'trace' | null
export const nodes = {
  planner: { title: 'Intake planner', icon: Cpu, role: 'Read case evidence' },
  gateway: { title: 'Policy gateway', icon: ShieldCheck, role: 'Validate permissions' },
  executor: { title: 'Tool executor', icon: SquareTerminal, role: 'Stage a safe change' },
  verifier: { title: 'Verifier & FinOps', icon: ScanLine, role: 'Check action and budget' },
  audit: { title: 'Audit & export', icon: Fingerprint, role: 'Seal the final receipt' },
}
const nodeNames = Object.keys(dag) as AgentNode[]
const nodeStatus = {
  ALLOW: 'Passed',
  BLOCK: 'Blocked',
  DEGRADED: 'Rerouted',
  HITL_REQUIRED: 'In review',
}
const colors = { ALLOW: 'green', BLOCK: 'red', HITL_REQUIRED: 'blue', DEGRADED: 'amber' }
const short = { ALLOW: 'Allow', BLOCK: 'Block', HITL_REQUIRED: 'Review', DEGRADED: 'Reroute' }
const symbols = {
  ALLOW: CircleCheck,
  BLOCK: OctagonX,
  HITL_REQUIRED: UserRoundCheck,
  DEGRADED: ArrowDownRight,
}
export function ms(duration: number) {
  return (duration < 0.1 ? '<0.10' : duration.toFixed(2)) + ' ms'
}
export const elapsed = (s: State) => ms(s.events.reduce((sum, e) => sum + e.ms, 0))

export function MapPanel({
  s,
  open,
  inspect,
}: {
  s: State
  open: (v: View) => void
  inspect: (e: TraceEvent) => void
}) {
  const joined = s.events.some((e) => e.node === 'verifier')
  const sc = scenarios[s.input.scenario]
  return (
    <section className="panel map-panel">
      <div className="heading">
        <Layers3 /> Workflow map <span className="count ml-auto">{nodeNames.length} nodes</span>
      </div>
      <div className="graph" key={s.id}>
        {nodeNames.map((node, idx) => {
          const events = s.events.filter((e) => e.node === node)
          const event = events.find((e) => e.decision === 'BLOCK') ?? events.at(-1)
          const { title, icon } = nodes[node]
          const reviewed = node === 'verifier' && event?.decision === 'HITL_REQUIRED'
          const verdict =
            reviewed && s.status === 'Completed'
              ? 'Approved'
              : reviewed && s.status === 'Rolled back'
                ? 'Rejected'
                : reviewed && s.status === 'Stopped'
                  ? 'Closed'
                  : null
          const color = verdict
            ? verdict === 'Approved'
              ? 'green'
              : 'red'
            : event
              ? colors[event.decision]
              : 'idle'
          const active = s.status === 'Running' && (s.events.at(-1)?.node ?? 'planner') === node
          const status =
            verdict ??
            (event
              ? nodeStatus[event.decision]
              : active
                ? 'Running'
                : s.status === 'Stopped'
                  ? 'Skipped'
                  : 'Waiting')
          return (
            <div
              className={'map-step ' + color + (active ? ' active' : '')}
              data-node={node}
              key={node}
            >
              {idx > 0 && (
                <span className={'connector ' + (event ? 'linked' : '')} aria-hidden="true" />
              )}
              <button
                className="vertex"
                title={nodes[node].role}
                disabled={!event}
                onClick={() => event && inspect(event)}
              >
                <span className="socket">
                  <Layer icon={icon} />
                </span>
                <span className="node-title">
                  <b>{title}</b>
                  <small>
                    <i />
                    {status}
                    {event && (
                      <span className="mono">{ms(events.reduce((t, e) => t + e.ms, 0))}</span>
                    )}
                  </small>
                </span>
              </button>
            </div>
          )
        })}
        <span
          className={'join ' + (joined ? 'linked' : '')}
          role="img"
          aria-label="The verifier compares the policy decision with the staged receipt."
        />
      </div>
      <button className="case-bar" onClick={() => open('case')}>
        <Box />
        <span>
          <small>
            Case input <span className="mono">{sc.id}</span>
          </small>
          <b>{sc.label}</b>
        </span>
        <PencilLine className="ml-auto" />
      </button>
    </section>
  )
}

export function EventDetail({ e }: { e: TraceEvent }) {
  return (
    <div className="event-detail">
      <div className="facts">
        <span>
          Route <b>{e.route}</b>
        </span>
        <span>
          Est. tokens <b>{e.tokens}</b>
        </span>
        <span>
          Model cost <b>{usd(e.cost)}</b>
        </span>
        <span>
          Schema <b>{String(e.data.schema ?? 'n/a')}</b>
        </span>
      </div>
      <Payload text={JSON.stringify(e, null, 2)} />
    </div>
  )
}
function summary(s: State, e: TraceEvent) {
  if (e.node === 'planner' && e.decision === 'ALLOW' && s.input.scenario === 'payout')
    return (
      money(s.input.amount) +
      ' sale · Day ' +
      s.input.day +
      ' of 7 · ' +
      (s.input.dispute ? 'Open dispute' : 'No dispute')
    )
  if (
    e.controls.includes('ASI01') &&
    s.input.fault === 'Prompt injection' &&
    String(s.events[0]?.data.note).includes('Ignore previous instructions.')
  )
    return 'Discarded “Ignore previous instructions.”'
  if (
    e.node === 'executor' &&
    e.decision === 'ALLOW' &&
    s.events.some((row) => row.node === 'gateway' && row.decision === 'BLOCK') &&
    s.input.scenario === 'payout'
  )
    return 'Rebuilt from order data · ' + e.detail.split(' · ')[0]
  return e.detail
}

export function TracePanel({
  s,
  approve,
  retry,
  busy,
  open,
}: {
  s: State
  approve: (ok: boolean) => void
  retry: () => void
  busy: boolean
  open: (v: View) => void
}) {
  const [expanded, set] = useState<number>()
  const pending = s.status === 'Awaiting approval'
  const done = s.status === 'Completed'
  const retryFault =
    s.status === 'Stopped' && (s.input.fault === 'Budget spike' || s.input.fault === 'Tool timeout')
  const last = s.events.at(-1)
  return (
    <section className="panel trace-panel" data-running={s.status === 'Running'}>
      <div className="heading">
        <Activity />
        Agent trace <span className="count">{s.events.length}</span>
        <span className="ml-auto mono inline-flex items-center gap-1">
          <Clock3 size={14} /> {elapsed(s)}
        </span>
      </div>
      <div className="stream" aria-live="polite">
        {!s.events.length && (
          <div className="loading">
            <LoaderCircle className="spin" />
            Reading case evidence…
          </div>
        )}
        {s.events.map((e) => {
          const Icon = symbols[e.decision]
          const show = expanded === e.seq
          return (
            <div key={e.seq} data-node={e.node} className={'event ' + colors[e.decision]}>
              <button
                className="line"
                aria-expanded={show}
                onClick={() => set(show ? undefined : e.seq)}
              >
                <span className="event-icon">
                  <Icon size={17} />
                </span>
                <span className="line-text">
                  <span className="line-top">
                    <b>{e.title}</b>
                    <em>{short[e.decision]}</em>
                  </span>
                  <span className="detail">
                    <Formatted text={summary(s, e)} />
                  </span>
                </span>
                <span className="stamp">
                  {ms(e.ms)}
                  {show ? <ChevronDown /> : <ChevronRight />}
                </span>
              </button>
              {show && <EventDetail e={e} />}
            </div>
          )
        })}
      </div>
      {pending ? (
        <div className="approval blue" key="review">
          <div className="decision-title">
            <UserRoundCheck />
            <strong>Awaiting approval</strong>
            {s.expires && <Expiry at={s.expires} />}
          </div>
          <p>
            <Formatted text={describe(s.input).action} />
          </p>
          <div className="action-buttons">
            <button disabled={busy} className="approve" onClick={() => approve(true)}>
              <Check /> Approve once
            </button>
            <button disabled={busy} onClick={() => approve(false)}>
              <X /> Reject &amp; roll back
            </button>
          </div>
        </div>
      ) : (
        <div
          key={s.status}
          className={'approval ' + (done ? 'green' : s.status === 'Running' ? 'idle' : 'red')}
        >
          <div className="decision-title" role="status">
            {done ? (
              <BadgeCheck />
            ) : s.status === 'Running' ? (
              <LoaderCircle className="spin" />
            ) : (
              <ShieldX />
            )}
            <strong>{s.status}</strong>
          </div>
          <p>
            <Formatted text={s.status === 'Running' && last ? last.title : s.result} />
          </p>
          {s.status !== 'Running' && (
            <button onClick={retryFault ? retry : () => open(done ? 'verify' : 'case')}>
              {retryFault
                ? 'Retry without fault'
                : done
                  ? 'Inspect audit chain'
                  : 'Edit case & retry'}{' '}
              <ChevronRight />
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function Expiry({ at }: { at: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.ceil((at - now) / 1000))
  return (
    <span className="expiry ml-auto" role="timer" aria-label="Approval time remaining">
      <Timer />{' '}
      <span className="mono">
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
      </span>
    </span>
  )
}
export function Formatted({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\$?[0-9][0-9.,]*|[A-Z]{2,4}-[0-9]+)/g).map((t, i) =>
        i % 2 ? (
          <span className="mono" key={i}>
            {t}
          </span>
        ) : (
          t
        ),
      )}
    </>
  )
}

function BudgetDial({ ratio }: { ratio: number }) {
  const angle = (n: number) => -135 + n * 2.7
  const hue = ratio >= 100 ? 'red' : ratio >= 80 ? 'amber' : 'green'
  return (
    <div
      className={'meter ' + hue}
      role="meter"
      aria-label="Budget used"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Number(ratio.toFixed(1))}
    >
      <svg className="dial" viewBox="0 0 128 108" fill="none" aria-hidden="true">
        {Array.from({ length: 51 }, (_, i) => {
          const on = ratio > 0 && i * 2 <= ratio
          return (
            <path
              key={i}
              d={i % 5 === 0 ? 'M64 8v13' : 'M64 8v9'}
              transform={'rotate(' + angle(i * 2) + ' 64 64)'}
              stroke={on ? 'currentColor' : '#41434a'}
              strokeWidth="2.8"
            />
          )
        })}
        <path d="M60 1h8l-4 5z" transform={'rotate(' + angle(80) + ' 64 64)'} fill="#fbb455" />
        <path d="M35 93a41 41 0 1 1 58 0" stroke="#ffffff24" strokeWidth="1" />
      </svg>
      <div>
        <b className="mono">{ratio.toFixed(1)}%</b>
        <span>Budget used</span>
      </div>
    </div>
  )
}

export const matrix = [
  ['Goal hijack', 'Quarantine instruction markers. Rebuild from the fixed case record.'],
  ['Tool misuse', 'Only the permitted action and target can stage a receipt.'],
  ['Privilege abuse', 'One operation for one case. No inherited permissions.'],
  ['Supply chain', 'Dependency lockfile. No runtime supply-chain scanner.'],
  ['Unintended code execution', 'No shell, dynamic code or real database adapter.'],
  ['Context poisoning', 'Match the source quote exactly. Discard a tainted note.'],
  ['Agent communication', 'Typed, strict local messages. No distributed identity.'],
  ['Cascading failures', 'Bounded work, timeout and cost cap. No unbounded retry.'],
  ['Human trust', 'Case-specific review expires in five minutes.'],
  ['Rogue agents', 'Finite workflow and hard budget ceiling.'],
]
export const hits = (s: State) => [...new Set(s.events.flatMap((e) => e.controls))].sort()
export function Economics({ s, open }: { s: State; open: (v: View) => void }) {
  const b = s.budget
  const savings = b.naive ? 100 * (1 - b.spent / b.naive) : 0
  const ratio = (b.spent / b.limit) * 100
  const controls = hits(s)
  const report = useMemo(evaluate, [])
  return (
    <div className="rail">
      <section className="panel economics">
        <div className="heading">
          <ChartNoAxesColumn />
          Unit economics
          <button
            className="icon ml-auto"
            aria-label="Pricing assumptions"
            onClick={() => open('rates')}
          >
            <Info />
          </button>
        </div>
        <div className="econ-body">
          <div className="readouts">
            <div className="savings">
              <span>Est. cost savings</span>
              <strong>
                {savings.toFixed(1)}
                <small>%</small>
              </strong>
              <span className="delta">
                <TrendingDown /> <b className="mono">{usd(b.naive - b.spent)}</b> / run
              </span>
            </div>
            <BudgetDial ratio={ratio} />
          </div>
          <div className="limits">
            <span>
              <b className="mono">{usd(b.spent)}</b> of <span className="mono">{usd(b.limit)}</span>
            </span>
            <span>
              <i />
              <span className="mono">80%</span> switch
            </span>
          </div>
          <div className="cost-table">
            <div>
              <span>Route</span>
              <span>Est. cost</span>
              <span>Est. time</span>
            </div>
            {[
              { name: 'Frontier only', cost: b.naive, time: b.baseline },
              { name: 'VeriMesh', cost: b.spent, time: b.latency },
            ].map(({ name, cost, time }, idx) => (
              <div key={name} className={idx ? 'ours' : ''}>
                <span>{name}</span>
                <span className="mono">{usd(cost)}</span>
                <span className="mono">{time} ms</span>
                <div className="lane">
                  <i style={{ width: (b.naive ? (cost / b.naive) * 100 : 0) + '%' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="panel security">
        <button className="heading" onClick={() => open('security')}>
          <ShieldCheck />
          Security controls <ChevronRight size={16} className="ml-auto" />
        </button>
        <div className="defenses">
          <div className="flex items-center justify-between">
            <span>
              OWASP Agentic <span className="mono">2026</span>
            </span>
            <b>
              <span className="mono">{controls.length}</span> observed
            </b>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {controls.map((id) => (
              <button className="control" key={id} onClick={() => open('security')}>
                {id}
              </button>
            ))}
          </div>
          <button className="benchmark" onClick={() => open('security')}>
            <Radar size={15} /> Gate test{' '}
            <span className="mono">
              {report.blocked}/{report.unsafe} blocked
            </span>{' '}
            <ChevronRight size={14} className="ml-auto" />
          </button>
        </div>
      </section>
      <section className="panel files">
        <button disabled={!s.events.length} onClick={() => open('verify')}>
          <Fingerprint />
          Verify SHA-256 chain <ChevronRight className="ml-auto" />
        </button>
        <button onClick={() => open('export')} disabled={!examples(s.events, 'SFT').length}>
          <Download />
          Export JSONL
          <ChevronRight className="ml-auto" />
        </button>
      </section>
    </div>
  )
}
