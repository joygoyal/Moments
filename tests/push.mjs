import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import webpush from 'web-push'
import {openDiary} from '../storage.js'
import {createPush,cleanSubscription} from '../push.js'
import {hearts} from '../hearts.js'
const dir=mkdtempSync(join(tmpdir(),'push-test-'))
const store=openDiary(dir)
try{
 const delivered=[],events=[]
 const push=await createPush(store,async(sub,payload,options)=>{
  const req=webpush.generateRequestDetails(sub,payload,options)
  assert.ok(req.headers.Authorization)
  assert.ok(req.body.length)
  events.push(JSON.parse(payload).type)
  delivered.push(sub.endpoint)
  if(sub.endpoint.endsWith('expired'))throw {statusCode:410}
 })
 assert.equal((await createPush(store)).publicKey,push.publicKey)
 const subscription=path=>({endpoint:'https://fcm.googleapis.com/fcm/send/'+path,keys:{auth:randomBytes(16).toString('base64url'),p256dh:webpush.generateVAPIDKeys().publicKey}})
 for(const endpoint of ['http://fcm.googleapis.com','https://localhost','https://fcm.googleapis.com.example.org','https://127.0.0.1','https://example.com'])assert.equal(cleanSubscription({...subscription('x'),endpoint}),null)
 const id=await push.register('two',null,subscription('partner'))
 assert.ok(id)
 const dead=await push.register('two',null,subscription('expired'))
 await push.register('three',null,subscription('unrelated'))
 const origin='https://diary.example.org'
 const req=new Request(origin+'/api/heart',{method:'POST',headers:{origin,'x-scrapbook':'1'},body:JSON.stringify({action:'send'})})
 let task
 await hearts(req,store,'one','two','Name',()=>true,()=>task=push.notify('two',origin))
 await task
 assert.deepEqual(delivered.map(url=>url.split('/').pop()).sort(),['expired','partner'])
 assert.equal(await push.enabled('two',dead),false)
 assert.equal(await push.enabled('two',id),true)
 await push.notify('two',origin,'entry')
 assert.deepEqual(events,['heart','heart','entry'])
 assert.equal(delivered.at(-1),subscription('partner').endpoint)
 await push.remove('two',id)
 assert.equal(await push.enabled('two',id),false)
 console.log('PASS: persistent keys, encrypted push request, partner delivery, opt-out, expired subscriptions')
}finally{store.close();rmSync(dir,{recursive:true,force:true})}
