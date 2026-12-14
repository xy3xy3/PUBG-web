import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, step, neutral, world, ground, canSee, predict, SCORE_LIMIT, trajectory, defaultKit,
  throwables, capacity, weight, nearby, magSize, promptFor, type Input, type Mode, type State } from '../src/index.js'
import { damage } from '../src/combat.js'
import { spawnLoot } from '../src/inventory.js'

const host={id:'human',team:0,name:'Pilot',kit:{...defaultKit(),primary:'pulse',armor:1}}
const rival={id:'other',team:1,name:'Rival'}
const mate={id:'mate',team:0,name:'Squad'}
const dt=1/30
function game(mode:Mode='training',bots=false,squad=false) {
  const people=mode==='training'?[host]:squad?[host,mate,rival]:[host,rival]
  const s=createGame({mode,bots,difficulty:'normal',seed:771,teamSize:squad?2:1},people)
  if (mode!=='training') advance(s,90)
  return s
}
function tick(s:State,opts:Partial<Input>={}) {
  step(s,{ human:{...neutral(),...opts} },dt)
}
function advance(s:State,n:number,opts:Partial<Input>={}) {
  for (let j=0;j<n;j++) tick(s,opts)
}
function finishSwitch(s:State){
  const p=s.players[0]
  assert.equal(p.task?.kind,'switch')
  advance(s,Math.ceil(p.task.time/dt))
  assert.equal(p.task,null)
}

test('prediction replays stance, locomotion and jumping without changing room state',()=>{
  const s=game(),p=s.players[0]
  const clone=structuredClone(p)
  for(const opts of [
    {moveZ:1,sprint:true}, {moveX:1,crouch:true,lean:-1,aim:'ads'}, {prone:true,lean:1},
    {actions:['jump']}, {moveZ:.7,lean:1}, {moveZ:1,aim:'shoulder'}
  ] as Partial<Input>[]) {
    const before=structuredClone(s)
    predict(s,clone,{...neutral(),...opts},dt)
    assert.deepEqual(s,before)
    tick(s,opts)
    assert.deepEqual([clone.x,clone.y,clone.z,clone.stance,clone.lean,clone.motion],
      [p.x,p.y,p.z,p.stance,p.lean,p.motion])
  }
  assert.equal(p.motion,'air')
  assert.equal(p.aim,'shoulder')
  advance(s,45)
  assert.equal(p.motion,'ground')
})

test('closed doors stop movement, openings allow passage and windows permit vaults',()=>{
  const s=game(),p=s.players[0]
  const door=world('training').boxes.find(b=>b.kind==='door')!
  Object.assign(p,{x:door.x,y:door.y,z:door.z+1.5})
  advance(s,14,{moveZ:1})
  assert.ok(p.z>door.z)
  tick(s,{actions:['interact']})
  assert.equal(s.doors[door.id],true)
  advance(s,20,{moveZ:1})
  assert.ok(p.z<door.z)
  for (const [x,kind] of [[12,'vault'],[20,'climb']] as const) {
    Object.assign(p,{x,z:18})
    tick(s,{yaw:Math.PI/2,actions:['vault']})
    assert.equal(p.task?.kind,kind)
    advance(s,28)
    assert.ok(p.x>x+1.7)
    assert.equal(p.motion,'ground')
  }
  const sill=world('training').boxes.find(b=>b.kind==='sill' && b.x===door.x)!
  Object.assign(p,{x:sill.x,z:sill.z+1.3})
  tick(s,{actions:['vault']})
  assert.equal(p.motion,'vault')
  advance(s,20)
  assert.ok(p.z<sill.z)
})

test('vehicles have entry, driving, occupied seats and a collision-free exit',()=>{
  const s=game(),p=s.players[0],c=s.cars[0]
  Object.assign(p,{x:c.x+1.7,z:c.z})
  tick(s,{actions:['interact']})
  assert.equal(p.car,c.id)
  const before=c.z
  advance(s,20,{moveZ:1})
  assert.ok(c.z<before)
  tick(s,{actions:['seat']})
  assert.equal(p.seat,1)
  tick(s,{actions:['interact']})
  assert.equal(p.car,'')
  assert.ok(Math.abs(p.x-c.x)>1)
})

test('airdrop, plane exit, steering, landing, swimming, surfacing and shrinking zone',()=>{
  const s=game('br'),p=s.players[0]
  assert.equal(p.motion,'plane')
  advance(s,130)
  tick(s,{actions:['jump']})
  assert.equal(p.motion,'fall')
  tick(s,{actions:['interact']})
  assert.equal(p.motion,'chute')
  const oldX=p.x
  advance(s,60,{yaw:Math.PI/2,moveZ:1})
  assert.ok(p.x>oldX+10)
  // Opening immediately at transport altitude is the longest descent.
  for(let n=0;n<38*30 && p.motion==='chute';n++)tick(s)
  assert.equal(p.motion,'ground')
  Object.assign(p,{x:420,y:-1.24,z:420})
  advance(s,25,{dive:true})
  assert.equal(p.motion,'swim')
  assert.ok(p.y<-2)
  advance(s,30)
  assert.ok(p.y>-1.8)
  p.x=0;p.z=0;p.y=ground('br',0,0)
  s.time=59.99
  tick(s)
  assert.ok(s.zone.radius<450)
  const drop=s.loot.find(l=>l.container?.startsWith('drop'))!
  assert.ok(drop)
  const y=drop.y
  tick(s)
  assert.ok(drop.y<y)
})

test('training starts at full health and only refills HP on respawn, not every tick',()=>{
  const s=game(),p=s.players[0]
  assert.equal(p.hp,100)
  assert.equal(p.boost,0)
  tick(s,{actions:['heal']})
  assert.equal(p.task,null)
  assert.equal(p.bag.bandage,2)
  damage(s,p,20,'','fall')
  advance(s,3)
  assert.equal(p.hp,80)
  damage(s,p,100,'','fall')
  assert.equal(p.alive,false)
  advance(s,60)
  assert.equal(p.alive,true)
  assert.equal(p.hp,100)
  assert.equal(p.deaths,1)
})

test('reload, firing, sprint, equipment changes and healing obey interruption rules',()=>{
  const s=game(),p=s.players[0],w=p.slots[1]!
  tick(s,{fire:true,aim:'ads'})
  assert.equal(w.ammo,29)
  tick(s,{actions:['reload']})
  assert.equal(p.task?.kind,'reload')
  const tactical=p.task!.duration
  tick(s,{sprint:true,moveZ:1})
  assert.equal(Boolean(p.task),false)
  assert.equal(w.ammo,29)
  p.hp=60
  tick(s,{actions:['heal']})
  assert.equal(p.task?.kind,'heal')
  tick(s,{actions:['slot2']})
  assert.equal(p.bag.bandage,2)
  finishSwitch(s)
  assert.equal(p.slot,2)
  tick(s,{actions:['heal']})
  advance(s,65)
  assert.equal(p.hp,75)
  assert.equal(p.bag.bandage,1)
  tick(s,{actions:['boost']})
  advance(s,100)
  assert.ok(p.boost>0 && p.hp>75)
  tick(s,{actions:['slot1']})
  finishSwitch(s)
  const reserve=p.bag.cell
  w.ammo=0
  tick(s,{actions:['reload']})
  assert.ok(p.task!.duration>tactical)
  advance(s,90)
  assert.equal(w.ammo,30)
  assert.equal(p.bag.cell,reserve-30)
})

test('using supplies while sprinting slows movement, preserves progress and resumes the sprint',()=>{
  for(const kind of ['heal','boost'] as const){
    const s=game(),p=s.players[0],run={moveZ:1,sprint:true}
    p.hp=60
    advance(s,20,run)
    const id=kind==='heal'?'bandage':'drink'
    const count=p.bag[id]
    const local=structuredClone(p)
    const first={...neutral(),...run,actions:[kind]}
    predict(s,local,first,dt)
    tick(s,first)
    assert.equal(p.sprint,false)
    assert.equal(p.task?.kind,kind)
    const start=p.z
    const duration=Math.round(p.task!.duration/dt)
    for(let frame=0;frame<duration;frame++){
      predict(s,local,{...neutral(),...run},dt)
      tick(s,run)
      assert.equal(p.z,local.z)
      assert.equal(p.task?.time,local.task?.time)
      assert.equal(p.sprint,false)
      if(frame===29)assert.ok(-p.vz>1.3&&-p.vz<1.4)
    }
    assert.ok(p.z<start-2)
    assert.equal(p.task,null)
    assert.equal(p.bag[id]??0,count-1)
    assert.ok(kind==='heal'?p.hp===75:p.boost>0)
    advance(s,20,run)
    assert.ok(p.sprint&&-p.vz>5)
  }
})

test('inventory item use allows movement and keeps explicit cancellation intact',()=>{
  const s=game(),p=s.players[0]
  const before=p.bag.drink
  tick(s,{moveZ:1,sprint:true,commands:[{op:'use',id:'drink'}]})
  assert.equal(p.task?.kind,'boost')
  const start=p.x
  advance(s,28,{moveX:1,crouch:true})
  assert.ok(p.x>start+.5&&p.vx<.85)
  assert.equal(p.task?.kind,'boost')
  tick(s,{actions:['cancel']})
  assert.equal(p.task,null)
  assert.equal(p.bag.drink,before)
})

test('inventory conserves stacks, magazine, attachments, and restricts distant pickups',()=>{
  const s=game(),p=s.players[0]
  const reserve=p.bag.cell
  tick(s,{commands:[{op:'drop',id:'cell',count:6}]})
  const stack=nearby(s,p)[0]
  assert.equal(stack.count,6)
  tick(s,{commands:[{op:'take',id:stack.id,count:2}]})
  assert.equal(stack.count,4)
  assert.equal(p.bag.cell,reserve-4)
  tick(s,{commands:[{op:'take',id:stack.id}]})
  assert.equal(p.bag.cell,reserve)
  tick(s,{commands:[{op:'equip',slot:1,id:'extended'}]})
  assert.equal(magSize(p.slots[1]!),40)
  const gun=structuredClone(p.slots[1]!)
  tick(s,{commands:[{op:'drop',slot:1,id:gun.id}]})
  finishSwitch(s)
  assert.equal(p.slots[1],null)
  const loot=nearby(s,p)[0]
  tick(s,{commands:[{op:'take',id:loot.id,slot:1}]})
  const fitted=p.slots[1]!
  assert.deepEqual(fitted,{...gun,mods:[...gun.mods,'grip','stock','suppressor']})
  assert.equal(p.bag.grip,undefined)
  finishSwitch(s)
  const far=spawnLoot(s,{...p,x:p.x+6},'spark',1000)
  tick(s,{commands:[{op:'take',id:far.id}]})
  assert.equal(far.count,1000)
  far.x=p.x
  tick(s,{commands:[{op:'take',id:far.id}]})
  assert.ok(weight(p)<=capacity(p))
  assert.ok(far.count>0 && far.count<1000)
})

for (const id of throwables) test('throw, flight and effect: '+id,()=>{
  const s=game(),p=s.players[0],v=s.players[1]
  tick(s,{commands:[{op:'equip',id}]})
  advance(s,10)
  const count=p.bag[id]
  tick(s,{fire:true,actions:['toss']})
  assert.equal(p.task?.kind,'cook')
  assert.ok(p.lowToss)
  const pts=trajectory(s,p)
  tick(s)
  assert.equal(p.bag[id],count-1)
  assert.equal(s.projectiles[0]?.kind,id)
  assert.ok(Math.abs(s.projectiles[0].z-pts[1].z)<.001)
  for(let n=0;n<165 && !s.events.some(e=>e.kind==='blast');n++) {
    const q=s.projectiles[0]
    if (q) { v.z=q.z-1; v.x=q.x }
    tick(s)
  }
  assert.ok(s.events.some(e=>e.kind==='blast' && e.item===id))
  if (id==='flash') assert.ok(v.flash>0)
  else if (id==='frag') assert.ok(v.hp<100)
  else {
    assert.equal(s.areas[0].kind,id)
    if(id==='rift')advance(s,32)
    if(id==='smoke') assert.equal(canSee(s,p,v),false)
    else assert.ok(v.hp<100)
  }
})

test('BR rescue, bleed-out, inventory cache, team elimination and terminal state',()=>{
  const s=game('br',false,true),[p,ally,v]=s.players
  for(const [i,actor] of s.players.entries()) Object.assign(actor,{motion:'ground',x:i,y:14,z:0})
  damage(s,ally,150,v.id,'pulse')
  assert.ok(ally.down && ally.alive)
  tick(s,{actions:['interact']})
  assert.equal(p.task?.kind,'revive')
  advance(s,122)
  assert.equal(ally.hp,33)
  assert.equal(ally.down,false)
  damage(s,ally,150,v.id,'pulse')
  advance(s,920)
  assert.equal(ally.alive,false)
  assert.ok(s.loot.some(l=>l.container==='cache-'+ally.id))
  damage(s,p,150,v.id,'pulse')
  tick(s)
  assert.equal(s.phase,'over')
  assert.equal(s.winner,v.team)
  const end=structuredClone(s)
  tick(s)
  assert.deepEqual(s,end)
})

test('TDM 5v5, spawn protection, loadout changes, respawn and score win',()=>{
  const filled=game('tdm',true)
  assert.equal(filled.players.length,10)
  assert.equal(filled.players.filter(p=>p.team===0).length,5)
  const s=game('tdm'), [p,v]=s.players
  damage(s,p,200,v.id,'pulse')
  assert.equal(p.hp,100)
  advance(s,95)
  damage(s,p,200,v.id,'pulse')
  assert.equal(s.scores[1],1)
  tick(s,{commands:[{op:'loadout',id:'storm'}]})
  advance(s,91)
  assert.equal(p.slots[1]?.id,'storm')
  assert.ok(p.alive && p.protection>0)
  s.scores[1]=SCORE_LIMIT
  tick(s)
  assert.equal(s.phase,'over')
  assert.equal(s.winner,1)
})

test('bounded rewind tests traveling projectiles against historical target poses',()=>{
  for(const lag of [0,.2]) {
    const s=game(),v=s.players[1]
    // The first target is now within one tick of flight from the default spawn.
    s.players[0].z+=6
    advance(s,10)
    v.x=4
    tick(s,{aim:'ads',fire:true,lag})
    assert.equal(v.hp,100)
    advance(s,4)
    assert.equal(v.hp<100,lag>0)
    assert.equal(v.x,4)
  }
})

test('predicted fire updates the local magazine and kick but leaves world hits authoritative',()=>{
  const s=game(),p=s.players[0],local=structuredClone(p)
  const i={...neutral(),fire:true}
  predict(s,local,i,dt)
  assert.equal(s.events.length,0)
  assert.equal(s.projectiles.length,0)
  assert.equal(p.slots[1]?.ammo,30)
  tick(s,i)
  assert.equal(local.recoil,p.recoil)
  assert.equal(local.slots[1]?.ammo,p.slots[1]?.ammo)
  assert.ok(s.events.some(e=>e.kind==='shot'))
})

test('trigger modes, holster, zoom, live interruption, and rack resupply',()=>{
  const s=game(),p=s.players[0],w=p.slots[1]!
  tick(s,{actions:['mode']})
  assert.equal(w.mode,'burst')
  advance(s,20,{fire:true})
  assert.equal(w.ammo,27)
  tick(s,{actions:['mode']})
  assert.equal(w.mode,'single')
  advance(s,20,{fire:true})
  assert.equal(w.ammo,26)
  tick(s,{actions:['holster']})
  assert.equal(p.slot,0)
  finishSwitch(s)
  tick(s,{actions:['slot2']})
  finishSwitch(s)
  tick(s,{actions:['zoomOut'],aim:'ads'})
  assert.equal(p.zoom,5)
  tick(s,{actions:['slot5']})
  advance(s,12)
  tick(s,{fire:true,actions:['reload']})
  tick(s,{fire:true,actions:['cancel']})
  assert.equal(p.bag.frag,1)
  assert.equal(Math.hypot(s.projectiles[0].vx,s.projectiles[0].vz),0)
  advance(s,16)
  Object.assign(p,{x:3.4,z:20})
  assert.equal(promptFor(s,p),'Resupply')
  tick(s,{actions:['interact']})
  assert.equal(p.bag.frag,2)
})

test('walls block inventory reach and high-speed throws, gear mitigates damage until worn out',()=>{
  const s=game(),p=s.players[0]
  const door=world('training').boxes.find(b=>b.kind==='door')!
  Object.assign(p,{x:door.x,z:door.z+1})
  const inaccessible=spawnLoot(s,{...door,z:door.z-1},'drink')
  assert.ok(!nearby(s,p).includes(inaccessible))
  tick(s,{commands:[{id:inaccessible.id,op:'take'}]})
  assert.ok(s.loot.includes(inaccessible))
  tick(s,{actions:['slot5']})
  advance(s,10)
  tick(s,{fire:true})
  advance(s,3)
  assert.ok(s.projectiles[0].vz>0)
  const hp=p.hp
  p.helmet={level:3,hp:6}
  damage(s,p,20,s.players[1].id,'pulse','head')
  assert.equal(p.hp,hp-(20*2.35-6)) // only the remaining six points can be absorbed
  assert.equal(p.helmet.level,0)
  assert.equal(p.armor.hp,50)
})
