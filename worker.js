import {preview} from './previews.js'
import {hearts} from './hearts.js'
import {collection,unlocked} from './collection.js'
const windowMs=300000
const locked=()=>json({error:'The five-minute window has closed. This entry is locked.'},403)
const editable=(meta,user)=>meta?.owner===user&&Date.now()<Number(meta.published)+windowMs
const attachments=meta=>meta.photos?JSON.parse(meta.photos):Array.from({length:Number(meta.count)},(_,i)=>String(i))
const entryRows=(entry,meta,user)=>{
 const {by,date,revision}=meta
 const info={entry,by,date,revision,remaining:editable(meta,user)?Math.max(0,Number(meta.published)+windowMs-Date.now()):0}
 return [...(meta.note==='yes'?[{...info,src:entry,note:true}]:[]),...attachments(meta).map(id=>({...info,photo:id,src:'/api/photo/'+entry+'-'+id,alt:'Photo from '+date,caption:meta.captions?.[id]||''}))]
}
const entryPattern=/^\d{13}-[a-f0-9-]{36}$/
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'}
const json=(data,status=200)=>Response.json(data,{status,headers})
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname
 const user=env.user
 if(!user)return json({error:'Sign in to use the diary.'},401)
 const bucket=env.BUCKET
 if(path==='/api/heart')return hearts(req,bucket,user,env.partner,env.signature||user,json,env.notify)
 if(path==='/api/decor'){
   if(req.method==='GET'){
    const rows=[]
    let cursor
    do{
      const res=await bucket.list({prefix:'decor/',include:['customMetadata'],cursor})
      for(const obj of res.objects)rows.push(JSON.parse(obj.customMetadata.data))
      cursor=res.truncated?res.cursor:undefined
    }while(cursor)
    return json(rows)
   }
   if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('x-scrapbook')!=='1')return json({},403)
   const {id,page,x,y,kind,remove}=await req.json()
   if(typeof id!=='string'||!/^[-a-f0-9]{36}$/.test(id))return json({},400)
   const key='decor/'+id
   const existing=await bucket.head(key)
   const prior=existing&&JSON.parse(existing.customMetadata.data)
   if(prior&&prior.page!==page)return json({},403)
   if(typeof page!=='string')return json({},400)
   {
    const entry=page.replace(/^\/api\/photo\//,'').slice(0,50)
    if(!entryPattern.test(entry))return json({},400)
    const obj=await bucket.head('entries/'+entry)
    // Decoration is shared and independent of a memory's author/edit deadline.
    if(!obj)return json({error:'This memory does not exist.'},404)
   }
   if(remove){await bucket.delete(key);return json({ok:true})}
   if(typeof page!=='string'||!/^[-a-zA-Z0-9./_]{1,140}$/.test(page)||![x,y].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||!Number.isInteger(kind)||kind<0||kind>=collection.length)return json({},400)
   if(kind>=8){
    const entries=await bucket.list({prefix:'entries/'})
    if(kind>=unlocked(entries.objects.length))return json({error:'This decoration has not unlocked yet.'},403)
   }
   const data=JSON.stringify({id,page,x,y,kind})
   await bucket.put(key,data,{customMetadata:{data}})
   return json({ok:true})
 }
 if(path==='/api/album'&&req.method==='GET'){
   const items=[]
   let cursor
   do{
     const res=await bucket.list({prefix:'entries/',includeBody:true,cursor,include:['customMetadata']})
     for(const obj of res.objects){
      const rows=entryRows(obj.key.slice(8),obj.customMetadata,user)
      if(rows[0]?.note&&obj.body instanceof Uint8Array)rows[0].noteText=new TextDecoder().decode(obj.body)
      items.push(...rows)
     }
     cursor=res.truncated?res.cursor:undefined
   }while(cursor)
   return json(items)
 }
 if(path==='/api/album'&&req.method==='POST'){
   if(req.headers.get('origin')!==url.origin||req.headers.get('x-scrapbook')!=='1')return json({},403)
   if(Number(req.headers.get('content-length'))>52*1024*1024)return json({error:'Choose fewer photos at once.'},413)
   const data=await req.formData(),date=data.get('date'),by=env.signature,note=String(data.get('note')||'').trim(),files=data.getAll('photo')
   const editing=data.has('entry')
   const draft=data.get('draft')
   const key=editing?data.get('entry'):(draft??(Date.now()+'-'+crypto.randomUUID()))
   if(typeof key!=='string'||!entryPattern.test(key))return json({},400)
   if(!editing&&draft&&await bucket.head('entries/'+key))return json({exists:true},409)
   const previous=editing?await bucket.head('entries/'+key):null
   const meta=previous?.customMetadata
   if(editing&&!editable(meta,user))return locked()
   if(editing&&meta.revision!==data.get('revision'))return json({error:'This entry changed on another device. Reopen it to edit.'},409)
   const keep=data.getAll('keep'),original=editing?attachments(meta):[]
   if(keep.some(id=>!original.includes(id))||new Set(keep).size!==keep.length)return json({},400)
   if((typeof by!=='string'||by.length<1||by.length>40)||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||note.length>4000||files.length+keep.length>8||(!note&&!files.length&&!keep.length))return json({error:'Check your entry and date.'},400)
   const captions=data.getAll('caption')
   if((captions.length&&captions.length!==keep.length+files.length)||captions.some(c=>typeof c!=='string'||c.length>100))
    return json({error:'Use up to 100 characters per caption.'},400)
   const types=[]
   for(const f of files){
    if(!f.size||f.size>12582912)return json({error:'Choose photos up to 12 MB each.'},413)
    const sig=String.fromCharCode(...new Uint8Array(await f.slice(0,12).arrayBuffer()))
    const type=sig.startsWith('RIFF')&&sig.slice(8)==='WEBP'?'image/webp':sig.startsWith('\xff\xd8\xff')?'image/jpeg':sig.startsWith('\x89PNG\r\n\x1a\n')?'image/png':null
    if(!type)return json({error:'Use JPEG, PNG or WebP.'},400)
    types.push(type)
   }
   const added=[],pathFor=id=>'photos/'+key+'-'+id
   let committed=false
   try{
    for(let i=0;i<files.length;i++){
     const id=crypto.randomUUID().replaceAll('-','')
     await bucket.put(pathFor(id),await files[i].arrayBuffer(),{httpMetadata:{contentType:types[i]}})
     added.push(id)
    }
    const next={date,by,owner:user,revision:crypto.randomUUID(),published:meta?.published||String(Date.now()),note:note?'yes':'no',photos:JSON.stringify([...keep,...added])}
    next.captions=Object.fromEntries([...keep,...added].map((id,i)=>[id,captions[i]?.trim()??meta?.captions?.[id]??'']))
    if(editing&&!editable(meta,user))return locked()
    const result=await bucket.put('entries/'+key,note||' ',{customMetadata:next,createOnly:!editing,...(editing?{onlyIf:{etagMatches:previous.etag}}:{})})
    if(!result&&!editing)return json({exists:true},409)
    if(!result)return editing&&!editable(meta,user)?locked():json({error:'This entry changed. Reopen it to edit.'},409)
    committed=true
    if(!editing&&env.partner&&env.notify){
     Promise.resolve().then(()=>env.notify('entry')).catch(()=>console.warn('Entry alert unavailable'))
    }
    await Promise.allSettled(original.filter(id=>!keep.includes(id)).map(id=>bucket.delete(pathFor(id))))
    return json(entryRows(key,next,user),editing?200:201)
   }finally{
    if(!committed)await Promise.allSettled(added.map(id=>bucket.delete(pathFor(id))))
   }
 }
 if(req.method==='GET'&&/^\/api\/(photo|preview|note)\/[0-9]+-[0-9a-f-]+$/.test(path)){
   const note=path.startsWith('/api/note/')
   const key=(note?'entries/':'photos/')+path.split('/').pop()
   const obj=path.startsWith('/api/preview/')?await preview(bucket,key):await bucket.get(key)
   if(obj)return new Response(obj.body,{headers:{...headers,'content-type':note?'text/plain;charset=utf-8':obj.httpMetadata.contentType}})
 }
 return json({},404)
}}
