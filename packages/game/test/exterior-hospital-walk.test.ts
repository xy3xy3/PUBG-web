import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorHospital,exteriorHospitalArea,exteriorHospitalArrival} from '../src/exteriorHospital.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
type Leg=readonly [Point,number?]
const site=exteriorHospital(),{centre,connector}=site,[main,wing]=site.buildings,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(3),+(z-centre.z).toFixed(3)]
const ground=({x,z}:Point)=>exteriorHeight('br',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const rates=[15,30,60,90,120] as const

function walker(start:Point,fps:number,fast:boolean){
  const s=createExplorer('br'),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  assert.ok(s.grounded&&!s.flying)
  const to=(goal:Point,feet=ground(goal),grade?:number)=>{
    const dx=goal.x-s.x,dz=goal.z-s.z,dt=Math.hypot(dx,dz)/speed
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<dt*fps-1e-8;i++){
      const before=s.y,t=Math.min(1/fps,dt-i/fps)
      stepExplorer(s,{forward:1,fast},t)
      const rise=Math.abs(s.y-before)
      if(!s.grounded||s.flying||rise>=.45)assert.fail('lost support at '+local(s))
      if(grade!==undefined&&rise>speed*t*grade+1e-6)assert.fail('steep approach at '+local(s))
    }
    near(Math.hypot(s.x-goal.x,s.z-goal.z),0,'reach '+local(goal)+' from '+local(s))
    near(s.y-eye,feet,'feet at '+local(goal))
  }
  return {s,to}
}
const arrival=exteriorHospitalArrival()
const north=[at(-162.931127,-122),at(-154,-122),at(-144,-123),arrival]
const south=[at(-173.081127,-93),at(-161,-93),at(-150,-89),at(-142,-84),at(-121,-81)]

test('Hospital: the original dry approaches remain walkable, outside all new platforms',()=>{
  for(const [p] of [north,south])assert.ok(exteriorRoadDistance('br',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorHospitalArea,site.bounds]){
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'region bounds do not clip structural boxes or stairs')
    }
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('br',x,z)>5.6,'local shell remains outside the existing road shoulder')
    }
  }
  for(const path of [north,south])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.045)
  }
})

test('Hospital: holding forward at the default arrival enters the main floor through its canopy',()=>{
  const door=main.doors.find(d=>d.side==='north')!
  const length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'straight launch reaches northern opening x')
    near(s.z,door.inside.z,'straight launch reaches northern opening z')
    near(s.y-eye,main.base,'straight launch climbs the main entry approach')
  }
})

test('Hospital: both faces of both buildings work off-centre and return from genuine floors',()=>{
  for(const building of [main,wing]){
    const n=building.doors.find(d=>d.side==='north')!,s=building.doors.find(d=>d.side==='south')!
    for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      for(const d of [n,s]){
        const shift=(p:Point)=>({x:p.x+offset,z:p.z})
        const start=shift(d.entry),entry=shift(d.inside)
        const {to}=walker(start,fps,fast)
        to(entry,building.base)
        if(building===main)to({x:entry.x,z:centre.z+(d.side==='north'?-103.5:-96.1)},building.base)
        else to({x:entry.x,z:centre.z-102},building.base)
        to(entry,building.base);to(start)
      }
    }
  }
})

test('Hospital: enclosed linked passage traverses different floor heights, physically supported both ways',()=>{
  assert.ok(main.base-wing.base>.50)
  const [ramp]=connector.stairs
  assert.equal(ramp.up,'-x')
  assert.ok(ramp.high===main.base&&ramp.low===wing.base)
  assert.ok(connector.roof.y-connector.roof.h/2-ramp.high>=2.5)
  const rampFeet=(x:number)=>ramp.low+(ramp.high-ramp.low)*Math.max(0,Math.min(1,.5-(x-ramp.x)/ramp.w))
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
    const {to}=walker(arrival,fps,fast)
    to(at(-126,-105.15),main.base);to(at(-126,-100.2+offset),main.base)
    to(at(-109,-100.2+offset),main.base)
    for(const x of [-104,-102,-100]){
      const p=at(x,-100.2+offset)
      to(p,rampFeet(p.x))
    }
    to(at(-94,-100.2+offset),wing.base);to(at(-87,-100.2+offset),wing.base)
    to(at(-94,-100.2+offset),wing.base)
    for(const x of [-100,-102,-104]){
      const p=at(x,-100.2+offset)
      to(p,rampFeet(p.x))
    }
    to(at(-126,-100.2+offset),main.base);to(at(-126,-105.15),main.base);to(arrival)
  }
})

test('Hospital: connector side walls stop a walker and allow them to back out',()=>{
  const m=at(-102,-100.2),floor=wing.base+(main.base-wing.base)/2
  for(const fps of rates)for(const fast of [false,true]){
    const {s,to}=walker(arrival,fps,fast)
    to(at(-126,-105.15),main.base);to(at(-126,-100.2),main.base);to(m,floor)
    for(const direction of [1,-1]){
      s.yaw=direction===1?Math.PI:0
      for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
      assert.ok(s.grounded&&!s.flying)
      near(s.x,m.x,'remain at the same cross section')
      const wall=connector.walls.find(b=>direction*(b.z-m.z)>0)!
      const clearance=direction*(wall.z-s.z)-wall.d/2
      assert.ok(clearance>=.30-1e-6&&clearance<.48,'blocked at the actual interior wall face')
      near(s.y-eye,floor,'remains on the passage ramp, not on the roof or ground')
      to(m,floor)
    }
    to(at(-126,-100.2),main.base);to(at(-126,-105.15),main.base);to(arrival)
  }
})

test('Hospital: walking the main stair reaches the upper floor and can descend again',()=>{
  assert.ok(main.upper!==undefined)
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.4,0,.4]){
    const {to}=walker(arrival,fps,fast),x=-137.45+offset
    to(at(-126,-105.15),main.base);to(at(-126,-97.2),main.base)
    to(at(x,-97.2),main.base);to(at(x,-110),main.upper)
    to(at(-131.1,-109.82),main.upper);to(at(x,-110),main.upper)
    to(at(x,-97.2),main.base);to(at(-126,-97.2),main.base)
    to(at(-126,-105.15),main.base);to(arrival)
  }
})

test('Hospital: the wing stair rises from the old through-route and returns without a flight toggle',()=>{
  assert.ok(wing.upper!==undefined)
  near(wing.upper,wing.base+3.76,'old wing cap becomes the landing')
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.4,0,.4]){
    const {to}=walker(arrival,fps,fast),x=-84+offset
    to(at(-126,-100.2),main.base);to(at(-87,-100.2),wing.base)
    to(at(-87,-96.1),wing.base);to(at(x,-96.1),wing.base)
    to(at(x,-102.525),(wing.base+wing.upper)/2)
    to(at(x,-108.45),wing.upper);to(at(-87,-108.45),wing.upper)
    to(at(x,-108.45),wing.upper);to(at(x,-96.1),wing.base)
    to(at(-87,-96.1),wing.base);to(at(-87,-100.2),wing.base)
    to(at(-126,-100.2),main.base);to(arrival)
  }
})

test('Hospital: the low connector roof meets a closed upper wing and the ground door remains open',()=>{
  const r=connector.roof,cap=wing.base+3.54
  near(r.y+r.h/2,cap,'connector stays at the old eave')
  for(const z of [-100.7,-100.2,-99.7]){
    const s=createExplorer('br')
    // Clear the projecting roof and the walker radius when landing either side.
    for(const [x,y] of [[-98.3,wing.roof.y+wing.roof.h/2],[-99.8,cap]]){
      const p=at(x,z)
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,y,'roof height at '+local(p))
    }
    s.yaw=Math.PI/2
    for(let i=0;i<30;i++)stepExplorer(s,{forward:1},1/30)
    assert.ok(s.grounded&&!s.flying)
    near(s.y-eye,cap,'still on the link roof')
    assert.ok(s.x>=centre.x-99.46&&s.x<=centre.x-99.30+1e-6,'no upper passage through the wall')
    const {to}=walker(arrival,30,false)
    to(at(-126,z),main.base);to(at(-99,z),wing.base);to(at(-97,z),wing.base)
  }
})

test('Hospital: physical roofs support flight-to-walk in Erangel only',()=>{
  for(const {roof} of [main,wing,connector]){
    for(const p of [roof,{x:roof.x+.20*roof.w,z:roof.z+.20*roof.d}]){
      const s=createExplorer('br'),altitude=roof.y+roof.h/2
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,altitude,'land on structural roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Hospital: northern approach, linked buildings, courtyard and southern approach are one continuous walk',()=>{
  const lvls=[undefined,main.base,main.base,wing.base,undefined,undefined,undefined,main.base,main.base,undefined]
  assert.equal(lvls.length,site.waypoints.length)
  const southern=[...south.slice(0,-1).reverse(),...south.slice(1)].map((p):Leg=>[p])
  const through=site.waypoints.slice(1).flatMap((p,i):Leg[]=>i===5?[[p,lvls[i+1]],...southern]:[[p,lvls[i+1]]])
  const trip=[...north.map((p):Leg=>[p]),...through,
    ...north.slice(0,-1).reverse().map((p):Leg=>[p])]
  for(const fps of rates)for(const fast of [false,true])for(const path of [trip,[...trip].reverse()]){
    const {to}=walker(path[0][0],fps,fast)
    for(const [p,h] of path.slice(1))to(p,h)
  }
})
