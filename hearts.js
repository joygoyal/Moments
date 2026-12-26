// A single latest heart and acknowledgement per person, inside their diary.
export async function hearts(req,bucket,user,partner,name,reply,notify){
 if(!partner||partner===user)return reply({},403)
 const sent='hearts/'+user, incoming='hearts/'+partner, seen='seen/'+user
 const read=async key=>(await bucket.head(key))?.customMetadata
 if(req.method==='GET'){
  const [other,ack]=await Promise.all([read(incoming),read(seen)])
  return reply({heart:other&&other.id!==ack?.id?other:null})
 }
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||
    req.headers.get('x-scrapbook')!=='1')return reply({},403)
 const data=await req.json().catch(()=>null)
 if(data?.action==='seen'){
  if(!data.id||data.id!==(await read(incoming))?.id)return reply({},409)
  await bucket.put(seen,'1',{customMetadata:{id:data.id}})
 }else if(data?.action==='send'){
  const now=Date.now()
  if(now-Number((await read(sent))?.time)<30000)return reply({},429)
  await bucket.put(sent,'1',{customMetadata:{name,time:String(now),id:crypto.randomUUID()}})
  // Delivery is best effort. The in-app heart was already saved.
  if(notify)notify().catch(()=>console.warn('Push delivery unavailable'))
 }else return reply({},400)
 return reply({ok:true})
}
