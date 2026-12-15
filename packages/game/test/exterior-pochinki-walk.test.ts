import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {exteriorPochinki,exteriorPochinkiArrival,exteriorPochinkiRoofHeight} from '../src/exteriorPochinki.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point={x:number;z:number}
const site=exteriorPochinki(),{centre}=site,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const grade=({x,z}:Point)=>exteriorHeight('br',x,z)
const local=({x,z}:Point)=>[x-centre.x,z-centre.z]
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)

function walk(start:Point,fps:number,fast:boolean){
  const s=createExplorer('br'),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  assert.ok(s.grounded&&!s.flying)
  const to=(goal:Point,feet?:number,straight=false)=>{
    const dx=goal.x-s.x,dz=goal.z-s.z,time=Math.hypot(dx,dz)/speed
    if(!straight)s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<time*fps-1e-8;i++){
      const prev=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,time-i/fps))
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-prev)<.45,'lost support at '+local(s))
    }
    near(Math.hypot(s.x-goal.x,s.z-goal.z),0,'reached '+local(goal)+' from '+local(s))
    if(feet!==undefined)near(s.y-eye,feet,'feet at '+local(goal))
  }
  return {s,to}
}

test('Pochinki: the old carriageway, east path and graded market street remain open',()=>{
  const net=exteriorNetwork('br'),arrival=exteriorPochinkiArrival()
  const road=at(39.04044827847429,10.530593853768043)
  const turn={x:arrival.x,z:site.street.z},end={x:site.street.x-site.street.w/2+1,z:site.street.z}
  assert.ok(net.roadDistance(road.x,road.z)<.02,'start on the original road centre')
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(net.roadDistance(x,z)>6,'building does not overlap the old paved road')
    }
  }
  for(const fps of [15,30,60,90,120])for(const fast of [false,true]){
    const {s,to}=walk(road,fps,fast)
    to(arrival,grade(arrival));s.yaw=arrival.yaw;to(turn,grade(turn),true)
    to(end,grade(end));to(turn,grade(turn));to(arrival,grade(arrival));to(road,grade(road))
  }
})

test('Pochinki: flight lands on the actual pitched and flat roofs only in Erangel',()=>{
  const caps=site.houses.map(h=>h.roof)
  const shape=caps.map(b=>exteriorPochinkiRoofHeight(b,b.x,b.z))
  assert.ok(shape.some(h=>h!==undefined)&&shape.some(h=>h===undefined))
  for(const b of caps){
    const flat=b.y+b.h/2,ridge=exteriorPochinkiRoofHeight(b,b.x,b.z)??flat
    for(const p of [b,{x:b.x+b.w*.24,z:b.z+b.d*.24}]){
      const s=createExplorer('br')
      const top=exteriorPochinkiRoofHeight(b,p.x,p.z)??flat
      if(p!==b&&ridge>flat+.05)assert.ok(top<ridge-.05)
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,top,'roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Pochinki: each house can be crossed front-to-back and returned through both doors',()=>{
  assert.equal(site.houses.length,4)
  for(const house of site.houses){
    const [front,rear]=house.doors
    assert.ok(front&&rear)
    for(const fps of [15,30,60,90])for(const fast of [false,true]){
      const {to}=walk(front.entry,fps,fast)
      to(front.inside,house.base);to(rear.inside,house.base);to(rear.entry,grade(rear.entry))
      to(rear.inside,house.base);to(front.inside,house.base);to(front.entry,grade(front.entry))
    }
  }
})

test('Pochinki: the two-storey house connects the lower hall, upper floor and gated yard',()=>{
  const house=site.houses.find(h=>h.id==='yard-flats')
  assert.ok(house&&house.upper!==undefined)
  const base=house.base,up=house.upper,[north,south]=house.doors
  const lower=[at(-22.2,-42.4),at(-16.55,-42.4)]
  const yard=at(-22.6,-22.1)
  for(const fps of [15,30,60,90,120])for(const fast of [false,true])for(const offset of [-.30,0,.30]){
    const upper=[at(-16.55,-32.65+offset),at(-27.5,-32.65+offset)]
    const {to}=walk(north.entry,fps,fast)
    to(north.inside,base)
    for(const p of lower)to(p,base)
    for(const p of upper)to(p,up)
    to(upper[0],up);to(lower[1],base);to(lower[0],base)
    to(south.inside,base);to(south.entry,grade(south.entry));to(yard,grade(yard))
    to(south.entry,grade(south.entry));to(south.inside,base);to(north.inside,base);to(north.entry,grade(north.entry))
  }
})

test('Pochinki: the east garden wall stops a sprint while its actual gate stays open',()=>{
  const arrival=exteriorPochinkiArrival()
  const {s,to}=walk(arrival,15,true),blocked=at(46,-42.70)
  const wall=site.walls.filter(b=>b.kind==='rail'&&b.x<blocked.x&&Math.abs(b.z-blocked.z)<b.d/2)
    .sort((a,b)=>b.x-a.x)[0]
  assert.ok(wall)
  const stop=wall.x+wall.w/2+.30
  to(blocked,grade(blocked));s.yaw=-Math.PI/2
  for(let i=0;i<20;i++)stepExplorer(s,{forward:1,fast:true},1/15)
  assert.ok(s.x>=stop&&s.x<stop+.125+1e-6&&s.grounded,'not past the intact wall')
  to(blocked);to(at(46,-39.25));to(at(39.5,-39.25),grade(at(39.5,-39.25)))
  to(at(46,-39.25));to(arrival,grade(arrival))
})
