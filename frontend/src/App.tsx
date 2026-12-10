import { useEffect, useState } from 'react'
import { Monitoring } from './Monitoring'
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

export function App() {
  const [run, setRun] = useState(0)
  const [language, setLanguage] = useState<Language>(readLanguage)
  const t = translator(language)
  useEffect(() => {
    document.documentElement.lang = language
    saveLanguage(language)
  }, [language])
  useEffect(() => {
    const timer = window.setInterval(() => setRun(n => n + 1), 30000)
    return () => window.clearInterval(timer)
  }, [])
  return <><header><div className="brand"><span aria-hidden="true">∿</span> NetWatch {DEMO && <span className="demo-tag">DEMO</span>}<label className="language-select">{t('Language')}
      <select value={language} onChange={event => setLanguage(event.target.value === 'pt-BR' ? 'pt-BR' : 'en')}>
        <option value="en" lang="en">English</option>
        <option value="pt-BR" lang="pt-BR">Português (Brasil)</option>
      </select>
    </label></div></header>
    <main>{DEMO && <aside className="demo-notice"><strong>{t('Interactive portfolio demo')}</strong><p>{t('All endpoints, health checks and measurements are simulated in your browser. No real network connections, database, or monitoring service.')}</p></aside>}<div className="flex flex-wrap items-end justify-between gap-5">
      <div><p className="eyebrow">{t(DEMO ? 'SIMULATED INSTANCE' : 'LOCAL INSTANCE')}</p><h1>{t('System health')}</h1></div>
      <button onClick={() => setRun(n => n + 1)}>{t('Check again')}</button>
    </div><ul>{probes.map(probe => <Probe key={probe.path + run} probe={probe} language={language} />)}</ul><Monitoring refresh={run} language={language} /></main></>
}
