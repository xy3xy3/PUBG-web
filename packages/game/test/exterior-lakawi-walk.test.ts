import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight,exteriorQuarryWater,exteriorSurface} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorLakawi,exteriorLakawiArea,exteriorLakawiArrival,exteriorLakawiRoofHeight} from '../src/exteriorLakawi.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorLakawi(),{centre,boardwalk}=site,[salt,shelter]=site.buildings,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(3),+(z-centre.z).toFixed(3)]
const ground=({x,z}:Point)=>exteriorHeight('sanhok',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const rates=[15,30,60,90,120] as const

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
const arrival=exteriorLakawiArrival()
const north=[at(-83.704806,32),at(-70,30),at(-59,27),at(-47,26),arrival]
const south=[at(-77.412123,75),at(-68,75),at(-58,76),at(-46,80),at(-25,84)]
const shore=[south.at(-1)!,at(-12,76),at(-4,72),at(11,64),site.shoreView]

test('Lakawi: both dry ordinary approaches still leave the original nine metre road',()=>{
  for(const [p] of [north,south])assert.ok(exteriorRoadDistance('sanhok',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorLakawiArea,site.bounds])
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'physical roofs, steps and boardwalk supports fit the collision area')
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++)
      assert.ok(exteriorRoadDistance('sanhok',b.x+(i/nx-.5)*b.w,b.z+(j/nz-.5)*b.d)>4.7,
        'local work does not touch the old road shoulder')
  }
  for(const path of [north,south])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.116)
  }
})

test('Lakawi: ordinary forward enters the higher shed through its northern stairs',()=>{
  const door=salt.doors[0],length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  assert.equal(door.side,'north')
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'reach northern door x')
    near(s.z,door.inside.z,'reach northern door z')
    near(s.y-eye,salt.base,'reach raised shed flooring')
  }
})

test('Lakawi: both rooms are connected by a genuine sloped boardwalk, not a doorway teleport',()=>{
  const grade=boardwalk.grade
  assert.equal(grade.up,'-z')
  near(grade.high,salt.base,'higher end joins the north shed level')
  near(grade.low,shelter.base,'lower end joins the southern shelter level')
  assert.ok(grade.high-grade.low>.5&&grade.high-grade.low<.85)
  const deck=(z:number)=>grade.low+(grade.high-grade.low)*Math.max(0,Math.min(1,.5-(z-grade.z)/grade.d))
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.55,0,.55]){
    const {to}=walker(arrival,fps,fast),x=-28.85+offset
    const start=at(x,44.2),end=at(x,68.6)
    to(at(-34,42.8),salt.base);to(start,salt.base)
    for(const z of [50.08,53.6,55.8,57.9,60.1,63.86]){
      const p=at(x,z);to(p,deck(p.z))
    }
    to(end,shelter.base)
    for(const z of [63.86,60.1,57.9,55.8,53.6,50.08]){
      const p=at(x,z);to(p,deck(p.z))
    }
    to(start,salt.base);to(at(-34,42.8),salt.base);to(arrival)
  }
})

test('Lakawi: the raised walking surface and lateral rails physically support and stop movement',()=>{
  for(const fps of rates)for(const fast of [false,true]){
    const {s,to}=walker(arrival,fps,fast),x=-28.85
    const start=at(x,44.2),mid=at(x,50.9)
    to(at(-34,42.8),salt.base);to(start,salt.base);to(mid,salt.base)
    for(const direction of [-1,1]){
      const rail=boardwalk.walls.find(r=>r.kind==='rail'&&direction*(r.x-mid.x)>0&&Math.abs(r.z-mid.z)<r.d/2)!
      assert.ok(rail)
      s.yaw=direction*Math.PI/2
      for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
      const clearance=direction*(rail.x-s.x)-rail.w/2
      assert.ok(s.grounded&&!s.flying&&clearance>=.30-1e-6&&clearance<.48)
      near(s.y-eye,salt.base,'remain on the deck rather than slipping below it')
      to(mid,salt.base)
    }
    to(start,salt.base);to(at(-34,42.8),salt.base);to(arrival)
  }
})

test('Lakawi: ordinary side doors and the lower south sill also allow walk-out and return',()=>{
  const east=salt.doors.find(d=>d.side==='east')!,west=shelter.doors.find(d=>d.side==='west')!
  const southDoor=shelter.doors.find(d=>d.side==='south')!
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.48,0,.48]){
    const along=(p:Point)=>({x:p.x,z:p.z+offset}),across=(p:Point)=>({x:p.x+offset,z:p.z})
    const h=walker(arrival,fps,fast),u=along(east.inside),v=along(east.entry)
    const first={x:arrival.x,z:u.z}
    h.to(first,salt.base);h.to(u,salt.base);h.to(v);h.to(u,salt.base);h.to(first,salt.base);h.to(arrival)
    const a=across(southDoor.entry),b=across(southDoor.inside),c=along(west.inside),d=along(west.entry)
    const l=walker(a,fps,fast),corner={x:b.x,z:c.z}
    l.to(b,shelter.base);l.to(corner,shelter.base);l.to(c,shelter.base);l.to(d)
    l.to(c,shelter.base);l.to(corner,shelter.base);l.to(b,shelter.base);l.to(a)
  }
})

test('Lakawi: both local roof silhouettes support a survey landing only on Sanhok',()=>{
  for(const {roof} of [salt,shelter]){
    const ridge=exteriorLakawiRoofHeight(roof,roof.x,roof.z)!
    for(const p of [roof,{x:roof.x+.22*roof.w,z:roof.z+.22*roof.d}]){
      const h=exteriorLakawiRoofHeight(roof,p.x,p.z)!
      if(p!==roof)assert.ok(h<ridge-.05)
      const s=createExplorer('sanhok')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,h,'land on the selected roof support')
      assert.equal(walkBuilding(createExplorer('br'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Lakawi: pale plots remain dry soil, while the actual sea keeps the original float plane',()=>{
  assert.equal(site.plots.length,2)
  for(const patch of site.plots){
    for(const b of [...site.floors,...site.walls,...site.stairs])
      assert.ok(Math.abs(patch.x-b.x)>patch.w/2+b.w/2||Math.abs(patch.z-b.z)>patch.d/2+b.d/2)
    for(const dx of [-.38,0,.38])for(const dz of [-.38,0,.38]){
      const p={x:patch.x+dx*patch.w,z:patch.z+dz*patch.d},s=createExplorer('sanhok')
      placeExplorer(s,p.x,p.z,0)
      assert.ok(s.grounded&&!s.flying&&ground(p)>3)
      near(exteriorSurface('sanhok',p.x,p.z),ground(p),'surface patch remains actual soil')
      near(s.y-eye,ground(p),'ground walker not moved onto water deck')
      assert.equal(exteriorQuarryWater('sanhok',p.x,p.z),undefined)
    }
    for(const fps of rates)for(const fast of [false,true]){
      const left={x:patch.x-patch.w*.4,z:patch.z},right={x:patch.x+patch.w*.4,z:patch.z}
      const {to}=walker(left,fps,fast)
      to(right);to(left)
    }
  }
  for(const fps of rates)for(const fast of [false,true]){
    const dry=at(40,59.1),deep=at(64,59.1),s=createExplorer('sanhok')
    assert.ok(ground(dry)>.8&&ground(deep)<-5)
    placeExplorer(s,dry.x,dry.z,0)
    assert.ok(s.grounded)
    placeExplorer(s,deep.x,deep.z,0)
    assert.ok(!s.grounded&&!s.flying)
    near(s.y,.65,'sea surface still uses its native sea-level eye')
    s.yaw=Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    near(s.x-deep.x,fast?4.5:2.8,'native afloat walking speed unchanged')
    near(s.y,.65,'remain on old water plane')
  }
})

test('Lakawi: shore-view route is continuous dry ground, not a bridge or made-up beach layer',()=>{
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(shore[0],fps,fast)
    for(const p of [...shore.slice(1),...shore.slice(0,-1).reverse()])to(p,ground(p),.130)
  }
})

test('Lakawi: both old roads, boardwalk, two interiors and the shore view connect in one walk',()=>{
  const loop=site.waypoints,records=loop.map((p,i)=>({p,h:i===1||i===2?salt.base:i===3||i===4?shelter.base:ground(p)}))
  const p=loop[5]
  assert.ok(p&&Math.abs(p.x-south.at(-1)!.x)<.01)
  const adjunct=[...shore,...shore.slice(0,-1).reverse(),...south.slice(0,-1).reverse(),...south.slice(1),p]
    .map(x=>({p:x,h:ground(x)}))
  const route=[...north.map(p=>({p,h:ground(p)})),
    ...records.slice(1).flatMap((item,i)=>i===4?[item,...adjunct]:[item]),
    ...north.slice(0,-1).reverse().map(p=>({p,h:ground(p)}))]
  for(const fps of rates)for(const fast of [false,true])for(const path of [route,[...route].reverse()]){
    const {to}=walker(path[0].p,fps,fast)
    for(const {p,h} of path.slice(1))to(p,h)
  }
})
