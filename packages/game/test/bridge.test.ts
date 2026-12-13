import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame, ground, neutral, predict, step, trace, type Input} from '../src/index.js'
import {inletBridge as bridge, roadHeight} from '../src/world.js'
import {clear} from '../src/collision.js'
import {ride} from '../src/movement.js'

const dt=1/30
function crossing() {
  const s=createGame({mode:'br',teamSize:1,bots:false,seed:34,difficulty:'normal'},[
    {id:'a',team:0,name:'Pilot'}, {id:'b',team:1,name:'Rival'}
  ])
  s.phase='playing'
  s.time=0
  const p=s.players[0],c=s.cars[0]
  Object.assign(p,{x:bridge.x,y:bridge.y,z:bridge.z,motion:'ground'})
  const advance=(n:number,i:Partial<Input>)=>{
    for(let k=0;k<n;k++)step(s,{a:{...neutral(),...i}},dt)
  }
  return {s,p,c,advance}
}

for(const dir of [-1,1]) test('bridge: full bidirectional crossing '+dir+' on foot and in predicted vehicle',()=>{
  const {s,p,c,advance}=crossing()
  const approach=bridge.x-dir*(bridge.length/2+3)
  const finish=bridge.x+dir*(bridge.length/2+2)
  const input={...neutral(),yaw:dir*Math.PI/2,sprint:true,moveZ:1}
  p.x=approach
  const footTicks=Math.ceil((Math.abs(finish-approach)/6+.3)/dt)
  for(let n=0;n<footTicks && dir*(p.x-finish)<0;n++) {
    advance(1,input)
    assert.equal(p.motion,'ground')
    assert.equal(p.y,bridge.y)
  }
  assert.ok(dir*(p.x-finish)>=0)
  Object.assign(c,{x:approach,y:bridge.y,z:bridge.z,yaw:input.yaw})
  ride(s,p,c,0)
  const local=structuredClone(p)
  for(let n=0;n<180 && dir*(c.x-finish)<0;n++){
    const next=predict(s,local,input,dt)
    advance(1,input)
    assert.deepEqual(c,next)
    assert.equal(c.y,bridge.y)
    assert.equal(p.x,local.x)
  }
  assert.ok(dir*(c.x-finish)>=0)
  assert.equal(c.hp,420)
})

test('bridge: exit on deck, parapet blocks pedestrians and cars',()=>{
  const {p,s,c,advance}=crossing()
  Object.assign(c,{x:bridge.x,y:bridge.y,z:bridge.z,yaw:Math.PI/2})
  ride(s,p,c,0)
  advance(1,{actions:['interact']})
  assert.equal(p.car,'')
  assert.equal(p.y,bridge.y)
  assert.ok(clear(s,p.x,p.y,p.z,1.82))
  advance(50,{moveZ:1})
  assert.ok(p.z>bridge.z-bridge.width/2 && p.z<bridge.z-4)
  c.yaw=0
  c.speed=16
  ride(s,p,c,0)
  advance(20,{moveZ:1})
  assert.ok(c.z>bridge.z-3)
  assert.ok(c.hp<420)
})

test('bridge: water remains accessible underneath while the deck and piers stay solid',()=>{
  const {s,p,advance}=crossing()
  const {x,y,z}=bridge
  assert.ok(ground('br',x,z)<-1.5)
  assert.equal(roadHeight('br',x,z),y)
  const above={x,y:y+2,z},below={x,y:0,z}
  assert.ok(trace(s,above,below)<=2.01)
  assert.ok(trace(s,below,above)<y)
  Object.assign(p,{x,y:-1.22,z:z+8,motion:'swim'})
  advance(148,{moveZ:1})
  assert.equal(p.motion,'swim')
  assert.ok(p.z<z-7 && p.y<0)
  Object.assign(p,{x:x-15,y:-1.22,z})
  advance(42,{moveZ:1,yaw:-Math.PI/2})
  assert.ok(p.x>x-18 && p.x<x-16)
  assert.equal(p.motion,'swim')
})

test('bridge: descent lands on the deck rather than the surface of the inlet',()=>{
  const {p,advance}=crossing()
  Object.assign(p,{y:bridge.y+12,motion:'chute'})
  advance(100,{})
  assert.equal(p.motion,'ground')
  assert.equal(p.y,bridge.y)
})
