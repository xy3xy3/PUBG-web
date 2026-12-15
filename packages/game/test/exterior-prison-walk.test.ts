import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorPrison,exteriorPrisonArea,exteriorPrisonArrival} from '../src/exteriorPrison.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorPrison(),{centre}=site,[pavilion]=site.buildings,eye=1.65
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
const arrival=exteriorPrisonArrival()
const a=[at(197,177.594771),at(205,172),at(209,158),at(206,145),at(192,134),at(177,116),at(166,106),
  at(164,105),at(159,104),at(153.5,102),arrival]
const b=[at(232,189.261438),at(229,177),at(221,161),at(209,147),at(196,129),at(181,111),at(171,104),
  at(163,103),at(148,99),arrival]
const nativePerimeter=[at(166,106),at(177,114),at(191,116),at(205,112),at(217,100),at(221,80),at(216,65),
  at(200,55),at(182,57),at(166,60),at(149,63),at(131,65)]

test('Prison marker: both original road branches remain dry and clear to the recreation terrace',()=>{
  for(const [p] of [a,b])assert.ok(exteriorRoadDistance('br',p.x,p.z)<.01)
  for(const piece of [...site.floors,...site.walls,...site.stairs]){
    for(const area of [exteriorPrisonArea,site.bounds])
      assert.ok(Math.abs(piece.x-area.x)+piece.w/2<=area.w/2+1e-6&&Math.abs(piece.z-area.z)+piece.d/2<=area.d/2+1e-6,
        'collider stays within its designated bounds')
    const nx=Math.ceil(piece.w),nz=Math.ceil(piece.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++)
      assert.ok(exteriorRoadDistance('br',piece.x+(i/nx-.5)*piece.w,piece.z+(j/nz-.5)*piece.d)>5.6,
        'existing road remains clear of local details')
  }
  for(const route of [a,b])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(route[0],fps,fast)
    for(const p of [...route.slice(1),...route.slice(0,-1).reverse()])to(p,ground(p),.18)
  }
})

test('Prison marker: forward from the walking arrival enters the recreation pavilion automatically',()=>{
  const d=pavilion.doors[0]
  assert.equal(d.side,'south')
  const length=Math.hypot(d.inside.x-arrival.x,d.inside.z-arrival.z)
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,d.inside.x,'reach the south opening x')
    near(s.z,d.inside.z,'reach the south opening z')
    near(s.y-eye,pavilion.base,'stand on the pavilion floor')
  }
})

test('Prison marker: ordinary offset walking crosses all three pavilion doorways',()=>{
  const [south,north,east]=pavilion.doors
  assert.deepEqual([south.side,north.side,east.side],['south','north','east'])
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.55,0,.55]){
    const across=(p:Point)=>({x:p.x+offset,z:p.z}),along=(p:Point)=>({x:p.x,z:p.z+offset})
    const s=across(south.entry),n=across(north.entry),e=along(east.entry)
    const si=across(south.inside),ni=across(north.inside),ei=along(east.inside),corner={x:si.x,z:ei.z}
    const {to}=walker(s,fps,fast),f=pavilion.base
    to(si,f);to(ni,f);to(n);to(ni,f);to(corner,f);to(ei,f);to(e)
    to(ei,f);to(corner,f);to(si,f);to(s)
  }
})

test('Prison marker: painted square is entirely walkable on native terrain',()=>{
  const {activity:p}=site
  const left=p.x-p.w/2,right=p.x+p.w/2,north=p.z-p.d/2,south=p.z+p.d/2
  for(const box of [...site.floors,...site.walls,...site.stairs]){
    assert.ok(Math.abs(p.x-box.x)>p.w/2+box.w/2||Math.abs(p.z-box.z)>p.d/2+box.d/2,
      'no volume occupies the painted activity square')
  }
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-2.7,0,2.7]){
    const leftSide={x:left+.55,z:p.z+offset},rightSide={x:right-.55,z:p.z+offset}
    const front={x:p.x+offset,z:north+.55},back={x:p.x+offset,z:south-.55}
    const h=walker(leftSide,fps,fast)
    h.to(rightSide);h.to(leftSide)
    const v=walker(front,fps,fast)
    v.to(back);v.to(front)
  }
})

test('Prison marker: two benches block the body locally but do not prevent leaving',()=>{
  const seats=site.benches.filter(sill=>sill.kind==='sill')
  assert.equal(seats.length,2)
  for(const seat of seats)for(const fps of rates)for(const fast of [false,true])for(const axis of ['x','z'] as const){
    for(const direction of [-1,1]){
      const half=(axis==='x'?seat.w:seat.d)/2
      const start={x:seat.x,z:seat.z,[axis]:seat[axis]-direction*(half+1.45)}
      const {s,to}=walker(start,fps,fast)
      s.yaw=axis==='x'?direction*Math.PI/2:direction===1?Math.PI:0
      for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
      const clearance=direction*(seat[axis]-s[axis])-half
      assert.ok(s.grounded&&!s.flying&&clearance>=.30-1e-6&&clearance<.48,'seat physically stops the walker')
      near(s.y-eye,ground(s),'remain on original ground near the bench')
      to(start)
    }
  }
})

test('Prison marker: the pavilion flat roof supports flight landing in Erangel only',()=>{
  const {roof}=pavilion
  for(const p of [roof,{x:roof.x+.23*roof.w,z:roof.z+.20*roof.d}]){
    const s=createExplorer('br')
    placeExplorer(s,p.x,p.z,125)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<104;i++)stepExplorer(s,{},1/20)
    assert.ok(s.grounded&&!s.flying)
    near(s.y-eye,roof.y+roof.h/2,'land on the true roof surface')
    assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
  }
})

test('Prison marker: the long high outside approach stays on natural terrain',()=>{
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(nativePerimeter[0],fps,fast)
    for(const p of [...nativePerimeter.slice(1),...nativePerimeter.slice(0,-1).reverse()])to(p,ground(p),.079)
  }
})

test('Prison marker: both existing access routes connect to the public pavilion and painted square in one walk',()=>{
  const trip=[...a,...site.waypoints.slice(1),...b.slice(0,-1).reverse()]
  for(const fps of rates)for(const fast of [false,true])for(const path of [trip,[...trip].reverse()]){
    const {to}=walker(path[0],fps,fast)
    for(const p of path.slice(1)){
      const inside=Math.abs(p.x-pavilion.bounds.x)<pavilion.bounds.w/2
        &&Math.abs(p.z-pavilion.bounds.z)<pavilion.bounds.d/2
      to(p,inside?pavilion.base:ground(p))
    }
  }
})
