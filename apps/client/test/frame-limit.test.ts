import assert from 'node:assert/strict'
import {test} from 'node:test'
import {frameLimits,FrameLimiter} from '../src/frameLimit.js'
import {parsePrefs,preferences} from '../src/controls.js'

test('only 30, 60 and 90 FPS are saved, imported or restored from old profiles',()=>{
  for(const frameLimit of frameLimits){
    assert.equal(parsePrefs(JSON.stringify({...preferences(),frameLimit}),true).frameLimit,frameLimit)
    assert.equal(parsePrefs(JSON.stringify({...preferences(),frameLimit})).frameLimit,frameLimit)
  }
  for(const frameLimit of [undefined,0,45,120,'90',null]){
    assert.equal(parsePrefs(JSON.stringify({...preferences(),frameLimit})).frameLimit,60)
  }
})

test('render cadence follows the selected cap or monitor ceiling, with no fractional drift',()=>{
  for(const refresh of [59.94,60,75,90,120,144,165,240]){
    for(const limit of frameLimits){
      const frames=new FrameLimiter()
      let count=0, elapsed=0, last=0
      const duration=10000
      const period=1000/refresh
      for(let i=0;i*period<duration;i++){
        const now=Math.round(i*period*10)/10
        const dt=frames.sample(now,limit)
        if(dt===undefined)continue
        count++
        elapsed+=dt
        last=now
      }
      assert.ok(Math.abs(count-Math.min(refresh,limit)*10)<=1.5,`${refresh} Hz at ${limit} FPS → ${count}`)
      assert.ok(Math.abs(elapsed-last/1000)<1e-6,'animation uses elapsed draw time')
    }
  }
})

test('cap switches immediately; a stalled callback never renders a burst',()=>{
  const frames=new FrameLimiter()
  assert.equal(frames.sample(0,30),0)
  assert.equal(frames.sample(8,30),undefined)
  assert.equal(frames.sample(12,90),.012)
  assert.equal(frames.sample(16,90),undefined)
  assert.equal(frames.sample(5000,90),.25)
  assert.equal(frames.sample(5008,90),undefined)
  assert.equal(frames.sample(5012,90),.012)
  frames.reset()
  assert.equal(frames.sample(5013,90),0)
})
