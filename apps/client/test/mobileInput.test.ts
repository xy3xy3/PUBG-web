import test from 'node:test'
import assert from 'node:assert/strict'
import {handheld,thumbstick} from '../src/mobileInput.js'

const device={points:1,ua:'Mozilla/5.0 (X11; Linux x86_64)',platform:'Linux',coarse:true,mobileViewport:true}

test('screen width and a touch digitizer alone do not select the handheld HUD',()=>{
  assert.ok(!handheld({...device,points:0}))
  assert.ok(!handheld({...device,mobileViewport:false}))
  assert.ok(!handheld({...device,coarse:false}))
  for(const ua of ['Windows NT 10.0; Win64; x64','X11; CrOS x86_64']){
    for(const coarse of [false,true])assert.ok(!handheld({...device,ua,points:10,coarse}))
  }
})

test('touch phones and iPadOS stay in handheld mode through rotation or trackpad use',()=>{
  for(const ua of ['Linux; Android 15','iPhone; CPU iPhone OS','iPad; CPU OS']){
    assert.ok(handheld({...device,ua,coarse:false,mobileViewport:false}))
    assert.ok(!handheld({...device,ua,points:0}))
  }
  assert.ok(handheld({...device,ua:'Macintosh',platform:'MacIntel',points:5,coarse:false,mobileViewport:false}))
  assert.ok(handheld(device))
})

test('thumbstick scales by the drawn diameter with a dead zone and normalized diagonals',()=>{
  for(const width of [76,98,136]){
    for(const [x,y] of [[0,0],[-1,1],[1,-1]]){
      const state=thumbstick(x,y,width)
      assert.deepEqual([state.x,state.z,state.sprint],[0,0,false])
    }
    const half=thumbstick(width*.17,0,width)
    assert.ok(half.x>.4&&half.x<.5)
    const diagonal=thumbstick(width,-width,width)
    assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.z)-1)<1e-8)
    assert.ok(diagonal.x===diagonal.z&&!diagonal.sprint)
    assert.ok(!thumbstick(0,-width*.4,width).sprint)
    assert.ok(thumbstick(0,-width*.55,width).sprint)
    assert.ok(!thumbstick(0,width,width).sprint)
  }
})
