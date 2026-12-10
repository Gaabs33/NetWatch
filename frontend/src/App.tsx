import { useEffect, useState } from 'react'
import { Monitoring, type View } from './Monitoring'
import { ServiceDesk, autoTicket, type Ticket } from './ServiceDesk'
import { Enterprise, type LabEvent } from './Enterprise'
import { type Scenario } from './lab'
import { apiFetch, DEMO } from './api'
import { readLanguage, saveLanguage, translator, type Language } from './i18n'

const probes = [
  { path: 'live', title: 'API liveness', detail: 'Application process', expected: 'alive' },
  { path: 'ready', title: 'Database readiness', detail: 'PostgreSQL connection', expected: 'ready' },
] as const
type State = 'Checking' | 'Healthy' | 'Unavailable'

function Probe({ probe, language }: { probe: typeof probes[number]; language: Language }) {
  const t = translator(language)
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
    <div><h2>{t(probe.title)}</h2><p>{t(probe.detail)}</p></div>
    <span className={'badge ' + state.toLowerCase()} role="status">{t(state)}</span>
  </li>
}

const pages = [
  { id: 'overview', label: 'Overview', detail: 'Network status at a glance' },
  { id: 'devices', label: 'Devices', detail: 'Current endpoint status and TCP attempt times.' },
  { id: 'history', label: 'Monitoring history', detail: 'Inspect connection attempts for a selected endpoint.' },
  { id: 'system', label: 'System health', detail: 'Application and database health checks.' },
  { id: 'portal', label: 'Support portal', detail: 'Open and track simulated support requests.' },
  { id: 'desk', label: 'Service desk', detail: 'Manage simulated service orders.' },
  { id: 'inventory', label: 'Inventory', detail: 'Inspect fictional company assets.' },
  { id: 'topology', label: 'Topology', detail: 'Explore the simulated departmental layout.' },
  { id: 'lab', label: 'Incident lab', detail: 'Simulate faults without network access.' },
  { id: 'reports', label: 'Reports', detail: 'Review current simulated service metrics.' },
  { id: 'audit', label: 'Audit trail', detail: 'Review simulated events in this tab.' },
  { id: 'settings', label: 'Settings', detail: 'Language and instance information.' },
] as const
type Page = typeof pages[number]['id']

function NavIcon({ page }: { page: Page }) {
  const paths: Record<Page, string> = {
    overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    devices: 'M4 4h16v6H4z M4 14h16v6H4z M7 7h1 M7 17h1',
    history: 'M3 12h4l3-7 4 14 3-7h4',
    system: 'M12 21s-9-5-9-12V5l9-3 9 3v4c0 7-9 12-9 12z M8 12l3 3 5-6',
    portal: 'M4 4h16v13H9l-5 4z M8 9h8 M8 13h5',
    desk: 'M5 3h14v18H5z M8 7h8 M8 12h8 M8 17h5',
    inventory: 'M4 4h16v16H4z M4 9h16 M9 9v11',
    topology: 'M12 3v6 M5 9h14 M5 9v7 M19 9v7 M2 16h6v5H2z M16 16h6v5h-6z',
    lab: 'M9 3h6 M10 3v7L4 20h16l-6-10V3 M7 15h10',
    reports: 'M4 20V4 M4 20h16 M8 16v-5 M12 16V7 M16 16v-8',
    audit: 'M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h8',
    settings: 'M4 7h16 M4 17h16 M9 4v6 M15 14v6',
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[page]} /></svg>
}

export function App() {
  const [run, setRun] = useState(0)
  const [page, setPage] = useState<Page>('overview')
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [scenario, setScenario] = useState<Scenario>('normal')
  const [events, setEvents] = useState<LabEvent[]>([])
  const [language, setLanguage] = useState<Language>(readLanguage)
  const t = translator(language)
  const current = pages.find(item => item.id === page) ?? pages[0]
  const monitoring = page === 'overview' || page === 'devices' || page === 'history'
  const enterprise = page === 'inventory' || page === 'topology' || page === 'lab' || page === 'reports' || page === 'audit'
  function applyScenario(next: Scenario) {
    if (!DEMO || next === scenario) return
    setScenario(next)
    setEvents(previous => [...previous.slice(-99), {scenario: next, time: new Date().toISOString()}])
    setTickets(previous => autoTicket(previous, next, language))
  }
  useEffect(() => {
    document.documentElement.lang = language
    saveLanguage(language)
  }, [language])
  useEffect(() => {
    const timer = window.setInterval(() => setRun(n => n + 1), 30000)
    return () => window.clearInterval(timer)
  }, [])
  const languageControl = <label className="language-select">{t('Language')}
    <select value={language} onChange={event => setLanguage(event.target.value === 'pt-BR' ? 'pt-BR' : 'en')}>
      <option value="en" lang="en">English</option>
      <option value="pt-BR" lang="pt-BR">Português (Brasil)</option>
    </select>
  </label>
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><strong>NETWATCH</strong><small>{t('Operations console')}</small></div>
      <div className="nav-caption">{t('Workspace')}</div>
      <nav aria-label={t('Main navigation')}>{pages.filter(item => DEMO || ['overview', 'devices', 'history', 'system', 'settings'].includes(item.id)).map(item =>
        <button key={item.id} aria-current={page === item.id ? 'page' : undefined} onClick={() => setPage(item.id)}>
          <NavIcon page={item.id} /><span>{t(item.label)}</span>
        </button>)}</nav>
      <div className="instance-label"><span className="instance-dot" />{t(DEMO ? 'Demo environment' : 'LOCAL INSTANCE')}
        {DEMO && <small>{t('Synthetic data only')}</small>}</div>
    </aside>
    <div className="workspace">
      <header className="toolbar"><div className="breadcrumb">{t('Infrastructure')} <span>/</span> {t(current.label)}</div>
        <div className="toolbar-actions">{languageControl}<button className="refresh" onClick={() => setRun(n => n + 1)}>{t('Check again')}</button></div>
      </header>
      <main>
        <div className="page-heading"><h1>{t(current.label)}</h1><p>{t(current.detail)}</p></div>
        {DEMO && <div className="demo-notice" role="note"><strong>DEMO</strong> {t('Simulation · No real network connections')}</div>}
        {DEMO && page === 'overview' && <section className="panel desk-summary">
          <div><h2>{t('Service desk')}</h2><p>{tickets.filter(ticket => ticket.status !== 'Resolved').length} · {t('Open requests')}</p></div>
          <button className="text-action" onClick={() => setPage('desk')}>{t('View service desk')} →</button>
        </section>}
        {DEMO && (page === 'portal' || page === 'desk') && <ServiceDesk key={page} mode={page} tickets={tickets} setTickets={setTickets} language={language} />}
        {DEMO && enterprise && <Enterprise page={page} scenario={scenario} applyScenario={applyScenario} tickets={tickets} events={events} language={language} />}
        {monitoring && <Monitoring refresh={run} language={language} view={page as View} onView={setPage} scenario={scenario} />}
        {page === 'system' && <ul className="health-panel">{probes.map(probe => <Probe key={probe.path + run} probe={probe} language={language} />)}</ul>}
        {page === 'settings' && <section className="panel preferences">
          <h2>{t('Display preferences')}</h2>
          <dl><div><dt>{t('Language')}</dt><dd>{language === 'pt-BR' ? 'Português (Brasil)' : 'English'}</dd></div>
          <div><dt>{t('Monitoring interval')}</dt><dd>{t('30 seconds')}</dd></div>
          <div><dt>{t('Data source')}</dt><dd>{t(DEMO ? 'Browser simulation' : 'Local API')}</dd></div></dl>
          {DEMO && <p>{t('All endpoints, health checks and measurements are simulated in your browser. No real network connections, database, or monitoring service.')}</p>}
        </section>}
      </main>
      <footer>{DEMO ? t('No real credentials or database are used.') : t('Read-only')}</footer>
    </div>
  </div>
}
