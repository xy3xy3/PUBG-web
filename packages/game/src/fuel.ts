import {mapId,type Car,type Input,type Player,type State} from './types.js'
import {hasMotor} from './vehicles.js'
import {distance,task} from './events.js'
import {consume,spawnLoot} from './inventory.js'
import {architecture,ground,world} from './world.js'
import {clear,reachable} from './collision.js'

// Local match balance. Neither this range nor the service times and amounts
// below are published PC constants. Keep this stream out of the loot RNG.
function roll(seed:number,index:number){
  let x=seed^Math.imul(index+1,0x9e3779b1)
  x=Math.imul(x^(x>>>16),0x85ebca6b)
  x=Math.imul(x^(x>>>13),0xc2b2ae35)
  return (x^(x>>>16))>>>0
}
export const initialFuel=(seed:number,index:number)=>25+roll(seed,index)%61
export const fuelLevel=(c:Car)=>hasMotor(c)?c.fuel??100:0 // legacy keyframes

export function spawnGasCans(s:State){
  if(s.config.mode==='training'){
    for(const [x,z] of [[-23,3],[-17,22]])spawnLoot(s,{x,z,y:ground('training',x,z)},'gasCan')
    return
  }
  if(s.config.mode!=='br')return
  const layout=mapId(s.config)
  const buildings=architecture(layout)
  const reach=layout==='sanhok'?34:30 // Bell Court rooms surround a wider plaza.
  for(const [n,site] of world(layout).places.entries()){
    const rooms=buildings.filter(b=>Math.hypot(b.x-site.x,b.z-site.z)<reach&&clear(s,b.x,b.y,b.z,1.82,.22))
    if(rooms.length)spawnLoot(s,rooms[roll(s.config.seed^0x391a,n)%rooms.length],'gasCan')
  }
}

// Burn only while applying engine power. Empty vehicles still coast and brake.
export function spendFuel(c:Car,throttle:number,dt:number){
  if(!hasMotor(c))return
  const rate=(.16+.008*Math.abs(c.speed))*(c.boosting?1.7:1)
  c.fuel=Math.max(0,fuelLevel(c)-Math.abs(throttle)*rate*dt)
  if(!c.fuel)c.boosting=false
}

// Both a seated occupant and an on-foot player can start service. The server
// selects the target itself and locks its id for the entire action.
export function refuelTarget(s:State,p:Player,target?:string){
  if(s.phase!=='playing'||!p.alive||p.down||p.launched||!(p.bag.gasCan>=1))return
  let best:Car|undefined,nearest=3.4
  for(const c of s.cars){
    if(!hasMotor(c)||target&&target!==c.id||!c.hp||c.flip||c.flooded||c.airborne||Math.abs(c.speed)>.1||fuelLevel(c)>=100)continue
    if(s.players.some(q=>q.id!==p.id&&q.task?.kind==='refuel'&&q.task.target===c.id))continue
    if(p.car){
      if(p.motion==='drive'&&p.car===c.id)return c
    }else if(p.motion==='ground'){
      const d=distance(p,c)
      if(d<nearest&&Math.abs(c.y-p.y)<1.3&&reachable(s,p,c,1)){
        best=c
        nearest=d
      }
    }
  }
  return best
}

function complete(p:Player,car?:Car){
  p.task=null
  if(consume(p,'gasCan')&&car)car.fuel=Math.min(100,fuelLevel(car)+50)
}

// One shared timer for foot, driver and passenger. Do not let the ordinary
// on-foot / passenger action paths tick it again or charge for a cancellation.
export function refuel(s:State,p:Player,i:Input,dt:number,predicted:boolean,vehicle?:Car){
  const current=p.task
  if(current?current.kind!=='refuel':!i.commands.some(c=>c.op==='use'&&c.id==='gasCan'&&c.trunk===undefined))return false
  const cancel=i.fire||i.moveX||i.moveZ||i.aim!=='hip'||i.seatRequest!==undefined||
    i.actions.some(k=>k!=='handbrake')
  const car=cancel?undefined:refuelTarget(s,p,current?.target)
  if(!car){
    if(current)p.task=null
    return false
  }
  if(!current){
    task(p,'refuel',4,car.id)
    p.aim='hip'
    p.burst=0
    return true
  }
  current.time=Math.max(0,current.time-dt)
  // drive() returns a private car copy for local prediction. An on-foot
  // prediction has no such copy: wait for authority to publish world fuel.
  if(predicted&&current.time<1e-6)complete(p,vehicle)
  return true
}

// Commit after all occupants move and after damage, including the last tick.
// A passenger cannot finish while a later-processed driver pulls away.
export function settleRefueling(s:State){
  for(const p of s.players){
    if(p.task?.kind!=='refuel')continue
    const car=refuelTarget(s,p,p.task.target)
    if(!car)p.task=null
    else if(p.task.time<1e-6)complete(p,car)
  }
}
