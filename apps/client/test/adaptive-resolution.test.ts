import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AdaptiveResolution} from '../src/adaptiveResolution.js'
import {FrameLimiter,type FrameLimit} from '../src/frameLimit.js'
import {preferences,parsePrefs} from '../src/controls.js'

test('adaptive resolution is opt-in, persists and leaves manual resolution untouched',()=>{
  for(const adaptiveResolution of [undefined,null,'true',false,true]){
    const p=preferences()
    p.values.scale=120
    const raw=JSON.stringify({...p,adaptiveResolution})
    for(const local of [true,false]){
      const saved=parsePrefs(raw,local)
      assert.equal(saved.adaptiveResolution,adaptiveResolution===true)
      assert.equal(saved.values.scale,120)
    }
  }
})

function run(d:AdaptiveResolution,seconds:number,hz:number,cap:FrameLimit=60,scale=1,enabled=true,active=true){
  let ratio=scale
  for(let i=0;i<seconds*hz;i++)ratio=d.sample(1/hz,cap,scale,enabled,active)
  return ratio
}

test('only sustained misses reduce pixels, recovery is slower and never exceeds the requested ceiling',()=>{
  const d=new AdaptiveResolution()
  assert.equal(run(d,1,20),1)
  assert.equal(d.sample(.25,60,1,true,true),1)
  assert.equal(run(d,8,20,60,1,true,false),1)
  assert.equal(run(d,2,30),.9)
  assert.equal(run(d,4,30),.7)
  assert.equal(run(d,4,60),.7)
  assert.equal(run(d,4,60),.8)
  assert.equal(run(d,20,60),1)
  assert.equal(run(d,10,15,60,.45),.4)
  assert.equal(run(d,10,15,60,.45,false),.45)
  assert.equal(run(d,10,15,60,1.5),1.5*.7)
  d.reset()
  assert.equal(d.sample(0,60,1.5,true,true),1.5)
})

test('the existing 30/60/90 FPS caps and 90 on a 60 Hz panel do not cause false reductions',()=>{
  for(const limit of [30,60,90] as const)for(const hz of [59.94,60,75,90,120,144]){
    const d=new AdaptiveResolution(),frames=new FrameLimiter()
    for(let i=0;i<8*hz;i++){
      const dt=frames.sample(1000*i/hz,limit)
      if(dt!==undefined)assert.equal(d.sample(dt,limit,1,true,true),1,limit+' FPS, '+hz+' Hz')
    }
  }
  const d=new AdaptiveResolution()
  assert.equal(run(d,2,90,90),1)
  assert.equal(run(d,4,60,90),.8)
  assert.equal(run(d,2,30,30),1,'cap switch resets the previous frame history')
})
