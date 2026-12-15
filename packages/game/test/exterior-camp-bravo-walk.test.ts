import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorCampBravo,exteriorCampBravoArrival} from '../src/exteriorCampBravo.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorCampBravo(),{centre}=site,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(3),+(z-centre.z).toFixed(3)]
const ground=({x,z}:Point)=>exteriorHeight('sanhok',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const rates=[15,30,60,90,120] as const

// Place only at the start: every threshold, stair and landing is traversed
// by ordinary directional input, including the return journey.
function walker(start:Point,fps:number,fast:boolean){
  const s=createExplorer('sanhok'),speed=fast?7.5:4.5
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

test('Camp Bravo: the old fork and three dry approaches connect at walking and running speeds',()=>{
  const north=at(-59,9.688),south=at(45,101.782),east=at(75,133.032)
  for(const p of [north,south,east])assert.ok(exteriorRoadDistance('sanhok',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('sanhok',x,z)>5.1,'original 9 m road plus clearance')
    }
  }
  // Bend north before climbing the shoulder instead of cutting across
  // the steepest part of the western bank.
  const paths=[
    [north,at(-11.887,42.525),south,east],
    [north,at(-48,-22),at(48,-52),at(65,-40),at(76,-24),at(73,-21)],
    [south,at(50.5,94),at(54,84),at(57,68),at(58,56),exteriorCampBravoArrival(),at(70,31)],
    [east,at(85,129),at(91,108),at(93,85),at(92,58),at(88,32)],
  ]
  for(const path of paths)for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.16)
  }
})

test('Camp Bravo: each building has a continuous two-way passage, even off centre',()=>{
  assert.equal(site.buildings.length,4)
  for(const house of site.buildings){
    const [a,b]=house.doors
    assert.ok(a&&b)
    for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      const shift=(p:Point)=>a.side==='north'||a.side==='south'?{x:p.x+offset,z:p.z}:{x:p.x,z:p.z+offset}
      const start=shift(a.entry),end=shift(b.entry),insideA=shift(a.inside),insideB=shift(b.inside)
      const {to}=walker(start,fps,fast)
      to(insideA,house.base);to(insideB,house.base);to(end)
      to(insideB,house.base);to(insideA,house.base);to(start)
    }
  }
})

test('Camp Bravo: arrival connects to the far exit under the balcony, with an intact overhead lintel',()=>{
  const block=site.buildings.find(b=>b.id==='north-gallery')!
  const lintel=block.walls.find(b=>b.kind==='lintel'&&b.y<block.upper!&&Math.abs(b.x-centre.x-73)<.01&&b.z>centre.z-1)!
  const [entry,...route]=site.waypoints
  for(const fps of rates)for(const fast of [false,true]){
    const {s,to}=walker(entry,fps,fast)
    for(const p of [...route,...route.slice(0,-1).reverse(),entry]){
      const inside=Math.abs(p.z-block.bounds.z)<block.bounds.d/2
      to(p,inside?block.base:ground(p))
    }
    // Cross the same south doorway twice, stopping to jump under its lintel.
    const south=block.doors.find(d=>d.side==='south')!
    to(south.entry);to(lintel,block.base)
    let peak=s.y
    for(let i=0;i<fps;i++){
      stepExplorer(s,{jump:i===0},1/fps)
      peak=Math.max(peak,s.y)
    }
    assert.ok(peak>block.base+eye+.5&&peak+.17<=lintel.y-lintel.h/2+1e-6)
    assert.ok(s.grounded)
    to(south.inside,block.base);to(south.entry)
  }
})

test('Camp Bravo: the gallery stair connects both storeys without snapping a lower walker upstairs',()=>{
  const gallery=site.buildings.find(b=>b.id==='north-gallery')!
  const stair=gallery.stairs.find(b=>b.low===gallery.base&&b.up==='-z')!
  const south=gallery.doors.find(d=>d.side==='south')!
  assert.ok(stair&&south)
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.45,0,.45]){
    const {s,to}=walker(south.entry,fps,fast)
    const approach=at(73,-2),foot=at(81+offset,-2),landing=at(81+offset,-13)
    const mid={x:foot.x,z:stair.z}
    to(south.inside,gallery.base);to(approach,gallery.base);to(foot,gallery.base)
    to(mid,(stair.low+stair.high)/2);to(landing,stair.high);to(at(73,-13),stair.high)
    const balcony=at(73,1.45)
    to(balcony,stair.high)
    s.yaw=Math.PI
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.z>balcony.z&&s.z<=centre.z+1.96+1e-6,'balcony rail blocks the drop')
    near(s.y-eye,stair.high,'still above the south entrance')
    to(at(73,-13),stair.high);to(landing,stair.high);to(mid,(stair.low+stair.high)/2);to(foot,gallery.base)
    to(approach,gallery.base);to(south.inside,gallery.base);to(south.entry)
  }
})

test('Camp Bravo: flight settles onto the same four solid roofs only in the island survey',()=>{
  for(const {roof} of site.buildings){
    for(const p of [roof,{x:roof.x+.25*roof.w,z:roof.z-.25*roof.d}]){
      const s=createExplorer('sanhok')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,roof.y+roof.h/2,'land on roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('br'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Camp Bravo: the four-building walk and balcony form one reversible circuit',()=>{
  const level=(id:string)=>site.buildings.find(b=>b.id===id)!
  const gallery=level('north-gallery'),{base,upper}=gallery
  assert.ok(upper!==undefined)
  // The long walk in docs/exterior-camp-bravo.md, with no resets at doors.
  const route:[Point,number?][]=[
    [at(63,44.5)],[at(75,44.5),level('south-office').base],[at(86,44.5)],
    [at(93.5,32)],[at(93.5,23)],[at(84,23),level('east-workshop').base],[at(68,23)],
    [at(73,10)],[at(73,-2),base],[at(81,-2),base],[at(81,-13),upper],
    [at(73,-13),upper],[at(73,1.5),upper],[at(73,-13),upper],[at(81,-13),upper],
    [at(81,-2),base],[at(73,-2),base],[at(73,-21)],[at(62,-21)],[at(41,-2)],
    [at(41,15)],[at(52,15),level('west-store').base],[at(62,15)],[at(63,31)],
  ]
  const start=exteriorCampBravoArrival()
  for(const points of [route,[...route].reverse()])for(const fast of [false,true]){
    const {to}=walker(start,30,fast)
    for(const [p,feet] of points)to(p,feet)
    to(start)
  }
})
