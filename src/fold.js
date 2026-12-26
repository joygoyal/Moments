// Each face is painted once. The back rotates around the moving crease,
// with the clip on the opposite side of the same line in page coordinates.
export function shape(p,dir,ratio){
 const lift=Math.sin(Math.PI*p)
 const slope=-.075*lift
 const front=[],back=[]
 const pct=n=>(100*n).toFixed(3)+'%'
 const mirror=x=>dir===1?x:1-x
 for(let i=0;i<=10;i++){
  const y=i/10
  const x=1-p+slope*(y-.5)+.008*lift*y*(1-y)
  front.push(pct(mirror(x))+' '+pct(y))
  back.push(pct(mirror(1-x))+' '+pct(y))
 }
 const clip=edge=>'polygon('+pct(mirror(0))+' 0%,'+edge.join(',')+','+pct(mirror(0))+' 100%)'
 const angle=-2*dir*Math.atan(slope*ratio)
 const crease=dir*(.5-p)
 return [
  {clipPath:clip(front)},
  {clipPath:clip(back),transform:'translateX('+pct(crease)+') rotate('+angle+'rad) translateX('+pct(crease)+')'},
  {transform:'translateX('+pct(crease)+') rotate('+(angle*.5)+'rad)',opacity:lift*.92}
 ]
}
export function track(node,dir){
 const ratio=node.offsetWidth/node.offsetHeight
 const faces=Array.from(node.children)
 function pose(p){
  const states=shape(p,dir,ratio)
  faces.forEach((el,i)=>Object.assign(el.style,states[i]))
 }
 function glide(start,end,velocity,done){
  const distance=end-start
  const duration=Math.min(800,Math.max(175,600*Math.sqrt(Math.abs(distance))))
  const tangent=distance?Math.max(0,Math.min(2.4,velocity*duration/distance)):0
  let startTime
  function render(now){
   if(!node.isConnected)return
   startTime??=now
   const t=Math.min(1,(now-startTime)/duration)
   const eased=t*t*(3-2*t)+t*(1-t)*(1-t)*tangent
   pose(start+distance*eased)
   if(t===1)done()
   else requestAnimationFrame(render)
  }
  requestAnimationFrame(render)
 }
 return {pose,glide}
}
