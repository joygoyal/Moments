const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
export function dateKey(date){
 if(!date)return ''
 if(/^\d{4}-\d\d-\d\d$/.test(date))return date
 const [d,m,y]=date.split(' ')
 return months.includes(m)?[y,String(months.indexOf(m)+1).padStart(2,'0'),d.padStart(2,'0')].join('-'):date
}
// Conservative line estimate for both the two-photo layout and small screens.
export function isShortMemory(body){
 if(typeof body!=='string'||!body.trim())return false
 const lines=body.trim().split(/\n/).reduce((sum,line)=>sum+Math.max(1,Math.ceil(Array.from(line).length/20)),0)
 return Array.from(body.trim()).length<=100&&lines<=5
}
export function pagesFor(items){
 const entries=new Map()
 for(const item of items){
  const key=item.entry||item.src
  if(!entries.has(key))entries.set(key,[])
  entries.get(key).push(item)
 }
 const pages=[]
 let pending=[],date=''
 const flush=()=>{if(pending.length)pages.push(pending);pending=[];date=''}
 const photoPage=(photo)=>{
  const key=dateKey(photo.date)||photo.src
  if(pending.length&&(date!==key||pending.length===2))flush()
  date=key;pending.push(photo)
 }
 for(const entry of entries.values()){
  const note=entry.find(item=>item.note),photos=entry.filter(item=>!item.note)
  if(note&&!photos.length){flush();pages.push([note]);continue}
  if(note&&(photos[0].caption||!isShortMemory(note.noteText))){
   flush();pages.push([{...note,coverPhoto:photos[0]}])
   photos.forEach(photoPage)
  }else{
   photos.forEach((photo,i)=>photoPage(i===0&&note?{...photo,noteItem:note}:photo))
  }
 }
 flush()
 return pages
}
export function pageContains(page,row){
 return !!page?.some(item=>item.src===row.src||item.noteItem?.src===row.src)
}
