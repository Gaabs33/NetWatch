import { expect, it } from 'vitest'
import { demoFetch } from './demo'

it('serves synthetic targets and paginated history without a backend', async () => {
  const targets = await (await demoFetch('/api/v1/targets')).json()
  expect(targets).toHaveLength(6)
  expect(targets[4].latest).toBeNull()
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
