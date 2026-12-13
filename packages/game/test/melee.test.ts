import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,makeDelta,MELEE_IDS,neutral,predict,step,weapon,world,
  type Input,type Mode} from '../src/index.js'
import {command,dropAll,take} from '../src/inventory.js'
import {eliminatePlayer,fire} from '../src/combat.js'

const dt=1/30
function game(mode:Mode='training'){
  const s=createGame({mode,seed:47,difficulty:'normal',bots:false,teamSize:1},[{id:'p',name:'P',team:0}])
  const p=s.players[0]
  const tick=(input:Partial<Input>={})=>step(s,{p:{...neutral(),...input}},dt)
  const advance=(n=32,input:Partial<Input>={})=>{for(let i=0;i<n;i++)tick(input)}
  return {s,p,tick,advance}
}

test('tool drops use the existing fourth slot, never become attachments or phantom ammo stacks',()=>{
  for(const mode of ['training','br','ffa','tdm'] as const){
    const {s}=game(mode)
    assert.equal(new Set(s.loot.map(l=>l.id)).size,s.loot.length)
    assert.ok(s.loot.every(l=>l.count>0&&l.item!==''))
    for(const id of MELEE_IDS){
      if(mode==='br'&&id==='blade')continue
      const same=s.loot.filter(l=>l.item===id)
      assert.equal(same.length,mode==='br'?6:1)
      for(const l of same)assert.ok(world(mode==='ffa'?'tdm':mode).loot.some(a=>a.x===l.x&&a.z===l.z))
    }
  }
  for(const id of MELEE_IDS){
    const {s,p,advance}=game()
    const loot=s.loot.find(l=>l.item===id)!
    assert.equal(take(s,p,loot,1,2),false)
    assert.ok(take(s,p,loot,1,4))
    assert.deepEqual(p.slots[4],weapon(id))
    assert.equal(p.slot,4)
    advance()
    command(s,p,{op:'drop',slot:4,id})
    assert.equal(p.slots[4],null)
    assert.equal(p.slot,0)
    advance(30,{autoPickup:true})
    assert.equal(p.slots[4],null)
    assert.equal(p.slot,0)
    assert.ok(take(s,p,s.loot.findLast(l=>l.item===id)!))
    dropAll(s,p)
    assert.ok(s.loot.some(l=>l.container==='cache-p'&&l.weapon?.id===id))
  }
})

test('empty slot 4 selects hands; fire and kick have independent press edges, never a third action',()=>{
  const {s,p,tick,advance}=game()
  p.slots[4]=null
  tick({actions:['slot4']})
  assert.equal(p.slot,0)
  advance()
  tick({fire:true})
  assert.equal(p.melee?.id,'punch')
  assert.equal(p.aim,'hip')
  advance(40,{fire:true})
  assert.equal(p.melee,undefined)
  assert.equal(s.events.filter(e=>e.kind==='melee').length,1)
  tick({actions:['kick'],fire:true})
  assert.deepEqual(s.events.filter(e=>e.kind==='melee').map(e=>e.item),['punch','kick'])
  tick({actions:['kick']})
  assert.equal(s.events.filter(e=>e.kind==='melee').length,2)
  assert.equal(s.projectiles.length,0)
  tick({actions:['holster']})
  assert.equal(p.slot,1)
  assert.equal(p.melee,undefined)
  advance()
  tick({actions:['kick']})
  assert.equal(p.slots[1]?.ammo,30)
  assert.equal(s.events.filter(e=>e.kind==='shot').length,0)
})

test('each fourth-slot gesture is predicted but only authority can emit events or resolve contact',()=>{
  for(const id of [...MELEE_IDS,'punch','kick'] as const){
    const {s,p,tick,advance}=game()
    const hand=id==='punch'||id==='kick'
    p.slot=hand?0:4
    if(!hand)p.slots[4]=weapon(id)
    const rival=s.players[1]
    Object.assign(rival,{x:p.x,y:p.y,z:p.z-1})
    const original=structuredClone(s),local=structuredClone(p)
    const input:Input={...neutral(),fire:id!=='kick',actions:id==='kick'?['kick']:[]}
    predict(s,local,input,dt)
    assert.deepEqual(s,original)
    tick(input)
    assert.equal(p.melee?.id,id)
    assert.deepEqual(p.melee,local.melee)
    assert.equal(p.cooldown,local.cooldown)
    assert.equal(s.events.filter(e=>e.kind==='melee'&&e.item===id).length,1)
    assert.ok(s.events.some(e=>e.kind==='impact'&&e.target===rival.id))
    assert.ok(rival.hp<100)
    assert.equal(s.projectiles.length,0)
    const echoed=applyDelta(original,JSON.parse(JSON.stringify(makeDelta(original,s))))
    assert.deepEqual(echoed.players[0].melee,p.melee)
    const before=rival.hp
    advance(45,{fire:id!=='kick'})
    assert.equal(rival.hp,before)
    assert.equal(applyDelta(echoed,JSON.parse(JSON.stringify(makeDelta(echoed,s)))).players[0].melee,undefined)
  }
})

test('hand and tool inputs are inert during forced holsters and invalid contexts',()=>{
  const {s,p}=game()
  for(const mode of ['drive','swim','air','vault','chute','plane','fall'] as const){
    for(const slot of [0,4]){
      p.slot=slot
      p.motion=mode
      fire(s,p,{...neutral(),fire:true,actions:['kick']})
      assert.equal(p.melee,undefined,mode)
    }
  }
  p.motion='ground'
  for(const locked of [{down:true},{alive:false},{sprint:true},{car:'c'},{launched:1},{task:{kind:'heal',time:1,duration:1}}]){
    fire(s,{...p,...locked},{...neutral(),fire:true})
  }
  assert.equal(s.events.length,0)
})

test('a downward pickaxe action reaches ground only for the authority',()=>{
  const {s,p,tick}=game()
  p.slot=4
  p.slots[4]=weapon('pickaxe')
  const input={...neutral(),fire:true,pitch:-1.4}
  predict(s,structuredClone(p),input,dt)
  assert.equal(s.events.length,0)
  tick(input)
  const contacts=s.events.filter(e=>e.kind==='impact'&&e.item==='pickaxe')
  assert.equal(contacts.length,1)
  assert.equal(contacts[0].surface,undefined)
  assert.equal(contacts[0].target,undefined)
  assert.ok(Math.abs(contacts[0].y-p.y)<.03)
})

test('punch hands alternate on accepted gestures only, survive deltas and reset for a fresh life',()=>{
  const {s,p,tick,advance}=game()
  p.slot=0
  const punch=(side:'left'|'right')=>{
    const before=structuredClone(s),local=structuredClone(p)
    predict(s,local,{...neutral(),fire:true},dt)
    tick({fire:true})
    assert.equal(p.melee?.side,side)
    assert.equal(p.nextPunch,side==='right'?'left':'right')
    assert.deepEqual(local.melee,p.melee)
    assert.equal(local.nextPunch,p.nextPunch)
    const echo=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
    assert.deepEqual(echo.players[0].melee,p.melee)
    assert.equal(echo.players[0].nextPunch,p.nextPunch)
  }
  punch('right')
  tick()
  tick({fire:true}) // still recovering
  advance(30,{fire:true})
  assert.equal(p.nextPunch,'left')
  tick({actions:['kick']})
  assert.equal(p.melee?.id,'kick')
  assert.equal(p.melee?.side,undefined)
  advance()
  tick({actions:['slot4']})
  advance()
  tick({fire:true})
  assert.equal(p.melee?.id,'blade')
  assert.equal(p.melee?.side,undefined)
  advance()
  tick({actions:['holster']})
  advance()
  punch('left')
  advance()
  punch('right')
  const last=structuredClone(s)
  eliminatePlayer(s,p,'','test')
  assert.equal(p.nextPunch,undefined)
  assert.equal(applyDelta(last,JSON.parse(JSON.stringify(makeDelta(last,s)))).players[0].nextPunch,undefined)
  advance(60)
  assert.ok(p.alive)
  assert.equal(p.nextPunch,undefined)
  tick({actions:['holster']})
  advance()
  punch('right')
})
