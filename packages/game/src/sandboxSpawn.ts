import {initializeSandboxBot} from './ai.js'
import {clear,floor,obstructed,reachable,touchesCar} from './collision.js'
import {spawnLoot} from './inventory.js'
import {guns,items,weapon} from './items.js'
import {afloat,boatDraft} from './motorboat.js'
import {sandboxPlayer} from './sandbox.js'
import {spawn} from './simulation.js'
import {terrainRoadHeight} from './terrain.js'
import {newTires} from './tires.js'
import {mapId,type Car,type Loot,type Player,type State} from './types.js'
import {bikeShape,fleet,hasMotor,hasRoadTires,motoShape,watercraft,type VehicleType} from './vehicles.js'
import {world} from './world.js'

export type SandboxSpawn={kind:'vehicle'|'weapon'|'npc';id:string}
export const SANDBOX_LIMITS=Object.freeze({vehicle:12,weapon:48,npc:16})

// Object identity, not an ID prefix, is proof of origin. A bundle may
// contain two loose stacks; picked-up items become ordinary player property.
type Registry={serial:number;vehicles:WeakSet<Car>;bundles:WeakMap<Loot,number>;bots:WeakSet<Player>}
const registries=new WeakMap<State,Registry>()

export function sandboxCounts(s:State){
  const r=sandboxPlayer(s)&&registries.get(s)
  if(!r)return {vehicle:0,weapon:0,npc:0}
  const bundles=new Set<number>()
  for(const l of s.loot){
    const id=r.bundles.get(l)
    if(id!==undefined)bundles.add(id)
  }
  return {vehicle:s.cars.filter(c=>r.vehicles.has(c)).length,weapon:bundles.size,
    npc:s.players.filter(p=>p.alive&&r.bots.has(p)).length}
}

// Discard the matching elimination cache along with a retired NPC; never
// reuse their ids, even when a user repeatedly empties the whole scene.
function removeBots(s:State,r:Registry,all:boolean){
  const retiring=s.players.filter(p=>r.bots.has(p)&&(all||!p.alive))
  if(!retiring.length)return
  const ids=new Set(retiring.map(p=>p.id))
  const caches=new Set(retiring.map(p=>'cache-'+p.id))
  s.players=s.players.filter(p=>!retiring.includes(p))
  s.loot=s.loot.filter(l=>!l.container||!caches.has(l.container))
  s.projectiles=s.projectiles.filter(q=>!ids.has(q.owner))
  s.areas=s.areas.filter(a=>!ids.has(a.owner))
  for(const id of ids){
    delete s.markers[id]
    delete s.tactics[id]
  }
}

export function clearSandboxSpawns(s:State){
  const r=sandboxPlayer(s)&&registries.get(s)
  if(!r||s.phase!=='playing')return
  // A seated player or cargo may belong to the user, even in a spawned car.
  s.cars=s.cars.filter(c=>!r.vehicles.has(c)||c.trunk?.length||s.players.some(p=>p.car===c.id))
  removeBots(s,r,true)
  s.loot=s.loot.filter(l=>!r.bundles.has(l))
}

// Bounded, forward-first search. No click coordinates, heights or collision
// claims enter via the UI, and no random numbers are taken from the map.
function* candidates(s:State,p:Player,radii:number[],margin:number){
  const edge=world(mapId(s.config)).radius-margin
  for(const d of radii)for(let n=0;n<16;n++){
    const yaw=p.yaw+(n%2?1:-1)*Math.ceil(n/2)*Math.PI/8
    const x=p.x+Math.sin(yaw)*d,z=p.z-Math.cos(yaw)*d
    if(Math.max(Math.abs(x),Math.abs(z))<=edge)yield {x,z}
  }
}

function parking(s:State,p:Player,id:string,kind:VehicleType){
  const boat=watercraft({kind}),wing=kind==='glider',small=kind==='bike'||kind==='motorcycle'
  const radius=wing?4:small?1.3:2.4
  const yaw=p.yaw,sn=Math.sin(yaw),cs=Math.cos(yaw)
  const {halfWidth,halfLength}=kind==='bike'?bikeShape:kind==='motorcycle'?motoShape:{halfWidth:1,halfLength:2.1}
  // Prefer a vehicle within ordinary interaction range, then expand if
  // someone already parked there or the far side of the hull isn't clear.
  for(const {x,z} of candidates(s,p,[3.05,4.6,6,9,12,16,20],radius)){
    const y=boat?-boatDraft:terrainRoadHeight(s,x,z)
    const c:Car={x,y,z,yaw,id,kind,hp:fleet[kind].hp,speed:0}
    if(boat){
      if(!afloat(s,c))continue
    }else{
      if(y<=0||obstructed(s,c)||s.players.some(q=>q.alive&&touchesCar(c,q)))continue
      if(wing&&!clear(s,x,y,z,2.6,radius))continue
      // Sample the rotated chassis, including corners. Four compass points
      // alone miss diagonal ridges, bridge edges and sloping shorelines.
      const supported=(side:number,end:number)=>{
        const h=terrainRoadHeight(s,x+side*cs+end*sn,z+side*sn-end*cs)
        return h>0&&Math.abs(h-y)<(small?.45:.8)
      }
      if(![-halfWidth,0,halfWidth].every(w=>supported(w,-halfLength)&&supported(w,0)&&supported(w,halfLength)))continue
    }
    if(p.motion==='air'&&!reachable(s,p,c,1))continue
    if(hasMotor(c))c.fuel=100
    if(hasRoadTires(c))c.tires=newTires(c)
    if(wing)Object.assign(c,{power:0,airborne:false,climb:0})
    return c
  }
}

function dropSite(s:State,p:Player,npc:boolean){
  const r=npc?.45:.22
  const foot=p.motion==='ground'&&!p.car
  for(const {x,z} of candidates(s,p,npc?[6,9,12,16]:foot?[1.25,1.9,.8,2.3]:[1.25,2.4,4,7,10],r)){
    // Items put down upstairs should stay on that floor. From free flight
    // project onto dry land instead of spawning floating props or NPCs.
    const y=foot&&!npc?floor(s,x,z,p.y+.35,0):terrainRoadHeight(s,x,z)
    const at={x,y,z}
    if(y<=0||!clear(s,x,y,z,npc?1.9:.5,r))continue
    if(foot&&!npc&&(Math.abs(y-p.y)>1||!reachable(s,p,at)))continue
    if(p.motion==='air'&&!reachable(s,p,at,npc?1.5:.2))continue
    if(s.players.some(q=>q.alive&&Math.abs(q.y-y)<1.9&&Math.hypot(q.x-x,q.z-z)<r+.35))continue
    return at
  }
}

// Private rooms authorize the sender at the server boundary. Resolve the
// actor there by server-known ID; never take a position from the request.
export function spawnSandbox(s:State,request:SandboxSpawn,hostId?:string):boolean{
  const p=sandboxPlayer(s,hostId)
  if(!p||hostId!==undefined&&p.id!==hostId||!p.alive||p.down||s.phase!=='playing'||s.config.mode!=='br'||
     ![p.x,p.y,p.z,p.yaw].every(Number.isFinite)||!request||typeof request.id!=='string')return false
  const {kind,id}=request
  const difficulty=id||s.config.difficulty
  if(kind==='vehicle'){
    if(!Object.hasOwn(fleet,id))return false
  }else if(kind==='weapon'){
    if(!Object.hasOwn(items,id))return false
  }else if(kind!=='npc'||difficulty!=='easy'&&difficulty!=='normal'&&difficulty!=='hard')return false
  if(sandboxCounts(s)[kind]>=SANDBOX_LIMITS[kind])return false

  const r=registries.get(s)??{serial:0,vehicles:new WeakSet<Car>(),bundles:new WeakMap<Loot,number>(),bots:new WeakSet<Player>()}
  let serial=r.serial+1
  if(kind==='vehicle'){
    // Trunk transfers accept only car + up to five digits. Keep the native
    // fleet's range free and check for collisions across a counter wrap.
    let token=20000+serial%80000
    while(s.cars.some(c=>c.id==='car'+token))token=token===99999?20000:token+1
    const c=parking(s,p,'car'+token,id as VehicleType)
    if(!c)return false
    s.cars.push(c)
    r.vehicles.add(c)
  }else{
    const at=dropSite(s,p,kind==='npc')
    if(!at)return false
    if(kind==='npc'){
      removeBots(s,r,false)
      while(s.players.some(q=>q.id==='bot'+serial||q.team===serial))serial++
      const bot=spawn(s,serial,0,'bot'+serial,'NPC '+serial,true,'pulse')
      Object.assign(bot,at,{motion:'ground',yaw:Math.atan2(p.x-at.x,at.z-p.z),appearance:serial%2?'female':'male'})
      bot.slots[1]=weapon(bot.loadout)
      bot.slot=1
      initializeSandboxBot(s,bot,difficulty as State['config']['difficulty'])
      s.players.push(bot)
      r.bots.add(bot)
    }else{
      const g=guns[id]
      const stack=spawnLoot(s,at,id,items[id].kind==='ammo'?30:1,undefined,id==='spareTire'?weapon(id):undefined)
      r.bundles.set(stack,serial)
      if(g?.ammo&&g.mag)r.bundles.set(spawnLoot(s,at,g.ammo,g.mag*2),serial)
    }
  }
  r.serial=serial
  registries.set(s,r)
  return true
}
