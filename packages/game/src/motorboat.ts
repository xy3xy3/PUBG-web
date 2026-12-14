import {mapId,type Car,type Input,type State} from './types.js'
import {obstructed,touchesCar} from './collision.js'
import {clamp} from './events.js'
import {fuelLevel,initialFuel,spendFuel} from './fuel.js'
import {terrainHeight} from './terrain.js'
import {fleet} from './vehicles.js'
import {sanhokBoatSpawns,world} from './world.js'

// Skeld's own four-seat launch. Eight coastal moorings and two in the inlet.
// Heading is in sixteenths of a turn. These do not advance any match RNG.
const docks=[
  [0,-399,0],[150,-361,1],[361,-150,3],[357,148,5],
  [0,387,8],[-146,352,-7],[-397,0,-4],[-297,-297,-2],
  [89,106,4],[152,198,-4]
] as const
export const boatDraft=.21
const launchFootprint={halfWidth:.97,halfLength:2,minDepth:.75}
export function afloat(s:State,c:Car,{halfWidth,halfLength,minDepth}=launchFootprint){
  const margin=Math.hypot(halfWidth,halfLength)+.17
  if(Math.max(Math.abs(c.x),Math.abs(c.z))>world(mapId(s.config)).radius-margin)return false
  // The bed, not the drivable bridge deck, determines depth. Check the
  // corners as well so a turn cannot swing the bow through a narrow bank.
  const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw)
  for(const side of [-halfWidth,0,halfWidth])for(const end of [-halfLength,0,halfLength]){
    if(terrainHeight(s,c.x+side*cs+end*sn,c.z+side*sn-end*cs)>-minDepth)return false
  }
  return !obstructed(s,c)&&!s.players.some(p=>p.alive&&touchesCar(c,p))
}

export function spawnBoats(s:State){
  const practice=s.config.mode==='training'
  if(!practice&&s.config.mode!=='br')return
  const moorings=practice?[[9,59,4]]:mapId(s.config)==='sanhok'
    ?sanhokBoatSpawns.map(({x,z})=>[x,z,0]):docks
  for(const [n,[x,z,a]] of moorings.entries()){
    const c:Car={id:'boat'+n,kind:'boat',x,y:-boatDraft,z,yaw:a*Math.PI/8,speed:0,
      hp:fleet.boat.hp,fuel:practice?100:initialFuel(s.config.seed,100+n)}
    if(afloat(s,c))s.cars.push(c)
  }
}

// Authoritative and replayed by the driver. Coasting also advances an empty
// boat; shore or pier contact stops the hull but leaves reverse available.
export function advanceBoat(s:State,c:Car,i:Input|undefined,dt:number){
  const spec=fleet.boat,request=i?.moveZ??0
  const brake=c.handbrake||i?.brake||request*c.speed<0
  const power=!brake&&fuelLevel(c)>0?request:0
  c.boosting=!!i?.sprint&&power>0
  const target=power*(power<0?6:c.boosting?spec.max:spec.cruise)
  const accel=brake?15:power?c.boosting?spec.boost:spec.drive:1.5+.011*c.speed**2
  c.speed+=clamp(target-c.speed,-accel*dt,accel*dt)
  const helm=(i?.moveX??0)*spec.steer
  c.steer=(c.steer??0)+(helm-(c.steer??0))*(1-Math.exp(-dt*7))
  if(Math.abs(c.steer)<.001)c.steer=0
  if(power)spendFuel(c,power,dt)
  if(!c.speed)return
  sweepKeel(s,c,dt,c.steer*clamp(c.speed/4,-1,1)*dt)
}

export function sweepKeel(s:State,c:Car,dt:number,turns:number){
  const travel=c.speed*dt,n=Math.max(1,Math.ceil((Math.abs(travel)+2.3*Math.abs(turns))/.2))
  for(let j=0;j<n;j++){
    const yaw=c.yaw+turns/n
    const x=c.x+Math.sin(yaw)*travel/n,z=c.z-Math.cos(yaw)*travel/n
    if(!afloat(s,{...c,x,z,yaw})){
      c.speed=0
      c.boosting=false
      break
    }
    c.x=x;c.z=z;c.yaw=yaw
  }
}
