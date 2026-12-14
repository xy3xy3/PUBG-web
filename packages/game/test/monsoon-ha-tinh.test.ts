import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,ground,neutral,predict,world} from '../src/index.js'
import {clear,floor} from '../src/collision.js'

test('Ha Tinh: walk from the market through the freight shed and back to the bridge road',()=>{
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,seed:71,teamSize:1,difficulty:'normal'},
    [{id:'local',name:'Guest',team:0}])
  const {x,z}=world('sanhok').places.find(p=>p.name==='Ha Tinh')!
  const p=s.players[0],y=ground('sanhok',x,z)
  s.phase='playing'
  Object.assign(p,{x:x+34,z:z-10,y,motion:'ground',vx:0,vy:0,vz:0})
  // This should exercise a real covered passage, not empty terrain.
  assert.ok(floor(s,x,z-27,y+10)>y+4)
  for(const sign of [-1,1])assert.ok(!clear(s,x+sign*3.4,y,z-27,1.82))
  for(const [u,v] of [[0,-10],[0,-35],[0,0]]){
    const distance=()=>Math.hypot(x+u-p.x,z+v-p.z)
    for(let i=0;i<450&&distance()>.15;i++){
      predict(s,p,{...neutral(),moveZ:1,yaw:Math.atan2(x+u-p.x,p.z-z-v)},1/30)
      assert.equal(p.motion,'ground')
      assert.equal(p.y,y)
    }
    assert.ok(distance()<=.15,'blocked on approach to '+[u,v])
  }
})
