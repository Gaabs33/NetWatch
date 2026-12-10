import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { App } from './App'
import { assets, employees, affected, type Scenario } from './lab'
import { autoTicket, createTicket, transition, LIMIT, type Ticket } from './ServiceDesk'

vi.mock('./api', async () => {
  const { demoFetch } = await import('./demo')
  return { DEMO: true, apiFetch: demoFetch }
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const go = (name: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp('^' + name + '$') }))
function setup() {
  vi.stubGlobal('localStorage', {getItem: () => null, setItem: () => undefined})
  const network = vi.fn()
  vi.stubGlobal('fetch', network)
  render(<App />)
  return network
}

it('validates fictional references, bounds incident creation and deduplicates unresolved orders', () => {
  const empty: Ticket[] = []
  expect(createTicket(empty, 'Valid title', 'Valid description', 'Printer', 'Normal', {requesterId: 999})).toBe(empty)
  expect(createTicket(empty, 'Valid title', 'Valid description', 'Printer', 'Normal', {requesterId: 1, assetId: 17})).toBe(empty)
  expect(createTicket(empty, 'Valid title', 'Valid description', 'Printer', 'Normal', {assetId: 999})).toBe(empty)
  const one = autoTicket(empty, 'printer', 'en')
  expect(one[0]?.assetId).toBe(1)
  expect(autoTicket(one, 'printer', 'en')).toBe(one)
  expect(autoTicket(one, 'normal', 'en')).toBe(one)
  const done = transition(transition(one, 1, 'In progress'), 1, 'Resolved', 'Fixed')
  expect(done[0]?.resolvedAt).toBeDefined()
  expect(autoTicket(done, 'printer', 'en')).toHaveLength(2)
  const full = Array<Ticket>(LIMIT).fill(one[0]!)
  expect(autoTicket(full, 'server', 'en')).toBe(full)
  expect(new Set(assets.map(item => item.name)).size).toBe(80)
  expect(employees.filter(item => item.department === 'Finance')).toHaveLength(10)
  const counts: [Scenario, number][] = [['normal',0],['printer',1],['switch',13],['server',1],['internet',80],['latency',16]]
  for (const [scenario,count] of counts) expect(assets.filter(item => affected(scenario,item.id))).toHaveLength(count)
})

it('simulates an outage, reflects it in monitoring and creates only one unresolved order', async () => {
  const network = setup()
  go('Incident lab')
  fireEvent.change(screen.getByRole('combobox', {name:'Scenario'}), {target:{value:'printer'}})
  go('Apply scenario')
  expect(screen.getByText('Current affected assets: 1')).toBeDefined()
  go('Overview')
  expect(await screen.findByText('Some endpoints need attention.')).toBeDefined()
  go('Inventory')
  fireEvent.change(screen.getByRole('textbox',{name:'Search assets'}),{target:{value:'PRN-FIN-01'}})
  go('PRN-FIN-01')
  expect(screen.getByText(/NW-0001/)).toBeDefined()
  go('Incident lab')
  go('Restore normal operation')
  expect(screen.getByText('Current affected assets: 0')).toBeDefined()
  fireEvent.change(screen.getByRole('combobox', {name:'Scenario'}), {target:{value:'printer'}})
  go('Apply scenario')
  go('Service desk')
  expect(screen.getAllByRole('button',{name:'NW-0001'})).toHaveLength(1)
  expect(screen.queryByRole('button',{name:'NW-0002'})).toBeNull()
  go('NW-0001')
  go('Take ownership')
  fireEvent.change(screen.getByRole('textbox',{name:'Resolution note'}),{target:{value:'Fictional repair completed'}})
  go('Resolve request')
  go('Reports')
  expect(screen.getByText('100%')).toBeDefined()
  go('Audit trail')
  expect(screen.getByText('Request resolved')).toBeDefined()
  expect(network).not.toHaveBeenCalled()
})

it('limits the simulated employee view and validates asset choices', () => {
  setup()
  go('Support portal')
  go('Fill example')
  go('Create request')
  expect(screen.getByText('Request created · NW-0001')).toBeDefined()
  const chooser = screen.getByRole('combobox',{name:'Fictional employee'})
  fireEvent.change(chooser,{target:{value:'11'}})
  expect(screen.getByText('No requests yet.')).toBeDefined()
  expect(screen.queryByRole('button',{name:'NW-0001'})).toBeNull()
  const related = screen.getByRole('combobox',{name:'Related asset'})
  expect(within(related).queryByRole('option',{name:'PRN-FIN-01'})).toBeNull()
  expect(within(related).getByRole('option',{name:'PRN-SAL-01'})).toBeDefined()
  fireEvent.change(chooser,{target:{value:'1'}})
  expect(screen.getByRole('button',{name:'NW-0001'})).toBeDefined()
})
