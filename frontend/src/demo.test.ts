import { expect, it } from 'vitest'
import { demoFetch } from './demo'
import { assets, employees, affected, assetState, observations } from './lab'

it('serves synthetic targets and paginated history without a backend', async () => {
  const targets = await (await demoFetch('/api/v1/targets')).json()
  expect(targets).toHaveLength(50)
  expect((await (await demoFetch('/api/v1/targets?limit=100&after=50')).json())).toHaveLength(30)
  expect(targets[4].latest.available).toBe(true)
  const first = await (await demoFetch('/api/v1/targets/1/history?limit=2')).json()
  const second = await (await demoFetch('/api/v1/targets/1/history?limit=2&before=' + first[1].id)).json()
  expect(second[0].id).toBeLessThan(first[1].id)
  expect((await demoFetch('/api/v1/targets/3/status')).status).toBe(200)
})

it('rejects writes, external destinations and invalid requests', async () => {
  expect((await demoFetch('/api/v1/targets', { method: 'POST' })).status).toBe(405)
  expect((await demoFetch('https://example.com/api/v1/targets')).status).toBe(404)
  expect((await demoFetch('/api/v1/targets?limit=101')).status).toBe(422)
  expect((await demoFetch('/api/v1/targets/99/status')).status).toBe(404)
})

it('uses unique documentation-only assets and consistent simulated failures', async () => {
  expect(assets).toHaveLength(80)
  expect(employees).toHaveLength(50)
  expect(new Set(assets.map(asset => asset.address)).size).toBe(80)
  expect(assets.every(asset => /^192\.0\.2\.\d+$/.test(asset.address))).toBe(true)
  expect(assets.filter(asset => affected('switch', asset.id))).toHaveLength(13)
  const offline = await (await demoFetch('/api/v1/targets?limit=100', undefined, 'internet')).json()
  expect(offline.every((item: {latest: {available: boolean}}) => !item.latest.available)).toBe(true)
  expect(assetState('latency', 1)).toBe('Degraded')
  expect(observations(1, Date.now(), 'normal')[0]?.available).toBe(true)
  expect((await (await demoFetch('/api/v1/targets/1/status', undefined, 'printer')).json()).available).toBe(false)
})
