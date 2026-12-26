import {prepareCover} from './Preview'
import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource/caveat/latin-500.css'
import '@fontsource/caveat/latin-700.css'
import '@fontsource/great-vibes/latin-400.css'
import Desk from './Desk'
import Thought from './Thought'
import MemoryBook from './MemoryBook'
import './desk.css'
import './account.css'
function Sprig(){
 return <svg viewBox="0 0 180 65" fill="none" stroke="currentColor" strokeWidth="1.35" aria-hidden="true">
 {[1,-1].map(d=><g key={d} transform={'translate(90,0) scale('+d+' 1)'}>
 <path d="M-7 53 Q37 46 68 12 M7 50Q24 40 24 24M30 41Q48 40 54 35"/>
 {[[15,43,9],[23,34,25],[35,39,89],[46,31,-6],[54,25,73],[62,19,27],[7,51,98]].map(([x,y,r])=><path key={x} transform={'translate('+x+' '+y+') rotate('+r+')'} d="M0 0 Q-8 -10 0 -17 Q6 -10 0 0L0 -12"/>)}<circle cx="36" cy="26" r="2"/><circle cx="60" cy="34" r="2"/></g>)}
 <path d="M90 37C66 19 85 13 90 23C98 12 111 21 90 37Z" fill="currentColor"/></svg>
}
const api=async(path,data)=>{
 const response=await fetch(path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const value=await response.json()
 if(!response.ok)throw Error(value.error||'Something went wrong. Please try again.')
 return value
}
const initials=name=>Array.from(name.trim())[0]?.toUpperCase()||'♡'
function initialInvite(){
 const raw=new URLSearchParams(location.hash.slice(1)).get('invite')
 if(raw&&/^[a-f0-9]{64}$/.test(raw)){try{sessionStorage.setItem('diary-invitation',raw)}catch{};history.replaceState(null,'',location.pathname);return raw}
 try{return sessionStorage.getItem('diary-invitation')||''}catch{return ''}
}
function inviteCode(value){
 try{const url=new URL(value);return new URLSearchParams(url.hash.slice(1)).get('invite')||''}catch{return value.trim()}
}
function AccountCard({children}){
 return <main className="account-shell"><section className="account-card"><div className="account-symbol"><Sprig/></div>{children}</section></main>
}
function Auth({invitation,onAuth}){
 const [register,setRegister]=useState(!!invitation),[busy,setBusy]=useState(false),[error,setError]=useState(''),[show,setShow]=useState(false)
 async function submit(e){
  e.preventDefault();setBusy(true);setError('')
  try{const data=Object.fromEntries(new FormData(e.currentTarget));if(register&&data.password!==data.confirm)throw Error('Your passwords do not match.');delete data.confirm;onAuth(await api('/api/auth/'+(register?'register':'login'),data))}
  catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return <AccountCard>
  <h1>{register?'Begin your story':'Welcome back'}</h1>
  <p className="account-intro">{invitation?'You have an invitation to a shared diary.':register?'A private place for the little moments.':'Sign in to your shared diary.'}</p>
  <div className="auth-tabs"><button type="button" aria-pressed={!register} onClick={()=>{setRegister(false);setError('')}}>Sign in</button><button type="button" aria-pressed={register} onClick={()=>{setRegister(true);setError('')}}>Create account</button></div>
  <form key={register?'register':'login'} onSubmit={submit}>
   {register&&<label>Your name<input name="name" maxLength={40} autoComplete="name" required placeholder="e.g. Amelia"/></label>}
   <label>Username<input name="username" autoComplete="username" required maxLength={32} placeholder="Your username" {...(register?{minLength:3,pattern:"[a-zA-Z0-9][a-zA-Z0-9_.\\-]{2,31}"}:{})}/></label>
   <label>Password<div className="password-row"><input name="password" type={show?'text':'password'} autoComplete={register?'new-password':'current-password'} minLength={register?8:undefined} maxLength={128} placeholder={register?'At least 8 characters':'Your password'} required/><button type="button" onClick={()=>setShow(!show)} aria-label={show?'Hide password':'Show password'}>{show?'Hide':'Show'}</button></div></label>
   {register&&<label>Confirm password<input type={show?'text':'password'} name="confirm" autoComplete="new-password" minLength={8} required maxLength={128}/></label>}
   {error&&<p role="alert" className="account-error">{error}</p>}
   <button className="account-primary" disabled={busy}>{busy?'Please wait…':register?'Create account':'Sign in'}</button>
  </form>
 </AccountCard>
}
function Setup({state,invitation,setInvitation,update,logout,rename=false,onBack}){
 const {account,diary}=state,paired=diary?.members.length===2
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[link,setLink]=useState(''),[copied,setCopied]=useState(false),[paste,setPaste]=useState('')
 async function act(path,data){
  setBusy(true);setError('')
  try{const result=await api('/api/diary/'+path,data);update(result)
   if(result.token){setLink(location.origin+'/#invite='+result.token);setCopied(false)}
   if(path==='join'){try{sessionStorage.removeItem('diary-invitation')}catch{};setInvitation('')}
   if(path==='name'&&rename)onBack()
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(link);setCopied(true)}catch{setCopied(false)}
 }
 return <AccountCard>
  <div className="account-top"><span>{account.name}</span><button onClick={logout}>Sign out</button></div>
  {paired?<><h1>{rename?'Rename your diary':'A name for your story'}</h1><p className="account-intro">You and {diary.members.find(m=>m.id!==account.id)?.name} share this diary.</p>
   <form onSubmit={e=>{e.preventDefault();act('name',{name:new FormData(e.currentTarget).get('name')})}}><label>Diary name<input name="name" maxLength={40} required defaultValue={diary.name||''} placeholder="e.g. Our little world"/></label><button className="account-primary" disabled={busy}>{busy?'Saving…':'Save diary name'}</button></form>{rename&&<button className="account-link" onClick={onBack}>Back to diary</button>}</>
  :invitation&&!diary?<><h1>Share a story</h1><p className="account-intro">Accept this invitation to join the sender’s private two-person diary. Only join someone you know.</p><button className="account-primary" disabled={busy} onClick={()=>act('join',{token:invitation})}>Accept invitation</button><button className="account-link" onClick={()=>{try{sessionStorage.removeItem('diary-invitation')}catch{};setInvitation('')}}>Not now</button></>
  :<><h1>{diary?'Waiting for your person':'A diary for two'}</h1><p className="account-intro">{diary?'Share your private link. Once they join, you can name your diary together.':'Invite someone special to start a private diary together.'}</p>
   {link&&<div className="invite-box"><label>Private invitation link<input readOnly value={link} onFocus={e=>e.target.select()}/></label><button className="account-secondary" onClick={copy}>{copied?'Copied!':'Copy link'}</button><p>One use · expires in 7 days</p></div>}
   <button className="account-primary" disabled={busy} onClick={()=>act('invite',{})}>{busy?'Preparing…':diary?'Generate a new invitation':'Create invitation'}</button>
   {diary?<p className="account-hint">A new link replaces the previous one. This page updates automatically.</p>:<form className="join-form" onSubmit={e=>{e.preventDefault();act('join',{token:inviteCode(paste)})}}><label>Already have a link?<input value={paste} onChange={e=>setPaste(e.target.value)} placeholder="Paste invitation link" required/></label><button className="account-secondary" disabled={busy}>Accept invitation</button></form>}
  </>}
  {error&&<p className="account-error" role="alert">{error}</p>}
 </AccountCard>
}
function Home({state,logout,rename}){
 useEffect(prepareCover,[state.account.id,state.diary.id])
 const [open,setOpen]=useState(false),reduce=matchMedia('(prefers-reduced-motion:reduce)').matches
 const {diary,account}=state
 return <main>
 <Desk/>
 {!open&&<Thought/>}
 {!open&&<div className="home-actions"><button onClick={rename}>Rename diary</button><button onClick={logout}>Sign out · {account.name}</button></div>}
 <button style={{visibility:open?'hidden':'visible'}} className="closed" onClick={()=>setOpen(true)} aria-label={'Open '+diary.name}>
 <span className="tail"/><span className="linen"><span className="frame">
 <Sprig/><span className="initials">{initials(diary.members[0].name)} <em>&amp;</em> {initials(diary.members[1].name)}</span>
 <span className="subtitle diary-name">{diary.name}</span><span className="ornament">✧</span>
 <span className="open">Open diary <span>→</span></span>
 </span></span></button>{open&&<MemoryBook diary={diary} account={account} reduce={reduce} onClose={()=>setOpen(false)}/>}
 </main>
}
function App(){
 const [state,setState]=useState(null),[invite,setInvite]=useState(initialInvite),[rename,setRename]=useState(false),[error,setError]=useState('')
 const reload=()=>api('/api/session').then(v=>{setState(v);setError('')}).catch(e=>setError(e.message))
 useEffect(()=>{reload()},[])
 const waiting=!!state?.account&&state.diary?.members.length===1
 useEffect(()=>{if(!waiting)return;const timer=setInterval(reload,5000);return()=>clearInterval(timer)},[waiting])
 async function logout(){
  try{await api('/api/auth/logout',{});setState({account:null,diary:null});setRename(false)}catch(e){setError(e.message)}
 }
 useEffect(()=>{document.title=state?.diary?.name||'Our Diary'},[state?.diary?.name])
 if(!state)return <AccountCard><h1>Our Diary</h1>{error?<><p role="alert">{error}</p><button className="account-primary" onClick={reload}>Try again</button></>:<p>Opening your diary…</p>}</AccountCard>
 return <>{error&&<div className="app-notice" role="alert">{error}</div>}
 {!state.account?<Auth invitation={invite} onAuth={setState}/>:state.diary?.members.length===2&&state.diary.name&&!rename?<Home state={state} logout={logout} rename={()=>setRename(true)}/>:<Setup state={state} invitation={invite} setInvitation={setInvite} update={setState} logout={logout} rename={rename} onBack={()=>setRename(false)}/>}</>
}
createRoot(document.getElementById('root')).render(<App/>)
