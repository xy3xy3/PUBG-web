import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,ground,landingHeight,neutral,predict} from '../src/index.js'
import {afloat} from '../src/motorboat.js'

const match=()=>createGame({mode:'br',brMap:'sanhok',bots:false,seed:29,teamSize:1,difficulty:'normal'},
  [{id:'guest',name:'Guest',team:0}])

test('Docks: board from the quay, cross the cabin and cargo, climb the bridge and return on foot',()=>{
  const s=match(),p=s.players[0]
  s.phase='playing'
  Object.assign(p,{x:288,z:264,y:5.15,motion:'ground',vx:0,vy:0,vz:0})
  function walk(x:number,z:number,y=5.15){
    const remaining=()=>Math.hypot(p.x-x,p.z-z)
    const budget=40+Math.ceil(remaining()*16)
    for(let n=0;n<budget&&remaining()>.13;n++){
      predict(s,p,{...neutral(),moveZ:1,yaw:Math.atan2(x-p.x,p.z-z)},1/30)
      assert.equal(p.motion,'ground','lost footing at '+[p.x,p.y,p.z])
    }
    assert.ok(remaining()<.15&&Math.abs(p.y-y)<.02,'stuck at '+[p.x,p.y,p.z]+' toward '+[x,y,z])
  }
  walk(335,264)
  walk(335,231)
  walk(335,245)
  walk(330.5,245)
  walk(330.5,254.5,8.15)
  walk(335,254.5,8.15)
  walk(330.5,254.5,8.15)
  walk(330.5,245)
  walk(335,245)
  walk(335,251)
  walk(339.6,251)
  walk(339.6,264)
  walk(288,264)
  assert.ok(ground('sanhok',335,231)<-1.25)
  assert.equal(landingHeight(s,335,231),5.15)
})

test('Docks: the freighter has a solid hull without closing the harbour approach or the existing mooring',()=>{
  const s=match(),boat=s.cars.find(c=>c.kind==='boat'&&c.x===322&&c.z===273)
  assert.ok(boat)
  assert.ok(afloat(s,boat))
  for(let x=355;x>=311;x-=.5)assert.ok(afloat(s,{...boat,x,z:277,yaw:Math.PI/2}))
  for(let z=220;z<=306;z+=.5)assert.ok(afloat(s,{...boat,x:316,z,yaw:0}))
  assert.ok(!afloat(s,{...boat,x:335,z:248}))
})
