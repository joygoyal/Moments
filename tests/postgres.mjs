import {PGlite} from '@electric-sql/pglite'
import {createPostgresStore} from '../postgres.js'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const dir=mkdtempSync(join(tmpdir(),'our-diary-pg-'))
let db,store
async function open(){db=new PGlite(dir);store=await createPostgresStore({query:(sql,params)=>db.query(sql,params),end:()=>db.close()})}
try {
 await open()
 assert.deepEqual((await store.list({prefix:'entries/'})).objects,[])
 const photo=Buffer.from([0,255,1,15,127,10])
 const key='entries/123'
 const meta={owner:'person1',published:String(Date.now()),note:'yes'}
 const r=await store.put(key,'first',{customMetadata:meta})
 assert.equal((await store.head(key)).body,undefined)
 await store.put('photos/123',photo,{httpMetadata:{contentType:'image/png'}})
 await store.put('decor/123','decoration')
 const changed=await store.put(key,'changed',{customMetadata:meta,onlyIf:{etagMatches:r.etag}})
 assert.ok(changed)
 assert.equal(await store.put(key,'stale',{customMetadata:meta,onlyIf:{etagMatches:r.etag}}),null)
 const expired={...meta,published:String(Date.now()-300001)}
 const old=await store.put('entries/expired','locked',{customMetadata:expired})
 assert.equal(await store.put('entries/expired','overwrite',{customMetadata:expired,onlyIf:{etagMatches:old.etag}}),null)
 await store.close();await open()
 assert.equal(Buffer.from((await store.get(key)).body).toString(),'changed')
 assert.deepEqual(Buffer.from((await store.get('photos/123')).body),photo)
 assert.equal((await store.head('photos/123')).httpMetadata.contentType,'image/png')
 assert.equal((await store.list({prefix:'decor/'})).objects.length,1)
 await store.delete('photos/123')
 assert.equal(await store.get('photos/123'),undefined)
 console.log('PASS: PostgreSQL schema, metadata, bytea, persistence, stale revision and database-clock deadline')
}finally{await store?.close();rmSync(dir,{recursive:true,force:true})}
