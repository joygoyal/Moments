// No fetch handler or private diary cache.
self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('Thinking of you ♥',{
  body:'Someone sent you a heart. Open your diary to see it.',
  tag:'diary-heart',icon:'/app-icon.png'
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
