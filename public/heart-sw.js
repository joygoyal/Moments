// No fetch handler or private diary cache.
self.addEventListener('push',event=>{
 const entry=event.data?.json()?.type==='entry'
 event.waitUntil(self.registration.showNotification(entry?'A new diary entry':'Thinking of you ♥',{
  body:entry?'Your partner added a memory. Tap to read it.':'Someone sent you a heart. Open your diary to see it.',
  tag:entry?'diary-entry-'+crypto.randomUUID():'diary-heart',icon:'/app-icon.png'
 }))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
  const diary=windows.find(c=>new URL(c.url).origin===self.location.origin)
  if(diary){await diary.focus();diary.postMessage('heart')}
  else await self.clients.openWindow('/')
 })())
})
