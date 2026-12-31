import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

// Metadata-only list and head operations keep photo bytes out of album listings.
export function openDiary(folder) {
  mkdirSync(folder,{recursive:true,mode:0o700})
  const db=new DatabaseSync(join(folder,'our-diary-objects.sqlite'))
  db.exec(`PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS objects(
      key TEXT PRIMARY KEY, etag TEXT NOT NULL, meta TEXT NOT NULL, body BLOB NOT NULL
    )`)
  const all=db.prepare('SELECT key,etag,meta FROM objects WHERE key GLOB ? ORDER BY key')
  const entries=db.prepare('SELECT key,etag,meta,body FROM objects WHERE key GLOB ? ORDER BY key')
  const one=db.prepare('SELECT key,etag,meta FROM objects WHERE key=?')
  const full=db.prepare('SELECT * FROM objects WHERE key=?')
  const put=db.prepare('INSERT OR REPLACE INTO objects(key,etag,meta,body) VALUES(?,?,?,?)')
  const create=db.prepare('INSERT OR IGNORE INTO objects(key,etag,meta,body) VALUES(?,?,?,?)')
  const change=db.prepare('UPDATE objects SET etag=?,meta=?,body=? WHERE key=? AND etag=?')
  const remove=db.prepare('DELETE FROM objects WHERE key=?')
  const unpack=row=>row&&{...row,...JSON.parse(row.meta)}
  return {
    insertOnce(key,value){
      db.prepare("INSERT OR IGNORE INTO objects(key,etag,meta,body) VALUES(?,?,?,?)").run(key,randomUUID(),'{}',Buffer.from(value))
    },
    list:({prefix,includeBody})=>({objects:(includeBody?entries:all).all(prefix+'*').map(unpack)}),
    head:key=>unpack(one.get(key)),get:key=>unpack(full.get(key)),
    async put(key,value,{customMetadata={},httpMetadata={},onlyIf,createOnly}={}){
      const etag=randomUUID(), meta=JSON.stringify({customMetadata,httpMetadata})
      const data=Buffer.from(value)
      const result=onlyIf?change.run(etag,meta,data,key,onlyIf.etagMatches):(createOnly?create:put).run(key,etag,meta,data)
      return result.changes?{etag}:null
    },
    async delete(key){remove.run(key)},
    close(){db.close()}
  }
}
