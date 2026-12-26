import pg from 'pg'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,randomUUID,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
const derive=promisify(scrypt)
const hash=v=>createHash('sha256').update(v).digest('hex')
const token=()=>randomBytes(32).toString('hex')
const fail=(status,message)=>{throw Object.assign(new Error(message),{status,publicMessage:message})}
const validName=v=>typeof v==='string'&&v.trim().length>=1&&v.trim().length<=40&&!/[\p{Cc}\p{Cf}]/u.test(v)
const validPassword=v=>typeof v==='string'&&Array.from(v).length>=8&&Buffer.byteLength(v)<=256
const normalize=v=>typeof v==='string'?v.trim().toLowerCase():''
const validHandle=v=>/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(v)
async function encode(password){
 const salt=randomBytes(16).toString('hex')
 const digest=await derive(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024})
 return salt+':'+digest.toString('hex')
}
async function verify(password,stored){
 if(typeof password!=='string'||Buffer.byteLength(password)>256)return false
 const [salt,hex]=stored.split(':')
 const digest=await derive(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024})
 return timingSafeEqual(digest,Buffer.from(hex,'hex'))
}
const ddl=[
 'CREATE TABLE IF NOT EXISTS our_diary_spaces (id TEXT PRIMARY KEY, name TEXT, invite_hash TEXT UNIQUE, invite_until BIGINT NOT NULL DEFAULT 0)',
 'CREATE TABLE IF NOT EXISTS our_diary_accounts (id TEXT PRIMARY KEY, handle TEXT UNIQUE NOT NULL, display_name TEXT NOT NULL, credential TEXT NOT NULL, diary_id TEXT REFERENCES our_diary_spaces(id))',
 'CREATE TABLE IF NOT EXISTS our_diary_sessions (digest TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES our_diary_accounts(id), expires BIGINT NOT NULL)',
 'CREATE INDEX IF NOT EXISTS our_diary_accounts_diary_idx ON our_diary_accounts(diary_id)',
 'CREATE INDEX IF NOT EXISTS our_diary_sessions_expiry_idx ON our_diary_sessions(expires)',
 'CREATE TABLE IF NOT EXISTS our_diary_guard (id INTEGER PRIMARY KEY, version INTEGER NOT NULL)',
 'INSERT INTO our_diary_guard(id,version) VALUES(1,0) ON CONFLICT(id) DO NOTHING'
]
export async function createAccounts(run,transaction,close){
 for(const sql of ddl)await run(sql,[])
 const one=async(q,p,exec=run)=>(await exec(q,p))[0]
 const member=(id,exec=run)=>one('SELECT id,handle,display_name,diary_id FROM our_diary_accounts WHERE id=$1',[id],exec)
 const accountView=async(id,exec=run)=>{
  const a=await member(id,exec)
  if(!a)return null
  const d=a.diary_id?await one('SELECT id,name,invite_until FROM our_diary_spaces WHERE id=$1',[a.diary_id],exec):null
  const members=d?await exec('SELECT id,display_name FROM our_diary_accounts WHERE diary_id=$1 ORDER BY id',[d.id]):[]
  return {account:{id:a.id,username:a.handle,name:a.display_name},diary:d?{id:d.id,name:d.name,members:members.map(m=>({id:m.id,name:m.display_name})),invitePending:Number(d.invite_until)>Date.now()}:null}
 }
 const serial=fn=>transaction(async exec=>{
  await exec('UPDATE our_diary_guard SET version=version+1 WHERE id=1',[])
  return fn(exec)
 })
 async function register({username,name,password}){
  const handle=normalize(username)
  if(!validHandle(handle))fail(400,'Choose a username of 3–32 letters, numbers, dots or underscores (hyphens are allowed).')
  if(!validName(name))fail(400,'Enter your name (1–40 characters).')
  if(!validPassword(password))fail(400,'Password must contain at least 8 characters and at most 256 bytes.')
  const credential=await encode(password),id=randomUUID()
  await serial(async exec=>{
   if(await one('SELECT id FROM our_diary_accounts WHERE handle=$1',[handle],exec))fail(409,'That username is unavailable.')
   await exec('INSERT INTO our_diary_accounts(id,handle,display_name,credential) VALUES($1,$2,$3,$4)',[id,handle,name.trim(),credential])
  })
  return id
 }
 async function authenticate(username,password){
  const handle=normalize(username)
  if(!validHandle(handle)||typeof password!=='string'||Buffer.byteLength(password)>256)return null
  const row=await one('SELECT id,credential FROM our_diary_accounts WHERE handle=$1',[handle])
  // Derive for unknown users too to reduce username enumeration by timing.
  const dummy='00000000000000000000000000000000:'+('0'.repeat(128))
  return (await verify(password,row?.credential||dummy))&&row?row.id:null
 }
 async function session(id){
  const raw=token()
  await run('DELETE FROM our_diary_sessions WHERE expires <= $1',[Date.now()])
  await run('INSERT INTO our_diary_sessions(digest,account_id,expires) VALUES($1,$2,$3)',[hash(raw),id,Date.now()+7*86400000])
  return raw
 }
 async function user(raw){
  if(!raw||!/^[a-f0-9]{64}$/.test(raw))return null
  const row=await one('SELECT account_id FROM our_diary_sessions WHERE digest=$1 AND expires>$2',[hash(raw),Date.now()])
  return row?member(row.account_id):null
 }
 async function logout(raw){if(raw)await run('DELETE FROM our_diary_sessions WHERE digest=$1',[hash(raw)])}
 async function invite(id){
  const raw=token()
  await serial(async exec=>{
   const a=await member(id,exec)
   let d=a.diary_id
   if(d){
    const members=await exec('SELECT id FROM our_diary_accounts WHERE diary_id=$1',[d])
    if(members.length!==1)fail(409,'Your diary already has two members.')
   }else{
    d=randomUUID()
    await exec('INSERT INTO our_diary_spaces(id) VALUES($1)',[d])
    await exec('UPDATE our_diary_accounts SET diary_id=$1 WHERE id=$2',[d,id])
   }
   await exec('UPDATE our_diary_spaces SET invite_hash=$1,invite_until=$2 WHERE id=$3',[hash(raw),Date.now()+7*86400000,d])
  })
  return raw
 }
 async function joinDiary(id,raw){
  if(typeof raw!=='string'||!/^[a-f0-9]{64}$/.test(raw))fail(400,'Invalid invitation link.')
  await serial(async exec=>{
   const a=await member(id,exec)
   if(a.diary_id)fail(409,'You already belong to a diary. One diary per account for now.')
   const d=await one('SELECT id,invite_until FROM our_diary_spaces WHERE invite_hash=$1',[hash(raw)],exec)
   if(!d||Number(d.invite_until)<=Date.now())fail(410,'This invitation has expired or has already been used.')
   const members=await exec('SELECT id FROM our_diary_accounts WHERE diary_id=$1',[d.id])
   if(members.length!==1)fail(409,'This diary is full.')
   await exec('UPDATE our_diary_accounts SET diary_id=$1 WHERE id=$2',[d.id,id])
   await exec('UPDATE our_diary_spaces SET invite_hash=NULL,invite_until=0 WHERE id=$1',[d.id])
  })
 }
 async function nameDiary(id,name){
  if(!validName(name))fail(400,'Choose a diary name of 1–40 characters.')
  await serial(async exec=>{
   const a=await member(id,exec)
   if(!a.diary_id)fail(403,'Join a diary first.')
   const members=await exec('SELECT id FROM our_diary_accounts WHERE diary_id=$1',[a.diary_id])
   if(members.length!==2)fail(409,'Wait until your partner joins.')
   await exec('UPDATE our_diary_spaces SET name=$1 WHERE id=$2',[name.trim(),a.diary_id])
  })
 }
 return {register,authenticate,session,user,logout,invite,joinDiary,nameDiary,view:accountView,close}
}
export async function openAccounts(url,folder){
 if(url){
  const u=new URL(url);u.searchParams.set('sslmode','verify-full')
  const pool=new pg.Pool({connectionString:u.toString(),max:3,connectionTimeoutMillis:15000,idleTimeoutMillis:10000,statement_timeout:25000})
  pool.on('error',()=>console.error('Account database connection interrupted'))
  const exec=async(sql,p)=>(await pool.query(sql,p)).rows
  return createAccounts(exec,async fn=>{
   const client=await pool.connect()
   try{await client.query('BEGIN');const result=await fn(async(sql,p)=>(await client.query(sql,p)).rows);await client.query('COMMIT');return result}
   catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
  },()=>pool.end())
 }
 mkdirSync(folder,{recursive:true,mode:0o700})
 const db=new DatabaseSync(join(folder,'our-diary-accounts.sqlite'))
 db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000')
 // SQLite statements use positional placeholders in the same order as PG parameters.
 const exec=async(sql,p=[])=>{
  const ordered=[]
  const statement=db.prepare(sql.replace(/\$(\d+)/g,(_,n)=>{ordered.push(p[Number(n)-1]);return '?'}))
  if(/^\s*SELECT/i.test(sql))return statement.all(...ordered)
  statement.run(...ordered);return []
 }
 let queue=Promise.resolve()
 const schedule=fn=>{const result=queue.then(fn);queue=result.catch(()=>{});return result}
 return createAccounts((sql,p)=>schedule(()=>exec(sql,p)),fn=>schedule(async()=>{db.exec('BEGIN IMMEDIATE');try{const result=await fn(exec);db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}),()=>db.close())
}
// Every pair has its own dedicated namespace.
export function diaryBucket(bucket,diaryId){
 if(!/^[a-f0-9-]{36}$/.test(diaryId))throw Error('Invalid diary identity')
 const base='diaries/'+diaryId+'/'
 return {
  async list(options){const r=await bucket.list({...options,prefix:base+options.prefix});return {...r,objects:r.objects.map(o=>({...o,key:o.key.slice(base.length)}))}},
  head:key=>bucket.head(base+key),
  get:key=>bucket.get(base+key),
  put:(key,value,opts)=>bucket.put(base+key,value,opts),
  delete:key=>bucket.delete(base+key)
 }
}
