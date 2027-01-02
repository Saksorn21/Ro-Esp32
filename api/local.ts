import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import type { Database, Statement, Value } from './db.ts'

// Only for local tests. D1 executes batch statements as one transaction.
export function local() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec('PRAGMA foreign_keys=ON')
  const folder = new URL('../migrations/',import.meta.url)
  for (const file of readdirSync(folder).filter(f=>f.endsWith('.sql')).sort())
    sqlite.exec(readFileSync(new URL(file,folder),'utf8'))
  const DB:Database = {
    prepare(sql:string) {
      const stmt=sqlite.prepare(sql)
      let args:Value[]=[]
      const prepared:Statement={
        bind(...values){ args=values; return prepared },
        async first(){ return (stmt.get(...args) as Record<string,Value>) ?? null },
        async all(){ return {results:stmt.all(...args) as Record<string,Value>[]} },
        async run(){ return {meta:{changes:Number(stmt.run(...args).changes)}} }
      }
      return prepared
    },
    async batch(statements) {
      sqlite.exec('BEGIN')
      try {
        for (const s of statements) await s.run()
        sqlite.exec('COMMIT')
      } catch (e) { sqlite.exec('ROLLBACK'); throw e }
    }
  }
  return {DB,sqlite}
}
