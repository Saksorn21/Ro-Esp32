import { Hono } from 'hono'
import { handle, type Env } from './handler.ts'

const app = new Hono<{ Bindings: Env }>()
app.all('*', c => handle(c.req.raw, c.env))
export default app
