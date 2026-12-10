import { useEffect, useState } from 'react'
import { Monitoring } from './Monitoring'
import { apiFetch, DEMO } from './api'

const probes = [
  { path: 'live', title: 'API liveness', detail: 'Application process', expected: 'alive' },
  { path: 'ready', title: 'Database readiness', detail: 'PostgreSQL connection', expected: 'ready' },
] as const
type State = 'Checking' | 'Healthy' | 'Unavailable'

function Probe({ probe }: { probe: typeof probes[number] }) {
  const [state, setState] = useState<State>('Checking')
  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 5000)
    let active = true
    async function check() {
      try {
        const response = await apiFetch('/api/v1/health/' + probe.path, {
          signal: controller.signal, cache: 'no-store',
        })
        if (!response.ok) throw new Error()
        const data: unknown = await response.json()
        const healthy = typeof data === 'object' && data !== null &&
          'status' in data && data.status === probe.expected
        if (active) setState(healthy ? 'Healthy' : 'Unavailable')
      } catch {
        if (active) setState('Unavailable')
      } finally {
        window.clearTimeout(timer)
      }
    }
    void check()
    return () => { active = false; controller.abort(); window.clearTimeout(timer) }
  }, [probe])
  return <li className="probe flex flex-wrap items-center justify-between gap-4">
    <div><h2>{probe.title}</h2><p>{probe.detail}</p></div>
    <span className={'badge ' + state.toLowerCase()} role="status">{state}</span>
  </li>
}

export function App() {
  const [run, setRun] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setRun(n => n + 1), 30000)
    return () => window.clearInterval(timer)
  }, [])
  return <><header><div className="brand"><span aria-hidden="true">∿</span> NetWatch {DEMO && <span className="demo-tag">DEMO</span>}</div></header>
    <main>{DEMO && <aside className="demo-notice"><strong>Interactive portfolio demo</strong><p>All endpoints, health checks and measurements are simulated in your browser. No real network connections, database, or monitoring service.</p></aside>}<div className="flex flex-wrap items-end justify-between gap-5">
      <div><p className="eyebrow">{DEMO ? 'SIMULATED INSTANCE' : 'LOCAL INSTANCE'}</p><h1>System health</h1></div>
      <button onClick={() => setRun(n => n + 1)}>Check again</button>
    </div><ul>{probes.map(probe => <Probe key={probe.path + run} probe={probe} />)}</ul><Monitoring refresh={run} /></main></>
}
