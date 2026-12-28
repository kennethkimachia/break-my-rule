# Break My Rule

**A right answer can come from a wrong rule. This app finds out by asking a second question.**

Live: https://break-my-rule.kimachiakenneth.workers.dev

Built for ConstructEd 2026 by Kenneth Kimachia.

## The problem

Two classes of 20 students average 60 and 80. What is the average for everyone? Averaging the averages gives 70, which is correct. Now make the classes 10 and 30. The same rule still gives 70, but the answer is 75.

A student who only sees the first question is marked right and keeps the wrong rule.

## How it works

1. The student answers a question where a common wrong rule happens to work.
2. They say how they got it, in one line and in their own words.
3. They get the twin: a near-identical question where the wrong rule fails.
4. If the rule breaks, they see their own words beside both results, work out why, and try a final question. If it holds, they go straight to the final question.

There are six topics, from age 13 to college: averages, powers, average speed, counting with "or", area under a line, and a spam filter.

## AI proposes, code checks

AI never marks an answer, never decides whether a student understands, and never changes which screen comes next, except to choose between another coaching question and the written explanation.

| Job | What AI does | What code does |
| --- | --- | --- |
| Coach | Asks a short follow-up question about why the rule broke | Supplies the correct solution, limits it to three questions in total, rejects replies that break the rules |
| Explanation matcher | Labels the student's method `correct_rule`, `wrong_rule`, `other` or `unclear` | Uses the label only to pick between sentences written in advance |
| Rule investigator | Proposes formulas when the answers fit no known rule | Parses each one with a small safe parser and keeps it only if it gives both of the student's answers |

Model: `gpt-6-luna` through the OpenAI Responses API with structured outputs. Every call has an 8-second limit and a written fallback, so the app works fully without a key.

AI tools are used to help work out which rule a student may have used.

## Code map

| Path | What it holds |
| --- | --- |
| `shared/topics.ts` | The questions, with a correct and a wrong rule for each topic. Answers are computed, not stored |
| `shared/answers.ts` | Reads what a student typed (`75`, `75.0`, `75%`) and classifies it |
| `shared/flow.ts` | The whole student flow as a pure state machine |
| `shared/formula.ts` | The formula parser. No `eval` or `Function` |
| `worker/` | The Hono API on Cloudflare Workers |
| `src/` | The React app, with shadcn components. KaTeX runs at build time, so students don't download it |

## Setup

Needs Node 22 or later.

```bash
npm install
npm run build
npm run dev:worker   # the whole app at http://localhost:8787
```

To work on the screens with live reload, also run `npm run dev` in a second terminal.

AI is optional. To turn it on locally, create `.dev.vars` (ignored by git) containing `OPENAI_API_KEY=your-key`. For a deployed Worker:

```bash
npx wrangler secret put OPENAI_API_KEY
npm run deploy
```

## Tests

```bash
npm run check        # type-checks, tests and build, at the same time
npm run live-check   # walks three student paths through the live site in Chrome
npm run live-check -- http://localhost:8787 --ai   # local site, plus the AI rule investigator
```

The tests check every answer against the question table, and that both rules agree on each first question and disagree on every twin, backup and final. They also cover every branch of the flow, the formula parser, and the API with AI replies that are missing, slow, malformed or against the rules.

## Privacy and safety

- No accounts, database or analytics. Progress stays in the browser.
- The student's method, replies and, for the investigator, their answers are sent to OpenAI with `store: false`. The app does not store or log them. Every text box asks students not to type personal details.
- Student text is length-limited, sent to the model as data, and never rendered as HTML.
- The browser sends only ids and the student's own input. The Worker looks up questions and solutions itself.
- AI routes are rate-limited per visitor and overall.

## Limits

- Each topic looks for one common wrong rule. The investigator covers averages, powers, speed and spam only.
- Three or four questions check a method. They don't measure what a student knows.
- A formula can match both answers by coincidence, so it is only offered as a possibility.
- Cloudflare's rate limits are approximate. A spending limit on the OpenAI project is the real cost cap.
- It has not been tested with students yet. English only.
