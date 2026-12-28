import { Hono } from 'hono'

const app = new Hono()

app.get('/api/health', (c) => c.json({ ok: true }))
app.notFound((c) => c.json({ error: 'not_found' }, 404))
app.onError((_error, c) => c.json({ error: 'server_error' }, 500))

export default app
