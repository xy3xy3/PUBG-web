import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorNovorepnoye,exteriorNovorepnoyeArea,exteriorNovorepnoyeArrival,exteriorNovorepnoyeRoofHeight} from '../src/exteriorNovorepnoye.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorNovorepnoye(),{centre}=site,eye=1.65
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

const westRoute=[at(-116,50.8852),at(-112,34),at(-108,18),at(-103,6.5)]
const eastRoute=[at(-83.82352941176487,41.4215686274506),at(-76,30),exteriorNovorepnoyeArrival()]

test('Novorepnoye: retain both access paths from the original road on dry ground',()=>{
  for(const [p] of [westRoute,eastRoute])assert.ok(exteriorRoadDistance('br',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorNovorepnoyeArea,site.bounds]){
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'site bounds include the collision beneath all ramps, cargo and posts')
    }
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('br',x,z)>6,'local geometry clear of the original 11 m road')
    }
  }
  for(const path of [westRoute,eastRoute])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.063)
  }
})

test('Novorepnoye: from arrival to inside the warehouse without steering',()=>{
  const arrival=exteriorNovorepnoyeArrival(),house=site.buildings[0],door=house.doors.find(d=>d.side==='south')!
  assert.ok(door)
  const length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'straight launch reaches south door x')
    near(s.z,door.inside.z,'straight launch reaches south door z')
    near(s.y-eye,house.base,'straight launch is inside the warehouse')
  }
})

test('Novorepnoye: wide warehouse doors and the workshop can be crossed in both directions',()=>{
  for(const house of site.buildings){
    const [a,...others]=house.doors
    assert.ok(a&&others.length)
    for(const b of others)for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      const shift=(p:Point,side:typeof a.side)=>side==='east'||side==='west'?{x:p.x,z:p.z+offset}:{x:p.x+offset,z:p.z}
      const start=shift(a.entry,a.side),end=shift(b.entry,b.side),u=shift(a.inside,a.side),v=shift(b.inside,b.side)
      const turn=b.side==='east'?at(-70+offset,-6.2+offset):undefined
      const {to}=walker(start,fps,fast)
      to(u,house.base)
      if(turn)to(turn,house.base)
      to(v,house.base);to(end)
      to(v,house.base)
      if(turn)to(turn,house.base)
      to(u,house.base);to(start)
    }
  }
})

test('Novorepnoye: flat and sloping roofs receive the airborne arrival only in Erangel survey',()=>{
  let pitched=0,flat=0
  for(const {roof} of site.buildings){
    const ridge=exteriorNovorepnoyeRoofHeight(roof,roof.x,roof.z)
    if(ridge!==undefined)pitched++;else flat++
    for(const p of [roof,{x:roof.x+.24*roof.w,z:roof.z-.24*roof.d}]){
      const height=exteriorNovorepnoyeRoofHeight(roof,p.x,p.z)??roof.y+roof.h/2
      if(p!==roof&&ridge!==undefined)assert.ok(height<ridge-.05)
      const s=createExplorer('br')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,height,'land on the real roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
    }
  }
  assert.ok(pitched&&flat)
})

test('Novorepnoye: the open gantry bay is a passage, its posts are not',()=>{
  const z=-13.51,west=at(-48.7,z),under=at(-45.55,z),east=at(-42.8,z)
  const beam=site.gantry.parts.find(b=>b.kind==='lintel')!
  assert.ok(beam&&beam.y-beam.h/2-ground(under)>4)
  const post=site.gantry.parts.filter(b=>b.kind==='column').sort((a,b)=>b.z-a.z||b.y-a.y)[0]
  assert.ok(post)
  for(const fps of rates)for(const fast of [false,true]){
    const lane=walker(west,fps,fast)
    lane.to(under);lane.to(east);lane.to(under);lane.to(west)
    const start={x:post.x+2,z:post.z}
    const {s,to}=walker(start,fps,fast)
    s.yaw=-Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.x<start.x&&s.x>=post.x+post.w/2+.30-1e-6,'the upright is a real stop')
    to(start)
  }
})

test('Novorepnoye: closed cargo keeps its footprint without trapping a walker against an edge',()=>{
  assert.equal(site.cargo.length,3)
  for(const {shell} of site.cargo)for(const fps of rates)for(const fast of [false,true]){
    const edge=shell.x-shell.w/2,start={x:edge-1.2,z:shell.z}
    const {s,to}=walker(start,fps,fast)
    s.yaw=Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.x>start.x&&s.x<=edge-.30+1e-6,'the visible container side blocks entry')
    near(s.y-eye,ground(s),'feet below the closed box top')
    to({x:s.x,z:s.z+.65});to({x:start.x,z:start.z+.65});to(start)
  }
})

test('Novorepnoye: one unbroken trip follows the old road, both buildings and the cargo yard',()=>{
  const [main,workshop]=site.buildings
  const s=main.doors.find(d=>d.side==='south')!,e=main.doors.find(d=>d.side==='east')!,n=main.doors.find(d=>d.side==='north')!
  const [a,b]=workshop.doors
  assert.ok(s&&e&&n&&a&&b)
  const loop=[
    ...eastRoute.slice(1).map(p=>[p] as [Point]),[s.entry],[s.inside,main.base],
    [at(-70,-6.2),main.base],[e.inside,main.base],[e.entry],
    [at(-48.68,-13.51)],[at(-45.55,-13.51)],[at(-41,-13.51)],
    [at(-45.55,0)],[at(-45.55,8)],[at(-85,8)],[at(-103,7)],
    [a.entry],[a.inside,workshop.base],[b.inside,workshop.base],[b.entry],
    [at(-93,-17.5)],[at(-93,-25.5)],[at(-70,-25.5)],[n.entry],
    [n.inside,main.base],[s.inside,main.base],[s.entry],[exteriorNovorepnoyeArrival()],
    [eastRoute[1]],[eastRoute[0]],
  ] satisfies [Point,number?][]
  const start=eastRoute[0]
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(start,fps,fast)
    for(const [p,y] of loop)to(p,y)
    for(const [p,y] of loop.slice(0,-1).reverse())to(p,y)
    to(start)
  }
})
