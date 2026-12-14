import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,fleet,hasRoadTires,inletBridge,makeDelta,neutral,predict,previewMotion,
  promptFor,refuelTarget,step,submerged,terrainHeight,trunkCapacity,type Input} from '../src/index.js'
import {obstructed} from '../src/collision.js'
import {ride} from '../src/movement.js'
import {hurtTire} from '../src/tires.js'

const dt=1/30
function launch(){
  const s=createGame({mode:'br',seed:34,bots:false,difficulty:'normal',teamSize:4},
    ['a','b','c','d','e'].map((id,i)=>({id,name:id,team:i===4?1:0})))
  s.phase='playing'
  s.time=0
  const c=s.cars.find(v=>v.kind==='boat')!,p=s.players[0]
  Object.assign(p,{x:c.x+1.84,y:-1.22,z:c.z,motion:'swim'})
  const tick=(i:Partial<Input>={})=>step(s,{a:{...neutral(),...i}},dt)
  return {s,c,p,tick}
}

test('BR has distinct, deterministic ocean and inlet launches with fuel, no road tires or trunk',()=>{
  const {s}=launch()
  const boats=s.cars.filter(c=>c.kind==='boat')
  assert.equal(boats.length,10)
  assert.deepEqual(boats,launch().s.cars.filter(c=>c.kind==='boat'))
  assert.equal(new Set(s.cars.map(c=>c.id)).size,s.cars.length)
  for(const c of boats){
    assert.equal(obstructed(s,c),false)
    assert.ok(terrainHeight(s,c.x,c.z)<-1.25)
    assert.ok(c.fuel!>=25&&c.fuel!<=85)
    assert.equal(hasRoadTires(c),false)
    assert.equal(trunkCapacity(c),0)
    hurtTire(c,0,10)
    assert.equal(c.tires,undefined)
  }
  for(const mode of ['training','tdm','ffa'] as const){
    const game=createGame({...s.config,mode,teamSize:1},[{id:'a',name:'a',team:0}])
    assert.equal(game.cars.filter(c=>c.kind==='boat').length,mode==='training'?1:0)
  }
})

test('swim up to board, never while underwater; seats and air survive a four-person launch and exit',()=>{
  const {s,c,p,tick}=launch()
  p.y=-2.1
  p.air=7
  assert.equal(promptFor(s,p),'')
  tick({actions:['interact'],dive:true})
  assert.equal(p.car,'')
  p.y=-1.22
  assert.equal(promptFor(s,p),'Enter vehicle: Motorboat (0/4)')
  const input:Input={...neutral(),actions:['interact'],moveZ:1}
  const local=structuredClone(p),preview=predict(s,local,input,dt)
  assert.equal(c.speed,0)
  assert.equal(p.car,'')
  tick(input)
  assert.equal(p.car,c.id)
  assert.deepEqual(preview,c)
  assert.deepEqual([local.car,local.y,local.z,local.air],[p.car,p.y,p.z,p.air])
  assert.ok(!submerged(p)&&p.air!>7)
  for(let k=1;k<=3;k++)assert.ok(ride(s,s.players[k],c,k))
  const other=s.players[4]
  Object.assign(other,{x:c.x+1.85,y:-1.22,z:c.z,motion:'swim'})
  assert.equal(promptFor(s,other),'')
  c.speed=9
  tick({actions:['interact']})
  assert.equal(p.car,c.id)
  c.speed=0
  p.bag.gasCan=1
  assert.equal(refuelTarget(s,p),c)
  const actions:Input={...neutral(),actions:['interact']}
  step(s,{a:actions,b:actions,c:actions,d:actions},dt)
  for(const v of s.players.slice(0,4)){
    assert.equal(v.car,'')
    assert.equal(v.motion,'swim')
    assert.equal(v.y,-1.22)
    assert.ok(s.players.every(o=>v===o||Math.hypot(o.x-v.x,o.z-v.z)>.67))
  }
})

test('authoritative navigation, previews and replay match through boost, steering, braking and fuel exhaustion',()=>{
  const {s,c,p,tick}=launch()
  c.yaw=Math.PI/2 // along the coast, not into the map boundary
  assert.ok(ride(s,p,c,0))
  const before=structuredClone(s),local=structuredClone(p),start=c.fuel!
  for(let n=0;n<190;n++){
    const i={...neutral(),moveZ:1,sprint:n>=80,moveX:n>120?.8:0,brake:n>=155}
    const old={...c}
    const predicted=predict(s,local,i,dt),frame=previewMotion(s,p,i,dt,c)
    assert.deepEqual(c,old)
    tick(i)
    assert.deepEqual(c,predicted)
    assert.deepEqual(c,frame.car)
    assert.equal(c.y,before.cars.find(v=>v.id===c.id)!.y)
    if(n===79)assert.equal(c.speed,fleet.boat.cruise)
    if(n===120)assert.equal(c.speed,fleet.boat.max)
  }
  assert.ok(c.yaw>0&&c.fuel!<start)
  const after=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.deepEqual(after.cars,JSON.parse(JSON.stringify(s.cars)))
  c.fuel=0
  c.speed=0
  tick({moveZ:1,sprint:true})
  assert.equal(c.speed,0)
  assert.ok(!c.boosting&&!c.flooded)
})

test('boats travel under the bridge, cannot drive up the beach and can back away',()=>{
  const {s,c,p,tick}=launch()
  const {x,z}=inletBridge
  Object.assign(c,{x,z:z+10,speed:13})
  assert.ok(ride(s,p,c,0))
  for(let n=0;n<36;n++)tick({moveZ:1})
  assert.ok(c.z<z-8&&c.y<0)
  c.x=0;c.z=-405;c.yaw=Math.PI
  for(let n=0;n<150;n++)tick({moveZ:1})
  assert.equal(c.speed,0)
  assert.ok(terrainHeight(s,c.x,c.z)<-.75&&!c.flooded)
  const end=c.z
  for(let n=0;n<20;n++)tick({moveZ:-1})
  assert.ok(c.z<end&&c.speed<0)
})
