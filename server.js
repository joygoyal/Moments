import http from 'node:http'
import {readFileSync,createReadStream,statSync,existsSync} from 'node:fs'
import {join,resolve,extname,sep} from 'node:path'
import {openAccounts,diaryBucket} from './accounts.js'
import {createPush,pushRoute} from './push.js'
import worker from './worker.js'
import {openDiary} from './storage.js'
import {openPostgres} from './postgres.js'

const {DATA_DIR,DATABASE_URL,PORT=3000,RENDER}=process.env
const hosted=RENDER==='true'
if(hosted&&!DATABASE_URL)
  throw Error('Set DATABASE_URL to a persistent PostgreSQL database. Local SQLite is disabled on Render.')
const root=resolve('dist')
const index=readFileSync(join(root,'index.html'),'utf8')
const bucket=DATABASE_URL?await openPostgres(DATABASE_URL):openDiary(resolve(DATA_DIR||'data'))
const accounts=await openAccounts(DATABASE_URL,resolve(DATA_DIR||'data'))
const attempts=new Map()
let hashing=0
const ttl=7*86400
const cookie=(id,age)=>'our_diary='+id+'; HttpOnly; Path=/; SameSite=Lax; Max-Age='+age+(hosted?'; Secure':'')
const push=await createPush(bucket)
const mime={'.webmanifest':'application/manifest+json','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2'}
setInterval(()=>{
 for(const table of [attempts])for(const [key,value] of table)if(value.expires<=Date.now())table.delete(key)
},60000).unref()
async function read(req,limit){
 let n=0
 const chunks=[]
 for await(const chunk of req){
  n+=chunk.length
  if(n>limit)throw Object.assign(Error('Too large'),{status:413})
  chunks.push(chunk)
 }
 return Buffer.concat(chunks)
}
async function serve(req,res){
 const base=(hosted?'https':'http')+'://'+req.headers.host
 const url=new URL(req.url,base)
 const path=url.pathname
 const send=(status,body,type='text/plain;charset=utf-8')=>{
  res.writeHead(status,{'Content-Type':type})
  res.end(body)
 }
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
 // Keep same-origin form submits valid; never disclose a referrer to another site.
 res.setHeader('Referrer-Policy','same-origin')
 res.setHeader('X-Content-Type-Options','nosniff')
 if(!['GET','HEAD','POST'].includes(req.method))return send(405,'Method not allowed')
 const device=req.headers.cookie?.match(/(?:^|;\s*)heart_device=([a-f0-9-]{36})(?:;|$)/)?.[1]
 const post=req.method==='POST'
 if(url.origin!==base||post&&req.headers.origin!==base)return send(403,'Invalid origin')
 if(path==='/healthz')return send(200,'ok')
 const token=req.headers.cookie?.match(/(?:^|;\s*)our_diary=([a-f0-9]{64})(?:;|$)/)?.[1]
 const user=await accounts.user(token)
 const json=(status,value)=>send(status,JSON.stringify(value),'application/json;charset=utf-8')
 const getData=async()=>{try{return JSON.parse((await read(req,8192)).toString())}catch(e){if(e.status)throw e;throw Object.assign(Error('Invalid request'),{status:400,publicMessage:'Invalid request.'})}}
 function limit(key,max,period){
  let tries=attempts.get(key)
  if(!tries||tries.expires<=Date.now()){tries={count:0,expires:Date.now()+period};attempts.set(key,tries)}
  return ++tries.count<=max
 }
 if(path==='/api/session'&&!post)return json(200,user?await accounts.view(user.id):{account:null,diary:null})
 if(post&&['/api/auth/login','/api/auth/register'].includes(path)){
  const data=await getData()
  if(!data||typeof data!=='object')return json(400,{error:'Invalid request.'})
  const registering=path.endsWith('/register')
  // Global and per-username caps bound password hashing even behind a shared proxy.
  if(!limit('global-auth',60,60000)||!limit('handle:'+String(data.username||'').trim().toLowerCase().slice(0,32),8,60000)||hashing>=2)
   return json(429,{error:'Too many attempts. Please try again shortly.'})
  hashing++
  try{
   const id=registering?await accounts.register(data):await accounts.authenticate(data.username,data.password)
   if(!id)return json(401,{error:'Incorrect username or password.'})
   await push.remove(user?.id,device)
   await accounts.logout(token)
   res.setHeader('Set-Cookie',cookie(await accounts.session(id),ttl))
   return json(registering?201:200,await accounts.view(id))
  }finally{hashing--}
 }
 if(post&&path==='/api/auth/logout'){
  await push.remove(user?.id,device)
   await accounts.logout(token)
  res.setHeader('Set-Cookie',cookie('',0))
  res.setHeader('Clear-Site-Data','"cache"')
  return json(200,{ok:true})
 }
 if(path.startsWith('/api/diary/')&&post){
  if(!user)return json(401,{error:'Please sign in.'})
  if(!limit('actions:'+user.id,30,60000))return json(429,{error:'Please try again shortly.'})
  const data=await getData()
  if(!data||typeof data!=='object')return json(400,{error:'Invalid request.'})
  if(path==='/api/diary/invite')return json(200,{token:await accounts.invite(user.id),...await accounts.view(user.id)})
  if(path==='/api/diary/join'){await accounts.joinDiary(user.id,data.token);return json(200,await accounts.view(user.id))}
  if(path==='/api/diary/name'){await accounts.nameDiary(user.id,data.name);return json(200,await accounts.view(user.id))}
  return json(404,{error:'Not found.'})
 }
 if(path.startsWith('/api/')){
  if(!user)return json(401,{error:'Please sign in.'})
  if(!user.diary_id)return json(403,{error:'Join a diary first.'})
  const state=await accounts.view(user.id)
  if(state.diary?.members.length!==2||!state.diary.name)return json(403,{error:'Complete your diary setup first.'})
  if(path==='/api/push')return pushRoute(req,res,user.id,device,push,read,send,hosted)
  if(req.method==='HEAD')return send(405,'Method not allowed')
  const body=post?await read(req,52*1024*1024):undefined
  const headers=new Headers()
  for(const name of ['origin','content-type','x-scrapbook'])if(req.headers[name])headers.set(name,req.headers[name])
  const partner=state.diary.members.find(m=>m.id!==user.id)?.id
  const response=await worker.fetch(new Request(url,{headers,method:req.method,body}),{user:user.id,signature:user.display_name,partner,notify:type=>push.notify(partner,base,type),BUCKET:diaryBucket(bucket,user.diary_id)})
  res.writeHead(response.status,Object.fromEntries(response.headers))
  return res.end(Buffer.from(await response.arrayBuffer()))
 }
 if(post)return send(405,'Method not allowed')
 if(path==='/')return send(200,index,'text/html;charset=utf-8')
 const file=resolve(root,'.'+path)
 const type=mime[extname(file)]
 if(!file.startsWith(root+sep)||!type||!statSync(file,{throwIfNoEntry:false})?.isFile())return send(404,'Missing')
 res.setHeader('Content-Type',type)
 createReadStream(file).on('error',()=>res.destroy()).pipe(res)
}
const server=http.createServer((req,res)=>serve(req,res).catch(err=>{
 if(res.headersSent)return res.destroy()
 res.writeHead(err.status||500,{'Content-Type':'application/json'})
 res.end(JSON.stringify({error:err.publicMessage||(err.status===413?'Upload too large.':'The diary could not complete this request.')}))
}))
server.listen(Number(PORT),hosted?'0.0.0.0':'127.0.0.1',()=>console.log('Diary listening on '+server.address().port))
process.on('SIGTERM',()=>server.close(async()=>{await bucket.close();await accounts.close();process.exit(0)}))
