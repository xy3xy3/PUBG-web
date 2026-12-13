import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,eye,neutral,predict,step,type Input} from '../src/index.js'
import {ordnance} from '../src/combat.js'

const dt=1/30
function arena(x:number,z:number){
  const s=createGame({mode:'training',difficulty:'normal',bots:false,seed:14,teamSize:1},[{id:'a',name:'Pilot',team:0}])
  const p=s.players[0]
  Object.assign(p,{x,z})
  const tick=(opts:Partial<Input>)=>{
    const i={...neutral(),...opts}
    const predicted=structuredClone(p)
    predict(s,predicted,i,dt)
    step(s,{a:i},dt)
    assert.equal(p.lean,predicted.lean)
    assert.deepEqual(eye(p),eye(predicted))
  }
  return {s,p,tick}
}

test('exposed regions match the silhouettes at opposite edges of the training container',()=>{
  // The cargo obstacle occupies [11.75,14.25] along X. Sample just outside
  // each edge with the avatar equally far behind it in each pose.
  function projected(side:number,lean:number,height:number){
    const {s,p,tick}=arena(13+side*.9,-7.3)
    for(let k=0;k<5;k++)tick({lean})
    assert.equal(p.lean,lean)
    s.projectiles.push({kind:'pulse',owner:s.players[1].id,x:13+side*1.37,
      y:p.y+height,z:-17,vx:0,vy:0,vz:400,time:1})
    ordnance(s,dt)
    return s.events.find(e=>e.kind==='hit'&&e.target==='a')?.zone
  }
  assert.equal(projected(-1,-1,1.6),'head')
  assert.equal(projected(-1,-1,1.2),undefined)
  assert.equal(projected(1,1,1.6),'head')
  assert.equal(projected(1,1,1.2),'chest')
  assert.equal(projected(1,0,1.2),undefined)
})

test('reversing a lean crosses neutral sooner than releasing it',()=>{
  for(const side of [-1,1]){
    const {p,tick}=arena(13,-7.3)
    for(let k=0;k<4;k++)tick({lean:side})
    tick({lean:0})
    const released=Math.abs(p.lean)
    tick({lean:side})
    tick({lean:-side})
    assert.ok(p.lean*side>0&&Math.abs(p.lean)<released)
  }
})

test('a side wall clamps lean as the player approaches it and rotates in place',()=>{
  const {p,tick}=arena(10.58,-12)
  for(let i=0;i<4;i++)tick({lean:1})
  assert.equal(p.lean,1)
  for(let i=0;i<18;i++){
    tick({lean:1,moveX:1})
    assert.ok(eye(p).x<=11.55)
  }
  assert.equal(p.lean,0)
  for(let i=0;i<5;i++)tick({lean:1,yaw:Math.PI,crouch:true})
  assert.equal(p.lean,1)
  assert.ok(eye(p).x<p.x-.4)
  tick({lean:1,yaw:0,crouch:true})
  assert.equal(p.lean,0)
  tick({lean:-1,prone:true})
  assert.equal(p.lean,0)
})
