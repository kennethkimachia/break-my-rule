/** One small client for the OpenAI Responses API. */

const URL = 'https://api.openai.com/v1/responses'
const MODEL = 'gpt-6-luna'
const TIMEOUT_MS = 8000

export interface Ai {
  key: string | undefined
  /** Asked just before each call. False means the limits or the daily budget have run out. */
  allowed: () => Promise<boolean>
}

export interface Ask<T> {
  ai: Ai
  name: string
  instructions: string
  /** Sent as JSON. Anything a student typed belongs here, never in the instructions. */
  data: unknown
  schema: Record<string, unknown>
  effort: 'none' | 'low'
  maxTokens: number
  /** Checks the shape and content of a reply. Returns null to reject it. */
  accept: (value: unknown) => T | null
}

interface ResponseBody {
  status?: string
  output?: { type?: string; content?: { type?: string; text?: string }[] }[]
}

/**
 * Returns the model's checked reply, or null if anything at all goes wrong:
 * no key, no budget left, timeout, refusal, cut-off output or a reply that fails its check.
 * Callers then use their written fallback.
 */
export async function ask<T>(request: Ask<T>): Promise<T | null> {
  const { key, allowed } = request.ai
  if (!key) return null
  try {
    if (!(await allowed())) return null
    const response = await fetch(URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model: MODEL,
        store: false,
        reasoning: { effort: request.effort },
        max_output_tokens: request.maxTokens,
        input: [
          { role: 'system', content: request.instructions },
          { role: 'user', content: JSON.stringify(request.data) },
        ],
        text: { format: { type: 'json_schema', name: request.name, strict: true, schema: request.schema } },
      }),
    })
    if (!response.ok) {
      // The status alone is safe to log. Error bodies can repeat the input.
      console.error(`openai ${request.name}: status ${response.status}`)
      return null
    }
    return firstAccepted((await response.json()) as ResponseBody, request.accept)
  } catch (error) {
    console.error(`openai ${request.name}: ${error instanceof Error ? error.name : 'error'}`)
    return null
  }
}

/** The model sometimes returns more than one message, so take the first that passes. */
function firstAccepted<T>(body: ResponseBody, accept: (value: unknown) => T | null): T | null {
  if (body.status !== 'completed') return null
  for (const item of body.output ?? []) {
    if (item.type !== 'message') continue
    for (const part of item.content ?? []) {
      if (part.type !== 'output_text' || typeof part.text !== 'string') continue
      try {
        const accepted = accept(JSON.parse(part.text))
        if (accepted !== null) return accepted
      } catch {
        // Not JSON. Try the next part.
      }
    }
  }
  return null
}
