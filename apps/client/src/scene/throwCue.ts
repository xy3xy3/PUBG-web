import type {Vec} from '@rift/game'

// HUD guidance only. Keep the shared simulated hand and flight unchanged.
export const throwCueLength=17
export function limitThrowCue(points:readonly Vec[],limit=throwCueLength){
  if(points.length<2)return {points:[...points],clipped:false}
  const out=[points[0]]
  let rest=limit
  for(let i=1;i<points.length;i++){
    const from=points[i-1],to=points[i]
    const d=Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z)
    if(d<=rest){
      out.push(to)
      rest-=d
    }else{
      if(rest>1e-6){
        const t=rest/d
        out.push({x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t,z:from.z+(to.z-from.z)*t})
      }
      return {points:out,clipped:true}
    }
  }
  return {points:out,clipped:false}
}
