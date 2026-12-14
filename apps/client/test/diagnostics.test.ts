import {test} from 'node:test'
import assert from 'node:assert/strict'
import {graphicsInfo,FrameRate} from '../src/diagnostics.js'
import {preferences,parsePrefs} from '../src/controls.js'

function context(renderer?:string,masked='WebKit WebGL'){
  return {
    RENDERER:1,
    getExtension:()=>renderer?{UNMASKED_RENDERER_WEBGL:2}:null,
    getParameter:(id:number)=>id===1?masked:renderer,
    isContextLost:()=>false
  } as unknown as WebGL2RenderingContext
}

test('software rasterizers take precedence over apparent GPU brands',()=>{
  for(const renderer of [
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)',
    'llvmpipe (LLVM 15.0, 256 bits)','softpipe','Microsoft Basic Render Driver',
    'WARP','Apple Software Renderer'
  ])assert.deepEqual(graphicsInfo(context(renderer)),{kind:'software',renderer})
})

test('recognizable hardware, masked, missing and lost WebGL contexts are distinct',()=>{
  for(const renderer of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 2060)','Intel(R) UHD Graphics','AMD Radeon','Apple M2','Adreno (TM) 640','Mali-G78'])
    assert.deepEqual(graphicsInfo(context(renderer)),{kind:'hardware',renderer})
  assert.equal(graphicsInfo(context()).kind,'unknown')
  assert.equal(graphicsInfo(context('ANGLE')).kind,'unknown')
  assert.equal(graphicsInfo(context(undefined,'llvmpipe')).kind,'software')
  const denied=context()
  denied.getExtension=()=>{throw Error('Blocked')}
  assert.equal(graphicsInfo(denied).kind,'unknown')
  denied.isContextLost=()=>true
  assert.equal(graphicsInfo(denied).kind,'unavailable')
  assert.equal(graphicsInfo(null).kind,'unavailable')
})

test('FPS counts completed frame intervals, includes stalls and can restart after visibility changes',()=>{
  const rate=new FrameRate()
  for(let i=0;i<30;i++)assert.equal(rate.sample(i*1000/60),undefined)
  assert.equal(rate.sample(500),60)
  assert.equal(rate.sample(1500),1)
  assert.equal(rate.sample(1600),undefined)
  rate.reset()
  assert.equal(rate.sample(30000),undefined)
  assert.equal(rate.sample(30200),undefined)
  assert.equal(rate.sample(30500),4)
})

test('tail frame time reveals a visible hitch even when mean FPS looks reasonable',()=>{
  const rate=new FrameRate()
  rate.sample(0)
  rate.sample(0) // an identical timestamp is not another delivered frame
  for(let i=1;i<=28;i++)rate.sample(i*16)
  assert.equal(rate.sample(552),29000/552)
  assert.ok(rate.slowFrameMs!==undefined&&rate.slowFrameMs===16)
  // Two long frames in the next sample window now hit the p95 tail.
  for(let i=1;i<=22;i++)rate.sample(552+i*16)
  rate.sample(994)
  assert.ok(rate.sample(1084)!>40)
  assert.equal(rate.slowFrameMs,90)
  rate.reset()
  assert.equal(rate.slowFrameMs,undefined)
})

test('FPS display defaults on for legacy settings and preserves an explicit opt-out',()=>{
  const {showFps,...legacy}=preferences()
  assert.equal(showFps,true)
  assert.equal(parsePrefs(JSON.stringify(legacy),true).showFps,true)
  assert.equal(parsePrefs(JSON.stringify({...legacy,showFps:false})).showFps,false)
})
