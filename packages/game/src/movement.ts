import {blockWalkers} from './walkerCollision.js'
import {roadDriveTrim,roadLaunchDrive,roadSteeringGain,steeringStep,stepRoadRoll,crestResponse} from './roadResponse.js'
import {launchAssist} from './roadLaunch.js'
import {CROUCH_CARRY_SECONDS,CROUCH_PAIR_SECONDS,SPRINT_STOP_SECONDS,resetStride} from './sprintCarry.js'
import {advanceStance,changeStance} from './stance.js'
import {mapId,type State,type Player,type Input,type Car,type Box,type Vec} from './types.js'
import { world, roadDistance, standingSill, windowOpening } from './world.js'
import {terrainHeight,terrainRoadHeight} from './terrain.js'
import {advanceBike} from './mountainBike.js'
import {flyGlider} from './glider.js'
import { rearSeatAllowed } from './motorcycle.js'
import {acceptSeat,tickSeatReturn} from './seatReturn.js'
import {advanceRaft,sampleCrew} from './raft.js'
import { hasRoadEngine, hasRoadTires, motoShape, seatMount, vehicleSpec, watercraft } from './vehicles.js'
import {advanceBoat} from './motorboat.js'
import {floodedAt,sink} from './waterVehicles.js'
import {tireGrip} from './tires.js'
import {fuelLevel,spendFuel} from './fuel.js'
import { beam, hitBox, clear, clearLean, floor, height, solids, obstructed, trace, touchesCar, roadContactWeight, carPoint, seatPose } from './collision.js'
import { clamp, task, point, effect, distance } from './events.js'
import { damage, release } from './combat.js'
import { EMERGENCY_CHUTE_HEIGHT,canCutChute,canDeployEmergency,endFlight,steerFlight } from './flight.js'
import { guns } from './items.js'
import { MAX_AIR, hasSidearm, remainingAir, submerged } from './swim.js'
import {boostPerks,remainingBoost} from './boost.js'
import {updateFocus} from './focus.js'
import {disperseSmokeFromVehicle} from './smoke.js'

// Sweep the avatar through both faces of a reveal. Sampling alone can
// skip a corner when the path just grazes the far jamb at an angle.
function throughWindow(s:State,b:Box,from:Vec,to:Vec,body:number){
  const across=b.w>b.d?'z':'x'
  const a=from[across]-b[across], end=to[across]-b[across]
  if(a*end>=0||Math.abs(end)<Math.min(b.w,b.d)/2+.32)return false
  const y=b.y+b.h+.001
  const dx=Math.abs(to.x-from.x), dz=Math.abs(to.z-from.z)
  const ray=beam({x:from.x,y,z:from.z},{x:to.x,y,z:to.z})
  const length=Math.hypot(dx,dz)
  for(const part of solids(s,(from.x+to.x)/2,(from.z+to.z)/2,dx/2+.32,dz/2+.32)){
    if(hitBox(ray,part.x,part.y-body,part.z,part.w/2+.32,part.h+body,part.d/2+.32)<=length)return false
  }
  return true
}

function traverse(s:State,p:Player,jumpInPlace:boolean) {
  const dirX=Math.sin(p.yaw),dirZ=-Math.cos(p.yaw)
  for (let d=.25;d<=1.55;d+=.15) {
    const x=p.x+dirX*d,z=p.z+dirZ*d
    const b=solids(s,x,z,.16).find(b=>b.y+b.h>p.y+.34 && b.y<p.y+1.5)
    if (!b) continue
    // The combined Jump/Vault binding can still land on a low ledge.
    // Jump first, then steer; forward + the same key commits to crossing.
    if(jumpInPlace&&standingSill(b))return false
    const top=b.y+b.h
    if (top-p.y>2.65 || b.kind==='door') break
    // Choose a clear ledge or, for thin obstacles, a landing on the far side.
    const thin=b.kind==='sill' || b.kind==='fence'
    const target=d+(thin?1.05:.74)
    const to={x:p.x+dirX*target,y:top,z:p.z+dirZ*target}
    if (thin) to.y=floor(s,to.x,to.z,top)
    const opening=b.kind==='sill'
    // Clear the upper opening, then let normal gravity handle the descent.
    const drop=opening&&to.y<p.y-.4
    if(drop)to.y=p.y
    if (!clear(s,to.x,to.y,to.z,1.82)) return false
    const tuck=opening&&height(p)>windowOpening(b)
    const body=opening&&!tuck?height(p):1.28
    if(opening&&!throughWindow(s,b,p,to,body))return false
    for(let r=0;r<target;r+=.16)
      if (!clear(s,p.x+dirX*r,top,p.z+dirZ*r,body,opening?.32:.24)) return false
    if(tuck)p.stance='crouch'
    p.mantle={from:point(p),top,to}
    if(drop)p.mantle.drop=true
    p.motion='vault'
    p.sprint=false
    p.vx=p.vz=p.vy=0
    const climb=top-p.y>1.45
    task(p,climb?'climb':'vault',climb?.87:.55)
    return true
  }
  return false
}

function mantle(p:Player,dt:number) {
  const m=p.mantle!, t=p.task!
  t.time-=dt
  const progress=clamp(1-t.time/t.duration,0,1)
  const along=clamp((progress-.3)/.45,0,1)
  p.x=m.from.x+(m.to.x-m.from.x)*along
  p.z=m.from.z+(m.to.z-m.from.z)*along
  p.y=m.from.y+(m.top-m.from.y)*clamp(progress/.3,0,1)-(m.top-m.to.y)*clamp((progress-.75)/.25,0,1)
  if(progress>=1) {
    p.motion=m.drop?'air':'ground'
    p.task=null
    p.mantle=undefined
  }
}

export function ride(s:State,p:Player,c:Car,seat:number) {
  const capacity=vehicleSpec(c).seats
  if(!Number.isInteger(seat)||seat<0||seat>=capacity||c.flip||c.flooded||!c.hp)return false
  if (s.players.some(v=>v.id!==p.id && v.alive && v.car===c.id && v.seat===seat)) return false
  if(c.airborne&&p.car!==c.id)return false
  if(!acceptSeat(p,c,seat,capacity))return false
  if((c.kind==='motorcycle'||c.kind==='buggy'||c.kind==='glider'||c.kind==='bike')&&(p.car!==c.id||p.seat!==seat)){
    p.yaw=c.yaw+seatMount(seat,c.kind).facing
    p.pitch=0
  }
  p.motion='drive'
  resetStride(p)
  delete p.stanceTransition
  p.task=null
  p.car=c.id
  p.seat=seat
  p.sprint=false
  p.lean=0
  p.burst=0
  p.recoil=p.drift=p.chain=0
  p.stance='stand'
  p.aim='hip'
  seated(p,c)
  return true
}

function offset(c:Car,right:number,forward:number) {
  const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw)
  return {x:c.x+right*cs+forward*sn,z:c.z+right*sn-forward*cs}
}

function seated(p:Player,c:Car) {
  const {eyeX,eyeY,forward}=seatPose(p.seat,p.aim!=='hip',p.yaw-c.yaw,c.kind)
  const {x,y,z}=carPoint(c,eyeX,eyeY,forward)
  p.x=x
  p.z=z
  p.y=y-1.66
  p.vx=Math.sin(c.yaw)*c.speed
  p.vz=-Math.cos(c.yaw)*c.speed
  p.vy=c.climb??Math.sin(c.pitch||0)*c.speed
}

// Match the rounded dashboard cutoff. Undefined means too fast to leave;
// the new cost only applies to voluntary exits from four-wheel road cars.
const walkOffSpeed=8
export function exitDamage(c:Car) {
  const speed=Math.abs(c.speed)
  if(c.flooded||speed<=walkOffSpeed)return 0
  if(!hasRoadTires(c)||Math.round(speed*3.6)>60)return
  const fraction=clamp((speed-walkOffSpeed)/(60/3.6-walkOffSpeed),0,1)
  return Math.max(1,Math.round(91*fraction*fraction))
}

// Leave sideways through the open cockpit, clear of the banked hull.
// Test both sides in seat order, never snapping a pilot to the terrain.
function airborneExit(s:State,p:Player,c:Car){
  if(!p.alive||p.down||p.car!==c.id||!c.hp||c.flip||c.flooded)return
  const side=p.seat?1:-1, row=seatMount(p.seat,c.kind).forward
  const from=carPoint(c,0,1,row)
  for(const sign of [side,-side]){
    const {x,z}=offset(c,sign*2.45,row)
    const y=c.y
    if(Math.max(Math.abs(x),Math.abs(z))>world(mapId(s.config)).radius-.35||
       terrainHeight(s,x,z)>y||!clear(s,x,y,z,1.82))continue
    if(s.players.some(v=>v.id!==p.id&&v.alive&&!v.car&&Math.abs(v.y-y)<1.82&&Math.hypot(v.x-x,v.z-z)<.68))continue
    const to={x,y:y+1,z}
    if(trace(s,from,to,.32)>=distance(from,to)-.001)return {x,y,z}
  }
}

export function exitPoint(s:State,p:Player,c:Car) {
  if(c.kind==='glider'&&c.airborne)return airborneExit(s,p,c)
  if(c.airborne||exitDamage(c)===undefined)return
  if(!c.flooded&&c.flip&&Math.abs(c.flip)<Math.PI)return
  const side=p.seat%2?1:-1, row=seatMount(p.seat,c.kind).forward
  // Try both doors and the tailgate. A clear destination behind a thin wall is not a valid exit.
  const from={x:c.x,y:c.y+1.05,z:c.z}
  const exits=c.kind==='motorcycle'?[[1.05*side,row],[-1.05*side,row],[0,-1.86]]:
      c.kind==='bike'?[[.97*side,row],[-.97*side,row],[0,-1.63]]:[[1.85*side,row],[-1.85*side,row],[1.85*side,-row],[-1.85*side,-row],[0,-2.9]]
  // A tilted wreck on the bank can obstruct two doors at once. Spread
  // swimmers over both ends and wider side positions, still testing every
  // route against the shore, bridge supports, hulls and previous occupants.
  if(c.flooded||watercraft(c))for(const sign of [side,-side]){
    for(const z of [0,1.25,-1.25])exits.push([2.45*sign,z])
    for(const x of [0,.92,-.92])exits.push([x,3.15*sign])
  }
  for (const [right,forward] of exits) {
    // Never place a jumping passenger in the path of a reversing car.
    if(!right&&!c.flooded&&c.speed < -walkOffSpeed)continue
    const {x,z}=offset(c,right,forward)
    // Leave at the current depth. Under a bridge, the deck is not an exit.
    const bed=terrainHeight(s,x,z)
    const atSea=c.flooded||watercraft(c)||c.y<-.3
    const y=atSea?(bed<-1.25?clamp(p.y,bed,-1.22):bed):c.kind==='glider'?floor(s,x,z,c.y+.5):terrainRoadHeight(s,x,z)
    if (!atSea&&y<-.9 || Math.abs(y-c.y)>1.6 || Math.max(Math.abs(x),Math.abs(z))>world(mapId(s.config)).radius-.35) continue
    if (!clear(s,x,y,z,1.82) || s.players.some(v=>v.id!==p.id && v.alive && !v.car && Math.hypot(v.x-x,v.z-z)<.68)) continue
    const to={x,y:y+1,z}
    if(trace(s,from,to,.23)<distance(from,to)-.001) continue
    return {x,y,z}
  }
}

// Fit a plane to the wheel contacts. Shorelines aren't invisible walls:
// only reaching swimming depth with the chassis in water disables propulsion.
function terrain(s:State,c:Car) {
  const sample=(side:number,front:number)=>{
    const {x,z}=offset(c,.85*side,(c.kind==='motorcycle'?motoShape.hub:1.31)*front)
    const y=terrainRoadHeight(s,x,z)
    // A deck overhead is not the wheel's support surface.
    return y-c.y>.85 ? terrainHeight(s,x,z) : y
  }
  if(c.kind==='motorcycle'){
    const front=sample(0,1),back=sample(0,-1)
    c.y=(front+back)/2
    c.pitch=Math.atan2(front-back,motoShape.hub*2)
    return
  }
  const fl=sample(-1,1),fr=sample(1,1),bl=sample(-1,-1),br=sample(1,-1)
  c.y=(fl+fr+bl+br)*.25
  c.pitch=Math.atan2(fl+fr-bl-br,5.24)
  c.roll=Math.atan2(fr+br-fl-bl,3.4)
}

function rollover(c:Car,direction:number){
  delete c.crestBrake
  delete c.rollAssist
  delete c.recovering
  c.flip=Math.sign(direction||1)*.01
  c.boosting=false
  c.steer=c.speed=0
}

// A pedestrian contact is resolved once per overlap, even when a high-speed
// frame has to be split into many short collision sweeps.
function contact(s:State,c:Car,driver:Player|undefined,predicted:boolean,actors:Player[]){
  const speed=Math.abs(c.speed)
  const players=actors.filter(p=>touchesCar(c,p))
  if(!players.length){if(c.contacts?.length)c.contacts=[];return true}
  if(speed<2.5)return players.every(p=>p.launched||c.contacts?.includes(p.id))
  const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw)
  for(const p of players){
    if(!p.alive||c.contacts?.includes(p.id)||p.launched||p.protection>0)continue
    if(driver&&driver.team===p.team)return false
    if(!predicted){
      const dx=p.x-c.x,dz=p.z-c.z
      const right=dx*cs+dz*sn,leading=(dx*sn-dz*cs)*Math.sign(c.speed)
      const side=Math.sign(right)||1
      const push=Math.min(10,2.5+.28*speed)*side
      const velocity=c.speed*1.1
      // Arcade HP ramp from the existing 9 km/h overlap gate to a full
      // 100 HP at 24 on the game HUD. Cap before weighting edge contact.
      const hp=100*clamp((speed*3.6-9)/15,0,1)*roadContactWeight(c,right,leading)
      damage(s,p,hp,driver?.id??'','vehicle')
      if(p.task?.kind==='cook')release(s,p,true)
      effect(s,'bodyContact',driver?.id??'',p,{target:p.id,item:'vehicle',value:speed})
      p.impactCar=c.id
      delete p.jumping
      resetStride(p)
      delete p.stanceTransition
      p.motion='air'
      p.task=null
      p.mantle=undefined
      p.aim='hip'
      p.sprint=false
      p.lean=0
      p.launched=1.25
      p.vx=sn*velocity+cs*push
      p.vz=-cs*velocity+sn*push
      p.vy=Math.min(8,2+speed*.36)
    }
    c.speed*=.86
  }
  c.contacts=players.map(p=>p.id)
  return true
}

// An intentional hold starts the road engine. A tap bound to the driver seat does not.
const ROAD_START_HOLD_SECONDS=.25
function clearRoadStart(c:Car){
  delete c.ignitionHold;delete c.ignitionDriver;delete c.ignitionNeedsRelease
}
function tickRoadStart(c:Car,driver:Player|undefined,i:Input|undefined,dt:number){
  if(!driver||!c.engineOff||!hasRoadEngine(c)||!c.hp||c.flooded||c.airborne||c.flip||fuelLevel(c)<=0){
    clearRoadStart(c);return
  }
  if(c.ignitionDriver!==driver.id){
    clearRoadStart(c);c.ignitionDriver=driver.id
  }
  if(!i||i.movementGap){delete c.ignitionHold;return}
  if(i.moveZ<.45){delete c.ignitionHold;delete c.ignitionNeedsRelease;return}
  if(c.ignitionNeedsRelease)return
  c.ignitionHold=(c.ignitionHold??0)+dt
  if(c.ignitionHold+1e-8>=ROAD_START_HOLD_SECONDS){
    delete c.engineOff;delete c.recovering;clearRoadStart(c)
  }
}

function integrate(s:State,c:Car,driver:Player|undefined,i:Input|undefined,dt:number,predicted=false) {
  if(c.launch&&(!c.hp||c.flooded||c.flip||floodedAt(s,c)))delete c.launch
  if(c.kind==='glider'&&!c.flooded&&!floodedAt(s,c))return flyGlider(s,c,driver?i:undefined,dt)
  if (!c.hp) { c.speed=0; return }
  if(c.kind==='raft'){advanceRaft(s,c,i,dt);return}
  if(c.kind==='bike')return advanceBike(s,c,driver,driver?i:undefined,dt)
  if(c.kind==='boat'){advanceBoat(s,c,i,dt);return}
  if(c.flooded||floodedAt(s,c)){sink(s,c,dt);return}
  if(c.flip){
    clearRoadStart(c)
    // Turning over never moves the hull or refunds crash damage. Check
    // the space the upright car will occupy before applying powered input.
    let assist:Input|undefined
    if(driver&&driver.alive&&!driver.down&&i?.moveX&&i.moveZ&&!c.airborne&&
       hasRoadTires(c)&&!c.engineOff&&fuelLevel(c)>0&&Math.abs(c.flip)<Math.PI){
      const upright={...c,flip:0}
      if(!obstructed(s,upright)&&!s.players.some(p=>p.alive&&touchesCar(upright,p)))assist=i
    }
    stepRoadRoll(c,dt,assist)
    if(c.rollAssist)spendFuel(c,c.rollAssist,dt)
    return
  }
  tickRoadStart(c,driver,i,dt)
  const speed=Math.abs(c.speed)
  const request=i?.moveZ||0
  const throttle=!c.engineOff&&fuelLevel(c)>0?request:0
  const assist=launchAssist(c,driver?.id,i,throttle,dt)
  const braking=c.handbrake || i?.brake || c.speed*request<0
  c.boosting=!!i?.sprint&&throttle>0&&!braking&&c.speed>=0
  const spec=vehicleSpec(c)
  const {flats,front,pull}=tireGrip(c)
  const narrow=c.kind==='motorcycle',wheelbase=narrow?2*motoShape.hub:2.62
  const steerInput=i?.moveX??0
  const gain=roadSteeringGain(speed,narrow)
  const tirePull=pull*Math.min(1,speed/3)/(1+.002*speed**2)
  const stop=spec.steer*gain*(1-.13*front)
  const target=steerInput*stop+tirePull
  // The lower high-speed lock takes effect even if previous wheel lock
  // was requested at lower speed. Within that limit, retain steering inertia.
  const steer=steeringStep(c.steer??0,target,speed,dt,Math.abs(steerInput)>.02)
  c.steer=clamp(steer,-stop+Math.min(0,tirePull),stop+Math.max(0,tirePull))
  if (braking || !throttle) {
    // Switching the motor off leaves the same rolling momentum as an empty
    // seat, but still permits steering, braking and tire contact.
    const coasting=(!driver||c.engineOff)&&!braking
    const drag=c.handbrake?28:braking?23:coasting?.55+.0035*speed**2:3+.012*speed**2
    const gravity=coasting?-7*Math.sin(c.pitch||0):0
    const rolling=c.speed+gravity*dt
    c.speed=Math.abs(rolling)<=drag*dt?0:clamp(rolling-Math.sign(rolling)*drag*dt,-15,spec.max+1)
  } else {
    // Blend at the shoulder instead of abruptly clamping speed as a tire leaves the road.
    const verge=spec.offroad===1?0:clamp((roadDistance(mapId(s.config),c.x,c.z)-3)/3,0,1)
    const traction=1-verge*(1-spec.offroad)
    const drive=throttle>0?(c.boosting?spec.boost:spec.drive)*traction:7
    const nominal=drive*throttle*(1-.17*flats)
    const grade=7*Math.sin(c.pitch||0)
    const load=Math.max(0,grade)+flats*(.65+.098*speed)
    // Soften available acceleration, not the effort needed to overcome
    // grade and rolling resistance. A damaged car can still crawl if it
    // had enough drive for the slope before the response change.
    const assistFloor=Math.min(nominal,load+Math.max(0,nominal-load)*.26)
    const engine=throttle>0?Math.max(nominal*Math.min(1,roadLaunchDrive(speed)+assist),assistFloor):nominal
    spendFuel(c,throttle,dt)
    const driveAfterDrag=engine-.011*c.speed*speed
    const trim=throttle>0?roadDriveTrim(speed,c.boosting?spec.max:spec.cruise,driveAfterDrag-load):0
    const acceleration=driveAfterDrag-grade-trim
    c.speed=clamp(c.speed+acceleration*dt,-10,c.boosting?spec.max:Math.max(spec.cruise,c.speed-3*dt))
  }
  // Lost tires add rolling resistance, not an instantaneous velocity clamp.
  if(flats)c.speed=Math.sign(c.speed)*Math.max(0,Math.abs(c.speed)-flats*(.65+.098*speed)*dt)
  const lateral=c.speed**2*Math.tan(c.steer)/wheelbase
  if(narrow){
    // Lean into the bend. Both wheels stay on the same centerline, unlike
    // the four-point support plane computed for a wide chassis.
    const bank=-clamp(lateral*.024,-.4,.4)
    c.roll=c.speed?(c.roll??0)+(bank-(c.roll??0))*(1-Math.exp(-8*dt)):0
  }
  // Preserve severe full-lock rollover risk across the new steering
  // envelope. This does not touch the independent crash-roll threshold.
  const tip=spec.tip*gain*(1+(narrow?.009:.006)*speed**2)
  c.tiltTime=Math.abs(lateral)>tip&&speed>23?(c.tiltTime??0)+dt:0
  if(c.tiltTime>.24){
    rollover(c,lateral)
    if(!predicted)effect(s,'crash',driver?.id??'',c,{item:'vehicle',value:speed})
    return
  }
  const suspension=crestResponse(c,!!i?.brake||request<0,dt)
  if (!c.speed) return
  const island=s.config.mode==='br'
  if(island){
    // The old pitch/roll cutoff was treated as a wall. On a continuous
    // island slope, bleed speed with the grade before reaching the limit.
    const grade=Math.max(Math.abs(c.pitch||0)/.78,Math.abs(c.roll||0)/.7)
    const steep=clamp((grade-.68)/.53,0,1)
    const limit=spec.cruise*(1-.74*steep)
    if(steep>0&&Math.abs(c.speed)>limit)
      c.speed=Math.sign(c.speed)*Math.max(limit,Math.abs(c.speed)-(9+11*steep)*dt)
  }
  const travel=c.speed*dt
  const steps=Math.ceil(Math.abs(travel)/.24)
  const retain=suspension&&steps?Math.exp(-dt/(steps*suspension)):0
  // Use one roster across substeps: preview never mutates HP. An avatar
  // eliminated mid-sweep remains tagged only until the next tick.
  const actors=s.players.filter(p=>p.alive&&!p.car&&p.id!==driver?.id)
  for (let n=0;n<steps;n++) {
    const turn=travel/steps/wheelbase*Math.tan(c.steer)
    const dist=travel/steps*Math.cos(c.pitch||0)
    const test={...c,yaw:c.yaw+turn,
      x:c.x+Math.sin(c.yaw+turn*.5)*dist,
      z:c.z-Math.cos(c.yaw+turn*.5)*dist}
    const edge=Math.max(Math.abs(test.x),Math.abs(test.z))>world(mapId(s.config)).radius-2.4
    terrain(s,test)
    const rise=Math.abs(test.pitch||0),bank=Math.abs(test.roll||0)
    const level=rise<.78&&bank<.7
    const slope=Math.max(rise/.97,bank/.89)
    const before=Math.max(Math.abs(c.pitch||0)/.97,Math.abs(c.roll||0)/.89)
    // Permit only less steep steps when recovering from an already tilted
    // spawn/settled car. Steep ground still cannot be driven through.
    const supported=island?(slope<1||before>=1&&slope<before-1e-5):level
    const solid=!edge&&obstructed(s,test)
    if(!supported&&island&&!edge&&!solid){
      c.speed=0
      c.boosting=false
      break
    }
    if (edge || !supported || solid) {
      const impact=Math.abs(c.speed)
      c.speed=impact>4?-c.speed*.14:0
      if(impact>6) {
        c.hp=Math.max(0,c.hp-(impact-6)**2*.48)
        if(c.hp&&impact>=28)rollover(c,turn||c.roll||1)
        if(!c.hp) c.speed=0
        if(!predicted) effect(s,'crash',driver?.id || '',c,{item:'vehicle',value:impact})
      }
      break
    }
    if(!contact(s,test,driver,predicted,actors)){c.speed=0;break}
    // Check the actual four wheel contacts first. Never smooth a cliff
    // into a driveable incline, or let a damped hull enter a solid.
    if(retain&&rise<.45&&bank<.4&&before<.47&&(test.pitch!==c.pitch||test.roll!==c.roll)){
      const pitch=test.pitch!,roll=test.roll!
      test.pitch=pitch+clamp(retain*((c.pitch??0)-pitch),-.115,.115)
      test.roll=roll+clamp(retain*((c.roll??0)-roll),-.08,.08)
      if(obstructed(s,test)){test.pitch=pitch;test.roll=roll}
    }
    Object.assign(c,test)
    if(floodedAt(s,c)){sink(s,c,0);break}
  }
  if(c.launch&&(c.speed<=0||c.flooded||c.contacts?.length))delete c.launch
}

export function drive(s:State,p:Player,i:Input,dt:number,predict:boolean) {
  const current=s.cars.find(c=>c.id===p.car)
  tickSeatReturn(p,current,dt)
  if (!current) { p.car=''; p.motion='ground';p.seat=0;p.aim='hip';p.task=null; return }
  const c=predict?{...current}:current
  // Apply driver-only ignition and parking edges before evaluating a seat
  // switch or exit. A fully settled wreck cannot be powered upright.
  if(!p.seat&&c.hp&&!c.flooded&&!c.airborne&&hasRoadEngine(c)&&
     Math.abs(c.flip??0)<Math.PI&&i.actions.includes('engine')){
    clearRoadStart(c)
    if(c.engineOff){delete c.engineOff;delete c.recovering}
    else {
      c.engineOff=true;c.boosting=false
      if(i.moveZ>=.45){c.ignitionDriver=p.id;c.ignitionNeedsRelease=true}
      if(c.flip&&Math.abs(c.flip)<Math.PI/2&&c.kind!=='motorcycle')c.recovering=true
    }
  }
  if(!p.seat&&c.hp&&!c.flip&&!c.flooded&&!c.airborne){
    if(c.kind!=='raft'&&i.actions.includes('handbrake'))c.handbrake=!c.handbrake
  }
  if (i.actions.includes('interact')) {
    const exit=exitPoint(s,p,c)
    if(exit) {
      Object.assign(p,exit)
      p.car=''
      delete p.seatReturn
      p.seat=0
      p.aim='hip'
      p.task=null
      if(c.kind==='glider'&&c.airborne){
        p.motion='air'
        p.vx=Math.sin(c.yaw)*c.speed
        p.vz=-Math.cos(c.yaw)*c.speed
        p.vy=c.climb??0
        p.burst=0
        if(canDeployEmergency(s,p))p.emergencyChute=true
        if(!predict)effect(s,'jump',p.id,p)
        return // this interact edge only exits; a second press opens the wing
      }
      p.motion=exit.y<=-1.22&&terrainHeight(s,p.x,p.z)<-1.25?'swim':'ground'
      p.vx=p.vy=p.vz=0
      // Prediction replays the dismount only; damage and events arrive in the snapshot.
      const cost=exitDamage(c)
      if(!predict&&cost)damage(s,p,cost,'','crash')
      return
    }
  }
  if(i.seatRequest!==undefined&&i.seatRequest!==p.seat) ride(s,p,c,i.seatRequest)
  else if (i.actions.includes('seat')) {
    const capacity=vehicleSpec(c).seats
    for(let k=1;k<capacity;k++) if(ride(s,p,c,(p.seat+k)%capacity)) break
  }
  if (predict && !p.seat) integrate(s,c,p,i,dt,true)
  if(c.flooded){p.task=null;p.burst=0}
  const w=p.slots[p.slot]
  p.aim=p.seat&&!c.flip&&!c.flooded&&!p.task&&w&&p.slot<=3&&rearSeatAllowed(c,p)?i.aim:'hip'
  if(p.aim!=='hip'){
    p.pitch=clamp(p.pitch,-.94,1.05)
    const {eyeX,eyeY,forward}=seatPose(p.seat,true,p.yaw-c.yaw,c.kind)
    const from=carPoint(c,Math.sign(eyeX)*.44,1.49,forward)
    const edge=carPoint(c,eyeX,1.49,forward)
    const to=carPoint(c,eyeX,eyeY,forward)
    if(trace(s,from,edge,.16)<distance(from,edge)-.001||
       trace(s,edge,to,.16)<distance(edge,to)-.001)p.aim='hip'
  }
  seated(p,c)
  return c
}

// Advance each vehicle once after all players choose their seats. Passengers see
// the new transform even if their network input was processed before the driver.
export function settleVehicles(s:State,inputs:Record<string,Input>,dt:number) {
  for(const c of s.cars) {
    const driver=s.players.find(v=>v.car===c.id && !v.seat)
    if(c.kind==='raft'){
      if(!c.hp)continue // a punctured raft is settled separately, after impacts
      sampleCrew(s,c,inputs)
      if(!driver)c.rowing=0
    }
    if(c.launch&&!driver)delete c.launch
    const settlingBike=c.kind==='bike'&&(c.pedaling||c.cadence||c.roll||c.bikeHop||c.bikeJumpHeld)
    if(!driver && !c.ignitionDriver && !c.strokes && !c.airborne && !settlingBike && !c.speed && !c.steer&&!c.flip&&!c.boosting&&!c.flooded&&!floodedAt(s,c)) continue
    const smoked=s.areas.some(a=>a.kind==='smoke')
    const from=smoked?point(c):null
    const speed=Math.abs(c.speed)
    integrate(s,c,driver,driver && inputs[driver.id],dt)
    if(from&&c.kind!=='bike')disperseSmokeFromVehicle(s,from,c,Math.max(speed,Math.abs(c.speed)),c.id)
    for(const p of s.players) if(p.car===c.id) {
      if(c.flooded){p.aim='hip';p.task=null;p.burst=0}
      if(c.flip)p.aim='hip'
      seated(p,c)
      if(!c.hp) {
        const exit=exitPoint(s,p,c)
        if (exit) Object.assign(p,exit)
        else p.y=c.y+2
        p.car=''
        delete p.seatReturn
        p.motion='air'
        damage(s,p,45,'','crash')
      }
    }
  }
}

export function advanceLaunch(s:State,p:Player,dt:number){
  p.launched=(p.launched??0)-dt
  p.vy-=17*dt
  slide(s,p,dt,false)
  p.vx*=Math.exp(-dt*1.55)
  p.vz*=Math.exp(-dt*1.55)
  const floorY=floor(s,p.x,p.z,p.y)
  const y=p.y+p.vy*dt
  if(y>p.y&&!clear(s,p.x,y,p.z,height(p),.32,p.impactCar))p.vy=0
  else p.y=Math.max(floorY,y)
  if(y<=floorY||p.launched<=0){
    delete p.launched
    delete p.impactCar
    if(y<=floorY){
      p.motion='ground'
      p.vy=0
      if(p.alive&&!p.down&&!(s.config.mode==='training'&&p.bot))task(p,'land',.23)
    }
  }
}

// Near the apex, let a jumper draw their feet up over a narrow sill.
// No forward snap: momentum and steering decide whether they balance,
// retreat or pass through. Test the *whole* crouched body against the jamb.
function tuckAtSill(s:State,p:Player,axis:'x'|'z',old:number) {
  if(!p.jumping||p.motion!=='air'||p.down||p.launched||p.stance==='prone'||Math.abs(p.vy)>1.6)return false
  for(const b of solids(s,p.x,p.z,.32)){
    if(b.kind!=='sill'||standingSill(b)||b.h>1||(b.w>b.d?'z':'x')!==axis)continue
    const top=b.y+b.h
    if((b[axis]-old)*(p[axis]-old)<=0||top-p.y<0||top-p.y>.12)continue
    if(!clear(s,p.x,top,p.z,1.26))return false
    changeStance(p,'crouch')
    p.sprint=false
    p.y=top
    return true
  }
  return false
}

function slide(s:State,p:Player,dt:number,glide:boolean) {
  const bound=world(mapId(s.config)).radius-.3
  const fromX=p.x,fromZ=p.z
  const step=p.motion==='ground'?.34:0
  for (const axis of ['x','z'] as const) {
    const v=axis==='x'?'vx':'vz'
    const travel=p[v]*dt, n=Math.ceil(Math.abs(travel)/.28)
    for(let i=0;i<n;i++) {
      const old=p[axis]
      p[axis]=clamp(old+travel/n,-bound,bound)
      const y=Math.max(p.y,terrainHeight(s,p.x,p.z))
      // A hand-gesture stagger uses the vehicle sweep, but must stop at the
      // water's edge. A bridge is a solid floor even above deep water.
      const deep=p.launched&&!p.impactCar&&floor(s,p.x,p.z,p.y,.05)<-1.25
      if (deep || !glide && y-p.y>.48 ||
          (!clear(s,p.x,y+step,p.z,height(p)-step,.32,p.impactCar) && !tuckAtSill(s,p,axis,old))) {
        p[axis]=old
        p[v]=0
        break
      }
    }
  }
  blockWalkers(s,p,fromX,fromZ,bound)
}

// Project only movement for a fraction of a tick. Never run action, inventory
// or combat handlers on render frames, or mutate the prediction baseline.
export function previewMotion(s:State,p:Player,input:Input,dt:number,car?:Car){
  const q={...p,task:p.task&&{...p.task},wing:p.wing&&{...p.wing}}
  const i={...input,actions:[],seatRequest:undefined,aim:p.aim}
  q.yaw=i.yaw
  q.pitch=i.pitch
  q.air=remainingAir(q,dt)
  if(!q.down&&q.boost>0)q.boost=remainingBoost(q.boost,dt)
  if(p.motion==='drive'&&car&&!p.seat){
    const c={...car}
    integrate(s,c,q,i,dt,true)
    seated(q,c)
    return {actor:q,car:c}
  }
  if(p.motion!=='drive'&&p.motion!=='plane')move(s,q,i,dt,true)
  updateFocus(q,i.focusKey??i.sprint,dt)
  return {actor:q,car}
}

export function move(s:State,p:Player,i:Input,dt:number,predicted:boolean) {
  stepMotion(s,p,i,dt,predicted)
  advanceStance(p,dt)
  if(p.motion!=='ground'||p.down||p.launched)resetStride(p)
  if(p.motion!=='air'||p.launched||p.chuteReleased)delete p.jumping
  if(p.sprint||p.down||p.stance==='prone'||p.motion!=='ground'){
    p.lean=0
    return
  }
  const target=clamp(i.lean,-1,1)
  const change=dt*(target*p.lean<0?12:9)
  const desired=p.lean+clamp(target-p.lean,-change,change)
  p.lean=clearLean(s,p,desired)
}

function stepMotion(s:State,p:Player,i:Input,dt:number,predicted:boolean) {
  const actions=i.actions
  if(p.launched){
    advanceLaunch(s,p,dt)
    return
  }
  const jumping=actions.includes('jump'), interact=actions.includes('interact')
  if (p.motion==='vault') {
    mantle(p,dt)
    return
  }
  const aboard=p.motion==='plane'
  if (aboard) {
    Object.assign(p,s.plane)
    if (!interact && !jumping && s.time<s.flight.duration) return
    p.motion='fall'
    p.vx=10*Math.sin(s.flight.yaw)
    p.vz=-10*Math.cos(s.flight.yaw)
    if (!predicted) effect(s,'jump',p.id,p)
  }

  // Only Interact releases the wing: repeated Jump inputs while deploying
  // must not cut it. Ordinary airborne physics retain inertia and cannot
  // trigger the initial drop's automatic deployment a second time.
  if(p.chuteReleased&&p.motion!=='air')delete p.chuteReleased
  if(p.emergencyChute&&p.motion!=='air'&&p.motion!=='chute')delete p.emergencyChute
  if(canDeployEmergency(s,p)){
    p.emergencyChute=true
    if(interact){
      if(p.task?.kind==='cook')release(s,p,true,predicted)
      p.task=null
      p.burst=0
      p.stance='stand'
      p.motion='chute'
      p.deploy=0
    }
  }else if(interact&&canCutChute(s,p)){
    endFlight(p)
    p.chuteReleased=true
    p.motion='air'
  }
  const glide=p.motion==='chute' || p.motion==='fall'
  const swim=p.motion==='swim'
  const moving=Math.hypot(i.moveX,i.moveZ)
  const previousStance=p.stance
  if (!glide && !swim && !p.down) {
    const stance=i.prone?'prone':i.crouch?'crouch':'stand'
    if (p.stance!==stance && clear(s,p.x,p.y,p.z,stance==='stand'?1.82:stance==='crouch'?1.26:.65))
      changeStance(p,stance)
  }
  const consuming=p.task?.kind==='heal'||p.task?.kind==='boost'
  // In sight view the sprint key is reserved for focus, including while
  // moving forward. Keep normal movement and vehicle boost otherwise.
  const focusing=i.aim==='ads'&&p.motion==='ground'&&!p.task&&p.slot>=1&&p.slot<=3&&!!p.slots[p.slot]
  const wasSprinting=p.sprint
  p.sprint=i.sprint && !focusing && !i.walk && moving>.1 && i.moveZ>moving*.45 && !p.down && !glide && !swim && p.stance==='stand' && !consuming && p.task?.kind!=='land'
  p.aim=p.sprint || glide || swim || p.down || p.task || !p.slots[p.slot]?'hip':i.aim
  const angle=p.yaw, sin=Math.sin(angle),cos=Math.cos(angle)
  if (!p.down && p.motion==='ground' && p.task?.kind!=='land' && p.slots[p.slot]?.id!=='orb') {
    if (p.task?.kind!=='cook'&&actions.includes('vault') && traverse(s,p,jumping&&i.moveZ<=.1)) return
    if (jumping && p.stance!=='prone') {
      if(p.task?.kind!=='cook')p.task=null
      p.jumping=true
      p.vy=5.7
      p.motion='air'
      if (!predicted) effect(s,'jump',p.id,p)
    }
  }
  const busy=p.task?.kind==='revive'||p.task?.kind==='land'
  const held=p.slots[p.slot]
  const loaded=held&&guns[held.id].slot===1&&guns[held.id].category!=='SMG'
  const crouching=p.stance==='crouch'
  const surfaceAim=swim && !p.down && !p.task && !i.dive && !submerged(p) &&
    i.aim==='ads' && p.slot===3 && hasSidearm(p)
  const fastSwim=swim && i.sprint && moving>.1 && !surfaceAim && !p.down && !p.task && !p.launched
  const swimSpeed=p.down?.9:surfaceAim?1.25:fastSwim?3.5*1.25:3.5
  const speed=swim?swimSpeed:p.down?.9:consuming?(p.stance==='prone'?.6:crouching?1:1.35):p.stance==='prone'?1.05:
    p.sprint?(loaded?5.98:6.24):busy?1.35:i.walk?(crouching?1.25:1.6):
    crouching?1.95:p.aim==='ads'?1.85:p.aim==='shoulder'?2.45:loaded?3:3.15
  const speedBonus=p.motion==='ground'&&!p.down&&!busy&&!consuming?boostPerks(p.boost).speed:1
  const scale=speed/Math.max(1,moving)*speedBonus
  if(glide) steerFlight(s,p,i,dt,!aboard && (interact || jumping))
  else {
    // Normalize before the directional penalties so diagonals stay inside the speed limits.
    const forward=i.moveZ*(swim||i.moveZ>=0?1:.72)
    const side=i.moveX*(swim?1:p.sprint?.67:.8)
    const targetX=(sin*forward+cos*side)*scale
    const targetZ=(sin*side-cos*forward)*scale
    // These are only braking windows: every new velocity is still a
    // convex step toward ordinary input velocity, never an added impulse.
    const momentum=p.vx*sin-p.vz*cos
    const unlocked=p.motion==='ground'&&!p.down&&!p.task&&!i.walk&&i.aim==='hip'
    const straight=unlocked&&i.moveZ>=0&&Math.abs(i.moveX)<.12
    if(!straight||p.sprint||p.stance==='prone'||momentum<2.85)delete p.sprintStop
    else if(wasSprinting&&momentum>3.35)p.sprintStop=SPRINT_STOP_SECONDS
    else if(p.sprintStop){
      p.sprintStop-=dt
      if(p.sprintStop<=1e-6)delete p.sprintStop
    }
    const shifting=unlocked&&momentum>.25&&p.stance!=='prone'&&previousStance!=='prone'&&i.moveZ>=0
    const tapped=actions.includes('crouchPress')
    const acceptedEdge=tapped&&!i.prone&&p.stance!==previousStance&&p.stance===(i.crouch?'crouch':'stand')
    if(shifting&&(p.stance!==previousStance||acceptedEdge))p.stanceShift=1
    else if(p.stanceShift){
      p.stanceShift*=Math.exp(-dt*6)
      if(!shifting||p.stanceShift<.01)delete p.stanceShift
    }
    if(tapped&&!acceptedEdge)delete p.crouchWindow
    if(!straight||!shifting||momentum<(p.crouchWindow||p.crouchCarry ? .65 : 1.25)){
      delete p.crouchWindow
      delete p.crouchCarry
    }else{
      if(p.crouchWindow){
        p.crouchWindow-=dt
        if(p.crouchWindow<=1e-6)delete p.crouchWindow
      }
      if(p.crouchCarry){
        p.crouchCarry-=dt
        if(p.crouchCarry<=1e-6)delete p.crouchCarry
      }
      if(acceptedEdge){
        if(p.crouchWindow&&!p.crouchCarry){
          p.crouchCarry=CROUCH_CARRY_SECONDS
          delete p.crouchWindow
        }else if(!p.crouchCarry)p.crouchWindow=CROUCH_PAIR_SECONDS
      }
    }
    const reversing=p.vx*targetX+p.vz*targetZ<0
    const settling=p.stanceShift&&momentum>forward*scale&&!i.moveX?p.stanceShift:0
    let response=p.motion==='air'?4:swim?24:!moving?9.5-7.5*settling:reversing?4.6:p.sprint?5.6:6.1-4.5*settling
    if(p.sprintStop&&momentum>=forward*scale){
      // A soft initial step gives the player time to enter the crouch pair;
      // without a crouch the next steps brake sooner so normal stops end.
      response=Math.min(response,p.crouchWindow?1.05:p.sprintStop>=.15?2.05:5.6)
    }
    if(p.crouchCarry&&momentum>forward*scale)response=Math.min(response,p.sprintStop||momentum>3.35?1:1.75)
    // Keep a little travel in the old direction while the character plants
    // their feet. Low-speed braking clears the final drift rather than sliding.
    if(unlocked&&!p.bot&&!p.sprint&&!p.sprintStop&&!p.crouchCarry&&!p.stanceShift&&p.stance!=='prone'){
      const current=Math.hypot(p.vx,p.vz), desired=Math.hypot(targetX,targetZ)
      if(!moving){
        const planting=clamp((current-.3)/1.5,0,1)
        response=14-7.4*planting
      }else if(desired>.65){
        const projection=(p.vx*targetX+p.vz*targetZ)/desired
        if(current<.8||projection>current*.85){
          // Quieter first step, with the pace caught up in the next few steps.
          const fraction=clamp(projection/desired,0,1)
          response*=1+(.5*fraction-.15)*(1-fraction)
        }else{
          const turn=clamp((.85-projection/current)/1.85,0,1)*clamp((current-.8)/1.6,0,1)
          response*=1-.22*turn
        }
      }
    }
    const blend=1-Math.exp(-dt*response)
    p.vx+=(targetX-p.vx)*blend
    p.vz+=(targetZ-p.vz)*blend
    if(!moving&&p.motion==='ground'&&Math.hypot(p.vx,p.vz)<.025)p.vx=p.vz=0
  }
  slide(s,p,dt,glide)
  const base=floor(s,p.x,p.z,p.y+(p.motion==='ground'?.34:0))
  // Latch before the first downward step as the avatar leaves a ledge.
  if(!p.emergencyChute&&(p.motion==='air'||p.motion==='ground')&&
      p.y-Math.max(0,base)>=EMERGENCY_CHUTE_HEIGHT&&!p.down&&!p.chuteReleased)p.emergencyChute=true
  const aerial=glide||p.chuteReleased||p.emergencyChute
  if (base<-1.25 && (swim || p.y+Math.min(0,p.vy)*dt<=(aerial?0:-1))) {
    if(aerial) {
      delete p.chuteReleased
      endFlight(p)
      if(!predicted) effect(s,'land',p.id,p,{item:'water'})
    }
    p.motion='swim'
    p.vy=i.dive?-2.2:jumping?4:2.2
    p.stance='stand'
    p.y=clamp(p.y+p.vy*dt,base,-1.22)
    p.air=p.air??MAX_AIR
    p.aim=surfaceAim?'ads':'hip'
    p.lean=0
    p.sprint=fastSwim
    return
  }
  if (swim) {p.motion='ground';p.y=base}
  if (p.motion==='ground' && p.y-base<.4) { p.y=base; p.vy=0; return }
  if (p.motion==='ground') p.motion='air'
  if (!glide) p.vy=Math.max(-32,p.vy-dt*17)
  let y=p.y+p.vy*dt
  if (p.vy>0 && !clear(s,p.x,y,p.z,height(p))) { y=p.y; p.vy=0 }
  if (y<=base) {
    const fall=p.vy
    const unprotected=!glide||p.emergencyChute&&(p.deploy??0)<1
    p.y=base
    p.vy=0
    p.motion='ground'
    if(aerial){
      delete p.chuteReleased
      endFlight(p)
    }
    if (aerial || fall<-9) {
      if(p.task?.kind==='cook')release(s,p,true,predicted)
      // Brace longer for hard landings, including a premature release.
      task(p,'land',.24+.53*clamp((-fall-2)/10,0,1),aerial?'chute':undefined)
      if (!predicted) {
        effect(s,'land',p.id,p)
        if (unprotected && fall<-11) damage(s,p,(-11-fall)*7,'','fall')
      }
    }
  } else p.y=y
}
