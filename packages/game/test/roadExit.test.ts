import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,makeDelta,neutral,predict,promptFor,step,type Car,type Input} from '../src/index.js'
import {exitPoint,ride} from '../src/movement.js'

const dt=1/30
const leave:Input={...neutral(),actions:['interact']}
function setup(speed:number,kind:Car['kind']='sedan',seat=0){
  const s=createGame({mode:'training',seed:3,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Rider',team:0}])
  const p=s.players[0],c=s.cars[0]
  Object.assign(c,{speed,kind})
  assert.ok(ride(s,p,c,seat))
  return {s,c,p}
}

test('at a displayed 60, the driver or passenger dismounts on both peers but only the server charges HP once',()=>{
  for(const [kind,seat] of [['sedan',0],['coupe',1],['rover',3],['buggy',1]] as const){
    const {s,c,p}=setup(60/3.6,kind,seat)
    assert.equal(promptFor(s,p),'Exit vehicle (fall damage)')
    const before=structuredClone(s),local=structuredClone(p),z=c.z
    assert.equal(predict(s,local,leave,dt),undefined)
    assert.deepEqual(s,before)
    assert.equal(local.hp,100)
    step(s,{p:leave},dt)
    assert.deepEqual([p.x,p.y,p.z,p.car,p.motion],[local.x,local.y,local.z,local.car,local.motion])
    assert.deepEqual([p.car,p.motion,p.stance,p.alive,p.down,p.hp],['','ground','stand',true,false,9])
    assert.ok(c.z<z&&c.speed>0)
    const client=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
    assert.deepEqual([client.players[0].car,client.players[0].hp,client.cars[0].z],['',9,c.z])
    assert.equal(client.events.filter(e=>e.kind==='hit'&&e.target===p.id&&e.item==='crash').length,1)
    step(s,{p:neutral()},dt)
    assert.equal(p.hp,9)
  }
})

test('a low-speed exit is free, faster exits cost more and an injured rider can be eliminated',()=>{
  for(const [speed,hp] of [[8,100],[12,81],[60.4/3.6,9]]){
    const {s,p}=setup(speed)
    step(s,{p:leave},dt)
    assert.equal(p.car,'')
    assert.equal(p.hp,hp)
  }
  const {s,p}=setup(60/3.6)
  p.hp=50
  step(s,{p:leave},dt)
  assert.ok(!p.alive&&!p.car)
})

test('the HUD and exit path agree on the upper limit, other vehicles, airborne state and rollover',()=>{
  for(const kind of ['sedan','glider','bike','boat','raft','motorcycle'] as const){
    const {s,c,p}=setup(kind==='sedan'?61/3.6:9,kind)
    assert.equal(promptFor(s,p),'Slow down to exit')
    assert.equal(exitPoint(s,p,c),undefined)
    if(kind==='sedan'){
      step(s,{p:leave},dt)
      assert.equal(p.car,c.id)
      assert.equal(p.hp,100)
    }
  }
  const {s,c,p}=setup(15)
  c.airborne=true
  assert.equal(exitPoint(s,p,c),undefined)
  c.airborne=false
  c.flip=.3
  assert.equal(exitPoint(s,p,c),undefined)
  c.flooded=true
  assert.equal(promptFor(s,p),'Exit vehicle')
})

test('a moving car cannot release riders through blocked exits or into its reversing path',()=>{
  const {s,c,p}=setup(15)
  for(const side of [-1,1])for(const row of [-1,1]){
    s.players.push({...p,id:side+':'+row,car:'',motion:'ground',x:c.x+1.85*side,z:c.z+.47*row})
  }
  assert.equal(exitPoint(s,p,c)?.z,c.z+2.9)
  c.speed=-10
  assert.equal(promptFor(s,p),'Exit blocked')
  c.speed=15
  s.players.push({...p,id:'rear',car:'',motion:'ground',x:c.x,z:c.z+2.9})
  assert.equal(promptFor(s,p),'Exit blocked')
  const local=structuredClone(p)
  predict(s,local,leave,dt)
  assert.equal(local.car,c.id)
  assert.equal(local.hp,100)
})
