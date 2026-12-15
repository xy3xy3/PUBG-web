import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,ground,mapId,neutral,step,world,type Config} from '../src/index.js'

const dt=1/30
const build=(brMap:'br'|'sanhok',teamSize:1|2|4,seed:number)=>{
  const options:Config={mode:'br',brMap,bots:true,teamSize,difficulty:'normal',seed}
  return createGame(options,[{id:'pilot',name:'Pilot',team:0}])
}

test('both islands start all three local queue sizes with the intended roster',()=>{
  for(const map of ['br','sanhok'] as const)for(const size of [1,2,4] as const){
    const state=build(map,size,91)
    assert.equal(mapId(state.config),map)
    assert.equal(state.players.length,100)
    assert.equal(state.players.filter(p=>p.bot).length,99)
    assert.equal(new Set(state.players.map(p=>p.id)).size,100)
    assert.equal(new Set(state.players.map(p=>p.name)).size,100)
    assert.ok(state.players.every(p=>p.name&&p.name.length<=16))
    const groups=new Map<number,number>()
    for(const p of state.players)groups.set(p.team,(groups.get(p.team)??0)+1)
    assert.equal(groups.size,100/size)
    assert.ok(Array.from(groups.values()).every(n=>n===size))
    assert.ok(state.players.every(p=>p.motion==='plane'))
    assert.ok(state.loot.length>20)
  }
})

test('new island has its own collision and loot; a selected local pilot can leave the plane and land',()=>{
  // A second human keeps a real local match alive without bot shots confounding the landing check.
  const state=createGame({mode:'br',brMap:'sanhok',bots:false,teamSize:1,difficulty:'normal',seed:23},
    [{id:'pilot',name:'Pilot',team:0},{id:'other',name:'Other',team:1}]),p=state.players[0]
  const island=world('sanhok'),legacy=world('br')
  assert.notDeepEqual(island.places,legacy.places)
  assert.notDeepEqual(island.boxes,legacy.boxes)
  assert.ok(island.places.length>=8)
  assert.ok(island.loot.every(o=>ground('sanhok',o.x,o.z)>.25))
  while(state.time<state.flight.duration*.42)step(state,{pilot:neutral()},dt)
  assert.equal(p.motion,'plane')
  step(state,{pilot:{...neutral(),actions:['interact']}},dt)
  assert.equal(p.motion,'fall')
  for(let n=0;n<24;n++)step(state,{pilot:neutral()},dt)
  step(state,{pilot:{...neutral(),actions:['interact']}},dt)
  assert.equal(p.motion,'chute')
  for(let n=0;n<2000&&p.motion==='chute';n++)step(state,{pilot:neutral()},dt)
  assert.ok(['ground','swim'].includes(p.motion),p.motion)
  assert.ok(p.alive)
  assert.ok(Math.abs(p.x)<island.radius&&Math.abs(p.z)<island.radius)
})

test('Monsoon routes keep dry endpoints and a nested sequence of circles finishing on land',async()=>{
  const {flightPlan}=await import('../src/flight.js')
  const {zonePlan,BLUE_ZONE_CLOSE_TIME}=await import('../src/zone.js')
  for(let seed=1;seed<=32;seed++){
    const path=flightPlan(seed,'sanhok')
    for(const p of [path.start,path.end])
      assert.ok(ground('sanhok',p.x,p.z)>1,`flight seed ${seed}`)
    let previous=zonePlan(seed,0,'sanhok').current
    for(let time=1;time<=BLUE_ZONE_CLOSE_TIME;time++){
      const next=zonePlan(seed,time,'sanhok').current
      assert.ok(Math.hypot(previous.x-next.x,previous.z-next.z)+next.radius<=previous.radius+1e-7,
        `circle isn't nested at ${seed}/${time}`)
      previous=next
    }
    assert.ok(ground('sanhok',previous.x,previous.z)>.4,`dry final ${seed}`)
  }
})

test('local terrain changes use new island heights, not old island shoreline or roads',async()=>{
  const {carveTerrain,terrainHeight}=await import('../src/terrain.js')
  const {mountainSite,sanhokBridges}=await import('../src/world.js')
  const state=build('sanhok',4,8)
  state.phase='playing'
  for(const p of [...sanhokBridges,...world('sanhok').places]){
    const {x,z}=p
    assert.equal(carveTerrain(state,{x,z,y:ground('sanhok',x,z)},'pickaxe'),false)
  }
  site: for(let x=-312;x<=312;x+=7)for(let z=-312;z<=312;z+=7){
    if(!mountainSite(x,z,3.2,'sanhok'))continue
    const y=ground('sanhok',x,z)
    if(!carveTerrain(state,{x,y,z},'pickaxe'))continue
    assert.ok(terrainHeight(state,x,z)<y)
    assert.equal(ground('sanhok',x,z),y,'the static map stays immutable')
    break site
  }
  assert.equal(state.terrainCuts?.length,1)
})

test('the legacy first island, players-only rooms and AI fill share a seeded map without changing supplies',()=>{
  for(const brMap of [undefined,'sanhok'] as const){
    const config:Config={mode:'br',brMap,teamSize:4,bots:false,difficulty:'normal',seed:91}
    const pilots=[{id:'lead',name:'Lead',team:0},{id:'last',name:'Last',team:24}]
    const humanOnly=createGame(config,pilots)
    const filled=createGame({...config,bots:true},pilots)
    assert.equal(mapId(humanOnly.config),brMap??'br')
    assert.equal(humanOnly.players.length,2)
    assert.ok(humanOnly.players.every(p=>!p.bot))
    assert.equal(filled.players.length,100)
    assert.equal(filled.players.filter(p=>p.bot).length,98)
    for(const team of [0,24])assert.equal(filled.players.filter(p=>p.team===team).length,4)
    assert.deepEqual(humanOnly.loot,filled.loot)
  }
})
