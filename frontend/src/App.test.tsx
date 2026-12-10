import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { App } from './App'

beforeEach(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
})

afterEach(() => { cleanup(); vi.unstubAllGlobals(); document.documentElement.lang = 'en' })

it('checks both probes independently and recovers on retry', async () => {
  let readinessCalls = 0
  const fetcher = vi.fn(async (url: string) => {
    if (url.endsWith('/live')) return Response.json({status: 'alive'})
    if (url.endsWith('/ready')) return readinessCalls++ === 0
      ? new Response(null, {status: 503}) : Response.json({status: 'ready'})
    return Response.json([])
  })
  vi.stubGlobal('fetch', fetcher)
  render(<App />)
  fireEvent.click(screen.getByRole('button', {name: 'System health'}))
  expect(screen.getAllByText('Checking')).toHaveLength(2)
  expect(await screen.findByText('Healthy')).toBeDefined()
  expect(await screen.findByText('Unavailable')).toBeDefined()
  expect(fetcher.mock.calls.map(call => call[0]).filter(url => url.includes('/health/'))).toEqual(['/api/v1/health/live', '/api/v1/health/ready'])
  fireEvent.click(screen.getByRole('button', {name: 'Check again'}))
  expect(await screen.findAllByText('Healthy')).toHaveLength(2)
})

it('handles malformed responses and network failures', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/live')) return Response.json({})
    if (url.endsWith('/ready')) throw new TypeError('offline')
    return Response.json([])
  }))
  render(<App />)
  fireEvent.click(screen.getByRole('button', {name: 'System health'}))
  expect(await screen.findAllByText('Unavailable')).toHaveLength(2)
})


it('shows a monitored endpoint and its history', async () => {
  const latest = {id: 1, checked_at: new Date().toISOString(), available: true, latency_ms: 12}
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/live')) return Response.json({status: 'alive'})
    if (url.endsWith('/ready')) return Response.json({status: 'ready'})
    if (url.includes('/history')) return Response.json([latest])
    return Response.json([{id: 1, address: '10.0.0.1', port: 443, configured: true, latest}])
  }))
  render(<App />)
  fireEvent.click(await screen.findByRole('button', {name: '10.0.0.1:443'}))
  expect(await screen.findByText('100% successful checks on this page')).toBeDefined()
  expect(screen.getByText('Success')).toBeDefined()
})

it('rejects malformed target payloads', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/live')) return Response.json({status: 'alive'})
    if (url.endsWith('/ready')) return Response.json({status: 'ready'})
    return Response.json([{id: 1, address: '10.0.0.1', port: 443, configured: true}])
  }))
  render(<App />)
  await screen.findByRole('alert')
  expect(screen.getByText('Could not load targets. Use Check again to retry.')).toBeDefined()
})


it('distinguishes stale, failed, pending and inactive endpoints', async () => {
  const fresh = {id: 1, checked_at: new Date().toISOString(), available: false, latency_ms: 2000}
  const stale = {...fresh, id: 2, available: true, checked_at: new Date(Date.now() - 240000).toISOString()}
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/live')) return Response.json({status: 'alive'})
    if (url.endsWith('/ready')) return Response.json({status: 'ready'})
    return Response.json([
      {id: 1, address: '10.0.0.1', port: 443, configured: true, latest: fresh},
      {id: 2, address: '10.0.0.2', port: 443, configured: true, latest: stale},
      {id: 3, address: '10.0.0.3', port: 443, configured: true, latest: null},
      {id: 4, address: '10.0.0.4', port: 443, configured: false, latest: fresh},
    ])
  }))
  render(<App />)
  expect(await screen.findByText('Attention: a configured endpoint is down or has stale observations.')).toBeDefined()
  fireEvent.click(screen.getByRole('button', {name: 'Devices', exact: true}))
  for (const label of ['Down', 'Stale', 'Pending', 'Inactive']) {
    expect(screen.getAllByText(label).length).toBeGreaterThanOrEqual(1)
  }
  fireEvent.change(screen.getByRole('textbox', {name: 'Search endpoints'}), {target: {value: '10.0.0.2'}})
  expect(screen.getByRole('button', {name: '10.0.0.2:443'})).toBeDefined()
  expect(screen.queryByRole('button', {name: '10.0.0.1:443'})).toBeNull()
})


it('switches language, translates history and remembers the choice', async () => {
  const latest = {id: 1, checked_at: new Date().toISOString(), available: true, latency_ms: 12.5}
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/live')) return Response.json({status: 'alive'})
    if (url.endsWith('/ready')) return Response.json({status: 'ready'})
    if (url.includes('/history')) return Response.json([latest])
    return Response.json([{id: 1, address: '10.0.0.1', port: 443, configured: true, latest}])
  }))
  const view = render(<App />)
  fireEvent.change(screen.getByRole('combobox', {name: 'Language'}), {target: {value: 'pt-BR'}})
  expect(screen.getByRole('heading', {name: 'Visão geral'})).toBeDefined()
  expect(document.documentElement.lang).toBe('pt-BR')
  fireEvent.click(await screen.findByRole('button', {name: '10.0.0.1:443'}))
  expect(await screen.findByText('100% de verificações bem-sucedidas nesta página')).toBeDefined()
  expect(screen.getByText('Sucesso')).toBeDefined()
  expect(screen.getByText('12,5 ms')).toBeDefined()
  view.unmount()
  render(<App />)
  expect(screen.getByRole('heading', {name: 'Visão geral'})).toBeDefined()
  fireEvent.change(screen.getByRole('combobox', {name: 'Idioma'}), {target: {value: 'en'}})
  expect(screen.getByRole('heading', {name: 'Overview'})).toBeDefined()
})
