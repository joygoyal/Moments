import React,{useEffect,useState} from 'react'

const available='serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const save=async body=>{
 const r=await fetch('/api/push',{method:'POST',headers:{'x-scrapbook':'1','Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!r.ok)throw Error()
}
export default function Bell(){
 const [config,set]=useState(),[busy,wait]=useState(false),[hint,tell]=useState('')
 useEffect(()=>{
  if(!available)return
  let live=true
  Promise.all([fetch('/api/push').then(r=>r.ok?r.json():Promise.reject()),navigator.serviceWorker.register('/heart-sw.js').then(()=>navigator.serviceWorker.ready)])
   .then(async([info,reg])=>{
    const sub=await reg.pushManager.getSubscription()
    if(live)set({...info,reg,enabled:info.enabled&&!!sub&&Notification.permission==='granted'})
   }).catch(()=>{if(live)set(null)})
  return ()=>{live=false}
 },[])
 async function toggle(){
  if(hint){tell('');return}
  if(!available)return tell('On iPhone, add the diary to your Home Screen and open it there. Otherwise use a browser with Web Push.')
  if(!config)return tell('Notifications unavailable. Reload and try again.')
  wait(true)
  try{
   const {reg,key,enabled}=config
   if(!enabled&&await Notification.requestPermission()!=='granted')return tell('Allow notifications in your browser settings to receive diary alerts.')
   let sub=await reg.pushManager.getSubscription()
   if(enabled){
    await save({off:true})
    set({...config,enabled:false})
    await sub?.unsubscribe()
    tell('Diary alerts off on this device.')
   }else{
    const bytes=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0))
    if(sub&&(!sub.options.applicationServerKey||String(new Uint8Array(sub.options.applicationServerKey))!==String(bytes))){await sub.unsubscribe();sub=null}
    sub??=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes})
    await save(sub.toJSON())
    set({...config,enabled:true})
    tell('Entry and heart alerts on for this device.')
   }
  }catch{tell('Couldn’t update alerts. Check permissions and try again.')}
  finally{wait(false)}
 }
 useEffect(()=>{const timer=setTimeout(()=>tell(''),5000);return ()=>clearTimeout(timer)},[hint])
 return <><button className="bell" disabled={busy} aria-pressed={!!config?.enabled} title={config?.enabled?'Turn off entry and heart notifications':'Turn on entry and heart notifications'} aria-label="Diary notifications" onClick={toggle}>
 <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 3 8H3c1-2 3-3 3-8M10 20q2 3 4 0M12 2v1"/>{config?.enabled&&<circle cx="18" cy="6" r="4" stroke="#fff4dd" fill="#b34849"/>}</svg></button>
 {hint&&<div role="status" className="heartNote bellHint">{hint}</div>}</>
}
