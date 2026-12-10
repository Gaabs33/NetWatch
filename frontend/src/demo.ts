import { assets, observations, type Scenario } from './lab'

function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
}

function numberParam(url: URL, key: string, fallback: number, min: number, max: number) {
  const raw = url.searchParams.get(key)
  if (raw === null) return fallback
  if (!/^\d+$/.test(raw)) return null
  const value = Number(raw)
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : null
}

export async function demoFetch(path: string, options?: RequestInit, scenario: Scenario = 'normal'): Promise<Response> {
  if (options?.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  if ((options?.method ?? 'GET').toUpperCase() !== 'GET') return json({ detail: 'Read-only demo' }, 405)
  const url = new URL(path, 'https://demo.invalid')
  if (url.origin !== 'https://demo.invalid') return json({ detail: 'Not found' }, 404)
  const now = Date.now()
  if (url.pathname === '/api/v1/health/live') return json({ status: 'alive' })
  if (url.pathname === '/api/v1/health/ready') return json({ status: 'ready' })
  const limit = numberParam(url, 'limit', 50, 1, 100)
  if (limit === null) return json({ detail: 'Invalid page size' }, 422)
  if (url.pathname === '/api/v1/targets') {
    const after = numberParam(url, 'after', 0, 0, 2147483647)
    if (after === null) return json({ detail: 'Invalid cursor' }, 422)
    return json(assets.filter(t => t.id > after).slice(0, limit)
      .map(t => ({ id: t.id, address: t.address, port: t.port, configured: t.configured, latest: observations(t.id, now, scenario)[0] ?? null })))
  }
  const match = /^\/api\/v1\/targets\/(\d+)\/(status|history)$/.exec(url.pathname)
  if (!match) return json({ detail: 'Not found' }, 404)
  const id = Number(match[1])
  if (!assets.some(t => t.id === id)) return json({ detail: 'Unknown target' }, 404)
  const history = observations(id, now, scenario)
  if (match[2] === 'status') return json(history[0] ?? null)
  const before = numberParam(url, 'before', Number.MAX_SAFE_INTEGER, 1, Number.MAX_SAFE_INTEGER)
  if (before === null) return json({ detail: 'Invalid cursor' }, 422)
  return json(history.filter(r => r.id < before).slice(0, limit))
}
