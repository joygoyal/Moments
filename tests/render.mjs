import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'our-diary-'))
let proc,base
async function start(){
 proc=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'0',RENDER:'false',DATABASE_URL:'',DATA_DIR:dir},stdio:['ignore','pipe','inherit']})
 const [line]=await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('Server stopped')})])
 base='http://127.0.0.1:'+line.toString().trim().split(' ').at(-1)
}
async function stop(){if(proc?.exitCode===null){const exit=once(proc,'exit');proc.kill();await exit}}
const call=(path,cookie='',body)=>fetch(base+path,{headers:{cookie,origin:base,'x-scrapbook':'1',...(body&&!(body instanceof FormData)?{'content-type':'application/json'}:{})},method:body===undefined?'GET':'POST',body:body===undefined?undefined:body instanceof FormData?body:JSON.stringify(body),redirect:'manual'})
async function register(username,name,password='a1234567'){
 const r=await call('/api/auth/register','',{username,name,password})
 assert.equal(r.status,201,await r.clone().text())
 return r.headers.get('set-cookie').split(';')[0]
}
async function login(username,password){
 const r=await call('/api/auth/login','',{username,password})
 assert.equal(r.status,200,await r.clone().text())
 return r.headers.get('set-cookie').split(';')[0]
}
async function invite(account){const r=await call('/api/diary/invite',account,{});assert.equal(r.status,200);return (await r.json()).token}
async function pair(a,b,name){
 const token=await invite(a)
 assert.equal((await call('/api/diary/name',a,{name})).status,409)
 assert.equal((await call('/api/diary/join',b,{token})).status,200)
 assert.equal((await call('/api/diary/name',b,{name})).status,200)
 return token
}
try{
 await start()
 assert.equal((await call('/healthz')).status,200)
 assert.deepEqual(await(await call('/api/session')).json(),{account:null,diary:null})
 assert.equal((await call('/api/auth/login','',{username:'alice',password:'a1234567'})).status,401)
 assert.equal((await call('/')).headers.get('referrer-policy'),'same-origin')
 assert.equal((await call('/api/album')).status,401)
 for(const origin of ['null','https://untrusted.example','']){
  const response=await fetch(base+'/api/auth/login',{method:'POST',headers:origin?{origin}:{},body:JSON.stringify({username:'alice',password:'a1234567'})})
  assert.equal(response.status,403)
 }
 assert.equal((await call('/api/auth/register','',{username:'short',name:'Short',password:'1234567'})).status,400)
 const a=await register('alice','Alice'),b=await register('bobby','Bob'),c=await register('charlie','Charlie'),d=await register('daphne','Daphne'),e=await register('elena','Elena')
 assert.equal((await call('/api/album',a)).status,403)
 assert.equal((await call('/api/auth/login','',{username:'alice',password:'wrongpass'})).status,401)
 assert.equal((await(await call('/api/session',a)).json()).diary,null)
 const signedIn=await login('alice','a1234567')
 assert.equal((await(await call('/api/session',signedIn)).json()).account.name,'Alice')
 const obsolete=await invite(a)
 const token=await invite(a)
 assert.equal((await call('/api/diary/join',b,{token:obsolete})).status,410)
 assert.equal((await call('/api/diary/name',a,{name:'Too early'})).status,409)
 assert.equal((await call('/api/diary/join',b,{token})).status,200)
 assert.equal((await call('/api/diary/join',e,{token})).status,410)
 assert.equal((await call('/api/album',a)).status,403)
 assert.equal((await call('/api/diary/name',b,{name:'Little world'})).status,200)
 assert.equal((await (await call('/api/session',a)).json()).diary.name,'Little world')
 assert.equal((await call('/api/diary/invite',a,{})).status,409)
 await pair(c,d,'Other diary')
 assert.deepEqual(await(await call('/api/album',a)).json(),[])
 assert.deepEqual(await(await call('/api/album',c)).json(),[])
 const f=new FormData();f.set('date','2026-12-25');f.set('by','Spoof');f.set('note','New private note')
 const photo=readFileSync('public/desk.png');f.set('photo',new Blob([photo]),'photo.png')
 const r=await call('/api/album',a,f); assert.equal(r.status,201,await r.clone().text())
 const [item,image]=await r.json();assert.equal(item.by,'Alice')
 const previewPath=image.src.replace('/photo/','/preview/')
 const small=await call(previewPath,b)
 assert.equal(small.headers.get('content-type'),'image/webp')
 assert.ok((await small.arrayBuffer()).byteLength<photo.length)
 assert.equal((await call(previewPath,c)).status,404)
 assert.equal((await (await call('/api/album',b)).json())[0].noteText,'New private note')
 assert.equal(await(await call('/api/note/'+item.src,b)).text(),'New private note')
 for(const other of [c,d]){
  assert.equal((await call(image.src,other)).status,404)
  assert.equal((await call('/api/note/'+item.src,other)).status,404)
 }
 f.delete('photo');f.set('entry',item.entry);f.set('revision',item.revision);f.set('keep',image.photo);f.set('note','Edited')
 assert.equal((await call('/api/album',b,f)).status,403)
 assert.equal((await call('/api/album',c,f)).status,403)
 assert.equal((await call('/api/album',a,f)).status,200)
 const piece={id:crypto.randomUUID(),kind:3,x:12,y:56,page:image.src}
 assert.equal((await call('/api/decor',c,piece)).status,404)
 assert.equal((await call('/api/decor',b,piece)).status,200)
 assert.deepEqual(await(await call('/api/decor',c)).json(),[])

 const sendHeart=(who,data)=>call('/api/heart',who,data)
 const inbox=async who=>(await (await call('/api/heart',who)).json()).heart
 assert.equal((await call('/api/heart')).status,401)
 assert.equal((await sendHeart(a,{action:'send',name:'Spoof'})).status,200)
 assert.equal(await inbox(a),null)
 const received=await inbox(b)
 assert.equal(received.name,'Alice')
 assert.equal((await sendHeart(a,{action:'send'})).status,429)
 assert.equal((await sendHeart(b,{action:'seen',id:'stale'})).status,409)
 assert.equal((await sendHeart(b,{action:'seen',id:received.id})).status,200)
 assert.equal(await inbox(b),null)
 assert.equal((await sendHeart(b,{action:'send'})).status,200)
 assert.ok(await inbox(a))
 const bonus={...piece,id:crypto.randomUUID(),kind:8}
 const decorate=piece=>call('/api/decor',a,piece)
 assert.equal((await decorate({...bonus,kind:9})).status,403)
 assert.equal((await decorate(bonus)).status,200)
 assert.equal((await decorate({...bonus,remove:true})).status,200)
 console.log('PASS: shared unlocks, heart delivery, dismissal, sender identity, cooldown')
 assert.equal(await inbox(c),null)
 assert.equal(await inbox(d),null)
 await stop();await start()
 assert.equal(await(await call('/api/note/'+item.src,b)).text(),'Edited')
 assert.deepEqual(Buffer.from(await(await call(image.src,b)).arrayBuffer()),photo)
 assert.deepEqual(await(await call('/api/decor',b)).json(),[piece])
 assert.equal((await call('/api/auth/logout',b,{})).status,200)
 assert.equal((await call(image.src,b)).status,401)
 assert.equal((await call('/api/diary/name',c,{name:'Renamed'})).status,200)
 assert.equal((await(await call('/api/session',d)).json()).diary.name,'Renamed')
 console.log('PASS: account registration/login, 8-character minimum, fresh empty accounts and diaries, invitations, naming, cross-diary read/write denial, signatures, session persistence, logout')
}finally{await stop();rmSync(dir,{recursive:true,force:true})}
