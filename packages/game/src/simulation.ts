import {beginSandbox,isSandboxSession,removeSandboxPlayer,sandboxPlayer} from './sandbox.js'
import {tickSandboxFlight} from './sandboxFlight.js'
import {resetStride} from './sprintCarry.js'
import {tickTrainingTour} from './trainingTour.js'
import {newTires} from './tires.js'
import { MathUtils } from 'three'
import {duelPad} from './duelHall.js'
import { ARENA_CAPACITY, BR_CAPACITY, isDuel, duelObserver, isArena, neutral, mapId, type Config, type Input, type State, type Player, type Mode, type MatchKit, type StartingGear } from './types.js'
import {clear} from './collision.js'
import { ground, world } from './world.js'
import {spawnMotorcycles} from './motorcycle.js'
import {spawnGliders} from './glider.js'
import { fleet, vehicleTypes } from './vehicles.js'
import {settleRaftWrecks} from './raft.js'
import {spawnPortables,settlePortableVehicles} from './portableVehicles.js'
import {spawnBoats} from './motorboat.js'
import {spawnRepairKits,settleRepairs} from './repair.js'
import {initialFuel,spawnGasCans,settleRefueling} from './fuel.js'
import {aircraftAt,flightPlan} from './flight.js'
import {supplyIds,supplyOrder} from './supplyGear.js'
import { guns, items, isStarter, maxZoom, weapon, throwables, MEDICINE_IDS, MELEE_IDS, packCapacity } from './items.js'
import { defaultMods, loadout, spawnLoot, defaultKit, validKit, startingMedicines, primarySetup } from './inventory.js'
import {gearMax} from './balance.js'
import { remember, damage, ordnance, eliminatePlayer } from './combat.js'
import { botInput } from './ai.js'
import { control, tickVehicleMedicine, vehicleMedicinePending } from './controller.js'
import { settleVehicles,advanceLaunch,exitPoint } from './movement.js'
import { clamp, effect } from './events.js'
import { reviverFor } from './revive.js'
import { MAX_AIR, remainingAir } from './swim.js'
import {useBoostTime} from './boost.js'
import {terrainHeight} from './terrain.js'
import {updateTactics} from './tactics.js'

import {islandScale} from './islandScale.js'
import {zonePlan,zoneDamage} from './zone.js'
export {zonePlan} from './zone.js'

export const SCORE_LIMIT=30
export const pointsToWin=(config:Config)=>isDuel(config)?5:SCORE_LIMIT
export const timeLimit=(mode:Mode,map?:Config['brMap'])=>mode==='br'?islandScale(map).close:isArena(mode)?240:0
const aliases=['Vesper','Omen','Delta','Wisp','Atlas','Crux','Rook','Comet','Polaris','Fable','Sol','Mercury','Halo','Reef','Juno','Apex','Echo','Janus','Quartz','Mira','Aster','Zephyr','Nova','Arrow']
const primary=Object.keys(guns).filter(isStarter)
const catalog=Object.keys(guns).filter(id=>guns[id].mag&&guns[id].category!=='Utility'&&!guns[id].supplyOnly)

function freeSpawn(s:State,team:number,id:string){
  const layout=mapId(s.config)
  const old=s.players.find(p=>p.id===id)
  if(isDuel(s.config))return duelPad(team,old?.deaths??0)
  if(old&&s.phase==='countdown')return {x:old.x,z:old.z}
  // Seed each life independently. Prefer open ground clear of players,
  // persistent effects and the previous elimination site.
  let seed=s.config.seed^Math.imul(team+1,0x9e3779b1)^Math.imul(old?.deaths??0,0x85ebca6b)
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  let best=world(layout).spawns[team],score=-Infinity
  for(let i=0;i<80;i++){
    const x=(rand()-.5)*86,z=(rand()-.5)*74,y=ground(layout,x,z)
    if(!clear(s,x,y,z,2,1.4))continue
    const distance=(p:{x:number;z:number})=>Math.hypot(p.x-x,p.z-z)
    const gap=Math.min(22,...s.players.filter(p=>p.alive||p===old).map(distance))
    const danger=s.areas.some(a=>a.kind!=='smoke'&&distance(a)<(a.kind==='rift'?11:a.radius+2))
    const rating=gap+(danger?-50:0)
    if(rating>score){best={x,z};score=rating}
    if(score>=16)break
  }
  return best
}

export function arenaRanks(s:State){
  return s.players.slice().sort((a,b)=>Number(a.respawn===-1)-Number(b.respawn===-1)||
    b.kills-a.kills||a.deaths-b.deaths||b.damage-a.damage||a.team-b.team)
}

export function spawn(s:State,team:number,order:number,id:string,name:string,bot:boolean,kit:string,loadoutMods?:string[],gear?:StartingGear):Player {
  const {mode}=s.config
  const layout=mapId(s.config)
  const {spawns}=world(layout)
  const br=mode==='br', train=mode==='training'
  const base=mode==='ffa'?freeSpawn(s,team,id):spawns[train?(bot?order+1:0):team*5+order%5] || spawns[0]
  const pos=br?s.plane:{...base,y:ground(layout,base.x,base.z)}
  const mods=loadoutMods?.slice()??defaultMods(kit)
  const primaryWeapon=br?null:weapon(kit,mods)
  const second=gear&&primarySetup(gear.secondary)
  const secondary=second?weapon(second.id,second.mods??defaultMods(second.id)):train?weapon('surge',['scope']):null
  const emptyDrop=br&&bot
  const slots=[null,primaryWeapon,secondary,emptyDrop?null:weapon('bolt'),null,null]
  const slot=emptyDrop?0:br?3:1
  const pack=br?0:gear?.pack??(train?3:1)
  const bag:Record<string,number>=br&&!emptyDrop?{spark:24,bandage:2}:{}
  if(primaryWeapon){
    let room=packCapacity(pack)
    const add=(key:string,count:number)=>{
      const n=Math.min(count,Math.floor((room+.00001)/items[key].weight))
      if(n<=0)return
      bag[key]=(bag[key]??0)+n
      room-=n*items[key].weight
    }
    for(const key of throwables)add(key,gear?.throwables[key]??(train?3:1))
    // Player-selected supplies have already passed the shared capacity check.
    // Distribute automatic extras from the remainder, without changing bots.
    if(gear?.medicines)for(const key of MEDICINE_IDS)add(key,gear.medicines[key])
    const practiceItems=['grip','stock','heavy','suppressor','extended','compensator','holo','scope']
    // At the range keep space for swapping practice items. Give one refill
    // before the practice items and distribute further refills if they fit.
    const practiceKit=train&&gear
    if(practiceKit)room-=14
    for(let i=0;i<3;i++){
      for(const w of [primaryWeapon,secondary])if(w)add(guns[w.id].ammo,w.ammo)
      if(!i&&!gear){add('bandage',2);add('aid',1);add('drink',1)}
      if(!i&&practiceKit){
        add('spark',36)
        for(const key of practiceItems)add(key,1)
      }
    }
    if(!practiceKit)add('spark',36)
    if(train&&!gear)for(const key of ['med','pain','stim',...practiceItems])add(key,1)
  }
  const protection=(level=br?0:1)=>({level,hp:gearMax(level)})
  return {
    ...pos,id,name,team,bot,hp:100,boost:0,helmet:protection(gear?.helmet),armor:protection(gear?.armor),pack,
    alive:true,down:false,kills:0,deaths:0,damage:0,revives:0,respawn:0,protection:isArena(mode)?3:0,
    yaw:train?(bot?Math.PI:0):br?s.flight.yaw:isDuel(s.config)?(team?-Math.PI/2:Math.PI/2):mode==='ffa'?Math.atan2(-base.x,base.z):team===0?Math.PI/2:-Math.PI/2,pitch:0,vx:0,vy:0,vz:0,stance:'stand',sprint:false,
    motion:br?'plane':'ground',lean:0,aim:'hip',zoom:maxZoom(slots[slot]),task:null,car:'',seat:0,
    bag,slots,slot,throwable:throwables.find(key=>bag[key])??'frag',lowToss:false,loadout:kit,
    ...(gear?{startingGear:gear}:{}),...(loadoutMods?{loadoutMods}:{}),flash:0,recoil:0,cooldown:0,drift:0,chain:0,sinceShot:0
  }
}

type Human={id:string;name:string;team:number;kit?:MatchKit}
// The local lobby and private room authority explicitly select this factory.
// Never infer creative mode from a room's bot count or team size.
export function createSandboxGame(config:Config,human:Human|Human[]):State {
  const humans=Array.isArray(human)?human:[human]
  if(!humans.length||humans.length>4||new Set(humans.map(h=>h.id)).size!==humans.length)
    throw new Error('Sandbox needs 1–4 distinct players')
  const {difficulty,seed}=config
  const brMap=config.brMap==='sanhok'?'sanhok':'br'
  const teamSize=Array.isArray(human)?4:1
  const roster=humans.map(h=>({...h,team:0}))
  const state=createGame({mode:'br',brMap,difficulty,seed,bots:false,teamSize},roster)
  return beginSandbox(state)
}

export function createGame(config:Config,humans:Human[]):State {
  const {mode,bots,teamSize}=config
  const layout=mapId(config)
  const map=world(layout)
  const training=mode==='training', br=mode==='br'
  const flight=flightPlan(config.seed,br?config.brMap:undefined)
  const s:State={
    matchId:globalThis.crypto?.randomUUID?.() ?? MathUtils.generateUUID(),
    config,time:training?0:-3,remaining:timeLimit(mode,config.brMap),phase:training?'playing':'countdown',winner:null,
    players:[],scores:mode==='ffa'?Array(ARENA_CAPACITY).fill(0):[0,0],zone:{x:0,z:0,radius:map.radius},loot:[],cars:[],doors:{},
    projectiles:[],areas:[],events:[],flight,plane:aircraftAt(flight,0),markers:{},tactics:{}
  }
  let seed=config.seed
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const pick=(list:string[])=>list[Math.floor(rng()*list.length)]
  const teamCount=(n:number)=>s.players.filter(p=>p.team===n).length
  for (const h of humans){
    if(duelObserver(config,h.team))continue
    let team=h.team
    if(mode==='ffa'&&teamCount(team))team=s.scores.findIndex((_,n)=>!teamCount(n))
    const setup=validKit(h.kit)?h.kit:defaultKit()
    const first=primarySetup(setup.primary)!
    const {secondary,helmet,armor,pack}=setup
    const gear=br?undefined:{secondary,helmet,armor,pack,throwables:{...setup.throwables},medicines:startingMedicines(setup)}
    const player=spawn(s,team,teamCount(team),h.id,h.name,false,br?'pulse':first.id,br?undefined:first.mods,gear)
    // Only forward the supported values, regardless of room/kit source.
    player.appearance=h.kit?.appearance==='female'?'female':'male'
    s.players.push(player)
  }
  // Duels reuse the practice geometry, not the public stations or supplies.
  if (isDuel(config)) return s
  if (training || bots) {
    const size=training?map.spawns.length-1:br?teamSize:mode==='ffa'?1:5
    let count=0
    for (let team=training?1:0;team<(br?BR_CAPACITY/size:mode==='ffa'?ARENA_CAPACITY:2);team++) {
      for(let n=teamCount(team);n<size;n++) {
        const alias=aliases[count%aliases.length]
        const name=count<aliases.length?alias:alias+'-'+(1+Math.floor(count/aliases.length))
        // Drop bots start empty; don't let their count move the seeded loot stream.
        const bot=spawn(s,team,n,'bot'+count,name,true,br?'pulse':pick(primary))
        // Don't consume the gameplay RNG to choose an outfit.
        bot.appearance=(config.seed+count)%2===0?'female':'male'
        s.players.push(bot)
        count++
      }
    }
  }
  for (const [n,pos] of map.vehicles.entries()) {
    const kind=vehicleTypes[n%vehicleTypes.length]
    s.cars.push({...pos,kind,y:ground(layout,pos.x,pos.z),id:'car'+n,yaw:0,speed:0,hp:fleet[kind].hp,tires:newTires({kind}),fuel:initialFuel(config.seed,n)})
  }
  spawnBoats(s)
  spawnGliders(s)
  spawnMotorcycles(s)
  const pool=Object.keys(items).filter(id=>!['ammo','weapon','fuel','portable'].includes(items[id].kind))
  for(const [n,pos] of map.loot.entries()) {
    const point={...pos,y:ground(layout,pos.x,pos.z)}
    if (training) {
      for(let j=n;j<catalog.length;j+=map.loot.length){
        const id=catalog[j]
        spawnLoot(s,point,id)
        spawnLoot(s,point,guns[id].ammo,guns[id].mag*3)
      }
      for(let i=n;i<pool.length;i+=map.loot.length) spawnLoot(s,point,pool[i])
    } else {
      if (br && n%3!==1) {
        const id=n%12===2?pick(['bolt','nova']):pick(primary)
        spawnLoot(s,point,id)
        spawnLoot(s,point,guns[id].ammo,guns[id].mag*2)
      }
      spawnLoot(s,point,pick(pool))
      spawnLoot(s,point,pick(pool))
    }
  }
  // Append only after the normal roll so existing seeded drops and IDs stay intact.
  // Every six reachable BR anchors get three mods and one common medical item;
  // alternate healing and boost supplies without increasing rare consumables.
  if(br){
    const mods=pool.filter(id=>items[id].kind==='mod')
    const cycle=[
      ['bandage','aid'],mods,null,mods,null,mods,
      ['drink','pain'],mods,null,mods,null,mods
    ]
    const offset=Math.floor(rng()*cycle.length)
    for(const [n,pos] of map.loot.entries()){
      const extra=cycle[(n+offset)%cycle.length]
      if(extra)spawnLoot(s,{...pos,y:ground(layout,pos.x,pos.z)},pick(extra))
    }
  }
  // Append tools after all seeded loot so older item IDs and rolls stay stable.
  // Practice locations use the front racks, just outside the spawn pad.
  const anchors=training?map.loot.filter(pos=>Math.abs(pos.x)===3.4&&pos.z>18):map.loot
  const count=br?18:MELEE_IDS.length
  for(let n=0;n<count&&anchors.length;n++){
    const pos=anchors[Math.floor(n*anchors.length/count)]
    const id=MELEE_IDS[n%MELEE_IDS.length]
    spawnLoot(s,{...pos,y:ground(layout,pos.x,pos.z)},id)
  }
  // Dedicated supplies come in pairs after the normal rolls. In practice
  // the last front-rack anchor has no melee prop; BR varies by match.
  if(training||br){
    const pairs=training?1:6
    for(let n=0;n<pairs&&anchors.length;n++){
      const pos=training?anchors[anchors.length-1]:anchors[Math.floor((n+rng())*anchors.length/pairs)]
      const point={...pos,y:ground(layout,pos.x,pos.z)}
      spawnLoot(s,point,'mist')
      spawnLoot(s,point,'mistPod',training||rng()<.5?3:2)
    }
  }
  spawnGasCans(s)
  spawnRepairKits(s)
  // Independent field charges; don't add a consumable to the unlimited practice catalog.
  if(training)for(const x of [-3.4,3.4])spawnLoot(s,{x,y:ground(layout,x,21.7),z:21.7},'orb')
  spawnPortables(s)
  // Append rather than inserting into the regular catalog: keep seeded
  // spawns, previously occupied racks and other pickup IDs unchanged.
  if(training)for(const [i,id] of supplyIds.entries()){
    const pos=anchors[i],point={...pos,y:ground(layout,pos.x,pos.z)}
    const g=guns[id]
    spawnLoot(s,point,id)
    if(g.ammo)spawnLoot(s,point,g.ammo,g.mag*3)
  }
  return s
}

// Keep the original bearing when playable. Otherwise sweep the ring in
// jumps of 5/16 turn (a full permutation), without consuming the match RNG.
function dropPoint(s:State,mark:number){
  const distance=s.zone.radius*.42
  for(let i=0;i<16;i++){
    const angle=s.config.seed+mark+i*5*Math.PI/8
    const x=s.zone.x+Math.sin(angle)*distance,z=s.zone.z+Math.cos(angle)*distance
    const y=terrainHeight(s,x,z)
    if(y<1||!clear(s,x,y,z,100-y,.85))continue
    if(Math.abs(terrainHeight(s,x-1,z)-y)>.6||Math.abs(terrainHeight(s,x+1,z)-y)>.6||
       Math.abs(terrainHeight(s,x,z-1)-y)>.6||Math.abs(terrainHeight(s,x,z+1)-y)>.6)continue
    return {x,z,y:100}
  }
  // The final street is always dry and inside every announced circle.
  const {x,z}=zonePlan(s.config.seed,islandScale(s.config.brMap).close,s.config.brMap).current
  return {x,z,y:100}
}

function island(s:State,dt:number) {
  const elapsed=s.time
  if(elapsed<s.flight.duration+1)s.plane=aircraftAt(s.flight,elapsed)
  const plan=zonePlan(s.config.seed,elapsed,s.config.brMap)
  s.zone=plan.current
  const {drops}=islandScale(s.config.brMap)
  for(const mark of drops) if (elapsed>=mark && elapsed-dt<mark) {
    const point=dropPoint(s,mark)
    const id='drop'+mark
    const prize=supplyOrder(s.config.seed)[drops.indexOf(mark)]
    for(const item of [prize,'scope','helmet3','armor3','med'])spawnLoot(s,point,item,1,id)
    const g=guns[prize]
    // Sealed rewards have their entire allowance inside the item.
    if(g.ammo)spawnLoot(s,point,g.ammo,g.mag*2,id)
    if(mark===drops[(s.config.seed>>>0)%drops.length])spawnLoot(s,point,'orb',1,id)
    effect(s,'drop','',point,{target:id})
  }
  for (const l of s.loot) if (l.container?.startsWith('drop')) l.y=Math.max(terrainHeight(s,l.x,l.z),l.y-6*dt)
  return plan.dps
}

function checkEnd(s:State) {
  const {mode}=s.config
  if(mode==='ffa'){
    const ranked=arenaRanks(s)
    const [first,second]=ranked
    if(s.remaining>0&&first.kills<pointsToWin(s.config))return
    s.winner=second&&first.kills===second.kills&&first.deaths===second.deaths&&first.damage===second.damage?null:first.team
    s.endReason=first.kills>=pointsToWin(s.config)?'score':'time'
    ranked.forEach((p,i)=>p.placement=i+1)
  }else if (mode==='tdm') {
    const [a,b]=s.scores
    if (s.remaining>0 && Math.max(a,b)<SCORE_LIMIT) return
    s.winner=a===b?null:a>b?0:1
    s.endReason=Math.max(a,b)>=SCORE_LIMIT?'score':'time'
  } else if (mode==='br') {
    const teams=new Set(s.players.filter(p=>p.alive && !p.down).map(p=>p.team))
    if (teams.size>1) return
    s.winner=teams.values().next().value ?? null
    s.endReason='survival'
    for(const p of s.players) if(p.team===s.winner) p.placement=1
  } else return
  s.phase='over'
}

// Called on explicit leave or expired reconnect grace, never on a transient disconnect.
export function forfeit(s:State,p:Player) {
  if(s.phase==='over'||p.respawn===-1) return
  if(isSandboxSession(s)){
    if(sandboxPlayer(s,p.id)===p)removeSandboxPlayer(s,p.id)
    return
  }
  eliminatePlayer(s,p,p.knockedBy || '','forfeit')
  p.respawn=-1
  updateTactics(s,{})
  if(isArena(s.config.mode)) {
    const teams=new Set(s.players.filter(v=>v.respawn!==-1).map(v=>v.team))
    if(teams.size<=1) {
      s.winner=teams.values().next().value ?? null
      s.endReason='forfeit'
      if(s.config.mode==='ffa')arenaRanks(s).forEach((v,i)=>v.placement=i+1)
      s.phase='over'
    }
  } else if(s.config.mode==='br') checkEnd(s)
}

function vitals(s:State,p:Player,dt:number,blueDps:number) {
  p.protection=Math.max(0,p.protection-dt)
  p.flash=Math.max(0,p.flash-dt)
  if(p.ringing)p.ringing=Math.max(0,p.ringing-dt)
  if(p.shock)p.shock=Math.max(0,p.shock-dt)
  if (p.down) {
    // Stabilization freezes passive bleed only; environmental damage still applies.
    if (!reviverFor(s,p)) damage(s,p,dt*2.7,'','bleed')
  } else if (p.boost>0) {
    const bonus=useBoostTime(p.boost,dt)
    p.boost=bonus.remaining
    p.hp=Math.min(100,p.hp+bonus.recovered)
  }
  if (blueDps>0 && Math.hypot(p.x-s.zone.x,p.z-s.zone.z)>=s.zone.radius) {
    const prior=p.zoneExposure??0
    p.zoneExposure=prior+dt
    damage(s,p,zoneDamage(blueDps,prior,dt),'','zone')
  } else if(p.zoneExposure!==undefined) delete p.zoneExposure
  p.air=remainingAir(p,dt)
  if (!p.air) {
    // Damage can detach a knocked occupant. Put them beside the hull, not
    // inside it, without refilling the reserve or lifting them to a bridge.
    const car=p.car&&p.hp<=dt*16?s.cars.find(c=>c.id===p.car):undefined
    const exit=car&&exitPoint(s,p,car)
    damage(s,p,dt*16,'','water')
    if(p.alive&&p.down&&car&&!p.car){
      if(exit)Object.assign(p,exit)
      p.motion=terrainHeight(s,p.x,p.z)<-1.25?'swim':'ground'
      p.seat=0
      p.aim='hip'
      p.vx=p.vy=p.vz=0
    }
  }
}

function respawn(s:State,p:Player) {
  const peers=s.players.filter(v=>v.team===p.team)
  const index=peers.indexOf(p)
  const fresh=spawn(s,p.team,index,p.id,p.name,p.bot,p.loadout,p.loadoutMods,p.startingGear)
  const {kills,damage,deaths,revives}=p
  delete p.eliminatedAt
  delete p.eliminatedBy
  delete p.holsteredSlot
  delete p.melee
  delete p.nextPunch
  delete p.scopeHold
  delete p.impactCar
  delete p.launched
  delete p.jumping
  delete p.emergencyChute
  delete p.chuteReleased
  delete p.deploy
  delete p.wing
  resetStride(p)
  delete p.stanceTransition
  delete p.pickupAt
  delete p.burn
  delete p.burnOwner
  delete p.ringing
  delete p.shock
  delete p.focus
  Object.assign(p,fresh,{kills,damage,deaths,revives,trigger:false,burst:0,air:MAX_AIR})
}

export function step(s:State,inputs:Record<string,Input>,dt:number) {
  if (s.phase==='over') return
  s.time+=dt
  if (s.phase==='countdown') {
    if (isArena(s.config.mode)) for(const p of s.players) {
      for(const c of inputs[p.id]?.commands || []) if (c.op==='loadout'&&loadout(p,c.id))respawn(s,p)
    }
    if (s.time<-.00001) {updateTactics(s,inputs);return}
    s.time=0
    s.phase='playing'
  }
  const { mode }=s.config
  const sandbox=isSandboxSession(s)
  s.remaining=sandbox?0:Math.max(0,timeLimit(mode,s.config.brMap)-s.time)
  const blueDps=mode==='br'&&!sandbox?island(s,dt):0
  remember(s)
  const trainingTeam=mode==='training'?s.players.filter(p=>p.team===1):[]
  const vehicleMedicines:Parameters<typeof tickVehicleMedicine>[]=[]
  for(const p of s.players) {
    const input=inputs[p.id]
    if (input && isArena(mode)) for(const c of input.commands) if (c.op==='loadout') loadout(p,c.id)
    if (!p.alive) {
      if(p.launched)advanceLaunch(s,p,dt)
      if (p.respawn>0 && (p.respawn-=dt)<=0) respawn(s,p)
      continue
    }
    vitals(s,p,dt,blueDps)
    if (!p.alive) continue
    if (mode==='training' && p.bot) {
      if(p.launched){advanceLaunch(s,p,dt);continue}
      const n=trainingTeam.indexOf(p), anchor=n<0?undefined:world('training').spawns[n+1]
      const phase=s.time+n
      if(n<5){
        // Keep the legacy close-range stations and the fixed first dummy.
        p.vx=n<=0?0:Math.cos(phase)*1.3
        p.x+=p.vx*dt
      }else if(anchor){
        // Deterministic long lanes: a respawn cannot cause lateral drift.
        const span=n%2===0?2.5:0
        p.x=anchor.x+Math.sin(phase)*span
        p.vx=Math.cos(phase)*span
      }
      continue
    }
    const i=p.bot?botInput(s,p,dt):input || {...neutral(),yaw:p.yaw,pitch:p.pitch}
    if(sandbox&&!p.bot&&tickSandboxFlight(s,p,i,dt))continue
    const car=control(s,p,i,dt)
    if(car&&vehicleMedicinePending(p,i))vehicleMedicines.push([s,p,car,i,dt])
  }
  settleVehicles(s,inputs,dt)
  if(mode==='training')for(const p of s.players)if(p.trainingTour)tickTrainingTour(s,p,dt)
  for(const use of vehicleMedicines)tickVehicleMedicine(...use)
  ordnance(s,dt)
  settleRaftWrecks(s,dt,exitPoint)
  settleRefueling(s)
  settlePortableVehicles(s)
  settleRepairs(s)
  updateTactics(s,inputs)
  for(const c of s.cars)if(c.hp<=0&&c.trunk)delete c.trunk
  if (s.events.length>96) s.events.splice(0,s.events.length-96)
  if(!sandbox)checkEnd(s)
}
