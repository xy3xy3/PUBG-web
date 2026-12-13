import {mapId,type Car,type State} from './types.js'
import {watercraft} from './vehicles.js'
import {obstructed,touchesCar} from './collision.js'
import {terrainHeight} from './terrain.js'
import {world} from './world.js'

// The sea is y=0. Test the chassis as well as the underlying depth; a bridge
// above deep water and a single front tire on a slope must never flood a car.
export const floodedAt=(s:State,c:Car)=>!watercraft(c) && c.y<-.65 && terrainHeight(s,c.x,c.z)<-1.25

// A disabled car coasts briefly but has no propulsion, steering or braking.
// It sinks to the local bed even after its last passenger has left.
export function sink(s:State,c:Car,dt:number){
  c.flooded=true
  c.steer=0
  c.boosting=false
  c.handbrake=false
  const speed=Math.sign(c.speed)*Math.min(7,Math.abs(c.speed))*Math.exp(-1.7*dt)
  c.speed=Math.abs(speed)<.03?0:speed
  if(c.speed){
    const x=c.x+Math.sin(c.yaw)*c.speed*dt,z=c.z-Math.cos(c.yaw)*c.speed*dt
    const next={...c,x,z}
    if(Math.max(Math.abs(x),Math.abs(z))>world(mapId(s.config)).radius-2.4||
      terrainHeight(s,x,z)>=-1.25||obstructed(s,next)||s.players.some(p=>p.alive&&touchesCar(next,p))){
      c.speed=0
    }else{c.x=x;c.z=z}
  }
  const bed=terrainHeight(s,c.x,c.z)
  const y=Math.max(bed,c.y-dt*1.5)
  if(y!==c.y){
    const next={...c,y}
    if(!obstructed(s,next)&&!s.players.some(p=>p.alive&&touchesCar(next,p)))c.y=y
  }
}
