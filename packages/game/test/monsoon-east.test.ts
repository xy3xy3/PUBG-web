import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,neutral,predict,world} from '../src/index.js'
import {sanhokSites} from '../src/sanhok.js'

// Advance normal movement, including step-up and settling on the far side.
// Teleport only to the beginning of each independent route.
function walk(name:'Arrow Point'|'Tide Gate',route:number[][]){
  const site=sanhokSites.find(p=>p.name===name)!
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,seed:71,teamSize:1,difficulty:'normal'},
    [{id:'walker',name:'Walker',team:0}])
  const p=s.players[0],x=site.x+route[0][0],z=site.z+route[0][1]
  s.phase='playing'
  Object.assign(p,{x,z,y:ground('sanhok',x,z),motion:'ground',vx:0,vy:0,vz:0})
  for(const [u,v,h=0] of route.slice(1)){
    const tx=site.x+u,tz=site.z+v
    const distance=()=>Math.hypot(p.x-tx,p.z-tz)
    const limit=40+Math.ceil(25*distance())
    for(let i=0;i<limit&&distance()>.12;i++)
      predict(s,p,{...neutral(),walk:true,moveZ:1,yaw:Math.atan2(tx-p.x,p.z-tz)},1/30)
    assert.ok(distance()<.15&&p.motion==='ground'&&Math.abs(p.y-site.elevation-h)<.01,
      name+' blocked towards '+[u,v,h]+' at '+[p.x-site.x,p.z-site.z,p.y-site.elevation])
  }
}

test('Monsoon east: both stairs reach the gallery and the lower halls remain open',()=>{
  for(const sign of [-1,1]){
    walk('Tide Gate',[[30,13*sign],[14,13*sign,3.25],[14,-13*sign,3.25],[30,-13*sign]])
    walk('Tide Gate',[[14,21*sign],[14,-21*sign]])
  }
})

test('Monsoon orchard: field supplies, two homes and a clear path through the drying shed',()=>{
  const {x,z}=sanhokSites.find(p=>p.name==='Arrow Point')!
  const field=({x:u,z:v}:{x:number,z:number})=>u>x&&u<x+26&&v<z&&v>z-25
  const map=world('sanhok')
  assert.equal(architecture('sanhok').filter(p=>Math.hypot(p.x-x,p.z-z)<35).length,2)
  assert.ok(map.boxes.filter(p=>p.kind==='pine'&&field(p)).length>=12)
  assert.ok(map.loot.filter(field).length>=6)
  walk('Arrow Point',[[9,-25],[9,4],[17,4],[17,23]])
})
