import test from 'node:test'
import assert from 'node:assert/strict'
import {carPoint,createGame,eye,neutral,predict,seatPose,step,type Input} from '../src/index.js'
import {ride} from '../src/movement.js'
import {atCar} from '../src/collision.js'

const dt=1/30
const setup=()=>{
  const s=createGame({mode:'training',bots:false,difficulty:'normal',teamSize:1,seed:4},[{id:'p',name:'A',team:0}])
  const c=s.cars.find(v=>v.kind==='buggy')!,p=s.players[0]
  return {s,c,p}
}

test('two buggy riders have disjoint centreline positions, even tilted, and can leave independently',()=>{
  const {s,c,p}=setup(),q={...structuredClone(p),id:'rider'}
  s.players.push(q)
  c.yaw=.69;c.roll=.08;c.pitch=-.11
  assert.ok(ride(s,p,c,0))
  assert.ok(ride(s,q,c,1))
  assert.ok(!ride(s,p,c,1))
  assert.ok(!ride(s,q,c,0))
  assert.equal(p.yaw,c.yaw)
  assert.equal(q.yaw,c.yaw+Math.PI)
  for(const u of [p,q]){
    const pose=seatPose(u.seat,false,0,c.kind)
    const expected=carPoint(c,0,pose.eyeY,pose.forward)
    assert.ok(expected.distanceTo(eye(u))<1e-6)
    assert.ok(u===p?pose.forward>.4:pose.forward<-.6)
  }
  assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>1)
  for(const u of [q,p]){
    step(s,{[u.id]:{...neutral(),actions:['interact']}},dt)
    assert.equal(u.car,'')
    assert.equal(atCar(c,u.x,u.z,.31),false)
  }
  assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.68)
})

test('buggy seat changes and passenger view turns match authority without new onboard actions',()=>{
  const {s,c,p}=setup()
  assert.ok(ride(s,p,c,0))
  const actor=structuredClone(p)
  for(const input of [
    {seatRequest:1},{yaw:Math.PI+.28,aim:'shoulder'},{yaw:-2.3,aim:'ads'},
    {actions:['slot4','readyThrow']},...Array.from({length:26},()=>({})),{seatRequest:0}
  ] as Partial<Input>[]){
    const i={...neutral(),...input}
    predict(s,actor,i,dt)
    step(s,{p:i},dt)
    assert.equal(actor.seat,p.seat)
    assert.equal(actor.yaw,p.yaw)
    assert.notEqual(p.task?.kind,'meleeThrow')
    assert.equal(p.slot,1)
    assert.ok(Math.hypot(p.x-actor.x,p.y-actor.y,p.z-actor.z)<1e-7)
    if(input.seatRequest!==undefined)assert.equal(p.yaw,c.yaw+p.seat*Math.PI)
  }
})
