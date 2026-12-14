import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,neutral,predict,world} from '../src/index.js'
import {afloat} from '../src/motorboat.js'

function island(){
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,seed:29,teamSize:1,difficulty:'normal'},
    [{id:'guest',name:'Guest',team:0}])
  s.phase='playing'
  return s
}

// Move a standing player through the real collision path. A clear point at
// each endpoint alone would miss a closed container or a detached jetty.
function walk(x:number,z:number){
  const s=island(),p=s.players[0]
  Object.assign(p,{x,z,y:ground('sanhok',x,z),vx:0,vy:0,vz:0,motion:'ground'})
  return (u:number,v:number,y:number)=>{
    const remaining=()=>Math.hypot(p.x-u,p.z-v)
    const ticks=40+Math.ceil(remaining()*20)
    for(let i=0;i<ticks&&remaining()>.12;i++){
      predict(s,p,{...neutral(),moveZ:1,yaw:Math.atan2(u-p.x,p.z-v)},1/30)
      assert.notEqual(p.motion,'swim')
    }
    assert.ok(remaining()<.16&&Math.abs(p.y-y)<.02,'stuck at '+[p.x,p.y,p.z]+' going to '+[u,y,v])
  }
}

test('South camp: covered lookout reached from the parade square and back',()=>{
  const go=walk(24,287)
  go(12,287,8.5)
  go(24,287,5)
})

test('East village: the fish-market lane reaches a separate landing over deep water',()=>{
  const go=walk(249,182)
  go(331,182,5.14)
  assert.ok(ground('sanhok',331,182)<-1.25)
  go(331,186,5.14)
  go(331,182,5.14)
  go(249,182,5)
})

test('Cargo harbour: three walk-through freight shells and two usable pier arms',()=>{
  const warehouses=architecture('sanhok').filter(b=>b.home==='warehouse'&&Math.hypot(b.x-249,b.z-277)<44)
  assert.equal(warehouses.length,3)
  for(const [x,z] of [[263,269],[270,285],[257,297]]){
    assert.ok(world('sanhok').loot.some(l=>l.x===x&&l.z===z))
    const go=walk(x-5,z)
    go(x+5,z,5)
    go(x-5,z,5)
  }
  const go=walk(249,277)
  go(288,277,5.15)
  for(const z of [264,290]){
    go(288,z,5.15)
    go(322,z,5.15)
    go(288,z,5.15)
    go(288,277,5.15)
  }
  go(249,277,5)
})

test('Cargo harbour: a motorboat can approach the berth and pass beneath both arms',()=>{
  const s=island(),boat=s.cars.find(c=>c.kind==='boat')!
  for(let z=248;z<305;z+=.5){
    Object.assign(boat,{x:316,z,yaw:0})
    assert.ok(afloat(s,boat),'blocked at '+[boat.x,z])
  }
  for(let x=332;x>=311;x-=.5){
    Object.assign(boat,{x,z:277,yaw:Math.PI/2})
    assert.ok(afloat(s,boat),'blocked at '+[x,boat.z])
  }
})
