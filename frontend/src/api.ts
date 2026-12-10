import { demoFetch } from './demo'
import type { Scenario } from './lab'

export const DEMO = import.meta.env.VITE_NETWATCH_DEMO === 'true'

export function apiFetch(path: string, options?: RequestInit, scenario?: Scenario): Promise<Response> {
  return DEMO ? demoFetch(path, options, scenario) : fetch(path, options)
}
