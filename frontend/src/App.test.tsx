import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { App } from './App'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('checks both probes independently and recovers on retry', async () => {
  const fetcher = vi.fn()
    .mockResolvedValueOnce(Response.json({status: 'alive'}))
    .mockResolvedValueOnce(new Response(null, {status: 503}))
    .mockResolvedValueOnce(Response.json({status: 'alive'}))
    .mockResolvedValueOnce(Response.json({status: 'ready'}))
  vi.stubGlobal('fetch', fetcher)
  render(<App />)
  expect(screen.getAllByText('Checking')).toHaveLength(2)
  expect(await screen.findByText('Healthy')).toBeDefined()
  expect(await screen.findByText('Unavailable')).toBeDefined()
  expect(fetcher.mock.calls.map(call => call[0])).toEqual(['/api/v1/health/live', '/api/v1/health/ready'])
  fireEvent.click(screen.getByRole('button', {name: 'Check again'}))
  expect(await screen.findAllByText('Healthy')).toHaveLength(2)
})

it('handles malformed responses and network failures', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({}))
    .mockRejectedValueOnce(new TypeError('offline')))
  render(<App />)
  expect(await screen.findAllByText('Unavailable')).toHaveLength(2)
})
