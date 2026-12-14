import {isSandboxSession,sandboxPlayer} from './sandbox.js'
import {canSprintFire,resetStride} from './sprintCarry.js'
import {fragRadius,fragDamage,zoneSeconds,throwableZoneRadius,fireSeconds,fireStartRadius,flameRadius} from './throwableArea.js'
import { Ray,Vector3 } from 'three'
import {isArena,mapId,type State,type Player,type Vec,type Projectile,type Input,type HitZone} from './types.js'
import { guns, needsCycle, modType, throwables, MELEE_IDS } from './items.js'
import { point, clamp, effect, distance, task } from './events.js'
import {vehicleContact,hurtTire} from './tires.js'
import { atCar, beam, clear, eye, floor, height, hitBox, hitCar, trace, solids } from './collision.js'
import { dropAll, consume, landTool, setSlot } from './inventory.js'
import { architecture, world } from './world.js'
import {carveTerrain,terrainHeight} from './terrain.js'
import {disperseSmokeFromBlast,expireSmokeGaps,smokeClearedAt,SMOKE_RADIUS,SMOKE_SECONDS} from './smoke.js'
import {damageFactor,gearSaved,handling,impulse,protection} from './balance.js'
import { leanPose } from './lean.js'
import {clearanceStance} from './stanceClearance.js'
import {panDistance,panMount,type PanCover} from './panCover.js'
import {wallPose,wallPitch} from './clearance.js'
import {focusSway} from './focus.js'
import {castBloom,advanceBloom} from './riftBloom.js'
import {advanceMist,updateMistCloud} from './mistCloud.js'

type Pose=Vec & { id:string; h:number; yaw:number;lean:number; alive:boolean; deaths:number; pan?:PanCover }
type Frame={time:number; poses:Pose[]}
const histories=new WeakMap<State, Frame[]>()
export function panCover(p:Player,s?:State){
  if(p.slots[4]?.id!=='pan')return
  const ready=s&&p.task?.kind==='meleeThrow'&&p.task.target==='pan'&&p.slot===4
  return panMount(p,ready?throwOrigin(s,p):undefined)
}
function pose(p:Player,s?:State):Pose {
  return {...point(p),id:p.id,h:height(p),yaw:p.yaw,lean:p.lean,alive:p.alive,deaths:p.deaths,pan:s&&panCover(p,s)}
}
export function remember(s:State) {
  const frames=histories.get(s) ?? []
  frames.push({time:s.time,poses:s.players.map(p=>pose(p,s))})
  while (frames[0].time<s.time-.32) frames.shift()
  histories.set(s,frames)
}

function eliminate(s:State,p:Player,killer:string,item:string) {
  if(p.task?.kind==='cook')release(s,p,true)
  p.alive=false
  delete p.jumping
  delete p.melee
  delete p.nextPunch
  delete p.focus
  p.down=false
  p.deaths++
  p.eliminatedAt=Math.max(0,s.time)
  if(killer) p.eliminatedBy=killer
  p.car=''
  p.lean=0
  p.task=null
  p.hp=0
  p.respawn=s.config.mode==='training'?1.8:isArena(s.config.mode)?3:0
  const k=s.players.find(v=>v.id===killer)
  if (k && k.team!==p.team) {
    k.kills++
    if (isArena(s.config.mode)) s.scores[k.team]++
  }
  effect(s,'kill',killer,p,{item,target:p.id})
  if (s.config.mode==='br') dropAll(s,p)
}

// Resolve a knockout, bleed-out or forfeit through the same team elimination path.
export function eliminatePlayer(s:State,p:Player,killer:string,item:string) {
  if(!p.alive||p===sandboxPlayer(s,p.id)) return
  eliminate(s,p,killer,item)
  if(s.config.mode!=='br'||isSandboxSession(s)) return
  const team=s.players.filter(v=>v.team===p.team)
  if(team.some(v=>v.alive && !v.down)) return
  for(const ally of team) if(ally.alive) eliminate(s,ally,ally.knockedBy || killer,'bleed')
  const remaining=new Set(s.players.filter(v=>v.alive).map(v=>v.team))
  for(const member of team) member.placement=remaining.size+1
}

export function damage(s:State,p:Player,amount:number,owner:string,item:string,zone:HitZone='chest',travel=0) {
  if (!p.alive || p.protection>0 || amount<=0 || p===sandboxPlayer(s,p.id)) return
  const k=s.players.find(v=>v.id===owner)
  if (k && k!==p && k.team===p.team) return
  const direct=guns[item]&&item!=='orb'
  let coveredHit=false
  if (direct || item==='frag') {
    if(direct)amount*=damageFactor(item,zone,travel)
    const covered=protection(zone)
    const part=covered&&p[covered]
    if (part&&part.hp>0) {
      const saved=gearSaved(item,amount,part.level,part.hp)
      coveredHit=saved>0
      part.hp-=saved
      if (part.hp<=0) part.level=0
      amount-=saved
    }
  }
  const taken=Math.min(amount,p.hp)
  if (k && k!==p) k.damage+=taken
  if (k && item!=='fire' || amount>=3) effect(s,'hit',owner,p,{target:p.id,item,value:taken,...(direct?{zone,travel,...(coveredHit?{surface:'armor'}:{})}:{})})
  // Only the global BR zone permits clutch healing; combat and local hazards still interrupt.
  if (!(item==='zone' && (p.task?.kind==='heal'||p.task?.kind==='boost')) && ['heal','boost','revive','refuel','repair'].includes(p.task?.kind || '')) p.task=null
  p.hp-=taken
  if (p.hp>0) return
  delete p.stanceTransition
  resetStride(p)
  if (p.task?.kind==='cook') release(s,p,true)
  p.task=null
  p.car=''
  p.motion='ground'
  p.lean=0
  const allies=s.players.filter(v=>v!==p && v.alive && v.team===p.team)
  if (s.config.mode==='br' && !p.down && allies.some(v=>!v.down)) {
    p.down=true
    delete p.jumping
    delete p.melee
    p.stance='prone'
    p.knockedBy=owner
    p.hp=80
    effect(s,'down',owner,p,{item,target:p.id})
  } else {
    eliminatePlayer(s,p,owner || p.knockedBy || '',item)
  }
}

export function fire(s:State,p:Player,i:Input,predicted=false) {
  if(p.slot===0||p.slot===4)return swing(s,p,i,predicted)
  const w=p.slots[p.slot]
  if(!w||p.sprint&&!canSprintFire(p)||p.task)return
  if(w.id==='orb')return castBloom(s,p,i,predicted,damage)
  if(!guns[w.id].mag)return
  const pose=wallPose(s,p,w)
  if(pose){
    p.wallPose=pose
    if(p.aim==='ads')p.aim='shoulder'
  }
  if(p.cooldown>0)return
  const g=guns[w.id]
  if (!i.fire && !p.burst || w.mode!=='auto' && p.trigger && !p.burst) return
  if (g.mag && !w.ammo) { p.burst=0; return }
  if (w.mode==='burst' && !p.burst) p.burst=3
  if (p.burst) p.burst--
  if (g.mag) w.ammo--
  p.protection=0
  p.cooldown=Math.max(0,g.interval+p.cooldown)
  // Only the authoritative game creates a mist orb. Its resource and
  // cooldown are predicted above, but it never enters the damage pipeline.
  if(w.id==='mist'){
    if(!predicted){
      const q=toss(s,{...p,throwable:'smoke',lowToss:false})
      q.mistPod=true
      q.mistStart=point(q)
      q.time=8 // out-of-play cleanup, never the ordinary throw's automatic opening
      s.projectiles.push(q)
      effect(s,'throw',p.id,q,{item:'mistPod'})
    }
    return
  }
  if(needsCycle(w.id)&&p.aim==='ads')p.scopeHold=true
  const {kick,spread,side}=handling(p)
  const start=eye(p)
  const count=g.pellets??1
  const sway=focusSway(p)
  for (let n=0;!predicted && n<count;n++) {
    const angle=Math.random()*Math.PI*2
    const offset=Math.sqrt(Math.random())*spread
    const yaw=p.yaw+Math.cos(angle)*offset+p.drift+sway.yaw
    const pitch=pose?pose*wallPitch:p.pitch+Math.sin(angle)*offset+p.recoil+sway.pitch
    const dir=new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
    if (!n) {
      const end=new Vector3().copy(start).addScaledVector(dir,g.speed?65:2.4)
      const d=trace(s,start,end)
      end.copy(start).addScaledVector(dir,d)
      const sample=s.config.mode==='training'?{aimX:yaw,aimY:pitch}:{}
      effect(s,'shot',p.id,start,{item:w.id,end:point(end),value:w.mods.some(m=>modType(m)==='suppressor')?.22:1,...sample})
    }
    const speed=g.speed || 72
    s.projectiles.push({...start,owner:p.id,kind:w.id,vx:dir.x*speed,vy:dir.y*speed,vz:dir.z*speed,time:g.speed?1.4:1/30,lag:clamp(i.lag || 0,0,.25)})
  }
  if(g.mag)impulse(p,kick,side)
}

// Sweep in the historical avatar's local space. Prone characters extend
// along local Z, while a leaning character's chest follows the head.
const localRay=new Ray()
function contact(ray:Ray,b:Pose,melee:boolean){
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
  const dx=ray.origin.x-b.x,dz=ray.origin.z-b.z,v=ray.direction
  localRay.origin.set(dx*c+dz*s,ray.origin.y-b.y,dz*c-dx*s)
  localRay.direction.set(v.x*c+v.z*s,v.y,v.z*c-v.x*s)
  let distance=Infinity,zone:HitZone='chest'
  const pad=melee?.21:0
  function test(id:HitZone,x:number,y:number,z:number,w:number,h:number,d:number){
    const t=hitBox(localRay,x,y,z,w+pad,h,d+pad)
    if(t<distance){distance=t;zone=id}
  }
  if(b.h<.8){
    test('head',0,.22,-.6,.19,.43,.21)
    test('chest',0,.06,-.24,.24,.42,.22)
    test('abdomen',0,.04,.13,.22,.35,.18)
    test('leg',0,.01,.65,.23,.26,.37)
    for(const sign of [-1,1])test('arm',sign*.31,.03,-.32,.09,.29,.33)
  }else{
    const pose=leanPose(b.lean),h=b.h-.3-pose.lower
    test('head',pose.head,h,0,.2,.31,.2)
    test('chest',pose.chest,h*.68,0,.225,h*.32,.22)
    test('abdomen',pose.hip,h*.47,0,.218,h*.21,.195)
    for(const sign of [-1,1]){
      test('arm',pose.arm+sign*pose.armWidth,h*.56,-.06,.096,h*.4,.177)
      test('leg',sign*.127,0,0,.119,h*.47,.17)
    }
  }
  const pan=!melee&&b.pan?panDistance(localRay,b.pan,distance):Infinity
  return {distance,zone,pan}
}

const hands={
  punch:{damage:26,interval:.42,speed:0},
  kick:{damage:36,interval:.7,speed:0}
}

// Only a deliberate empty-handed jump carries a gesture into the air.
// Walking off an edge, a cut chute and an involuntary launch are not jumps.
export const jumpingUnarmed=(p:Player)=>
  p.slot===0&&p.motion==='air'&&!!p.jumping&&!p.chuteReleased&&!p.launched

// One contact per button edge. Resolve it in the same simulation tick, not
// through a frame-rate-dependent moving projectile. Only the authority touches
// the world; prediction owns the short-lived gesture and recovery clock.
function swing(s:State,p:Player,i:Input,predicted:boolean){
  const kick=p.slot===0&&i.actions.includes('kick')
  const airborne=jumpingUnarmed(p)
  if(!airborne&&(p.motion!=='ground'||p.sprint)||p.car||p.down||p.launched||!p.alive||p.task||p.cooldown>0||p.melee)return
  if(!kick&&(!i.fire||p.trigger))return
  const id=p.slot===0?(kick?'kick':'punch'):p.slot===4?MELEE_IDS.find(id=>id===p.slots[4]?.id):undefined
  if(!id)return
  const stats=id==='punch'||id==='kick'?hands[id]:guns[id]
  p.melee={id,duration:stats.interval,time:stats.interval}
  if(airborne)p.melee.airborne=true
  // Advance on accepted punches only, before the prediction/authority split.
  if(id==='punch'){
    p.melee.side=p.nextPunch??'right'
    p.nextPunch=p.melee.side==='right'?'left':'right'
  }
  p.cooldown=stats.interval
  p.aim='hip'
  p.protection=0
  p.burst=0
  if(predicted)return
  const start=eye(p),reach=id==='punch'?1.55:id==='kick'?1.9:2.4
  // Match the boot animation instead of sweeping from eye height above
  // the other avatar when a jump reaches the top of its arc.
  if(kick)start.y=p.y+height(p)*.37
  // The jump punch arcs down from the shoulder. Keep the normal reach and
  // trace one segment, including scenery; no target search or extra hit.
  let pitch=p.pitch
  if(id==='punch'&&airborne){
    start.y=p.y+height(p)*.74
    pitch=Math.max(-1.5,pitch-.46)
  }
  const horizontal=reach*Math.cos(pitch)
  const end={x:start.x+Math.sin(p.yaw)*horizontal,y:start.y+Math.sin(pitch)*reach,z:start.z-Math.cos(p.yaw)*horizontal}
  effect(s,'melee',p.id,start,{item:id,end,value:stats.interval})
  impact(s,{...start,kind:id,owner:p.id,vx:0,vy:0,vz:0,time:0,lag:kick?0:clamp(i.lag??0,0,.25)},end)
}

// Keep our own ray: sampling a thrower's pose can call beam() again.
const scanRay=new Ray()
function visiblePanPoint(s:State,b:Pose,ray:Ray,d:number){
  // A swinging wrist may protrude visually beyond a thin closed door. Do not
  // let it stop a contact on the far side of that door.
  const at=ray.at(d,new Vector3())
  const origin={x:b.x,y:b.y+b.h*.62,z:b.z}
  return trace(s,origin,at)>=distance(origin,at)-1e-5
}
function scanContact(s:State,q:Projectile,to:Vec) {
  const g=q.kind==='punch'||q.kind==='kick'?hands[q.kind]:guns[q.kind]
  const range=distance(q,to)
  const contactInfo:{surface?:string}={}
  let nearest=trace(s,q,to,q.thrown?.075:0,contactInfo)
  let victim:Player|undefined,zone:HitZone='chest'
  const ray=scanRay.copy(beam(q,to))
  let car,tire=-1,pan=false
  for(const c of s.cars) {
    const hit=vehicleContact(s,c,ray,nearest)
    if(hit){ nearest=hit.distance; car=c; tire=hit.tire }
  }
  // Rewind continuously along the simulated path, without moving live bodies.
  const frames=q.lag ? histories.get(s) : undefined
  const frame=frames?.find(f=>f.time>=s.time-q.lag!-.016)
  for (let i=0;i<s.players.length;i++) {
    const p=s.players[i]
    if (!p.alive || p.id===q.owner || p.motion==='plane') continue
    // A private sandbox can remove members and change NPCs during a tick.
    // Never apply a departed occupant's old pose to a new roster entry.
    const historical=frame?.poses[i]?.id===p.id?frame.poses[i]:undefined
    const location=historical??p
    if(Math.abs(q.x-location.x)>range+1.4||Math.abs(q.z-location.z)>range+1.4)continue
    const b=historical??pose(p,g.speed?s:undefined)
    if(!b.alive||b.deaths!==p.deaths)continue
    const hit=contact(ray,b,!g.speed)
    if(hit.pan<nearest&&visiblePanPoint(s,b,ray,hit.pan)){
      nearest=hit.pan
      victim=undefined
      car=undefined
      tire=-1
      pan=true
    }else if (hit.distance<nearest) {
      nearest=hit.distance
      zone=hit.zone
      victim=p
      pan=false
    }
  }
  return {g,range,nearest,ray,victim,zone,car,tire,pan,contactInfo}
}

function kickContact(s:State,owner:string,target:Player){
  const actor=s.players.find(p=>p.id===owner)
  if(!actor||actor.team===target.team||target.protection>0||target.down||target.car||target.launched||
     target.motion!=='ground'&&!(target.motion==='air'&&target.jumping))return false
  damage(s,target,hands.kick.damage,owner,'kick')
  if(!target.alive||target.down)return true
  if(target.task?.kind==='cook')release(s,target,true)
  // Reuse advanceLaunch + slide. Never send a position or force over
  // the wire, ignore a vehicle collider, or replay an interruption twice.
  target.task=null
  delete target.jumping
  delete target.impactCar
  delete target.melee
  delete target.scopeHold
  resetStride(target)
  target.aim='hip'
  target.lean=target.burst=0
  target.sprint=false
  target.motion='air'
  target.launched=.48
  target.vx=4.8*Math.sin(actor.yaw)
  target.vz=-4.8*Math.cos(actor.yaw)
  target.vy=2.7
  return true
}

function impact(s:State,q:Projectile,to:Vec) {
  const {g,range,nearest,ray,victim,zone,car,tire,pan,contactInfo}=scanContact(s,q,to)
  if (nearest>=range) {
    q.travel=(q.travel??0)+range
    return false
  }
  const at=ray.at(nearest,new Vector3())
  if(q.kind==='kick'){
    if(victim&&!kickContact(s,q.owner,victim))return true
  }else if (victim) damage(s,victim,g.damage,q.owner,q.kind,zone,(q.travel??0)+nearest)
  else if (car && car.hp>0 && car.kind!=='bike') {
    // A single contact spends damage once, never on both the tire and hull.
    if(tire>=0)hurtTire(car,tire,g.damage)
    else car.hp=Math.max(0,car.hp-g.damage)
    if (!car.hp && car.kind!=='raft') {
      car.speed=0
      effect(s,'blast',q.owner,car,{item:'fire'})
      for (const p of s.players) if (p.car===car.id) {
        p.car=''
        p.motion='air'
        p.y=car.y+1.9
        damage(s,p,150,q.owner,'fire')
      }
    }
  }
  if(q.kind==='pickaxe'&&!victim&&!car&&contactInfo.surface===undefined)carveTerrain(s,at,'pickaxe')
  const surface=pan?'pan':g.speed&&!victim&&!car?contactInfo.surface:undefined
  effect(s,'impact',q.owner,at,{item:q.kind,target:victim?.id,surface})
  return true
}

const fuse=(id:string)=>id==='flash'?2.5:id==='smoke'?3:id==='rift'?4:5
const toolId=(p:Player)=>p.slot===4?MELEE_IDS.find(id=>id===p.slots[4]?.id):undefined

// Both the arc and the actual release come from this world-space hand.
// Shorten the reach against cover instead of spawning through it.
export function throwOrigin(s:State,p:Player):Vec {
  const start=eye(p)
  const tool=toolId(p)||p.task?.kind==='throw'&&MELEE_IDS.some(id=>id===p.task?.target)
  const low=!tool&&p.lowToss
  // The collision capsule changes size on the input edge. Carry this hand
  // through the same cleared stand/crouch transition as the torso instead.
  // Preview and release both use this point, before the usual cover trace.
  if(!tool&&p.slot===5&&p.motion==='ground'&&!p.car&&!p.down&&p.stance!=='prone'&&
    (p.stanceTransition||p.stanceVisual)){
    const pose=clearanceStance(s,p)
    const dy=.56*(p.stance==='crouch'?pose.stand:-pose.crouch)
    // A leaned eye can reach beyond the body clearance column.
    if(!pose.prone&&(!p.lean||
      clear(s,start.x,start.y+Math.min(0,dy)-.105,start.z,Math.abs(dy)+.21,.105)))start.y+=dy
  }
  if(low)start.y=p.y+(start.y-p.y)*.55
  if(p.motion!=='ground'||p.car)return start
  const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw)
  const forward=.44*Math.cos(p.pitch)+.105*Math.sin(p.pitch)
  const end={
    x:start.x+.15*cs+forward*sn,z:start.z+.15*sn-forward*cs,
    y:low?start.y:clamp(start.y+.44*Math.sin(p.pitch)-.105*Math.cos(p.pitch),p.y+.2,start.y+.2)
  }
  const length=distance(start,end)
  let limit=trace(s,start,end,.105)
  const ray=beam(start,end)
  for(const car of s.cars)limit=Math.min(limit,hitCar(ray,car)-.1)
  if(tool)for(const other of s.players){
    if(other.id===p.id||!other.alive||other.motion==='plane'||distance(p,other)>2.5)continue
    limit=Math.min(limit,contact(ray,pose(other),true).distance)
  }
  return limit<length?point(ray.at(Math.max(0,limit-.01),new Vector3())):end
}

function toss(s:State,p:Player,drop=false):Projectile {
  const speed=drop?0:p.lowToss?10:23
  const pitch=clamp(p.pitch+(p.lowToss?.14:.38),-1.52,1.52)
  const dir=speed*Math.cos(pitch)
  const start=drop?eye(p):throwOrigin(s,p)
  return {...start,kind:p.throwable,owner:p.id,low:p.lowToss,
    vx:drop?0:dir*Math.sin(p.yaw)+p.vx,vy:drop?0:speed*Math.sin(pitch)+p.vy,vz:drop?0:-dir*Math.cos(p.yaw)+p.vz,
    time:p.task?.kind==='cook'?p.task.time:fuse(p.throwable)}
}
function next(q:Projectile,dt:number) {
  return {x:q.x+q.vx*dt,y:q.y+q.vy*dt,z:q.z+q.vz*dt}
}

function bounce(s:State,q:Projectile,dt:number,preview=false) {
  // Keep each sweep shorter than the projectile diameter, even at a thin window.
  const steps=Math.max(1,Math.ceil(Math.hypot(q.vx,q.vy,q.vz)*dt/.14))
  for(let k=0;k<steps;k++) {
    const to=next(q,dt/steps)
    const y=terrainHeight(s,to.x,to.z)
    const b=solids(s,to.x,to.z,.1).find(b=>to.y>b.y-.1 && to.y<b.y+b.h+.1)
    const c=s.cars.find(c=>to.y>c.y-.1 && to.y<c.y+1.95 && atCar(c,to.x,to.z,.1))
    if (to.y<y+.1 || b || c) {
      if(q.mistPod)return true // first contact, no bounce cue
      const strength=Math.hypot(q.vx,q.vy,q.vz)
      if(!preview&&strength>1.6&&q.kind!=='fire')effect(s,'bounce',q.owner,q,{item:q.kind,value:strength})
      if(q.kind==='fire')return true
      const elasticity=q.kind==='rift'?.24:q.low?.52:1
      if (b && q.y>b.y-.1 && q.y<b.y+b.h+.1) {
        if (Math.abs(q.x-b.x)>=b.w/2+.1) q.vx*=-.6*elasticity
        else q.vz*=-.6*elasticity
      } else if (c && q.y>c.y-.1 && q.y<c.y+1.95) {
        q.vx*=-.5
        q.vz*=-.5
      } else {
        if(q.vy<0)q.landed=true
        q.vy*=-.38*elasticity
        q.vx*=.74*elasticity
        q.vz*=.74*elasticity
        if (to.y<y+.1) q.y=y+.1
        if(b&&q.y>b.y+b.h)q.y=b.y+b.h+.1
        if(Math.abs(q.vy)<.35)q.vy=0
      }
      return true
    }
    Object.assign(q,to)
  }
  q.vy-=10*dt
  return false
}
// These are independent game objects, not copies of the player's gear.
// Only a server-validated slot-four ID can start this path.
function toolFlight(s:State,p:Player,id:typeof MELEE_IDS[number]):Projectile {
  const speed=id==='pan'?17:19.5
  const pitch=clamp(p.pitch+.23,-1.52,1.52)
  const dir=speed*Math.cos(pitch)
  return {...throwOrigin(s,p),kind:id,thrown:true,owner:p.id,time:7,
    vx:dir*Math.sin(p.yaw)+p.vx,vy:speed*Math.sin(pitch)+p.vy,vz:-dir*Math.cos(p.yaw)+p.vz}
}

export function handleToolThrow(s:State,p:Player,i:Input,predicted:boolean){
  const id=toolId(p),ready=i.actions.includes('readyThrow')
  if(p.task&&p.task.kind!=='meleeThrow')return
  if(!id||p.motion!=='ground'||p.car||p.sprint||p.down||!p.alive||p.launched||p.cooldown>0||p.melee||
      i.actions.includes('cancel')||p.task&&(ready||p.task.target!==id)){
    p.task=null
    return
  }
  if(!p.task){
    if(!ready||p.trigger)return
    p.task={kind:'meleeThrow',target:id,time:1,duration:1}
  }
  if(i.fire&&!p.trigger)p.task.held=true
  if(!p.task.held||i.fire)return
  if(!predicted){
    const q=toolFlight(s,p,id)
    s.projectiles.push(q)
    effect(s,'throw',p.id,q,{item:id})
  }
  setSlot(p,0)
  p.slots[4]=null
  delete p.holsteredSlot
  p.protection=0
  task(p,'throw',.44,id)
}

// Advance the same swept segment for display and authority. Stop on the
// first hit, then settle on the supporting floor; never run a melee impact
// (which would let a flying pickaxe change terrain) or a grenade timer.
function moveTool(s:State,q:Projectile,dt:number,preview=false){
  const to=next(q,dt)
  to.y-=5*dt*dt
  const edge=world(mapId(s.config)).radius-.32
  const {range,nearest,ray,victim,car,g,zone}=scanContact(s,q,to)
  let limit=range
  for(const k of ['x','z'] as const){
    if(Math.abs(to[k])>edge&&ray.direction[k])
      limit=Math.min(limit,Math.max(0,(Math.sign(to[k])*edge-q[k])/ray.direction[k]))
  }
  const hit=nearest<range&&nearest<=limit
  if(!hit&&limit>=range&&q.time>0){
    Object.assign(q,to)
    q.vy-=10*dt
    q.travel=(q.travel??0)+range
    return false
  }
  const stop=Math.min(nearest,limit)
  const at=point(ray.at(Math.max(0,stop-.015),new Vector3()))
  at.x=clamp(at.x,-edge,edge)
  at.z=clamp(at.z,-edge,edge)
  Object.assign(q,at)
  if(!preview){
    if(hit&&victim)damage(s,victim,g.damage,q.owner,q.kind,zone,(q.travel??0)+stop)
    effect(s,'impact',q.owner,at,{item:q.kind,target:hit?victim?.id??car?.id:undefined})
    landTool(s,q.owner,{...at,y:floor(s,at.x,at.z,at.y,.01)},q.kind)
  }
  return true
}

export function trajectory(s:State,p:Player) {
  const id=toolId(p)
  const q=id?toolFlight(s,p,id):toss(s,p)
  const pts=[point(q)]
  for (let i=0;i<Math.ceil(q.time*30);i++) {
    const dt=Math.min(1/30,q.time-i/30)
    const hit=q.thrown?moveTool(s,q,dt,true):bounce(s,q,dt,true)
    pts.push(point(q))
    if (hit) break
  }
  return pts
}

export function prepareThrow(s:State,p:Player,held:boolean,arm:boolean,predicted:boolean) {
  if(!p.bag[p.throwable])return
  arm=arm&&p.throwable!=='fire'
  if(!p.task&&(held||arm))task(p,'cook',fuse(p.throwable),p.throwable)
  const current=p.task
  if(current?.kind!=='cook')return
  if(held&&!current.held){
    current.held=true
    if(p.throwable!=='fire'&&!current.armed&&!predicted)effect(s,'pin_pull',p.id,p,{item:p.throwable})
  }
  if(arm&&!current.armed){
    current.armed=true
    if(!predicted)effect(s,'spoon_release',p.id,p,{item:p.throwable})
  }
}
export function release(s:State,p:Player,drop=false,predicted=false) {
  if(p.task?.kind!=='cook')return
  if(drop&&!p.task.armed){p.task=null;return}
  const q=toss(s,p,drop)
  if (!consume(p,p.throwable)) { p.task=null; return }
  if (!predicted) {
    s.projectiles.push(q)
    effect(s,'throw',p.id,q,{item:q.kind})
  }
  task(p,'throw',.44,q.kind)
  p.protection=0
  if (!p.bag[p.throwable]) p.throwable=throwables.find(id=>p.bag[id]) || 'frag'
}

function explode(s:State,q:Projectile) {
  const {kind,owner}=q
  effect(s,'blast',owner,q,{item:kind})
  if (kind==='flash' || kind==='frag') {
    for (const p of s.players) {
      if(!p.alive||distance(q,p)>11)continue
      const t=eye(p)
      const visible=(v:Vec)=>trace(s,q,v)>=distance(q,v)-.015
      if(kind==='frag'){
        const chest={x:p.x,y:p.y+height(p)*.55,z:p.z}
        const d=distance(q,chest)
        if(d>=fragRadius||!(visible(chest)||visible(t)||visible({...chest,y:p.y+.12})))continue
        damage(s,p,fragDamage(d),owner,kind)
        if(p.alive){
          p.ringing=Math.max(p.ringing??0,1.8*(1-d/fragRadius))
          p.shock=Math.max(p.shock??0,.35*(1-d/fragRadius))
        }
      }else{
        const d=distance(q,t)
        if(d>6.5||!visible(t))continue
        const facing=d<.05?1:(((q.x-t.x)*Math.sin(p.yaw)-(q.z-t.z)*Math.cos(p.yaw))*Math.cos(p.pitch)+(q.y-t.y)*Math.sin(p.pitch))/d
        const strength=clamp(6.5-d,0,1)
        const direct=clamp((facing-.05)/.72,0,1)
        p.flash=Math.max(p.flash,strength*(.58+4.92*direct))
        p.ringing=Math.max(p.ringing??0,strength*(1.5+4*direct))
      }
    }
    if(kind==='frag'){
      disperseSmokeFromBlast(s,q)
      carveTerrain(s,q,'frag')
    }
    return
  }
  if(kind==='fire'){
    const y=floor(s,q.x,q.z,q.y,.02)
    const wood=architecture(mapId(s.config)).some(b=>(b.style==='lodge'||b.style==='store')&&
      Math.abs(b.x-q.x)<b.w/2+.35&&Math.abs(b.z-q.z)<b.d/2+.35)
    s.areas.push({...point(q),y,kind,owner,radius:fireStartRadius,time:fireSeconds,wood})
  }else if(kind==='rift'){
    s.areas.push({...point(q),kind,owner,radius:0,time:zoneSeconds})
  }else if(kind==='smoke'){
    s.areas.push({...point(q),kind,owner,radius:SMOKE_RADIUS,time:SMOKE_SECONDS})
  }
}

function updateAreas(s:State,dt:number){
  // Advance field clouds before any other area reads coverage, irrespective of list order.
  for(const a of s.areas)if(a.mist)updateMistCloud(s,a)
  const covered=(v:Vec)=>s.areas.some(a=>a.kind==='smoke'&&distance(a,v)<a.radius&&!smokeClearedAt(a,v,s.time))
  // Multiple overlapping patches cannot stack the same lingering effect.
  const burning=new Set<Player>()
  for(const a of s.areas){
    const before=a.time
    a.time=Math.max(0,a.time-dt)
    if(a.kind==='smoke')expireSmokeGaps(a,s.time)
    else if(a.kind==='rift'){
      a.radius=throwableZoneRadius(a.time)
      if(Math.ceil(before*2-1e-6)===Math.ceil(a.time*2-1e-6))continue
      for(const p of s.players)if(a.radius>0&&p.alive&&distance(p,a)<=a.radius)damage(s,p,5,a.owner,a.kind)
    }else if(a.kind==='fire'){
      if(covered(a)){a.time=0;continue}
      a.radius=flameRadius(a.time,!!a.wood)
      if(a.wood)for(const b of solids(s,a.x,a.z,a.radius)){
        if(b.kind!=='door'||distance(a,b)>a.radius+b.w/2)continue
        s.doors[b.id]=true
        s.burntDoors??={}
        s.burntDoors[b.id]=true
      }
      for(const p of s.players){
        if(!p.alive||p.protection||burning.has(p)||distance(p,a)>a.radius||Math.abs(a.y-p.y)>1.5||covered(p))continue
        const source={...point(a),y:a.y+.3},target={...point(p),y:p.y+.32}
        if(trace(s,source,target)<distance(source,target)-.02)continue
        if(a.owner!==p.id&&s.players.some(v=>v.id===a.owner&&v.team===p.team))continue
        burning.add(p)
        p.burn=4
        p.burnOwner=a.owner
        if(p.aim==='ads')p.aim='hip'
      }
    }
  }
  for(const p of s.players)if(p.burn){
    if(!p.alive||covered(p)||p.motion==='swim')p.burn=0
    if(!burning.has(p))p.burn=Math.max(0,p.burn-dt)
    if(p.burn)damage(s,p,dt*(burning.has(p)?11:4),p.burnOwner??'','fire')
    else delete p.burnOwner
  }
  s.areas=s.areas.filter(a=>a.time>0)
}

export function ordnance(s:State,dt:number) {
  // A hit can release another player's cooked throwable during this iteration.
  const active=s.projectiles
  s.projectiles=[]
  for (const q of active) {
    if(q.kind==='orb'){
      if(advanceBloom(s,q,dt,damage))s.projectiles.push(q)
      continue
    }
    if(q.mistPod){
      const contact=!q.landed&&bounce(s,q,dt)
      if(advanceMist(s,q,dt,contact))s.projectiles.push(q)
      continue
    }
    q.time-=dt
    if(q.thrown){
      if(!moveTool(s,q,dt))s.projectiles.push(q)
    }else if (guns[q.kind]) {
      const to=next(q,dt)
      if (impact(s,q,to)) continue
      Object.assign(q,to)
      q.vy-=dt*4
      if (q.time>0) s.projectiles.push(q)
    } else {
      const expired=q.time<=1e-6
      const waitForGround=q.kind==='rift'&&!q.landed&&q.time>-5
      const hit=(!expired||waitForGround)&&bounce(s,q,dt)
      if((q.kind==='fire'&&hit)||(expired&&(!waitForGround||q.landed)))explode(s,q)
      else s.projectiles.push(q)
    }
  }
  updateAreas(s,dt)
}
