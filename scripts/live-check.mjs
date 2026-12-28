// Goes through the main student paths in a real browser, at phone size.
//   node scripts/live-check.mjs [url] [folder for screenshots] [--ai]
// Needs Google Chrome. Set CHROME_PATH if it is not in the usual place.
import puppeteer from 'puppeteer-core'

const [first, second] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const url = first ?? 'https://break-my-rule.kimachiakenneth.workers.dev'
const shots = second
// Right after a deploy, some requests still reach the old version. Wait for it to settle.
for (let good = 0, tries = 0; good < 5 && tries < 40; tries++) {
  const html = await (await fetch(url)).text()
  const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
  const found = await Promise.all(files.map((f) => fetch(url + f, { method: 'HEAD' })))
  good = found.every((r) => r.ok && !r.headers.get('content-type')?.includes('html')) ? good + 1 : 0
  await new Promise((r) => setTimeout(r, 300))
}

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-first-run'],
})

/** Works out a generated averages question from its wording, separately from the app's own engine. */
const averagesAnswer = (page) => {
  const [countA, averageA, countB, averageB] = page
    .match(/has (\d+) students, and their average mark is (\d+).*?has (\d+) students, and their average mark is (\d+)/s)
    .slice(1)
    .map(Number)
  return String((countA * averageA + countB * averageB) / (countA + countB))
}

/** The same for powers, read from the plain-text copy KaTeX keeps for screen readers. */
const powersAnswer = (page, tex) => {
  const [base, a, b] = tex
    .match(/^(\d+)\^\{(\d+)\} \\times \d+\^\{(\d+)\}$/)
    .slice(1)
    .map(Number)
  return String(base ** (a + b))
}

/**
 * Each step is [what to type or null, which button to press, text the next screen must show], or 'refresh'.
 * What to type can be a function of the page's text, for questions with new numbers.
 */
const paths = {
  'method held up': [
    [null, 'Averages', 'Start with this one'],
    ['70', 'Check', 'How did you get that?'],
    ['added up all the marks then divided by the people', 'Next', 'Now try its twin'],
    ['75', 'Check', 'Your method held up'],
    [null, 'Try one last question', 'One last question'],
    ['80', 'Check', 'Your method held up every time'],
  ],
  'rule broke': [
    [null, 'The spam filter', 'Start with this one'],
    ['90%', 'Check', 'How did you get that?'],
    ['the filter is right 90% of the time', 'Next', 'Now try its twin'],
    ['90', 'Check', 'Is that what you did?'],
    [null, 'Yes', 'This rule broke here'],
    ['there are way more real emails', 'Send', null],
    [null, 'Show me why', 'A rule that holds'],
    [null, 'Try it on one last question', 'One last question'],
    ['75', 'Check', 'One rule broke. The new one held up.'],
  ],
  'unknown answer': [
    [null, 'Averages', 'Start with this one'],
    ['70', 'Check', 'How did you get that?'],
    ['', 'Next', 'What did you do first with the numbers?'],
    ['idk', 'Next', 'Now try its twin'],
    ['73.33', 'Check', 'Let’s check with another one'],
    ['61', 'Check', 'Here is how this one works'],
    [null, 'Try it on one last question', 'One last question'],
    ['80', 'Check', 'You finished with a method that held up'],
  ],
  'could not explain': [
    [null, 'Averages', 'Start with this one'],
    ['70', 'Check', 'How did you get that?'],
    [null, 'I’m not sure how to explain it', 'What did you do first with the numbers?'],
    [null, 'I’m not sure how to explain it', 'Now try its twin'],
    ['70', 'Check', 'Is that what you did?'],
    [null, 'Yes', 'This rule broke here'],
  ],
  'missed first, method held': [
    [null, 'Averages', 'Start with this one'],
    ['12', 'Check', 'Check your working and try once more.'],
    ['13', 'Check', 'How it works'],
    [null, 'Now try it with new numbers', 'Same idea, new numbers'],
    ['75', 'Check', 'That method held up with new numbers'],
    'refresh',
    [null, 'Try one last question', 'One last question'],
    ['80', 'Check', 'You missed the first one, then your method held up on two new questions.'],
  ],
  'missed first, rule broke': [
    [null, 'The spam filter', 'Start with this one'],
    ['12', 'Check', 'Check your working and try once more.'],
    'refresh',
    [null, 'Show me how', 'What if fewer were?'],
    'refresh',
    [null, 'Now try it with new numbers', 'Same idea, new numbers'],
    ['90', 'Check', 'Is that what you did?'],
    [null, 'Yes', 'This rule would give the right answer here, but only by luck'],
    'refresh',
    [null, 'Show me why', 'A rule that holds'],
    [null, 'Try it on one last question', 'One last question'],
    ['75', 'Check', 'You missed the first one. A common rule broke on new numbers'],
  ],
  'missed first, unknown answer': [
    [null, 'Area under a line', 'Start with this one'],
    ['12', 'Check', 'Check your working and try once more.'],
    ['8', 'Check', 'How did you get that?'],
    [null, 'Break My Rule', 'Pick a topic'],
    [null, 'Powers', 'Start with this one'],
    ['12', 'Check', 'Check your working and try once more.'],
    ['13', 'Check', 'How it works'],
    [null, 'Now try it with new numbers', 'Same idea, new numbers'],
    ['31', 'Check', 'Step by step'],
    [null, 'Try another one', 'Let’s check with another one'],
    'refresh',
    ['242', 'Check', 'Here is how this one works'],
    [null, 'Try it on one last question', 'One last question'],
    ['128', 'Check', 'You missed the first one. The next two didn’t work out, then you got the last one.'],
  ],
  'missed last, practice': [
    [null, 'Averages', 'Start with this one'],
    ['70', 'Check', 'How did you get that?'],
    ['added up all the marks then divided by the people', 'Next', 'Now try its twin'],
    ['75', 'Check', 'Your method held up'],
    [null, 'Try one last question', 'One last question'],
    ['70', 'Check', 'How the last one works'],
    'refresh',
    [null, 'Try another one', 'Practice with new numbers'],
    'refresh',
    ['98765', 'Check', 'Step by step'],
    'refresh',
    [null, 'Try another one', 'Practice with new numbers'],
    [averagesAnswer, 'Check', 'That one is correct'],
    [null, 'Finish', 'You then tried 2 practice questions and got 1 right.'],
  ],
  'optional practice': [
    [null, 'Powers', 'Start with this one'],
    ['16', 'Check', 'How did you get that?'],
    ['wrote out all the twos', 'Next', 'Now try its twin'],
    ['32', 'Check', 'Your method held up'],
    [null, 'Try one last question', 'One last question'],
    ['128', 'Check', 'Want more practice?'],
    [null, 'Try another one', 'Practice with new numbers'],
    [powersAnswer, 'Check', 'That one is correct'],
    [null, 'Try another one', 'Practice with new numbers'],
    [null, 'Stop practising', 'You then tried a practice question and got it.'],
  ],
}

// Needs the OpenAI key on the server, so it only runs with --ai.
if (process.argv.includes('--ai')) {
  paths['unlisted rule'] = [
    [null, 'Average speed', 'Start with this one'],
    ['50', 'Check', 'How did you get that?'],
    ['added the distances and halved it', 'Next', 'Now try its twin'],
    ['60', 'Check', 'Let’s check with another one'],
    ['59', 'Check', 'Could this be what you did?'],
    [null, 'Yes', 'Then that rule worked on the first question'],
    [null, 'Try it on one last question', 'One last question'],
    ['40 km/h', 'Check', 'You finished with a method that held up'],
  ]
}

async function walk(name, steps) {
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  const problems = []
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`))
  await page.setViewport({ width: 375, height: 760, deviceScaleFactor: 1.5 })
  await page.goto(url, { waitUntil: 'networkidle0' })
  let n = 0
  for (const step of steps) {
    // Reloading must keep the student on the same screen.
    if (step === 'refresh') {
      // The title and the question, if there is one. Practice must keep the same numbers too.
      const title = () =>
        page.$eval('main', (m) =>
          [m.querySelector('h1'), m.querySelector('p.text-xl')].map((e) => e?.textContent).join(' '),
        )
      const before = await title()
      await page.reload({ waitUntil: 'networkidle0' })
      if ((await title()) !== before) problems.push(`refresh lost "${before}"`)
      continue
    }
    const [text, button, expected] = step
    // The coach may already have shown the rule, so this button can be gone.
    if (button === 'Show me why') {
      await page.waitForFunction(
        () =>
          /A rule that holds|Show me why/.test(document.body.innerText) && !/Thinking/.test(document.body.innerText),
        { timeout: 15000 },
      )
      if (await page.evaluate(() => document.body.innerText.includes('A rule that holds'))) continue
    }
    if (text !== null) {
      await page.waitForSelector('main input')
      if (typeof text === 'function') {
        // Generated formulas appear once KaTeX has loaded.
        if (text === powersAnswer) await page.waitForSelector('main annotation')
        const seen = await page.evaluate(() => [
          document.querySelector('main').innerText,
          document.querySelector('main annotation')?.textContent ?? '',
        ])
        await page.type('main input', text(...seen))
      } else await page.type('main input', text)
    }
    await page.evaluate((label) => {
      const found = [...document.querySelectorAll('main button, header a')].find((b) => b.innerText.includes(label))
      if (!found) throw new Error(`No button "${label}"`)
      found.click()
    }, button)
    if (expected) {
      await page.waitForFunction((t) => document.body.innerText.includes(t), { timeout: 12000 }, expected)
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    if (overflow) problems.push(`sideways scroll after "${button}"`)
    if (shots) {
      await new Promise((r) => setTimeout(r, 900))
      await page.screenshot({ path: `${shots}/${name.replaceAll(' ', '-')}-${++n}.png`, fullPage: true })
    }
  }
  await context.close()
  if (problems.length) throw new Error(problems.join('; '))
}

const results = await Promise.allSettled(Object.entries(paths).map(([name, steps]) => walk(name, steps)))
Object.keys(paths).forEach((name, i) => {
  const r = results[i]
  console.log(r.status === 'fulfilled' ? `PASS  ${name}` : `FAIL  ${name}: ${r.reason.message}`)
})
await browser.close()
process.exit(results.every((r) => r.status === 'fulfilled') ? 0 : 1)
