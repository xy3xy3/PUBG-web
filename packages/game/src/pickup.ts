import {setSlot,take} from './inventory.js'
import {items,nearby} from './items.js'
import {NETWORK_HZ} from './protocol.js'
import type {Command,Loot,PickupMethod,Player,State} from './types.js'

const ticks:Record<PickupMethod,number>={key:2,drag:4,menu:6}
const CONTAINER_PICKUP_TICKS=4
const queueLimit=6
type Pickup={command:Command;due:number;life:number;alternates:string[]}
const waiting=new WeakMap<Player,Pickup[]>()

export const hasPendingPickup=(p:Player,id?:string)=>!!waiting.get(p)?.some(
  entry=>entry.life===p.deaths&&(!id||entry.command.id===id))

export function queuePickup(s:State,p:Player,c:Command,reachableLoot?:Loot[],alternates:string[]=[]) {
  const method=c.pickup
  if(!method||!Object.hasOwn(ticks,method)||c.op!=='take'||p.motion!=='ground'||p.down||!p.alive)return false
  const source=(reachableLoot??nearby(s,p)).find(item=>item.id===c.id)
  if(!source)return false
  const list=waiting.get(p)??[]
  if(list.some(entry=>entry.command.id===c.id&&entry.life===p.deaths))return true
  if(list.length>=queueLimit)return false
  // All item selections inside a container take the same time.
  // Only loose ground loot has separate key, drag and menu timings.
  const duration=source.container?CONTAINER_PICKUP_TICKS:ticks[method]
  list.push({command:{...c},due:s.time+duration/NETWORK_HZ,life:p.deaths,alternates})
  waiting.set(p,list)
  return true
}

export function updatePickups(s:State,p:Player,cancel=false) {
  const list=waiting.get(p)
  if(!list)return
  if(cancel||p.motion!=='ground'||p.launched||p.down||!p.alive){
    waiting.delete(p)
    return
  }
  const ready=list.filter(entry=>entry.life===p.deaths&&entry.due<=s.time+1e-8)
  const rest=list.filter(entry=>entry.life===p.deaths&&entry.due>s.time+1e-8)
  if(rest.length)waiting.set(p,rest)
  else waiting.delete(p)
  if(!ready.length)return
  // Movement already ran for this tick. If another player took the item, or
  // we left its reach, do not transfer it or play a successful pickup pose.
  const close=nearby(s,p)
  const explicit=new Set([...ready,...rest].map(entry=>entry.command.id))
  for(const {command:c,alternates} of ready){
    const selected=close.find(item=>item.id===c.id&&item.count>0)
    if(!selected)continue
    const candidates=[selected,...alternates.flatMap(id=>{
      const item=close.find(l=>l.id===id&&!l.container&&!explicit.has(id))
      return item?[item]:[]
    })]
    const slot=Number.isInteger(c.slot)&&c.slot!>=1&&c.slot!<=5?c.slot!:0
    for(const loot of candidates){
      if(loot.count<=0||!Object.hasOwn(items,loot.item))continue
      const kind=items[loot.item].kind
      if(p.task&&(kind!=='mod'||p.task.kind!=='reload'&&p.task.kind!=='switch'))continue
      const count=c.count===undefined?loot.count:Math.floor(c.count)
      if(count>0&&take(s,p,loot,count,c.pack?'pack':slot)){
        if(slot===5&&kind==='throwable'){p.throwable=loot.item;setSlot(p,5)}
        p.pickupAt=s.time
        break
      }
    }
  }
}
