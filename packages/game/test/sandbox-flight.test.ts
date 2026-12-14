import {removeSandboxPlayer} from '../src/sandbox.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {atCar,clear,floor} from '../src/collision.js'
import {createGame,createSandboxGame,step} from '../src/simulation.js'
import {neutral,type BrMap,type Config} from '../src/types.js'
import {world} from '../src/world.js'
import {previewSandboxFlight,sandboxFlying,sandboxLift,setSandboxFlight,tickSandboxFlight} from '../src/sandboxFlight.js'

const pilot={id:'p',name:'Pilot',team:0}
const cfg=(brMap:BrMap='br'):Config=>({mode:'br',brMap,teamSize:1,bots:false,difficulty:'normal',seed:29})
const tick=1/30
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`)

test('both sandbox islands: hover, camera-relative strafe, sprint and deliberate descent, then walk again',()=>{
  for(const map of ['br','sanhok'] as const){
    const s=createSandboxGame(cfg(map),pilot),p=s.players[0]
    const {x,y,z}=p
    assert.equal(sandboxFlying(s),false)
    assert.ok(setSandboxFlight(s,true))
    assert.ok(sandboxFlying(s))
    const hover=p.y
    assert.ok(hover>y)
    const i={...neutral(),yaw:Math.PI/2,pitch:-1.35}
    step(s,{p:i},tick)
    assert.equal(p.y,hover)
    assert.equal(p.pitch,i.pitch)
    assert.equal(p.yaw,i.yaw)
    sandboxLift(s,1)
    step(s,{p:{...i,moveZ:1}},tick)
    close(p.x,x+14*tick);close(p.z,z)
    close(p.y,hover+9*tick)
    sandboxLift(s,0)
    step(s,{p:{...i,sprint:true,moveX:1,moveZ:1}},tick)
    close(Math.hypot(p.vx,p.vz),42)
    assert.ok(p.vx>0&&p.vz>0)
    close(p.y,hover+9*tick)
    sandboxLift(s,-1)
    step(s,{p:i},tick)
    close(p.y,hover)
    assert.ok(setSandboxFlight(s,false))
    assert.equal(sandboxFlying(s),false)
    assert.equal(p.motion,'ground')
    assert.deepEqual([p.vx,p.vy,p.vz],[0,0,0])
    step(s,{p:{...i,moveZ:1}},tick)
    assert.ok(p.vx>0&&p.vx<5)
    assert.equal(p.hp,100)
  }
})

test('creative travel stays inside the island, ignores stray jump edges and releases safely on water',()=>{
  const s=createSandboxGame(cfg(),pilot),p=s.players[0]
  assert.ok(setSandboxFlight(s,true))
  const travel={...neutral(),moveX:1,moveZ:-1,sprint:true}
  sandboxLift(s,1)
  for(let n=0;n<600;n++)tickSandboxFlight(s,p,travel,tick)
  assert.equal(p.y,220)
  assert.ok(p.x>440&&p.z>440&&Math.max(Math.abs(p.x),Math.abs(p.z))<world('br').radius)
  assert.deepEqual([p.vx,p.vy,p.vz],[0,0,0])
  step(s,{p:{...neutral(),actions:['jump','interact']}},tick)
  assert.equal(p.motion,'air')
  assert.equal(p.deploy,undefined)
  sandboxLift(s,-1)
  for(let n=0;n<300;n++)tickSandboxFlight(s,p,{...neutral(),sprint:true},tick)
  assert.ok(p.y>=0&&p.y<1)
  assert.ok(setSandboxFlight(s,false))
  assert.equal(p.motion,'swim')
  step(s,{},tick)
  assert.equal(p.hp,100)
  assert.ok(setSandboxFlight(s,true))
  const altitude=p.y
  step(s,{},tick)
  assert.equal(p.y,altitude) // a previous descent is not held across toggles
})

test('landing selects the supporting roof, avoids cars, trees and occupied ground',()=>{
  const s=createSandboxGame(cfg(),pilot),p=s.players[0]
  const roof=world('br').boxes.find(b=>b.kind==='roof')!
  assert.ok(setSandboxFlight(s,true))
  Object.assign(p,{x:roof.x,z:roof.z,y:100})
  const support=floor(s,p.x,p.z,p.y,0)
  assert.ok(support>=roof.y+roof.h)
  assert.ok(setSandboxFlight(s,false))
  assert.equal(p.y,support)
  assert.ok(clear(s,p.x,p.y,p.z,1.82))
  assert.ok(setSandboxFlight(s,true))
  const car=s.cars[0]
  Object.assign(p,{x:car.x,z:car.z,y:100})
  assert.ok(setSandboxFlight(s,false))
  assert.ok(!atCar(car,p.x,p.z,.32))
  const tree=world('br').boxes.find(b=>b.kind==='pine')!
  assert.ok(setSandboxFlight(s,true))
  Object.assign(p,{x:tree.x,z:tree.z,y:100})
  assert.ok(setSandboxFlight(s,false))
  assert.ok(Math.hypot(p.x-tree.x,p.z-tree.z)>.7)
  assert.ok(clear(s,p.x,p.y,p.z,1.82))
  const blocker={...p,id:'other',bot:true}
  s.players.push(blocker)
  assert.ok(setSandboxFlight(s,true))
  assert.ok(setSandboxFlight(s,false))
  assert.ok(Math.hypot(p.x-blocker.x,p.z-blocker.z)>=.72)
})

test('ordinary matches, copied states, nonmembers, busy and seated actors cannot enter free flight',()=>{
  const s=createSandboxGame(cfg(),pilot),p=s.players[0]
  const ordinary=createGame(cfg(),[pilot])
  ordinary.phase='playing'
  ordinary.players[0].motion='ground'
  for(const other of [ordinary,structuredClone(s)]){
    assert.equal(setSandboxFlight(other,true),false)
    sandboxLift(other,1)
    assert.equal(sandboxFlying(other),false)
    assert.equal(tickSandboxFlight(other,other.players[0],neutral(),tick),false)
  }
  assert.equal(setSandboxFlight(s,true,'stranger'),false)
  p.car='car0'
  assert.equal(setSandboxFlight(s,true),false)
  p.car=''
  p.task={kind:'heal',time:1,duration:1}
  assert.equal(setSandboxFlight(s,true),false)
  p.task=null
  assert.ok(setSandboxFlight(s,true))
  assert.equal(tickSandboxFlight(s,{...p},neutral(),tick),false)
  p.deaths++
  assert.equal(sandboxFlying(s),false)
})

test('detached room replay and trusted movement agree; preview never mutates the original player',()=>{
  const s=createSandboxGame(cfg('sanhok'),pilot),p=s.players[0]
  assert.ok(setSandboxFlight(s,true))
  for(const lift of [1,-1,0]){
    const i={...neutral(),moveX:-.6,moveZ:.4,yaw:.87,pitch:-.32,brake:lift>0,dive:lift<0}
    const clone=structuredClone(p)
    previewSandboxFlight(s,p,i,tick)
    assert.deepEqual(p,clone)
    previewSandboxFlight(s,clone,i,tick)
    sandboxLift(s,lift,p.id)
    assert.ok(tickSandboxFlight(s,p,i,tick))
    assert.deepEqual(clone,p)
  }
})

test('four private room pilots independently ascend, hover, leave and land without transferring control',()=>{
  const s=createSandboxGame(cfg(),['a','b','c','d'].map(id=>({...pilot,id})))
  const [a,b,c,d]=s.players
  const other=createSandboxGame(cfg(),{...pilot,id:'a'})
  for(const id of ['a','b','c','d'])assert.ok(setSandboxFlight(s,true,id))
  assert.equal(sandboxFlying(other,'a'),false)
  sandboxLift(s,1,'b')
  sandboxLift(s,-1,'c')
  const start=s.players.map(p=>p.y)
  step(s,{d:{...neutral(),moveX:1}},tick)
  assert.equal(a.y,start[0])
  assert.ok(b.y>start[1])
  assert.ok(c.y<start[2])
  assert.ok(d.vx>0)
  assert.ok(removeSandboxPlayer(s,'a'))
  assert.equal(sandboxFlying(s,'a'),false)
  assert.equal(tickSandboxFlight(s,a,neutral(),tick),false)
  assert.ok(setSandboxFlight(s,false,'c'))
  assert.equal(c.motion,'ground')
  assert.ok(sandboxFlying(s,'b')&&sandboxFlying(s,'d'))
  const prev=b.y
  step(s,{},tick)
  assert.ok(b.y>prev)
  assert.equal(d.y,start[3])
})

test('releasing lift on blur holds altitude; bridge decks and open water remain distinct',()=>{
  for(const [map,x,z] of [['br',129,168],['sanhok',-101,-179]] as const){
    const s=createSandboxGame(cfg(map),pilot),p=s.players[0]
    assert.ok(setSandboxFlight(s,true))
    Object.assign(p,{x,z,y:50})
    sandboxLift(s,1)
    step(s,{},tick)
    const before=p.y
    sandboxLift(s,0)
    for(let n=0;n<12;n++)step(s,{},tick)
    assert.equal(p.y,before)
    assert.ok(setSandboxFlight(s,false))
    assert.ok(p.y>0)
    assert.equal(p.motion,'ground')
    assert.ok(setSandboxFlight(s,true))
    Object.assign(p,{x:440,z:440,y:50})
    assert.ok(setSandboxFlight(s,false))
    assert.equal(p.motion,'swim')
  }
})
