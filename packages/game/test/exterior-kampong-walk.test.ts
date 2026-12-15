import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorKampong,exteriorKampongArea,exteriorKampongArrival,exteriorKampongRoofHeight} from '../src/exteriorKampong.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorKampong(),{centre}=site,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(3),+(z-centre.z).toFixed(3)]
const ground=({x,z}:Point)=>exteriorHeight('sanhok',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const rates=[15,30,60,90,120] as const

// One starting placement, then ordinary walking controls for the whole trip.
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

const arrival=exteriorKampongArrival()
const northRoad=[at(-97.361159,57),at(-91,57),at(-87,62),at(-84,75),arrival]
const southRoad=[at(-101.463235,82),at(-90,85),at(-87,94),at(-86.1,96.7),at(-76.5,96.7)]
const vista=[at(-62,63),at(-59,50),at(-56,36),at(-51,25),at(-40,20),at(-22,20),
  at(-6,27),at(13,41),at(29,45),at(50,49)]

test('Kampong: both dry routes leave the original 9 metre road without touching new steps',()=>{
  for(const [p] of [northRoad,southRoad])assert.ok(exteriorRoadDistance('sanhok',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorKampongArea,site.bounds]){
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'region bounds do not hard clip porches, supports and steps')
    }
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('sanhok',x,z)>5.1,'local shell remains outside the existing carriageway')
    }
  }
  for(const path of [northRoad,southRoad])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.105)
  }
})

test('Kampong: walking straight from arrival reaches the raised southern entry',()=>{
  const house=site.buildings[0],door=house.doors.find(d=>d.side==='south')!
  assert.ok(door)
  const length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'straight launch reaches raised door x')
    near(s.z,door.inside.z,'straight launch reaches raised door z')
    near(s.y-eye,house.base,'straight launch climbs to the raised plank floor')
  }
})

test('Kampong: both houses pass through opposite doors and stairs without exact centring',()=>{
  assert.equal(site.buildings.length,2)
  for(const house of site.buildings){
    const a=house.doors.find(d=>d.side==='north')!,b=house.doors.find(d=>d.side==='south')!
    assert.ok(a&&b)
    for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      const shift=(p:Point)=>({x:p.x+offset,z:p.z})
      const start=shift(a.entry),end=shift(b.entry),u=shift(a.inside),v=shift(b.inside)
      const {to}=walker(start,fps,fast)
      to(u,house.base);to(v,house.base);to(end)
      to(v,house.base);to(u,house.base);to(start)
    }
  }
})

test('Kampong: roofs support flight-to-walk only in the Sanhok survey',()=>{
  let pitched=0
  for(const {roof} of site.buildings){
    const ridge=exteriorKampongRoofHeight(roof,roof.x,roof.z)
    if(ridge!==undefined)pitched++
    for(const p of [roof,{x:roof.x+.24*roof.w,z:roof.z-.24*roof.d}]){
      const height=exteriorKampongRoofHeight(roof,p.x,p.z)??roof.y+roof.h/2
      if(p!==roof&&ridge!==undefined)assert.ok(height<ridge-.05,'the offset is on the geometry slope')
      const s=createExplorer('sanhok')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,height,'land on real roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('br'),p.x,p.z,eye,.45),undefined)
    }
  }
  assert.ok(pitched>0)
})

test('Kampong: the optional old high-ground walk does not depend on a new bridge or shore floor',()=>{
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(vista[0],fps,fast)
    for(const p of [...vista.slice(1),...vista.slice(0,-1).reverse()])to(p,ground(p),.15)
  }
})

test('Kampong: cross the original ground beneath the raised timber floor without snapping upstairs',()=>{
  const house=site.buildings[0]
  const below=at(-77.5,56.2)
  const deck=house.floors.find(b=>b.kind==='floor'&&Math.abs(b.x-below.x)<b.w/2&&Math.abs(b.z-below.z)<b.d/2)!
  assert.ok(deck&&deck.y-deck.h/2-ground(below)>2,'there is physically walkable headroom')
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.6,0,.6]){
    const west=at(-89,56.2+offset),east=at(-65.3,56.2+offset),mid=at(-77.5,56.2+offset)
    const lane=walker(west,fps,fast)
    lane.to(mid);lane.to(east);lane.to(mid);lane.to(west)
  }
  const post=house.walls.find(b=>b.kind==='column'&&Math.abs(b.x-centre.x+85.57)<.01
    &&Math.abs(b.z-centre.z-59.25)<.01)!
  assert.ok(post)
  for(const fps of rates)for(const fast of [false,true]){
    const start=at(-88.3,59.25),{s,to}=walker(start,fps,fast)
    s.yaw=Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.x>start.x&&s.x<=post.x-post.w/2-.30+1e-6,'a real house post stops the walker')
    to({x:s.x,z:s.z-1.2});to({x:start.x,z:start.z-1.2});to(start)
  }
})

test('Kampong: the older road connects both houses, the undercroft and the courtyard in one trip',()=>{
  const route=[...northRoad,...site.waypoints.slice(1),...northRoad.slice(0,-1).reverse()]
  for(const fps of rates)for(const fast of [false,true])for(const path of [route,[...route].reverse()]){
    const {to}=walker(path[0],fps,fast)
    for(const p of path.slice(1))to(p)
  }
})

test('Kampong: the two opposing stair feet leave an actual cross-lane through the courtyard',()=>{
  const [raised,workroom]=site.buildings
  const south=raised.stairs.find(s=>s.up==='-z')!,north=workroom.stairs.find(s=>s.up==='z')!
  assert.ok(south&&north)
  assert.ok(north.z-north.d/2-south.z-south.d/2>=2.7,'the steps do not pinch the shared court')
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.25,0,.25]){
    const start=at(-86,75+offset),end=at(-65.3,75+offset)
    const {to}=walker(start,fps,fast)
    to(end);to(start)
  }
})
