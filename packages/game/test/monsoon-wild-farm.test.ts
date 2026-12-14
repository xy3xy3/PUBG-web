import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,nearby,neutral,predict,promptFor,roadDistance,step} from '../src/index.js'
import {wildFarm} from '../src/monsoonWildFarm.js'

test('East farm: both offset lodges can be entered from the through road without vaulting',()=>{
  const [farm]=wildFarm
  const cabins=architecture('sanhok').filter(b=>Math.abs(b.x-farm.x)<farm.halfX&&Math.abs(b.z-farm.z)<farm.halfZ)
  assert.equal(cabins.length,2)
  assert.ok(cabins.every(b=>b.style==='lodge')&&cabins[0].z!==cabins[1].z)
  assert.equal(roadDistance('sanhok',farm.fromX,farm.fromZ),0)
  for(const cabin of cabins){
    const s=createGame({mode:'br',brMap:'sanhok',seed:27,bots:false,teamSize:1,difficulty:'normal'},
      [{id:'p',name:'Guest',team:0},{id:'q',name:'Other',team:1}])
    s.phase='playing'
    s.time=0
    const p=s.players[0]
    Object.assign(p,{x:farm.fromX,y:ground('sanhok',farm.fromX,farm.fromZ),z:farm.fromZ,motion:'ground',vx:0,vy:0,vz:0})
    const go=(x:number,z:number)=>{
      const left=()=>Math.hypot(x-p.x,z-p.z)
      for(let i=0,limit=40+Math.ceil(25*left());i<limit&&left()>.12;i++)
        predict(s,p,{...neutral(),walk:true,moveZ:1,yaw:Math.atan2(x-p.x,p.z-z)},1/30)
      assert.ok(left()<.15&&Math.abs(p.y-farm.y)<.01&&p.motion==='ground','blocked at '+[p.x,p.y,p.z])
    }
    const threshold=cabin.z+cabin.d/2+1.3
    go(farm.x,threshold)
    go(cabin.x,threshold)
    assert.equal(promptFor(s,p),'Open door')
    step(s,{p:{...neutral(),yaw:0,actions:['interact']}},1/30)
    go(cabin.x,cabin.z)
    assert.ok(nearby(s,p).some(l=>l.x===cabin.x&&l.z===cabin.z))
  }
})
