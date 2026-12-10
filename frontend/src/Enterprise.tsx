import { useState } from 'react'
import { assets, employees, departments, scenarios, scenarioLabels, assetState, affected, isScenario, type Scenario } from './lab'
import { LIMIT, type Ticket } from './ServiceDesk'
import { translator, type Language } from './i18n'

export type LabEvent = { scenario: Scenario; time: string }
type Props = { page: 'inventory' | 'topology' | 'lab' | 'reports' | 'audit'; scenario: Scenario; applyScenario: (value: Scenario) => void; tickets: Ticket[]; events: LabEvent[]; language: Language }
const time = (value: string, language: Language) => new Date(value).toLocaleString(language === 'en' ? 'en-US' : language)
const protocol = (id: number) => 'NW-' + String(id).padStart(4, '0')

function Inventory({ scenario, tickets, language }: Pick<Props, 'scenario' | 'tickets' | 'language'>) {
  const t = translator(language)
  const [department, setDepartment] = useState('all')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<number | null>(null)
  const visible = assets.filter(item => (department === 'all' || item.department === department) &&
    (item.name + ' ' + item.address).toLowerCase().includes(query.trim().toLowerCase()))
  const current = assets.find(item => item.id === selected)
  return <>
    <section className="panel service-panel"><div className="section-heading"><h2>{t('Asset inventory')}</h2><span className="muted">{visible.length} / {assets.length}</span></div>
      <div className="filters"><label>{t('Search assets')}<input maxLength={80} value={query} onChange={e => setQuery(e.target.value)} /></label>
        <label>{t('Department')}<select value={department} onChange={e => setDepartment(e.target.value)}><option value="all">{t('All departments')}</option>{departments.map(item => <option key={item} value={item}>{t(item)}</option>)}</select></label></div>
      {visible.length ? <div className="table-scroll"><table><thead><tr>{(['Asset', 'Department', 'Asset type', 'Endpoint', 'Status'] as const).map(label => <th key={label} scope="col">{t(label)}</th>)}</tr></thead>
        <tbody>{visible.map(item => <tr key={item.id}><td><button className="endpoint-link" aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>{item.name}</button></td>
          <td>{t(item.department)}</td><td>{t(item.kind)}</td><td>{item.address}:{item.port}</td><td>{t(assetState(scenario, item.id))}</td></tr>)}</tbody></table></div> : <p>{t('No matching assets.')}</p>}
    </section>
    {current && <section className="panel service-panel ticket-detail"><h2>{t('Asset details')} · {current.name}</h2>
      <dl>{([['Department', t(current.department)], ['Asset type', t(current.kind)], ['Endpoint', current.address + ':' + current.port], ['Status', t(assetState(scenario, current.id))]] as const).map(([label,value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl>
      <h3>{t('Related requests')}</h3><ul>{tickets.filter(item => item.assetId === current.id).map(item => <li key={item.id}>{protocol(item.id)} · {item.title} · {t(item.status)}</li>)}</ul>
    </section>}
  </>
}

function Lab({ scenario, applyScenario, tickets, language }: Pick<Props, 'scenario' | 'applyScenario' | 'tickets' | 'language'>) {
  const t = translator(language)
  const [draft, setDraft] = useState<Scenario>(scenario)
  const count = assets.filter(item => affected(scenario, item.id)).length
  return <section className="panel service-panel"><div className="section-heading"><h2>{t('Active scenario')} · {t(scenarioLabels[scenario])}</h2><span className="muted">{count} / {assets.length} · {t('Affected assets')}</span></div>
    <div className="ticket-form"><label>{t('Scenario')}<select value={draft} onChange={e => {if (isScenario(e.target.value)) setDraft(e.target.value)}}>{scenarios.map(value => <option key={value} value={value}>{t(scenarioLabels[value])}</option>)}</select></label>
      <div className="attention-items"><button className="primary-action" disabled={draft === scenario} onClick={() => applyScenario(draft)}>{t('Apply scenario')}</button>
        <button disabled={scenario === 'normal'} onClick={() => {setDraft('normal'); applyScenario('normal')}}>{t('Restore normal operation')}</button></div>
      <p className="muted">{t('Simulated history is regenerated for each scenario.')} {t('One unresolved automatic request per scenario.')}</p>
      {scenario !== 'normal' && tickets.length >= LIMIT && !tickets.some(item => item.incident === scenario && item.status !== 'Resolved') && <p role="alert">{t('Automatic request not created: queue limit reached.')}</p>}
      <p role="status">{t('Current affected assets')}: {count}</p>
    </div></section>
}

function Topology({ scenario, language }: Pick<Props, 'scenario' | 'language'>) {
  const t = translator(language)
  return <section className="panel service-panel"><h2>{t('Logical layout only; links are fictional.')}</h2>
    <div className="topology-root">{t('Infrastructure')} · {assets.length}</div>
    <div className="topology-grid">{departments.map(department => {
      const items = assets.filter(item => item.department === department)
      return <div className="panel topology-node" key={department}><strong>{t(department)}</strong>
        <small>{items.filter(item => affected(scenario, item.id)).length} / {items.length} · {t('Affected assets')}</small>
        {items.filter(item => item.kind !== 'Computer').map(item => <div key={item.id} className={'status-' + assetState(scenario,item.id).toLowerCase()}>{item.name} · {t(assetState(scenario,item.id))}</div>)}
        <small>12 · {t('Computer')}</small></div>
    })}</div></section>
}

function Reports({ tickets, language }: Pick<Props, 'tickets' | 'language'>) {
  const t = translator(language)
  const resolved = tickets.filter(item => item.resolvedAt)
  const elapsed = (item: Ticket) => Math.max(0, (Date.parse(item.resolvedAt ?? item.createdAt) - Date.parse(item.createdAt)) / 60000)
  const sla = resolved.filter(item => elapsed(item) <= ({Normal: 240, High: 120, Critical: 60}[item.priority])).length
  const mean = resolved.length ? Math.round(resolved.reduce((sum,item) => sum + elapsed(item),0)/resolved.length) : null
  const metrics = [[t('Total requests'),tickets.length],[t('Resolved requests'),resolved.length],[t('Average resolution time'),mean === null ? '—' : mean + ' ' + t('minutes')],[t('SLA met'),resolved.length ? Math.round(sla/resolved.length*100)+'%' : '—']]
  return <><div className="metrics">{metrics.map(([label,value]) => <div className="metric panel" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <section className="panel service-panel"><h2>{t('Requests by department')}</h2><p className="muted">{t('Resolved requests only; target times are illustrative.')} {t('Illustrative SLA: normal 4h, high 2h, critical 1h.')}</p>
      <div className="table-scroll"><table><thead><tr><th scope="col">{t('Department')}</th><th scope="col">{t('Total requests')}</th></tr></thead>
      <tbody>{departments.map(department => <tr key={department}><td>{t(department)}</td><td>{tickets.filter(item => (assets.find(asset => asset.id === item.assetId)?.department ?? employees.find(employee => employee.id === item.requesterId)?.department) === department).length}</td></tr>)}</tbody></table></div>
    </section></>
}

function Audit({ events, tickets, language }: Pick<Props, 'events' | 'tickets' | 'language'>) {
  const t = translator(language)
  const rows = [...events.map(event => ({time:event.time, label: t(event.scenario === 'normal' ? 'Normal operation restored' : 'Scenario activated'), ref:t(scenarioLabels[event.scenario])})),
    ...tickets.flatMap(item => [{time:item.createdAt,label:t('Request opened'),ref:protocol(item.id)}, ...(item.assignedAt ? [{time:item.assignedAt,label:t('Request assigned'),ref:protocol(item.id)}] : []), ...(item.resolvedAt ? [{time:item.resolvedAt,label:t('Request resolved'),ref:protocol(item.id)}] : [])])]
    .sort((a,b) => b.time.localeCompare(a.time))
  return <section className="panel service-panel"><h2>{t('Audit trail')}</h2><p className="muted">{t('No live connections; role and audit views are not security boundaries.')}</p>
    {rows.length ? <div className="table-scroll"><table><thead><tr><th scope="col">{t('Time')}</th><th scope="col">{t('Event')}</th><th scope="col">{t('Service order')} / {t('Scenario')}</th></tr></thead><tbody>{rows.map((row,i) => <tr key={i}><td>{time(row.time,language)}</td><td>{row.label}</td><td>{row.ref}</td></tr>)}</tbody></table></div> : <p>{t('No events yet.')}</p>}</section>
}

export function Enterprise(props: Props) {
  if (props.page === 'inventory') return <Inventory {...props} />
  if (props.page === 'lab') return <Lab {...props} />
  if (props.page === 'topology') return <Topology {...props} />
  if (props.page === 'reports') return <Reports {...props} />
  return <Audit {...props} />
}
