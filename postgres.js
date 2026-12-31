import pg from 'pg'
import { randomUUID } from 'node:crypto'

// All queries are parameterized. Photo bytes stay out of list/head queries.
export async function createPostgresStore(db) {
 await db.query(`CREATE TABLE IF NOT EXISTS our_diary_objects(
  key text PRIMARY KEY, etag text NOT NULL, meta jsonb NOT NULL, body bytea NOT NULL
 )`)
 const unpack=row=>row&&{...row,...row.meta}
 const first=async(sql,params)=>(await db.query(sql,params)).rows[0]
 return {
  async insertOnce(key,value){
   await db.query("INSERT INTO our_diary_objects(key,etag,meta,body) VALUES($1,$2,'{}',$3) ON CONFLICT(key) DO NOTHING",[key,randomUUID(),Buffer.from(value)])
  },
  async list({prefix,includeBody}) {
   const {rows}=await db.query(includeBody?'SELECT key,etag,meta,body FROM our_diary_objects WHERE key LIKE $1 ORDER BY key':'SELECT key,etag,meta FROM our_diary_objects WHERE key LIKE $1 ORDER BY key',[prefix+'%'])
   return {objects:rows.map(unpack)}
  },
  async head(key){return unpack(await first('SELECT key,etag,meta FROM our_diary_objects WHERE key=$1',[key]))},
  async get(key){return unpack(await first('SELECT key,etag,meta,body FROM our_diary_objects WHERE key=$1',[key]))},
  async put(key,value,{customMetadata={},httpMetadata={},onlyIf,createOnly}={}){
   const etag=randomUUID(),meta=JSON.stringify({customMetadata,httpMetadata}),body=Buffer.from(value)
   const params=[key,etag,meta,body]
   if(createOnly)return first(`INSERT INTO our_diary_objects(key,etag,meta,body)
     VALUES($1,$2,$3,$4) ON CONFLICT(key) DO NOTHING RETURNING etag`,params)
   const result=onlyIf?await db.query(`UPDATE our_diary_objects SET etag=$2,meta=$3,body=$4
    WHERE key=$1 AND etag=$5 AND
    (meta->'customMetadata'->>'published')::bigint + 300000 > (extract(epoch from clock_timestamp()) * 1000)
    RETURNING etag`,[...params,onlyIf.etagMatches]):
    await db.query(`INSERT INTO our_diary_objects(key,etag,meta,body) VALUES($1,$2,$3,$4)
     ON CONFLICT(key) DO UPDATE SET etag=EXCLUDED.etag,meta=EXCLUDED.meta,body=EXCLUDED.body RETURNING etag`,params)
   return result.rows[0]||null
  },
  async delete(key){await db.query('DELETE FROM our_diary_objects WHERE key=$1',[key])},
  async close(){await db.end()}
 }
}
export async function openPostgres(connectionString){
 // Require certificate verification; do not permit a plaintext connection.
 const url=new URL(connectionString)
 if(!['postgres:','postgresql:'].includes(url.protocol))throw Error('DATABASE_URL must be a PostgreSQL connection string.')
 url.searchParams.set('sslmode','verify-full')
 const pool=new pg.Pool({connectionString:url.toString(),max:3,connectionTimeoutMillis:15000,idleTimeoutMillis:10000,statement_timeout:25000})
 pool.on('error',()=>console.error('Database connection interrupted; the next request will reconnect.'))
 try{return await createPostgresStore(pool)}
 catch{await pool.end();throw Error('Could not initialize the diary database. Check DATABASE_URL and database access in Render.')}
}
