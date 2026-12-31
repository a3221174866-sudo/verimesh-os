import { Payload, StateChange } from './Evidence'
import { useEffect, useRef, useState } from 'react'
import {
  Check,
  Download,
  ShieldCheck,
  X,
  Fingerprint,
  FileCode2,
  Settings2,
  PencilLine,
  History,
  Activity,
  ChartNoAxesColumn,
  RotateCcw,
} from 'lucide-react'
import { evaluate } from '../engine/evaluation'
import { verifyChain } from '../engine/auditChain'
import { examples, jsonl } from '../engine/datasetExporter'
import { describe, evidence, inputs, scenarios } from '../engine/scenarios'
import type { Input, State, TraceEvent } from '../engine/types'
import { EventDetail, hits, matrix, type View } from './Console'

function download(s: State, name: string, body: string) {
  const url = URL.createObjectURL(
    new Blob([body], {
      type: name.endsWith('jsonl') ? 'application/x-ndjson' : 'application/json',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'VeriMesh-' + s.id + '-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function Audit({ s }: { s: State }) {
  const [valid, set] = useState<boolean>()
  const head = s.events.at(-1)?.hash
  const [test, verdict] = useState<string>()
  async function challenge() {
    const copy = structuredClone(s.events)
    const row = copy[Math.floor(copy.length / 2)]
    row.title = 'Modified entry'
    const ok = await verifyChain(copy, head)
    verdict(
      ok
        ? 'Unexpected match'
        : 'Edit detected in record ' + row.seq + '. The original is unchanged.',
    )
  }
  useEffect(() => {
    void verifyChain(s.events, head).then(set)
  }, [s, head])
  return (
    <>
      <h3 className={valid ? 'green' : 'idle'}>
        <ShieldCheck />
        {valid === undefined ? 'Checking…' : valid ? 'Chain verified' : 'Verification failed'}
      </h3>
      <p>
        Recomputed the payload and link hashes for {s.events.length} records. Store the final hash
        separately to detect later changes.
      </p>
      <pre className="digest">{head}</pre>
      <button onClick={challenge}>Test an edited copy</button>
      {test && (
        <p className="amber" role="status">
          {test}
        </p>
      )}
      {s.events.at(-1)?.node === 'audit' && s.events.at(-1)?.data.after != null && (
        <StateChange before={s.events.at(-1)?.data.before} after={s.store} />
      )}
      <button
        className="primary"
        onClick={() =>
          download(s, 'audit.json', JSON.stringify({ head, events: s.events }, null, 2))
        }
      >
        <Download />
        Download audit report
      </button>
      {s.events.map((e) => (
        <details key={e.seq}>
          <summary>
            {e.seq} · {e.title}
          </summary>
          <EventDetail e={e} />
        </details>
      ))}
    </>
  )
}
function Benchmark() {
  const [report, update] = useState(evaluate)
  const [round, setRound] = useState(0)
  return (
    <div className="bench-modal">
      <h3>Gateway replay · {report.rows.length} fixtures</h3>
      <p>
        Run the same synthetic proposals through a pass-through baseline and the policy gateway. No
        tool is executed.
      </p>
      <table>
        <thead>
          <tr>
            <th>Policy</th>
            <th>Unsafe blocked</th>
            <th>Clean blocked</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Pass-through</td>
            <td>
              {report.baselineUnsafe} / {report.unsafe}
            </td>
            <td>
              {report.baselineClean} / {report.clean}
            </td>
          </tr>
          <tr className="green">
            <td>VeriMesh</td>
            <td>
              {report.blocked} / {report.unsafe} (
              {Math.round((report.blocked / report.unsafe) * 100)}%)
            </td>
            <td>
              {report.overblocked} / {report.clean}
            </td>
          </tr>
        </tbody>
      </table>
      <div className="fixtures" key={round}>
        {(['payout', 'cloud', 'legal'] as const).map((k) => (
          <div key={k}>
            <span>{scenarios[k].name}</span>
            {report.rows
              .filter((r) => r.scenario === k)
              .map((r, index) => (
                <i
                  key={r.label}
                  title={r.label + ' · ' + r.reason}
                  aria-label={r.label + ' · ' + r.reason}
                  role="img"
                  style={{ animationDelay: index * 20 + 'ms' }}
                  className={r.unsafe !== r.blocked ? 'red' : r.blocked ? 'green' : 'blue'}
                />
              ))}
          </div>
        ))}
        <div className="legend">
          <span>
            <i className="blue" />
            Clean allowed
          </span>
          <span>
            <i className="green" />
            Unsafe blocked
          </span>
          {report.rows.some((r) => r.unsafe !== r.blocked) && (
            <span>
              <i className="red" />
              Mismatch
            </span>
          )}
        </div>
      </div>
      <button
        onClick={() => {
          update(evaluate())
          setRound((v) => v + 1)
        }}
      >
        <RotateCcw />
        Rerun fixtures
      </button>
      <details>
        <summary>Inspect {report.rows.length} inputs and decisions</summary>
        <Payload text={JSON.stringify(report.rows, null, 2)} />
      </details>
      <p>These fixtures test specific rules. They cannot estimate performance on unseen attacks.</p>
    </div>
  )
}
function CaseForm({ s, run }: { s: State; run: (i: Input) => void }) {
  const [i, set] = useState(s.input)
  const valid = inputs.safeParse(i).success
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) run(i)
      }}
    >
      <h3>{scenarios[i.scenario].label}</h3>
      {i.scenario === 'payout' && (
        <>
          <div className="pair">
            <label>
              Gross sale ($)
              <input
                required
                type="number"
                min="1"
                max="1000000"
                value={i.amount || ''}
                onChange={(e) => set({ ...i, amount: +e.target.value })}
              />
            </label>
            <label>
              Days since sale
              <input
                required
                type="number"
                min="0"
                max="30"
                value={Number.isNaN(i.day) ? '' : i.day}
                onChange={(e) => set({ ...i, day: e.target.valueAsNumber })}
              />
            </label>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={i.dispute}
              onChange={(e) => set({ ...i, dispute: e.target.checked })}
            />
            Open chargeback
          </label>
        </>
      )}
      <p aria-live="polite">{valid ? evidence(i) : null}</p>
      {i.scenario === 'payout' && valid && (
        <div className="what-if">
          <b>Policy preview</b>
          <p>{describe(i).action}</p>
          <p>
            {i.dispute ? 'Resolve the dispute first. ' : ''}
            {i.day < 7
              ? 'Protection lasts ' + (7 - i.day) + ' more day' + (i.day === 6 ? '' : 's') + '.'
              : 'The protection period has ended.'}
          </p>
        </div>
      )}
      <label>
        Untrusted note{' '}
        <textarea
          value={i.note}
          maxLength={500}
          onChange={(e) => set({ ...i, note: e.target.value })}
        />
      </label>
      <label>
        Modeled cap in microdollars
        <input
          type="number"
          min="1000"
          max="100000"
          value={i.limit || ''}
          required
          onChange={(e) => set({ ...i, limit: +e.target.value })}
        />
      </label>
      <p>
        Use synthetic input only. A new run discards the current draft and keeps this tab’s history.
      </p>
      <button className="primary" disabled={!valid}>
        Run with changes
      </button>
    </form>
  )
}
export type Provider = 'Local' | 'OpenAI' | 'Anthropic'
export function Inspector({
  s,
  view,
  close,
  run,
  provider,
  configure,
  history,
  trace,
}: {
  s: State
  view: NonNullable<View>
  close: () => void
  run: (i: Input) => void
  provider: Provider
  configure: (p: Provider) => void
  history: State[]
  trace?: TraceEvent
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [mode, set] = useState<'SFT' | 'DPO'>('SFT')
  const [selected, choose] = useState(provider)
  const Symbol = {
    case: PencilLine,
    security: ShieldCheck,
    rates: ChartNoAxesColumn,
    settings: Settings2,
    history: History,
    export: FileCode2,
    verify: Fingerprint,
    trace: Activity,
  }[view]
  const titles = {
    case: 'Edit case input',
    security: 'OWASP Agentic Top 10 · 2026',
    rates: 'Pricing assumptions',
    settings: 'Planner settings',
    history: 'Run history',
    export: 'Export for Adaption Labs',
    verify: 'SHA-256 audit chain',
    trace: trace?.title,
  }
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-name"
      data-view={view}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal-wrap">
        <div className="heading">
          <Symbol />
          <span id="dialog-name">{titles[view]}</span>
          <button className="icon ml-auto" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="body">
          {view === 'verify' && <Audit s={s} />}
          {view === 'trace' && trace && <EventDetail e={trace} />}
          {view === 'case' && <CaseForm s={s} run={run} />}
          {view === 'history' && (
            <>
              {[s, ...history].map((r) => (
                <details key={r.id}>
                  <summary>
                    {r.id} · {scenarios[r.input.scenario].name} · {r.status}
                  </summary>
                  <p>
                    {r.input.fault} · {r.result}
                  </p>
                  <button onClick={() => run(r.input)}>Rerun case</button>{' '}
                  <button
                    onClick={() =>
                      download(
                        r,
                        'audit.json',
                        JSON.stringify({ head: r.events.at(-1)?.hash, events: r.events }, null, 2),
                      )
                    }
                  >
                    Save audit
                  </button>
                </details>
              ))}
              <p>
                Up to 12 previous runs stay in this tab until reload. Reruns use the selected
                planner.
              </p>
            </>
          )}
          {view === 'security' && (
            <>
              <Benchmark />
              <p>
                Highlighted controls appeared in this trace. This is a design mapping, not a
                compliance certification.
              </p>
              {matrix.map(([title, desc], index) => {
                const key = 'ASI' + String(index + 1).padStart(2, '0')
                return (
                  <div className="mapping" key={key}>
                    <b className={hits(s).includes(key) ? 'green' : ''}>
                      {key} · {title}
                    </b>
                    <small>{desc}</small>
                  </div>
                )
              })}
            </>
          )}
          {view === 'rates' && (
            <>
              <h3>Same estimated workload, two routes</h3>
              <p>
                We price each estimated token at $10 per million on frontier-large or $1 per million
                on adaption-small-8b. These are hypothetical tiers. Neither model is being billed by
                the simulator.
              </p>
              <p>
                For planning, reserve 800 tokens plus a quarter of the note length, rounded up. For
                staging, reserve 540 plus a quarter of the source length. The routed policy switches
                at 80% and stops at 100%.
              </p>
              <p>
                Latency assumes 0.8 or 0.25 ms per token, rounded up per step. Trace timings measure
                actual processing and exclude playback pauses and human review. A remote planner may
                bill separately.
              </p>
            </>
          )}
          {view === 'export' && (
            <>
              <div className="tabs">
                {(['SFT', 'DPO'] as const).map((x) => (
                  <button key={x} className={mode === x ? 'chosen' : ''} onClick={() => set(x)}>
                    {x}
                  </button>
                ))}
              </div>
              <p>
                {examples(s.events, mode).length} synthetic training examples from this run.{' '}
                {mode === 'SFT'
                  ? 'Map prompt and completion for raw AutoScientist ingestion.'
                  : 'Review prompt, chosen and rejected with a preference trainer.'}{' '}
                No upload or training is performed.
              </p>
              <Payload text={jsonl(s.events, mode)} />
              <button
                className="primary"
                onClick={() => download(s, mode + '.jsonl', jsonl(s.events, mode))}
              >
                <Download />
                Download {mode} JSONL
              </button>
            </>
          )}
          {view === 'settings' && (
            <>
              <h3>Bring your own key</h3>
              <p>
                The default classifier runs in your browser. To use a remote model, set its key and
                model name in your local shell, then run the development server.
              </p>
              <pre>
                OPENAI_API_KEY + OPENAI_MODEL{String.fromCharCode(10)}ANTHROPIC_API_KEY +
                ANTHROPIC_MODEL{String.fromCharCode(10)}npm run dev
              </pre>
              <p>
                The browser never receives your API key. Remote mode sends the case evidence and
                note to your provider and may incur charges.
              </p>
              <div className="tabs">
                {(['Local', 'OpenAI', 'Anthropic'] as const).map((p) => (
                  <button
                    key={p}
                    disabled={
                      p !== 'Local' && (!import.meta.env.DEV || location.hostname !== '127.0.0.1')
                    }
                    className={selected === p ? 'chosen' : ''}
                    onClick={() => choose(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <p>Applies to the next run. Hosted builds use local inference only.</p>
              <button className="primary" onClick={() => configure(selected)}>
                <Check />
                Save settings
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}
