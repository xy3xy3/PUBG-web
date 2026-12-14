import assert from 'node:assert/strict'
import test from 'node:test'
import {BLUE_ZONE_CLOSE_TIME,createGame,createSandboxGame,defaultKit,forfeit,ground,mapId,neutral,removeSandboxPlayer,sandboxPlayer,step,world,type Config} from '../src/index.js'
import {clear} from '../src/collision.js'
import {damage,eliminatePlayer} from '../src/combat.js'
import {ride} from '../src/movement.js'

const config:Config={mode:'br',teamSize:4,bots:true,difficulty:'normal',seed:219}
const pilot={id:'pilot',team:2,name:'Pilot',kit:{...defaultKit(),appearance:'female' as const}}
const guest={id:'guest',team:3,name:'Guest'}
const dt=1/30

for(const brMap of ['br','sanhok'] as const){
  test('sandbox starts on clear ground and outlasts the circle on '+brMap,()=>{
    const cfg={...config,brMap}
    const s=createSandboxGame(cfg,pilot)
    const p=sandboxPlayer(s)!
    assert.equal(mapId(s.config),brMap)
    assert.equal(s.config.bots,false)
    assert.equal(s.config.teamSize,1)
    assert.equal(s.players.length,1)
    assert.equal(p.appearance,'female')
    assert.equal(p.team,0)
    assert.equal(p.motion,'ground')
    assert.ok(p.y>0&&clear(s,p.x,p.y,p.z,2))
    assert.equal(p.y,ground(brMap,p.x,p.z))
    assert.equal(s.time,0)
    assert.equal(s.phase,'playing')
    assert.deepEqual(cfg,{...config,brMap})
    assert.equal(pilot.team,2)
    const original=createGame({...cfg,bots:false,teamSize:1},[pilot])
    assert.deepEqual(s.loot,original.loot)
    assert.deepEqual(s.cars,original.cars)
    const zone={...s.zone}
    assert.ok(zone.radius>=world(brMap).radius*Math.SQRT2)
    const z=p.z
    step(s,{pilot:{...neutral(),moveZ:1}},dt)
    assert.ok(p.z<z)
    for(let n=0;n<(BLUE_ZONE_CLOSE_TIME+1)*30;n++)step(s,{},dt)
    assert.equal(s.phase,'playing')
    assert.equal(s.remaining,0)
    assert.equal(s.winner,null)
    assert.equal(s.endReason,undefined)
    assert.deepEqual(s.zone,zone)
    assert.deepEqual(s.scores,[0,0])
    assert.ok(!s.loot.some(l=>l.container?.startsWith('drop')))
    assert.equal(p.hp,100)
    assert.equal(p.placement,undefined)
  })
}

test('sandbox authority belongs only to known players in the original session',()=>{
  const s=createSandboxGame(config,pilot)
  const p=sandboxPlayer(s)!
  assert.equal(sandboxPlayer(s,'unknown'),undefined)
  assert.equal(sandboxPlayer({...s}),undefined)
  assert.equal(sandboxPlayer(structuredClone(s)),undefined)
  const copy={...p}
  s.players[0]=copy
  assert.equal(sandboxPlayer(s,p.id),undefined)
  s.players[0]=p
  const lookalike={...s.config,sandbox:true}
  const ordinary=createGame(lookalike,[pilot])
  assert.equal(sandboxPlayer(ordinary),undefined)
  assert.equal(removeSandboxPlayer(ordinary,p.id),false)
  assert.equal(ordinary.players[0].motion,'plane')
  assert.equal(ordinary.phase,'countdown')
  ordinary.time=-dt
  step(ordinary,{},dt)
  assert.equal(ordinary.phase,'over')
  assert.equal(ordinary.endReason,'survival')
  damage(ordinary,ordinary.players[0],4,'','water')
  assert.equal(ordinary.players[0].hp,96)
})

test('private sandbox places four humans apart and does not grant NPC privileges',()=>{
  const humans=[guest,pilot,{...guest,id:'third'},{...guest,id:'fourth'}]
  const s=createSandboxGame(config,humans)
  assert.equal(humans[0],guest)
  assert.equal(sandboxPlayer(s)?.id,guest.id)
  assert.equal(s.players.length,4)
  for(const p of s.players){
    assert.equal(sandboxPlayer(s,p.id),p)
    assert.equal(p.team,0)
    assert.ok(s.players.every(o=>o===p||Math.hypot(o.x-p.x,o.z-p.z)>1))
    damage(s,p,150,'','water')
    eliminatePlayer(s,p,'','forfeit')
    assert.equal(p.hp,100)
    assert.equal(p.alive,true)
    assert.equal(p.deaths,0)
  }
  const npc={...s.players[1],id:'bot',bot:true,team:1}
  s.players.push(npc)
  assert.equal(sandboxPlayer(s,npc.id),undefined)
  damage(s,npc,150,'','water')
  step(s,{},dt)
  assert.equal(npc.alive,false)
  assert.equal(npc.placement,undefined)
  assert.equal(s.phase,'playing')
  assert.throws(()=>createSandboxGame(config,[]))
  assert.throws(()=>createSandboxGame(config,[pilot,pilot]))
  assert.throws(()=>createSandboxGame(config,[...humans,{...guest,id:'fifth'}]))
})

test('leaving a sandbox frees the seat without dropping loot or ending another player’s session',()=>{
  const s=createSandboxGame(config,[pilot,guest])
  const [a,b]=s.players,c=s.cars[0]
  const before=s.loot.length
  assert.ok(ride(s,a,c,0)&&ride(s,b,c,1))
  c.speed=4
  c.ignitionDriver=a.id
  c.ignitionHold=.1
  c.launch={driver:a.id,held:.3}
  s.markers[a.id]={x:0,z:0}
  s.tactics[a.id]={path:[]}
  assert.ok(removeSandboxPlayer(s,a.id))
  assert.equal(removeSandboxPlayer(s,a.id),false)
  assert.equal(sandboxPlayer(s,a.id),undefined)
  assert.equal(sandboxPlayer(s),b)
  assert.equal(s.markers[a.id],undefined)
  assert.equal(s.tactics[a.id],undefined)
  assert.equal(c.ignitionDriver,undefined)
  assert.equal(c.ignitionHold,undefined)
  assert.equal(c.launch,undefined)
  assert.equal(c.speed,4)
  assert.equal(b.car,c.id)
  assert.equal(b.seat,1)
  assert.ok(ride(s,b,c,0))
  step(s,{},dt)
  assert.equal(s.loot.length,before)
  assert.equal(s.phase,'playing')
  forfeit(s,b)
  assert.equal(s.players.length,0)
  assert.equal(s.winner,null)
  assert.equal(s.endReason,undefined)
})
