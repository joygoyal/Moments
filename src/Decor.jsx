import React,{useEffect,useRef,useState} from 'react'
export const Decor=React.createContext(null)
const labels=['Wild rose','Daisy','Brass clip','Ribbon','Fern','Heart','Gingham tape','Star']
function Charm({kind}){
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
export function Tray({d}){
 const current=d.rows.find(r=>r.id===d.selected)
 return <aside className="tray" aria-label="Decorations">
 <header>Decorate<button onClick={()=>d.toggle(false)} aria-label="Close decorations">×</button></header>
 <div>{labels.map((name,i)=><button key={name} title={name} aria-label={name} aria-pressed={d.kind===i&&!current} onClick={()=>{d.pick(i);d.select(null)}}><Charm kind={i}/></button>)}</div>
 <small>Tap a page to place. Drag to move.</small>
 {current&&<button className="remove" onClick={()=>d.save(current,true)}>Remove</button>}
 <output>{d.status}</output></aside>
}
export function Layer({page,aliases=[]}){
 const d=React.useContext(Decor),motion=useRef()
 function point(e){
  const b=e.currentTarget.getBoundingClientRect()
  return {x:Math.min(93,Math.max(7,100*(e.clientX-b.left)/b.width)),y:Math.min(94,Math.max(6,100*(e.clientY-b.top)/b.height))}
 }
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
 return <div className={'stickers'+(d.active?' edit':'')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
 {d.rows.filter(r=>r.page===page||aliases.includes(r.page)).map(r=><span key={r.id} data-piece={r.id} className={d.active&&r.id===d.selected?'chosen':''} style={{left:r.x+'%',top:r.y+'%'}}><Charm kind={r.kind}/></span>)}</div>
}
