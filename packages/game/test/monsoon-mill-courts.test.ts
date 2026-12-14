import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,neutral,predict} from '../src/index.js'
import {monsoonMinorSites} from '../src/monsoonMinor.js'

const mill=monsoonMinorSites.find(p=>p.name==='Na Kham')!

test('Mill: the two warehouses sit between dry residential pockets on either side',()=>{
  const local=architecture('sanhok').filter(b=>Math.abs(b.x-mill.x)<39&&Math.abs(b.z-mill.z)<22)
  const sheds=local.filter(b=>b.home==='warehouse')
  assert.equal(sheds.length,2)
  for(const sign of [-1,1]){
    const edge=Math.max(...sheds.map(b=>sign*(b.x-mill.x)+b.w/2))
    const homes=local.filter(b=>b.home==='cottage'&&sign*(b.x-mill.x)-b.w/2>edge)
    assert.ok(homes.length>0)
    for(const b of homes){
      assert.ok(b.y>0)
      for(const i of [-1,1])for(const j of [-1,1])
        assert.equal(ground('sanhok',b.x+i*b.w/2,b.z+j*b.d/2),b.y)
    }
  }
})

test('Mill: walk from one courtyard through both yard gates and back without a vault',()=>{
  const s=createGame({mode:'br',brMap:'sanhok',seed:71,bots:false,teamSize:1,difficulty:'normal'},
    [{id:'p',name:'Guest',team:0},{id:'q',name:'Other',team:1}])
  const p=s.players[0],z=mill.z-2.75,y=ground('sanhok',mill.x,z)
  s.phase='playing'
  Object.assign(p,{x:mill.x-30,z,y,motion:'ground',vx:0,vy:0,vz:0})
  for(const dir of [1,-1]){
    const input={...neutral(),yaw:dir*Math.PI/2,moveZ:1}
    for(let i=0;i<700&&(p.x-mill.x)*dir<30;i++){
      predict(s,p,input,1/30)
      assert.equal(p.motion,'ground')
      assert.equal(p.y,y)
    }
    assert.ok((p.x-mill.x)*dir>=30,'mill gate blocked at '+p.x)
  }
})
