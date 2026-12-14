import test from 'node:test'
import assert from 'node:assert/strict'
import {AerialCamera} from '../src/aerialCamera.js'

test('the first turn accelerates smoothly and the chase camera banks subtly',()=>{
  const rig=new AerialCamera()
  rig.sample(true,0,0,1,1/60,true)
  let last=0
  const steps:number[]=[]
  for(let i=1;i<=40;i++){
    const sample=rig.sample(true,.02*i,1,1,1/60)
    steps.push(sample.turn-last)
    assert.ok(sample.roll<=0&&sample.roll>=-.018)
    last=sample.turn
  }
  assert.ok(steps[0]>.002&&steps[0]<.006)
  assert.ok(steps[39]>.019&&steps[39]<.021)
  assert.ok(.8-last<.1)
})

test('deployment, release and a change of spectator do not snap the presentation',()=>{
  const rig=new AerialCamera()
  rig.sample(false,0,0,0,1/60,true)
  const opened=rig.sample(true,0,0,.15,1/60)
  assert.ok(opened.opening>0&&opened.opening<.025)
  const fast=rig.sample(true,.10,1,1,1/60)
  assert.ok(fast.opening>opened.opening&&fast.opening<.35)
  const settled=rig.sample(false,0,0,1,1/60)
  assert.ok(Math.abs(.10+settled.turn-fast.turn)<.02)
  assert.ok(settled.opening>0&&settled.opening<fast.opening)
  const switched=rig.sample(false,0,0,0,1/60,true)
  assert.deepEqual(switched,{turn:0,roll:0,opening:0})
})

test('equivalent wrapped headings do not kick the camera',()=>{
  const rig=new AerialCamera()
  rig.sample(true,Math.PI-.01,0,1,1/60,true)
  const next=rig.sample(true,-Math.PI+.01,0,1,1/60)
  assert.ok(Math.abs(next.turn+Math.PI)<.02)
})

test('turn reversal stays close to the wing and smoothly settles without a second swing',()=>{
  for(const hz of [30,60,120]){
    const rig=new AerialCamera(),dt=1/hz
    let turn=0,prev=0
    rig.sample(true,turn,0,1,dt,true)
    for(let i=0;i<hz*4;i++){
      const direction=i<hz?1:i<2*hz?-1:0
      turn+=direction*1.31*dt
      const view=rig.sample(true,turn,direction,1,dt)
      assert.ok(Math.abs(view.turn-turn)<.13)
      assert.ok(Math.abs(view.turn-prev)<=1.33*dt)
      prev=view.turn
    }
    assert.ok(Math.abs(prev-turn)<1e-6)
  }
})
