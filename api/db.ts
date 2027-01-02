export type Value = string | number | null
export type Row = Record<string,Value>
export interface Statement {
  bind(...args: Value[]): Statement
  first(): Promise<Row | null>
  all(): Promise<{results:Row[]}>
  run(): Promise<{meta:{changes:number}}>
}
export interface Database {
  prepare(sql:string): Statement
  batch(statements:Statement[]): Promise<unknown>
}
export type Query = (sql:string,...args:Value[]) => Statement
export function fail(status:number, message='Invalid request'): never {
  throw Response.json({code:String(status),message},{status})
}
export const seconds = (s:string) => Math.floor(Date.parse(s)/1000)
export const iso = (n:Value) => n === null ? null : new Date(Number(n)*1000).toISOString()
