import type {
  CoachRequest,
  CoachResponse,
  InvestigateRequest,
  InvestigateResponse,
  MatchRequest,
  MatchResponse,
} from '../shared/api'

/** A little longer than the Worker's own limit, to allow for a slow connection. */
const TIMEOUT_MS = 10_000

/** Any failure returns null, and the screen carries on with its written fallback. */
async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T | null> {
  try {
    const limit = AbortSignal.timeout(TIMEOUT_MS)
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    })
    return response.ok ? ((await response.json()) as T) : null
  } catch {
    return null
  }
}

export const askCoach = (request: CoachRequest, signal: AbortSignal) =>
  post<CoachResponse>('/api/coach', request, signal)

export const askMatch = (request: MatchRequest) => post<MatchResponse>('/api/match', request)

export const askInvestigator = (request: InvestigateRequest) => post<InvestigateResponse>('/api/investigate', request)
