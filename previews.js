import sharp from 'sharp'

sharp.cache({memory:16,files:0,items:24})
sharp.concurrency(1)
const previews=new Map()
let bytes=0

export async function preview(bucket,key){
 // Resolve the photo inside the authenticated diary before consulting the cache.
 const meta=await bucket.head(key)
 if(!meta)return null
 if(previews.has(meta.etag))return previews.get(meta.etag)
 const original=await bucket.get(key)
 if(!original)return null
 try{
  const body=await sharp(original.body,{limitInputPixels:48000000})
   .rotate().resize(640,640,{fit:'inside',withoutEnlargement:true})
   .webp({quality:78,effort:2}).toBuffer()
  if(body.length>=original.body.length)return original
  const result={body,httpMetadata:{contentType:'image/webp'}}
  if(!previews.has(original.etag)){
   previews.set(original.etag,result)
   bytes+=body.length
   while(bytes>16*1024*1024||previews.size>256){
    const first=previews.keys().next().value
    bytes-=previews.get(first).body.length
    previews.delete(first)
   }
  }
  return result
 }catch{return original}
}
