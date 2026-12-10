import { useState, type Dispatch, type SetStateAction } from 'react'
import { translator, type Language } from './i18n'
import { assets, employees, scenarioLabels, type Scenario } from './lab'

const categories = ['Printer', 'Network', 'Computer', 'Software', 'Other'] as const
const priorities = ['Normal', 'High', 'Critical'] as const
const statuses = ['Open', 'In progress', 'Resolved'] as const
type Category = typeof categories[number]
type Priority = typeof priorities[number]
type Status = typeof statuses[number]
export type Ticket = {
  id: number; title: string; description: string; category: Category; priority: Priority
  status: Status; createdAt: string; resolution: string
  requesterId?: number; assetId?: number; incident?: Exclude<Scenario, 'normal'>; assignedAt?: string; resolvedAt?: string
}
export const LIMIT = 50

function validText(value: string, min: number, max: number) {
  return value.length <= max && value.trim().length >= min && [...value].every(char => {
    const code = char.charCodeAt(0)
    return (code >= 32 || code === 9 || code === 10 || code === 13) && !(code >= 127 && code <= 159) &&
      !(code >= 0x202a && code <= 0x202e) && !(code >= 0x2066 && code <= 0x2069)
  })
}

export function createTicket(tickets: Ticket[], title: string, description: string, category: string, priority: string, context: {requesterId?: number; assetId?: number; incident?: Exclude<Scenario, 'normal'>} = {}): Ticket[] {
  const kind = categories.find(value => value === category)
  const impact = priorities.find(value => value === priority)
  const employee = employees.find(item => item.id === (context.requesterId ?? 1))
  const asset = assets.find(item => item.id === context.assetId)
  if (!employee || (context.assetId !== undefined && (!asset || (!context.incident && asset.department !== employee.department)))) return tickets
  if (tickets.length >= LIMIT || !kind || !impact || !validText(title, 3, 100) || !validText(description, 10, 1000)) return tickets
  return [...tickets, { id: tickets.length + 1, title: title.trim(), description: description.trim(),
    category: kind, priority: impact, status: 'Open', createdAt: new Date().toISOString(), resolution: '',
    requesterId: context.incident ? undefined : employee.id, assetId: asset?.id, incident: context.incident }]
}

export function transition(tickets: Ticket[], id: number, next: Status, resolution = ''): Ticket[] {
  return tickets.map(ticket => {
    if (ticket.id !== id) return ticket
    if (ticket.status === 'Open' && next === 'In progress') return { ...ticket, status: next, assignedAt: new Date().toISOString() }
    if (ticket.status === 'In progress' && next === 'Resolved' && validText(resolution, 3, 500)) {
      return { ...ticket, status: next, resolution: resolution.trim(), resolvedAt: new Date().toISOString() }
    }
    return ticket
  })
}

export function autoTicket(tickets: Ticket[], scenario: Scenario, language: Language): Ticket[] {
  if (scenario === 'normal' || tickets.some(ticket => ticket.incident === scenario && ticket.status !== 'Resolved')) return tickets
  const t = translator(language)
  const assetId = {printer: 1, switch: 2, server: 3, internet: 4, latency: 4}[scenario]
  return createTicket(tickets, t(scenarioLabels[scenario]), t('Simulated outage detected. Inspect the affected asset and restore the scenario.'),
    scenario === 'printer' ? 'Printer' : 'Network', scenario === 'internet' ? 'Critical' : 'High', {assetId, incident: scenario})
}

function protocol(id: number) { return 'NW-' + String(id).padStart(4, '0') }
type Props = { mode: 'portal' | 'desk'; tickets: Ticket[]; setTickets: Dispatch<SetStateAction<Ticket[]>>; language: Language }

function RequestForm({ tickets, setTickets, language, requesterId }: Omit<Props, 'mode'> & {requesterId: number}) {
  const t = translator(language)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<string>('Printer')
  const [priority, setPriority] = useState<string>('Normal')
  const [assetId, setAssetId] = useState('')
  const department = employees.find(item => item.id === requesterId)?.department
  const [created, setCreated] = useState<number | null>(null)
  const [error, setError] = useState(false)
  return <section className="panel service-panel">
    <div className="section-heading"><h2>{t('New request')}</h2><button type="button" className="text-action" onClick={() => {
      setTitle(t('Printer not responding')); setDescription(t('The fictional finance department cannot print documents.'))
      setCategory('Printer'); setPriority('Normal'); setAssetId(String(assets.find(item => item.department === department && item.kind === 'Printer')?.id ?? '')); setError(false)
    }}>{t('Fill example')}</button></div>
    <form className="ticket-form" onSubmit={event => {
      event.preventDefault()
      const next = createTicket(tickets, title, description, category, priority, {requesterId, assetId: assetId ? Number(assetId) : undefined})
      if (next === tickets) { setError(true); return }
      setTickets(next)
      setCreated(next.length); setTitle(''); setDescription(''); setError(false)
    }}>
      <div className="ticket-fields">
        <label>{t('Category')}<select value={category} onChange={event => setCategory(event.target.value)}>{categories.map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label>
        <label>{t('Work impact')}<select value={priority} onChange={event => setPriority(event.target.value)}>{priorities.map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label>
      </div>
      <label>{t('Related asset')}<select value={assetId} onChange={event => setAssetId(event.target.value)}><option value="">{t('No associated asset')}</option>{assets.filter(item => item.department === department).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>{t('Request title')}<input required minLength={3} maxLength={100} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>{t('Describe the issue')}<textarea required minLength={10} maxLength={1000} rows={4} value={description} onChange={event => setDescription(event.target.value)} /></label>
      {tickets.length >= LIMIT ? <p role="alert">{t('Request limit reached (50). Reload to reset the demo.')}</p> :
        error && <p role="alert">{t('Enter a title (3–100 characters) and description (10–1000 characters).')}</p>}
      <button className="primary-action" disabled={tickets.length >= LIMIT} type="submit">{t('Create request')}</button>
      {created !== null && <p role="status" className="tone-green">{t('Request created')} · {protocol(created)}</p>}
    </form>
  </section>
}

function TicketDetail({ ticket, mode, setTickets, language }: Pick<Props, 'mode' | 'setTickets' | 'language'> & { ticket: Ticket }) {
  const t = translator(language)
  const [resolution, setResolution] = useState('')
  const [error, setError] = useState(false)
  return <section className="panel service-panel ticket-detail">
    <div className="section-heading"><h2>{protocol(ticket.id)} · {t('Service order')}</h2><span>{t(ticket.status)}</span></div>
    <h3>{ticket.title}</h3><p className="ticket-description">{ticket.description}</p>
    <dl><div><dt>{t('Category')}</dt><dd>{t(ticket.category)}</dd></div>
      <div><dt>{t('Work impact')}</dt><dd>{t(ticket.priority)}</dd></div>
      <div><dt>{t('Related asset')}</dt><dd>{assets.find(item => item.id === ticket.assetId)?.name ?? '—'}</dd></div>
      <div><dt>{t('Fictional employee')}</dt><dd>{ticket.incident ? t('Automatic incident') : employees.find(item => item.id === ticket.requesterId)?.name ?? '—'}</dd></div>
      <div><dt>{t('Assigned to')}</dt><dd>{t(ticket.status === 'Open' ? 'Unassigned' : 'Demo technician')}</dd></div>
      <div><dt>{t('Created at')}</dt><dd>{new Date(ticket.createdAt).toLocaleString(language === 'en' ? 'en-US' : language)}</dd></div></dl>
    {ticket.status === 'Resolved' && <><h3>{t('Resolution')}</h3><p className="ticket-description">{ticket.resolution}</p></>}
    {mode === 'desk' && ticket.status === 'Open' && <button className="primary-action" onClick={() => setTickets(previous => transition(previous, ticket.id, 'In progress'))}>{t('Take ownership')}</button>}
    {mode === 'desk' && ticket.status === 'In progress' && <form className="ticket-form" onSubmit={event => {
      event.preventDefault()
      if (!validText(resolution, 3, 500)) { setError(true); return }
      setTickets(previous => transition(previous, ticket.id, 'Resolved', resolution))
    }}>
      <label>{t('Resolution note')}<textarea required minLength={3} maxLength={500} rows={3} value={resolution} onChange={event => setResolution(event.target.value)} /></label>
      {error && <p role="alert">{t('Enter a resolution (3–500 characters).')}</p>}
      <button type="submit" className="primary-action">{t('Resolve request')}</button>
    </form>}
  </section>
}

export function ServiceDesk({ mode, tickets, setTickets, language }: Props) {
  const t = translator(language)
  const [selected, setSelected] = useState<number | null>(null)
  const [filter, setFilter] = useState('all')
  const [requesterId, setRequesterId] = useState(1)
  const scoped = mode === 'portal' ? tickets.filter(ticket => ticket.requesterId === requesterId && !ticket.incident) : tickets
  const visible = scoped.filter(ticket => filter === 'all' || ticket.status === filter).slice().reverse()
  const current = scoped.find(ticket => ticket.id === selected)
  return <>
    <p className="service-notice">{t('Use fictional information only. Requests stay in this tab and disappear on reload.')} {t('This is a role simulation, not authentication.')}</p>
    {mode === 'portal' ? <><label className="history-select">{t('Fictional employee')}<select value={requesterId} onChange={event => { setRequesterId(Number(event.target.value)); setSelected(null) }}>{employees.map(item => <option key={item.id} value={item.id}>{item.name} · {t(item.department)}</option>)}</select></label><RequestForm key={requesterId} requesterId={requesterId} tickets={tickets} setTickets={setTickets} language={language} /></> :
      <div className="metrics">{statuses.map(status => <div className="panel metric" key={status}><span>{t(status)}</span><strong>{tickets.filter(ticket => ticket.status === status).length}</strong></div>)}</div>}
    <section className="panel service-panel">
      <div className="section-heading"><h2>{t(mode === 'portal' ? 'My requests' : 'Queue')}</h2>
        <label className="language-select">{t('Status')}<select value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">{t('All requests')}</option>{statuses.map(status => <option value={status} key={status}>{t(status)}</option>)}
        </select></label></div>
      {!visible.length ? <p className="muted">{t(scoped.length ? 'No matching requests.' : 'No requests yet.')}</p> :
        <div className="table-scroll"><table><thead><tr><th scope="col">{t('Service order')}</th><th scope="col">{t('Request title')}</th><th scope="col">{t('Work impact')}</th><th scope="col">{t('Status')}</th></tr></thead>
          <tbody>{visible.map(ticket => <tr key={ticket.id}><td><button className="endpoint-link" aria-pressed={selected === ticket.id} onClick={() => setSelected(ticket.id)}>{protocol(ticket.id)}</button></td>
            <td className="ticket-title">{ticket.title}</td><td>{t(ticket.priority)}</td><td>{t(ticket.status)}</td></tr>)}</tbody>
        </table></div>}
    </section>
    {current && <TicketDetail key={current.id} ticket={current} mode={mode} setTickets={setTickets} language={language} />}
  </>
}
