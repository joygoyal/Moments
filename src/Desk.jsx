import React,{useEffect,useState} from 'react'
import './desk-life.css'

// A local wall-clock cycle. The original desk photo already contains warm sunlight.
function lighting(){
 const now=new Date(),hour=now.getHours()+now.getMinutes()/60
 const day=Math.min(1,Math.max(0,(hour-5.5)/2.5),Math.max(0,(19.5-hour)/2.5))
 const gold=Math.max(0,1-Math.min(Math.abs(hour-7),Math.abs(hour-17.5))/2.2)
 return {'--night':(1-day)*.72,'--sun':day*.26+gold*.18,'--gold':gold*.22,'--ray':(hour-12)*6+'deg','--pos':Math.min(93,Math.max(7,(hour-5)*7))+'%'}
}
export default function Desk(){
 const [light,set]=useState(lighting)
 useEffect(()=>{
  const update=()=>set(lighting())
  const timer=setInterval(update,60000)
  document.addEventListener('visibilitychange',update)
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update)}
 },[])
 return <div aria-hidden="true" className="livingDesk" style={light}>
 <div className="beam"/><div className="amber"/>
 {Array.from({length:13},(_,i)=><i key={i} style={{left:(1+i*13%24)+'%',top:(i*7%24)+'%',width:(5+i%5)+'px',animationDuration:(13+i%7)+'s',animationDelay:-i*3.7+'s','--drift':(6+i*7%25)+'vw','--drop':(27+i*13%49)+'vh'}}><b/></i>)}
 <div className="spray">{[0,1,2,3,4,5,6].map(i=><span key={i} style={{'--angle':(-51+i*11)+'deg','--stem':(55+i*31%46)+'%','--delay':(-i*4.1)+'s'}}>
  <em>{[0,1,2,3,4,5].map(j=><u key={j} style={{rotate:j*60+'deg'}}/>)}</em>
 </span>)}</div>
 <div className="dusk"/></div>
}
