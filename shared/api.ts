import type { MatchLabel } from './flow'
import type { TopicId } from './topics'

/** What the browser and the Worker send each other. The browser only sends ids and the student's own words and answers. */

export interface CoachRequest {
  topicId: TopicId
  brokeOn: 'twin' | 'backup'
  /** The student got the first question wrong, so the rule never worked for them there. */
  missedFirst?: boolean
  method: string
  turns: { question: string; reply: string }[]
}

/** `move` says whether the coach has another question or it is time to show the rule. */
export type CoachResponse = { source: 'ai'; move: 'ask' | 'show_rule'; message: string } | { source: 'fallback' }

export interface MatchRequest {
  topicId: TopicId
  method: string
}

export type MatchResponse = { source: 'ai'; label: MatchLabel } | { source: 'fallback' }

export interface InvestigateRequest {
  topicId: TopicId
  method: string
  /** The student's answers. The Worker checks that no known rule explains them. */
  first: number
  twin: number
}

export type InvestigateResponse = { source: 'ai'; formula: string } | { source: 'fallback' }
