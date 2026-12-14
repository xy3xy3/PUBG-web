import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,neutral,predict,previewMotion,step} from '../src/index.js'
import {ride,settleVehicles} from '../src/movement.js'

const dt=1/30
// Isolate a single swept contact on a flat, clear section of the practice runway.
function encounter(kph:number,offset=0,moto=false){
  const s=createGame({mode:'training',seed:3,bots:false,difficulty:'normal',teamSize:1},
    [{id:'driver',name:'Pilot',team:0}])
  const [p,target]=s.players
  const c=s.cars.find(v=>v.kind===(moto?'motorcycle':'rover'))!
  s.cars=[c]
  s.players=[p,target]
  Object.assign(c,{x:-64,z:31,y:3.5,yaw:Math.PI/2,speed:kph/3.6})
  assert.ok(ride(s,p,c,0))
  Object.assign(target,{x:c.x+Math.sign(kph)*(moto?1.5:2.43),y:c.y,z:c.z+offset,protection:0})
  function tick(){
    const input=neutral(),before=structuredClone(s)
    const projected=previewMotion(s,p,input,dt,c)
    const replay=predict(s,structuredClone(p),input,dt)
    assert.deepEqual(s,before)
    step(s,{driver:input},dt)
    assert.deepEqual(c,replay)
    assert.deepEqual(c,projected.car)
  }
  return {s,c,p,target,tick}
}

test('arcade contact points ramp from a blocked crawl through a partial hit to a full bar',()=>{
  for(const [speed,min,max] of [[8,0,0],[12,10,25],[20,65,75],[25,100,100],[30,100,100]]){
    const {c,p,target,tick}=encounter(speed)
    tick()
    const spent=100-target.hp
    assert.ok(spent>=min&&spent<=max,speed+': '+spent)
    assert.equal(p.damage,spent)
    if(!spent)assert.equal(c.speed,0)
    assert.equal(p.kills,Number(spent===100))
  }
})

test('outer contacts stay glancing on either side, in reverse, and on the narrower motorcycle',()=>{
  for(const moto of [false,true])for(const speed of [30,-30,90]){
    for(const side of [-1,1]){
      const {p,target,tick}=encounter(speed,side*(moto?.68:1.25),moto)
      tick()
      assert.ok(p.damage>0&&p.damage<40)
      assert.ok(target.alive)
    }
  }
})

test('a multi-sweep elimination replicates the tagged overlap once and does not trap the car',()=>{
  const {s,c,p,target,tick}=encounter(85)
  tick()
  assert.equal(target.alive,false)
  assert.equal(target.eliminatedBy,p.id)
  assert.deepEqual(c.contacts,[target.id])
  const x=c.x
  c.speed=2
  tick()
  assert.ok(c.x>x&&c.speed>0)
  for(const kind of ['bodyContact','hit','kill']){
    const events=s.events.filter(e=>e.kind===kind&&e.target===target.id&&e.item==='vehicle')
    assert.equal(events.length,1)
    assert.equal(events[0].owner,p.id)
  }
})

test('a full contact respects teammates, spawn protection and an occupied passenger seat',()=>{
  for(const mode of ['ally','protected','passenger']){
    const {s,p,c,target,tick}=encounter(30)
    if(mode==='ally')target.team=p.team
    if(mode==='protected')target.protection=1
    if(mode==='passenger')assert.ok(ride(s,target,c,1))
    tick()
    assert.equal(target.hp,100)
    assert.equal(p.damage,0)
    assert.ok(!s.events.some(e=>e.kind==='bodyContact'))
    if(mode==='ally')assert.equal(c.speed,0)
  }
})

test('a squad knockdown cannot be spent twice in the same contact',()=>{
  const s=createGame({mode:'br',seed:3,bots:false,difficulty:'normal',teamSize:2},
    ['driver','target','ally'].map((id,i)=>({id,name:id,team:i?1:0})))
  const [p,target]=s.players,c=s.cars[0]
  Object.assign(c,{x:20,z:168,y:8,yaw:Math.PI/2,speed:30/3.6})
  Object.assign(target,{x:22.43,z:c.z,y:c.y,motion:'ground',protection:0})
  assert.ok(ride(s,p,c,0))
  for(let i=0;i<10;i++)settleVehicles(s,{driver:neutral()},dt)
  assert.ok(target.alive&&target.down)
  assert.equal(target.hp,80)
  assert.equal(target.knockedBy,p.id)
  assert.equal(p.damage,100)
  assert.equal(p.kills,0)
  assert.equal(s.events.filter(e=>e.kind==='down').length,1)
})
