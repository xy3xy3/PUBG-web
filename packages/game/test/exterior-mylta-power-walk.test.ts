import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorMyltaPower,exteriorMyltaPowerArea,exteriorMyltaPowerArrival,exteriorMyltaPowerRoofHeight} from '../src/exteriorMyltaPower.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorMyltaPower(),{centre}=site,eye=1.65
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

const westRoute=[at(-30,86.869139),at(-34,66),at(-37,47),at(-35,30),at(-29,13),at(-23,-3),at(-18,-15)]
const eastRoute=[at(38,36.608269),at(34,27),at(29,15),at(24,3),at(22,-4),at(13,-14)]
const yard=[eastRoute.at(-1)!,at(2,-16),at(-12,-18),at(-20,-21),at(-22,-32)]

test('Mylta Power: the old road and two dry approaches stay open',()=>{
  for(const [p] of [westRoute,eastRoute])assert.ok(exteriorRoadDistance('br',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorMyltaPowerArea,site.bounds]){
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'the site bounds include all approaches and overhangs')
    }
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('br',x,z)>6,'new shell clear of original 11 m road')
    }
  }
  for(const path of [westRoute,eastRoute,yard])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.085)
  }
})

test('Mylta Power: moving straight from the walk marker reaches the main hall south door',()=>{
  const arrival=exteriorMyltaPowerArrival(),hall=site.buildings[0]
  const door=hall.doors.find(d=>d.side==='south')!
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
    near(s.y-eye,hall.base,'straight launch enters main hall')
  }
})

test('Mylta Power: the main hall and annex support five doors without precise centering',()=>{
  const [hall,annex]=site.buildings
  assert.equal(hall.doors.length,3)
  assert.equal(annex.doors.length,2)
  for(const house of [hall,annex]){
    const [a,...others]=house.doors
    for(const b of others)for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      const shift=(p:Point,side:typeof a.side)=>side==='east'||side==='west'?{x:p.x,z:p.z+offset}:{x:p.x+offset,z:p.z}
      const start=shift(a.entry,a.side),end=shift(b.entry,b.side),u=shift(a.inside,a.side),v=shift(b.inside,b.side)
      const turn=house===hall&&b.side==='east'?at(-23.8+offset,-46.3+offset):undefined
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

test('Mylta Power: roofs share the renderer surface, but only in Erangel exploration',()=>{
  let flat=0,pitched=0
  for(const {roof} of site.buildings){
    const ridge=exteriorMyltaPowerRoofHeight(roof,roof.x,roof.z)
    if(ridge===undefined)flat++;else pitched++
    for(const p of [roof,{x:roof.x+.24*roof.w,z:roof.z-.24*roof.d}]){
      const height=exteriorMyltaPowerRoofHeight(roof,p.x,p.z)??roof.y+roof.h/2
      if(p!==roof&&ridge!==undefined)assert.ok(height<ridge-.05,'offset probes a pitched plane, not its ridge')
      const s=createExplorer('br')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,height,'land on roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
    }
  }
  assert.ok(flat&&pitched)
})

test('Mylta Power: the stair reaches the suspended service catwalk and its rails are solid',()=>{
  const hall=site.buildings[0]
  const door=hall.doors.find(d=>d.side==='east')!,stair=hall.stairs.find(n=>n.up==='-x'&&n.high-n.low>2)!
  assert.ok(door&&stair)
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.45,0,.45]){
    const {s,to}=walker(door.entry,fps,fast)
    const foot=at(-11.9,-52.8+offset),mid={x:stair.x,z:foot.z},top=at(-23.7,-52.8+offset)
    const elbow=at(-23.7,-56.4),end=at(-8,-56.4)
    to(door.inside,hall.base);to(at(-11.9,-46.3),hall.base);to(foot,stair.low)
    to(mid,(stair.low+stair.high)/2);to(top,stair.high);to(elbow,stair.high);to(end,stair.high)
    s.yaw=Math.PI
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.z>end.z,'rail holds a positive outward walk')
    near(s.y-eye,stair.high,'rail prevents a drop from the suspended platform')
    to(end,stair.high);to(elbow,stair.high);to(top,stair.high)
    to(mid,(stair.low+stair.high)/2);to(foot,stair.low)
    to(at(-11.9,-46.3),hall.base);to(door.inside,hall.base);to(door.entry)
  }
})

test('Mylta Power: the floor beneath the catwalk remains a reachable separate level',()=>{
  const hall=site.buildings[0],n=hall.doors.find(d=>d.side==='north')!
  const underneath=at(-12.8,-56.4)
  const aisle=at(-12.8,-59)
  const platform=hall.floors.find(b=>b.kind==='floor'&&Math.abs(b.x-underneath.x)<b.w/2&&Math.abs(b.z-underneath.z)<b.d/2)
  assert.ok(n&&platform&&platform.y-platform.h/2-hall.base>1.82)
  for(const fps of rates)for(const fast of [false,true]){
    const {s,to}=walker(n.entry,fps,fast)
    to(n.inside,hall.base);to(aisle,hall.base);to(underneath,hall.base)
    s.yaw=Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.x>underneath.x&&s.x<=centre.x-11.65+1e-6,'the equipment plinth is a solid stop')
    near(s.y-eye,hall.base,'floor beneath the equipment balcony')
    to(underneath,hall.base)
    to(aisle,hall.base);to(n.inside,hall.base);to(n.entry)
  }
})

test('Mylta Power: a continuous trip from the old road connects both interiors and back',()=>{
  const [hall,annex]=site.buildings
  const s=hall.doors.find(d=>d.side==='south')!,e=hall.doors.find(d=>d.side==='east')!
  const [a,b]=annex.doors
  assert.ok(s&&e&&a&&b)
  const signed=[
    ...westRoute.slice(1).map(p=>[p] as [Point]),[exteriorMyltaPowerArrival()],[s.entry],[s.inside,hall.base],
    [at(-23.8,-46.3),hall.base],[e.inside,hall.base],[e.entry],
    [at(1.5,-41)],[at(1.5,-34.4)],[a.entry],[a.inside,annex.base],[b.inside,annex.base],[b.entry]
  ] satisfies [Point,number?][]
  const start=westRoute[0]
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(start,fps,fast)
    for(const [p,y] of signed)to(p,y)
    for(const [p,y] of signed.slice(0,-1).reverse())to(p,y)
    to(start)
  }
})

test('Mylta Power: both decorative landmarks block entry and allow movement along the outside',()=>{
  assert.equal(site.towers.length,2)
  for(const tower of site.towers)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]] as const){
    const start={x:tower.x+dx*(tower.radius+1.2),z:tower.z+dz*(tower.radius+1.2)}
    for(const fps of rates)for(const fast of [false,true]){
      const {s,to}=walker(start,fps,fast)
      s.yaw=Math.atan2(-dx,dz)
      for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
      const radius=(s.x-tower.x)*dx+(s.z-tower.z)*dz
      assert.ok(radius>=tower.radius-.12&&radius<tower.radius+.55,'stopped in front of tower at '+local(s))
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,ground(s),'tower footprint does not lift a ground walker')
      to({x:s.x-dz*.8,z:s.z+dx*.8})
      to({x:start.x-dz*.8,z:start.z+dx*.8})
      to(start)
    }
  }
})
