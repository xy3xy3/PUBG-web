import {mapId,type Car,type Input,type State} from './types.js'
import {sanhokGliderSpawn,world} from './world.js'
import {terrainRoadHeight} from './terrain.js'
import {fleet} from './vehicles.js'
import {carPoint,obstructed,trace,touchesCar} from './collision.js'
import {clamp} from './events.js'
import {fuelLevel,initialFuel,spendFuel} from './fuel.js'
import {floodedAt,sink} from './waterVehicles.js'

// The short practice lane and each island clearing have a clear 44-unit
// rollout. Prefer opposite ends of the island, well off the drop flight.
const pads=[
  [196,-164,-1],[-228,144,1],[188,136,1],[-168,-220,-1],
  [-24,244,1],[-24,-304,1],[316,32,-1],[-184,208,-1]
]
export function spawnGliders(s:State){
  const practice=s.config.mode==='training'
  if(!practice&&s.config.mode!=='br')return
  const {start,yaw}=s.flight,dx=Math.cos(yaw),dz=Math.sin(yaw)
  let count=0
  // Monsoon has one dedicated eastbound strip, not Skeld's random clearings.
  const strip=mapId(s.config)==='sanhok'
  const starts=practice?[[-27,31,1]]:strip?[[sanhokGliderSpawn.x,sanhokGliderSpawn.z,1]]:pads
  for(const [x,z,dir] of starts){
    if(!practice&&!strip&&Math.min(...[0,44].map(d=>Math.abs((x+dir*d-start.x)*dx+(z-start.z)*dz)))<52)continue
    if(s.cars.some(c=>Math.abs(c.z-z)<8&&Math.abs(c.x-x-dir*21)<30))continue
    const c:Car={kind:'glider',id:'glider'+count,x,z,y:terrainRoadHeight(s,x,z),yaw:dir*Math.PI/2,
      hp:fleet.glider.hp,speed:0,power:0,airborne:false,climb:0,fuel:practice?80:initialFuel(s.config.seed,90+count)}
    if(blocked(s,c))continue
    s.cars.push(c)
    if(++count===2)break
  }
}

function blocked(s:State,c:Car){
  if(obstructed(s,c))return true
  // Include the overhead wing in the scenery sweep without inflating the
  // ground hull. A player can walk beneath it to reach either cockpit.
  const left=carPoint(c,-3.7,2.36,0),right=carPoint(c,3.7,2.36,0)
  return trace(s,left,right,.12)<7.399
}

const ease=(current:number,target:number,rate:number,dt:number)=>current+(target-current)*(1-Math.exp(-rate*dt))

// Arcade state machine for Skeld's compact maps. Controls use the existing
// sprint/walk and movement channels. No client-provided pose or throttle.
export function flyGlider(s:State,c:Car,input:Input|undefined,dt:number){
  const airborne=!!c.airborne
  // A stopped craft has contacted a boundary. Settle vertically instead
  // of accelerating back into the same obstruction on every frame.
  const stopped=airborne&&c.speed===0
  const i=c.hp&&!stopped?input:undefined
  const steer=clamp(i?.moveX??0,-1,1),lift=clamp(-(i?.moveZ??0),-1,1)
  const brake=!airborne&&(c.handbrake||i?.brake)
  const change=Number(!!i?.sprint)-Number(!!i?.walk)
  c.power=!i||brake||!fuelLevel(c)?0:clamp((c.power??0)+change*dt*.94,0,1)
  c.boosting=false
  if(c.power>0){
    spendFuel(c,c.power,dt)
    if(!c.fuel)c.power=0
  }
  const speed=c.speed,target=c.power*fleet.glider.max
  if(stopped)c.speed=0
  else if(brake)c.speed=Math.max(0,speed-dt*22)
  else if(airborne)c.speed=ease(speed,Math.max(10,target),1.1,dt)
  else {
    // Build thrust with the lever instead of getting full acceleration on
    // its first tick. Both launch paths still fit the short island strips.
    const thrust=fleet.glider.drive*(.38+.36*c.power)
    c.speed=speed<target?Math.min(target,speed+dt*thrust):Math.max(target,speed-dt*6)
  }
  // A pull can lift off a little earlier than the hands-off assist.
  const launch=!airborne&&c.power>.6&&c.speed>=(lift>.3?15:18)&&lift>-.2
  if(launch){c.airborne=true;c.climb=3.4;c.handbrake=false}
  const air=!!c.airborne
  // Ground turns follow the wheel, air turns follow the bank. Both are
  // replicated already, so release and reversal need no local input history.
  c.steer=ease(c.steer??0,air?0:steer*.45,5.5,dt)
  if((air||!steer)&&Math.abs(c.steer)<.001)c.steer=0
  const clearance=clamp((c.y-terrainRoadHeight(s,c.x,c.z))/3,0,1)
  c.roll=ease(c.roll??0,air?-steer*(.13+.43*clearance):0,3.7,dt)
  const powered=c.power>.48&&c.speed>13
  const pitch=air?(powered?.34*lift+.09*(1-clearance):Math.min(-.12,.28*lift)):0
  c.pitch=ease(c.pitch??0,pitch,6,dt)
  const turn=(air?-c.roll*2.1:c.steer*Math.min(2.6,c.speed*.54))/(1+.0011*c.speed**2)
  if(air){
    const descent=powered?0:2.6
    c.climb=ease(c.climb??0,c.pitch*c.speed-descent,5.8,dt)
  }else c.climb=0
  const radius=world(mapId(s.config)).radius-3.8
  const steps=Math.max(1,Math.ceil(Math.hypot(c.speed,c.climb)*dt/.35))
  const delta=dt/steps
  for(let k=0;k<steps;k++){
    const yaw=c.yaw+turn*delta
    const x=c.x+Math.sin(yaw)*c.speed*delta,z=c.z-Math.cos(yaw)*c.speed*delta
    const floor=terrainRoadHeight(s,x,z)
    const y=c.airborne?Math.min(90,c.y+c.climb*delta):floor
    const next={...c,x,y:Math.max(y,floor),z,yaw}
    const edge=Math.max(Math.abs(x),Math.abs(z))>radius||floor>c.y+.55||!c.airborne&&floor<c.y-.55
    if(edge||blocked(s,next)||
      // An avatar can stop forward travel, but is not a landing surface.
      // Once stalled, settle vertically rather than parking above the avatar.
      !stopped&&s.players.some(p=>p.alive&&touchesCar(next,p))){
      c.speed=c.power=0
      if(stopped){
        c.airborne=false
        c.climb=c.pitch=c.roll=0
      }else if(c.airborne)c.climb=-3
      break
    }
    if(c.airborne&&y<=floor){
      next.airborne=false
      next.climb=next.pitch=next.roll=0
      next.power=0
      next.speed=Math.min(12,c.speed*.72)
    }
    Object.assign(c,next)
    if(floodedAt(s,c)){
      c.airborne=false
      c.power=c.climb=0
      sink(s,c,0)
      break
    }
  }
}
