import React,{useEffect,useState} from 'react'

// Keep decoded previews in memory only for this signed-in visit.
const cache=new Map()
let first
function discard(src){
 const entry=cache.get(src)
 entry.controller.abort()
 if(entry.url)URL.revokeObjectURL(entry.url)
 cache.delete(src)
}
function decode(entry){
 if(entry.img||!entry.url)return
 entry.img=new Image()
 entry.img.src=entry.url
 entry.img.decode().catch(()=>{})
}
function warm(src,priority='low'){
 const existing=cache.get(src)
 if(existing){
  cache.delete(src)
  cache.set(src,existing)
  decode(existing)
  return existing.promise
 }
 const controller=new AbortController()
 const entry={controller}
 cache.set(src,entry)
 entry.promise=fetch(src.replace('/photo/','/preview/'),{priority,signal:controller.signal})
  .then(async response=>{
   if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))throw Error()
   const blob=await response.blob()
   if(controller.signal.aborted)return
   entry.url=URL.createObjectURL(blob)
   entry.size=blob.size
   decode(entry)
   return entry.url
  }).catch(()=>{
   if(cache.get(src)===entry)discard(src)
   return src
  })
 return entry.promise
}
export function preload(pages,pos,step,rows){
 const nearby=pages.slice(Math.max(0,pos-step),pos+3*step).flat()
 const keep=new Set(nearby.map(item=>item.note?item.coverPhoto?.src:item.src).filter(Boolean))
 const current=new Set(rows.filter(row=>row.photo).map(row=>row.src))
 let spareBytes=0
 for(const [src,entry] of [...cache].reverse()){
  if(keep.has(src))continue
  entry.img=null
  if(!current.has(src)||!entry.url||(spareBytes+=entry.size)>12*1024*1024)discard(src)
 }
 for(const src of keep)warm(src)
}
async function album(signal){
 const response=await fetch('/api/album',{signal})
 const rows=await response.json()
 if(!response.ok||!Array.isArray(rows))throw Error()
 return rows
}
export function prepareCover(){
 const controller=new AbortController()
 const batch={time:Date.now()}
 first=batch
 batch.rows=album(controller.signal).then(rows=>{
  if(first===batch)rows.filter(r=>!r.note).slice(0,4).forEach(r=>warm(r.src))
  return rows
 }).catch(()=>null)
 return ()=>{
  first=null
  controller.abort()
  for(const src of cache.keys())discard(src)
 }
}
export async function loadAlbum(signal){
 const batch=first
 first=null
 if(batch&&Date.now()-batch.time<10000){
  const rows=await batch.rows
  if(rows)return rows.map(row=>({...row,remaining:Math.max(0,row.remaining-(Date.now()-batch.time))}))
 }
 return album(signal)
}
export default function Preview({src,...props}){
 const [url,setUrl]=useState(()=>cache.get(src)?.url)
 useEffect(()=>{
  let active=true
  warm(src,'high').then(value=>{if(active)setUrl(value)})
  return ()=>{active=false}
 },[src])
 return <img {...props} src={url} decoding="async" onLoad={e=>e.currentTarget.classList.add('ready')}/>
}
let queue=Promise.resolve()
export function makePreview(file){
 const task=queue.then(async()=>{
  if(file.size>12582912)return
  const bitmap=await createImageBitmap(file)
  try{
   const scale=Math.min(1,800/Math.max(bitmap.width,bitmap.height))
   const canvas=document.createElement('canvas')
   canvas.width=Math.max(1,Math.round(bitmap.width*scale))
   canvas.height=Math.max(1,Math.round(bitmap.height*scale))
   canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
   const encode=(type,quality)=>new Promise(resolve=>canvas.toBlob(resolve,type,quality))
   let blob=await encode('image/webp',.8)
   if(blob?.type!=='image/webp'){
    const ctx=canvas.getContext('2d')
    ctx.globalCompositeOperation='destination-over'
    ctx.fillStyle='#fffdf6'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    blob=await encode('image/jpeg',.8)
   }
   if(blob?.size>196608)blob=await encode(blob.type,.62)
   if(['image/webp','image/jpeg'].includes(blob?.type)&&blob.size<=196608&&blob.size<file.size)return blob
  }finally{bitmap.close()}
 }).catch(()=>null)
 queue=task
 return task
}

export function seed(src,blob){
 if(cache.has(src)||!blob)return
 const url=URL.createObjectURL(blob)
 cache.set(src,{url,size:blob.size,promise:Promise.resolve(url),controller:new AbortController()})
}
