import worker from '../worker.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
let time=Date.now(),delay=0
Date.now=()=>time
const m=new Map()
const env={BUCKET:{put:async(key,body,opts)=>{
 if(opts.onlyIf&&opts.onlyIf.etagMatches!==m.get(key)?.etag)return null
 if(key.startsWith('photos/'))time+=delay
 const obj={key,body,etag:crypto.randomUUID(),...opts};m.set(key,obj);return obj
},delete:k=>m.delete(k),head:k=>m.get(k),get:k=>m.get(k),list:({prefix})=>({objects:[...m.values()].filter(o=>o.key.startsWith(prefix))})}}
const request=(user,body,path='/api/album')=>worker.fetch(new Request('https://diary.test'+path,{method:body?'POST':'GET',body,headers:{'oai-authenticated-user-id':user,'x-scrapbook':'1',origin:'https://diary.test'}}),{...env,user,signature:user})
function form(row,note,photo=false){
 const body=new FormData()
 body.append('date','1990-12-25');body.append('by','Untrusted');body.append('note',note)
 if(row){body.append('entry',row.entry);body.append('revision',row.revision)}
 if(photo)body.append('photo',new Blob([fs.readFileSync('public/desk.png')]),'pic.png')
 return body
}
const start=time
const [entry,pic]=await (await request('user1',form(null,'original',true))).json()
assert.equal(entry.remaining,300000)
assert.equal((await request('user2',form(entry,'not mine'))).status,403)
assert.equal((await request('',form(entry,'no auth'))).status,401)
assert.equal((await (await request('user2')).json())[0].remaining,0)
time=start+299999
const [changed,pic2]=await (await request('user1',form(entry,'changed',true))).json()
assert.equal(changed.remaining,1)
assert.equal((await request('user1',undefined,pic.src)).status,404)
assert.equal((await request('user1',undefined,pic2.src)).status,200)
assert.equal((await request('user1',form(entry,'stale'))).status,409)
time++
const late=form(changed,'late');late.append('published',time)
assert.equal((await request('user1',late)).status,403)
assert.equal(await(await request('user2',undefined,'/api/note/'+entry.src)).text(),'changed')
const [other]=await (await request('user2',form(null,'',true))).json()
const count=m.size
delay=300001
assert.equal((await request('user2',form(other,'slow',true))).status,403)
assert.equal(m.size,count)
// Both people may add, move and remove decorations on old memories.
const decor={id:crypto.randomUUID(),page:pic2.src,x:20,y:30,kind:1}
const act=(user,piece)=>request(user,JSON.stringify(piece),'/api/decor')
assert.equal((await act('user2',decor)).status,200)
assert.equal((await act('user1',{...decor,x:55})).status,200)
assert.deepEqual(await(await request('user2',undefined,'/api/decor')).json(),[{...decor,x:55}])
assert.equal((await act('',{...decor,remove:true})).status,401)
assert.equal((await act('user2',{...decor,remove:true})).status,200)
assert.deepEqual(await(await request('user1',undefined,'/api/decor')).json(),[])
assert.equal((await act('user1',{...decor,id:crypto.randomUUID(),page:'1234567890123-'+crypto.randomUUID()})).status,404)
assert.equal((await request('user1',form(changed,'still locked'))).status,403)
console.log('PASS: author, stale revision, timestamps, 299999/300000 ms boundary, attachments, delayed upload, permanent shared decorations')
