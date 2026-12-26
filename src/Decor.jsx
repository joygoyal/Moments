import React,{useEffect,useRef,useState} from 'react'
export const Decor=React.createContext(null)
import {collection,unlocked} from '../collection.js'
const labels=collection.map(([name])=>name)
function Keepsake({kind}){
 return <svg viewBox="0 0 80 80" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round" stroke="#805236" strokeWidth="1.4">
 {kind===8?<g transform="rotate(-12 40 40)"><rect x="6" y="17" width="68" height="47" rx="3" fill="#ffe7bc"/><path d="M7 62L40 33 73 62M6 18L40 46 74 18" fill="#fff2d7"/><circle cx="40" cy="43" r="9" fill="#a53943"/><path d="M40 48C25 38 40 36 40 41C43 34 52 40 40 48" fill="#f1bf9b" stroke="none"/></g>
 :kind===9?<g><path d="M21 51Q43 30 41 10Q61 26 59 52" fill="none" stroke="#5e6b36" strokeWidth="3"/><path d="M41 10Q20 5 9 23Q30 24 41 10" fill="#799151"/>{[22,57].map(x=><g key={x}><circle cx={x} cy="55" r="15" fill="#ac384c"/><ellipse cx={x-5} cy="49" rx="4" ry="3" fill="#ffb29e" stroke="none"/></g>)}</g>
 :kind===10?<g fill="#f5c665"><path d="M48 6A34 34 0 1 0 73 54Q21 58 48 6Z"/><path d="M62 12L65 24 75 28 65 31 62 43 59 31 49 28 59 24Z"/></g>
 :kind===11?<g>{[1,-1].map(i=><g key={i} transform={'translate(40 0) scale('+i+' 1)'}><path d="M0 42Q-31 -11 -37 19Q-39 41 -20 43Q-40 59 -22 69Q-7 72 0 42" fill="#82a8ae"/><path d="M-2 43L-29 22M-3 44L-18 60M0 33Q0 20 -9 18" fill="none"/><circle cx="-24" cy="31" r="5" fill="#f6d49a"/></g>)}<ellipse cx="40" cy="43" rx="3" ry="14" fill="#624531"/></g>
 :kind===12?<g><path d="M40 75V35M40 73Q37 49 13 43Q16 64 40 73Q58 67 67 38Q43 49 40 73" fill="#819956" stroke="#526e42" strokeWidth="2"/><path d="M18 10L31 20 40 5 50 20 62 10Q65 45 40 44Q15 44 18 10Z" fill="#dc797b"/><path d="M25 43Q46 39 50 20" fill="none"/></g>
 :kind===13?<g><path d="M40 74C-24 12 24 12 40 20C60 11 102 21 40 74" fill="#d65c54"/><path d="M40 19L29 6 32 16 13 13 29 24 26 32 41 24 52 32 49 22 65 13 47 16 51 4Z" fill="#809751"/>{[23,34,46,57,30,41,51,40].map((x,i)=><ellipse key={i} cx={x} cy={i<4?36:i<7?46:57} rx="1.5" ry="2.6" fill="#ffe0a1" stroke="none"/>)}</g>
 :kind===14?<g><path d="M29 22Q39 17 30 8M44 20Q53 15 47 5" fill="none" stroke="#be9062" strokeWidth="3"/><ellipse cx="39" cy="64" rx="35" ry="6" fill="#84a29a"/><path d="M57 33Q88 26 69 48L55 53" fill="none" strokeWidth="5"/><path d="M8 31Q12 77 53 60Q60 55 62 31Z" fill="#fff0d1"/><ellipse cx="35" cy="31" rx="27" ry="6" fill="#b76b38"/><path d="M35 55Q17 42 35 45Q52 41 35 55" fill="#b84953"/></g>
 :<g>{[[25,26],[55,29],[38,56]].map(([x,y])=><g key={x} transform={'translate('+x+' '+y+')'}>{[0,72,144,216,288].map(a=><ellipse key={a} transform={'rotate('+a+')'} cy="-10" rx="7" ry="10" fill="#8da8ce" stroke="#536b94"/>) }<circle r="5" fill="#f0c358"/></g>)}</g>}
 </svg>
}

function Charm({kind}){
 if(kind>=8)return <Keepsake kind={kind}/>
 if(kind===6)return <i className="gingham"/>
 return <svg viewBox="0 0 80 80" aria-hidden="true">
 {kind<2?<g>{Array.from({length:kind?13:7},(_,i)=><ellipse key={i} cx="40" cy="23" rx={kind?6:13} ry="19" transform={'rotate('+i*360/(kind?13:7)+' 40 40)'} fill={kind?'#fffbea':i%2?'#cc726c':'#e99d8c'} stroke="#b27b6055"/>)}
 <circle cx="40" cy="40" r="11" fill="#ce8b32" stroke="#b87930"/>{Array.from({length:8},(_,i)=><circle key={i} transform={'rotate('+45*i+' 40 40)'} cx="40" cy="33" r="1.7" fill="#ffd882"/>)}</g>
 :kind===2?<g transform="rotate(26 40 40)">{['#925d26','#fbe18c'].map((color,i)=><path key={color} d="M53 53V19C53 0 25 0 25 19V61C25 78 46 78 46 62V22C46 14 34 14 34 22V56" stroke={color} strokeWidth={i?2:5} fill="none" strokeLinecap="round"/>)}</g>
 :kind===3?<g fill="#a74147" stroke="#80343d"><path d="M40 35Q7 -7 6 22T40 35Q79 58 73 20T40 35M38 34Q26 58 10 61L23 64L24 75Q40 59 40 37Q45 64 57 74L58 63L70 61Q53 53 42 34"/><circle cx="40" cy="34" r="8" fill="#c46062"/></g>
 :kind===4?<g stroke="#506542" fill="#83926a"><path d="M17 76Q39 31 63 8" fill="none" strokeWidth="2"/>{[0,1,2,3].map(i=><path transform={'translate('+i*10+' '+(-i*14)+')'} key={i} d="M24 63Q9 53 21 38Q30 47 24 63Q38 47 50 56Q42 69 24 63"/>)}</g>
 :<path stroke="#fff6de" strokeWidth="4" fill={kind===5?'#b34b4e':'#dbab4e'} d={kind===5?'M40 70C-27 22 23 -6 40 24C63 -8 102 30 40 70Z':'M40 4L51 28L77 31L57 49L63 75L40 62L16 75L22 49L3 31L30 28Z'}/>}
 </svg>
}
export function useDecor(){
 const [rows,set]=useState([]),[active,toggle]=useState(false),[kind,pick]=useState(0),[selected,select]=useState(null),[status,say]=useState('')
 const revision=useRef(0),busy=useRef(false)
 useEffect(()=>{
  async function refresh(){
    if(document.hidden)return
   const n=revision.current
   try{
    const data=await (await fetch('/api/decor')).json()
    if(!Array.isArray(data))throw Error()
    if(!busy.current&&n===revision.current)set(data)
   }catch{if(!import.meta.env.DEV)say('Couldn’t load decorations.')}
  }
  refresh();const timer=setInterval(refresh,30000)
  return ()=>clearInterval(timer)
 },[])
 async function save(piece,remove=false){
  if(busy.current)return
  busy.current=true;revision.current++
  const next=rows.filter(r=>r.id!==piece.id)
  if(!remove)next.push(piece)
  set(next);select(remove?null:piece.id);say('Saving…')
  try{
   const res=await fetch('/api/decor',{method:'POST',headers:{'x-scrapbook':'1','content-type':'application/json'},body:JSON.stringify({...piece,remove})})
   if(!res.ok||!(await res.json()).ok)throw Error()
   say('Saved')
  }catch{if(import.meta.env.DEV)say('Preview only');else{set(rows);say('Couldn’t save. Try again.')}}
  finally{busy.current=false}
 }
 return {rows,active,toggle,kind,pick,selected,select,save,status,say}
}
export function Tray({d,count}){
 const drag=useRef(null),suppress=useRef(false)
 function clear(){
  const m=drag.current
  if(m?.frame)cancelAnimationFrame(m.frame)
  m?.ghost?.remove()
  drag.current=null
 }
 useEffect(()=>clear,[])
 function start(e,kind){
  if(!e.isPrimary||e.button!==0||drag.current)return
  suppress.current=false
  e.currentTarget.setPointerCapture(e.pointerId)
  drag.current={id:e.pointerId,kind,x:e.clientX,y:e.clientY}
 }
 function move(e){
  const m=drag.current
  if(!m||m.id!==e.pointerId)return
  if(!m.ghost){
   if(Math.hypot(e.clientX-m.x,e.clientY-m.y)<6)return
   suppress.current=true
   m.ghost=document.createElement('div')
   m.ghost.className='charmGhost'
   m.ghost.setAttribute('aria-hidden','true')
   m.ghost.append(e.currentTarget.firstElementChild.cloneNode(true))
   e.currentTarget.closest('dialog').append(m.ghost)
  }
  m.x=e.clientX;m.y=e.clientY
  if(!m.frame)m.frame=requestAnimationFrame(()=>{
   m.frame=0
   m.ghost.style.transform='translate3d('+m.x+'px,'+m.y+'px,0) translate(-50%,-50%) rotate(-9deg)'
  })
 }
 function drop(e){
  const m=drag.current
  if(!m||m.id!==e.pointerId)return
  clear()
  if(!m.ghost||e.type!=='pointerup')return
  const layer=document.elementFromPoint(e.clientX,e.clientY)?.closest('.stickers.edit')
  if(!layer)return
  d.pick(m.kind)
  d.save({id:crypto.randomUUID(),page:layer.dataset.page,kind:m.kind,...point(e,layer)})
 }
 const available=unlocked(count),next=collection[available]
 const current=d.rows.find(r=>r.id===d.selected)
 return <aside className="tray" aria-label="Decorations">
 <header>Decorate<button onClick={()=>d.toggle(false)} aria-label="Close decorations">×</button></header>
 <div>{labels.slice(0,available).map((name,i)=><button key={name} title={name} aria-label={name} aria-pressed={d.kind===i&&!current} onPointerDown={e=>start(e,i)} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onLostPointerCapture={drop}
 onClick={e=>{if(e.detail&&suppress.current)return;d.pick(i);d.select(null)}}><Charm kind={i}/></button>)}</div>
 <small className="progressNote">{next?next[0]+' in '+(next[1]-count)+' more '+(next[1]-count===1?'entry':'entries'):'All 16 collected'}</small>
 <small>Drag onto a page or tap to place.</small>
 {current&&<button className="remove" onClick={()=>d.save(current,true)}>Remove</button>}
 <output>{d.status}</output></aside>
}
 function point(e,layer=e.currentTarget){
  const b=layer.getBoundingClientRect()
  return {x:Math.min(93,Math.max(7,100*(e.clientX-b.left)/b.width)),y:Math.min(94,Math.max(6,100*(e.clientY-b.top)/b.height))}
 }
export function Layer({page,aliases=[]}){
 const d=React.useContext(Decor),motion=useRef()
 function down(e){
  if(!d.active||!e.isPrimary||e.button!==0)return
  e.stopPropagation()
  const target=e.target.closest('[data-piece]')
  const piece=d.rows.find(r=>r.id===target?.dataset.piece)
  motion.current={piece,target,id:e.pointerId}
  e.currentTarget.setPointerCapture(e.pointerId)
 }
 function move(e){
  const m=motion.current
  if(!m?.target||m.id!==e.pointerId)return
  const {x,y}=point(e)
  Object.assign(m.target.style,{left:x+'%',top:y+'%'})
 }
 function up(e){
  const m=motion.current
  if(!m||m.id!==e.pointerId)return
  motion.current=null
  if(m.piece&&e.type==='pointercancel'){Object.assign(m.target.style,{left:m.piece.x+'%',top:m.piece.y+'%'});return}
  if(e.type==='pointerup')d.save({...(m.piece||{id:crypto.randomUUID(),page,kind:d.kind}),...point(e)})
 }
 return <div data-page={page} className={'stickers'+(d.active?' edit':'')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
 {d.rows.filter(r=>r.page===page||aliases.includes(r.page)).map(r=><span key={r.id} data-piece={r.id} className={d.active&&r.id===d.selected?'chosen':''} style={{left:r.x+'%',top:r.y+'%'}}><Charm kind={r.kind}/></span>)}</div>
}
