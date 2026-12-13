import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,step,zonePlan} from '../src/simulation.js'
import {BLUE_ZONE_CLOSE_TIME,BLUE_ZONE_PHASES,BLUE_ZONE_REVEAL_TIME,zoneDamage,zoneMultiplier} from '../src/zone.js'
import {ground} from '../src/world.js'
import {makeDelta,applyDelta} from '../src/protocol.js'
import {damage} from '../src/combat.js'

test('nine phases separate wait and shrink, announce the exact nested next circle and close at 5:00',()=>{
  assert.equal(BLUE_ZONE_PHASES.length,9)
  assert.equal(BLUE_ZONE_CLOSE_TIME,300)
  for(const seed of [0,31,96345]){
    assert.equal(zonePlan(seed,0).seconds,16)
    assert(zonePlan(seed,15.99).pending)
    assert(!zonePlan(seed,16).pending)
    let t=BLUE_ZONE_REVEAL_TIME, previousDamage=0
    for(const [phase,p] of BLUE_ZONE_PHASES.entries()){
      const waiting=zonePlan(seed,t), closing=zonePlan(seed,t+p.wait)
      assert.equal(waiting.phase,phase)
      assert.equal(waiting.closing,false)
      assert.equal(waiting.seconds,p.wait)
      assert.equal(closing.closing,true)
      assert.equal(closing.seconds,p.shrink)
      assert.deepEqual(waiting.current,closing.current)
      assert.deepEqual(waiting.next,closing.next)
      const end=t+p.wait+p.shrink
      assert.deepEqual(waiting.next,zonePlan(seed,end).current)
      assert.ok(Math.hypot(waiting.next.x-waiting.current.x,waiting.next.z-waiting.current.z)+p.radius<=waiting.current.radius)
      const middle=zonePlan(seed,end-p.shrink/2)
      assert.equal(middle.seconds,Math.ceil(p.shrink/2))
      assert.equal(middle.current.radius,(waiting.next.radius+waiting.current.radius)/2)
      assert.ok(waiting.dps>previousDamage)
      previousDamage=waiting.dps
      t=end
    }
    assert(!zonePlan(seed,t-.001).done)
    assert(zonePlan(seed,t).done)
    assert.equal(zonePlan(seed,t+100).current.radius,0)
    assert.equal(zonePlan(seed,t+100).dps,zonePlan(seed,t).dps)
    assert.ok(zonePlan(seed,t).dps>previousDamage)
    assert.equal(zonePlan(seed,-2).phase,0)
  }
})

test('continuous exposure damage ramps after 8s and caps at 2.5x; integration is step invariant',()=>{
  assert.equal(zoneMultiplier(8),1)
  assert.equal(zoneMultiplier(18),1.5)
  assert.equal(zoneMultiplier(28),2)
  assert.equal(zoneMultiplier(99),2.5)
  const expected=zoneDamage(3,0,50)
  for(const hz of [20,30,60,144]){
    let result=0
    for(let i=0;i<50*hz;i++)result+=zoneDamage(3,i/hz,1/hz)
    assert.ok(Math.abs(result-expected)<1e-9)
  }
})

function match(mode:'br'|'training'='br'){
  const s=createGame({mode,bots:false,difficulty:'normal',seed:771,teamSize:1},[
    {id:'a',name:'A',team:0},{id:'b',name:'B',team:1}])
  Object.assign(s,{phase:'playing',time:96})
  for(const p of s.players)Object.assign(p,{x:0,z:0,y:ground(mode,0,0),motion:'ground',protection:0})
  return s
}

test('real BR steps count exposure independent of distance, carry across phases, and clear on safe re-entry and delta',()=>{
  const dt=1/30
  const near=match(), far=match()
  near.players[0].x=360
  far.players[0].x=420
  for(const s of [near,far]){
    const p=s.players[0]
    p.y=ground('br',p.x,0)
    for(let i=0;i<16*30;i++)step(s,{},dt)
    assert.ok(p.zoneExposure!>15.99)
    assert.ok(p.hp<83)
  }
  assert.ok(Math.abs(near.players[0].hp-far.players[0].hp)<1e-7)
  const p=near.players[0], before=structuredClone(near)
  Object.assign(p,{x:0,z:0,y:ground('br',0,0),motion:'ground'})
  step(near,{},dt)
  assert.equal(p.zoneExposure,undefined)
  assert.equal(applyDelta(before,makeDelta(before,near)).players[0].zoneExposure,undefined)
  p.x=360;p.y=ground('br',360,0)
  const hp=p.hp
  step(near,{},dt)
  assert.equal(p.zoneExposure,dt)
  assert.ok(Math.abs(hp-p.hp-dt*1.25)<1e-7)
})

test('TRAIN has no global zone, and even the exact BR final center is exposed',()=>{
  const train=match('training'), pupil=train.players[0]
  pupil.x=390;pupil.y=ground('training',390,0)
  step(train,{},1/30)
  assert.equal(pupil.zoneExposure,undefined)
  assert.equal(pupil.hp,100)
  const br=match(), p=br.players[0]
  br.time=BLUE_ZONE_CLOSE_TIME
  const center=zonePlan(br.config.seed,br.time).current
  Object.assign(p,center,{y:ground('br',center.x,center.z)})
  step(br,{},1/30)
  assert.ok(p.zoneExposure!>0)
  assert.ok(p.hp<100)
})

test('global Blue Zone permits medical items; local hazards still interrupt',()=>{
  const s=match(),p=s.players[0]
  p.task={kind:'heal',time:1,duration:1,target:'bandage'}
  damage(s,p,1,'','zone')
  assert.equal(p.task?.kind,'heal')
  damage(s,p,1,'','rift')
  assert.equal(p.task,null)
})

test('server tick accumulation does not delay a phase or countdown by one frame',()=>{
  let time=0
  for(let tick=0;tick<=300*30;tick++){
    if(tick%30===0)assert.deepEqual(zonePlan(31,time),zonePlan(31,tick/30))
    time+=1/30
  }
})
