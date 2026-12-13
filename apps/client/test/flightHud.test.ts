import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,inletBridge,landingHeight,world} from '@rift/game'
import {flightReadout} from '../src/flightHud.js'

function flight(){
  const s=createGame({mode:'br',bots:false,difficulty:'normal',seed:31,teamSize:1},
    [{id:'a',name:'Pilot',team:0},{id:'b',name:'Rival',team:1}])
  const p=s.players[0]
  Object.assign(p,{motion:'fall',x:410,y:134.8,z:0,vx:12,vy:-50,vz:5})
  return {s,p}
}

test('flight gauges separate vertical speed from horizontal drift and ignore ascent',()=>{
  const {s,p}=flight()
  assert.deepEqual(flightReadout(s,p),{height:'135',altitude:'135',descent:180,horizontal:47})
  Object.assign(p,{motion:'chute',vy:-4.9,vx:0,vz:0})
  assert.deepEqual(flightReadout(s,p),{height:'135',altitude:'135',descent:18,horizontal:0})
  p.vy=4
  assert.equal(flightReadout(s,p)?.descent,0)
})

test('clearance resolves roofs, bridge decks and water, never the ceiling above a pilot',()=>{
  const {s,p}=flight()
  for(const site of [inletBridge,world('br').boxes.find(v=>v.kind==='roof')!]){
    const {x,z}=site
    Object.assign(p,{x,z,y:landingHeight(s,x,z)+5.42})
    assert.equal(flightReadout(s,p)?.height,'5.4')
  }
  Object.assign(p,{x:inletBridge.x,z:inletBridge.z,y:inletBridge.y+4})
  assert.equal(flightReadout(s,p)?.height,'4.0')
  assert.equal(flightReadout(s,p)?.altitude,'12')
  Object.assign(p,{x:inletBridge.x,z:inletBridge.z,y:6})
  assert.equal(flightReadout(s,p)?.height,'6.0')
  assert.equal(flightReadout(s,p)?.altitude,'6.0')
  Object.assign(p,{x:410,z:0,y:-.1})
  assert.equal(flightReadout(s,p)?.height,'0.0')
})

test('the gauges persist after release but not during a normal jump, in the plane or after landing',()=>{
  const {s,p}=flight()
  for(const motion of ['plane','air','ground','swim','drive'] as const){
    p.motion=motion
    assert.equal(flightReadout(s,p),null)
  }
  Object.assign(p,{motion:'air',chuteReleased:true,y:3})
  assert.equal(flightReadout(s,p)?.height,'3.0')
  p.motion='ground'
  assert.equal(flightReadout(s,p),null)
  p.motion='fall'
  p.alive=false
  assert.equal(flightReadout(s,p),null)
})
