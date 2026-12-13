import {Ray,Vector3} from 'three'
import type {Car,Input,Player,State,Weapon} from './types.js'
import {distance,point} from './events.js'
import {clear,eye,height,hitBox,trace} from './collision.js'
import {smokeHorizon} from './smoke.js'
import {gearMax} from './balance.js'
import {spawnLoot} from './inventory.js'
import {vehicleContact} from './tires.js'
import {vehicleSpec} from './vehicles.js'
import {ground,world} from './world.js'

export const serviceTool=(w?:Weapon|null)=>w?.id==='repairKit'
export function spawnRepairKits(s:State){
  // Append to, never perturb, the main item stream.
  if(s.config.mode==='training'){
    for(const [x,z] of [[3.4,18.15],[-19,21]])spawnLoot(s,{x,z,y:ground('training',x,z)},'repairKit')
  }else if(s.config.mode==='br'){
    const map=world('br')
    for(const [i,place] of map.places.entries()){
      const rooms=map.loot.filter(a=>Math.hypot(a.x-place.x,a.z-place.z)<55&&clear(s,a.x,ground('br',a.x,a.z),a.z,1.82,.22))
      if(!rooms.length)continue
      const at=rooms[((s.config.seed^Math.imul(i+1,0x468c))>>>0)%rooms.length]
      spawnLoot(s,{...at,y:ground('br',at.x,at.z)},'repairKit')
    }
  }
}
const available=(p:Player)=>p.alive&&!p.down&&!p.launched&&!p.car&&!p.sprint&&p.motion==='ground'
const stopped=(c:Car)=>c.hp>0&&!c.flip&&!c.flooded&&Math.abs(c.speed)<=.1

function gearTarget(q:Player){
  const missing=(part:'armor'|'helmet')=>{
    const {level,hp}=q[part],max=gearMax(level)
    return hp>0&&max>hp?1-hp/max:0
  }
  const helmet=missing('helmet'),armor=missing('armor')
  if(!helmet&&!armor)return
  const part=helmet>=armor?'helmet' as const:'armor' as const
  return {id:q.id,part,hp:q[part].hp,max:gearMax(q[part].level),at:point(q)}
}

// A button edge is the only client input. The server chooses the first
// unoccluded object, never an id, charge count or amount sent by a player.
export function repairTarget(s:State,p:Player){
  if(s.phase!=='playing'||!available(p))return
  const kit=p.slots[3]
  if(p.slot!==3||kit?.id!=='repairKit'||!kit.uses||!Number.isInteger(kit.uses)||kit.uses<1||kit.uses>3)return
  const from=new Vector3().copy(eye(p)),h=Math.cos(p.pitch)
  const ray=new Ray(from,new Vector3(Math.sin(p.yaw)*h,Math.sin(p.pitch),-Math.cos(p.yaw)*h))
  const end=ray.at(3,new Vector3())
  let stop=Math.min(trace(s,from,end),smokeHorizon(s,from,end))
  let actor:Player|undefined,car:Car|undefined
  for(const q of s.players){
    if(q.id===p.id||!q.alive||q.car)continue
    const d=hitBox(ray,q.x,q.y,q.z,.34,height(q),.34)
    if(d<stop){stop=d;actor=q}
  }
  for(const c of s.cars){
    const hit=vehicleContact(s,c,ray,stop)
    if(hit){stop=hit.distance;car=c}
  }
  if(car){
    const max=vehicleSpec(car).hp
    if(stopped(car)&&car.hp<max)return {id:car.id,part:'vehicle' as const,hp:car.hp,max,at:point(car)}
  }else if(actor&&p.team===actor.team&&available(actor)){
    const gear=gearTarget(actor)
    if(gear)return gear
  }
  return gearTarget(p)
}

function locked(s:State,p:Player){
  const old=p.task?.service
  if(!old||distance(p,old.origin)>.15)return
  const next=repairTarget(s,p)
  if(next&&next.id===p.task?.target&&next.part===old.part&&next.hp===old.hp&&next.max===old.max&&distance(next.at,old.at)<.15)return next
}

export function repair(s:State,p:Player,i:Input,dt:number,predicted:boolean){
  const current=p.task
  if(current?current.kind!=='repair':!i.actions.includes('repair'))return false
  if(i.fire||i.moveX||i.moveZ||i.aim!=='hip'||i.commands.length||i.actions.some(a=>a!=='repair')||current&&i.actions.includes('repair')){
    if(current)p.task=null
    return false
  }
  if(current){
    if(!locked(s,p)){p.task=null;return true}
    current.time=Math.max(0,current.time-dt)
    // Prediction never writes through to the world, inventory or another player.
    if(predicted&&current.time<1e-6)p.task=null
    return true
  }
  const next=repairTarget(s,p)
  if(!next)return false
  const {id,...record}=next
  const duration=next.part==='vehicle'?8:6
  p.task={kind:'repair',target:id,time:duration,duration,service:{...record,origin:point(p)}}
  p.aim='hip'
  p.burst=0
  return true
}

// Run after vehicle motion and all damage. Competing timers cannot spend
// a second charge on an already repaired part.
export function settleRepairs(s:State){
  for(const p of s.players){
    if(p.task?.kind!=='repair')continue
    const hit=locked(s,p)
    if(!hit){p.task=null;continue}
    if(p.task.time>1e-6)continue
    p.task=null
    const kit=p.slots[3]!
    if(hit.part==='vehicle')s.cars.find(c=>c.id===hit.id)!.hp=hit.max
    else s.players.find(q=>q.id===hit.id)![hit.part].hp=hit.max
    kit.uses=kit.uses!-1
    if(!kit.uses){
      p.slots[3]=null
      p.slot=0
      delete p.holsteredSlot
    }
  }
}
