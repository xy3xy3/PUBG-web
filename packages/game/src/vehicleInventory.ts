import {mapId,type Car,type Command,type Player,type State} from './types.js'
import {carPoint,clear,floor,trace} from './collision.js'
import {command} from './inventory.js'
import {distance} from './events.js'
import {world} from './world.js'
import {seatMount} from './vehicles.js'
import {transferTrunk} from './trunk.js'

// Seat origins can be below the road or above a bridge. Place loose items on
// a reachable surface outside the chassis, not at that animated origin.
function dropPoint(s:State,p:Player,c:Car){
  const side=p.seat%2?1:-1,row=seatMount(p.seat,c.kind).forward
  const from=carPoint(c,0,1,0)
  const limit=world(mapId(s.config)).radius-.35
  for(const [right,forward] of [[1.65*side,row],[-1.65*side,row],[0,-2.8]]){
    const {x,z}=carPoint(c,right,0,forward)
    if(Math.max(Math.abs(x),Math.abs(z))>limit)continue
    const y=floor(s,x,z,c.y+.65,.16)
    if(y<-.48||Math.abs(y-c.y)>1.5||!clear(s,x,y,z,.38,.16))continue
    const to={x,y:y+.3,z}
    if(trace(s,from,to,.08)>=distance(from,to)-.001)return {x,y,z}
  }
}

export function vehicleInventory(s:State,p:Player,c:Car,commands:Command[]){
  if(!p.alive||p.down||p.launched||p.task||p.motion!=='drive'||c.id!==p.car||c.flip||c.flooded||c.hp<=0)return
  for(const cmd of commands){
    if(cmd.trunk!==undefined){transferTrunk(s,p,cmd);continue}
    if(cmd.op!=='drop'||p.task)continue
    const at=dropPoint(s,p,c)
    if(!at)continue
    const before=s.loot.length
    command(s,p,cmd)
    // A single discard can produce more than one stack. Keep its existing
    // identity, metadata and auto-pickup protection.
    for(let i=before;i<s.loot.length;i++)Object.assign(s.loot[i],at)
    // Drivers have no on-foot animation clock for a newly emptied slot.
    if(p.task){
      if(!p.seat)p.task=null
      else break
    }
  }
}
