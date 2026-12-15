import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorCampHall} from '../src/exteriorCampHall.js'

const hall=exteriorCampHall()
const x0=hall.entry.x,z0=hall.entry.z-14,eye=1.65
const front=hall.stairs.find(b=>b.up==='-z'&&b.z>z0)!
const main=hall.stairs.find(b=>b.up==='-z'&&b.z<z0)!
const roof=hall.stairs.find(b=>b.up==='z'&&b.z<z0)!
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.001,a+' expected '+b)

function walker(x:number,z:number,hz:number,fast=false){
  const s=createExplorer('sanhok')
  placeExplorer(s,x0+x,z0+z,0)
  const to=(x:number,z:number,feet?:number)=>{
    const dx=x0+x-s.x,dz=z0+z-s.z
    s.yaw=Math.atan2(dx,-dz)
    const distance=Math.hypot(dx,dz),speed=fast?7.5:4.5
    for(let t=0;t<distance/speed-1e-9;t+=1/hz){
      const prev=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/hz,distance/speed-t))
      assert.ok(s.grounded&&Math.abs(s.y-prev)<.45,'lost footing at '+[s.x-x0,s.z-z0,s.y-eye])
    }
    near(s.x,x+x0);near(s.z,z+z0)
    if(feet!==undefined)near(s.y-eye,feet)
  }
  return {s,to}
}

test('continuous front entry, switchback to the roof and exit, including slow and fast frames',()=>{
  for(const hz of [15,30,60,90])for(const fast of [false,true]){
    const {s,to}=walker(0,14,hz,fast)
    const start=s.y
    to(0,2,front.high);to(0,-3.5,(main.low+main.high)/2)
    to(0,-10,main.high);to(4.5,-10,main.high);to(4.5,2,roof.high)
    to(4.5,-10,main.high);to(0,-10,main.high);to(0,2,main.low);to(0,14)
    near(s.y,start)
  }
})

test('side entrance reaches the front door under the upper stair and across the corridor',()=>{
  const {to}=walker(-26,13,30)
  to(-14.5,13,front.high);to(-14.5,1.6,front.high);to(4.5,1.6,front.high)
  to(4.5,-3,front.high);to(4.5,1.6,front.high);to(0,1.6,front.high);to(0,14)
})

test('a full wall stops forward motion but preserves tangential sliding; lintels stop jumps',()=>{
  const {s,to}=walker(0,14,60)
  to(0,2,front.high);to(2.7,2,front.high)
  s.yaw=Math.PI
  for(let i=0;i<60;i++)stepExplorer(s,{forward:1,fast:true},1/30)
  assert.ok(s.z-z0>3&&s.z-z0<3.5)
  for(let i=0;i<10;i++)stepExplorer(s,{forward:1,right:-1},1/30)
  assert.ok(s.x-x0>3.6&&s.z-z0<3.5)
  placeExplorer(s,x0,z0+3.85,0)
  stepExplorer(s,{jump:true},1/60)
  let maxY=s.y
  for(let i=0;i<60;i++){stepExplorer(s,{},1/60);maxY=Math.max(maxY,s.y)}
  assert.ok(maxY<=front.high+2.52-.17+1e-6&&maxY>front.high+eye+.5)
  near(s.y,front.high+eye)
})

test('leaving flight lands on solid roof, stair opening or lower gallery, not the terrain underneath',()=>{
  const s=createExplorer('sanhok')
  for(const [x,z,level] of [[0,-10,roof.high],[4.5,-3.5,(roof.low+roof.high)/2],[13.5,8,main.high],[13.5,-18.7,main.high]]){
    placeExplorer(s,x0+x,z0+z,80)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<100;i++)stepExplorer(s,{},1/15)
    assert.ok(s.grounded&&!s.flying)
    near(s.y-eye,level)
  }
  // A low flight ending in the foundation finds the ground-floor room.
  placeExplorer(s,x0,z0+2,1.8)
  stepExplorer(s,{toggleFlight:true},1/30)
  near(s.y-eye,front.high)
})

test('reach the roof by the central switchback and return by the west wing without teleporting',()=>{
  for(const hz of [20,60,90]){
    const {s,to}=walker(0,14,hz,true),start=s.y
    to(0,-10,main.high);to(4.5,-10,main.high);to(4.5,2,roof.high)
    to(-14.5,2,roof.high);to(-14.5,20,roof.high);to(-18,20,roof.high)
    to(-18,10.6,main.high);to(-14.5,10.6,main.high);to(-14.5,-10,main.high)
    to(0,-10,main.high);to(0,14)
    near(s.y,start)
  }
})

test('a landing with one foot on the outer tread or porch stays mobile',()=>{
  for(const [x,z,yaw] of [[2.3,9.5,Math.PI/2],[-21,10.85,0]]){
    const s=createExplorer('sanhok')
    placeExplorer(s,x0+x,z0+z,30)
    s.yaw=yaw
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<100;i++)stepExplorer(s,{},1/30)
    assert.ok(s.grounded)
    const {x:a,z:b}=s
    for(let i=0;i<15;i++)stepExplorer(s,{forward:1},1/30)
    assert.ok(Math.hypot(s.x-a,s.z-b)>2,'stuck at '+[x,z])
  }
})

test('north spine and side room join the hall on both levels, while the south yard stays open',()=>{
  const ground=walker(0,14,30)
  ground.to(0,1.6,front.high);ground.to(14.5,1.6,front.high)
  ground.to(14.5,-10,front.high);ground.to(0,-10,front.high)
  ground.to(0,-18.7,front.high);ground.to(13.5,-18.7,front.high)
  ground.to(13.5,-10,front.high);ground.to(14.5,-10,front.high)
  ground.to(14.5,1.6,front.high);ground.to(0,1.6,front.high)
  ground.to(0,14)

  const upper=walker(0,14,60,true)
  upper.to(0,-10,main.high);upper.to(0,-18.7,main.high)
  upper.to(13.5,-18.7,main.high);upper.to(13.5,-10,main.high)
  upper.to(0,-10,main.high);upper.to(0,14)

  const yard=walker(15,22,30)
  yard.to(15,12)
  assert.ok(yard.s.y-eye<front.high)
})

test('the long west leg tapers around a connected end room',()=>{
  const {to}=walker(-26,13,60)
  to(-14.5,13,front.high);to(-14.5,23.5,front.high);to(-14.5,13,front.high)
  to(-26,13)
  assert.ok(hall.floors.some(b=>b.kind==='roof'&&Math.abs(b.x-x0+14.5)<b.w/2&&Math.abs(b.z-z0-23.5)<b.d/2&&b.y+b.h/2===roof.high))
})
