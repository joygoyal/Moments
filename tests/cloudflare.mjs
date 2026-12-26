import assert from 'node:assert/strict'
import worker from '../cloudflare.js'

const env={API_ORIGIN:'https://api.example',ASSETS:{fetch:()=>new Response('app')}}
const ctx={waitUntil(){}}
const host='https://gravity.example'
const call=(path,init)=>worker.fetch(new Request(host+path,init),env,ctx)
const token='our_diary='+'a'.repeat(64)
const cookie=token+'; Secure; HttpOnly; SameSite=Lax; Path=/'
const original=globalThis.fetch
let sent
try{
 globalThis.fetch=async (url,options)=>{
  sent={url,options}
  return Response.json({ok:true},{headers:{'set-cookie':cookie}})
 }
 assert.equal(await (await call('/')).text(),'app')
 assert.equal((await call('/api/auth/login',{method:'POST',headers:{origin:'https://other.example'}})).status,403)
 assert.equal(sent,undefined)
 assert.deepEqual(await (await call('/api/session')).json(),{account:null,diary:null})
 assert.equal(sent.url.pathname,'/healthz')
 const response=await call('/api/album',{method:'POST',body:'example',headers:{origin:host,cookie:'other=secret; '+token,'x-scrapbook':'1'}})
 assert.equal(sent.url.href,env.API_ORIGIN+'/api/album')
 assert.equal(sent.options.headers.get('origin'),env.API_ORIGIN)
 assert.equal(sent.options.headers.get('cookie'),token)
 assert.equal(sent.options.headers.get('x-scrapbook'),'1')
 assert.equal(await new Response(sent.options.body).text(),'example')
 assert.equal(response.headers.get('set-cookie'),cookie)
 assert.match(response.headers.get('cache-control'),/no-store/)
 globalThis.fetch=async()=>new Response('Loading',{headers:{'content-type':'text/html'}})
 assert.equal((await call('/api/album')).status,503)
 console.log('PASS: Worker routing, origin checks, cookies, private API and startup response')
}finally{globalThis.fetch=original}
