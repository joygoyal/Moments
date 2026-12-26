import Bell from './Bell'
import React,{useEffect,useState,useRef} from 'react'
import './thought.css'

export default function Thought({compact=false}){
 const [heart,show]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 const version=useRef(0)
 useEffect(()=>{
  let active=true
  async function check(){
   if(document.hidden)return
   const n=++version.current
   try{
    const r=await fetch('/api/heart')
    if(!r.ok)return
    const data=await r.json()
    if(active&&n===version.current)show(data.heart)
   }catch{}
  }
  check()
  const timer=setInterval(check,20000)
  document.addEventListener('visibilitychange',check)
  navigator.serviceWorker?.addEventListener('message',check)
  return ()=>{navigator.serviceWorker?.removeEventListener('message',check);active=false;clearInterval(timer);document.removeEventListener('visibilitychange',check)}
 },[])
 useEffect(()=>{
  if(!message)return
  const t=setTimeout(()=>setMessage(''),3500)
  return ()=>clearTimeout(t)
 },[message])
 async function act(action){
  if(busy)return
  setBusy(true)
  try{
   const r=await fetch('/api/heart',{method:'POST',headers:{'Content-Type':'application/json','x-scrapbook':'1'},body:JSON.stringify({action,id:heart?.id})})
   if(r.status===429)return setMessage('Your last heart was just sent.')
   if(!r.ok&&!(action==='seen'&&r.status===409))throw Error()
   if(action==='seen'){version.current++;show(null)}
   else setMessage('Heart sent ♥')
  }catch{setMessage('Couldn’t connect. Try again.')}
  finally{setBusy(false)}
 }
 return <div className={'thought '+(compact?'inside':'coverHeart')}>
  <button disabled={busy} className="sendHeart" onClick={()=>act('send')} aria-label="Send a thinking of you heart" title="Thinking of you"><b aria-hidden="true">♡</b>{!compact&&'Thinking of you'}</button>
  {!compact&&<Bell/>}
  <div role="status">{message?<div className="heartNote">{message}</div>:heart&&<div className="heartNote" key={heart.id}><strong>♥</strong> {heart.name} is thinking of you
   <time>{new Date(Number(heart.time)).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}</time>
   <button disabled={busy} onClick={()=>act('seen')} aria-label="Dismiss heart">×</button>
  </div>}</div>
 </div>
}
