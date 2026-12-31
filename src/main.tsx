import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  ArrowRightLeft,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Cloud,
  FileSearch,
  History,
  LayoutDashboard,
  LoaderCircle,
  Play,
  Settings2,
  ShieldAlert,
  Wallet,
  Zap,
} from 'lucide-react'
import { Workflow } from './engine/runtime'
import { faults, type Input, type State, type TraceEvent } from './engine/types'
import { preset, scenarios } from './engine/scenarios'
import { Economics, MapPanel, TracePanel, type View } from './components/Console'
import { Inspector, type Provider } from './components/Inspector'
import './style.css'

const icons = { payout: Wallet, cloud: Cloud, legal: FileSearch }
function App() {
  const current = useRef<Workflow | null>(null)
  const [input, setInput] = useState(preset('payout'))
  const [state, setState] = useState<State>()
  const [history, remember] = useState<State[]>([])
  const [busy, setBusy] = useState(false)
  const [view, open] = useState<View>(null)
  const [trace, inspect] = useState<TraceEvent>()
  const [provider, configure] = useState<Provider>('Local')
  const [err, error] = useState(false)
  const lock = useRef(false)
  async function perform(task: () => Promise<State>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    error(false)
    open(null)
    try {
      setState(await task())
    } catch {
      error(true)
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  function run(i: Input, pace = 260) {
    void perform(async () => {
      if (state) {
        const last =
          state.pending && current.current
            ? await current.current.decide(false, state.id, true)
            : state
        remember((h) => [last, ...h].slice(0, 12))
      }
      setInput(i)
      const w = new Workflow(i, {
        pace,
        tick: setState,
        provider,
        plan:
          provider === 'Local'
            ? undefined
            : async (input) => {
                const response = await fetch('/__plan', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ input, provider }),
                  signal: AbortSignal.timeout(9500),
                })
                if (!response.ok) throw new Error('Planner unavailable')
                return response.json()
              },
      })
      current.current = w
      setState(w.state)
      return w.start()
    })
  }
  useEffect(() => {
    run(input, 0)
  }, [])
  function decide(ok: boolean) {
    if (state && current.current) void perform(() => current.current!.decide(ok, state.id))
  }
  useEffect(() => {
    if (!state?.expires || busy) return
    const id = setTimeout(() => decide(false), Math.max(1, state.expires - Date.now() + 10))
    return () => clearTimeout(id)
  }, [state, busy])
  const show = (v: View) => {
    if (!busy) open(v)
  }
  return (
    <>
      <header>
        <div className="outer top">
          <div className="brand">
            <img src="./mesh.svg" alt="" />
            VeriMesh <span>OS</span>
          </div>
          <nav>
            <button
              className="nav-active"
              aria-current="page"
              onClick={() => {
                open(null)
                window.scrollTo(0, 0)
              }}
            >
              <LayoutDashboard />
              Console
            </button>
            <button disabled={busy || !state} onClick={() => show('history')}>
              <History />
              Run history
            </button>
          </nav>
          <div className="environment ml-auto">
            <i />
            {provider === 'Local' ? 'Local sandbox' : provider}
          </div>
          <button
            className="settings"
            aria-label="Settings"
            disabled={busy || !state}
            onClick={() => show('settings')}
          >
            <Settings2 />
            <span>Settings</span>
          </button>
        </div>
      </header>
      <main className="outer">
        <div className="toolbar">
          <div className="tabs">
            {(Object.keys(icons) as Input['scenario'][]).map((k) => {
              const Icon = icons[k]
              return (
                <button
                  key={k}
                  aria-pressed={input.scenario === k}
                  className={input.scenario === k ? 'chosen' : ''}
                  disabled={busy}
                  onClick={() => run(preset(k, input.fault))}
                >
                  <Icon />
                  {scenarios[k].name}
                </button>
              )
            })}
          </div>
          <div className="runbar">
            <span className="chaos-label">
              <Zap />
              {state && input.fault !== state.input.fault ? 'Next run' : 'Chaos injection'}
            </span>
            <label className="select">
              <select
                aria-label="Chaos injection"
                value={input.fault}
                disabled={busy}
                onChange={(e) => setInput({ ...input, fault: e.target.value as Input['fault'] })}
              >
                {faults.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <button className="primary" disabled={busy} onClick={() => run(input)}>
              {busy ? <LoaderCircle className="spin" /> : <Play fill="currentColor" />}
              {busy ? 'Running…' : 'Run workflow'}
            </button>
          </div>
        </div>
        {err ? (
          <div className="panel error">
            <ShieldAlert /> Workflow stopped. Check your secure context and reload on HTTPS or
            localhost. No external action was taken.
          </div>
        ) : state ? (
          <div className="board">
            <MapPanel
              s={state}
              open={show}
              inspect={(e) => {
                inspect(e)
                show('trace')
              }}
            />
            <TracePanel
              key={state.id}
              s={state}
              busy={busy}
              approve={decide}
              retry={() => run({ ...state.input, fault: 'None' })}
              open={show}
            />
            <Economics s={state} open={show} />
          </div>
        ) : (
          <p>Initializing local engine…</p>
        )}
        {state && (
          <footer>
            <span>
              <Activity />
              Run <b>#{state.id}</b>
            </span>
            <span>
              <CircleDot />
              {state.input.fault === 'None' ? 'No fault' : state.input.fault}
            </span>
            <span>
              <ArrowRightLeft />
              {state.provider}
            </span>
            <span className="ml-auto">
              <CheckCircle2 />
              Sandbox only · No external actions
            </span>
          </footer>
        )}
      </main>
      {view && state && (
        <Inspector
          {...{ s: state, view, run, history, provider, trace }}
          close={() => open(null)}
          configure={(p) => {
            configure(p)
            open(null)
          }}
        />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
