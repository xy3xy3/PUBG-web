import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorCampAlpha,exteriorCampAlphaArrival} from '../src/exteriorCampAlpha.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorCampAlpha(),{centre}=site,eye=1.65
const point=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(4),+(z-centre.z).toFixed(4)]
const ground=({x,z}:Point)=>exteriorHeight('sanhok',x,z)
const roof=(b:typeof site.buildings[number])=>b.roof.y+b.roof.h/2
const close=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const fpsSet=[15,30,60,90,120] as const

function trip(start:Point,fps:number,fast:boolean){
  const state=createExplorer('sanhok'),speed=fast?7.5:4.5
  placeExplorer(state,start.x,start.z,0)
  assert.ok(state.grounded&&!state.flying)
  const to=(goal:Point,feet?:number)=>{
    const dx=goal.x-state.x,dz=goal.z-state.z,time=Math.hypot(dx,dz)/speed
    state.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<time*fps-1e-8;i++){
      const previous=state.y
      stepExplorer(state,{forward:1,fast},Math.min(1/fps,time-i/fps))
      assert.ok(state.grounded&&!state.flying&&Math.abs(state.y-previous)<.45,'lost support at '+local(state))
    }
    close(Math.hypot(state.x-goal.x,state.z-goal.z),0,'reached '+local(goal)+' from '+local(state))
    if(feet!==undefined)close(state.y-eye,feet,'feet at '+local(goal))
  }
  return {state,to}
}

test('Camp Alpha: the original 9 m road still approaches the dry site from both sides',()=>{
  const arrival=exteriorCampAlphaArrival()
  const southerly=[point(-3.5,-10.2),point(-17,-12),arrival],northerly=[
    point(12,-57.8),point(-1,-62),point(-16,-68),point(-27,-73),point(-35,-62),
  ]
  assert.ok(exteriorRoadDistance('sanhok',southerly[0].x,southerly[0].z)<.10)
  assert.ok(exteriorRoadDistance('sanhok',northerly[0].x,northerly[0].z)<.10)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    const w=Math.ceil(b.w),d=Math.ceil(b.d)
    for(let i=0;i<=w;i++)for(let j=0;j<=d;j++){
      const x=b.x+(i/w-.5)*b.w,z=b.z+(j/d-.5)*b.d
      assert.ok(exteriorRoadDistance('sanhok',x,z)>5.1,'local footprint clear of the base map road')
    }
  }
  for(const path of [southerly,northerly])for(const fps of fpsSet)for(const fast of [false,true]){
    const {to}=trip(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p))
  }
})

test('Camp Alpha: all five doors and the open canopy remain usable without exact centering',()=>{
  for(const house of site.buildings){
    assert.equal(house.doors.length,house.id==='south-workroom'?3:2)
    const eastOrSouth=house.doors[0]
    for(const dest of house.doors.slice(1))for(const fps of fpsSet)for(const fast of [false,true]){
      for(const offset of [-.5,0,.5]){
        const moved=(p:Point,face:typeof dest.side):Point=>face==='east'||face==='west'?
          {x:p.x,z:p.z+offset}:{x:p.x+offset,z:p.z}
        const start=moved(eastOrSouth.entry,eastOrSouth.side),doorA=moved(eastOrSouth.inside,eastOrSouth.side)
        const finish=moved(dest.entry,dest.side),doorB=moved(dest.inside,dest.side)
        const {to}=trip(start,fps,fast)
        const pivots=house.id==='north-store'?[point(-54.6+offset,-79.1+offset)]:
          house.id==='south-workroom'&&dest.side==='north'?[point(-63+offset,-37.6+offset)]:[]
        to(doorA,house.base)
        for(const p of pivots)to(p,house.base)
        to(doorB,house.base);to(finish,ground(finish))
        to(doorB,house.base)
        for(const p of [...pivots].reverse())to(p,house.base)
        to(doorA,house.base);to(start,ground(start))
      }
    }
  }
})

test('Camp Alpha: the outside stair reaches the flat workroom roof and comes down without jumping',()=>{
  const building=site.buildings.find(b=>b.id==='south-workroom')!
  for(const fps of fpsSet)for(const fast of [false,true])for(const offset of [-.45,0,.45]){
    const start=point(-74.6,-29.65+offset)
    const landing=point(-64,-29.65+offset),turn=point(-64,-34.45)
    const {to}=trip(start,fps,fast)
    to(landing,roof(building));to(turn,roof(building))
    to(landing,roof(building));to(start,ground(start))
  }
})

test('Camp Alpha: a walker passes below the elevated landing and does not teleport through it',()=>{
  const start=point(-64,-26.8),under=point(-64,-31.42),south=site.buildings[0]
  assert.ok(south.floors.some(b=>b.kind==='floor'&&Math.abs(under.x-b.x)<b.w/2&&Math.abs(under.z-b.z)<b.d/2
    &&b.y-b.h/2-ground(under)>2.08),'test lies under a real raised floor with headroom')
  for(const fps of fpsSet)for(const fast of [false,true]){
    const {state,to}=trip(start,fps,fast)
    to(under,ground(under))
    const wall=south.walls.filter(b=>b.kind==='wall'&&b.y-b.h/2<south.base+.002
      &&b.z<under.z&&Math.abs(b.x-under.x)<b.w/2)
      .sort((a,b)=>b.z-a.z)[0]
    assert.ok(wall,'ground-level wall closes the other side of the landing')
    state.yaw=0
    for(let i=0;i<fps;i++)stepExplorer(state,{forward:1,fast},1/fps)
    assert.ok(state.z>=wall.z+wall.d/2+.30-1e-6&&state.z<under.z+.13,'retains outward passage')
    close(state.y-eye,ground(state),'ground height even under the roof landing')
    to(start,ground(start))
  }
})

test('Camp Alpha: fly-down visits the three physical roofs only on offline Sanhok',()=>{
  for(const b of site.buildings){
    const s=createExplorer('sanhok')
    placeExplorer(s,b.roof.x,b.roof.z,42)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
    assert.ok(s.grounded&&!s.flying)
    close(s.y-eye,roof(b),'settled roof at '+local(b.roof))
    assert.equal(walkBuilding(createExplorer('br'),s.x,s.z,eye,.45),undefined)
  }
})
