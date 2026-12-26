// Serve the app at the edge. Account and diary data stay on Gravity's API.
const privateHeaders={'Cache-Control':'private, no-store'}
const fail=(error,status)=>Response.json({error},{status,headers:privateHeaders})

export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url)
  if(!url.pathname.startsWith('/api/')&&url.pathname!=='/healthz')return env.ASSETS.fetch(request)
  const {method}=request
  if(!['GET','POST'].includes(method))return fail('Method not allowed',405)
  if(method==='POST'&&request.headers.get('origin')!==url.origin)return fail('Invalid origin',403)

  const target=new URL(env.API_ORIGIN)
  target.pathname=url.pathname
  target.search=url.search
  const headers=new Headers()
  const cookies=(request.headers.get('cookie')||'').split(/;\s*/).filter(c=>
   /^(our_diary=[a-f0-9]{64}|heart_device=[a-f0-9-]{36})$/.test(c))
  if(method==='GET'&&url.pathname==='/api/session'&&!cookies.some(c=>c.startsWith('our_diary='))){
   ctx.waitUntil(fetch(new URL('/healthz',target),{redirect:'manual'}).catch(()=>{}))
   return Response.json({account:null,diary:null},{headers:privateHeaders})
  }
  if(cookies.length)headers.set('cookie',cookies.join('; '))
  if(method==='POST')headers.set('origin',target.origin)
  for(const name of ['content-type','x-scrapbook']){
   if(request.headers.has(name))headers.set(name,request.headers.get(name))
  }
  try{
   const res=await fetch(target,{method,headers,body:request.body,redirect:'manual',cache:'no-store'})
   if(res.status>=300&&res.status<400||res.headers.get('content-type')?.includes('text/html')){
    return fail('Gravity is starting up. Try again in a moment.',503)
   }
   const out=new Response(res.body,res)
   out.headers.set('Cache-Control',privateHeaders['Cache-Control'])
   return out
  }catch{return fail('Gravity is temporarily unavailable. Please retry.',503)}
 }
}
