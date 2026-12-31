import {collectPreviews,sendEntry,findSaved} from './save'
import Preview,{preload,loadAlbum,makePreview,seed} from './Preview'
import {track} from "./fold"
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import './book.css'
import Thought from './Thought'
import {Decor,useDecor,Tray,Layer} from './Decor'

function Bloom({tint}){
 return <span className="pressed" aria-hidden="true" style={{'--petal':tint}}>{Array.from({length:12},(_,i)=><i key={i} style={{transform:'rotate('+i*30+'deg)'}}/>)}<b/></span>
}
import {pagesFor,pageContains} from './pages'
const ornaments=['flower','stars','clip','stamp','heart','goldstar','dots','rose']
const initial=name=>Array.from(name.trim())[0]?.toUpperCase()
function Photo({item,zoom,edit,showEdit=true,corner=false}){
 return <div className={corner?'corner-photo':'photo-frame'}>
  <button className="snap settle" onClick={e=>zoom(item,e.currentTarget.querySelector("img"))} aria-label={'Enlarge '+item.alt}>
   <Preview key={item.src} draggable="false" src={item.src} alt={item.alt} style={{objectFit:'contain'}}/>
   <span dir="auto" title={item.by}>— {item.by}</span>
   <i aria-hidden="true" className="fastener settle"/>
  </button>
  {showEdit&&<Edit item={item} edit={edit}/>}
 </div>
}
function Leaf({items,index,side,zoom,add,edit}){
 const pair=items?.length===2
 const date=items?.[0].date
 const note=items?.[0].note?items[0]:null
 const aliases=items?.flatMap(item=>[item.src,...(item.noteItem?[item.noteItem.src]:[])])||[]
 return <div className={'scrap leaf-'+side+' theme'+index%4+(pair?' pair':' solo')+(note?' note-page':'')}>
  <div className="scrap-grid"/>
  {items&&<Layer page={items[0].src} aliases={aliases}/>}
  {items?<><div className="scrap-label settle">{date?.includes('-')?new Date(date+'T00:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):date||'For us'}</div>
  {note?<Note key={note.src+':'+note.revision} item={note} zoom={zoom} edit={edit}/>:items.map((item,j)=>{
   const n=(index*3+j)%8
   const deco=ornaments[n]
   const associated=item.noteItem
   return <div key={item.src} className={'moment '+deco+(j?' lower':'')+((index%3===2)!==!!j?' mirrored':'')+(associated?' with-memory':'')} style={{'--angle':[-5,4,3,-3,5,2,-4,-2][n]+'deg'}}>
    <Photo item={item} zoom={zoom} edit={edit} showEdit={items.findIndex(r=>r.entry===item.entry)===j}/>
    <div className={'memo settle'+(associated?' memory-text':'')}>{associated?associated.noteText:(item.caption||'♡')}</div>
    <div className="token settle" aria-hidden="true">{[0,4,7].includes(n)?<Bloom tint={['#cd646d','#deb44a','#de8796'][n===0?0:n===4?1:2]}/>:n===3?<b>♡</b>:['','✧ ✦','♡','','','✩','♡ ♡'][n]}</div>
   </div>
  })}</>:<div className="scrap-last settle">{add?<><Bloom tint="#df8790"/><strong>{index===0?'Our first page':'To be continued…'}</strong><p>There’s room for all the little moments yet to come.</p><button onClick={add}>+ New entry</button></>:<strong>♡</strong>}</div>}
 </div>
}
const notes=new Map()
const cacheKey=item=>item.src+':'+item.revision
async function readNote(item){
 if(item.noteText!==undefined)return item.noteText
 const key=cacheKey(item)
 if(!notes.has(key)){
  const res=await fetch('/api/note/'+item.src)
  if(!res.ok)throw Error()
  notes.set(key,await res.text())
 }
 return notes.get(key)
}
async function hydrateNotes(rows){
 // Batch note reads so older entries work without a database migration.
 const pending=rows.filter(row=>row.note)
 const bodies=new Map()
 for(let i=0;i<pending.length;i+=8){
  await Promise.all(pending.slice(i,i+8).map(async row=>{
   try{bodies.set(row.src,await readNote(row))}catch{}
  }))
 }
 return rows.map(row=>row.note?{...row,noteText:bodies.get(row.src)}:row)
}
function Note({item,zoom,edit}){
 const [body,setBody]=useState(item.noteText??notes.get(cacheKey(item)))
 useEffect(()=>{
  let active=true
  readNote(item).then(t=>{if(active)setBody(t)}).catch(()=>{if(active)setBody('Couldn’t load this note. Please reopen the diary.')})
  return ()=>{active=false}
 },[item.src,item.revision])
 return <>
  {!item.coverPhoto&&<div className="note-edit"><Edit item={item} edit={edit}/></div>}
  <article tabIndex={0} className="writing">
   {item.coverPhoto&&<Photo item={item.coverPhoto} zoom={zoom} edit={edit} corner/>}
   {body??'Reading…'}<footer>— {initial(item.by)}</footer>
  </article>
 </>
}
function useLeft(until){
 const [now,tick]=useState(Date.now)
 useEffect(()=>{
  if(!until||until<=Date.now()){tick(Date.now());return}
  const timer=setInterval(()=>{tick(Date.now());if(until<=Date.now())clearInterval(timer)},500)
  return ()=>clearInterval(timer)
 },[until])
 return Math.max(0,Math.ceil(((until||0)-now)/1000))
}
function Edit({item,edit}){
 const left=useLeft(item.until)
 if(!left)return null
 return <button type="button" className="editEntry" aria-label="Edit memory" title="Edit memory" onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();edit(item)}}>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 5 5 5M4 20l4.5-1 12-12a2.1 2.1 0 0 0-3-3l-12 12L4 20Z"/></svg>
 </button>
}
function Upload({done,back,editing,account}){
 const entry=editing?.[0],written=editing?.find(r=>r.note)
 const left=useLeft(entry?.until),expired=entry&&!left
 const [kept,setKept]=useState(()=>editing?.filter(r=>!r.note)||[])
 const [files,setFiles]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const [loading,setLoading]=useState(!!written)
 const today=new Date()
 const date=entry?.date||new Date(today-today.getTimezoneOffset()*60000).toISOString().slice(0,10)
 const [note,setNote]=useState('')
 const by=account.name
 const photos=[...kept,...files]
 const [status,setStatus]=useState('')
 const attempt=useRef(null),pending=useRef(null)
 useEffect(()=>()=>attempt.current?.abort(),[])
 function removePhoto(photo){
  if(photos.length===1&&!note)setNote(photo.caption||'')
  if(photo.src)setKept(old=>old.filter(item=>item!==photo))
  else setFiles(old=>old.filter(item=>item!==photo))
 }
 function changeCaption(photo,caption){
  const update=photo.src?setKept:setFiles
  update(old=>old.map(item=>item===photo?{...item,caption}:item))
 }

 const urls=useRef([])
 useEffect(()=>()=>urls.current.forEach(url=>URL.revokeObjectURL(url)),[])
 useEffect(()=>{
  if(written)readNote(written).then(t=>{setNote(t);setLoading(false)}).catch(()=>setError('Unable to load your note. Go back and reopen it.'))
 },[])
 const disabled=busy||expired||loading
 async function submit(e){
  e.preventDefault()
  if(disabled)return
  const data=new FormData(e.currentTarget)
  if(entry){
   data.append('entry',entry.entry);data.append('revision',entry.revision||'')
   kept.forEach(row=>data.append('keep',row.photo))
  }
  if(files.length+kept.length>8||files.reduce((s,f)=>s+f.file.size,0)>50*1024*1024)return setError('Choose up to eight photos, 50 MB of new uploads total.')
  if(files.some(f=>f.file.size>12582912))return setError('Each photo can be up to 12 MB.')
  for(const f of files)data.append('photo',f.file)
  const controller=new AbortController()
  attempt.current=controller
  setBusy(true)
  setStatus('Preparing…')
  setError('')
  try{
   if(!entry){
    if(pending.current){
     setStatus('Checking save…')
     const saved=await findSaved(pending.current)
     if(saved.length){
      done(saved)
      return
     }
    }
    pending.current??=Date.now()+'-'+crypto.randomUUID()
    data.append('draft',pending.current)
   }
   const previews=await collectPreviews(files)
   if(controller.signal.aborted)throw Error('Upload stopped. Your draft is here.')
   setStatus(files.length?'Uploading…':'Saving entry…')
   const rows=await sendEntry(data,setStatus,controller.signal)
   if(!rows){
    const saved=await findSaved(pending.current)
    if(!saved.length)throw Error('Couldn’t confirm the save. Please retry.')
    done(saved)
    return
   }
   if(note.trim())notes.set(cacheKey(rows[0]),note.trim())
   rows.filter(row=>row.photo).slice(kept.length).forEach((row,i)=>seed(row.src,previews[i]))
   done(rows)
  }catch(err){
   setError(err.name==='TimeoutError'?'Connection timed out. Your draft is here. Please retry.':err.message)
  }finally{
   attempt.current=null
   setBusy(false)
   setStatus('')
  }
 }
 const noteField=<textarea aria-label="Diary note" name="note" readOnly={disabled} placeholder="What do you want to remember?" maxLength={4000} value={note} onChange={e=>setNote(e.target.value)}/>
 return <form className="scrap-form" onSubmit={submit}>
  <h2>{entry?'Edit entry':'A new entry'}</h2>
  {expired&&<p className="deadline" role="status">This memory is now locked.</p>}
  <fieldset disabled={disabled}>
  <label>Date<input type="date" name="date" required defaultValue={date}/></label>

  <span className="autoSign" dir="auto">— {by}</span>
  </fieldset>
  {!photos.length?noteField:note&&<details className="savedNote"><summary>Diary note</summary>{noteField}</details>}
  <label className="photoPicker">{photos.length?"+ Add more photos":"+ Add photos"}<input type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={disabled} onChange={e=>{
   if(e.target.files.length+kept.length+files.length>8){
    e.target.value='';setError('Choose up to eight photos.');return
   }
   setError('')
   const batch=Array.from(e.target.files,file=>{const url=URL.createObjectURL(file);urls.current.push(url);return {file,url,preview:makePreview(file)}})
   if(!entry&&!photos.length&&batch.length&&note.length<=100&&!note.includes('\n')){
    batch[0].caption=note
    setNote('')
   }
   setFiles(old=>old.concat(batch));e.target.value=''
  }}/></label>
  <div className="thumbs">{photos.map((f,i)=><div className="captionRow" key={f.src||f.url}><button type="button" disabled={disabled} aria-label={'Remove photo '+(i+1)} onClick={()=>removePhoto(f)}>{f.src?<Preview src={f.src} alt="Preview"/>:<img src={f.url} alt="Preview"/>}<span>×</span></button>
   <label>{photos.length===1?'Caption':'Photo '+(i+1)}<input name="caption" disabled={disabled} value={f.caption||''} onChange={e=>changeCaption(f,e.target.value)} maxLength={100} placeholder="Write a caption…" autoComplete="off"/></label>
  </div>)}</div>
  <p>Notes and photos are shared with everyone invited to this diary.</p>
  {error&&<p role="alert">{error}</p>}
  <div><button type="button" disabled={busy&&!status} onClick={()=>busy?attempt.current?.abort():back()}>{busy?"Stop":"Back"}</button><button disabled={!!disabled||(!note.trim()&&!files.length&&!kept.length)}>{busy?status:expired?'Locked':entry?'Save changes':'Save entry'}</button></div>
 </form>
}
const timed=rows=>rows.map(row=>({...row,until:row.remaining?Date.now()+row.remaining:0}))
export default function MemoryBook({onClose,reduce,diary,account}){
 const generation=useRef(0),ref=useRef(),drag=useRef(),frame=useRef(),block=useRef(false)
 const [single,setSingle]=useState(()=>matchMedia('(max-aspect-ratio: 1/1)').matches)
 const [pos,setPos]=useState(0),[flip,setFlip]=useState(null),[extra,setExtra]=useState([]),[zoom,setZoom]=useState(null),[adding,setAdding]=useState(false),[error,setError]=useState(false)
 const [intro,setIntro]=useState(!reduce)
 const pages=pagesFor(extra)
 const step=single?1:2,last=Math.floor(pages.length/step)*step
 useEffect(()=>{if(extra.length)preload(pages,pos,step,extra)},[extra,pos,step])
 useLayoutEffect(()=>{if(pos>last)setPos(last)},[last,pos])
 useLayoutEffect(()=>{
  const dialog=ref.current;dialog.showModal()
  const q=matchMedia('(max-aspect-ratio: 1/1)')
  function resize(){turn.current=null;cancelAnimationFrame(frame.current);frame.current=0;drag.current=null;setFlip(null);setSingle(q.matches);if(!q.matches)setPos(p=>p-p%2)}
  q.addEventListener('change',resize)
  return ()=>{cancelAnimationFrame(frame.current);drag.current=null;q.removeEventListener('change',resize);dialog.close()}
 },[])
 useEffect(()=>{
  const controller=new AbortController()
  const sync=async()=>{
   if(document.hidden)return
   const epoch=++generation.current
   try{
    const rows=await loadAlbum(controller.signal)
    if(!Array.isArray(rows))throw Error()
    if(epoch!==generation.current||turn.current)return
    const hydrated=await hydrateNotes(timed(rows))
    if(epoch!==generation.current||turn.current||controller.signal.aborted)return
    setError(false);setExtra(hydrated)
   }catch{if(!controller.signal.aborted&&!import.meta.env.DEV)setError(true)}
  }
  sync();const poll=setInterval(sync,30000);window.addEventListener("focus",sync);return ()=>{controller.abort();clearInterval(poll);window.removeEventListener("focus",sync)}
 },[])
 const decor=useDecor(),turn=useRef(),sheet=useRef(),closing=useRef(false),source=useRef(),view=useRef()
 function binding(reverse){
  if(reduce){if(reverse)onClose();return}
  const root=ref.current,journal=root.querySelector('.journal')
  const paper=journal.getBoundingClientRect(),original=document.querySelector('.closed')
  const ghost=original.cloneNode(true)
  ghost.inert=true
  ghost.classList.add('binding')
  Object.assign(ghost.style,{visibility:'visible',position:'fixed',left:(innerWidth-original.offsetWidth)/2+'px',top:(innerHeight-original.offsetHeight)/2+'px',zIndex:30,pointerEvents:'none',transformOrigin:'left center'})
  root.append(ghost)
  ghost.style.margin="0";const dx=paper.right-paper.width/step-parseFloat(ghost.style.left),dy=paper.top+paper.height/2-innerHeight/2
  const end='translate('+dx+'px,'+dy+'px) scale('+paper.width/step/original.offsetWidth+','+paper.height/original.offsetHeight+') rotate(0deg) '
  const options={duration:720,easing:'cubic-bezier(.38,.04,.23,1)',fill:'both',direction:reverse?'reverse':'normal'}
  const anim=ghost.animate([{transform:'translate(0,0) scale(1,1) rotate(-2deg) perspective(2000px) rotateY(0deg)'},{transform:end+'perspective(2000px) rotateY(-9deg)',offset:.29},{transform:end+'perspective(2000px) rotateY(-179deg)'}],options)
  const paperAnim=journal.animate([{opacity:0,clipPath:'inset(0 '+(single?'0':'0')+' 0 '+(single?'0':'50%')+')'},{opacity:1,clipPath:'inset(0 0 0 '+(single?'0':'50%')+')',offset:.47},{opacity:1,clipPath:'inset(0 0 0 0)'}],options)
  root.querySelectorAll('.scrap-top,.scrap-nav').forEach(el=>el.animate([{opacity:0},{opacity:0,offset:.54},{opacity:1}],{...options,fill:'none'}))
  anim.onfinish=()=>{if(reverse){onClose()}else{ghost.remove();paperAnim.cancel();setIntro(false)}}
 }
 useLayoutEffect(()=>{binding(false)},[])
 function enlarge(item,img){
  if(decor.active)return
  source.current=img.getBoundingClientRect();setZoom({...item,preview:img.currentSrc||item.src,ratio:img.naturalWidth/Math.max(1,img.naturalHeight)})
 }
 function zoomMotion(back){
  if(reduce){if(back)setZoom(null);return}
  const img=view.current
  if(back){
   if(img.exiting)return
   img.exiting=true
   img.motion.forEach(a=>a.reverse())
   img.motion[0].onfinish=()=>setZoom(null)
   return
  }
  const s=source.current,t=img.getBoundingClientRect()
  const transform='translate('+(s.left+s.width/2-t.left-t.width/2)+'px,'+(s.top+s.height/2-t.top-t.height/2)+'px) scale('+Math.min(s.width/t.width,s.height/t.height)+')'
  const opt={duration:320,easing:'cubic-bezier(.35,.02,.2,1)',fill:'both'}
  img.motion=[
   img.animate([{transform,opacity:.55},{transform:'none',opacity:1}],opt),
   img.parentElement.animate([{backgroundColor:'transparent'},{backgroundColor:'#170f0be8'}],opt)
  ]
 }
 useEffect(()=>{
  if(!zoom||zoom.src===zoom.preview)return
  let active=true
  const full=new Image()
  full.src=zoom.src
  full.decode().then(()=>{if(active&&view.current)view.current.src=zoom.src}).catch(()=>{})
  return ()=>{active=false}
 },[zoom])
 useLayoutEffect(()=>{if(zoom)zoomMotion(false)},[zoom])
 function paint(now){
  const d=turn.current
  if(!d?.track||d.release)return
  const dt=Math.max(1,now-d.time)
  const delta=(d.p-d.drawn)*(1-Math.exp(-dt/20))
  d.velocity=delta/dt
  d.drawn+=delta;d.time=now
  d.track.pose(d.drawn)
  frame.current=Math.abs(d.p-d.drawn)>.0004?requestAnimationFrame(paint):0
 }
 useLayoutEffect(()=>{
  if(!flip)return
  const m=turn.current
  m.track=track(sheet.current,m.to>pos?1:-1,single,m.corner)
  m.time=performance.now();m.drawn=m.p||0
  m.track.pose(m.drawn)
  if(m.release)animateTurn()
  else frame.current=requestAnimationFrame(paint)
  return ()=>m.cancel?.()
 },[flip])
 function animateTurn(){
  const m=turn.current
  if(!m?.track||m.running)return
  m.running=true
  const velocity=performance.now()-m.time<80 ? m.velocity||0 : 0
  m.cancel=m.track.glide(m.drawn,m.commit?1:0,velocity,()=>{
   if(turn.current!==m)return
   if(m.commit)setPos(m.to)
   setFlip(null);turn.current=null
  })
 }
 function settle(to,p,commit){
  drag.current=null;cancelAnimationFrame(frame.current);frame.current=0
  if(reduce){if(commit)setPos(to);return}
  turn.current=Object.assign(turn.current||{to,p},{commit,release:true})
  if(sheet.current)animateTurn()
  else setFlip({to})
 }
 function go(next){
  if(decor.active)decor.select(null);if(next<0||next>last||flip||intro||adding||zoom||drag.current)return
  settle(next,0,true)
 }
 function down(e){
  if(e.target.closest(".editEntry")||decor.active||!e.isPrimary||e.button!==0||flip||intro)return
  block.current=false
  const bounds=e.currentTarget.getBoundingClientRect()
  const corner=e.clientY<bounds.top+bounds.height*.45?-1:1
  drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,width:bounds.width/step,corner}
 }
 function move(e){
  const d=drag.current
  if(!d||d.id!==e.pointerId)return
  const dx=d.x-e.clientX
  if(!d.dir){
   if(Math.abs(dx)<6)return
   if(Math.abs(dx)<Math.abs(d.y-e.clientY)){drag.current=null;return}
   block.current=true
   d.dir=Math.sign(dx);d.to=pos+d.dir*step
   if(d.to<0||d.to>last){drag.current=null;return}
   e.currentTarget.setPointerCapture(e.pointerId)
  }
  d.p=Math.max(0,Math.min(.999,dx*d.dir/(d.width*(single?1:1.65))))
  if(!reduce){turn.current=d;if(!sheet.current)setFlip({to:d.to});else if(!frame.current)frame.current=requestAnimationFrame(paint)}
 }
 function up(e,cancel=false){
  const d=drag.current
  if(!d||d.id!==e.pointerId)return
  drag.current=null
  if(d.dir)settle(d.to,d.p,!cancel&&d.p>=(single ? .23:.14))
 }
 const leaf=(i,side)=><Leaf items={pages[i]} index={i} side={side} zoom={enlarge} edit={edit} add={i===pages.length?()=>setAdding(true):null}/>
 const close=()=>{if(zoom)return zoomMotion(true);if(adding||intro||flip||closing.current)return;if(decor.active)return decor.toggle(false);closing.current=true;setIntro(true);binding(true)}
 const edit=item=>{
  if(flip||intro||Date.now()>=item.until)return
  decor.toggle(false)
  setAdding(extra.filter(r=>r.entry===item.entry))
 }
 const finish=result=>{
  const rows=timed(result).map(row=>row.note?{...row,noteText:row.noteText??notes.get(cacheKey(row))}:row)
  generation.current++
  const next=extra.filter(r=>r.entry!==rows[0].entry).concat(rows).sort((a,b)=>a.entry.localeCompare(b.entry))
  const i=pagesFor(next).findIndex(page=>pageContains(page,rows[0]))
  setExtra(next);setPos(i-i%step);setAdding(false)
 }
 const forward=flip?.to>pos
 return <Decor.Provider value={decor}><dialog className={'scrap-dialog'+(single?' portrait':'')+(reduce?" calm":"")+(decor.active?" decorating":"")+(closing.current?" closing":"")} ref={ref} aria-label={diary.name} onCancel={e=>{e.preventDefault();close()}} onKeyDown={e=>{if(zoom||adding)return;if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();go(pos+(e.key==='ArrowLeft'?-step:step))}}} onClick={e=>{if(e.target===ref.current)close()}}>
 {adding?<Upload account={account} editing={Array.isArray(adding)?adding:null} back={()=>setAdding(false)} done={finish}/>:<>
 <div className="scrap-top"><button className="latest" disabled={!!flip||intro||!extra.length} onClick={()=>{const i=pages.findIndex(page=>pageContains(page,extra.at(-1)));if(i>=0&&i-i%step!==pos)go(i-i%step)}}>Latest</button><span className="diary-heading">{diary.name}</span><Thought compact/><button aria-label="Close memory book" onClick={close}>×</button></div>
 <div className={'journal'+(intro?' opening-book':'')+(flip?' turning':'')} onPointerDown={down} onPointerMove={move} onPointerUp={e=>up(e)} onPointerCancel={e=>up(e,true)} onLostPointerCapture={e=>{if(e.target===e.currentTarget)up(e,true)}} onPointerLeave={e=>{if(drag.current&&!drag.current.dir)drag.current=null}} onClickCapture={e=>{if(flip||intro||(block.current&&!e.target.closest(".editEntry")&&e.detail)){e.stopPropagation();block.current=false}}}>
  <div className={'sheets '+(single?'one':forward?'advance':'retreat')}>
   {!single&&leaf(flip&&!forward?flip.to:pos,'left')}
   {leaf(single?(flip?.to??pos):(forward?flip.to:pos)+1,'right')}
   {flip&&<div className={single&&!forward?'turn-sheet from-left':'turn-sheet'} aria-hidden="true" inert={true} ref={sheet}>
    <div className="fold-mask">
     <div className="sheet-front">{leaf(single?pos:(forward?pos:flip.to)+1,'right')}</div>
     <div className="sheet-back">{!single&&leaf(forward?flip.to:pos,'left')}</div>
     <div className="fold-shadow"/>
    </div>
    <div className="fold-light"/>
   </div>}

   
  </div>
  <div className="coils" aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i}/>)}</div>
 </div>
 <nav className="scrap-nav" aria-label="Memory pages"><button onClick={()=>go(pos-step)} disabled={pos===0||!!flip||intro}>Previous</button><span aria-live="polite">{Math.floor(pos/step)+1} / {last/step+1}</span><button onClick={()=>go(pos+step)} disabled={pos>=last||!!flip||intro}>Next</button><button disabled={intro||!!flip} onClick={()=>decor.toggle(!decor.active)}>{decor.active?"Done":"Decorate"}</button><button onClick={()=>{decor.toggle(false);setAdding(true)}} disabled={!!flip||intro}>+ New entry</button></nav>
 {decor.active&&<Tray d={decor} count={new Set(extra.map(item=>item.entry)).size}/>}
 {zoom&&<button className="photoView" onClick={close} aria-label="Back to scrapbook" autoFocus><img ref={view} src={zoom.preview} style={zoom.ratio?{width:"min(93vw, "+(88*zoom.ratio)+"svh)",aspectRatio:zoom.ratio}:undefined} alt={zoom.alt}/><span>×</span></button>}
 {error&&<div className="scrap-error">Diary offline. Retrying…</div>}
 </>}
 </dialog></Decor.Provider>
}
