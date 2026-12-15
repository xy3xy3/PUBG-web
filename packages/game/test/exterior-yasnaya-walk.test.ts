import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorYasnaya,exteriorYasnayaArrival,exteriorYasnayaRoofHeight} from '../src/exteriorYasnaya.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorYasnaya(),{centre}=site,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(3),+(z-centre.z).toFixed(3)]
const ground=({x,z}:Point)=>exteriorHeight('br',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const rates=[15,30,60,90,120] as const

// One starting placement, then ordinary walking controls for the whole trip.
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

test('Yasnaya: the original roads feed three dry approaches without overlapping the new shells',()=>{
  const north=at(-52,8.878253119429246),east=at(38,36.69643493761123),west=at(-192,91.37914781297172)
  for(const p of [north,east,west])assert.ok(exteriorRoadDistance('br',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('br',x,z)>6,'original 11 m road plus clearance')
    }
  }
  const entrance=exteriorYasnayaArrival()
  const paths=[
    [north,at(-49,29),at(-52,67),entrance],
    [east,at(38,47),at(29,65),at(19,81),at(3,83),at(-16,84),at(-36,83),entrance],
    [west,at(-163,77),at(-118,78),at(-81,77),at(-66,76),entrance],
  ]
  for(const path of paths)for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.13)
  }
})

test('Yasnaya: both sides of the apartment pass through, including the east courtyard door',()=>{
  const flats=site.buildings.find(b=>b.upper!==undefined)!
  const n=flats.doors.find(d=>d.side==='north')!,s=flats.doors.find(d=>d.side==='south')!,e=flats.doors.find(d=>d.side==='east')!
  assert.ok(n&&s&&e)
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
    const shift=(p:Point,side:typeof n.side)=>side==='east'||side==='west'?{x:p.x,z:p.z+offset}:{x:p.x+offset,z:p.z}
    const a=shift(n.entry,n.side),b=shift(s.entry,s.side),c=shift(e.entry,e.side)
    const u=shift(n.inside,n.side),v=shift(s.inside,s.side),w=shift(e.inside,e.side)
    const doorPivot=at(-52+offset,101.7+offset)
    const {to}=walker(a,fps,fast)
    to(u,flats.base);to(v,flats.base);to(b);to(v,flats.base)
    to(doorPivot,flats.base);to(w,flats.base);to(c)
    to(w,flats.base);to(doorPivot,flats.base);to(u,flats.base);to(a)
  }
})

test('Yasnaya: small detached house connects its north and south doors across the dry yard',()=>{
  const house=site.buildings.find(b=>b.upper===undefined)!
  const n=house.doors.find(d=>d.side==='north')!,s=house.doors.find(d=>d.side==='south')!
  assert.ok(n&&s)
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
    const shift=(p:Point)=>({x:p.x+offset,z:p.z})
    const a=shift(n.entry),b=shift(s.entry)
    const u=shift(n.inside),v=shift(s.inside)
    const {to}=walker(a,fps,fast)
    to(u,house.base);to(v,house.base);to(b)
    to(v,house.base);to(u,house.base);to(a)
  }
})

test('Yasnaya: flown descent lands on shared roof silhouettes, not the ground',()=>{
  let flat=0,pitched=0
  for(const {roof} of site.buildings){
    const ridge=exteriorYasnayaRoofHeight(roof,roof.x,roof.z)
    if(ridge===undefined)flat++;else pitched++
    for(const p of [roof,{x:roof.x+roof.w*.24,z:roof.z+roof.d*.24}]){
      const height=exteriorYasnayaRoofHeight(roof,p.x,p.z)??roof.y+roof.h/2
      if(p!==roof&&ridge!==undefined)assert.ok(height<ridge-.05,'test probes the actual pitched plane')
      const s=createExplorer('br')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,height,'land on roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
    }
  }
  assert.ok(flat&&pitched,'covers both roof types')
})

test('Yasnaya: its walking arrival faces the north entrance without steering',()=>{
  const arrival=exteriorYasnayaArrival()
  const flats=site.buildings.find(b=>b.upper!==undefined)!
  const door=flats.doors.find(d=>d.side==='north')!
  const length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'straight launch reaches north door x')
    near(s.z,door.inside.z,'straight launch reaches north door z')
    near(s.y-eye,flats.base,'straight launch is inside lower storey')
  }
})

test('Yasnaya: the stair climbs to the upstairs corridor and balcony without a jump',()=>{
  const flats=site.buildings.find(b=>b.upper!==undefined)!
  const e=flats.doors.find(d=>d.side==='east')!
  const stair=flats.stairs.find(r=>r.low===flats.base&&r.high===flats.upper)!
  assert.ok(e&&stair)
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.45,0,.45]){
    const {s,to}=walker(e.entry,fps,fast)
    const a=at(-41.2+offset,101.7),mid={x:a.x,z:stair.z},b=at(-41.2+offset,90.5)
    const upperRoom=at(-52,91.24)
    to(e.inside,flats.base);to(a,flats.base)
    to(mid,(stair.low+stair.high)/2);to(b,stair.high);to(upperRoom,stair.high)
    to(b,stair.high)
    const railing=[at(-38.25,91.24),at(-38.25,101.7),at(-33.55,101.7)]
    for(const p of railing)to(p,stair.high)
    s.yaw=Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.x>railing[2].x&&s.x<=centre.x-33.11+1e-6,'rail stops the balcony drop')
    near(s.y-eye,stair.high,'standing over the east door')
    for(const p of railing.slice(0,-1).reverse())to(p,stair.high)
    to(b,stair.high);to(mid,(stair.low+stair.high)/2);to(a,flats.base)
    to(e.inside,flats.base);to(e.entry)
  }
})

test('Yasnaya: start at the road, cross both buildings in one walk and return the same way',()=>{
  const [flats,house]=site.buildings
  const n=flats.doors.find(d=>d.side==='north')!,e=flats.doors.find(d=>d.side==='east')!
  const [a,b]=house.doors
  assert.ok(n&&e&&a&&b)
  const signed=[
    [at(-49,29)], [at(-52,67)], [exteriorYasnayaArrival()], [n.entry], [n.inside,flats.base],
    [at(-52,101.7),flats.base],[e.inside,flats.base],[e.entry],
    [at(-25,101.7)],[at(-18,105)],[at(-17.9,117)],[a.entry],
    [a.inside,house.base],[b.inside,house.base],[b.entry]
  ] satisfies [Point,number?][]
  const bank=at(-52,8.878253119429246)
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(bank,fps,fast)
    for(const [p,y] of signed)to(p,y)
    for(const [p,y] of signed.slice(0,-1).reverse())to(p,y)
    to(bank)
  }
})

test('Yasnaya: walking below the east balcony stays on the lower entrance floor',()=>{
  const flats=site.buildings.find(b=>b.upper!==undefined)!
  const entry=flats.doors.find(d=>d.side==='east')!
  const platform=flats.floors.find(b=>b.kind==='floor'&&b.x>flats.bounds.x+flats.bounds.w/2)!
  assert.ok(entry&&platform&&platform.y-platform.h/2-flats.base>2.9)
  for(const fps of rates)for(const fast of [false,true]){
    const {s,to}=walker(entry.entry,fps,fast)
    to(entry.inside,flats.base)
    const lintel=flats.walls.find(b=>b.kind==='lintel'&&b.y<flats.upper!&&Math.abs(b.z-entry.inside.z)<.01)!
    to(lintel,flats.base)
    let peak=s.y
    for(let i=0;i<fps;i++){
      stepExplorer(s,{jump:i===0},1/fps)
      peak=Math.max(peak,s.y)
    }
    assert.ok(peak>flats.base+eye+.5&&peak+.17<=lintel.y-lintel.h/2+1e-6)
    assert.ok(s.grounded)
    to(entry.entry)
  }
})
