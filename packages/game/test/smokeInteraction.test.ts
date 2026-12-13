import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,createGame,ground,makeDelta,type Area} from '../src/index.js'
import {canSee} from '../src/collision.js'
import {disperseSmokeFromVehicle,expireSmokeGaps,smokeClearedAt,smokeGapRadius} from '../src/smoke.js'
import {ordnance} from '../src/combat.js'

function fixture(){
  const s=createGame({mode:'training',seed:44,teamSize:1,difficulty:'normal',bots:false},[{id:'one',team:0,name:'One'},{id:'two',team:0,name:'Two'}])
  s.time=10
  s.cars=[]
  const z=13,y=ground('training',0,z)
  const a:Area={x:0,y,z,kind:'smoke',owner:'one',radius:7,time:32}
  s.areas=[a]
  return {s,a,y,z}
}
test('a game frag creates a localized gap, the original smoke continues its own timer and refills',()=>{
  const {s,a,y,z}=fixture()
  const old=structuredClone(s)
  s.projectiles=[{x:0,y:y+.2,z,kind:'frag',owner:'one',vx:0,vy:0,vz:0,time:.001}]
  ordnance(s,1/30)
  assert.equal(a.gaps?.length,1)
  assert.equal(smokeClearedAt(a,{x:0,y:y+1.6,z},10),true)
  assert.equal(smokeClearedAt(a,{x:5.5,y:y+1.6,z},10),false)
  assert.ok(a.time<32)
  const gap=a.gaps![0]
  assert.ok(smokeGapRadius(gap,12.75)<smokeGapRadius(gap,11))
  const received=applyDelta(old,JSON.parse(JSON.stringify(makeDelta(old,s))))
  assert.deepEqual(received.areas,s.areas)
  assert.equal(smokeClearedAt(a,{x:0,y:y+1.6,z},14),false)
  expireSmokeGaps(a,15)
  assert.equal(a.gaps,undefined)
})
test('a moving vehicle creates bounded and temporary gaps only near a cloud',()=>{
  const {s,a,y,z}=fixture()
  const gaps=()=>a.gaps
  const slow=()=>disperseSmokeFromVehicle(s,{x:-2,y,z},{x:-1.6,y,z},3,'car0')
  slow()
  assert.equal(a.gaps,undefined)
  disperseSmokeFromVehicle(s,{x:100,y,z},{x:101,y,z},25,'car0')
  assert.equal(a.gaps,undefined)
  disperseSmokeFromVehicle(s,{x:-2,y,z},{x:-1.6,y,z},18,'car0')
  assert.equal(gaps()?.length,1)
  const mine=gaps()![0]
  for(let i=0;i<20;i++)disperseSmokeFromVehicle(s,{x:-1.9,y,z},{x:-1.6,y,z},18,'car0')
  assert.equal(gaps()?.length,1)
  assert.equal(gaps()![0],mine)
  assert.equal(smokeClearedAt(a,{x:-1.6,y:y+1.4,z},12),true)
  assert.equal(smokeClearedAt(a,{x:4.8,y:y+1.4,z},12),false)
})
test('sight passes inside a cleared pocket but not through the unaffected part of the same smoke',()=>{
  const {s,a,y,z}=fixture(),p=s.players[0],q=s.players[1]
  Object.assign(p,{x:-1.8,y,z});Object.assign(q,{x:1.8,y,z})
  const smoke=s.areas
  s.areas=[]
  assert.equal(canSee(s,p,q),true)
  s.areas=smoke
  assert.equal(canSee(s,p,q),false)
  a.gaps=[{x:0,y:y+1.8,z,radius:4,clearUntil:11,expires:14}]
  assert.equal(canSee(s,p,q),true)
  Object.assign(p,{z:z+4.8});Object.assign(q,{z:z+4.8})
  assert.equal(canSee(s,p,q),false)
  s.time=14.01
  Object.assign(p,{z});Object.assign(q,{z})
  assert.equal(canSee(s,p,q),false)
})
