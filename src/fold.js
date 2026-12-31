// The edge of an overflow mask acts as a moving fold. Counter-rotate the
// printed front so it stays registered, and reflect the back about that edge.
// Define the crease by its intersections with the two horizontal edges.
// The far intersection starts outside the leaf, leaving a triangular flap.
// As the corner crosses the sheet, the crease straightens into the binding.
function foldAt(progress, corner, aspect){
 const rest = 1-progress
 const lift = Math.sin(Math.PI * progress)
 const near = rest * (1 - .24 * lift)
 const spread = 9 * progress * rest ** 4
 const crease = 100 * (near + spread/2 - .5)
 const angle = corner * Math.atan(spread * aspect) * 180 / Math.PI
 const shade = Math.min(1, 2.8 * lift)
 const transform = (x, rotation, offset) =>
  `translateX(${x}%) rotate(${rotation}deg) translateX(${offset}%)`
 const back = transform(100, angle, crease)
 return [
  {transform:transform(crease/2, angle, -50)},
  {transform:transform(100, -angle, -crease)},
  {transform:back},
  {transform:back, opacity:shade},
  {transform:transform(crease, angle, 0), opacity:shade}
 ]
}

export function track(node, direction, single, corner=1){
 const mask = node.querySelector('.fold-mask')
 const layers = [mask, ...mask.children, node.querySelector('.fold-light')]
 const aspect = node.offsetWidth / node.offsetHeight
 const sample = p => foldAt(single || direction > 0 ? p : 1-p, corner, aspect)

 function pose(progress){
  const states = sample(progress)
  layers.forEach((element,i)=>Object.assign(element.style,states[i]))
 }

 function glide(start,end,velocity,done){
  const distance = end-start
  if(Math.abs(distance)<0.001){
   pose(end)
   done()
   return
  }
  const duration = Math.max(175,(single ? 760 : 800)*Math.sqrt(Math.abs(distance)))
  // Match the swipe's release speed, slowing to rest as the page lands.
  const tangent = Math.max(0,Math.min(2.5,velocity*duration/distance))
  const steps = 48
  const frames = Array.from({length:steps+1},(_,index)=>{
   const t = index/steps
   const eased = t*t*(3-2*t) + tangent*t*(1-t)*(1-t)
   return sample(start+distance*eased)
  })
  // Sample once on release. The compositor interpolates only transforms
  // and opacity, with a shared timeline for paper, shadow and highlight.
  const animations = layers.map((layer,i)=>layer.animate(
   frames.map(frame=>frame[i]),{duration,fill:'both',easing:'linear'}
  ))
  animations[0].onfinish = done
  return ()=>animations.forEach(animation=>animation.cancel())
 }
 return {pose,glide}
}
