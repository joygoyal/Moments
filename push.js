import webpush from 'web-push'
import {randomUUID,ECDH} from 'node:crypto'

const providers=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','push.services.mozilla.com','push.apple.com','notify.windows.com']
export function cleanSubscription(input){
 try{
  const url=new URL(input.endpoint)
  const {p256dh,auth}=input.keys
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.hash||url.href.length>2500||
    !providers.some(h=>url.hostname===h||url.hostname.endsWith('.'+h)))return null
  if(!/^[\w-]{87}$/.test(p256dh)||!/^[-\w]{22}$/.test(auth))return null
  ECDH.convertKey(Buffer.from(p256dh,'base64url'),'prime256v1')
  return {endpoint:url.href,keys:{p256dh,auth}}
 }catch{return null}
}
export async function createPush(bucket,send=webpush.sendNotification.bind(webpush)){
 const key='system/web-push-v1'
 if(!await bucket.head(key))await bucket.insertOnce(key,JSON.stringify(webpush.generateVAPIDKeys()))
 const keys=JSON.parse(Buffer.from((await bucket.get(key)).body).toString())
 const path=(user,id)=>'devices/'+user+'/'+id
 // A browser can change accounts after a session has expired.
 const owner=id=>'device-owner/'+id
 const remove=async(user,id)=>{
  if(!id)return
  const previous=(await bucket.head(owner(id)))?.customMetadata?.user
  if(previous)await bucket.delete(path(previous,id))
  if(user&&user!==previous)await bucket.delete(path(user,id))
  await bucket.delete(owner(id))
 }
 async function register(user,id,raw){
  const sub=cleanSubscription(raw)
  if(!sub)return null
  const devices=(await bucket.list({prefix:'devices/'+user+'/'})).objects
  const device=id||randomUUID()
  if(devices.length>=8&&!devices.some(d=>d.key===path(user,device)))return null
  const previous=(await bucket.head(owner(device)))?.customMetadata?.user
  if(previous&&previous!==user)await bucket.delete(path(previous,device))
  await bucket.put(owner(device),'1',{customMetadata:{user}})
  await bucket.put(path(user,device),JSON.stringify(sub))
  return device
 }
 async function notify(partner,origin,type='heart'){
  const devices=(await bucket.list({prefix:'devices/'+partner+'/'})).objects
  await Promise.allSettled(devices.map(async({key})=>{
   const row=await bucket.get(key)
   if(!row)return
   const sub=cleanSubscription(JSON.parse(Buffer.from(row.body).toString()))
   if(!sub)return
   try{
    await send(sub,JSON.stringify({type}),{TTL:3600,timeout:5000,urgency:'high',...(type==='heart'?{topic:'diary-heart'}:{}),
     vapidDetails:{...keys,subject:process.env.VAPID_SUBJECT||process.env.RENDER_EXTERNAL_URL||origin}})
   }catch(e){
    if([404,410].includes(e.statusCode)){
     if((await bucket.head(key))?.etag===row.etag)await remove(partner,key.split('/').at(-1))
    }else console.warn('Push delivery unavailable',e.statusCode||'network')
   }
  }))
 }
 return {notify,remove,register,publicKey:keys.publicKey,enabled:async(user,id)=>Boolean(id&&await bucket.head(path(user,id)))}
}

export async function pushRoute(req,res,user,device,push,read,send,hosted){
 const reply=(code,data)=>send(code,JSON.stringify(data),'application/json')
 if(!user)return reply(401,{})
 if(req.method==='GET')return reply(200,{key:push.publicKey,enabled:await push.enabled(user,device)})
 if(req.method!=='POST'||req.headers['x-scrapbook']!=='1')return reply(403,{})
 let data
 try{data=JSON.parse((await read(req,5000)).toString())}catch{return reply(400,{})}
 if(data?.off){await push.remove(user,device);return reply(200,{ok:true})}
 const id=await push.register(user,device,data)
 if(!id)return reply(400,{})
 res.setHeader('Set-Cookie','heart_device='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000'+(hosted?'; Secure':''))
 return reply(200,{ok:true})
}
