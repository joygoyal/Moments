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
function warm(src){
 if(cache.has(src))return cache.get(src).promise
 const controller=new AbortController()
 const entry={controller}
 cache.set(src,entry)
 entry.promise=fetch(src.replace('/photo/','/preview/'),{signal:controller.signal})
  .then(async response=>{
   if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))throw Error()
   const blob=await response.blob()
   if(controller.signal.aborted)return
   entry.url=URL.createObjectURL(blob)
   entry.img=new Image()
   entry.img.src=entry.url
   await entry.img.decode()
   return entry.url
  }).catch(()=>{
   if(cache.get(src)===entry)discard(src)
   return src
  })
 return entry.promise
}
export function preload(pages,pos,step){
 const nearby=pages.slice(Math.max(0,pos-step),pos+3*step).flat()
 const keep=new Set(nearby.map(item=>item.note?item.coverPhoto?.src:item.src).filter(Boolean))
 for(const src of cache.keys())if(!keep.has(src))discard(src)
 keep.forEach(warm)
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
  warm(src).then(value=>{if(active)setUrl(value)})
  return ()=>{active=false}
 },[src])
 return <img {...props} src={url} decoding="async" onLoad={e=>e.currentTarget.classList.add('ready')}/>
}
