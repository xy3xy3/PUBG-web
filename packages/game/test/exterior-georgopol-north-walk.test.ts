import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {exteriorGeorgopol} from '../src/exteriorGeorgopol.js'
import {exteriorGeorgopolNorth,exteriorGeorgopolNorthArrival,exteriorGeorgopolNorthRoofHeight} from '../src/exteriorGeorgopolNorth.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point={x:number;z:number}
const site=exteriorGeorgopolNorth(),{centre}=site,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const grade=({x,z}:Point)=>exteriorHeight('br',x,z)
const rel=({x,z}:Point)=>[x-centre.x,z-centre.z]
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
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-prev)<.45,'lost support at '+rel(s))
    }
    near(Math.hypot(s.x-goal.x,s.z-goal.z),0,'reached '+rel(goal)+' from '+rel(s))
    if(feet!==undefined)near(s.y-eye,feet,'feet at '+rel(goal))
  }
  return {s,to}
}

test('Georgopol north: both ends of the street are on the natural grade, with no footprint over the existing road',()=>{
  const arrival=exteriorGeorgopolNorthArrival(),east=at(113,-155.6),net=exteriorNetwork('br')
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(net.roadDistance(x,z)>6,'no north-bank structure on the old carriageway')
    }
  }
  for(const fps of [15,30,60,90])for(const fast of [false,true]){
    const {s,to}=walk(arrival,fps,fast)
    s.yaw=arrival.yaw
    to(east,grade(east),true);to(arrival,grade(arrival))
  }
})

test('Georgopol north: the existing western bridge preserves a single walk to the old southern warehouse',()=>{
  const b=exteriorNetwork('br').bridges.find(b=>b.id==='br-span-2')
  assert.ok(b)
  const along=(q:number)=>({x:b.x+b.dx*q,z:b.z+b.dz*q})
  const route=[exteriorGeorgopolNorthArrival(),at(-12,-155),at(-92,-167),along(-b.length/2),along(0),along(b.length/2),
    at(-173,92.65),at(-120,96),at(-71,111),at(21,118),at(45.5,118),at(45.5,108.7)]
  assert.ok(grade(b)<-10,'river remains open below the existing span')
  for(const fps of [15,30,60,90,120])for(const fast of [false,true]){
    const {to}=walk(route[0],fps,fast)
    for(const p of route.slice(1))to(p,p===route[4]?b.y:p===route.at(-1)?exteriorGeorgopol().base:undefined)
    for(const p of route.slice(0,-1).reverse())to(p,p===route[4]?b.y:undefined)
  }
})

test('Georgopol north: flight lands on the shared roof slopes rather than the slabs below them',()=>{
  const caps=site.floors.filter(b=>b.kind==='roof'&&exteriorGeorgopolNorthRoofHeight(b,b.x,b.z)!>b.y+b.h/2+.05)
  assert.ok(caps.length>0,'the town has actual pitched roof support')
  for(const b of caps){
    const ridge=exteriorGeorgopolNorthRoofHeight(b,b.x,b.z)!
    for(const p of [b,{x:b.x+b.w*.24,z:b.z+b.d*.24}]){
      const s=createExplorer('br')
      const top=exteriorGeorgopolNorthRoofHeight(b,p.x,p.z)!
      if(p!==b)assert.ok(top<ridge-.05,'the visible slope has a lower elevation away from its ridge')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,top,'roof landing at '+rel(p))
      assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Georgopol north: each residence can be crossed from its front door to its rear door and back',()=>{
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

test('Georgopol north: the apartment stair reaches the upper floor and balcony in a walkable round trip',()=>{
  const house=site.houses.find(h=>h.id==='court-flats')
  assert.ok(house&&house.upper!==undefined)
  const up=house.upper,start=house.doors[0],landing=at(70,-160.75)
  const rail=house.walls.find(b=>b.kind==='rail'&&Math.abs(b.x-landing.x)<b.w/2&&b.z>landing.z)
  assert.ok(rail)
  const stop=rail.z-rail.d/2-.30
  for(const fps of [15,30,60,90,120])for(const fast of [false,true]){
    const {s,to}=walk(start.entry,fps,fast)
    to(start.inside,house.base);to(at(70,-174.5),house.base);to(at(74.5,-174.5),house.base)
    to(at(74.5,-165.49),up);to(at(70,-165.49),up);to(landing,up)
    s.yaw=Math.PI
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast:true},1/fps)
    assert.ok(s.z>stop-.125-1e-6&&s.z<=stop,'real balcony rail prevents a fall')
    near(s.y-eye,up,'balcony stays supported')
    to(at(70,-165.49),up);to(at(74.5,-165.49),up)
    to(at(74.5,-174.5),house.base);to(at(70,-174.5),house.base)
    to(start.inside,house.base);to(start.entry,grade(start.entry))
  }
})
