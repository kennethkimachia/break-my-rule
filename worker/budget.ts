/**
 * The daily limit on AI use. Cloudflare's rate limits are approximate and
 * separate in each location, so on their own they can't cap spending. This is
 * a single object that every AI call must ask first, wherever it comes from.
 */

/** The most each job can cost, in ten-thousandths of a dollar at gpt-6-luna's list price, rounded up. */
export const COST = { coach: 9, match: 3, investigate: 18 } as const

/** At most $1.00 a day in total, and $0.25 for one visitor, since a class or an office can share one address. */
export const DAILY_TOTAL = 10_000
export const DAILY_PER_VISITOR = 2500

interface Day {
  date: string
  /** Random and new each day, so yesterday's scrambled addresses mean nothing today. */
  salt: string
  spent: number
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Scrambles an address, so the address itself is never stored. */
async function scramble(salt: string, visitor: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt} ${visitor}`))
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export class AiBudget implements DurableObject {
  constructor(private readonly state: DurableObjectState) {}

  /** Only reachable from this Worker, never from the internet. */
  async fetch(request: Request): Promise<Response> {
    const { visitor, cost } = (await request.json()) as { visitor: string; cost: number }
    // One at a time, so two requests can't both take the last of the budget.
    const allowed = await this.state.blockConcurrencyWhile(() => this.spend(visitor, cost, Date.now()))
    return Response.json({ allowed })
  }

  /** Wipes everything at midnight UTC, even if nobody visits. */
  async alarm(): Promise<void> {
    await this.state.storage.deleteAll()
  }

  /** Counts the cost before the call is made. Says no, and counts nothing, if it would go over. */
  async spend(visitor: string, cost: number, now: number): Promise<boolean> {
    const { storage } = this.state
    const date = new Date(now).toISOString().slice(0, 10)
    let day = await storage.get<Day>('day')
    if (day?.date !== date) {
      await storage.deleteAll()
      await storage.setAlarm((Math.floor(now / DAY_MS) + 1) * DAY_MS)
      day = { date, salt: crypto.randomUUID(), spent: 0 }
    }
    const key = `visitor:${await scramble(day.salt, visitor)}`
    const used = (await storage.get<number>(key)) ?? 0
    if (day.spent + cost > DAILY_TOTAL || used + cost > DAILY_PER_VISITOR) return false
    await storage.put({ day: { ...day, spent: day.spent + cost }, [key]: used + cost })
    return true
  }
}
