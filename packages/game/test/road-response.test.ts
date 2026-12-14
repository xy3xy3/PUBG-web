import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,fleet,neutral,predict,previewMotion,step,vehicleTypes,type Car,type Input} from '../src/index.js'
import {ride,settleVehicles} from '../src/movement.js'

const land=[...vehicleTypes,'motorcycle','bike'] as const
type Land=typeof land[number]
const dt=1/30

// Empty, level runway: measure the actual motion, not a tuning constant or
// a car losing speed to a slope, a parked glider or a training dummy.
function runway(kind:Land,speed=0){
  const s=createGame({mode:'training',seed:3,difficulty:'normal',bots:false,teamSize:1},
    [{id:'p',name:'Pilot',team:0}])
  const p=s.players[0]
  const c:Car={id:'ride',kind,x:-64,z:31,y:3.5,yaw:Math.PI/2,speed,hp:fleet[kind].hp}
  if(kind!=='bike')c.fuel=80
  s.players=[p]
  s.cars=[c]
  assert.ok(ride(s,p,c,0))
  const tick=(input:Partial<Input>,period=dt)=>settleVehicles(s,{p:{...neutral(),...input}},period)
  return {s,p,c,tick}
}

test('four flat tires can still crawl uphill but cannot create extra hill-climb power',()=>{
  // Isolate the loaded first tick: the next wheel sample returns to level pavement.
  function launch(pitch:number){
    const {c,tick}=runway('rover')
    c.tires=[0,0,0,0]
    c.pitch=pitch
    tick({moveZ:1})
    return c.speed
  }
  const level=launch(0),mild=launch(.08),steep=launch(.2)
  assert.ok(level>mild&&mild>0)
  assert.equal(steep,0)
})

for(const kind of land){
  const bike=kind==='bike',fast=bike?14:27
  test(kind+': progressive launch and boost on the straight',()=>{
    const launch=(sprint:boolean)=>{
      const {c,tick}=runway(kind)
      const target=(bike?30:60)/3.6
      let half=0
      for(let frame=1;frame<=120;frame++){
        tick({moveZ:1,sprint})
        if(frame===15)half=c.speed
        if(frame===30)assert.ok(half>0&&c.speed>2*half,'drive should build over the first second')
        if(c.speed>=target)return frame*dt
      }
      assert.fail('never reached target speed')
    }
    const normal=launch(false),boost=launch(true)
    assert.ok(normal>(bike?2.55:1.5)&&boost>(bike?1.95:.98)&&boost<normal-.3)
  })

  test(kind+': faster travel widens the arc, short taps stay gentle and release eases out',()=>{
    function arc(speed:number,hz=30){
      const {c,tick}=runway(kind,speed)
      const start=c.yaw
      let distance=0
      for(let i=0;i<.4*hz;i++){
        tick({moveX:1},1/hz)
        distance+=c.speed/hz
        if(i+1===.1*hz&&speed===fast)assert.ok(c.yaw>start&&c.yaw-start<.03)
      }
      const angle=c.yaw-start,lock=c.steer!
      for(let i=0;i<.4*hz;i++){
        const before=c.steer!
        tick({},1/hz)
        assert.ok(c.steer!>=0&&c.steer!<before)
        if(i+1===.1*hz)assert.ok(c.steer!>lock*.5)
      }
      assert.ok(c.steer!<lock*.3&&c.yaw>start+angle&&!c.flip&&c.hp===fleet[kind].hp)
      return {angle,curvature:angle/distance,heading:c.yaw}
    }
    const low=arc(bike?5:8),high=arc(fast),fine=arc(fast,120)
    assert.ok(low.angle>.2&&high.angle>.08&&high.angle<low.angle*.8)
    assert.ok(high.curvature<low.curvature*.35)
    assert.ok(Math.abs(fine.heading-high.heading)<.01)
  })

  test(kind+': small analog corrections survive at top speed even on fractional frames',()=>{
    function correction(moveX:number,hz:number){
      const {c,tick}=runway(kind,fleet[kind].max)
      const start=c.yaw
      for(let i=0;i<hz*.4;i++)tick({moveZ:1,sprint:true,moveX},1/hz)
      return c.yaw-start
    }
    const small=correction(.1,30),larger=correction(.2,30),fine=correction(.1,120)
    assert.ok(small>0&&larger>small*1.8&&larger<small*2.2)
    assert.ok(Math.abs(fine-small)<small*.15)
  })

  test(kind+': countersteering crosses center progressively and replays identically',()=>{
    const {s,c,p}=runway(kind,fast)
    const local=structuredClone(p)
    for(let i=0;i<24;i++){
      const input={...neutral(),moveX:i<12?1:-1}
      const before=structuredClone(c)
      const replay=predict(s,local,input,dt),frame=previewMotion(s,p,input,dt,c)
      assert.deepEqual(c,before)
      step(s,{p:input},dt)
      assert.deepEqual(c,replay)
      assert.deepEqual(c,frame.car)
      if(i===12)assert.ok(c.steer!>0&&c.steer!<before.steer!)
      if(i>=18)assert.ok(c.steer!<0&&c.yaw<before.yaw)
    }
  })
}
