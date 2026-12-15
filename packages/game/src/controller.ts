import {isDuel} from './types.js'
import {confineDuel} from './duelHall.js'
import {canSprintFire} from './sprintCarry.js'
import {travelTraining} from './trainingTravel.js'
import {portableAction} from './portableVehicles.js'
import {mapId,type State,type Input,type Player,type Car} from './types.js'
import { world } from './world.js'
import {doorCandidates,DOOR_REACH} from './worldGrid.js'
import { rearSeatAllowed } from './motorcycle.js'
import { vehicleSpec, watercraft } from './vehicles.js'
import { task, effect, distance, clamp } from './events.js'
import {canRevive,rescueTarget} from './revive.js'
import {hasSidearm,remainingAir,submerged,surfaceSidearm} from './swim.js'
import { command, consume, setSlot, startUse, medicineOutcome, vehicleMedicineAllowed, take, refillTraining, practice, nearbyForAutoPickup } from './inventory.js'
import { magSize, guns, needsCycle, throwables, nearby, items, reloadPlan, MEDICINE_IDS } from './items.js'
import {zoomRange} from './optics.js'
import { fire, prepareThrow, release, handleToolThrow, jumpingUnarmed } from './combat.js'
import { move, drive, ride, exitDamage, exitPoint } from './movement.js'
import { reachable, overlapsCar, obstructed, touchesCar } from './collision.js'
import {recover} from './balance.js'
import {remainingBoost} from './boost.js'
import {canCutChute,canDeployEmergency} from './flight.js'
import {hasPendingPickup,queuePickup,updatePickups} from './pickup.js'
import {sighted,updateFocus} from './focus.js'
import {vehicleInventory} from './vehicleInventory.js'
import {refuel} from './fuel.js'
import {repair,serviceTool} from './repair.js'
import {transferTrunk} from './trunk.js'

function interaction(s:State,p:Player,perform=false,predicted=false):string {
  if (p.motion==='plane') return 'Jump'
  if (p.motion==='fall'||canDeployEmergency(s,p)) return 'Deploy chute'
  if (canCutChute(s,p)) return 'Cut chute'
  if (p.motion==='drive') {
    const c=s.cars.find(v=>v.id===p.car)
    if(!c) return ''
    if(c.airborne&&c.kind==='glider')return exitPoint(s,p,c)?'Exit glider':'Exit blocked'
    if(c.airborne)return 'Land to exit'
    if(!c.flooded&&c.flip&&Math.abs(c.flip)<Math.PI)return 'Rolling'
    const cost=exitDamage(c)
    if(cost===undefined)return 'Slow down to exit'
    if(!exitPoint(s,p,c))return 'Exit blocked'
    return cost?'Exit vehicle (fall damage)':'Exit vehicle'
  }
  if (p.motion!=='ground' && p.motion!=='swim' || p.down || !p.alive) return ''
  const ally=rescueTarget(s,p)
  if (ally) {
    if (perform) task(p,'revive',4,ally.id)
    return 'Revive '+ally.name
  }
  if(p.motion==='swim'&&submerged(p))return ''
  const car=s.cars.find(c=>(p.motion!=='swim'||watercraft(c)) && c.hp>0 && !c.airborne && !c.flooded && Math.abs(c.speed)<=8 && distance(c,p)<3.4 && reachable(s,p,c,1)
    && s.players.filter(v=>v.alive && v.car===c.id && v.id!==p.id).length<vehicleSpec(c).seats)
  if (car) {
    if(car.flip){
      if(Math.abs(car.flip)<Math.PI)return 'Rolling'
      const upright={...car,flip:0,tiltTime:0}
      if(s.players.some(v=>v.car===car.id||v.alive&&touchesCar(upright,v))||obstructed(s,upright))return 'Recovery blocked'
      if(perform)Object.assign(car,upright)
      return 'Right vehicle'
    }
    const {seats,name}=vehicleSpec(car)
    if (perform || predicted) for(let k=0;k<seats;k++) if (ride(s,p,car,k)) break
    const occupied=s.players.filter(v=>v.alive&&v.car===car.id).length
    return 'Enter vehicle: '+name+' ('+occupied+'/'+seats+')'
  }
  if(p.motion==='swim')return ''
  const door=doorCandidates(world(mapId(s.config)),p.x,p.z)?.find(b=>!s.burntDoors?.[b.id] && distance(p,b)<DOOR_REACH &&
    reachable(s,p,{...b,z:b.z+Math.sign(p.z-b.z)*(b.d/2+.04)},1.2))
  if (door) {
    if (perform && (!s.doors[door.id] || (!s.cars.some(c=>overlapsCar(c,door)) &&
        !s.players.some(v=>v.alive && Math.abs(v.x-door.x)<door.w/2+.32 && Math.abs(v.z-door.z)<door.d/2+.32)))) {
      s.doors[door.id]=!s.doors[door.id]
      effect(s,'door',p.id,door)
    }
    return s.doors[door.id]?'Close door':'Open door'
  }
  if (s.config.mode==='training' && Math.abs(Math.abs(p.x)-3.4)<1.5 && Math.abs(p.z-20)<1.25 &&
      refillTraining(p,perform)) return 'Resupply'
  const loot=nearby(s,p)
  if (loot.length) {
    const source=loot[0].container
    if(source&&!p.bot)return source.startsWith('drop')?'Open airdrop':'Open cache'
    if(perform){
      if(p.bot){
        for(const l of loot)if(take(s,p,l))break
      }else{
        const [first,...alternates]=loot.filter(l=>!l.container&&!hasPendingPickup(p,l.id))
        if(first)queuePickup(s,p,{op:'take',id:first.id,pickup:'key'},loot,alternates.map(l=>l.id))
      }
    }
    const {name,group}=items[loot[0].item]
    return 'Take '+name+(group?' ('+group+')':'')
  }
  return ''
}
export const promptFor=(s:State,p:Player)=>interaction(s,p)

// The open range provides only the deficit, not bag stacks a player can
// drop or carry away. Use the match mode, not the map: duels stay finite.
export function rangeReserve(mode:State['config']['mode']|undefined,p:Player,id:string){
  return mode==='training'&&!p.bot&&guns[id].category!=='Utility'&&!!guns[id].ammo
}

function replenish(s:State,p:Player,target:string|undefined,count=Infinity){
  const w=p.slots[p.slot]
  if(!w||w.id!==target)return
  const ammo=guns[w.id].ammo
  const needed=Math.min(count,magSize(w)-w.ammo)
  if(needed<=0)return
  const carried=Math.min(needed,p.bag[ammo]||0)
  if(carried>0)consume(p,ammo,carried)
  w.ammo+=rangeReserve(s.config.mode,p,w.id)?needed:carried
}

function finish(s:State,p:Player,predicted:boolean) {
  const {kind,target,rounds}=p.task!
  p.task=null
  if (kind==='reload') {
    if(!rounds)replenish(s,p,target)
  } else if (target && (kind==='heal' || kind==='boost')) {
    const next=medicineOutcome(p,target)
    if(next?.kind===kind&&consume(p,target))p[next.stat]=next.value
  } else if (kind==='revive' && !predicted) {
    const ally=s.players.find(v=>v.id===target && canRevive(s,p,v))
    if (ally) {
      ally.down=false
      ally.hp=33
      ally.knockedBy=''
      p.revives++
      effect(s,'revive',p.id,ally,{target:ally.id})
    }
  }
}

function medicineChoices(p:Player,i:Input){
  return i.actions.includes('heal') ? p.hp<49?['aid','med','bandage']:['bandage','aid','med']
    : i.actions.includes('boost')?['drink','pain','stim']:[]
}

type MedicineId=(typeof MEDICINE_IDS)[number]
const isMedicine=(id:string):id is MedicineId=>MEDICINE_IDS.includes(id as MedicineId)
const medicineTask=(p:Player)=>p.task?.kind==='heal'||p.task?.kind==='boost'
const medicineCommand=(c:Input['commands'][number])=>c.trunk===undefined&&c.op==='use'&&isMedicine(c.id)
export function vehicleMedicinePending(p:Player,i:Input){
  return medicineTask(p)||i.actions.includes('heal')||i.actions.includes('boost')||i.commands.some(medicineCommand)
}

// The authoritative tick runs after all cars move: a rear passenger cannot
// finish a parked-only item on the very tick the driver pulls away.
export function tickVehicleMedicine(s:State,p:Player,car:Car,i:Input,dt:number,predicted=false){
  const interrupted=i.fire||i.actions.some(a=>a==='cancel'||a==='interact'||a==='holster'||/^slot[1-5]$/.test(a))
  if(medicineTask(p)){
    const current=p.task!
    if(interrupted||!p.alive||p.down||p.launched||!current.target||
       !vehicleMedicineAllowed(p,current.target,car,i.moveX)){
      p.task=null
      return
    }
    current.time=Math.max(0,current.time-dt)
    if(current.time<=.00001)finish(s,p,predicted)
    return
  }
  if(p.task||interrupted)return
  const choice=i.commands.find(medicineCommand)
  if(choice){
    if(!predicted)startUse(p,choice.id,car,i.moveX)
    return
  }
  for(const id of medicineChoices(p,i))startUse(p,id,car,i.moveX)
}

function applyCommands(s:State,p:Player,i:Input) {
  for(const c of i.commands){
    if(c.trunk!==undefined){transferTrunk(s,p,c);continue}
    // Inventory interactions may arrive while a previous command is still
    // switching slots. Attachments leave the switch/reload timer untouched.
    if(p.task){
      const key=c.op==='take'?s.loot.find(v=>v.id===c.id)?.item:c.id
      if(!key||items[key]?.kind!=='mod')continue
      if(p.task.kind!=='switch'&&p.task.kind!=='reload'&&c.op!=='detach'&&c.op!=='drop')continue
    }
    if(c.op==='take'&&c.pickup)queuePickup(s,p,c)
    else command(s,p,c)
  }
}

// A quick click between choosing an item and finishing the draw must survive
// the animation. The timer and sound start only once the item is in hand.
function bufferThrow(p:Player,i:Input){
  if(p.task?.kind!=='switch'||p.slot!==5)return
  if(i.actions.includes('cancel')){
    delete p.task.held
    delete p.task.armed
    return
  }
  if(i.fire&&!p.trigger)p.task.held=true
  if(i.actions.includes('reload'))p.task.armed=true
}

function startReload(s:State,p:Player,predicted:boolean){
  const w=p.slots[p.slot]
  if(!w||!guns[w.id].ammo||w.ammo>=magSize(w))return false
  const reserve=rangeReserve(s.config.mode,p,w.id)?Infinity:p.bag[guns[w.id].ammo]
  if(!reserve)return false
  p.burst=0
  const plan=reloadPlan(w,reserve)
  p.task={kind:'reload',time:plan.duration,target:w.id,empty:w.ammo===0,...plan}
  if(!predicted)effect(s,'reload',p.id,p,{item:w.id})
  return true
}

// A brief tap near the end of a draw used to disappear, even on its last
// tick. Keep it on this task only; another action supersedes the request.
function bufferReload(p:Player,i:Input){
  const t=p.task
  if(t?.kind!=='switch'||t.time>.15+1e-6)return
  const w=p.slots[p.slot]
  if(!w||p.slot>3||p.motion!=='ground'||p.sprint||i.fire||i.commands.length||
    i.actions.some(a=>a!=='reload')){
    delete t.queuedReload
  }else if(i.actions.includes('reload')){
    t.queuedReload={slot:p.slot,id:w.id}
  }
}

function actions(s:State,p:Player,i:Input,dt:number,predicted:boolean) {
  const a=i.actions
  if(!predicted&&p.task&&s.config.mode==='training'){
    const request=i.commands.find(c=>c.op==='practice')
    if(request&&practice(s,p,request.id,request.kit)&&request.id!=='supplies')return
  }
  let slot=-1
  for(let k=1;k<=5;k++) if (a.includes(('slot'+k) as Input['actions'][number])) slot=k
  if (a.includes('holster')){
    const last=p.holsteredSlot
    if(p.slot)slot=0
    else if(last&&(p.slots[last]||last===5&&p.bag[p.throwable]))slot=last
  }
  let choice=i.commands.find(c=>(c.op==='equip'||c.op==='use')&&throwables.includes(c.id)&&p.bag[c.id])?.id
  if(a.includes('cycle')){
    const index=throwables.indexOf(p.throwable)
    for(let k=p.slot===5?1:0;k<=throwables.length;k++){
      const id=throwables[(index+k)%throwables.length]
      if(p.bag[id]){choice=id;break}
    }
  }
  if(p.task?.kind==='meleeThrow'){
    // Slot changes and ordinary interactions may proceed after cancellation.
    // Never turn a cancelled primary hold into a swing on this same tick.
    if(slot!==-1||choice||i.commands.length||a.some(k=>k==='interact'||k==='heal'||k==='boost')){
      p.task=null
      i={...i,fire:false}
    }else{
      handleToolThrow(s,p,i,predicted)
      return
    }
  }
  if(p.slot===5&&a.includes('toss'))p.lowToss=!p.lowToss
  if(p.task?.kind==='cook'){
    const current=p.task
    if(current.armed)current.time=Math.max(0,current.time-dt)
    if(current.time<=.00001){
      current.time=0
      release(s,p,true,predicted)
      return
    }
    const equip=i.commands.find(c=>(c.op==='equip'||c.op==='use')&&Object.hasOwn(guns,c.id))
    if(equip){
      const index=equip.slot||p.slots.findIndex(w=>w?.id===equip.id)
      if(p.slots[index]?.id===equip.id)slot=index
    }
    const changeSlot=slot===0||slot>0&&!!p.slots[slot]
    if(a.includes('cancel')||changeSlot||choice&&choice!==p.throwable){
      if(!predicted&&p.throwable!=='fire'&&current.held&&!current.armed)effect(s,'pin_reset',p.id,p,{item:p.throwable})
      release(s,p,true,predicted)
      p.task=null
      if(changeSlot)setSlot(p,slot)
      else if(choice&&p.bag[choice])p.throwable=choice
      return
    }
    // Starting the clock before the first press is valid. Only a real
    // primary-button release sends the item out of the player's hand.
    prepareThrow(s,p,i.fire,a.includes('reload'),predicted)
    if(current.held&&!i.fire)release(s,p,false,predicted)
    return
  }
  if (p.task) {
    if(p.task.kind==='switch'&&!p.slot&&slot>0)setSlot(p,slot)
    const locked=p.task.kind==='land' || p.task.kind==='switch' || p.task.kind==='throw'
    const cancel=p.sprint || a.includes('cancel') || slot!==-1 || choice || i.fire ||
      (p.task.kind==='revive' && (i.moveX || i.moveZ || (p.motion==='swim' && i.dive) ||
        !s.players.some(v=>v.id===p.task?.target && canRevive(s,p,v))))
    if (!locked && cancel) p.task=null
    else {
      if(!predicted && p.motion!=='swim')applyCommands(s,p,i)
      bufferThrow(p,i)
      bufferReload(p,i)
      const action=p.task
      const previous=action.time
      action.time=Math.max(0,previous-dt)
      if(action.kind==='reload'&&action.rounds){
        // Count completed steps on a single clock so frame rounding cannot
        // add a delay per round or refund already inserted ammo on cancel.
        const interval=action.duration/action.rounds
        const completed=(t:number)=>Math.floor((action.duration-t+.00001)/interval)
        replenish(s,p,action.target,completed(action.time)-completed(previous))
      }
      if (action.time<=.00001){
        finish(s,p,predicted)
        if(action.kind==='switch'&&p.slot===5){
          prepareThrow(s,p,!!action.held,!!action.armed,predicted)
          if(action.held&&!i.fire)release(s,p,false,predicted)
        }else if(action.kind==='switch'&&action.queuedReload?.slot===p.slot&&
          action.queuedReload.id===p.slots[p.slot]?.id){
          startReload(s,p,predicted)
        }
      }
      return
    }
  }
  if (p.motion==='swim') {
    // A rescue press cannot also select or use an item in the same frame.
    if (a.includes('interact')) {
      p.burst=0
      p.aim='hip'
      if (!i.moveX && !i.moveZ || !rescueTarget(s,p)) interaction(s,p,!predicted,predicted)
      return
    }
    if (slot===3 && p.slot!==3 && hasSidearm(p)) {
      setSlot(p,3)
      return
    }
    if (!surfaceSidearm(p) || p.aim!=='ads' && (i.moveX || i.moveZ)) {
      p.burst=0
      return
    }
  }
  if (slot>=0) setSlot(p,slot)
  if(choice){p.throwable=choice;setSlot(p,5)}
  if (p.task) {
    bufferThrow(p,i)
    if(!predicted)applyCommands(s,p,i)
    return
  }
  if (predicted && a.includes('interact')) { interaction(s,p,false,true); return }
  if (!predicted) {
    applyCommands(s,p,i)
    if (p.task) return
    if (a.includes('interact')) { interaction(s,p,true); return }
    if (i.autoPickup && p.motion==='ground'&&!hasPendingPickup(p)&&p.pickupAt!==s.time)
      for (const l of nearbyForAutoPickup(s,p)) if (take(s,p,l,l.count,0,true)) break
  }
  if (p.task) { p.burst=0; return }
  if (a.includes('heal') || a.includes('boost')) {
    for(const id of medicineChoices(p,i)) startUse(p,id)
    return
  }
  if (p.slot===5) {
    if(!a.includes('cancel'))prepareThrow(s,p,i.fire&&!p.trigger,a.includes('reload'),predicted)
    return
  }
  if (p.sprint&&!jumpingUnarmed(p)) {
    if(canSprintFire(p))fire(s,p,i,predicted)
    else p.burst=0
    return
  }
  if(p.slot===0||p.slot===4){
    if(slot<0&&!a.includes('cancel')&&!i.commands.length){
      if(p.slot===4&&a.includes('readyThrow'))handleToolThrow(s,p,i,predicted)
      else fire(s,p,i,predicted)
    }
    return
  }
  const w=p.slots[p.slot]
  if (!w) return
  const g=guns[w.id]
  if (a.includes('mode')) {
    w.mode=g.modes[(g.modes.indexOf(w.mode)+1)%g.modes.length]
    p.burst=0
  }
  const range=zoomRange(w)
  if(range)p.zoom=clamp(p.zoom+Number(a.includes('zoomIn'))-Number(a.includes('zoomOut')),range.min,range.max)
  if (a.includes('reload') && startReload(s,p,predicted))return
  fire(s,p,i,predicted)
}

const gesturePose=(p:Player)=>p.motion==='ground'||jumpingUnarmed(p)&&p.melee?.airborne

export function control(s:State,p:Player,i:Input,dt:number,predicted=false) {
  if(!predicted&&travelTraining(s,p,i))return
  if(p.melee){
    if(p.melee.time<=dt+1e-7||!gesturePose(p)||p.down||p.launched||p.car)delete p.melee
    else p.melee={...p.melee,time:p.melee.time-dt}
  }
  if((p.slot===0||p.slot===4||serviceTool(p.slots[p.slot])||p.slots[p.slot]?.id==='orb')&&i.aim!=='hip')i={...i,aim:'hip'}
  if(p.wallPose)delete p.wallPose
  const held=p.slots[p.slot]
  const sniper=held&&needsCycle(held.id)
  const waiting=p.scopeHold
  if(p.scopeHold){
    if(sniper&&i.fire&&p.aim==='ads'&&!p.task&&!p.down&&!p.burn)i={...i,aim:'ads'}
    else {
      delete p.scopeHold
      if(sniper&&!predicted)effect(s,'cycle',p.id,p,{item:held.id})
    }
  }
  // The post-shot view waits for release. The remaining animation then uses
  // the same clock as firing and slot switches, including in prediction.
  if(!p.scopeHold){
    if(sniper&&p.cooldown>0&&i.aim==='ads')i={...i,aim:'hip'}
    if(!waiting)p.cooldown=p.cooldown>0?p.cooldown-dt:0
  }
  if(p.burn&&i.aim==='ads')i={...i,aim:'hip'}
  p.yaw=i.yaw
  p.pitch=clamp(i.pitch,-1.5,1.5)
  if(Math.abs(p.cooldown)<1e-9)p.cooldown=0
  for(const w of p.slots)if(w?.stowedCooldown){
    w.stowedCooldown-=dt
    if(w.stowedCooldown<=0)delete w.stowedCooldown
  }
  recover(p,p.slots[p.slot],dt)
  if(p.task?.kind==='meleeThrow'&&(p.motion!=='ground'||p.car||p.down||p.launched||!p.alive))p.task=null
  const previous=p.motion
  let vehicle
  if (p.motion==='drive') vehicle=drive(s,p,i,dt,predicted)
  else move(s,p,i,dt,predicted)
  if(isDuel(s.config))confineDuel(p)
  if(!predicted)updatePickups(s,p,i.actions.includes('cancel'))
  if(p.melee&&!gesturePose(p))delete p.melee
  if(p.task?.kind==='meleeThrow'&&p.motion!=='ground')p.task=null
  const previousFocus=p.focus
  updateFocus(p,i.focusKey??i.sprint,dt)
  if(portableAction(s,p,i,dt,predicted)){p.trigger=i.fire;return vehicle}
  if (p.motion==='swim') {
    if (p.task?.kind==='cook') release(s,p,true,predicted)
    // Keep the selected slot across a dive but never queue inputs for later.
    // Filter the authoritative command channel too, not just keyboard shortcuts.
    if (previous!=='swim' || !p.alive || p.down || p.launched || i.dive || submerged(p)) {
      p.task=null
      p.burst=0
    } else {
      const switching=p.task?.kind==='switch' && p.slot===3 && hasSidearm(p)
      const reloading=p.task?.kind==='reload' && surfaceSidearm(p) && !i.moveX && !i.moveZ
      if (!switching && !reloading && p.task?.kind!=='revive') p.task=null
      const allowed=i.actions.filter(a=>a==='interact'||a==='cancel'||a==='slot3'||a==='reload'||a==='mode')
      actions(s,p,{...i,actions:allowed,commands:[],autoPickup:false},dt,predicted)
      if (p.aim==='shoulder') p.aim='hip'
    }
  }
  if(repair(s,p,i,dt,predicted)||refuel(s,p,i,dt,predicted,vehicle)){
    p.trigger=i.fire
    return vehicle
  }
  if(!predicted&&vehicle&&i.commands.length)vehicleInventory(s,p,vehicle,i.commands)
  if(previous==='drive'&&vehicle&&p.seat&&!medicineTask(p)&&!vehicle.flip&&!vehicle.flooded&&!p.down&&p.alive){
    const allowed=rearSeatAllowed(vehicle,p)
    const passenger={...i,fire:allowed&&p.aim!=='hip'&&i.fire,actions:i.actions.filter(a=>
      !['interact','slot4','slot5','cycle','heal','boost','toss'].includes(a)&&(allowed||a!=='reload')),commands:[]}
    if(p.aim==='hip'||!allowed)p.burst=0
    actions(s,p,passenger,dt,predicted)
  }
  if(predicted&&vehicle&&vehicleMedicinePending(p,i))tickVehicleMedicine(s,p,vehicle,i,dt,true)
  if (!p.launched&&p.alive && !p.down && previous!=='drive' && previous!=='vault' && (p.motion==='ground' || p.motion==='air'))
    actions(s,p,i,dt,predicted)
  // The server advances a freshly boarded launch at the end of this same
  // tick. Replay just its movement, never the interact/seat edge a second time.
  if(predicted&&previous!=='drive'&&p.car&&!p.seat&&s.cars.some(c=>c.id===p.car&&(watercraft(c)||c.kind==='motorcycle'||c.kind==='glider'||c.kind==='bike'))){
    const local={...s,players:s.players.map(v=>v.id===p.id?p:v)}
    vehicle=drive(local,p,{...i,actions:[],seatRequest:undefined},dt,true)
  }
  // A wall, switch or new task can close the sight on this very tick.
  if(p.focus?.time&&!sighted(p)){
    p.focus=previousFocus
    updateFocus(p,i.focusKey??i.sprint,dt)
  }
  p.trigger=i.fire
  return vehicle
}

export function predict(s:State,p:Player,i:Input,dt:number) {
  if(s.phase!=='playing'||!p.alive)return
  // Match the authoritative vitals step before selecting a movement tier.
  p.air=remainingAir(p,dt)
  if(!p.down&&p.boost>0)p.boost=remainingBoost(p.boost,dt)
  return control(s,p,i,dt,true)
}
