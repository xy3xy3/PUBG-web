import {pedalLaunchDrive,steeringStep} from './roadResponse.js'
import {clear,obstructed,touchesCar} from './collision.js'
import {terrainHeight,terrainRoadHeight} from './terrain.js'
import {mapId,type Car,type Player,type Input,type State} from './types.js'
import {bikeShape,fleet} from './vehicles.js'
import {world} from './world.js'
import {clamp} from './events.js'

// A two-point support plane. Decks above the rider are ceilings, not ramps.
// No invisible car axles extend either side of this narrow frame.
function support(s:State,c:Car){
  const {hub}=bikeShape
  const dx=Math.sin(c.yaw)*hub,dz=-Math.cos(c.yaw)*hub
  const sample=(x:number,z:number)=>{
    const road=terrainRoadHeight(s,x,z)
    return road-c.y>.8?terrainHeight(s,x,z):road
  }
  const front=sample(c.x+dx,c.z+dz),rear=sample(c.x-dx,c.z-dz)
  if(Math.min(front,rear)<-.55||Math.abs(front-rear)>.88)return false
  const y=(front+rear)/2
  if(Math.abs(y-c.y)>.39)return false
  c.y=y
  c.pitch=Math.atan2(front-rear,hub*2)
  return true
}

// A short arc above the two tire contacts, not a ramp or a permanent
// change to the terrain sample. The front wheel leads, then levels off.
const flight=.8,recovery=.5
const phase=(remaining=0)=>remaining<=recovery+1e-6?1:clamp(1-(remaining-recovery)/flight,0,1)
const rise=(u:number)=>2.72*u*(1-u)
const tilt=(u:number)=>u>=1?0:.18*Math.sin(2*Math.PI*u)*(1-.6*u)

function applyHop(c:Car,remaining:number,dt:number,oldY:number){
  const u=phase(remaining)
  if(remaining>1e-6)c.bikeHop=remaining
  else delete c.bikeHop
  if(u<1){
    c.y+=rise(u)
    c.pitch=(c.pitch??0)+tilt(u)
    c.airborne=true
    c.climb=dt>0?(c.y-oldY)/dt:0
  }else{
    delete c.airborne
    delete c.climb
  }
}

// PC 15.1 describes boost and repeated forward presses, not these local
// easing constants: https://pubg.com/en/news/1727. Use the existing input
// stream for cadence so replay and server processing see the same edges.
export function advanceBike(s:State,c:Car,driver:Player|undefined,i:Input|undefined,dt:number){
  const spec=fleet.bike
  const target=clamp(i?.moveZ??0,-1,1)
  const brake=!!(i?.brake||c.handbrake||target<0)
  const jump=!!driver&&!!i?.actions.includes('jump')&&!i.actions.includes('interact')
  if(jump&&!c.bikeJumpHeld&&!c.bikeHop&&!brake)c.bikeHop=flight+recovery
  if(jump)c.bikeJumpHeld=true
  else if(!i?.movementGap)delete c.bikeJumpHeld
  const forward=!brake&&target>.15
  const previous=c.pedaling
  // An idle frame inserted by the server is not a release/re-press.
  c.pedaling=i?.movementGap&&driver ? !!previous : forward
  c.cadence=!driver||brake?0:clamp((c.cadence??0)-dt*1.1+(forward&&!previous ? .42 : 0),0,1)
  const assisted=driver&&driver.boost>=40
  const base=assisted?54/3.6:spec.cruise
  // A quick sequence finishes its power stroke across the short release
  // between taps. A held key or a missing packet cannot create that stroke.
  const stroke=!forward&&!i?.movementGap&&c.cadence>.78
  const effort=Math.max(i?.sprint ? .65 : 0,clamp((c.cadence-.42)/.34,0,1))
  c.boosting=(forward||stroke)&&effort>.05
  const limit=base+(spec.max-base)*effort
  const grade=Math.sin(c.pitch??0)
  const speed=Math.abs(c.speed)
  if(brake||(!target&&!stroke)){
    const drag=brake?12:driver?1.05+.018*speed*speed:4.5
    c.speed+=clamp(-c.speed,-drag*dt,drag*dt)
  }else if(!c.airborne){
    const accel=(c.boosting?spec.boost:spec.drive)*pedalLaunchDrive(speed)-grade*5
    c.speed+=clamp((stroke?1:target)*limit-c.speed,-Math.max(1,accel)*dt,Math.max(1,accel)*dt)
  }
  c.speed=clamp(c.speed,0,spec.max)
  const steerInput=clamp(i?.moveX??0,-1,1)
  const lock=.56/(1+(Math.abs(c.speed)/9.5)**2)
  c.steer=clamp(steeringStep(c.steer??0,steerInput*lock,Math.abs(c.speed),dt,Math.abs(steerInput)>.02),-lock,lock)
  const turn=c.airborne?0:spec.steer*c.steer/.56*clamp(c.speed/3.8,-1,1)
  const lean=-clamp(turn*c.speed*.019,-.32,.32)
  const roll=(c.roll??0)+(lean-(c.roll??0))*(1-Math.exp(-dt*7))
  const distance=c.speed*dt,steps=Math.max(1,Math.ceil(Math.abs(distance)/.16),c.bikeHop?Math.ceil(dt*30):0)
  const interval=dt/steps
  const edge=world(mapId(s.config)).radius-1.05
  for(let n=0;n<steps;n++){
    const yaw=c.yaw+turn*dt/steps
    const next={...c,yaw,roll:Math.abs(roll)<.001?0:roll,
      x:c.x+Math.sin(yaw)*distance/steps,z:c.z-Math.cos(yaw)*distance/steps}
    // Reserve ground clearance under the arc too, so the rider can
    // always land after braking or hitting a wall in mid-air.
    const u=phase(c.bikeHop)
    next.y-=rise(u)
    let blocked=Math.max(Math.abs(next.x),Math.abs(next.z))>edge||!support(s,next)||obstructed(s,next)
    if(!blocked&&c.bikeHop){
      applyHop(next,c.bikeHop-interval,interval,c.y)
      if(next.airborne)blocked=obstructed(s,next)
    }
    if(blocked||driver&&!clear(s,next.x,next.y+.85,next.z,1,.32,c.id)||
      s.players.some(p=>p.id!==driver?.id&&p.alive&&touchesCar(next,p))){
      c.speed=0
      c.boosting=false
      c.roll=0
      if(c.bikeHop){
        // Abort ascent without snapping the wheels to ground or freezing
        // the timer if the obstacle also blocks the next horizontal step.
        const oldY=c.y
        c.y-=rise(u)
        c.pitch=(c.pitch??0)-tilt(u)
        const remaining=u<.5?recovery+flight*u:c.bikeHop
        applyHop(c,remaining-interval,interval,oldY)
      }
      break
    }
    Object.assign(c,next)
    if(!next.airborne){delete c.airborne;delete c.climb}
    if(!next.bikeHop)delete c.bikeHop
  }
}
