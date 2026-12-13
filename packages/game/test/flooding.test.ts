import assert from 'node:assert/strict'
import test from 'node:test'
import {accessibleTrunk,applyDelta,createGame,ground,makeDelta,neutral,predict,previewMotion,promptFor,
  refuelTarget,step,submerged,type Input} from '../src/index.js'
import {ride} from '../src/movement.js'
import {clear} from '../src/collision.js'

const dt=1/30
function coast(){
  const s=createGame({mode:'br',seed:3,bots:false,difficulty:'normal',teamSize:2},
    ['a','b','rival'].map((id,i)=>({id,name:id,team:i===2?1:0})))
  s.time=1
  s.phase='playing'
  const [a,b]=s.players,c=s.cars[0]
  Object.assign(c,{x:30,z:390,y:-.75,yaw:Math.PI/2,fuel:40})
  assert.ok(ride(s,a,c,0))
  const tick=(input:Partial<Input>={},other:Partial<Input>={})=>
    step(s,{a:{...neutral(),...input},b:{...neutral(),...other}},dt)
  return {s,a,b,c,tick}
}

test('a flooded car settles without power, replay matches its driver and reserve, delta preserves the wreck',()=>{
  const {s,a,c,tick}=coast(),pilot=structuredClone(a),before=structuredClone(s)
  const i={...neutral(),moveZ:1,moveX:1,sprint:true}
  for(let j=0;j<125;j++){
    const old={...c}
    const preview=previewMotion(s,a,i,dt,c)
    const prediction=predict(s,pilot,i,dt)
    assert.deepEqual(c,old)
    tick(i)
    assert.deepEqual(prediction,c)
    assert.deepEqual(preview.car,c)
    assert.equal(pilot.air,a.air)
    assert.equal(pilot.y,a.y)
    if(j===0)assert.equal(a.air,15)
  }
  assert.equal(c.flooded,true)
  assert.equal(c.y,ground('br',c.x,c.z))
  assert.deepEqual([c.speed,c.steer,c.boosting,c.fuel],[0,0,false,40])
  assert.ok(submerged(a)&&a.air!<15)
  assert.equal(promptFor(s,a),'Exit vehicle')
  a.bag.gasCan=1
  assert.equal(refuelTarget(s,a),undefined)
  assert.equal(accessibleTrunk(s,a),undefined)
  const updated=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.equal(updated.cars[0].flooded,true)
  assert.equal(updated.players[0].air,a.air)
})

test('leave underwater at depth, preserve oxygen, and never board or refuel a flooded hull',()=>{
  const {s,a,b,c,tick}=coast()
  assert.ok(ride(s,b,c,1))
  for(let j=0;j<90;j++)tick()
  const hp=b.hp
  b.air=.01
  const air=a.air!
  tick({actions:['interact']},{aim:'ads',fire:true})
  assert.equal(a.car,'')
  assert.equal(a.motion,'swim')
  assert.ok(submerged(a)&&a.air!<=air)
  assert.equal(b.aim,'hip')
  assert.ok(b.hp<hp)
  assert.equal(ride(s,a,c,2),false)
  assert.ok(clear(s,a.x,a.y,a.z,1.82))
  b.hp=.1
  tick()
  assert.ok(b.down&&b.alive)
  assert.equal(b.car,'')
  assert.equal(b.motion,'swim')
  assert.ok(clear(s,b.x,b.y,b.z,1.82))
  for(let j=0;j<135;j++)tick()
  assert.equal(a.air,15)
  assert.equal(c.y,ground('br',c.x,c.z))
})

test('shallow banks do not disable a land vehicle and empty flooded cars continue settling',()=>{
  const {s,a,c,tick}=coast()
  Object.assign(c,{x:369,z:0,y:ground('br',369,0)})
  tick({moveZ:1})
  assert.ok(!c.flooded&&c.speed>0)
  Object.assign(c,{x:30,z:390,y:-.75,speed:0})
  tick()
  assert.ok(c.flooded)
  tick({actions:['interact']})
  assert.ok(!a.car)
  const before=c.y
  for(let j=0;j<30;j++)tick()
  assert.ok(c.y<before-1)
  assert.ok(s.cars.includes(c))
})

test('all four occupants can leave the same tilted hull on a sloping shore in one tick',()=>{
  const ids=['a','b','c','d','rival']
  const s=createGame({mode:'br',seed:34,bots:false,difficulty:'normal',teamSize:4},
    ids.map((id,i)=>({id,name:id,team:i===4?1:0})))
  s.time=1
  s.phase='playing'
  const c=s.cars[0],yaw=7*Math.PI/36,x=390*Math.sin(yaw),z=-390*Math.cos(yaw)
  Object.assign(c,{x,z,y:ground('br',x,z),yaw,speed:12})
  const riders=s.players.slice(0,4)
  riders.forEach((p,seat)=>assert.ok(ride(s,p,c,seat)))
  for(let j=0;j<180&&!c.flooded;j++)step(s,{a:{...neutral(),moveZ:1}},dt)
  assert.ok(c.flooded)
  for(let j=0;j<120;j++)step(s,{},dt)
  const exit:Input={...neutral(),actions:['interact']}
  step(s,{a:exit,b:exit,c:exit,d:exit},dt)
  for(const p of riders){
    assert.equal(p.car,'')
    assert.ok(clear(s,p.x,p.y,p.z,1.82))
    for(const q of riders)if(p!==q)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=.68)
  }
})
