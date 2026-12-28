# Break My Rule

A correct answer doesn't always mean a student understands. Wrong rules can produce right answers, so the gap stays hidden until the maths gets harder. Break My Rule tests the method behind the answer, shows students where a faulty rule fails, and helps them build one that works.

**Try it: https://break-my-rule.kimachiakenneth.workers.dev**

Built for ConstructEd 2026 by Kenneth Kimachia.

| The twin | The rule breaks | A rule we didn't list |
| --- | --- | --- |
| ![A second question about a spam filter, with different numbers](docs/twin.png) | ![The student's own words on a snapped ruler, above the question where the rule worked and the one where it broke](docs/rule-broke.png) | ![A formula suggested by AI, shown giving both of the student's answers](docs/unlisted-rule.png) |

**Contents:** [The problem](#the-problem) · [How it works](#how-it-works) · [The questions](#the-questions) · [AI proposes, code checks](#ai-proposes-code-checks) · [Code map](#code-map) · [Setup](#setup) · [Deploy](#deploy) · [API](#api) · [Tests](#tests) · [What testing changed](#what-testing-changed) · [Add a topic](#add-a-topic) · [Privacy and safety](#privacy-and-safety) · [Limits](#limits) · [How AI helped build this](#how-ai-helped-build-this)

## The problem

Two classes of 20 students average 60 and 80. What is the average for everyone? Averaging the averages gives 70, which is correct. Now make the classes 10 and 30. The same rule still gives 70, but the answer is 75.

A student who only sees the first question is marked right and keeps the wrong rule.

Researchers call this the [correct answer trap](https://arxiv.org/abs/2605.23925). In their data, about 2% of responses were right answers with flawed reasoning, and 71% of those came from just two questions. The choice of question can hide the misunderstanding.

AI struggles to spot it from a student's explanation. In [a related study](https://arxiv.org/abs/2606.23205), one model caught 84% of cases but raised about eight false alarms for each real one. So this app doesn't try to judge the explanation. It gives everyone a second question where the wrong rule fails.

## How it works

1. The student answers a question where a common wrong rule happens to work.
2. They say how they got it, in one line and in their own words.
3. They get the twin: a near-identical question where the wrong rule fails.
4. If the rule breaks, they see their own words beside both results, work out why, and try a final question. If it holds, they go straight to the final question.
5. Then they can practise with new numbers for as long as they like.

No wrong answer ends a topic. Each one leads to worked steps or another question. A student who misses the first question gets another try, then sees how it works, then goes on to the twin.

```mermaid
flowchart TD
  A["First question"] -->|correct| C["How did you get that?"]
  A -->|wrong| R["One more try"]
  R -->|correct| C
  R -->|wrong, or Show me how| B["How it works"]
  C --> D["The twin"]
  B --> D
  D -->|correct| E["The method held up"]
  D -->|matches the wrong rule| F["Is that what you did?"]
  D -->|anything else| S["Worked steps, if they missed the first question"]
  S --> G["Second twin"]
  F -->|yes| H["Where the rule breaks"]
  F -->|no or not sure| I["What calculation did you do?"]
  I --> G
  G -->|matches the wrong rule| H
  G -->|anything else| J["Explanation"]
  E --> K["Final question"]
  H --> K
  J --> K
  K --> L["Summary, with worked steps if the last answer was wrong"]
  L -->|Try another one| P["Practice question"]
  P --> Q["Result, with worked steps if it was wrong"]
  Q -->|Try another one| P
  Q -->|Finish| L
```

After a miss on the first question and a twin answer that fits no rule, the second twin leads to the final question whatever the result, with worked steps first if it was wrong.

Everyone gets the twin, and nothing before it hints at whether their method is sound. A weak explanation is never marked down.

## The questions

Each cell shows the correct answer, then the wrong rule's answer. They match on the first question and differ on every other one.

| Topic | Level | Wrong rule | First | Twin | Second twin | Final |
| --- | --- | --- | --- | --- | --- | --- |
| Averages | Ages 13–14 | Average the averages | 70 / 70 | 75 / 70 | 60 / 70 | 80 / 70 |
| Powers | Ages 14–16 | Multiply the powers | 16 / 16 | 32 / 64 | 243 / 729 | 128 / 4096 |
| Average speed | Ages 14–16 | Average the speeds | 50 / 50 | 48 / 50 | 30 / 40 | 40 / 45 |
| Counting with "or" | Ages 16–18 | Add the two counts | 2 / 2 | 4 / 5 | 5 / 7 | 5 / 6 |
| Area under a line | College | Area is just the integral | 8 / 8 | 4 / 0 | 8 / 0 | 5 / 4 |
| The spam filter | College | The filter's accuracy is the answer | 90 / 90 | 50 / 90 | 50 / 80 | 75 / 90 |

The app works out both numbers from each question's inputs. They are not stored.

### Practice questions

After the final question, the app makes new questions from the same rules. It keeps one only if the correct answer is tidy (a whole number, or one decimal place for areas), the correct and wrong rules disagree, and it isn't one of the four questions above. A question doesn't come up twice for the same student, even if they do the topic again, unless they clear their progress.

There are between 56 and 905 practice questions, depending on the topic.

## AI proposes, code checks

AI never marks an answer, never decides whether a student understands, and never changes which screen comes next, except to choose between another coaching question and the written explanation.

| Job | What AI does | What code does |
| --- | --- | --- |
| Coach | Asks a short follow-up question about why the rule broke | Supplies the correct solution, limits it to three questions in total, rejects replies that break the rules |
| Explanation matcher | Labels the student's method `correct_rule`, `wrong_rule`, `other` or `unclear` | Uses the label only to pick between sentences written in advance |
| Rule investigator | Proposes formulas when the answers fit no known rule | Parses each one with a small safe parser and keeps it only if it gives both of the student's answers |

Model: `gpt-6-luna` through the OpenAI Responses API with structured outputs. Every call has an 8-second limit and a written fallback, so the app works fully without a key.

## Code map

| Path | What it holds |
| --- | --- |
| `shared/topics.ts` | The questions, with a correct and a wrong rule for each topic. Answers are computed, not stored |
| `shared/answers.ts` | Reads what a student typed (`75`, `75.0`, `75%`) and classifies it |
| `shared/flow.ts` | The whole student flow as a pure state machine |
| `shared/story.ts` | The summary's description of what happened |
| `shared/formula.ts` | The formula parser. No `eval` or `Function` |
| `shared/api.ts` | The messages the browser and the Worker send each other |
| `worker/` | The Hono API on Cloudflare Workers, with one file for each AI job |
| `worker/guard.ts`, `worker/budget.ts` | Who may use the AI routes, and the daily AI budget |
| `src/` | The React app, with shadcn components. KaTeX runs at build time for the fixed questions. Only practice questions download it |
| `src/followups.ts` | The only place the explanation matcher's label is used |
| `tests/` | Vitest tests |
| `scripts/` | The all-in-one check and the live browser check |

## Setup

Needs Node 22.19 or later (22 or 24 recommended).

```bash
npm install
npm run build
npm run dev:worker   # the whole app at http://localhost:8787
```

To work on the screens with live reload, also run `npm run dev` in a second terminal.

AI is optional. To turn it on locally, create a file called `.dev.vars` containing `OPENAI_API_KEY=your-key`, then restart the Worker. Git ignores this file. Never commit it.

## Deploy

One Cloudflare Worker serves both the app and the API. The settings are in `wrangler.jsonc`.

```bash
npx wrangler login                       # once
npm run deploy                           # runs every check first, then deploys
npx wrangler secret put OPENAI_API_KEY   # optional, turns on AI
npm run live-check -- https://your-worker.workers.dev
```

For a few seconds after a deploy, some requests can still reach the old version. If a page looks broken, reload it.

## API

The AI routes take JSON by `POST` and turn away browser requests from other websites. If AI is off, slow, over its limits or gives a bad reply, they return `{ "source": "fallback" }` and the app uses its written text.

| Route | Sends | Returns |
| --- | --- | --- |
| `/api/coach` | Topic, which twin broke, the student's method, and the questions and replies so far | `move` (`ask` or `show_rule`) and `message` |
| `/api/match` | Topic and the student's method | `label` |
| `/api/investigate` | Topic, method, and the answers to the first question and the twin | `formula` |
| `/api/health` (`GET`) | Nothing | `ok`, and `ai`, which is true when a key is set |

Errors: `400` for bad input, `403` for requests from another site, `413` for more than 8 KB, `415` for anything but JSON, `429` for too many requests.

## Tests

```bash
npm run check        # type-checks, tests and build, at the same time
npm run live-check   # walks nine student paths through the live site in Chrome
npm run live-check -- http://localhost:8787 --ai   # local site, plus the AI rule investigator
```

The tests check every answer against the question table, and that both rules agree on each first question and disagree on every twin, backup and final. They check every practice question for each topic against the rules above, and at least 200 per topic in the random order students meet them. They also check that no wrong answer leaves a student without a next question, that a refresh at any step keeps their place, and that progress saved by an older version doesn't crash the app. The rest cover every branch of the flow, the formula parser, and the API with AI replies that are missing, slow, malformed or against the rules. The security tests cover requests from other sites, dodging the limits, and overspending the budget.

## What testing changed

I'm a student, and I tested the idea and the live site myself. Two things changed as a result:

- **The method list went.** The first design asked students to pick their method from a list. The list told me how the question should be solved, so students now use their own words.
- **Wrong answers stopped being a dead end.** The first version showed the answer and suggested another topic. Now a wrong answer leads to worked steps, then new questions.

## Add a topic

1. In `shared/topics.ts`, add an id to `TOPIC_IDS` and describe the topic with `defineTopic`. Give it inputs for all four questions, a `correct` function, a `wrong` function and the wording. For practice, add `candidates` (sensible inputs to choose from), `identity` (the same for two questions that are really one) and `decimals` (how many places a tidy answer may have).
2. Add it to `TOPICS` in the same file.
3. Add its expected answers to the table in `tests/topics.test.ts`, its decimal places to `tests/practice.test.ts`, and a file for it in `tests/screens/`.
4. Run `npm run check`. It fails if the rules differ on the first question or agree on any other, or if there are fewer than 50 practice questions.

To let the rule investigator work on it, fill in `names` and `named` with the question's inputs. Leave them empty to switch it off.

## Privacy and safety

- No accounts or analytics. Progress stays in the browser.
- The student's method, replies and, for the investigator, their answers are sent to OpenAI with `store: false`. The app does not store or log them. Every box for a written answer asks students not to type personal details.
- Student text is length-limited, sent to the model as data, and never rendered as HTML.
- The browser sends only ids, the student's own input and the coach's earlier questions, all treated as untrusted. The Worker looks up questions and solutions itself.
- AI routes are rate-limited per visitor and overall. An IPv6 block counts as one visitor.
- AI has a daily budget of about $1.00 in total and $0.25 per visitor, reset at midnight UTC. Each call is counted at the most it could cost, and checked before it is made, and the app uses its written text once it runs out. To count visitors, the app stores a scrambled form of each address, which can't be linked from one day to the next, and wipes it at reset.
- A strict content security policy blocks scripts from anywhere else, and no other site can put the app in a frame.

## Limits

- Each topic looks for one common wrong rule. The investigator covers averages, powers, speed and spam only.
- Three or four questions check a method. They don't measure what a student knows.
- A formula can match both answers by coincidence, so it is only offered as a possibility.
- A script can pretend to be the app's own page, so the limits and the daily budget are what protect the bill. Someone with many addresses could still use up a day's AI budget, which leaves students with the written text until midnight UTC. Keep a spending limit on the OpenAI project as well.
- A flood of requests to `/api/` still counts as Worker requests, even when they are turned away. Cloudflare can cap that with an account spending limit, and `wrangler.jsonc` caps the CPU time of each request (Workers Paid only, so remove `limits` on the free plan).
- English only.

## How AI helped build this

I used AI tools to help with research, planning, coding and drafting. This is separate from the AI inside the app, described in [AI proposes, code checks](#ai-proposes-code-checks).
