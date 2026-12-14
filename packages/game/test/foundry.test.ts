import test from 'node:test'
import assert from 'node:assert/strict'
import { architecture, createGame, neutral, predict, mapId, world, ground, canSee, type Player, type State } from '../src/index.js'
import { clear } from '../src/collision.js'

function foundry() {
  const s=createGame({mode:'tdm',arena:'foundry',seed:811,bots:true,difficulty:'normal',teamSize:5},[])
  s.time=0
  s.phase='playing'
  return s
}

function travel(s:State,p:Player,x:number,z:number) {
  const ticks=Math.ceil(30*Math.hypot(x-p.x,z-p.z)/5.98)+15
  let highest=p.y
  for(let k=0;k<ticks && Math.hypot(x-p.x,z-p.z)>.21;k++) {
    const yaw=Math.atan2(x-p.x,p.z-z)
    predict(s,p,{...neutral(),yaw,moveZ:1,sprint:true},1/30)
    assert.ok(s.players.every(q=>q.id===p.id||Math.hypot(q.x-p.x,q.z-p.z)>.64-1e-6))
    highest=Math.max(highest,p.y)
  }
  assert.ok(Math.hypot(x-p.x,z-p.z)<.25,'route to ('+x+', '+z+') blocked at ('+p.x+', '+p.z+')')
  return highest
}

test('Foundry: team spawns are set back from opposing sight lines and elevated overlooks',()=>{
  const s=foundry()
  assert.equal(mapId(s.config),'foundry')
  assert.notEqual(world('foundry'),world('tdm'))
  assert.equal(s.players.length,10)
  assert.equal(s.players.filter(p=>p.team===0).length,5)
  for(const p of s.players) {
    assert.ok(clear(s,p.x,p.y,p.z,1.82))
    for(const rival of s.players.filter(v=>v.team!==p.team)) assert.equal(canSee(s,rival,p),false)
    for(const x of [-10,0,10]) for(const z of [-34,-23,-17,0,17,23,34]) {
      const y=z===0?8:ground('foundry',x,z)
      assert.equal(canSee(s,{...p,x,y,z},p),false)
    }
  }
})

test('Foundry: all ten spawns reach the gantry, the upper ramp and the lower crossing on foot',()=>{
  const s=foundry()
  for(const actor of s.players) {
    const side=actor.team===0?-1:1
    for(const lane of [-17,17]) {
      const p=structuredClone(actor)
      // Leave the occupied spawn row before turning across the other four players.
      travel(s,p,44*side,p.z)
      travel(s,p,actor.x,lane)
      travel(s,p,-p.x,lane)
      assert.ok(Math.abs(p.y-ground('foundry',p.x,p.z))<.01)
    }
    const p=structuredClone(actor)
    const z=p.z<0?-6:6
    travel(s,p,44*side,p.z)
    travel(s,p,actor.x,z)
    travel(s,p,36.5*side,z)
    travel(s,p,36.5*side,0)
    assert.equal(travel(s,p,-35*side,0),8)
    assert.equal(p.y,4.5)
  }
})

test('Foundry: the underpass is walkable independently of the gantry, doors and loot are reachable',()=>{
  const s=foundry(),p=s.players[0]
  Object.assign(p,{x:0,z:-32,y:9})
  travel(s,p,0,0)
  assert.equal(p.y,4.5)
  assert.equal(travel(s,p,0,35),4.5)
  assert.equal(p.y,2.5)
  assert.ok(s.loot.length>=25)
  for(const item of s.loot) {
    assert.ok(clear(s,item.x,item.y,item.z,1.82))
    assert.equal(item.y,ground('foundry',item.x,item.z))
  }
  for(const b of architecture('foundry')) {
    const door=b.parts.find(v=>v.kind==='door')!
    Object.assign(p,{x:b.x,z:door.z+1.3*b.front,y:b.y,vx:0,vz:0})
    s.doors[door.id]=true
    travel(s,p,b.x,b.z)
    if (b.levels>1) {
      const landing=b.z-b.front*(b.d/2-1.3)
      travel(s,p,b.x-4,landing)
      travel(s,p,b.x+4,landing)
      assert.equal(p.y,b.y+b.h)
    }
  }
})
