import {Ray, Sphere, Vector3} from 'three'
import {eye, height, hitBox, hitCar, trace} from './collision.js'
import {distance, point} from './events.js'
import {terrainHeight} from './terrain.js'
import {submerged} from './swim.js'
import {MAX_WAYPOINTS,mapId,type State,type Player,type Input,type TacticalPing,type Vec} from './types.js'
import {world} from './world.js'

// The limits are per human in one match and never replicated to other teams.
// A route can be drawn quickly, but repeated pings should not scan every tick.
const rates=new WeakMap<Player,{start:number;edits:number;nextPing:number}>()
function allow(p:Player,time:number,ping:boolean){
  const r=rates.get(p)??{start:time,edits:0,nextPing:time}
  if(time-r.start>=1-1e-6){r.start=time;r.edits=0}
  if(r.edits>=6||ping&&time<r.nextPing-1e-6)return false
  if(ping)r.nextPing=time+.4
  r.edits++
  rates.set(p,r)
  return true
}

function visibleRange(s:State,p:Player,ray:Ray,end:Vec){
  let stop=trace(s,ray.origin,end)
  for(const car of s.cars)if(car.id!==p.car)stop=Math.min(stop,hitCar(ray,car))
  for(const cloud of s.areas)if(cloud.kind==='smoke'&&cloud.radius>0&&cloud.time>0){
    const fog=new Sphere(new Vector3().copy(cloud),cloud.radius)
    if(fog.containsPoint(ray.origin))return 0
    const hit=ray.intersectSphere(fog,new Vector3())
    if(hit)stop=Math.min(stop,ray.origin.distanceTo(hit))
  }
  return stop
}

// The client submits only "ping". No target, position, label or actor ID is
// accepted. A teammate blocks a ping too; a box never reveals its contents.
function sightPing(s:State,p:Player,radius:number):TacticalPing {
  const from=new Vector3().copy(eye(p))
  const horizontal=Math.cos(p.pitch)
  const ray=new Ray(from,new Vector3(Math.sin(p.yaw)*horizontal,Math.sin(p.pitch),-Math.cos(p.yaw)*horizontal))
  let reach=180
  for(const k of ['x','z'] as const){
    const d=ray.direction[k]
    if(d)reach=Math.min(reach,Math.max(0,(Math.sign(d)*radius-from[k])/d))
  }
  const end=ray.at(reach,new Vector3())
  const visible=(at:Vec)=>{
    const line=new Ray(from,new Vector3().copy(at).sub(from).normalize())
    return visibleRange(s,p,line,at)>=distance(from,at)-.001
  }
  let stop=visibleRange(s,p,ray,end)
  const expiresAt=s.time+8
  let selected:TacticalPing|undefined,blocked=false
  if(p.flash<1){
    for(const actor of s.players){
      if(actor===p||!actor.alive||actor.motion==='plane'||actor.car||submerged(actor))continue
      const top=eye(actor),h=height(actor)
      const x=(actor.x+top.x)*.5,z=(actor.z+top.z)*.5
      const t=hitBox(ray,x,actor.y,z,.28,h,.28)
      if(t>=stop)continue
      // A loose selection box grazing an occluder isn't proof that the
      // avatar is visible. Check the observed height at its center too.
      const at=point(ray.at(t,new Vector3()))
      if(!visible({x,y:at.y,z}))continue
      stop=t
      blocked=true
      selected=actor.team===p.team?undefined:{...at,kind:'enemy',expiresAt}
    }
    for(const loot of s.loot){
      if(loot.container||!loot.count||Math.abs(loot.x-p.x)>40||Math.abs(loot.z-p.z)>40)continue
      const t=hitBox(ray,loot.x,loot.y,loot.z,.26,.42,.26)
      if(t>=stop||t>40)continue
      const at={x:loot.x,y:loot.y+.18,z:loot.z}
      // A stack touching a thin wall must not be selectable through it.
      if(!visible(at))continue
      stop=t
      selected={...at,kind:'loot',item:loot.item,lootId:loot.id,expiresAt:s.time+20}
    }
  }
  if(selected)return selected
  if(!blocked&&stop>=reach-1e-5){
    // The sky is not a world location. Project the far end back to the map,
    // then clip again so the fallback cannot appear inside hidden geometry.
    end.y=terrainHeight(s,end.x,end.z)
    ray.direction.copy(end).sub(from).normalize()
    stop=visibleRange(s,p,ray,end)
  }
  return {...point(ray.at(stop,new Vector3())),kind:'location',expiresAt}
}

export function updateTactics(s:State,inputs:Record<string,Input>){
  const radius=world(mapId(s.config)).radius
  for(const p of s.players){
    const id=p.id,input=inputs[id]
    const legacy=input?.waypoint
    const op=input?.tactical??(legacy===null?{op:'clear'}:legacy?{op:'marker',x:legacy.x,z:legacy.z}:undefined)
    if(!p.alive||p.bot||op?.op==='clear'){
      delete s.markers[id]
      delete s.tactics[id]
      if(!p.alive||p.bot)rates.delete(p)
      continue
    }
    if(!op&&!s.tactics[id])continue
    const state=s.tactics[id]??{path:[]}
    if(state.ping&&s.time>=state.ping.expiresAt)delete state.ping
    const loot=state.loot
    if(loot&&(s.time>=loot.expiresAt||!s.loot.some(l=>l.id===loot.lootId&&!l.container&&l.count>0&&
        l.item===loot.item&&l.x===loot.x&&l.z===loot.z&&Math.abs(l.y+.18-loot.y)<.01)))delete state.loot
    if(op?.op==='ping'&&s.phase==='playing'&&p.motion!=='plane'&&allow(p,s.time,true)){
      const pin=sightPing(s,p,radius)
      if(pin.kind==='loot')state.loot=pin
      else state.ping=pin
    }else if(op&&(op.op==='marker'||op.op==='waypoint')&&Number.isFinite(op.x)&&Number.isFinite(op.z)&&
        Math.max(Math.abs(op.x),Math.abs(op.z))<=radius&&allow(p,s.time,false)){
      const pos={x:op.x,z:op.z}
      if(op.op==='marker'){
        s.markers[id]=pos
        state.path=[]
      }else if(state.path.length<MAX_WAYPOINTS){
        const last=state.path.at(-1)
        if(!last||last.x!==op.x||last.z!==op.z)state.path.push(pos)
      }
    }
    if(state.ping||state.loot||state.path.length)s.tactics[id]=state
    else delete s.tactics[id]
  }
}
