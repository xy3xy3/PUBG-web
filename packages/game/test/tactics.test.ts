import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,neutral,world,MAX_WAYPOINTS,applyDelta,makeDelta,forfeit,
  type TacticalInput,type Input} from '../src/index.js'
import {spawnLoot,take} from '../src/inventory.js'

function fixture(){
  const s=createGame({mode:'training',seed:44,teamSize:1,bots:false,difficulty:'normal'},[{id:'p',name:'Pilot',team:0}])
  const [p,target]=s.players
  const tick=(tactical?:TacticalInput,extra:Partial<Input>={})=>step(s,{p:{...neutral(),...extra,tactical}},1/30)
  const wait=(count:number)=>{for(let i=0;i<count;i++)tick()}
  return {s,p,target,tick,wait}
}

test('a sight ping freezes one visible actor position, never sends an actor id or follows it, then expires',()=>{
  const {s,p,target,tick,wait}=fixture()
  tick({op:'ping'})
  const original=structuredClone(s.tactics.p.ping)!
  assert.equal(original.kind,'enemy')
  assert.deepEqual(Object.keys(original).sort(),['expiresAt','kind','x','y','z'])
  assert.equal(s.events.length,0)
  target.x+=4
  tick({op:'ping'},{yaw:Math.PI})
  wait(70)
  assert.deepEqual(s.tactics[p.id].ping,original)
  wait(172)
  assert.deepEqual(s.tactics,{})
})

test('first contact stops at closed surfaces, vehicle bodies, friendly actors and smoke',()=>{
  for(const kind of ['door','open','vehicle','friend','smoke','blind']){
    const {s,p,target,tick}=fixture()
    if(kind==='door'||kind==='open'){
      const door=world('training').boxes.find(b=>b.kind==='door')!
      p.x=target.x=door.x
      p.z=door.z+1
      target.z=door.z-1
      if(kind==='open')s.doors[door.id]=true
    }
    if(kind==='vehicle')Object.assign(s.cars[0],{x:p.x,z:12})
    if(kind==='friend')Object.assign(s.players[2],{team:p.team,x:p.x,z:12})
    if(kind==='smoke')s.areas.push({x:p.x,y:p.y+1.6,z:12,kind:'smoke',owner:'a',radius:3,time:20})
    if(kind==='blind')p.flash=4
    tick({op:'ping'})
    const mark=s.tactics.p.ping!
    assert.equal(mark.kind,kind==='open'?'enemy':'location',kind)
    if(kind!=='blind')assert.ok(mark.z>target.z,kind)
  }
  const {s,p,tick}=fixture()
  s.players=[p]
  tick({op:'ping'},{pitch:1.4})
  const pin=s.tactics.p.ping!
  assert.ok(pin.kind==='location'&&Number.isFinite(pin.y)&&Math.abs(pin.z)<=world('training').radius)
})

test('loose items have independent markers; boxes and hidden piles never expose their contents',()=>{
  const {s,p,tick,wait}=fixture()
  const pile=spawnLoot(s,{x:0,y:p.y,z:15},'drink')
  tick({op:'ping'})
  wait(15)
  tick({op:'ping'},{pitch:-.203})
  assert.equal(s.tactics.p.ping?.kind,'enemy')
  assert.equal(s.tactics.p.loot?.item,'drink')
  assert.equal(s.tactics.p.loot?.lootId,pile.id)
  assert.equal(take(s,p,pile),true)
  tick()
  assert.equal(s.tactics.p.loot,undefined)
  assert.equal(s.tactics.p.ping?.kind,'enemy')
  wait(15)
  spawnLoot(s,{x:0,y:p.y,z:15},'aid',1,'cache-test')
  tick({op:'ping'},{pitch:-.203})
  assert.equal(s.tactics.p.loot,undefined)
  wait(15)
  const door=world('training').boxes.find(b=>b.kind==='door')!
  Object.assign(p,{x:door.x,z:door.z+2})
  spawnLoot(s,{x:door.x,y:p.y,z:door.z-.12},'med')
  tick({op:'ping'},{pitch:-.613})
  assert.equal(s.tactics.p.loot,undefined)
  assert.ok(s.tactics.p.ping!.z>=door.z)
})

test('map edits stay bounded and independent, respect a per-owner budget, and clear atomically',()=>{
  const {s,tick,wait}=fixture()
  tick({op:'marker',x:8,z:4})
  for(let i=0;i<MAX_WAYPOINTS+1;i++)tick({op:'waypoint',x:i,z:1})
  assert.deepEqual(s.markers.p,{x:8,z:4})
  assert.deepEqual(s.tactics.p.path,Array.from({length:MAX_WAYPOINTS},(_,x)=>({x,z:1})))
  tick({op:'marker',x:2,z:9})
  assert.deepEqual(s.markers.p,{x:8,z:4})
  wait(30)
  tick({op:'waypoint',x:2,z:3})
  assert.equal(s.tactics.p.path.length,MAX_WAYPOINTS)
  tick({op:'marker',x:NaN,z:4})
  tick({op:'marker',x:999,z:1})
  assert.deepEqual(s.markers.p,{x:8,z:4})
  tick({op:'marker',x:2,z:9})
  assert.deepEqual(s.markers.p,{x:2,z:9})
  assert.deepEqual(s.tactics,{})
  tick({op:'ping'})
  tick({op:'waypoint',x:2,z:2})
  const before=structuredClone(s)
  tick({op:'clear'})
  const echo=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.deepEqual(echo.tactics,{})
  assert.deepEqual(echo.markers,{})
})

test('marker ownership ends on elimination, forfeit, or takeover by a bot',()=>{
  for(const event of ['death','forfeit','bot']){
    const {s,p,tick}=fixture()
    tick({op:'ping'})
    tick({op:'marker',x:2,z:4})
    assert.ok(s.tactics.p&&s.markers.p)
    if(event==='forfeit')forfeit(s,p)
    else if(event==='death')p.alive=false
    else p.bot=true
    tick({op:'marker',x:10,z:20})
    assert.deepEqual(s.tactics,{})
    assert.deepEqual(s.markers,{})
  }
})
