import { useEffect, useState } from 'react'
import { apiFetch, DEMO } from './api'
import { formatLatency, translator, type Language } from './i18n'

type Observation = { id: number; checked_at: string; available: boolean; latency_ms: number }
type Target = { id: number; address: string; port: number; configured: boolean; latest: Observation | null }
type Load<T> = { data: T | null; error: boolean; fetchedAt: string | null }

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
function integer(value: unknown, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= max
}
function observation(value: unknown): value is Observation {
  return record(value) && integer(value.id) && typeof value.checked_at === 'string' &&
    Number.isFinite(Date.parse(value.checked_at)) && typeof value.available === 'boolean' &&
    typeof value.latency_ms === 'number' && Number.isFinite(value.latency_ms) && value.latency_ms >= 0
}
function target(value: unknown): value is Target {
  return record(value) && integer(value.id, 2147483647) && typeof value.address === 'string' &&
    integer(value.port, 65535) && typeof value.configured === 'boolean' &&
    (value.latest === null || observation(value.latest))
}

function useList<T>(url: string, validate: (item: unknown) => item is T, refresh: number): Load<T[]> {
  const [state, setState] = useState<Load<T[]>>({ data: null, error: false, fetchedAt: null })
  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 5000)
    let active = true
    async function load() {
      try {
        const response = await apiFetch(url, { signal: controller.signal, cache: 'no-store' })
        if (!response.ok) throw new Error('Request failed')
        const data: unknown = await response.json()
        if (!Array.isArray(data) || data.length > 100 || !data.every(validate)) {
          throw new Error('Invalid response')
        }
        if (active) setState({ data, error: false, fetchedAt: new Date().toISOString() })
      } catch {
        if (active) setState({ data: null, error: true, fetchedAt: null })
      } finally {
        window.clearTimeout(timer)
      }
    }
    void load()
    return () => { active = false; controller.abort(); window.clearTimeout(timer) }
  }, [url, validate, refresh])
  return state
}

function endpoint(t: Target) {
  return (t.address.includes(':') ? '[' + t.address + ']' : t.address) + ':' + t.port
}
function status(t: Target) {
  if (!t.configured) return 'Inactive'
  if (!t.latest) return 'Pending'
  if (Date.now() - Date.parse(t.latest.checked_at) > 180000) return 'Stale'
  return t.latest.available ? 'Up' : 'Down'
}
function LatencyChart({ data, language }: { data: Observation[]; language: Language }) {
  const tr = translator(language)
  const samples = [...data].reverse()
  const maximum = Math.max(1, ...samples.map(sample => sample.latency_ms))
  const step = 600 / samples.length
  return <figure className="latency-chart">
    <figcaption>{tr('Connection attempt time · oldest to newest · scale maximum')} {formatLatency(maximum, language)} ms</figcaption>
    <svg role="img" aria-label={tr("Connection attempt time chart. Full values are listed in the table below.")}
      viewBox="0 0 600 112">
      <line x1="0" y1="108" x2="600" y2="108" className="chart-axis" />
      {samples.map((sample, i) => {
        const height = Math.max(2, 100 * (sample.latency_ms / maximum))
        return <rect key={sample.id} x={i * step + step * 0.15} y={108 - height}
          width={step * 0.7} height={height} className={sample.available ? 'chart-up' : 'chart-down'} />
      })}
    </svg>
    <p>{tr("Green: successful connection. Red: failed connection. Failed attempts include timeout duration.")}</p>
  </figure>
}

function History({ id, refresh, language }: { id: number; refresh: number; language: Language }) {
  const [cursors, setCursors] = useState<number[]>([0])
  const before = cursors.at(-1) ?? 0
  return <HistoryPage key={before} id={id} before={before} refresh={refresh} language={language}
    previous={cursors.length > 1 ? () => setCursors(c => c.slice(0, -1)) : undefined}
    next={cursor => setCursors(c => [...c, cursor])} />
}
function HistoryPage({ id, before, previous, next, refresh, language }: {
  id: number; before: number; refresh: number; language: Language; previous?: () => void; next: (cursor: number) => void
}) {
  const tr = translator(language)
  const { data, error } = useList('/api/v1/targets/' + id + '/history?limit=50' +
    (before ? '&before=' + before : ''), observation, refresh)
  if (error) return <p role="alert">{tr("Could not load history. Use Check again to retry.")}</p>
  if (!data) return <p role="status">{tr("Loading history…")}</p>
  const last = data.at(-1)
  const available = data.filter(r => r.available).length
  return <div className="history">
    <h3>{tr("Observation history")}</h3>
    <p>{data.length ? Math.round(100 * available / data.length) + tr('% successful checks on this page') : tr('No observations on this page.')}</p>
    {data.length > 0 && <LatencyChart data={data} language={language} />}
    {data.length > 0 && <div className="table-scroll"><table><thead><tr>
      <th scope="col">{tr("Checked at")}</th><th scope="col">{tr("Result")}</th><th scope="col">{tr("Attempt time")}</th>
    </tr></thead><tbody>{data.map(r => <tr key={r.id}>
      <td>{new Date(r.checked_at).toLocaleString(language === 'en' ? 'en-US' : language)}</td>
      <td>{tr(r.available ? 'Success' : 'Failed')}</td><td>{formatLatency(r.latency_ms, language)} ms</td>
    </tr>)}</tbody></table></div>}
    <nav className="pagination" aria-label={tr("History pages")}>
      <button disabled={!previous} onClick={previous}>{tr("Previous history")}</button>
      <button disabled={data.length !== 50 || !last} onClick={() => { if (last) next(last.id) }}>{tr("Older history")}</button>
    </nav>
  </div>
}

function TargetPage({ after, previous, next, refresh, language }: {
  after: number; refresh: number; language: Language; previous?: () => void; next: (cursor: number) => void
}) {
  const tr = translator(language)
  const { data, error, fetchedAt } = useList('/api/v1/targets?limit=64&after=' + after, target, refresh)
  const [selected, setSelected] = useState<number | null>(null)
  const current = data?.find(t => t.id === selected)
  if (error) return <p role="alert">{tr("Could not load targets. Use Check again to retry.")}</p>
  if (!data) return <p role="status">{tr("Loading targets…")}</p>
  const last = data.at(-1)
  return <>
    <p className="updated">{tr('Last refreshed:')} {fetchedAt ? new Date(fetchedAt).toLocaleTimeString(language === 'en' ? 'en-US' : language) : '—'}</p>
    <div className="summary" aria-label={tr("Targets on this page")}>
      {(['Up', 'Down', 'Stale', 'Pending', 'Inactive'] as const).map(state =>
        <div key={state}><strong>{data.filter(t => status(t) === state).length}</strong><span>{tr(state)}</span></div>)}
    </div>
    {data.some(t => status(t) === 'Down' || status(t) === 'Stale') &&
      <p className="incident" role="status">{tr("Attention: a configured endpoint is down or has stale observations.")}</p>}
    {!data.length && <p>{tr("No targets on this page. Configure authorized endpoints in the local environment file.")}</p>}
    {data.length > 0 && <div className="table-scroll"><table>
      <thead><tr><th scope="col">{tr("Endpoint")}</th><th scope="col">{tr("Status")}</th><th scope="col">{tr("Last attempt")}</th><th scope="col">{tr("Checked at")}</th></tr></thead>
      <tbody>{data.map(t => <tr key={t.id}>
        <td><button aria-pressed={selected === t.id} onClick={() => setSelected(t.id)}>{endpoint(t)}</button></td>
        <td><span className={'badge status-' + status(t).toLowerCase()}>{tr(status(t))}</span></td>
        <td>{t.latest ? formatLatency(t.latest.latency_ms, language) + ' ms' : '—'}</td>
        <td>{t.latest ? new Date(t.latest.checked_at).toLocaleString(language === 'en' ? 'en-US' : language) : '—'}</td>
      </tr>)}</tbody>
    </table></div>}
    <nav className="pagination" aria-label={tr("Target pages")}>
      <button disabled={!previous} onClick={previous}>{tr("Previous targets")}</button>
      <button disabled={data.length !== 64 || !last} onClick={() => { if (last) next(last.id) }}>{tr("Next targets")}</button>
    </nav>
    {current && <section aria-label={tr('History for ') + endpoint(current)}><h2>{endpoint(current)}</h2><History key={current.id} id={current.id} refresh={refresh} language={language} /></section>}
  </>
}

export function Monitoring({ refresh, language }: { refresh: number; language: Language }) {
  const tr = translator(language)
  const [cursors, setCursors] = useState<number[]>([0])
  const after = cursors.at(-1) ?? 0
  return <section className="monitoring" aria-label={tr("TCP monitoring")}>
    <p className="eyebrow">{tr(DEMO ? 'SIMULATED ENDPOINTS' : 'AUTHORIZED ENDPOINTS')}</p><h2>{tr("TCP monitoring")}</h2>
    <p>{tr("This page refreshes every 30 seconds. Select an endpoint to inspect its history.")}</p>
    <TargetPage key={after} after={after} refresh={refresh} language={language}
      previous={cursors.length > 1 ? () => setCursors(c => c.slice(0, -1)) : undefined}
      next={cursor => setCursors(c => [...c, cursor])} />
  </section>
}
