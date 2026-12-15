import {mapId,type Car,type Input,type Player,type State,type Task} from './types.js'
import {nearby,packRoom} from './items.js'
import {consume,spawnLoot} from './inventory.js'
import {distance,effect} from './events.js'
import {obstructed,reachable,touchesCar} from './collision.js'
import {afloat,boatDraft} from './motorboat.js'
import {submerged} from './swim.js'
import {terrainRoadHeight} from './terrain.js'
import {fleet} from './vehicles.js'
import {world} from './world.js'

type Kind='bike'|'raft'
const portable=(id:string):id is Kind=>id==='bike'||id==='raft'
const eligible=(s:State,p:Player)=>(s.config.mode==='br'||s.config.mode==='training')&&
  s.phase==='playing'&&p.alive&&!p.down&&!p.car&&!p.launched&&
  (p.motion==='ground'||p.motion==='swim'&&!submerged(p))

// Independent, reachable anchors do not advance the map's seeded loot stream.
export function spawnPortables(s:State){
  const m=mapId(s.config)
  const drop=(item:Kind,x:number,z:number)=>spawnLoot(s,{x,z,y:terrainRoadHeight(s,x,z)},item)
  if(m==='training'){
    drop('bike',-9,22)
    drop('raft',0,51.5)
  }else if(m==='sanhok'){
    for(const {x,z} of world(m).places)drop('bike',x-4,z-18)
    // A dry bank near each of the ten moorings; keep boats and loose
    // rafts out of each other's footprints and clear of the town garages.
    for(const [x,z] of [[-103,-296],[-120,-110],[-40,138],[-81,310],
      [-231,-55],[331,30],[42,351],[-340,-35],[284,257],[302,189]])drop('raft',x,z)
  }else if(m==='br'){
    for(const site of world(m).places)drop('bike',site.x,site.z-24)
    // Two rafts on the island and two on the mainland side of the
    // strait. Keep all eight on dry sand within deployment reach.
    for(const [x,z] of [[186.2,-322.6],[325.6,-188],[326.9,188.7],[178,352.5],
      [-93.7,349.7],[-176,229.5],[-275,232],[-200.8,-347.7]])drop('raft',x,z)
  }
}

// IDs are resolved by the authority. A loose stack can never turn into a
// backpack request when another player takes it or the player loses reach.
function loose(s:State,p:Player,key:string){
  if(!key.startsWith('deploy:'))return
  const id=key.slice(7)
  return nearby(s,p).find(l=>l.id===id&&!l.container&&!l.weapon&&l.count>=1&&portable(l.item))
}
function source(s:State,p:Player,key:string){
  if(portable(key))return p.bag[key]>=1?key:undefined
  const item=loose(s,p,key)?.item
  return item&&portable(item)?item:undefined
}

export function foldableBike(s:State,p:Player,id?:string){
  if(!eligible(s,p)||p.motion!=='ground'||packRoom(p,'bike')<1)return
  let best:Car|undefined,nearest=3.4
  for(const c of s.cars){
    if(c.kind!=='bike'||id!==undefined&&c.id!==id||c.flooded||c.flip||c.airborne||
       c.hp<=0||Math.abs(c.speed)>.01||c.trunk?.length)continue
    const d=distance(c,p)
    if(d<nearest&&Math.abs(c.y-p.y)<1.35&&reachable(s,p,c,.8)&&!s.players.some(q=>q.car===c.id)){
      best=c;nearest=d
    }
  }
  return best
}

function allowed(s:State,p:Player,c:Car){
  if(!eligible(s,p)||!reachable(s,p,c,.8))return false
  if(c.kind==='raft')return c.y===-boatDraft&&afloat(s,c)
  if(c.kind!=='bike'||p.motion!=='ground'||c.y<0||Math.abs(c.y-p.y)>1.2||
     Math.max(Math.abs(c.x),Math.abs(c.z))>world(mapId(s.config)).radius-1.2)return false
  const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw)
  for(const side of [-.4,0,.4])for(const f of [-1,0,1]){
    const y=terrainRoadHeight(s,c.x+cs*side+sn*f,c.z+sn*side-cs*f)
    if(y<0||Math.abs(c.y-y)>.45)return false
  }
  return !obstructed(s,c)&&!s.players.some(q=>q.alive&&touchesCar(c,q))
}

// The server derives the footprint from the facing at the start of the action.
// A swimmer or a player on shore may launch a raft, but never leave it on land.
export function portablePlacement(s:State,p:Player,key:string){
  if(!eligible(s,p))return
  const kind=source(s,p,key)
  if(!kind||kind==='bike'&&p.motion!=='ground')return
  for(const d of kind==='bike'?[2.8]:[2.8,3.5,4.25,5]){
    const yaw=p.yaw,x=p.x+Math.sin(yaw)*d,z=p.z-Math.cos(yaw)*d
    const y=kind==='raft'?-boatDraft:terrainRoadHeight(s,x,z)
    const c={id:'',kind,x,y,z,yaw,hp:fleet[kind].hp,speed:0}
    if(allowed(s,p,c))return c
  }
}

type PortableTask=Task & {kind:'deploy'|'fold';target:string;anchor:Car;startX:number;startZ:number}
function active(t:Task|null):t is PortableTask{
  return !!t&&(t.kind==='deploy'||t.kind==='fold')&&'anchor' in t
}
function stillValid(s:State,p:Player,t:PortableTask){
  if(Math.hypot(p.x-t.startX,p.z-t.startZ)>.45)return false
  if(t.kind==='fold')return !!foldableBike(s,p,t.anchor.id)
  return source(s,p,t.target)===t.anchor.kind&&allowed(s,p,t.anchor)
}

// Input contract: use bike/raft, use deploy:<loose id>, use fold:<bike id>.
// The task only reserves time. Client replay can show it but cannot spend an
// item, remove a bike, or add a vehicle (even on the completion tick).
export function portableAction(s:State,p:Player,i:Input,dt:number,_predicted=false){
  const current=p.task
  if(current&&!active(current))return false
  const cmd=i.commands.find(c=>c.op==='use'&&c.trunk===undefined&&
    (portable(c.id)||c.id.startsWith('deploy:')||c.id.startsWith('fold:')))
  if(!current&&!cmd)return false
  if(i.actions.length||i.fire||i.moveX||i.moveZ||i.dive||i.aim!=='hip'||
     i.commands.some(c=>c.op!=='use'||c.id!==(current?.target??cmd?.id)||c.trunk!==undefined||c.slot!==undefined||c.count!==undefined&&c.count!==1)){
    if(current)p.task=null
    return false
  }
  if(current){
    if(!stillValid(s,p,current))p.task=null
    else p.task={...current,time:Math.max(0,current.time-dt)}
    return true
  }
  const target=cmd!.id,fold=target.startsWith('fold:')
  const anchor=fold?foldableBike(s,p,target.slice(5)):portablePlacement(s,p,target)
  if(!anchor)return true
  const duration=fold?1:anchor.kind==='bike'?1.5:2
  const pending:PortableTask={kind:fold?'fold':'deploy',target,duration,time:duration,
    anchor:{...anchor},startX:p.x,startZ:p.z}
  p.task=pending
  p.aim='hip'
  p.burst=0
  return true
}

// Settle after all motion and interactions so a last-tick passenger, blocked
// footprint, another looter or a competing deployment always wins over stale intent.
export function settlePortableVehicles(s:State){
  for(const p of s.players){
    const t=p.task
    if(!active(t)||t.time>1e-6)continue
    if(!stillValid(s,p,t)){p.task=null;continue}
    p.task=null
    if(t.kind==='fold'){
      s.cars=s.cars.filter(c=>c.id!==t.anchor.id)
      p.bag.bike=(p.bag.bike??0)+1
      effect(s,'pickup',p.id,p,{item:'bike',value:1})
      continue
    }
    const {kind}=t.anchor
    if(!kind||!portable(kind))continue
    if(portable(t.target)){
      if(!consume(p,kind))continue
    }else{
      const l=loose(s,p,t.target)
      if(!l||l.item!==kind)continue
      if(--l.count===0)s.loot.splice(s.loot.indexOf(l),1)
    }
    let sequence=(s.events.at(-1)?.id??0)+1
    while(s.cars.some(c=>c.id===kind+':'+sequence))sequence++
    const id=kind+':'+sequence
    s.cars.push({...t.anchor,id})
    effect(s,'deploy',p.id,t.anchor,{target:id,item:kind})
  }
}
