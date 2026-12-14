import test from 'node:test'
import assert from 'node:assert/strict'
import {
  botInput,clearSandboxSpawns,createGame,createSandboxGame,fleet,guns,items,nearby,promptFor,
  removeSandboxPlayer,SANDBOX_LIMITS,sandboxCounts,setSandboxFlight,spawnSandbox,step,
  terrainHeight,terrainRoadHeight,type SandboxSpawn,type State
} from '../src/index.js'
import {botSkill} from '../src/botSkill.js'
import {clear,obstructed,touchesCar} from '../src/collision.js'
import {eliminatePlayer} from '../src/combat.js'
import {take} from '../src/inventory.js'
import {afloat} from '../src/motorboat.js'

const config={mode:'br',bots:false,difficulty:'normal',teamSize:1,seed:5} as const
const human={id:'pilot',name:'Visitor',team:0}
const empty={vehicle:0,weapon:0,npc:0}
const npc={kind:'npc',id:'hard'} as const
const car={kind:'vehicle',id:'sedan'} as const
const supply={kind:'weapon',id:'pulse'} as const
const game=(brMap:'br'|'sanhok'='br')=>createSandboxGame({...config,brMap},human)

test('sandbox spawn requests require live, registered actors, not config fields or a snapshot',()=>{
  const normal=createGame(config,[human])
  normal.phase='playing'
  const s=game()
  assert.ok(spawnSandbox(s,npc))
  for(const other of [normal,structuredClone(s)]){
    Object.assign(other.config,{sandbox:true})
    const n=other.players.length
    assert.equal(spawnSandbox(other,npc),false)
    clearSandboxSpawns(other)
    assert.equal(other.players.length,n)
    assert.deepEqual(sandboxCounts(other),empty)
  }
  assert.equal(spawnSandbox(s,car,s.players[1].id),false)
  assert.equal(spawnSandbox(s,car,'missing'),false)
  for(const req of [null,{}, {kind:'npc',id:'unknown'}, {kind:'weapon',id:'__proto__'},
    {kind:'vehicle',id:'constructor'}, {kind:'npc',id:{}},{kind:'unknown',id:'normal'}])
    assert.equal(spawnSandbox(s,req as SandboxSpawn),false)
  s.phase='over'
  assert.equal(spawnSandbox(s,npc),false)
  assert.deepEqual(sandboxCounts(s),{...empty,npc:1})
})

for(const brMap of ['br','sanhok'] as const){
  test(brMap+': limits bound all three groups, clearing restores the original scene',()=>{
    const s=game(brMap)
    const cars=s.cars.slice(),loot=s.loot.slice(),players=s.players.slice()
    for(const request of [car,npc,supply]){
      for(let n=0;n<SANDBOX_LIMITS[request.kind];n++)assert.ok(spawnSandbox(s,request),request.kind)
      assert.equal(spawnSandbox(s,request),false)
    }
    assert.deepEqual(sandboxCounts(s),SANDBOX_LIMITS)
    assert.equal(new Set(s.cars.map(c=>c.id)).size,s.cars.length)
    assert.equal(new Set(s.players.map(p=>p.id)).size,s.players.length)
    assert.equal(new Set(s.loot.map(l=>l.id)).size,s.loot.length)
    for(const c of s.cars.slice(cars.length)){
      assert.ok(/^car\d{1,5}$/.test(c.id))
      assert.ok(!obstructed(s,c))
      assert.ok(!s.players.some(p=>touchesCar(c,p)))
    }
    for(const p of s.players.slice(players.length)){
      assert.ok(clear(s,p.x,p.y,p.z,1.82))
      assert.ok(s.players.every(q=>q===p||Math.hypot(p.x-q.x,p.z-q.z)>.7))
    }
    clearSandboxSpawns(s)
    assert.deepEqual(sandboxCounts(s),empty)
    assert.deepEqual(s.cars,cars)
    assert.deepEqual(s.loot,loot)
    assert.deepEqual(s.players,players)
  })

  test(brMap+': an open spawn is in interact range; diagonal slopes must support every corner',()=>{
    const s=game(brMap),p=s.players[0]
    for(const id of Object.keys(fleet)){
      if(id==='raft'||id==='boat')continue
      assert.ok(spawnSandbox(s,{kind:'vehicle',id}))
      assert.match(promptFor(s,p),/^Enter vehicle:/)
      clearSandboxSpawns(s)
    }
    // These ridges pass a four-compass-point check but not a rotated
    // footprint; the search must find a safe nearby alternative.
    const [x,z,yaw]=brMap==='br'?[-197,-279,11*Math.PI/6]:[89,148,Math.PI/2]
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    assert.ok(setSandboxFlight(s,true))
    Object.assign(p,{x:x-3.05*sn,z:z+3.05*cs,y:180,yaw})
    assert.ok(spawnSandbox(s,car))
    const c=s.cars.at(-1)!
    for(const w of [-1,0,1])for(const l of [-2.1,0,2.1]){
      const y=terrainRoadHeight(s,c.x+w*cs+l*sn,c.z+w*sn-l*cs)
      assert.ok(y>0&&Math.abs(y-c.y)<.8)
    }
  })

  test(brMap+': free-flight placement checks land, sea and altitude for the whole fleet',()=>{
    const s=game(brMap),p=s.players[0]
    assert.ok(setSandboxFlight(s,true))
    p.y=180
    for(const id of Object.keys(fleet)){
      const water=id==='boat'||id==='raft'
      assert.equal(spawnSandbox(s,{kind:'vehicle',id}),!water,id)
      if(!water){
        const c=s.cars.at(-1)!
        assert.equal(c.y,terrainHeight(s,c.x,c.z))
        assert.equal(c.kind,id)
        assert.ok(c.hp>0)
      }
      clearSandboxSpawns(s)
    }
    assert.ok(spawnSandbox(s,npc))
    assert.ok(spawnSandbox(s,supply))
    for(const at of [s.players.at(-1)!,s.loot.at(-1)!])
      assert.equal(at.y,terrainHeight(s,at.x,at.z))
    clearSandboxSpawns(s)
    Object.assign(p,{x:-420,z:-405})
    assert.equal(spawnSandbox(s,npc),false)
    assert.equal(spawnSandbox(s,supply),false)
    assert.equal(spawnSandbox(s,car),false)
    for(const id of ['boat','raft']){
      assert.ok(spawnSandbox(s,{kind:'vehicle',id}))
      assert.ok(afloat(s,s.cars.at(-1)!))
    }
  })
}

test('private room actions follow the chosen member; clearing preserves seated riders, cargo and taken items',()=>{
  const s=createSandboxGame(config,[human,{...human,id:'next'}])
  const guest=s.players[1]
  Object.assign(guest,{x:-54,z:48,y:terrainHeight(s,-54,48)})
  assert.ok(spawnSandbox(s,supply,guest.id))
  const [drop,spare]=s.loot.slice(-2)
  assert.ok(nearby(s,guest).includes(drop))
  assert.ok(!nearby(s,s.players[0]).includes(drop))
  assert.ok(take(s,guest,drop))
  assert.equal(sandboxCounts(s).weapon,1)
  assert.equal(spare.item,guns[drop.item].ammo)
  assert.ok(take(s,guest,spare))
  assert.equal(sandboxCounts(s).weapon,0)
  assert.ok(removeSandboxPlayer(s,human.id))
  assert.equal(spawnSandbox(s,car,human.id),false)
  assert.ok(spawnSandbox(s,car,guest.id))
  const ride=s.cars.at(-1)!
  guest.car=ride.id
  clearSandboxSpawns(s)
  assert.ok(s.cars.includes(ride))
  guest.car=''
  ride.trunk=[{...drop,id:'cargo'}]
  clearSandboxSpawns(s)
  assert.ok(s.cars.includes(ride))
  ride.trunk=[]
  clearSandboxSpawns(s)
  assert.ok(!s.cars.includes(ride))
  assert.equal(guest.slots[1]?.id,drop.item)
  assert.ok(guest.bag[spare.item]>0)
})

test('every catalog entry yields a reachable regular pickup, including tools',()=>{
  for(const id of Object.keys(items)){
    const s=game(),p=s.players[0],before=s.loot.length
    assert.ok(spawnSandbox(s,{kind:'weapon',id}),id)
    const l=s.loot[before]
    assert.equal(l.item,id)
    assert.ok(nearby(s,p).includes(l),id)
    assert.ok(take(s,p,l),id)
  }
})

test('AI levels seed ordinary bot memory without changing room difficulty; retired NPCs do not accumulate',t=>{
  t.mock.method(Math,'random',()=>.5)
  const s:State=game()
  const ids=new Set<string>()
  for(const id of ['easy','normal','hard'] as const){
    assert.ok(spawnSandbox(s,{kind:'npc',id}))
    const bot=s.players.at(-1)!
    assert.equal(s.players.length,2)
    assert.equal(bot.motion,'ground')
    assert.ok(bot.bot&&bot.team!==s.players[0].team&&!ids.has(bot.id))
    ids.add(bot.id)
    bot.yaw+=.68
    const input=botInput(s,bot,1/30)
    assert.ok(Math.abs(input.yaw-bot.yaw+botSkill(id,s.config.seed,bot.id).turn/30)<1e-8)
    assert.equal(s.config.difficulty,'normal')
    step(s,{},1/30)
    eliminatePlayer(s,bot,'','test')
    assert.equal(sandboxCounts(s).npc,0)
    assert.equal(s.phase,'playing')
  }
  clearSandboxSpawns(s)
  assert.equal(s.players.length,1)
  assert.ok(!s.loot.some(l=>l.container?.startsWith('cache-bot')))
})
