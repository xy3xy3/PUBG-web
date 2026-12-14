import type { State, Vec, Player, Car, Loot, Command, Weapon, StartingKit, StartingGear, TrainingKit } from './types.js'
import { items, guns, isStarter, weight, capacity, packRoom, packCapacity, magSize, maxZoom, fits, weapon, throwables, MEDICINE_IDS, nearby, attachmentTarget, drawTime, stowTime } from './items.js'
import {gearMax} from './balance.js'
import {twoSlotKit} from './kitProfiles.js'
import { task, effect, point } from './events.js'

const counters=new WeakMap<State,number>()
const discardedBy=new WeakMap<Loot,string>()
export function spawnLoot(s:State,pos:Vec,item:string,count=1,container?:string,weapon?:Weapon,hp?:number) {
  const n=(counters.get(s)??s.loot.length)+1
  counters.set(s,n)
  const id='l'+n
  const entry={id,...point(pos),item,count,container,weapon,hp}
  s.loot.push(entry)
  return entry
}

// A bot asks for pickup candidates on almost every ground tick. All world
// stacks enter via spawnLoot; removals shrink the array. Check both revision
// and length so a same-tick exchange cannot leave a stale candidate list.
type LootWindow={source:Loot[];size:number;serial:number|undefined;x:number;z:number;rows:Loot[]}
const windows=new WeakMap<Player,LootWindow>()
export function nearbyForAutoPickup(s:State,p:Player){
  if(!p.bot||s.config.mode!=='br'||s.loot.length<64)return nearby(s,p)
  const serial=counters.get(s)
  let window=windows.get(p)
  if(!window||window.source!==s.loot||window.size!==s.loot.length||window.serial!==serial||
      Math.abs(window.x-p.x)>8||Math.abs(window.z-p.z)>8){
    // 8 units of motion plus the 3-unit pickup envelope in each axis.
    // Keep live stack references in array order; airdrops can change height.
    const rows:Loot[]=[]
    for(const l of s.loot)if(Math.abs(l.x-p.x)<=11&&Math.abs(l.z-p.z)<=11)rows.push(l)
    window={source:s.loot,size:s.loot.length,serial,x:p.x,z:p.z,rows}
    windows.set(p,window)
  }
  // Movement, doors, Y distance and sort ties are still checked every tick.
  return nearby(s,p,window.rows)
}

// Do not auto-equip the very item this player just put on the ground.
// It remains available for manual pickup and to everyone else.
export function landTool(s:State,owner:string,at:Vec,id:string){
  discardedBy.set(spawnLoot(s,at,id,1,undefined,weapon(id)),owner)
}
function discard(s:State,p:Player,id:string,count=1){
  discardedBy.set(spawnLoot(s,p,id,count),p.id)
}

export function consume(p:Player,id:string,n=1) {
  if (!p.bag[id] || p.bag[id]<n) return false
  p.bag[id]-=n
  if (!p.bag[id]) delete p.bag[id]
  return true
}

function store(p:Player,id:string,count:number) {
  const qty=Math.min(count,packRoom(p,id))
  if (qty>0) p.bag[id]=(p.bag[id] || 0)+qty
  return qty
}

function stash(s:State,p:Player,id:string,count=1) {
  const placed=store(p,id,count)
  if (placed<count) discard(s,p,id,count-placed)
}

export function setSlot(p:Player,slot:number,practiceSwap=false) {
  if(slot===4&&!p.slots[4])slot=0
  if (p.slot===slot || (slot!==0 && slot!==5 && !p.slots[slot])) return
  delete p.melee
  const fromSlot=p.slot,current=p.slots[fromSlot],next=p.slots[slot]
  if(!slot)p.holsteredSlot=fromSlot
  else delete p.holsteredSlot
  if(current&&p.cooldown>0)current.stowedCooldown=p.cooldown
  p.cooldown=next?.stowedCooldown??0
  if(next)delete next.stowedCooldown
  p.slot=slot
  delete p.scopeHold
  p.burst=0
  p.chain=p.recoil=p.drift=0
  p.zoom=maxZoom(p.slots[slot])
  p.aim='hip'
  if(practiceSwap||slot===5){
    task(p,'switch',.27)
    return
  }
  // An input during holstering appends the draw to the existing animation.
  const pending=!fromSlot&&p.task?.kind==='switch'?p.task:null
  const stow=pending?.stow??(current?stowTime(current):fromSlot===5?.15:0)
  const duration=stow+(next?drawTime(next,slot):0)
  const elapsed=pending?pending.duration-pending.time:0
  p.task={kind:'switch',duration,time:duration-elapsed,fromSlot:pending?.fromSlot??fromSlot,stow}
}

function removeMod(s:State,p:Player,w:Weapon,id:string,destination:'pack'|'ground'|'transfer'='pack') {
  w.mods=w.mods.filter(m=>m!==id)
  if(destination==='pack')stash(s,p,id)
  else if(destination==='ground')discard(s,p,id)
  const max=magSize(w)
  if (w.ammo>max) {
    stash(s,p,guns[w.id].ammo,w.ammo-max)
    w.ammo=max
  }
  if (p.slots[p.slot]===w) p.zoom=maxZoom(w)
}

function attach(s:State,p:Player,w:Weapon,id:string,replace=false) {
  if (!fits(w,id)) return false
  const old=w.mods.find(m=>items[m].socket===items[id].socket)
  if (old && (!replace || old===id)) return false
  if (old) removeMod(s,p,w,old)
  w.mods.push(id)
  if (p.slots[p.slot]===w) p.zoom=maxZoom(w)
  return true
}

function gear(id:string) {
  const part=id.slice(0,-1) as 'pack'|'armor'|'helmet'
  const level=Number(id.at(-1))
  return {part,level}
}
export function take(s:State,p:Player,l:Loot,count=l.count,slot:number|'pack'=0,auto=false) {
  const {item:id}=l, def=items[id]
  // Retired loot IDs and mismatched pre-equipped payloads never grant a replacement.
  if(!Object.hasOwn(items,id)||l.weapon&&l.weapon.id!==id)return false
  // A human explicitly selects items in a cache; bots have no inventory panel.
  if(id==='orb'&&(auto||p.bot))return false
  if(auto&&(def.kind==='fuel'||def.kind==='portable'||discardedBy.get(l)===p.id||l.container&&!p.bot))return false
  let n=1
  if(slot==='pack'){
    if(def.kind!=='mod')return false
    n=store(p,id,Math.min(count,l.count))
    if(!n)return false
  } else if (def.kind==='weapon') {
    const g=guns[id]
    // Pre-equipped loot bypasses the usual per-item attach path.
    let incoming=l.weapon
    if(id==='spareTire'&&(!incoming?.tireHp||!Number.isFinite(incoming.tireHp)||incoming.tireHp<=0||
        incoming.tireHp>104||!Array.isArray(incoming.mods)||incoming.mods.length))return false
    if(id==='repairKit'&&incoming&&(!incoming.uses||!Number.isInteger(incoming.uses)||
        incoming.uses<1||incoming.uses>3||!Array.isArray(incoming.mods)||incoming.mods.length))return false
    if(incoming&&id==='orb'&&(!Array.isArray(incoming.mods)||incoming.mods.length||
      incoming.ammo!==0||!g.modes.includes(incoming.mode)))return false
    if(incoming&&g.supplyOnly&&(!validSetup(id,incoming.mods)||!g.modes.includes(incoming.mode)||
      !Number.isInteger(incoming.ammo)||incoming.ammo<0||incoming.ammo>magSize(incoming)))return false
    if(incoming&&twoSlotKit(id)){
      if(!Array.isArray(incoming.mods))return false
      incoming={...incoming,mods:weapon(id,incoming.mods).mods}
      incoming.ammo=Math.min(incoming.ammo,magSize(incoming))
    }
    if(incoming&&id==='mist'&&(!Array.isArray(incoming.mods)||incoming.mods.length||
      incoming.mode!=='single'||(incoming.ammo!==0&&incoming.ammo!==1)))return false
    if (slot && slot!==g.slot && !(g.slot===1 && slot===2))return false
    const target=g.slot===1 ? (slot===1 || slot===2 ? slot : !p.slots[1]?1:!p.slots[2]?2:p.slot===2?2:1) : g.slot
    const old=p.slots[target]
    if (auto && old) return false
    if (old) {
      const dropped=spawnLoot(s,p,old.id,1,undefined,old)
      if(target===4)discardedBy.set(dropped,p.id)
    }
    const w=p.slots[target]=incoming ?? weapon(id)
    for (const mod of Object.keys(p.bag)) if (attach(s,p,w,mod)) consume(p,mod)
    if (!auto || !p.slot || p.slot>2 && target<=2) {
      if(p.slot===target)p.slot=0
      setSlot(p,target)
    }
  } else if (def.kind==='gear') {
    const {part,level}=gear(id)
    const current=part==='pack'?p.pack:p[part].level
    if (auto && level<=current) return false
    if (part==='pack' && weight(p)>packCapacity(level)) return false
    if (current) spawnLoot(s,p,part+current,1,undefined,undefined,part==='pack'?undefined:p[part].hp)
    if (part==='pack') p.pack=level
    else p[part]={level,hp:l.hp??gearMax(level)}
  } else if (def.kind==='mod' && slot){
    const target=attachmentTarget(p,id,s.config.mode==='training',slot)
    if (!target || !attach(s,p,p.slots[slot]!,target.mod,true))return false
  } else if (def.kind==='mod' && [p.slot,1,2,3].some(i=>{
    const w=p.slots[i]
    return w && attach(s,p,w,id)
  })) {
    // Successfully fitted; the mod does not consume any backpack capacity.
  } else {
    if (auto && (def.kind==='mod' || def.kind==='ammo' && !p.slots.some(w=>w && guns[w.id].ammo===id))) return false
    n=store(p,id,Math.min(count,l.count))
    if (!n) return false
    if (def.kind==='throwable' && !p.bag[p.throwable]) p.throwable=id
  }
  l.count-=n
  if (!l.count) s.loot.splice(s.loot.indexOf(l),1)
  effect(s,'pickup',p.id,p,{item:id,value:n})
  return true
}

export function dropAll(s:State,p:Player) {
  const container='cache-'+p.id
  for (const [id,count] of Object.entries(p.bag)) spawnLoot(s,p,id,count,container)
  for (const w of p.slots) if (w) spawnLoot(s,p,w.id,1,container,w)
  for (const part of ['helmet','armor'] as const)
    if (p[part].level) spawnLoot(s,p,part+p[part].level,1,container,undefined,p[part].hp)
  if (p.pack) spawnLoot(s,p,'pack'+p.pack,1,container)
  p.bag={}
  p.slots=[null,null,null,null,null,null]
  delete p.holsteredSlot
  delete p.melee
  p.slot=p.pack=0
  p.helmet={hp:0,level:0}
  p.armor={hp:0,level:0}
}

// Near-zero speeds count as parked; never count an airborne glider as parked.
const PARKED_SPEED=.25 // m/s
export function vehicleMedicineAllowed(p:Player,id:string,car?:Car,steer=0):boolean {
  if(!car||p.motion!=='drive'||p.car!==car.id||car.hp<=0||car.flip||car.flooded)return false
  if(id==='aid'||id==='med')return !car.airborne&&Math.abs(car.speed)<=PARKED_SPEED
  return p.seat!==0||Math.abs(steer)<=.02
}

// Use the same cap calculation for the final debit and for the HUD preview.
export function medicineOutcome(p:Player,id:string){
  const it=items[id]
  if(!it||(it.kind!=='heal'&&it.kind!=='boost')||!it.duration||!it.cap||!it.amount||!(p.bag[id]>=1))return
  const stat=it.kind==='heal'?'hp':'boost'
  if(p[stat]>=it.cap)return
  return {kind:it.kind,stat,value:Math.min(it.cap,p[stat]+it.amount)} as const
}

// The task only reserves time; finish() rechecks the cap and spends one item.
export function canUseMedicine(p:Player,id:string,car?:Car,steer=0):boolean {
  if (!p.alive || p.down || p.launched || p.task) return false
  if (p.motion==='drive' ? !vehicleMedicineAllowed(p,id,car,steer) : p.motion!=='ground' && p.motion!=='air') return false
  return !!medicineOutcome(p,id)
}

export function startUse(p:Player,id:string,car?:Car,steer=0) {
  if (!canUseMedicine(p,id,car,steer)) return
  const it=items[id]
  p.sprint=false
  p.burst=0
  if(p.motion==='drive')p.aim='hip'
  task(p,it.kind,it.duration!,id)
}

export function defaultMods(id:string){
  const g=guns[id]
  if(g?.slot!==1)return []
  const optic=['DMR','Sniper'].includes(g.category)?'scope':'dot'
  return fits(weapon(id),optic)?[optic]:[]
}

export function validSetup(id:string,mods:unknown):mods is string[] {
  if(typeof id!=='string'||!Object.hasOwn(guns,id)||!guns[id].mag||guns[id].category==='Utility'||!Array.isArray(mods)||mods.length>5)return false
  const base=weapon(id)
  const occupied=new Set<string>()
  for(const mod of mods){
    if(typeof mod!=='string'||!Object.hasOwn(items,mod)||!fits(base,mod))return false
    const socket=items[mod].socket
    if(!socket||occupied.has(socket))return false
    occupied.add(socket)
  }
  return true
}

export function primarySetup(id:string){
  if(typeof id!=='string'||id.length>64)return
  const [key,...parts]=id.split('.')
  // A plain ID keeps the default sights. ".none" means the player removed them.
  const mods=parts.length===1&&parts[0]==='none'?[]:parts
  if(!isStarter(key)||!validSetup(key,mods))return
  return {id:key,mods:parts.length?mods:undefined}
}

export const defaultKit=():Required<StartingKit>=>({
  primary:'echo',secondary:'surge',helmet:2,armor:2,pack:2,
  throwables:Object.fromEntries(throwables.map(id=>[id,2])),
  medicines:Object.fromEntries(MEDICINE_IDS.map(id=>[id,2]))
})
// Keep the existing 60-unit reserve for automatically distributed supplies.
// Both configurable categories draw from the same remaining budget.
export const throwableBudget=(pack:number)=>packCapacity(pack)-60
const supplyWeight=(ids:readonly string[],counts:Record<string,number>)=>
  ids.reduce((sum,id)=>sum+counts[id]*items[id].weight,0)

export function startingMedicines(kit:StartingGear):Record<string,number>{
  if(kit.medicines!==undefined)return {...kit.medicines}
  // Legacy kits retain all of their chosen gear. Fill one of each before
  // granting seconds, lightest first, so a small pack still gets a useful mix.
  const counts=Object.fromEntries(MEDICINE_IDS.map(id=>[id,0]))
  const order=[...MEDICINE_IDS].sort((a,b)=>items[a].weight-items[b].weight)
  let room=throwableBudget(kit.pack)-supplyWeight(throwables,kit.throwables)
  for(let pass=0;pass<2;pass++)for(const id of order){
    if(items[id].weight>room)continue
    room-=items[id].weight
    counts[id]++
  }
  return counts
}

export const startingWeight=(kit:StartingGear)=>supplyWeight(throwables,kit.throwables)+
  supplyWeight(MEDICINE_IDS,kit.medicines??startingMedicines(kit))

function validCounts(ids:readonly string[],counts:Record<string,number>){
  return !!counts&&typeof counts==='object'&&!Array.isArray(counts)&&Object.keys(counts).length===ids.length&&
    ids.every(id=>Object.hasOwn(counts,id)&&Number.isSafeInteger(counts[id])&&counts[id]>=0)
}

export function validKit(value:unknown):value is StartingKit{
  if(!value||typeof value!=='object')return false
  const kit=value as StartingKit
  return !!primarySetup(kit.primary)&&!!primarySetup(kit.secondary)&&
    [kit.helmet,kit.armor,kit.pack].every(n=>[1,2,3].includes(n))&&
    validCounts(throwables,kit.throwables)&&
    (kit.medicines===undefined||validCounts(MEDICINE_IDS,kit.medicines))&&
    startingWeight(kit)<=throwableBudget(kit.pack)
}

export function loadout(p:Player,id:string) {
  const kit=primarySetup(id)
  if(!kit)return false
  p.loadout=kit.id
  if(kit.mods)p.loadoutMods=kit.mods
  else delete p.loadoutMods
  return true
}

export function refillTraining(p:Player,perform:boolean) {
  const supply=p.startingGear?startingMedicines(p.startingGear):{...defaultKit().medicines}
  for(const id of throwables) supply[id]=p.startingGear?.throwables[id]??3
  for(const w of p.slots) if (w && guns[w.id].ammo) {
    const g=guns[w.id]
    supply[g.ammo]=Math.max(supply[g.ammo] || 0,g.mag*3)
  }
  let available=false
  for(const [id,target] of Object.entries(supply)) {
    const need=target-(p.bag[id] || 0)
    if (need>0 && weight(p)+items[id].weight<=capacity(p)) {
      available=true
      if (perform) store(p,id,need)
    }
  }
  return available
}

export function canPractice(p:Player){
  return !p.bot&&p.alive&&!p.down&&p.motion==='ground'&&
    (!p.task||['switch','reload','heal','boost'].includes(p.task.kind))
}

// Training sets are separate from the lobby's starting kit. The range permits
// supply-only entries, but not utility tokens or arbitrary slot assignments.
function validTrainingSlot(code:string,slot:number){
  if(typeof code!=='string'||code.length>64)return false
  const [key,...mods]=code.split('.')
  return validSetup(key,mods)&&guns[key].slot===slot
}
export function validTrainingKit(value:unknown):value is TrainingKit{
  if(!value||typeof value!=='object'||Array.isArray(value))return false
  const k=value as TrainingKit
  return validTrainingSlot(k.primary,1)&&validTrainingSlot(k.secondary,1)&&
    (k.sidearm===''||validTrainingSlot(k.sidearm,3))&&
    [k.helmet,k.armor,k.pack].every(n=>[1,2,3].includes(n))
}
export function trainingKitFor(p:Player):TrainingKit{
  const setup=(n:number,fallback:string)=>{
    const w=p.slots[n]
    const code=w?[w.id,...w.mods].join('.'):''
    return validTrainingSlot(code,n===3?3:1)?code:fallback
  }
  const tier=(n:number)=>[1,2,3].includes(n)?n:1
  return {primary:setup(1,'echo.dot'),secondary:setup(2,'surge.scope'),sidearm:setup(3,''),
    helmet:tier(p.helmet.level),armor:tier(p.armor.level),pack:tier(p.pack)}
}

function trainingSupplies(p:Player){
  p.helmet.hp=gearMax(p.helmet.level)
  p.armor.hp=gearMax(p.armor.level)
  // Do not depend on a zero-quantity lobby preference. Give each medical
  // item a turn before granting seconds or filling remaining space with ammo.
  for(let n=1;n<=2;n++)for(const key of MEDICINE_IDS)if((p.bag[key]??0)<n)store(p,key,1)
  refillTraining(p,true)
}

function equipTrainingKit(s:State,p:Player,k:TrainingKit){
  const make=(code:string)=>{
    const [key,...mods]=code.split('.')
    return weapon(key,mods)
  }
  p.slots[1]=make(k.primary)
  p.slots[2]=make(k.secondary)
  p.slots[3]=k.sidearm?make(k.sidearm):null
  p.helmet.level=k.helmet
  p.armor.level=k.armor
  p.pack=k.pack
  // On a downgrade preserve carried items that still fit. Any overflow
  // becomes ordinary local loot, never negative room or a silent deletion.
  const bag=p.bag
  p.bag={}
  for(const [key,count] of Object.entries(bag))stash(s,p,key,count)
  trainingSupplies(p)
  const slot=(p.slot===2||p.slot===3)&&p.slots[p.slot]?p.slot:1
  p.slot=0
  setSlot(p,slot,true)
  p.cooldown=0
  effect(s,'practice',p.id,p,{item:p.slots[slot]!.id})
}

export function practice(s:State,p:Player,id:string,kit?:TrainingKit){
  if(s.config.mode!=='training'||!canPractice(p))return false
  if(id==='training-kit'){
    if(!validTrainingKit(kit))return false
    equipTrainingKit(s,p,kit)
    return true
  }
  if(id==='supplies'){
    trainingSupplies(p)
    return true
  }
  const [key,...mods]=id.split('.')
  if(!validSetup(key,mods))return false
  const {slot,ammo}=guns[key]
  const next=weapon(key,mods)
  p.slots[slot]=next
  p.slot=0
  setSlot(p,slot,true)
  p.cooldown=0
  if(ammo)store(p,ammo,Math.max(0,2*next.ammo-(p.bag[ammo]??0)))
  effect(s,'practice',p.id,p,{item:key})
  return true
}

export function command(s:State,p:Player,c:Command) {
  const {op,id}=c
  if(op==='practice')return practice(s,p,id,c.kit)
  const slot=Number.isInteger(c.slot) && c.slot!>=1 && c.slot!<=5 ? c.slot! : 0
  const w=p.slots[slot || p.slot]
  const count=c.count===undefined ? Infinity : Math.floor(c.count)
  if (!(count>0)) return
  if (op==='take') {
    const l=nearby(s,p).find(v=>v.id===id)
    if (l) take(s,p,l,count,c.pack?'pack':slot)
    return
  }
  if (op==='swap') {
    const other=Number(id)
    if ((slot===1 || slot===2) && (other===1 || other===2) && slot!==other) {
      ;[p.slots[slot],p.slots[other]]=[p.slots[other],p.slots[slot]]
      if (p.slot===slot || p.slot===other) p.slot=p.slot===slot?other:slot
      if(p.holsteredSlot===slot||p.holsteredSlot===other)p.holsteredSlot=p.holsteredSlot===slot?other:slot
    }
    return
  }
  if (!Object.hasOwn(items,id)) return
  const kind=items[id].kind
  if(op==='transfer'){
    if(!slot||!c.from||!Number.isInteger(c.from)||c.from===slot||!w||kind!=='mod')return
    const source=p.slots[c.from]
    const target=attachmentTarget(p,id,s.config.mode==='training',slot)
    if(!source?.mods.includes(id)||!target)return
    // Move directly between equipped items even when the pack has no free space.
    if(attach(s,p,w,target.mod,true))removeMod(s,p,source,id,'transfer')
  } else if (op==='drop') {
    if(slot && kind==='mod'){
      if(w?.mods.includes(id))removeMod(s,p,w,id,'ground')
      return
    }
    if (kind==='weapon') {
      if (w?.id!==id) return
      const removed=slot||p.slot
      const dropped=spawnLoot(s,p,id,1,undefined,w)
      if(removed===4)discardedBy.set(dropped,p.id)
      if (!slot || p.slot===slot) setSlot(p,0)
      p.slots[removed]=null
      if(p.holsteredSlot===removed)delete p.holsteredSlot
    } else if (kind==='gear') {
      const {part,level}=gear(id)
      if (part==='pack') {
        if (p.pack!==level || weight(p)>95) return
        p.pack=0
        spawnLoot(s,p,id)
      } else if (p[part].level===level) {
        spawnLoot(s,p,id,1,undefined,undefined,p[part].hp)
        p[part]={level:0,hp:0}
      }
    } else {
      const n=Math.min(count,p.bag[id]||0)
      if (n && consume(p,id,n)) discard(s,p,id,n)
      if (p.slot===5 && !p.bag[p.throwable]) p.throwable=throwables.find(t=>p.bag[t]) || 'frag'
    }
  } else if (op==='detach' && w?.mods.includes(id)) {
    if(weight(p)+items[id].weight<=capacity(p)+.00001)removeMod(s,p,w,id)
  }
  else if (op==='use' || op==='equip') {
    if (kind==='weapon') {
      const target=slot || p.slots.findIndex(g=>g?.id===id)
      if (p.slots[target]?.id===id) setSlot(p,target)
    } else if (kind==='mod' && p.bag[id]){
      const target=attachmentTarget(p,id,s.config.mode==='training',slot)
      if(target&&consume(p,id))attach(s,p,p.slots[target.slot]!,target.mod,true)
    }
    else if (kind==='throwable' && p.bag[id]) { p.throwable=id; setSlot(p,5) }
    else startUse(p,id)
  }
}
