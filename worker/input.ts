import type { CoachRequest, InvestigateRequest, MatchRequest } from '../shared/api'
import { MAX_COACH_TURNS, MAX_TEXT_LENGTH, cleanText } from '../shared/flow'
import { isTopicId } from '../shared/topics'

type Json = Record<string, unknown>

export function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Student text: a string within the length limit, or null. */
export function text(value: unknown): string | null {
  return typeof value === 'string' && value.length <= MAX_TEXT_LENGTH ? cleanText(value) : null
}

export function readCoach(body: unknown): CoachRequest | null {
  if (!isObject(body) || !isTopicId(body.topicId)) return null
  if (body.missedFirst !== undefined && typeof body.missedFirst !== 'boolean') return null
  if (body.brokeOn !== 'twin' && body.brokeOn !== 'backup') return null
  const method = text(body.method)
  if (method === null || !Array.isArray(body.turns)) return null
  if (body.turns.length < 1 || body.turns.length > MAX_COACH_TURNS) return null
  const turns = []
  for (const turn of body.turns as unknown[]) {
    if (!isObject(turn)) return null
    const question = text(turn.question)
    const reply = text(turn.reply)
    if (question === null || reply === null) return null
    turns.push({ question, reply })
  }
  return { topicId: body.topicId, brokeOn: body.brokeOn, missedFirst: body.missedFirst === true, method, turns }
}

export function readMatch(body: unknown): MatchRequest | null {
  if (!isObject(body) || !isTopicId(body.topicId)) return null
  const method = text(body.method)
  return method === null ? null : { topicId: body.topicId, method }
}

export function readInvestigate(body: unknown): InvestigateRequest | null {
  const base = readMatch(body)
  if (!base || !isObject(body)) return null
  const { first, twin } = body
  if (typeof first !== 'number' || typeof twin !== 'number') return null
  if (Math.abs(first) > 1e9 || Math.abs(twin) > 1e9) return null
  return { ...base, first, twin }
}
