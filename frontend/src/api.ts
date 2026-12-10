import { demoFetch } from './demo'

export const DEMO = import.meta.env.VITE_NETWATCH_DEMO === 'true'

export function apiFetch(path: string, options?: RequestInit): Promise<Response> {
  return DEMO ? demoFetch(path, options) : fetch(path, options)
}
