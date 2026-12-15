import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer,type ExplorerState} from '../src/explorer.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {exteriorAirfield,exteriorAirfieldArrival} from '../src/exteriorAirfield.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point={x:number;z:number}
const airfield=exteriorAirfield(),{centre}=airfield,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const ground=({x,z}:Point)=>exteriorHeight('br',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const local=({x,z}:Point)=>[x-centre.x,z-centre.z]
function walk(start:Point, fps:number,fast:boolean){
  const s=createExplorer('br'),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  assert.ok(s.grounded&&!s.flying)
  const to=(goal:Point,feet?:number,straight=false)=>{
    const dx=goal.x-s.x,dz=goal.z-s.z
    if(!straight)s.yaw=Math.atan2(dx,-dz)
    const time=Math.hypot(dx,dz)/speed
    for(let i=0;i<time*fps-1e-8;i++){
      const prev=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,time-i/fps))
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-prev)<.45,'lost footing at '+local(s))
    }
    near(Math.hypot(s.x-goal.x,s.z-goal.z),0,'reached '+local(goal)+' from '+local(s))
    if(feet!==undefined)near(s.y-eye,feet,'floor at '+local(goal))
  }
  return {s,to}
}

test('Airfield: the building shells do not cover the existing paved road',()=>{
  const net=exteriorNetwork('br')
  for(const b of [...airfield.floors,...airfield.walls,...airfield.stairs]){
    const w=Math.ceil(b.w),d=Math.ceil(b.d)
    for(let i=0;i<=w;i++)for(let j=0;j<=d;j++){
      const x=b.x+(i/w-.5)*b.w,z=b.z+(j/d-.5)*b.d
      assert.ok(net.roadDistance(x,z)>6,'footprint occupies none of the 11 m road')
    }
  }
})

test('Airfield: the long open strip remains walkable in both directions across its full width',()=>{
  const {strip}=airfield
  const points=[-.32,0,.32].map(offset=>[
    {x:strip.x+strip.w*offset,z:strip.z-strip.d/2+1},
    {x:strip.x+strip.w*offset,z:strip.z+strip.d/2-1},
  ])
  assert.ok(strip.d>140&&strip.w>18)
  for(const [north,south] of points)for(const fps of [15,30,60,90]){
    const {to}=walk(north,fps,true)
    to(south,ground(south));to(north,ground(north))
  }
})

test('Airfield: the old south road leads to the apron and the full-depth high-bay shed',()=>{
  const oldRoad=at(-170.81078431372578,122.6215686274515)
  assert.ok(exteriorNetwork('br').roadDistance(oldRoad.x,oldRoad.z)<.03,'begin on the actual road')
  const arrival=exteriorAirfieldArrival()
  for(const fps of [15,30,60,90])for(const fast of [false,true]){
    const {s,to}=walk(oldRoad,fps,fast)
    to(at(-146,96),ground(at(-146,96)));to(arrival,ground(arrival))
    s.yaw=arrival.yaw
    const approach={x:arrival.x,z:centre.z+76}
    to(approach,undefined,true);to(at(-99,70),airfield.apron.level)
    to(at(-108,60.5),airfield.apron.level);to(at(-132,60.5),airfield.hangar.level)
    to(at(-136,60.5),airfield.hangar.level);to(at(-136,76),ground(at(-136,76)))
    to(at(-136,59.8),airfield.hangar.level);to(at(-159,59.8),ground(at(-159,59.8)))
    to(at(-136,59.8),airfield.hangar.level);to(at(-132,60.5),airfield.hangar.level)
    to(at(-108,60.5),airfield.apron.level);to(at(-99,70),airfield.apron.level)
    to(approach);to(arrival,ground(arrival));to(at(-146,96));to(oldRoad,ground(oldRoad))
  }
})

test('Airfield: the service doors work and the outside stairs reach the service roof and return',()=>{
  const arrival=exteriorAirfieldArrival(),x=-109.48
  for(const fps of [15,30,60,90,120])for(const fast of [false,true]){
    const {to}=walk(arrival,fps,fast)
    to(at(x,86),ground(at(x,86)));to(at(x,79),airfield.service.level);to(at(x,70),airfield.apron.level)
    to(at(x,79),airfield.service.level);to(at(-103.5,79),airfield.service.level)
    to(at(-103.5,80.55),airfield.service.level);to(at(-99.8,80.55),ground(at(-99.8,80.55)))
    to(at(-103.5,80.55),airfield.service.level);to(at(-103.5,79),airfield.service.level)
    to(at(x,79),airfield.service.level);to(at(x,86),ground(at(x,86)))
    const landing=82.20
    const route=[[-123.5,86],[-123.5,73.2],[-120.3,73.2],[-120.3,landing],[-113.7,landing],[-109.7,77.6]]
    for(const path of [route,route.slice(0,-1).reverse()])for(const [x,z] of path){
      const p=at(x,z),rooftop=z===landing||z===77.6
      to(p,rooftop?airfield.service.roof:ground(p))
    }
    to(arrival,ground(arrival))
  }
})

test('Airfield: the stair landing allows the turn to the service roof without a pixel-perfect approach',()=>{
  for(const dx of [-.35,0,.35])for(const dz of [-.35,0,.35])for(const fps of [15,90]){
    const start=at(-120.3+dx,73.2),{to}=walk(start,fps,true),high=airfield.service.roof
    const landing=at(-120.3+dx,82.20+dz),roof=at(-113.7,82.20+dz)
    to(landing,high);to(roof,high);to(landing,high);to(start,ground(start))
  }
})

test('Airfield: flight can end on either real roof only on the Erangel survey',()=>{
  for(const p of [airfield.hangar,airfield.service]){
    const caps=airfield.floors.filter(b=>b.kind==='roof'&&Math.abs(b.x-p.x)<b.w/2&&Math.abs(b.z-p.z)<b.d/2)
    assert.ok(caps.length>0,'solid roofs are distinct from rendered decoration')
    const s=createExplorer('br')
    placeExplorer(s,p.x,p.z,46)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
    assert.ok(s.grounded&&!s.flying)
    near(s.y-eye,Math.max(...caps.map(b=>b.y+b.h/2)),'landing on the visible roof')
    assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
  }
})
