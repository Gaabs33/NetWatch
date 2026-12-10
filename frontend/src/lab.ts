// The lab is a pure model. Addresses are reserved for documentation (RFC 5737).
export const departments = ['Finance', 'Sales', 'Logistics', 'Operations', 'Human resources'] as const
export const scenarios = ['normal', 'printer', 'switch', 'server', 'internet', 'latency'] as const
export type Scenario = typeof scenarios[number]
const codes = ['FIN', 'SAL', 'LOG', 'OPS', 'HR'] as const
const kinds = ['Printer', 'Switch', 'Server', 'Router', 'Computer'] as const
export const assets = departments.flatMap((department, group) => Array.from({length: 16}, (_, index) => {
  const id = group * 16 + index + 1
  const kind = kinds[Math.min(index, 4)]!
  const code = ['PRN', 'SW', 'SRV', 'RTR', 'PC'][Math.min(index, 4)]!
  return { id, department, kind, name: code + '-' + codes[group] + '-' + String(index < 4 ? 1 : index - 3).padStart(2, '0'),
    address: '192.0.2.' + id, port: [9100, 443, 443, 443, 3389][Math.min(index, 4)]!, configured: true }
}))
export const employees = departments.flatMap((department, group) => Array.from({length: 10}, (_, index) =>
  ({ id: group * 10 + index + 1, department, name: 'EMP-' + String(group * 10 + index + 1).padStart(3, '0') })))
export const scenarioLabels = {
  normal: 'Normal operation', printer: 'Printer outage', switch: 'Switch outage',
  server: 'Server outage', internet: 'Internet outage', latency: 'High latency',
} as const
export function isScenario(value: string): value is Scenario {
  return scenarios.some(scenario => scenario === value)
}
export function affected(scenario: Scenario, id: number) {
  if (scenario === 'printer') return id === 1
  if (scenario === 'switch') return id === 2 || (id >= 5 && id <= 16)
  if (scenario === 'server') return id === 3
  if (scenario === 'internet') return id >= 1 && id <= 80
  if (scenario === 'latency') return id >= 1 && id <= 16
  return false
}
export function assetState(scenario: Scenario, id: number) {
  return affected(scenario, id) ? scenario === 'latency' ? 'Degraded' : 'Down' : 'Up'
}
export function observations(id: number, now: number, scenario: Scenario = 'normal') {
  const minute = Math.floor(now / 60000)
  return Array.from({length: 96}, (_, index) => {
    const sample = minute - index
    const state = index < 4 ? assetState(scenario, id) : 'Up'
    return { id: sample * 100 + id, checked_at: new Date(sample * 60000).toISOString(),
      available: state !== 'Down', latency_ms: state === 'Down' ? 2000 : state === 'Degraded' ? 300 + id % 40 : 8 + (sample * 13 + id * 19) % 47 }
  })
}
