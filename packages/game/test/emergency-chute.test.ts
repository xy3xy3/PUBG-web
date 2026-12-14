import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,canDeployEmergency,createGame,ground,inletBridge,landingHeight,makeDelta,
  neutral,predict,previewMotion,promptFor,step,type Input,type Player} from '../src/index.js'
import {exitPoint,ride} from '../src/movement.js'
import {touchesCar} from '../src/collision.js'

const dt=1/30, press={...neutral(),actions:['interact' as const]}
function trial(){
  const s=createGame({mode:'training',seed:7,bots:false,teamSize:1,difficulty:'normal'},
    [{id:'a',name:'Pilot',team:0},{id:'b',name:'Passenger',team:1}])
  const [p,q]=s.players,c=s.cars.find(c=>c.kind==='glider')!
  const tick=(a:Input=neutral(),b:Input=neutral())=>step(s,{a,b},dt)
  return {s,p,q,c,tick}
}

function airborne(height:number){
  const trialState=trial()
  const {s,p,q,c}=trialState
  assert.ok(ride(s,p,c,0)&&ride(s,q,c,1))
  Object.assign(c,{airborne:true,y:height,speed:21,power:.9,climb:2,roll:.28,pitch:.11})
  return trialState
}

test('both seats can leave a banked glider together; the airframe coasts and only the next interaction opens',()=>{
  const {s,p,q,c,tick}=airborne(32)
  const before=structuredClone(s)
  const sample=(v:Player)=>[v.x,v.y,v.z,v.vx,v.vy,v.vz,v.motion,v.car,v.seat,v.emergencyChute,v.deploy]
  const local=[p,q].map(rider=>{
    assert.equal(promptFor(s,rider),'Exit glider')
    const copy=structuredClone(rider)
    assert.equal(predict(s,copy,press,dt),undefined)
    return copy
  })
  const start=c.x
  tick(press,press)
  assert.ok(c.x>start&&c.speed>20&&c.airborne&&c.power===0)
  assert.ok(Math.abs(p.z-q.z)>4)
  const synced=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  for(const [i,rider] of [p,q].entries()){
    assert.deepEqual(sample(rider),sample(local[i]))
    assert.deepEqual(sample(synced.players[i]),sample(rider))
    assert.equal(rider.motion,'air')
    assert.equal(rider.car,'')
    assert.equal(rider.vx,21)
    assert.equal(rider.vy,2)
    assert.equal(touchesCar(c,rider),false)
    assert.equal(promptFor(s,rider),'Deploy chute')
    assert.equal(previewMotion(s,rider,press,dt).actor.motion,'air')
  }
  for(let n=0;n<13;n++)tick()
  assert.ok(c.x>start+6&&c.speed>10&&c.speed<21&&c.airborne)
  assert.equal(p.motion,'air')
  tick(press)
  assert.equal(p.motion,'chute')
  assert.equal(q.motion,'air')
  assert.ok(p.deploy!>0&&p.deploy!<1)
  for(let n=0;n<350&&p.motion==='chute';n++)tick()
  assert.equal(p.motion,'ground')
  assert.equal(p.hp,100)
  assert.equal(p.emergencyChute,undefined)
  for(let n=0;n<360&&c.airborne;n++)tick()
  assert.ok(!c.airborne&&c.x>start+10)
})

test('a passenger exiting does not take power from the pilot; low exits, wrecks and downed riders are gated',()=>{
  const {s,c,p,q,tick}=airborne(6)
  c.hp=0
  assert.equal(exitPoint(s,p,c),undefined)
  c.hp=200
  p.down=true
  assert.equal(exitPoint(s,p,c),undefined)
  p.down=false
  tick({...neutral(),sprint:true},press)
  assert.equal(p.car,c.id)
  assert.ok(c.power!>.9)
  assert.equal(q.motion,'air')
  assert.equal(promptFor(s,q),'')
  tick(neutral(),press)
  assert.equal(q.motion,'air')
  assert.equal(q.deploy,undefined)
})

test('ordinary falls latch 9 m from the first roof or bridge below the avatar, not sea level',()=>{
  const s=createGame({mode:'br',seed:3,bots:false,teamSize:1,difficulty:'normal'},
    [{id:'a',name:'A',team:0},{id:'b',name:'B',team:1}])
  s.phase='playing';s.time=0
  const p=s.players[0],{x,y,z}=inletBridge
  Object.assign(p,{motion:'air',x,y:y+8.99,z,vy:-2})
  assert.equal(landingHeight(s,x,z,p.y),y)
  assert.equal(promptFor(s,p),'')
  p.y=y+9
  assert.equal(promptFor(s,p),'Deploy chute')
  for(const patch of [{down:true},{alive:false},{launched:.3},{chuteReleased:true as const}])
    assert.ok(!canDeployEmergency(s,{...p,...patch}))
  step(s,{},dt)
  assert.ok(p.y<y+9&&p.emergencyChute)
  assert.equal(promptFor(s,p),'Deploy chute')
  step(s,{a:press},dt)
  assert.equal(p.motion,'chute')
  for(let n=0;n<120&&promptFor(s,p)!=='Cut chute';n++)step(s,{},dt)
  assert.equal(promptFor(s,p),'Cut chute')
  step(s,{a:press},dt)
  assert.equal(p.emergencyChute,undefined)
  assert.equal(p.chuteReleased,true)
  // Moving off a bridge after cutting cannot unlock a second wing.
  Object.assign(p,{x:410,y:12,z:0})
  step(s,{a:press},dt)
  assert.equal(p.motion,'air')
  assert.equal(promptFor(s,p),'')
  for(let n=0;n<90&&p.motion==='air';n++)step(s,{},dt)
  assert.equal(p.motion,'swim')
  assert.equal(p.chuteReleased,undefined)
  assert.equal(p.hp,100)
})

test('opening very late retains a speed-dependent landing cost and clears the latch for the next drop',()=>{
  const land=(velocity:number)=>{
    const {s,p,tick}=trial()
    const x=-18,z=31,y=ground('training',x,z)
    Object.assign(p,{x,y:y+9,z,motion:'air',vy:-1})
    tick()
    assert.ok(p.emergencyChute)
    const before=structuredClone(s)
    Object.assign(p,{y:y+.2,vy:velocity})
    tick(press)
    assert.equal(p.motion,'ground')
    assert.equal(p.deploy,undefined)
    assert.equal(p.emergencyChute,undefined)
    const synced=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
    assert.equal(synced.players[0].emergencyChute,undefined)
    Object.assign(p,{y:y+6,motion:'air'})
    assert.equal(promptFor(s,p),'')
    return p.hp
  }
  assert.ok(land(-20)<land(-14))
  assert.equal(land(-7),100)
})
