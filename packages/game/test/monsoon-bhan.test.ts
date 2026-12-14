import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,ground,neutral,predict,world} from '../src/index.js'

type Stop=[number,number,number]
const visit=([u,v]:Stop,...route:Stop[])=>{
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,teamSize:1,difficulty:'normal',seed:71},
    [{id:'p',name:'Visitor',team:0}])
  const {x:cx,z:cz}=world('sanhok').places.find(v=>v.name==='Bhan')!
  const p=s.players[0],y=ground('sanhok',cx,cz)
  s.phase='playing'
  Object.assign(p,{x:cx+u,y,z:cz+v,vx:0,vy:0,vz:0,motion:'ground'})
  for(const [dx,dz,level] of route){
    const x=cx+dx,z=cz+dz,remaining=()=>Math.hypot(x-p.x,z-p.z)
    const limit=Math.ceil(remaining()*25)+40
    for(let n=0;n<limit&&remaining()>.12;n++)
      predict(s,p,{...neutral(),walk:true,moveZ:1,yaw:Math.atan2(x-p.x,p.z-z)},1/30)
    assert.ok(remaining()<.15&&Math.abs(p.y-y-level)<.01&&p.motion==='ground',
      'blocked going to '+[x,y+level,z]+' at '+[p.x,p.y,p.z])
  }
}

test('Bhan: both stairs and all four sides of the boardwalk form one loop',()=>{
  visit([8,-32,0],[8,-22,3],[8,-10,3],[26,-10,3],[26,-22,3],[8,-22,3],
    [26,-22,3],[26,-16,3],[16,-16,0],[16,-6,0])
})

test('Bhan: cross beneath the deck and climb to the shaded lookout on foot',()=>{
  visit([1,-16,0],[16,-16,0],[1,-16,0],[-6,-13,0],[-25,-13,5],[-25,-22,5],
    [-25,-13,5],[-6,-13,0])
})
