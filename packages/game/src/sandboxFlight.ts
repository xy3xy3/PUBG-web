import {atCar,clear,floor,solids} from './collision.js'
import {clamp} from './events.js'
import {endFlight} from './flight.js'
import {updatePickups} from './pickup.js'
import {sandboxPlayer} from './sandbox.js'
import {resetStride} from './sprintCarry.js'
import {terrainHeight} from './terrain.js'
import {mapId,type Input,type Player,type State} from './types.js'
import {world} from './world.js'

// A flight belongs to one trusted island, pilot and life. It cannot be enabled
// by adding a field to a room config, a player snapshot or a movement packet.
const flights=new WeakMap<Player,{island:State;life:number;lift:number}>()
const ceiling=220
const edge=(s:State)=>world(mapId(s.config)).radius-.35

function active(s:State,p:Player|undefined){
  if(!p)return
  const flight=flights.get(p)
  if(!flight||flight.island!==s)return
  if(s.phase==='playing'&&p.alive&&!p.down&&!p.car&&
     !p.launched&&p.motion==='air'&&p.deaths===flight.life)return flight
  flights.delete(p)
}

export const sandboxFlying=(s:State,id?:string)=>!!active(s,sandboxPlayer(s,id))

export function sandboxLift(s:State,direction:number,id?:string){
  const flight=active(s,sandboxPlayer(s,id))
  if(flight)flight.lift=Number.isFinite(direction)?clamp(direction,-1,1):0
}

// Free travel may cross solid scenery. On exit try the surface beneath
// the pilot first, then nearby clear spots. Never drop through a bridge,
// stand on a moving car or trap the player in a wall when leaving flight.
function touchdown(s:State,p:Player){
  const limit=edge(s)
  for(const radius of [0,.85,1.7,2.6,4,6,9]){
    const samples=radius?12:1
    for(let n=0;n<samples;n++){
      const angle=n*Math.PI*2/samples
      const x=p.x+radius*Math.cos(angle),z=p.z+radius*Math.sin(angle)
      if(Math.max(Math.abs(x),Math.abs(z))>limit)continue
      // Match the normal walking step when skimming a shallow platform.
      const surface=floor(s,x,z,p.y+.34,0)
      const swim=surface< -1.25
      const y=swim?-1.22:surface
      if(!clear(s,x,y,z,1.82))continue
      if(s.cars.some(c=>Math.abs(c.y-y)<3&&atCar(c,x,z,.4)))continue
      if(s.players.some(q=>q!==p&&q.alive&&Math.abs(q.y-y)<1.86&&Math.hypot(q.x-x,q.z-z)<.72))continue
      if(solids(s,x,z,0).some(b=>b.kind==='pine'&&Math.abs(b.y+b.h-y)<.01))continue
      p.x=x;p.y=y;p.z=z
      p.vx=p.vy=p.vz=0
      p.motion=swim?'swim':'ground'
      flights.delete(p)
      return true
    }
  }
  // A blocked landing keeps the pilot in control and able to move away.
  return false
}

export function setSandboxFlight(s:State,enabled:boolean,id?:string){
  const p=sandboxPlayer(s,id)
  if(!p||s.phase!=='playing'||!p.alive||p.down||p.car||p.launched)return false
  if(active(s,p))return enabled||touchdown(s,p)
  if(!enabled)return true
  if(p.motion==='drive'||p.motion==='vault'||p.motion==='plane'||p.task&&p.task.kind!=='land')return false
  updatePickups(s,p,true)
  endFlight(p)
  resetStride(p)
  delete p.chuteReleased
  delete p.jumping
  delete p.stanceTransition
  delete p.focus
  delete p.scopeHold
  delete p.melee
  delete p.wallPose
  Object.assign(p,{motion:'air',stance:'stand',task:null,trigger:false,aim:'hip',
    vx:0,vy:0,vz:0,lean:0,burst:0,chain:0,recoil:0,drift:0})
  p.y=clamp(p.y,Math.max(0,terrainHeight(s,p.x,p.z))+1,ceiling)
  flights.set(p,{island:s,life:p.deaths,lift:0})
  return true
}

export function tickSandboxFlight(s:State,p:Player,i:Input,dt:number){
  if(sandboxPlayer(s,p.id)!==p)return false
  const flight=active(s,p)
  if(!flight)return false
  integrate(s,p,i,dt,flight.lift)
  return true
}

// Replay only on a detached client actor. No local or server authority is
// inferred from the presentation data in a network snapshot.
export function previewSandboxFlight(s:State,actor:Player,i:Input,dt:number){
  if(s.players.includes(actor))return
  integrate(s,actor,i,dt,Number(!!i.brake)-Number(!!i.dive))
}

function integrate(s:State,p:Player,i:Input,dt:number,lift:number){
  if(!(dt>0&&Number.isFinite(dt)))return
  if(Number.isFinite(i.yaw))p.yaw=i.yaw
  if(Number.isFinite(i.pitch))p.pitch=clamp(i.pitch,-1.5,1.5)
  // Keep altitude independent of look pitch for overhead inspection.
  const side=Number.isFinite(i.moveX)?clamp(i.moveX,-1,1):0
  const forward=Number.isFinite(i.moveZ)?clamp(i.moveZ,-1,1):0
  const scale=(i.sprint?42:14)/Math.max(1,Math.hypot(side,forward))
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw),limit=edge(s)
  const x=clamp(p.x+(cos*side+sin*forward)*scale*dt,-limit,limit)
  const z=clamp(p.z+(sin*side-cos*forward)*scale*dt,-limit,limit)
  const y=clamp(p.y+lift*(i.sprint?25:9)*dt,Math.max(0,terrainHeight(s,x,z))+.25,ceiling)
  p.vx=(x-p.x)/dt;p.vy=(y-p.y)/dt;p.vz=(z-p.z)/dt
  p.x=x;p.y=y;p.z=z
}
