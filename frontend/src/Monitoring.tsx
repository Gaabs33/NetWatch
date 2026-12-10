import { createContext, useContext, useEffect, useState } from 'react'
import { apiFetch, DEMO } from './api'
import { formatLatency, translator, type Language } from './i18n'

import { assets, type Scenario } from './lab'

const ScenarioContext = createContext<Scenario>('normal')
const PAGE_SIZE = DEMO ? 100 : 64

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
  const scenario = useContext(ScenarioContext)
  const [state, setState] = useState<Load<T[]>>({ data: null, error: false, fetchedAt: null })
  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 5000)
    let active = true
    async function load() {
      try {
        const response = await apiFetch(url, { signal: controller.signal, cache: 'no-store' }, scenario)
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
  }, [url, validate, refresh, scenario])
  return state
}

function endpoint(t: Target) {
  return (t.address.includes(':') ? '[' + t.address + ']' : t.address) + ':' + t.port
}
function status(t: Target) {
  if (!t.configured) return 'Inactive'
  if (!t.latest) return 'Pending'
  if (Date.now() - Date.parse(t.latest.checked_at) > 180000) return 'Stale'
  return t.latest.available ? (DEMO && t.latest.latency_ms >= 300 ? 'Degraded' : 'Up') : 'Down'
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

export type View = 'overview' | 'devices' | 'history'
const states = ['Up', 'Down', 'Stale', 'Pending', 'Inactive', 'Degraded'] as const

function EndpointStatus({ item, language }: { item: Target; language: Language }) {
  const state = status(item)
  return <span className={'endpoint-status status-' + state.toLowerCase()}><i aria-hidden="true" />{translator(language)(state)}</span>
}

function EndpointTable({ data, language, onSelect }: {
  data: Target[]; language: Language; onSelect: (id: number) => void
}) {
  const tr = translator(language)
  return <div className="table-scroll"><table>
    <thead><tr><th scope="col">{tr('Endpoint')}</th><th scope="col">{tr('Status')}</th><th scope="col">{tr('Last attempt')}</th><th scope="col">{tr('Checked at')}</th><th scope="col">{tr('Protocol')}</th></tr></thead>
    <tbody>{data.map(item => <tr key={item.id}>
      <td><button className="endpoint-link" onClick={() => onSelect(item.id)}>{endpoint(item)}</button></td>
      <td><EndpointStatus item={item} language={language} /></td>
      <td className="numeric">{item.latest ? formatLatency(item.latest.latency_ms, language) + ' ms' : '—'}</td>
      <td>{item.latest ? new Date(item.latest.checked_at).toLocaleString(language === 'en' ? 'en-US' : language) : '—'}</td>
      <td>TCP</td>
    </tr>)}</tbody></table></div>
}

function Overview({ data, language, onView, onSelect }: {
  data: Target[]; language: Language; onView: (view: View) => void; onSelect: (id: number) => void
}) {
  const tr = translator(language)
  const online = data.filter(item => status(item) === 'Up')
  const attention = data.filter(item => status(item) === 'Down' || status(item) === 'Stale' || status(item) === 'Degraded')
  const measured = data.filter(item => status(item) === 'Up' || status(item) === 'Degraded')
  const mean = measured.length ? measured.reduce((sum, item) => sum + (item.latest?.latency_ms ?? 0), 0) / measured.length : null
  const metrics = [
    [tr('Endpoint count'), data.length, tr('Registered targets'), 'neutral'],
    [tr('Up'), online.length, tr('Latest checks available'), 'green'],
    [tr('Needs attention'), attention.length, tr('Offline, stale or degraded'), 'amber'],
    [tr('Mean latency'), mean === null ? '—' : formatLatency(mean, language) + ' ms', tr('Successful latest checks'), 'blue'],
  ]
  return <>
    <div className="metrics" aria-label={tr('Current snapshot')}>{metrics.map(([label, value, detail, tone]) =>
      <div className="metric panel" key={label}><span>{label}</span><strong className={'tone-' + tone}>{value}</strong><small>{detail}</small></div>)}</div>
    <section className="panel attention"><div className="section-heading"><h2>{tr('Attention queue')} <span>{attention.length}</span></h2></div>
      {attention.length ? <><p className="incident" role="status">{tr(DEMO ? 'Some endpoints need attention.' : 'Attention: a configured endpoint is down or has stale observations.')}</p>
        <div className="attention-items">{attention.slice(0, 8).map(item => <div key={item.id}><button className="endpoint-link" onClick={() => onSelect(item.id)}>{endpoint(item)}</button><EndpointStatus item={item} language={language} /></div>)}</div></> :
        <p>{tr('No offline or stale endpoints on this page.')}</p>}
    </section>
    <section className="panel inventory"><div className="section-heading"><h2>{tr('Monitored endpoints')}</h2><button className="text-action" onClick={() => onView('devices')}>{tr('View devices')} →</button></div>
      <EndpointTable data={data.slice(0, 8)} language={language} onSelect={onSelect} />
      {data.length > 8 && <p className="muted">{tr('Showing 8 of')} {data.length} · {tr('View devices')}</p>}</section>
  </>
}

function TargetPage({ after, previous, next, refresh, language, view, onView }: {
  after: number; refresh: number; language: Language; view: View; onView: (view: View) => void
  previous?: () => void; next: (cursor: number) => void
}) {
  const tr = translator(language)
  const { data, error, fetchedAt } = useList('/api/v1/targets?limit=' + PAGE_SIZE + '&after=' + after, target, refresh)
  const [selected, setSelected] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  if (error) return <p role="alert">{tr('Could not load targets. Use Check again to retry.')}</p>
  if (!data) return <p role="status">{tr('Loading targets…')}</p>
  const last = data.at(-1)
  const current = data.find(item => item.id === selected) ?? data[0]
  const visible = data.filter(item => (endpoint(item) + (DEMO ? ' ' + (assets.find(asset => asset.id === item.id)?.name ?? '') : '')).toLowerCase().includes(query.trim().toLowerCase()) && (filter === 'all' || status(item) === filter))
  function open(id: number) { setSelected(id); onView('history') }
  return <>
    <p className="updated">{tr('Last refreshed:')} {fetchedAt ? new Date(fetchedAt).toLocaleTimeString(language === 'en' ? 'en-US' : language) : '—'} · {tr('Overview of the current page of endpoints.')}</p>
    {view === 'overview' && <Overview data={data} language={language} onView={onView} onSelect={open} />}
    {view === 'devices' && <section className="panel inventory">
      <div className="section-heading"><h2>{tr('Monitored endpoints')}</h2><span className="muted">{visible.length} / {data.length}</span></div>
      <div className="filters"><label>{tr('Search endpoints')}<input value={query} onChange={e => setQuery(e.target.value)} placeholder="IP:port" /></label>
        <label>{tr('Status')}<select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">{tr('All statuses')}</option>
          {states.map(state => <option value={state} key={state}>{tr(state)}</option>)}</select></label></div>
      {visible.length ? <EndpointTable data={visible} language={language} onSelect={open} /> : <p>{tr('No matching endpoints.')}</p>}
    </section>}
    {view === 'history' && <section className="panel history-panel">
      {current ? <><div className="section-heading"><h2>{tr('Observation history')}</h2><EndpointStatus item={current} language={language} /></div>
        <label className="history-select">{tr('Select an endpoint')}<select value={current.id} onChange={e => setSelected(Number(e.target.value))}>
          {data.map(item => <option key={item.id} value={item.id}>{endpoint(item)}</option>)}</select></label>
        <History key={current.id} id={current.id} refresh={refresh} language={language} /></> : <p>{tr('No endpoints to inspect.')}</p>}
    </section>}
    {(previous || data.length === PAGE_SIZE) && <nav className="pagination" aria-label={tr('Target pages')}>
      <button disabled={!previous} onClick={previous}>{tr('Previous targets')}</button>
      <button disabled={data.length !== PAGE_SIZE || !last} onClick={() => { if (last) next(last.id) }}>{tr('Next targets')}</button>
    </nav>}
  </>
}

export function Monitoring({ refresh, language, view, onView, scenario = 'normal' }: {
  refresh: number; language: Language; view: View; onView: (view: View) => void; scenario?: Scenario
}) {
  const tr = translator(language)
  const [cursors, setCursors] = useState<number[]>([0])
  const after = cursors.at(-1) ?? 0
  return <ScenarioContext.Provider value={scenario}><section className="monitoring" aria-label={tr('TCP monitoring')}>
    <TargetPage key={after} after={after} refresh={refresh} language={language} view={view} onView={onView}
      previous={cursors.length > 1 ? () => setCursors(c => c.slice(0, -1)) : undefined}
      next={cursor => setCursors(c => [...c, cursor])} />
  </section></ScenarioContext.Provider>
}
