import type {Area,Projectile,State} from './types.js'
import {clamp,distance,effect,point} from './events.js'
import {SMOKE_RADIUS,SMOKE_SECONDS} from './smoke.js'

// One ordinary smoke volume per capsule, with its radius driven by one
// authoritative clock. Tier boundaries and easing are local game rules.
const delay=3, rise=.8
const initial=(near:boolean)=>near?1:SMOKE_RADIUS/2

export function advanceMist(s:State,q:Projectile,dt:number,contact:boolean){
  if(contact){
    const far=!!q.mistStart&&distance(q.mistStart,q)>10
    if(!far){
      // A waiting capsule is not a cloud: it cannot affect sight, pings or fire.
      q.landed=true
      q.vx=q.vy=q.vz=0
      q.time=delay
      return true
    }
  }else{
    q.time-=dt
    if(q.time>1e-6)return true
    if(!q.landed)return false // no contact, no suspended cloud
  }
  const near=!!q.landed
  s.areas.push({...point(q),kind:'smoke',owner:q.owner,time:SMOKE_SECONDS,
    radius:initial(near),mist:near?'near':'first'})
  effect(s,'mist',q.owner,q,{item:'mistPod'})
  return false
}

export function updateMistCloud(s:State,a:Area){
  const age=SMOKE_SECONDS-a.time
  if(a.mist==='first'){
    if(age+1e-6<delay)return
    a.mist='second'
    effect(s,'mist',a.owner,a,{item:'mistPod'})
  }
  const near=a.mist==='near'
  const t=clamp((age-(near?0:delay))/rise,0,1)
  const start=initial(near)
  a.radius=start+(SMOKE_RADIUS-start)*t*t*(3-2*t)
  if(t>=1-1e-6){
    a.radius=SMOKE_RADIUS
    delete a.mist
  }
}
