// The original is sufficient when a device is slow to encode a thumbnail.
export async function collectPreviews(files){
 let timer
 const available=files.map(()=>null)
 const tasks=files.map(async (file,index)=>{
  available[index]=await file.preview
 })
 try{
  await Promise.race([Promise.all(tasks),new Promise(resolve=>{timer=setTimeout(resolve,150)})])
  return available.slice()
 }finally{clearTimeout(timer)}
}

export function sendEntry(data,status,signal){
 return new Promise((resolve,reject)=>{
  const request=new XMLHttpRequest()
  request.open('POST','/api/album')
  request.setRequestHeader('x-scrapbook','1')
  request.responseType='json'
  request.timeout=120000
  let timer
  function watchdog(){
   clearTimeout(timer)
   timer=setTimeout(()=>request.abort(),45000)
  }
  const cancel=()=>request.abort()
  signal.addEventListener('abort',cancel,{once:true})
  request.onloadend=()=>{
   clearTimeout(timer)
   signal.removeEventListener('abort',cancel)
  }
  request.upload.onprogress=event=>{
   watchdog()
   if(event.lengthComputable)status('Uploading '+Math.floor(100*event.loaded/event.total)+'%')
  }
  request.upload.onload=()=>{
   watchdog()
   status('Saving entry…')
  }
  request.onerror=request.ontimeout=request.onabort=()=>reject(Error('Save interrupted. Your draft is here. Try saving again.'))
  request.onload=()=>{
   const rows=request.response
   if(request.status===409&&rows?.exists)return resolve(null)
   if(request.status===401)return reject(Error('Your login expired. Sign in again to save.'))
   if(request.status===413)return reject(Error('Upload too large. Choose fewer photos.'))
   if(request.status<200||request.status>=300||!Array.isArray(rows)||!rows.length)
    return reject(Error(rows?.error||'Couldn’t confirm the save. Please try again.'))
   resolve(rows)
  }
  watchdog()
  request.send(data)
 })
}

// A lost response can mean the database already committed this upload.
export async function findSaved(draft){
 const response=await fetch('/api/album',{signal:AbortSignal.timeout(8000)})
 if(!response.ok)throw Error('Couldn’t check the save. Please retry.')
 const rows=await response.json()
 return rows.filter(row=>row.entry===draft)
}
