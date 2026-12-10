// Browser-only, deterministic fixtures. RFC 5737 addresses are documentation examples.
const fixtures = [
  { id: 1, address: '192.0.2.10', port: 443, configured: true },
  { id: 2, address: '192.0.2.20', port: 5432, configured: true },
  { id: 3, address: '198.51.100.5', port: 443, configured: true },
  { id: 4, address: '198.51.100.8', port: 22, configured: true },
  { id: 5, address: '203.0.113.12', port: 443, configured: true },
  { id: 6, address: '203.0.113.25', port: 443, configured: false },
]

function observations(id: number, now: number) {
  if (id === 5) return []
  const minute = Math.floor(now / 60000)
  const age = id === 4 ? 6 : id === 6 ? 1440 : 0
  return Array.from({ length: 96 }, (_, index) => {
    const sample = minute - age - index
    const available = !(id === 3 && index < 4) && (sample + id) % 17 !== 0
    return {
      id: sample * 10 + id,
      checked_at: new Date(sample * 60000).toISOString(),
      available,
      latency_ms: available ? 8 + ((sample * 13 + id * 19) % 47) : 2000,
    }
  })
}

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

export async function demoFetch(path: string, options?: RequestInit): Promise<Response> {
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
    return json(fixtures.filter(t => t.id > after).slice(0, limit)
      .map(t => ({ ...t, latest: observations(t.id, now)[0] ?? null })))
  }
  const match = /^\/api\/v1\/targets\/(\d+)\/(status|history)$/.exec(url.pathname)
  if (!match) return json({ detail: 'Not found' }, 404)
  const id = Number(match[1])
  if (!fixtures.some(t => t.id === id)) return json({ detail: 'Unknown target' }, 404)
  const history = observations(id, now)
  if (match[2] === 'status') return json(history[0] ?? null)
  const before = numberParam(url, 'before', Number.MAX_SAFE_INTEGER, 1, Number.MAX_SAFE_INTEGER)
  if (before === null) return json({ detail: 'Invalid cursor' }, 422)
  return json(history.filter(r => r.id < before).slice(0, limit))
}
