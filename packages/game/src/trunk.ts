import type {Car,Command,Loot,Player,State,Weapon} from './types.js'
import {vehicleSpec} from './vehicles.js'
import {carPoint,reachable} from './collision.js'
import {command,take} from './inventory.js'
import {guns,items} from './items.js'
import {effect} from './events.js'

// Local fleet mapping. Jeep and coupe references: PC updates 22.1 and 44.1.
// Update 34.1 added sedan storage without specifying a capacity; 150 and
// the occupied space of equipped objects are local balance choices.
const capacities={rover:250,sedan:150,coupe:120,buggy:0,motorcycle:0,boat:0,glider:0,raft:0,bike:0}
export const trunkCapacity=(car:Car)=>capacities[car.kind??'rover']

function space(l:Pick<Loot,'item'|'count'|'weapon'>){
  const it=items[l.item]
  if(it.kind==='gear')return l.item.startsWith('helmet')?20:40
  if(it.kind!=='weapon')return it.weight*l.count
  const {slot,ammo}=guns[l.item]
  const stored=l.weapon
  const payload=stored&&ammo?stored.ammo*items[ammo].weight:0
  return (slot===1?50:20)+payload+(stored?.mods.reduce((n,k)=>n+items[k].weight,0)??0)
}
export const trunkWeight=(car:Car)=>(car.trunk??[]).reduce((n,l)=>n+space(l),0)
export const trunkRoom=(car:Car,id:string,weapon?:Weapon|null)=>{
  const unit=space({item:id,count:1,weapon:weapon??undefined})
  return Math.max(0,Math.floor((trunkCapacity(car)-trunkWeight(car)+.00001)/unit))
}

export function accessibleTrunk(s:State,p:Player){
  if(!p.alive||p.down||p.launched||s.phase!=='playing')return
  let best:Car|undefined,distance=2
  for(const car of s.cars){
    if(!trunkCapacity(car)||car.hp<=0||car.flip||car.flooded)continue
    if(p.car){
      if(p.motion==='drive'&&car.id===p.car&&p.seat>=0&&p.seat<vehicleSpec(car).seats)return car
      continue
    }
    if(p.motion!=='ground'||Math.abs(car.speed)>1||Math.abs(car.x-p.x)>4.5||Math.abs(car.z-p.z)>4.5)continue
    const tail=carPoint(car,0,0,-2.1)
    const d=Math.hypot(p.x-tail.x,p.z-tail.z)
    if(d<distance&&Math.abs(p.y-tail.y)<1.25&&reachable(s,p,tail,.9)){
      distance=d
      best=car
    }
  }
  return best
}

// Stage the normal inventory operations on a private copy: replacing equipment
// or removing a fitted item can produce extra stacks. Either the whole exchange
// fits or neither side changes. Nothing in this transaction enters world loot.
export function transferTrunk(s:State,p:Player,cmd:Command){
  if(p.task||!cmd.trunk||cmd.op!=='take'&&cmd.op!=='drop')return
  const car=accessibleTrunk(s,p)
  if(car?.id!==cmd.trunk)return
  if(cmd.count!==undefined&&(!Number.isSafeInteger(cmd.count)||cmd.count<=0))return
  const rows=car.trunk??[]
  const draft=structuredClone(p)
  const staged:State={...s,loot:structuredClone(rows),events:[]}
  if(cmd.op==='take'){
    const l=staged.loot.find(l=>l.id===cmd.id)
    if(!l||!take(staged,draft,l,cmd.count,cmd.pack?'pack':cmd.slot))return
  }else{
    if(!Object.hasOwn(items,cmd.id))return
    const count=Math.min(cmd.count??Infinity,trunkRoom(car,cmd.id,p.slots[cmd.slot||p.slot]))
    if(!count)return
    command(staged,draft,{...cmd,count})
    if(staged.loot.length===rows.length)return
  }
  const cargo:Loot[]=[]
  let seq=car.trunkSequence??0
  for(const l of staged.loot){
    // The inventory routine generates temporary loose-item IDs. Convert only
    // new stacks, and never recycle their identities after the trunk empties.
    if(!l.id.startsWith('t')){
      const stack=items[l.item].weight>0&&cargo.find(v=>v.item===l.item)
      if(stack){stack.count+=l.count;continue}
      l.id='t'+car.id+'-'+(++seq)
      l.x=l.y=l.z=0 // local coordinates, never queried by nearby()
    }
    cargo.push(l)
  }
  if(trunkWeight({...car,trunk:cargo})>trunkCapacity(car)+.00001)return
  if(p.car&&!p.seat)draft.task=null // a driver's switch animation has no clock
  // setSlot may have removed optional focus/gesture/holster state.
  for(const key of Object.keys(p) as (keyof Player)[])if(!(key in draft))delete p[key]
  Object.assign(p,draft)
  car.trunk=cargo
  car.trunkSequence=seq
  for(const e of staged.events)effect(s,e.kind,p.id,p,{item:e.item,value:e.value})
}
