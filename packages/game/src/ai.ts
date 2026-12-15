import PF from 'pathfinding'
import {islandScale} from './islandScale.js'
import {findCover,type CoverPlan} from './botCover.js'
import {botSkill,botSkillBase,type BotSkill} from './botSkill.js'
import {aircraftAt, closestPass, landingHeight} from './flight.js'
import { isArena, mapId, neutral, type Input, type Player, type Point, type State, type Vec, type Loot } from './types.js'
import { clamp, distance, point } from './events.js'
import { guns, items, magSize, type Family } from './items.js'
import { canSee, eye, height, reachable, solids, trace } from './collision.js'
import { architecture, ground, inletBridge, erangelBridges, sanhokBridges, roadHeight, world, type Building } from './world.js'

const horizontal = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.z-b.z)
const direction = (a: Point, b: Point) => Math.atan2(b.x-a.x, a.z-b.z)
const delta = (a: number, b: number) => Math.atan2(Math.sin(b-a), Math.cos(b-a))
const jitter = (v: number) => (Math.random()*2-1)*v
const finder = new PF.AStarFinder({ diagonalMovement: PF.DiagonalMovement.OnlyWhenNoObstacles })
type Goal = Point & { y?:number }
type Waypoint = Point & { stair?:boolean }

class Memory {
  constructor(readonly skill:Readonly<BotSkill>){}
  scan = 0
  route: Waypoint[] = []
  planned?: Goal
  replan = 0
  checkStuck = 0
  lastPosition?: Point
  stuck = 0
  enemy = ''
  challenger = ''
  occluded = false
  readyAt = 0
  focus?: Vec
  pauseUntil = 0
  burstLimit = 4
  drawUntil = 0
  alertUntil = 0
  clue?: Goal
  lastSound = 0
  lastSeen = -Infinity
  report?: Vec
  regroup = false
  cover?: CoverPlan
  nextCover = 0
  throwAt?: Point
  throwUntil = 0
  nextThrow = 0
  interactAt = 0
  investigate?: Goal
  lootGoal?: string
  lootIndex = -1
  bypass?: {id:string;until:number}
  wanderUntil = 0
  offset = Math.random() * 8
  driftX = 0
  driftY = 0
  hp = 100
  deaths = 0
}
const memories = new WeakMap<Player, Memory>()

// Only the sandbox authority calls this for a newly created NPC. Keep
// its difficulty in the same per-actor memory as ordinary bots, not in a
// shared config, serializable player field or input command.
export function initializeSandboxBot(s:State,p:Player,difficulty:State['config']['difficulty']){
  memories.set(p,new Memory(botSkill(difficulty,s.config.seed,p.id)))
}

// Decks, eaves and upstairs furniture cannot obstruct a route on the ground.
function flatRoute(s: State, p: Point, goal: Point, floor?:number): Point[] {
  const r = 22
  const grid = new PF.Grid(2*r+1,2*r+1)
  const left = Math.round(p.x)-r, top = Math.round(p.z)-r
  function block(x: number, z: number, w: number, d: number) {
    const x0 = Math.max(0, Math.ceil(x-left-w/2-.42))
    const z0 = Math.max(0, Math.ceil(z-top-d/2-.42))
    for (let a=x0; a<=Math.min(2*r, x-left+w/2+.42); a++) {
      for (let b=z0; b<=Math.min(2*r, z-top+d/2+.42); b++) grid.setWalkableAt(a,b,false)
    }
  }
  for (const b of solids(s,p.x,p.z,r+1)) {
    if (b.kind === 'door' || b.kind === 'roof' || b.kind === 'fence' || b.kind === 'deck') continue
    const y=floor ?? roadHeight(mapId(s.config),b.x,b.z)
    if (b.y>=y+1.82 || b.y+b.h<=y+.3) continue
    block(b.x,b.z,b.w,b.d)
  }
  for (const c of s.cars) block(c.x,c.z,4,4)
  const f = Math.min(1, (r-2)/Math.max(1,horizontal(goal,p)))
  const gx = Math.round(p.x+(goal.x-p.x)*f)-left
  const gz = Math.round(p.z+(goal.z-p.z)*f)-top
  grid.setWalkableAt(r,r,true)
  for (let radius=0; radius<=4; radius++) {
    for (let x=gx-radius; x<=gx+radius; x++) for (let z=gz-radius; z<=gz+radius; z++) {
      if (!grid.isWalkableAt(x,z) || (Math.abs(x-gx)!==radius && Math.abs(z-gz)!==radius)) continue
      const path = finder.findPath(r,r,x,z,grid)
      if (!path.length) return []
      return PF.Util.compressPath(path).slice(1).map(([i,j]) => ({x:left+i,z:top+j}))
    }
  }
  return []
}

function buildingAt(s:State,p:Point) {
  return architecture(mapId(s.config)).find(b=>b.levels>1 &&
    Math.abs(p.x-b.x)<b.w/2 && Math.abs(p.z-b.z)<b.d/2)
}

function level(b:Building|undefined,p:Goal) {
  if (!b || p.y===undefined || p.y>=b.y+b.h*b.levels) return 0
  return clamp(Math.round((p.y-b.y)/b.h),0,b.levels-1)
}

// Stair flights are narrow graph edges between floors. Follow the treads
// straight across before turning onto the landing, in either direction.
function stairs(b:Building,from:number,to:number): Waypoint[] {
  const first=b.parts.find(v=>v.kind==='step')!
  const lane=(side:number,offset:number)=>({
    x:b.x+side*(b.x-first.x+first.w/2+.88),z:first.z+offset*b.front,stair:true
  })
  const side=from<to ? -1 : 1
  const path:Waypoint[]=[]
  for(let n=0;n<Math.abs(to-from);n++) {
    path.push(lane(side,1.8),lane(side,0),lane(-side,0),lane(-side,1.8))
  }
  return path
}

function route(s:State,p:Player,goal:Goal): Waypoint[] {
  const a=buildingAt(s,p), b=buildingAt(s,goal)
  const src=level(a,p), dest=level(b,goal)
  if (a && a===b && src!==dest) return [...stairs(a,src,dest),a]
  if (a && a===b && src) return flatRoute(s,p,goal,a.y+src*a.h)
  if (a && src) return [...stairs(a,src,0),a]
  if (b && dest && horizontal(p,b)<17) return [...flatRoute(s,p,b),b,...stairs(b,0,dest),b]
  if (mapId(s.config)==='foundry') {
    const boxes=world('foundry').boxes
    const deck=boxes.find(v=>v.kind==='gantry')!
    const ramp=boxes.find(v=>v.kind==='stair' && v.h<.35 && v.x*p.x>=0)!
    const foot={x:ramp.x+Math.sign(ramp.x),z:ramp.z}
    const atop=p.y>ramp.y+.1 && Math.abs(p.x)<Math.abs(foot.x) && Math.abs(p.z)<deck.d/2
    if (goal.y!==undefined && Math.abs(goal.y-deck.y-deck.h)<.25 &&
        Math.abs(goal.x-deck.x)<deck.w/2 && Math.abs(goal.z-deck.z)<deck.d/2) {
      // The deck and the lane beneath it share grid cells. Get onto the
      // stairs from the flat approach before routing across the top.
      if (atop) return [goal]
      const path=flatRoute(s,p,foot)
      if (horizontal(p,foot)<18) return [...path,foot,{...goal,stair:true}]
      return path
    }
    if (atop) return [{...foot,stair:true}]
  }
  return flatRoute(s,p,goal)
}

// The inlet is longer than the local pathfinder's horizon. Route via its
// banks, but leave lane choice and obstacles to the normal occupancy grid.
function bridgeWaypoint(p: Pick<Player,'x'|'z'|'y'|'motion'>,goal: Goal,b:Vec & {length:number;width:number}): Goal {
  const dx=p.x-b.x, dz=Math.abs(p.z-b.z)
  const half=b.length/2, clearance=b.width/2-1
  const onDeck=Math.abs(dx)<=half && dz<b.width/2 && p.y>=b.y-.4
  const goalOnDeck=Math.abs(goal.x-b.x)<=half && Math.abs(goal.z-b.z)<clearance &&
    (goal.y===undefined || goal.y>=b.y-.4)
  if (onDeck && goalOnDeck) return goal
  const dir=goalOnDeck ? -Math.sign(dx) : Math.sign(goal.x-b.x)
  const lane=b.z+dir*1.4
  const exit={x:b.x+dir*(half+4),z:lane,y:b.y}
  if (onDeck) return exit
  if (!dir || p.motion==='swim' || dx*dir>=0 || Math.abs(dx)<half-7) return goal
  if (!goalOnDeck && Math.abs(goal.x-b.x)<half-7) return goal
  const entry={x:b.x-dir*(half+4),z:lane,y:b.y}
  if (!goalOnDeck) {
    const detour=horizontal(p,entry)+horizontal(entry,exit)+horizontal(exit,goal)-horizontal(p,goal)
    if (detour>54) return goal
  }
  if (dz<=clearance && Math.abs(dx)<=half+9) return goalOnDeck ? goal : exit
  return entry
}

function northSouthWaypoint(p: Player,goal: Goal,b:Vec & {length:number;width:number}): Goal {
  if(Math.abs(p.x-b.x)>80 || Math.abs(p.z-b.z)>100)return goal
  const target={x:goal.z,z:goal.x,y:goal.y}
  const crossing=bridgeWaypoint({x:p.z,z:p.x,y:p.y,motion:p.motion},target,{...b,x:b.z,z:b.x})
  return crossing===target?goal:{x:crossing.z,z:crossing.x,y:crossing.y}
}

function move(s: State, p: Player, m: Memory, goal: Goal, i: Input, dt: number, watch=false) {
  const layout=mapId(s.config)
  if(layout==='br'){
    // North-south decks use the same local bank planner with axes swapped.
    // Test them before the inlet so an agent already on a deck stays on it.
    let redirected=false
    for(const b of erangelBridges){
      const crossing=northSouthWaypoint(p,goal,b)
      if(crossing!==goal){
        goal=crossing
        redirected=true
        break
      }
    }
    if(!redirected)goal=bridgeWaypoint(p,goal,inletBridge)
  }
  else if(layout==='sanhok'){
    for(const span of sanhokBridges){
      const crossing=span.axis==='z'?northSouthWaypoint(p,goal,span):bridgeWaypoint(p,goal,span)
      if(crossing!==goal){goal=crossing;break}
    }
  }
  if (horizontal(p,goal)<.6 && !m.route[0]?.stair &&
      (goal.y===undefined || Math.abs(p.y-goal.y)<1.6)) return
  if (s.time>=m.checkStuck) {
    m.stuck = m.lastPosition && horizontal(p,m.lastPosition)<.35 ? m.stuck+1 : 0
    m.lastPosition = point(p)
    m.checkStuck = s.time+.65
    if(m.stuck) m.replan=0
    else if(m.route[0]?.stair)m.replan=s.time+2
  }
  if (!m.planned || s.time>=m.replan || (!m.route[0]?.stair && (horizontal(m.planned,goal)>3 ||
      Math.abs((goal.y??p.y)-(m.planned.y??p.y))>2))) {
    m.route = route(s,p,goal)
    m.planned = { x:goal.x, z:goal.z, y:goal.y }
    m.replan = s.time + (m.route.some(p=>p.stair) ? 12 : m.stuck ? .9 : 2.4+jitter(.3))
  }
  const hadRoute=m.route.length>0
  while (m.route[0] && horizontal(p,m.route[0])<(m.route[0].stair ? .17 : .42)) m.route.shift()
  if (hadRoute && !m.route.length && horizontal(p,goal)>2) m.replan=0
  const next = m.route[0] ?? goal
  const heading = direction(p,next)
  let walk = heading
  if (m.stuck>=2) {
    walk += Math.sin(4*s.time+m.offset)*1.9
    m.wanderUntil = Math.min(m.wanderUntil,s.time+.15)
  }
  if (!watch) {
    const turn = dt * m.skill.turn
    i.yaw += clamp(delta(i.yaw,heading),-turn,turn)
    i.pitch *= Math.exp(-dt*7)
  }
  i.moveX = Math.sin(walk-i.yaw)
  i.moveZ = Math.cos(walk-i.yaw)
  i.sprint = !watch && !m.route[0]?.stair && i.moveZ>.7 && !p.task && !i.actions.includes('reload')
  const x = p.x+Math.sin(walk)*.95, z = p.z-Math.cos(walk)*.95
  const gate = solids(s,x,z,.64).find(b => b.y<p.y+1 && b.y+b.h>p.y+.34 &&
    (b.kind==='door' || b.kind==='sill' || b.kind==='fence'))
  if (gate?.kind==='door' && m.interactAt<=s.time) {
    i.actions.push('interact')
    m.interactAt=s.time+.4
  } else if (gate || m.stuck>0) i.actions.push('vault')
}

// Cover uses sampled contact memory only. Losing sight still clears enemy
// and requires the normal scan and reaction delay on reappearance.
function useCover(s:State,p:Player,m:Memory,i:Input){
  const plan=m.cover!
  if(plan.viaPeek&&horizontal(p,plan.peek)<.22)plan.viaPeek=false
  if(!plan.viaPeek&&!plan.restUntil&&horizontal(p,plan.hide)<.22){
    plan.restUntil=s.time+.62
    plan.until=plan.restUntil+horizontal(plan.hide,plan.peek)+2
    m.nextCover=plan.until+.85
  }
  const rest=plan.restUntil!==undefined&&(s.time<plan.restUntil||p.task?.kind==='reload')
  const goal=plan.viaPeek||(plan.restUntil!==undefined&&!rest)?plan.peek:plan.hide
  const d=horizontal(p,goal)
  if(d>.16){
    const walk=direction(p,goal)-i.yaw
    const amount=Math.min(1,d*2.5)
    i.moveX=Math.sin(walk)*amount
    i.moveZ=Math.cos(walk)*amount
  }
  i.crouch=rest
}

function visible(s:State,p:Player,v:Player,vision:number,d=distance(p,v)) {
  const range=vision*(isArena(s.config.mode) ? .42 : 1)
  return v.alive && v.motion!=='plane' && d<=range &&
    Math.abs(delta(p.yaw,direction(p,v)))<=1.26 && canSee(s,p,v)
}

function listen(s:State,p:Player,m:Memory) {
  const cursor=m.lastSound
  m.lastSound=s.events.at(-1)?.id ?? cursor
  for (let j=s.events.length-1;j>=0;j--) {
    const e=s.events[j]
    if (e.id<=cursor || s.time-e.time>.23) break
    const reach=e.kind==='shot' ? (isArena(s.config.mode)?41:85)*(e.value??1) :
      e.kind==='door' || e.kind==='land' ? 14 : 0
    const d=distance(e,p)
    if (!reach || d>reach || s.players.some(v=>v.id===e.owner && v.team===p.team)) continue
    if (d>reach*.52 && !reachable(s,p,e)) continue
    const error=Math.min(6,1.5+d*.08)
    return {x:e.x+jitter(error),z:e.z+jitter(error)}
  }
  for (const v of s.players) {
    if (!v.alive || v.team===p.team || v.motion!=='ground') continue
    const speed=Math.hypot(v.vx,v.vz)
    if (speed<2.2 || distance(v,p)>speed*1.6) continue
    return {x:v.x+jitter(1.6),z:v.z+jitter(1.6)}
  }
}

function observe(s: State, p: Player, m: Memory) {
  const level=m.skill
  const hit = p.hp<m.hp
  m.hp = p.hp
  m.scan = s.time+.14+jitter(.04)
  let incumbent: Player | undefined, incumbentDistance=Infinity
  let challenger: Player | undefined, best=Infinity, challengerDistance=Infinity
  let previousAlive=false
  for (const v of s.players) {
    if (v.team===p.team || !v.alive || v.motion==='plane') continue
    const current=m.enemy===v.id
    if(current)previousAlive=true
    if(Math.abs(v.x-p.x)>level.vision || Math.abs(v.z-p.z)>level.vision)continue
    const d=distance(p,v), cost=d+(v.down?50:0)
    if ((!current&&cost>=best)||!visible(s,p,v,level.vision,d)) continue
    if(current){
      incumbent=v
      incumbentDistance=d
    }else{
      // An unfamiliar contact near the edge may go unnoticed for one scan.
      const edge=Math.abs(delta(p.yaw,direction(p,v)))/1.26
      if(Math.random()<level.lapse*(.5+edge))continue
      challenger=v
      challengerDistance=d
      best=cost
    }
  }
  let target=incumbent
  let pending=''
  if(challenger){
    const urgent=!challenger.down&&(!incumbent||challengerDistance+4<incumbentDistance)&&challengerDistance<=8
    const activeThreat=incumbent?.down&&!challenger.down
    const credible=incumbent&&(!challenger.down||incumbent.down)&&
      challengerDistance+clamp(incumbentDistance*.28,5,12)<incumbentDistance
    if(urgent||activeThreat||(!incumbent&&(!previousAlive||s.time-m.lastSeen>=.27))||
       (credible&&m.challenger===challenger.id))target=challenger
    else if(credible)pending=challenger.id
  }
  m.challenger=pending
  if (target) {
    if (m.enemy!==target.id||m.occluded) m.readyAt=s.time+level.reaction*(1+jitter(.25))
    m.occluded=false
    m.enemy=target.id
    m.clue=m.report=point(target)
    m.lastSeen=s.time
    m.alertUntil=s.time+4
    // Hold one observed pose and one tracking error between scans. The live
    // visibility check below still stops the bot as soon as sight is lost.
    const from=eye(p),focus=eye(target)
    const center={...focus,y:focus.y-height(target)*.2}
    m.focus=trace(s,from,center)<distance(from,center)-.001?focus:center
    const close=clamp((16-distance(from,focus))/10,0,1)
    const error=level.error*(1+1.6*close)*(Math.random()<level.lapse?2.8:1)
    m.driftX=jitter(error)
    m.driftY=jitter(error*.72)
    if(hit&&!m.cover)m.nextCover=Math.min(m.nextCover,s.time+.25)
    return target
  }
  if(previousAlive&&s.time-m.lastSeen<.27){
    m.occluded=true
    return
  }
  m.enemy=''
  m.occluded=false
  if (m.alertUntil<s.time) m.clue=undefined
  if(s.time-m.lastSeen<.6) return
  const sound=listen(s,p,m)
  if (sound) {
    m.clue=sound
    m.alertUntil=s.time+3.2
    return
  }
  // A teammate can share a short-lived location hint, never a live target.
  if (!m.clue) for (const ally of s.players) {
    if (ally===p || ally.team!==p.team || !ally.alive || ally.down || distance(p,ally)>28) continue
    const report=memories.get(ally)
    if (!report?.report || s.time-report.lastSeen>1.25 || s.time<report.readyAt) continue
    m.clue={...report.report,x:report.report.x+jitter(2),z:report.report.z+jitter(2)}
    m.alertUntil=s.time+2
    return
  }
  if (hit && !m.clue) {
    m.clue={x:p.x-6*Math.sin(p.yaw),z:p.z+6*Math.cos(p.yaw)}
    m.alertUntil=s.time+1.5
  }
}

function useful(p: Player,l: Loot) {
  const id=l.item
  switch (items[id].kind) {
    case 'weapon': {
      const g=guns[id]
      return !['Utility','Melee','Throwable'].includes(g.category) &&
        (g.slot===1 ? (!p.slots[1]||!p.slots[2])&&!p.slots.some(w=>w?.id===id) : g.slot===3&&!p.slots[3])
    }
    case 'gear': return Number(id.at(-1))>(id.startsWith('helmet')?p.helmet.level:id.startsWith('armor')?p.armor.level:p.pack)
    case 'ammo': return (p.bag[id]||0)<50 && p.slots.some(w=>w && guns[w.id].ammo===id)
    case 'heal': case 'boost': case 'throwable': return !p.bag[id]
    default: return false
  }
}

const needsGear=(p:Player)=>!p.slots.slice(1,4).some(w=>w&&guns[w.id].mag&&guns[w.id].category!=='Utility')

// Usually the target is at its old index. A previous pickup can shift it
// during this same tick, so check its ID and fall back to the live list.
function stillPresent(s: State,m: Memory) {
  if(!m.lootGoal||s.loot[m.lootIndex]?.id===m.lootGoal)return true
  m.lootIndex=s.loot.findIndex(l=>l.id===m.lootGoal)
  return m.lootIndex>=0
}

function patrol(s: State,p: Player,m: Memory): Goal {
  const br=s.config.mode==='br'
  const unarmed=br&&needsGear(p)
  const leader=br && s.players.find(v=>v.team===p.team && v.alive && !v.down)
  if (leader && leader!==p && leader.motion!=='chute' && leader.motion!=='fall') {
    const d=distance(leader,p)
    if (d>13) m.regroup=true
    if (d<7) m.regroup=false
    if (!unarmed && m.regroup && horizontal(leader,s.zone)<s.zone.radius) {
      m.investigate=undefined
      return leader
    }
  }
  const previous=m.lootGoal
  // Do not keep pushing a sealed doorway or walk back to a stack just
  // taken by someone else. Retry a blocked stack after the detour.
  if(unarmed&&previous&&m.stuck>=2){
    m.bypass={id:previous,until:s.time+6}
    m.wanderUntil=0
    m.stuck=0
  }
  if (m.investigate && s.time<m.wanderUntil &&
      (horizontal(p,m.investigate)>1.25 || Math.abs(p.y-(m.investigate.y??p.y))>1.7) &&
      stillPresent(s,m)) return m.investigate
  m.lootGoal=undefined
  let goal:Goal|undefined
  if (br) {
    let best = Infinity
    // At the landing site look farther for the first real firearm and route
    // around local doors; only the standard pickup reach can transfer an item.
    const radius=unarmed?45:17
    for (let k=0;k<s.loot.length;k++) {
      const l=s.loot[k]
      if (Math.abs(l.x-p.x)>radius || Math.abs(l.z-p.z)>radius || !useful(p,l)) continue
      if(unarmed&&m.bypass?.id===l.id&&s.time<m.bypass.until)continue
      const d = distance(l,p)
      const first=unarmed&&items[l.item].kind==='weapon'&&Math.abs(l.y-p.y)<12
      const priority=first?d-45:d
      if (d<.65 || priority>=best || d>radius || (!first && (d>17||!reachable(s,p,l)))) continue
      best=priority
      goal=point(l)
      m.lootGoal=l.id
      m.lootIndex=k
    }
    if(unarmed&&previous!==m.lootGoal)m.replan=0
    if (!goal && unarmed) {
      const sites=world(mapId(s.config)).loot
      let nearest=Infinity
      for (const l of sites) {
        const d=horizontal(l,p)
        if (d>5 && d<nearest) { nearest=d; goal=l }
      }
    }
    if (!goal && leader && leader!==p) {
      const shared=memories.get(leader)?.investigate
      const focus=shared && horizontal(leader,shared)<75 ? shared : leader
      goal={x:focus.x+jitter(9),z:focus.z+jitter(9)}
    }
  }
  if (br && !goal && s.time<50) {
    const site=world(mapId(s.config)).places.find(v=>horizontal(p,v)<65 && horizontal(v,s.zone)+32<s.zone.radius)
    if (site) goal={x:site.x+jitter(24),z:site.z+jitter(24)}
  }
  if (!br) {
    // Rotate the five patrol lanes each life so respawns do not all converge
    // on the same barrier. Interior patrols use the actual landing geometry.
    const solo=s.config.mode==='ffa'
    const index=solo?p.team:s.players.filter(v=>v.team===p.team).indexOf(p)
    const lane=(index+p.deaths)%5
    const side=(solo?p.x<0:p.team===0) ? 1 : -1
    const station=architecture(mapId(s.config)).find(b=>b.levels>1 && b.x*side<0)
    if (station && lane===0 && p.x*side<-26) {
      goal={x:station.x,y:station.y+station.h,z:station.z}
    } else if (mapId(s.config)==='foundry') {
      if (lane===2 && p.x*side<-17) {
        const deck=world('foundry').boxes.find(v=>v.kind==='gantry')!
        goal={x:side*deck.w*.33,y:deck.y+deck.h,z:deck.z}
      } else goal={x:side*16+jitter(10),z:[-34,-17,0,17,34][lane]+jitter(3)}
    } else goal={x:side*16+jitter(12),z:(lane-2)*11*side+jitter(4)}
  }
  m.wanderUntil=s.time+(br && !goal ? 14 : 5)+jitter(1.4)
  if (goal?.y && goal.y>ground(mapId(s.config),goal.x,goal.z)+2) m.wanderUntil=s.time+10
  const r=s.zone.radius*.64
  m.investigate = goal ?? {x:s.zone.x+jitter(r),z:s.zone.z+jitter(r)}
  return m.investigate
}

// Relative preferences at 6 / 18 / 36 / 72 game units. Interpolate between
// bands so a small bonus for the selected slot creates a stable overlap.
const suitability:Record<Exclude<Family,'Melee'|'Utility'>,number[]>={
  Shotgun:[10,4,1,1], SMG:[8,10,4,3], Assault:[6,8,10,7], LMG:[5,7,10,7],
  DMR:[4,6,8,10], Sniper:[3,4,6,12], Pistol:[3,2,2,1]
}

function chooseSlot(p:Player,d:number,committed:boolean) {
  const contact=Number.isFinite(d)
  const band=d<18?0:d<36?1:2
  const t=clamp(band===0?(d-6)/12:band===1?(d-18)/18:(d-36)/36,0,1)
  let slot=0,best=-Infinity
  for(let n=1;n<=4;n++){
    const w=p.slots[n]
    if(!w || p.motion==='swim'&&n!==3)continue
    const g=guns[w.id]
    if(g.category==='Utility')continue
    if(g.category==='Melee'){
      if(!slot)slot=n
      continue
    }
    if(!w.ammo && !p.bag[g.ammo])continue
    if(committed&&n===p.slot&&w.ammo)return n
    const scores=suitability[g.category]
    // Losing sight isn't a distant contact. Keep the current primary on
    // patrol; in contact prefer a usable slot to drawing an empty one.
    let score=contact?scores[band]+(scores[band+1]-scores[band])*t:n<=2?10:4
    if(n===p.slot)score++
    // Use a loaded fallback in contact, then refill dry primary slots
    // between contacts. A slot without reserves was already excluded.
    if(!w.ammo)score+=contact?-14:n<=2?2:0
    if(score>best){best=score;slot=n}
  }
  return slot
}

type DropPlan={district:Point;offset:Point;landing:Point;marker?:Point;review:number;entryYaw?:number}
const drops=new WeakMap<Player,DropPlan>()

// One deterministic ordering per flight. Spread entry approaches by their
// distance from previously assigned approaches, without reading enemy
// positions or the generated contents of a room.
const districts=new WeakMap<State,Point[]>()
function approaches(s:State){
  const cached=districts.get(s)
  if(cached)return cached
  const {reach}=islandScale(s.config.brMap).flight
  const entrances=architecture(mapId(s.config)).map(b=>({x:b.x,z:b.z+b.front*(b.d/2+2.5)}))
    .filter(a=>horizontal(a,aircraftAt(s.flight,closestPass(s.flight,a)))<reach)
  const result:Point[]=[]
  if(!entrances.length)return world(mapId(s.config)).places
  let index=Math.abs(Math.floor(s.config.seed))%entrances.length
  const nearest=entrances.map(()=>Infinity)
  while(entrances.length){
    const chosen=entrances.splice(index,1)[0]
    nearest.splice(index,1)
    result.push(chosen)
    let farthest=-1
    for(let k=0;k<entrances.length;k++){
      const d=nearest[k]=Math.min(nearest[k],horizontal(entrances[k],chosen))
      if(d>farthest){farthest=d;index=k}
    }
  }
  districts.set(s,result)
  return result
}

function dropPlan(s:State,p:Player):DropPlan {
  const sites=approaches(s)
  const team=s.players.filter(v=>v.team===p.team)
  const center=sites[p.team%sites.length]
  const member=team.indexOf(p)
  const local=member?sites.filter(a=>horizontal(a,center)<46).sort((a,b)=>horizontal(a,center)-horizontal(b,center)):undefined
  const angle=member*Math.PI*2/team.length
  const spread=team.length===1 ? 0 : 5.5
  const offset={x:Math.cos(angle)*spread,z:Math.sin(angle)*spread}
  // At the edge of the flight corridor, prefer a nearby squad offset
  // over assigning the final member an entrance in a different town.
  const entrance=member===0?center:local?.[member]??{x:center.x+offset.x,z:center.z+offset.z}
  // More pilots than doors, and nearby squadmates can pick the same door
  // as another team. Spread repeated approaches without reading live enemy
  // positions or actual drops. landingSite checks the chosen patch for safety.
  let district=entrance
  for(let n=1;n<=16;n++){
    if(!s.players.some(a=>{
      const assigned=drops.get(a)?.district
      return assigned&&horizontal(assigned,district)<4.5
    }))break
    const angle=n*2.4+p.team
    const radius=5.5*Math.sqrt(n)
    district={x:entrance.x+Math.cos(angle)*radius,z:entrance.z+Math.sin(angle)*radius}
  }
  return {district,offset,landing:district,review:-Infinity}
}

function landingSite(s:State,p:Player,plan:DropPlan,goal:Point):Point {
  const layout=mapId(s.config)
  let {x,z}=goal
  const d=Math.hypot(x-p.x,z-p.z)
  if (p.motion!=='plane' && d>15) {
    const range=Math.max(6,(p.y-ground(layout,x,z))*1.96)
    if (d>range) {
      x=p.x+(x-p.x)*range/d
      z=p.z+(z-p.z)*range/d
    }
  }
  for(let n=0;n<70;n++) {
    const radius=Math.sqrt(n)*2.2,theta=n*2.4
    const u=x+Math.cos(theta)*radius,v=z+Math.sin(theta)*radius
    const y=ground(layout,u,v)
    if(y<1.5 || solids(s,u,v,1.8).length || s.cars.some(c=>Math.hypot(c.x-u,c.z-v)<4)) continue
    if(Math.abs(ground(layout,u+1,v)-ground(layout,u-1,v))>1.8 ||
       Math.abs(ground(layout,u,v+1)-ground(layout,u,v-1))>1.8) continue
    if(s.players.some(a=>a!==p && a.team===p.team && horizontal(drops.get(a)?.landing??a,{x:u,z:v})<3.6)) continue
    return {x:u,z:v}
  }
  return plan.district
}

function descend(s: State,p: Player,i: Input,dt:number) {
  const layout=mapId(s.config)
  let plan=drops.get(p)
  if (!plan) { plan=dropPlan(s,p); drops.set(p,plan) }
  const leader=s.players.find(v=>!v.bot && v.team===p.team && v.alive)
  const rally=s.players.find(a=>a.team===p.team && s.markers[a.id])
  const marker=rally&&s.markers[rally.id]
  const inPlane=p.motion==='plane'
  const follow=leader && leader.motion!=='plane' && !marker
  if (plan.review===-Infinity || marker!==plan.marker ||
      (!inPlane && s.time>=plan.review && p.y-ground(layout,p.x,p.z)>8)) {
    const rallyPoint=marker ?? (follow ? leader : undefined)
    const aim=rallyPoint?{x:rallyPoint.x+plan.offset.x,z:rallyPoint.z+plan.offset.z}:plan.district
    plan.landing=landingSite(s,p,plan,aim)
    plan.marker=marker
    plan.review=s.time+.55
  }
  if (inPlane) {
    if (follow || ((!leader || marker) && s.time>=closestPass(s.flight,plan.landing)-.45)) i.actions.push('jump')
    if (i.actions.length) plan.review=0
    return
  }
  const d=horizontal(p,plan.landing)
  const height=Math.max(0,Math.min(p.y-ground(layout,plan.landing.x,plan.landing.z),p.y-landingHeight(s,p.x,p.z)))
  const side=Number(p.id.replace(/^bot/,''))%2===0?1:-1
  if(p.motion==='fall'){
    // Keep an inbound lane available after deployment. A freefall aimed
    // straight at the final spot used to finish the entire horizontal leg.
    plan.entryYaw??=d>21?direction(plan.landing,p):s.flight.yaw+side*Math.PI*.63
    const x=plan.landing.x+Math.sin(plan.entryYaw)*39,z=plan.landing.z-Math.cos(plan.entryYaw)*39
    const entry=ground(layout,x,z)>0?{x,z}:plan.landing
    const toEntry=horizontal(p,entry)
    const early=(d>75&&d>height*1.16)||(follow&&leader.motion==='chute'&&d>height*.8)
    const heading=early?direction(p,plan.landing):toEntry>.5?direction(p,entry):p.yaw
    const error=delta(p.yaw,heading)
    i.yaw=p.yaw+clamp(error,-dt*3.25,dt*3.25)
    i.moveZ=early?1:Math.min(1,toEntry*.095)
    i.pitch=-.34
    // Face into the approach before manually deploying. The normal
    // altitude safety still handles roofs and steep terrain.
    if(early&&Math.abs(error)<.42)i.actions.push('interact')
    return
  }
  if(d<.25&&height<2.5)return
  let heading=direction(p,plan.landing)
  const widen=height>20&&d<height*.57
  if(widen){
    // A brief bank onto a wider approach rather than hanging over the spot.
    const radius=clamp(height*.29,8,24)
    heading+=side*(Math.PI/2+clamp((radius-d)/radius,-1,1)*.77)
  }
  const wing=p.wing?.turn??0
  const error=delta(p.yaw+wing,heading)
  i.yaw=p.yaw+clamp(error,-dt*2.45,dt*2.45)
  i.moveX=clamp(error*.42,-.62,.62)
  i.sprint=height>11&&(widen||d<height*.91)
  // A longer approach uses the canopy's existing pitch trade-off, not a
  // bot-only speed multiplier or prolonged walking-mode crawl.
  const lift=height>12?clamp((d/height-1)*4,0,1):0
  const pitch=i.sprint?-.24:1.2*lift
  i.pitch=p.pitch+clamp(pitch-p.pitch,-dt*3.25,dt*3.25)
  i.walk=height<3&&d<1.8
  i.moveZ=widen?.63:i.walk?Math.min(1,d*.32):clamp(d/Math.max(1.9,height*1.12),.065,1)

}

export function botInput(s: State,p: Player,dt: number): Input {
  const i=neutral()
  i.yaw=p.yaw
  i.pitch=p.pitch
  if (!p.alive) return i
  if (p.motion==='plane' || p.motion==='fall' || p.motion==='chute') {
    descend(s,p,i,dt)
    return i
  }
  let m=memories.get(p)
  if (!m || m.deaths!==p.deaths) {
    m=new Memory(p.bot?botSkill(s.config.difficulty,s.config.seed,p.id):botSkillBase[s.config.difficulty])
    m.deaths=p.deaths
    memories.set(p,m)
  }
  if(p.task?.kind==='heal'||p.task?.kind==='boost'){
    // Neutral movement otherwise stands up on the first treatment tick.
    i.crouch=p.stance==='crouch'
    return i
  }
  if (p.down || p.motion==='vault' || ['revive','land','throw'].includes(p.task?.kind??'')) return i
  if (p.motion==='drive') {
    i.actions.push('interact')
    return i
  }
  if (p.flash>1) { i.crouch=true; return i }
  i.autoPickup=true
  // observe() just checked the selected target in this call. Between scans
  // always recheck live visibility, including moving vehicles and smoke.
  const {vision}=m.skill
  const enemy=s.time>=m.scan ? observe(s,p,m) :
    m.enemy&&!m.occluded ? s.players.find(v=>v.id===m!.enemy && visible(s,p,v,vision)) : undefined
  if(!enemy&&m.enemy)m.occluded=true
  const d=enemy ? distance(enemy,p) : Infinity
  const zone=s.config.mode==='br' && horizontal(p,s.zone)>s.zone.radius*.89
  const ally=s.players.find(v=>v.team===p.team && v.alive && v.down && distance(p,v)<45 &&
    !s.players.some(a=>a.task?.kind==='revive' && a.task.target===v.id))
  if (ally && d>20 && !p.task && !zone) {
    m.cover=undefined
    if (distance(ally,p)<2 && reachable(s,p,ally)) i.actions.push('interact')
    else move(s,p,m,ally,i,dt)
    return i
  }
  if (enemy && !p.task && d>11 && d<25 && s.time>m.nextThrow && p.bag[p.throwable] && s.time>=m.readyAt && Math.random()<.015) {
    m.throwAt=point(enemy)
    m.throwUntil=s.time+.8
    m.nextThrow=s.time+16
  }
  if (m.throwAt && s.time<m.throwUntil) {
    i.yaw=direction(p,m.throwAt)
    i.pitch=clamp((horizontal(p,m.throwAt)-19)*.016,-.13,.09)
    if (p.slot!==5) i.actions.push('slot5')
    else if (!p.task || p.task.kind==='cook') i.fire=true
    return i
  }
  if (p.task?.kind==='cook') return i
  const slot=chooseSlot(p,d,s.time<m.drawUntil)
  const switching=!!slot&&slot!==p.slot&&!p.task
  if(switching){
    i.actions.push((['holster','slot1','slot2','slot3','slot4'] as const)[slot])
    // Allow a draw to finish and be useful even if a new contact appears.
    if(enemy)m.drawUntil=s.time+1.65
  }
  const w=p.slots[p.slot]
  if (w && slot===p.slot && !p.task && p.bag[guns[w.id].ammo] && (!w.ammo || !enemy && w.ammo<magSize(w)*.36)) i.actions.push('reload')

  // Do not let the ordinary peek deadline stand the actor up mid-task.
  // Keep the original deadline: if overdue, release on the first idle tick.
  const shelteredReload=m.cover?.restUntil!==undefined&&p.stance==='crouch'&&p.task?.kind==='reload'
  if(m.cover&&((s.time>=m.cover.until&&!shelteredReload)||zone||p.motion!=='ground'||d<6||
      enemy&&enemy.id!==m.cover.contact||!w||p.slot>3||Math.abs(p.y-m.cover.hide.y)>.65)){
    m.cover=undefined
    m.replan=0
  }
  if (!enemy && !p.task && !zone) {
    const rush=isArena(s.config.mode)
    const heal=p.hp<(rush?45:73) && (p.bag.aid || p.bag.bandage || p.bag.med)
    const boost=!rush && p.hp<90 && p.boost<25 && (p.bag.drink || p.bag.pain || p.bag.stim)
    if(heal||boost){
      i.crouch=!!m.cover||p.stance==='crouch'
      i.actions.push(heal?'heal':'boost')
      return i
    }
  }
  if (enemy && m.focus && w && (!zone || d<15)) {
    const level=m.skill
    const from=eye(p),focus=m.focus
    const yaw=direction(from,focus)+m.driftX
    const pitch=Math.atan2(focus.y-from.y,horizontal(from,focus))+m.driftY
    const limit=dt*level.turn
    i.yaw+=clamp(delta(i.yaw,yaw),-limit,limit)
    i.pitch=p.pitch+clamp(pitch-p.pitch,-limit,limit)
    const phase=s.time+m.offset
    const melee=p.slot===4
    const near=p.aim==='shoulder'?d<10:p.aim==='ads'?d<8:d<9
    i.aim=melee?'hip':near?'shoulder':'ads'
    const held=guns[w.id].category
    const closing=slot===p.slot&&(held==='Shotgun'&&d>22||held==='SMG'&&d>42)
    if(!m.cover&&!zone&&!melee&&d>=6&&p.motion==='ground'&&s.time>=m.nextCover&&m.lastSeen===s.time){
      m.nextCover=s.time+1.1
      m.cover=findCover(s,p,enemy)
      if(m.cover)m.replan=0
    }
    if (m.cover) useCover(s,p,m,i)
    else if(closing){
      // Keep lateral motion while closing a gap; avoid pathfinding to the
      // moving actor on every observation when there is no usable cover.
      i.moveX=Math.sin(phase*1.7)*.72
      i.moveZ=.68
    }
    else if (melee && d>1.7) move(s,p,m,enemy,i,dt,true)
    else {
      i.moveX=Math.sin(phase*2.3)*.8
      i.moveZ=d<6 ? -.55 : d>34 ? .35 : 0
      i.crouch=!melee && Math.sin(phase*1.4)>.52
      i.lean=!melee && Math.abs(i.moveX)>.44 ? Math.sign(i.moveX) : 0
    }
    if(w.mode==='auto' && p.chain>=m.burstLimit && s.time>=m.pauseUntil){
      m.pauseUntil=s.time+.35+level.reaction*(.35+jitter(.25))
      m.burstLimit=3+Math.floor(Math.random()*4)
    }
    i.fire=slot===p.slot && !p.task && (melee ? d<2.3 : w.ammo>0) && s.time>=Math.max(m.readyAt,m.pauseUntil) &&
      Math.abs(delta(i.yaw,yaw))<.09 && Math.abs(i.pitch-pitch)<.075 &&
      (w.mode==='auto' || !p.trigger)
    return i
  }
  if(m.cover){
    useCover(s,p,m,i)
    return i
  }
  // A momentarily hidden target does not point the bot at a new waypoint
  // and then back. No aim assistance or firing from a stale location.
  if(m.enemy&&m.occluded&&!zone&&s.time-m.lastSeen<.27){
    // Keep the same sight view through a brief obstruction, but never
    // track or fire at an occluded actor, or block a reload/slot switch.
    if(!p.task&&!i.actions.length)i.aim=p.aim
    return i
  }
  const destination=zone ? s.zone : s.config.mode==='br'&&needsGear(p) ? patrol(s,p,m) : m.clue ?? patrol(s,p,m)
  move(s,p,m,destination,i,dt)
  if (m.clue===destination && horizontal(p,destination)<1.3 &&
      (m.clue.y===undefined || Math.abs(p.y-m.clue.y)<1.8)) m.clue=undefined
  return i
}
