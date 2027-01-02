import { z } from 'zod'
import spec from '../openapi.json' with {type:'json'}
import { fail } from './db.ts'

function expand(schema:unknown):unknown {
  if (Array.isArray(schema)) return schema.map(expand)
  if (!schema || typeof schema!=='object') return schema
  if ('$ref' in schema) {
    const name = String(schema.$ref).split('/').pop() as keyof typeof spec.components.schemas
    return expand(spec.components.schemas[name])
  }
  return Object.fromEntries(Object.entries(schema).map(([k,v])=>[k,expand(v)]))
}

const routes = Object.entries(spec.paths).flatMap(([path,ops]) =>
  Object.entries(ops).map(([method,op])=>{
    const schema = op.requestBody?.content['application/json'].schema
    return {
      method:method.toUpperCase(), id:op.operationId,
      pattern:new RegExp('^/api/v1'+path.replace(/\{(\w+)\}/g,'(?<$1>[^/]+)')+'$'),
      validator:schema ? z.fromJSONSchema(expand(schema) as z.core.JSONSchema.JSONSchema) : null
    }
  }))

export async function route(req:Request,url:URL) {
  for (const r of routes) {
    if (r.method!==req.method) continue
    const match = r.pattern.exec(url.pathname)
    if (!match) continue
    if (r.id==='lineWebhook' || r.id==='pairLine') fail(501,'LINE integration pending')
    const params = match.groups ?? {}
    if (!r.validator) return {id:r.id,params,body:{}}
    if (req.headers.get('content-type')?.split(';')[0].trim()!=='application/json') fail(400)
    if (Number(req.headers.get('content-length'))>65536) fail(413)
    const reader = req.body?.getReader()
    if (!reader) fail(400)
    const bytes = new Uint8Array(65536)
    let size=0
    while (true) {
      const {done,value} = await reader.read()
      if (done) break
      if (size+value.length>bytes.length) { await reader.cancel(); fail(413) }
      bytes.set(value,size)
      size+=value.length
    }
    let data:unknown
    try { data=JSON.parse(new TextDecoder().decode(bytes.subarray(0,size))) } catch { fail(400) }
    const result=r.validator.safeParse(data)
    if (!result.success) fail(400)
    return {id:r.id,params,body:result.data}
  }
  fail(404,'Route not found')
}
