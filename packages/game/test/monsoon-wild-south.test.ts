import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,nearby,neutral,predict,promptFor,step} from '../src/index.js'
import {wildSouth} from '../src/monsoonWildSouth.js'

function approach(site:typeof wildSouth[number]){
  const s=createGame({mode:'br',brMap:'sanhok',seed:71,bots:false,teamSize:1,difficulty:'normal'},
    [{id:'p',name:'Guest',team:0},{id:'q',name:'Other',team:1}])
  const p=s.players[0]
  s.phase='playing'
  s.time=0
  Object.assign(p,{x:site.fromX,z:site.fromZ,y:ground('sanhok',site.fromX,site.fromZ),motion:'ground',vx:0,vy:0,vz:0})
  const go=(x:number,z:number,y:number=site.y)=>{
    const remaining=()=>Math.hypot(x-p.x,z-p.z)
    for(let i=0,limit=40+Math.ceil(25*remaining());i<limit&&remaining()>.12;i++)
      predict(s,p,{...neutral(),yaw:Math.atan2(x-p.x,p.z-z),moveZ:1,walk:true},1/30)
    assert.ok(remaining()<.15&&Math.abs(p.y-y)<.01&&p.motion==='ground',
      site.id+' blocked at '+[p.x,p.y,p.z]+' on the way to '+[x,y,z])
  }
  go(site.x,site.z-4)
  return {s,p,go}
}

test('South: from each road enter the board or reed gate, open each cottage and reach its supplies',()=>{
  for(const site of wildSouth){
    const cabins=architecture('sanhok').filter(b=>Math.abs(b.x-site.x)<site.halfX&&Math.abs(b.z-site.z)<site.halfZ)
    assert.equal(cabins.length,site===wildSouth[0]?2:1)
    for(const cabin of cabins){
      const {s,p,go}=approach(site)
      go(cabin.x,site.z-4)
      go(cabin.x,cabin.z-cabin.d/2-1.25)
      assert.equal(promptFor(s,p),'Open door')
      step(s,{p:{...neutral(),yaw:Math.PI,actions:['interact']}},1/30)
      go(cabin.x,cabin.z)
      assert.ok(nearby(s,p).some(l=>l.x===cabin.x&&l.z===cabin.z))
    }
  }
})

test('South: collect at the foot of the drying shed and walk onto its raised deck',()=>{
  const site=wildSouth[1],{s,p,go}=approach(site)
  const x=site.x+4.7,z=site.z
  go(x,z-3)
  assert.ok(nearby(s,p).some(l=>l.x===x&&l.z===z-3))
  go(x,z+1.5,site.y+.5)
  go(x,z-3)
})
