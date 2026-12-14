import assert from 'node:assert/strict'
import test from 'node:test'
import {Group,Mesh} from 'three'
import {createGame,CROUCH_CARRY_SECONDS,neutral,NETWORK_HZ,step} from '@rift/game'
import {BodyMotion,transformPoint} from '../src/scene/bodyMotion.js'
import {LocalFrames} from '../src/frames.js'
import {blendSlide,slideCarry,slideStep} from '../src/slideStep.js'

const tick=1/NETWORK_HZ
const lane=()=>createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:2},
  [{name:'Pilot',id:'p',team:0}])

test('a running crouch pair finishes one continuous diagonal dip and recovers on the same stride',()=>{
  for(const hz of [30,60,90])for(const gap of [1,2,4]){
    const state=lane(),frames=new LocalFrames(),chest=new Mesh(),head=new Mesh()
    const body=new BodyMotion({get:()=>new Mesh()},new Group(),'training')
    let peak=0,low=2,lean=0,returned=false
    for(let i=-28;i<30;i++){
      frames.capture(state)
      step(state,{p:{...neutral(),sprint:i<0,moveZ:i===0?0:1,crouch:i>=0&&i<gap,
        actions:i===0||i===gap?['crouchPress']:[]}},tick)
      for(let n=0;n<hz/NETWORK_HZ;n++){
        const frame=frames.sample(state,n/hz,'p'),p=frame.players[0]
        const previous=body.crouch,phase=body.phase
        body.update(p,1/hz,frame.time,chest,head,true)
        if(i<0)continue
        assert.notEqual(body.phase,phase)
        const hood=transformPoint(chest,0,.731,-.034)
        low=Math.min(low,hood.y)
        lean=Math.max(lean,hood.x-chest.position.x)
        if(body.crouch<previous-.015&&peak>.45)returned=true
        if(returned)assert.ok(body.crouch<=previous+.001,'no second dip on the way up')
        peak=Math.max(peak,body.crouch)
      }
    }
    assert.ok(peak>.7&&peak<.98&&low<1.23&&lean>.10)
    assert.ok(returned&&body.crouch<.01&&body.slide<.01)
    assert.equal(state.players[0].stance,'stand')
    assert.equal(state.players[0].crouchCarry,undefined)
  }
})

test('a newer carry does not animate an earlier remote sample or modify the baseline',()=>{
  const p={...lane().players[0],vz:-4,crouchCarry:CROUCH_CARRY_SECONDS*.6}
  assert.ok(slideStep(p)>.65)
  const before={...p,...blendSlide({},{},.8,p)}
  assert.equal(slideCarry(before),0)
  assert.equal(slideStep(before),0)
  const start={...p,crouchCarry:CROUCH_CARRY_SECONDS}
  assert.equal(slideCarry({...start,...blendSlide({},start,0)}),0)
  const sampled={...p,...blendSlide(start,p,.5)}
  assert.ok(Math.abs(slideCarry(sampled)-CROUCH_CARRY_SECONDS*.8)<1e-6)
  assert.equal(sampled.crouchCarry,p.crouchCarry)
  assert.equal(slideStep({...p,motion:'air'}),0)
  assert.equal(slideStep({...p,stance:'crouch'}),0)
  assert.equal(slideStep({...p,vz:0}),0)
  assert.equal(slideStep({...p,aim:'ads'}),0)
})
