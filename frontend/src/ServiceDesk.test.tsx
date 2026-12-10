import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createTicket, transition, LIMIT, type Ticket } from './ServiceDesk'
import { App } from './App'

vi.mock('./api', () => ({ DEMO: true, apiFetch: async () => Response.json([]) }))
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('validates bounded text, enums and state transitions', () => {
  const empty: Ticket[] = []
  for (const title of ['  ', 'x'.repeat(101), 'abc\u202e']) expect(createTicket(empty, title, 'Valid description', 'Printer', 'Normal')).toBe(empty)
  expect(createTicket(empty, 'Valid title', 'short', 'Printer', 'Normal')).toBe(empty)
  expect(createTicket(empty, 'Valid title', 'Valid description', 'Unknown', 'Normal')).toBe(empty)
  expect(createTicket(empty, 'Valid title', 'Valid description', 'Printer', 'Unknown')).toBe(empty)
  const one = createTicket(empty, 'Valid title', 'Valid description', 'Printer', 'Normal')
  expect(createTicket(Array<Ticket>(LIMIT).fill(one[0]!), 'Valid title', 'Valid description', 'Printer', 'Normal')).toHaveLength(LIMIT)
  expect(transition(one, 1, 'Resolved', 'Fixed')[0]?.status).toBe('Open')
  const active = transition(one, 1, 'In progress')
  expect(transition(active, 1, 'Resolved', '  ')[0]?.status).toBe('In progress')
  const done = transition(active, 1, 'Resolved', 'Fixed')
  expect(done[0]?.resolution).toBe('Fixed')
  expect(transition(done, 1, 'Open')[0]?.status).toBe('Resolved')
})

it('opens and resolves a request locally; renders markup as text and resets on remount', () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined })
  const network = vi.fn()
  vi.stubGlobal('fetch', network)
  const app = render(<App />)
  fireEvent.click(screen.getByRole('button', {name: 'Support portal'}))
  fireEvent.click(screen.getByRole('button', {name: 'Fill example'}))
  const payload = '<img src=x onerror=alert(1)>'
  fireEvent.change(screen.getByRole('textbox', {name: 'Request title'}), {target: {value: payload}})
  fireEvent.click(screen.getByRole('button', {name: 'Create request'}))
  expect(screen.getByText('Request created · NW-0001')).toBeDefined()
  expect(screen.getByText(payload)).toBeDefined()
  expect(document.querySelector('img')).toBeNull()
  fireEvent.click(screen.getByRole('button', {name: /^Service desk$/}))
  fireEvent.click(screen.getByRole('button', {name: 'NW-0001'}))
  fireEvent.click(screen.getByRole('button', {name: 'Take ownership'}))
  fireEvent.change(screen.getByRole('textbox', {name: 'Resolution note'}), {target: {value: 'Simulated repair'}})
  fireEvent.click(screen.getByRole('button', {name: 'Resolve request'}))
  expect(screen.getByText('Simulated repair')).toBeDefined()
  fireEvent.click(screen.getByRole('button', {name: 'Support portal'}))
  fireEvent.click(screen.getByRole('button', {name: 'NW-0001'}))
  expect(screen.getByText('Simulated repair')).toBeDefined()
  expect(screen.queryByRole('button', {name: 'Take ownership'})).toBeNull()
  expect(network).not.toHaveBeenCalled()
  app.unmount()
  render(<App />)
  fireEvent.click(screen.getByRole('button', {name: 'Support portal'}))
  expect(screen.getByText('No requests yet.')).toBeDefined()
})
