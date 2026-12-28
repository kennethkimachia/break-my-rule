// Runs type-checks, tests and the build at the same time. Fails if any fail.
import { spawn } from 'node:child_process'

const tasks = ['typecheck:app', 'typecheck:worker', 'test', 'build']
const results = await Promise.all(
  tasks.map(
    (task) =>
      new Promise((resolve) => {
        const child = spawn('npm', ['run', '--silent', task], { shell: false })
        let output = ''
        child.stdout.on('data', (d) => (output += d))
        child.stderr.on('data', (d) => (output += d))
        child.on('close', (code) => resolve({ task, code, output }))
      }),
  ),
)
for (const { task, code, output } of results) {
  console.log(`\n${code === 0 ? 'PASS' : 'FAIL'}  ${task}\n${output.trim()}`)
}
process.exit(results.every((r) => r.code === 0) ? 0 : 1)
