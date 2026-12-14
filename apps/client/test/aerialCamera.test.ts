import test from 'node:test'
import assert from 'node:assert/strict'
import {AerialCamera,aerialPitch,returnLookYaw} from '../src/aerialCamera.js'

test('the first turn accelerates smoothly',()=>{
  const rig=new AerialCamera()
  rig.sample(true,0,30,1,1/60,true)
  let last=0
  const steps:number[]=[]
  for(let i=1;i<=40;i++){
    const sample=rig.sample(true,.02*i,30,1,1/60)
    steps.push(sample.turn-last)
    last=sample.turn
  }
  assert.ok(steps[0]>.006&&steps[0]<.008)
  assert.ok(steps[39]>.019&&steps[39]<.021)
  assert.ok(.8-last>.06&&.8-last<.075)
})

test('deployment, release and a change of spectator do not snap the presentation',()=>{
  const rig=new AerialCamera()
  rig.sample(false,0,0,0,1/60,true)
  const opened=rig.sample(true,0,30,.15,1/60)
  assert.ok(opened.opening>0&&opened.opening<.025)
  const fast=rig.sample(true,.10,30,1,1/60)
  assert.ok(fast.opening>opened.opening&&fast.opening<.35)
  const settled=rig.sample(false,0,Infinity,1,1/60)
  assert.ok(Math.abs(.10+settled.turn-fast.turn)<.02)
  assert.ok(settled.opening>0&&settled.opening<fast.opening)
  const switched=rig.sample(false,0,0,0,1/60,true)
  assert.deepEqual(switched,{turn:0,approach:0,opening:0})
})

test('equivalent wrapped headings do not kick the camera',()=>{
  const rig=new AerialCamera()
  rig.sample(true,Math.PI-.01,30,1,1/60,true)
  const next=rig.sample(true,-Math.PI+.01,30,1,1/60)
  assert.ok(Math.abs(next.turn+Math.PI)<.02)
})

test('turn reversal stays close to the wing and smoothly settles without a second swing',()=>{
  for(const hz of [30,60,120]){
    const rig=new AerialCamera(),dt=1/hz
    let turn=0,prev=0
    rig.sample(true,turn,30,1,dt,true)
    for(let i=0;i<hz*4;i++){
      const direction=i<hz?1:i<2*hz?-1:0
      turn+=direction*1.31*dt
      const view=rig.sample(true,turn,30,1,dt)
      assert.ok(Math.abs(view.turn-turn)<.13)
      assert.ok(Math.abs(view.turn-prev)<=1.33*dt)
      prev=view.turn
    }
    assert.ok(Math.abs(prev-turn)<1e-6)
  }
})

test('canopy view looks up toward the sail, and free look is not damped into flight pitch',()=>{
  const neutral=aerialPitch(0,1)
  const up=aerialPitch(1.4,1,1.4)
  assert.ok(up>1&&aerialPitch(-1.4,1,-1.4)<-1.46)
  assert.ok(Math.abs(aerialPitch(.62,1,.62)-neutral-.62)<1e-12)
  assert.ok(aerialPitch(1.49,1)>.8)
  assert.equal(aerialPitch(0,0),-.48)
  for(const opening of [0,.5,1])for(const offset of [-1.4,0,1.4]){
    const pitch=aerialPitch(-.15+offset,opening,offset)
    assert.ok(pitch>=-1.49&&pitch<=1.18)
  }
})


test('releasing after a full orbit never unwinds an extra revolution',()=>{
  const circle=2*Math.PI,elapsed=1/60
  for(const turn of [circle,-circle,2*circle,-2*circle])
    assert.ok(Math.abs(returnLookYaw(turn,elapsed))<1e-12)
  const d=Math.PI/180
  assert.ok(returnLookYaw(179*d,elapsed)>0)
  assert.ok(returnLookYaw(181*d,elapsed)<0)
  assert.ok(returnLookYaw(-181*d,elapsed)>0)
})


test('a short steering pulse shows on the first frame and a reversal takes at most 34 ms',()=>{
  for(const hz of [30,60,120]){
    const dt=1/hz,rig=new AerialCamera()
    rig.sample(true,0,30,1,dt,true)
    let turn=0,previous=0
    for(let i=0;i<hz;i++){
      turn+=2*dt
      previous=rig.sample(true,turn,30,1,dt).turn
    }
    let reversed=false
    for(let i=0;i<Math.ceil(hz*.034);i++){
      turn-=2*dt
      const next=rig.sample(true,turn,30,1,dt).turn
      if(next<previous)reversed=true
      previous=next
    }
    assert.ok(reversed,hz+'Hz')
  }
})

test('crossing a roof edge eases in and out of the landing view, without a one-frame zoom',()=>{
  for(const hz of [30,60,90,120]){
    const rig=new AerialCamera(),dt=1/hz
    rig.sample(true,0,25,1,dt,true)
    const first=rig.sample(true,0,1,1,dt)
    assert.ok(first.approach>0&&first.approach<.22)
    for(let i=1;i<hz;i++)rig.sample(true,0,1,1,dt)
    const back=rig.sample(true,0,25,1,dt)
    assert.ok(back.approach>.78&&back.approach<1)
    assert.equal(rig.sample(true,0,25,1,dt,true).approach,0)
  }
})
