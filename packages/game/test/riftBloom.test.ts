import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,defaultKit,fits,ground,items,makeDelta,nearby,neutral,predict,step,validKit,validSetup,weapon,type Input,type Mode} from '../src/index.js'
import {command,refillTraining,take} from '../src/inventory.js'
import {fire,ordnance} from '../src/combat.js'

const dt=1/30
function scene(mode:Mode='training',seed=42){
  const s=createGame({mode,seed,teamSize:1,bots:false,difficulty:'normal'},[
    {id:'p',name:'Pilot',team:0},{id:'v',name:'Visitor',team:1}])
  s.players=s.players.slice(0,2)
  const [p,v]=s.players
  if(mode==='training'){
    p.slot=1
    p.slots[1]=weapon('orb')
    Object.assign(v,{x:-7,z:20})
  }
  const tick=(i:Partial<Input>={})=>step(s,{p:{...neutral(),...i}},dt)
  return {s,p,v,tick}
}

test('two reachable practice charges, no free preset, auto-pick, reload, accessory, or restock',()=>{
  const {s,p,tick}=scene()
  assert.equal(validSetup('orb',[]),false)
  for(const slot of ['primary','secondary'])assert.ok(!validKit({...defaultKit(),[slot]:'orb'}))
  assert.deepEqual(weapon('orb',['holo']).mods,[])
  assert.ok(Object.keys(items).every(id=>!fits(weapon('orb'),id)))
  const charges=s.loot.filter(l=>l.item==='orb')
  assert.equal(charges.length,2)
  p.slots[1]=null
  for(const l of charges){
    Object.assign(p,{x:l.x,y:l.y,z:l.z})
    assert.ok(nearby(s,p).includes(l))
    assert.equal(take(s,p,l,1,0,true),false)
    assert.equal(take(s,p,l,1,3),false)
    assert.equal(take(s,p,{...l,weapon:{...weapon('orb'),ammo:2}}),false)
  }
  assert.ok(take(s,p,charges[0],1,2))
  for(let n=0;n<30;n++)tick()
  assert.equal(p.slot,2)
  tick({actions:['reload']})
  assert.equal(p.task,null)
  tick({fire:true})
  assert.equal(p.slots[2],null)
  for(let n=0;n<10;n++)tick()
  assert.equal(command(s,p,{op:'practice',id:'orb'}),false)
  refillTraining(p,true)
  assert.equal(p.slots[2],null)
  assert.equal(p.bag[''],undefined)
  assert.equal(s.loot.filter(l=>l.item==='orb').length,1)
})

test('only one BR supply cache carries a charge; never the original ground roll or team modes',()=>{
  for(const mode of ['ffa','tdm'] as const)assert.ok(!scene(mode).s.loot.some(l=>l.item==='orb'))
  const caches=new Set<string>()
  for(const seed of [4,5,6,42,12013]){
    const {s,tick}=scene('br',seed)
    assert.ok(!s.loot.some(l=>l.item==='orb'))
    s.phase='playing'
    for(const t of [60,135,200]){
      s.time=t-dt/2
      tick()
      tick()
    }
    const charges=s.loot.filter(l=>l.item==='orb')
    assert.equal(charges.length,1)
    const expected='drop'+[60,135,200][seed%3]
    assert.equal(charges[0].container,expected)
    caches.add(expected)
  }
  assert.equal(caches.size,3)
})

test('three ordinal tiers share an animation path; holding consumes exactly once, even during replay',()=>{
  for(const [tier,presses,span] of [['mid',0,20],['far',1,30],['near',2,10]] as const){
    const {s,p,tick}=scene()
    for(let n=0;n<presses;n++)tick({actions:['mode']})
    assert.equal(p.slots[1]?.mode,tier)
    tick({actions:['jump','vault'],aim:'ads'})
    assert.equal(p.motion,'ground')
    assert.equal(p.aim,'hip')
    const before=structuredClone(s),local=structuredClone(p)
    predict(s,local,{...neutral(),fire:true},dt)
    assert.equal(s.projectiles.length,0)
    assert.equal(s.events.length,0)
    tick({fire:true})
    assert.equal(local.slot,0)
    assert.equal(p.slot,0)
    assert.equal(local.slots[1],null)
    assert.equal(p.slots[1],null)
    assert.equal(p.holsteredSlot,undefined)
    const remote=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
    assert.equal(remote.players[0].slots[1],null)
    assert.deepEqual(remote.projectiles,s.projectiles)
    assert.equal(remote.projectiles[0].kind,'orb')
    for(let n=0;n<40;n++)tick({fire:true})
    const blooms=s.events.filter(e=>e.kind==='orbBloom')
    assert.equal(s.events.filter(e=>e.kind==='orbEcho').length,1)
    assert.equal(blooms.length,1)
    assert.ok(Math.abs(p.z-blooms[0].z-span)<.001)
    assert.equal(s.projectiles.length,0)
    assert.equal(p.melee,undefined)
    tick({actions:['jump']})
    assert.equal(p.motion,'air')
  }
})

test('the spell cannot be consumed when the actor is busy, airborne, driving or down',()=>{
  for(const blocked of [{motion:'air'},{car:'car0'},{task:{kind:'switch',time:.2,duration:.2}},{down:true},{sprint:true},{alive:false},{trigger:true}]){
    const {s,p}=scene()
    Object.assign(p,blocked)
    fire(s,p,{...neutral(),fire:true})
    assert.equal(p.slots[1]?.id,'orb')
    assert.equal(s.projectiles.length,0)
    assert.equal(s.events.length,0)
  }
})

test('terrain, avatar and thin solids stop a rune; walls occlude its field and near cover can tag the owner',()=>{
  {
    const {s,p,v}=scene()
    Object.assign(v,{x:p.x,z:p.z-5})
    fire(s,p,{...neutral(),fire:true})
    ordnance(s,1)
    assert.equal(v.hp,10)
    assert.equal(p.hp,100)
    assert.equal(s.events.filter(e=>e.kind==='hit').length,1)
    assert.ok(s.events.find(e=>e.kind==='orbBloom')!.z>v.z)
  }
  {
    const {s,p,tick}=scene()
    tick({fire:true,pitch:-1.45})
    tick()
    const a=s.events.find(e=>e.kind==='orbBloom')!
    assert.ok(a.y>=ground('training',a.x,a.z)&&a.y<ground('training',a.x,a.z)+.15)
    assert.ok(p.hp<100)
    assert.ok(!s.terrainCuts?.length)
  }
  // The last training barrier crosses the X axis at 25.
  for(const behind of [false,true]){
    const {s,p,v}=scene()
    Object.assign(p,{x:24,z:18,yaw:behind?-Math.PI/2:Math.PI/2})
    Object.assign(v,{x:25.6,z:18})
    fire(s,p,{...neutral(),fire:true})
    if(!behind)ordnance(s,dt)
    assert.ok(p.hp<100)
    assert.equal(v.hp,100)
    assert.ok(s.events.find(e=>e.kind===(behind?'orbEcho':'orbBloom'))!.x<25)
  }
})

test('the secondary glyph is separate, does not tag its user in the open, and obeys team rules',()=>{
  for(const friend of [false,true]){
    const {s,p,v}=scene()
    Object.assign(v,{x:p.x,z:p.z+1.6,team:friend?p.team:1})
    fire(s,p,{...neutral(),fire:true})
    assert.equal(p.hp,100)
    assert.equal(v.hp,friend?100:80)
    assert.equal(s.projectiles.length,1)
    assert.ok(!s.events.some(e=>e.kind==='orbBloom'))
    ordnance(s,1)
    assert.equal(v.hp,friend?100:80)
  }
})
