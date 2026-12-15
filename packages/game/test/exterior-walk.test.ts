import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {bootcampAt as at,exteriorBootcampArea,exteriorBootcampArrival,exteriorBootcampCoreParts,exteriorBootcampLayout} from '../src/exteriorCampHall.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
type Portal=Readonly<{entry:Point;inside:Point;via?:readonly Point[]}>
const map='sanhok',eye=1.65,rates=[15,30,60,90,120] as const
const near=(a:number,b:number,message:string)=>assert.ok(Math.abs(a-b)<.004,message+': '+a+' vs '+b)
const ground=(p:Point)=>exteriorHeight(map,p.x,p.z)
function walking(start:Point,hz:number,fast:boolean){
  const s=createExplorer(map),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  const go=(p:Point,label:string,feet?:number)=>{
    const dx=p.x-s.x,dz=p.z-s.z,dt=Math.hypot(dx,dz)/speed
    if(dt<1e-8)return
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<dt*hz-1e-8;i++){
      const y=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/hz,dt-i/hz))
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-y)<.45,label+' lost ordinary support')
      assert.ok(s.y-eye>=ground(s)-.002,label+' below the terrain')
    }
    near(s.x,p.x,label+' x');near(s.z,p.z,label+' z')
    if(feet!==undefined)near(s.y-eye,feet,label+' elevation')
  }
  const portal=(d:Portal,id:string,feet:number)=>{
    for(const p of [...(d.via??[]),d.inside])go(p,id,p===d.inside?feet:undefined)
    for(const p of [...(d.via??[])].reverse())go(p,id+' return')
    go(d.entry,id+' outside',ground(d.entry))
  }
  return {s,go,portal}
}

const parts=exteriorBootcampCoreParts(),main=parts.find(p=>p.id==='west-spine')!,west=main.doors.find(d=>d.side==='west')!

test('Bootcamp: the asymmetric hall and each of its declared doors remain physically walkable',()=>{
  assert.ok(parts.some(p=>p.id.startsWith('north-arm'))&&parts.some(p=>p.id.startsWith('south-arm')))
  assert.ok(parts.some(p=>p.id==='low-west-return'))
  for(const b of parts){
    for(const f of [...b.walls,...b.floors,...b.stairs]){
      const a=exteriorBootcampArea
      assert.ok(Math.abs(f.x-a.x)+f.w*.5<=a.w*.5&&Math.abs(f.z-a.z)+f.d*.5<=a.d*.5)
    }
    for(const d of b.doors)for(const hz of rates)for(const fast of [false,true])
      walking(d.entry,hz,fast).portal(d,b.id+' '+d.side,b.base)
  }
})

test('Bootcamp: starting at the walking gate, the two restored flights reach the upper floor and guarded roof',()=>{
  const entry=exteriorBootcampArrival(),u=main.upper!,r=main.roofAccess!
  near(entry.x,west.entry.x,'west arrival x');near(entry.z,west.entry.z,'west arrival z')
  near(entry.yaw,Math.atan2(west.inside.x-entry.x,entry.z-west.inside.z),'faces true west opening')
  const route=[west.inside,at(-34.75,57.55),at(-34.75,42.25),at(-30.84,42.25),u.landing,at(-23.47,55.32),r.landing]
  for(const hz of rates)for(const fast of [false,true]){
    const {go}=walking(entry,hz,fast)
    const level=(p:Point)=>p===r.landing?r.y:p===u.landing||p===route[5]?u.y:main.base
    for(const q of [...route,...route.slice(0,-1).reverse()])go(q,'west stair loop',level(q))
    go(entry,'west escape to ground',ground(entry))
  }
})

test('Bootcamp: the west wall remains solid, supports tangential movement, and its entry lintel stops jumping',()=>{
  const x=main.bounds.x-main.bounds.w*.5
  const wall=main.walls.filter(b=>b.kind==='wall'&&Math.abs(b.x-x)<.24&&b.y<main.base+2&&b.d>2)
    .sort((a,b)=>Math.abs(a.z-west.inside.z)-Math.abs(b.z-west.inside.z))[0]
  assert.ok(wall)
  const {s,go}=walking(west.entry,60,false)
  go(west.inside,'west door',main.base)
  go({x:west.inside.x,z:wall.z},'interior beside west wall',main.base)
  s.yaw=-Math.PI/2
  for(let i=0;i<60;i++)stepExplorer(s,{forward:1},1/60)
  const clearance=s.x-wall.x-wall.w*.5
  assert.ok(clearance>=.299&&clearance<.39)
  const before=s.z
  for(let i=0;i<7;i++)stepExplorer(s,{forward:1,right:1},1/60)
  assert.ok(s.z<before-.20&&s.x>=wall.x+wall.w*.5+.3-1e-6)
  const top=main.walls.find(b=>b.kind==='lintel'&&Math.abs(b.z-west.inside.z)<.01&&Math.abs(b.x-x)<.24)!
  assert.ok(top)
  placeExplorer(s,top.x,top.z,0)
  stepExplorer(s,{jump:true},1/60)
  let max=s.y
  for(let i=0;i<60;i++){stepExplorer(s,{},1/60);max=Math.max(max,s.y)}
  assert.ok(max>main.base+eye+.2&&max<=top.y-top.h*.5-.17+1e-5)
})

test('Bootcamp: the independent low roofs are solid flight landings but do not exist in Erangel',()=>{
  for(const {roof} of parts){
    const s=createExplorer(map)
    placeExplorer(s,roof.x,roof.z,42)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<100;i++)stepExplorer(s,{},1/20)
    assert.ok(s.grounded&&!s.flying)
    // A low guard on a bordering roof is itself a traversable support.
    assert.ok(s.y-eye>=roof.y+roof.h*.5-.003&&s.y-eye<=roof.y+roof.h*.5+.9)
    assert.equal(walkBuilding(createExplorer('br'),roof.x,roof.z,eye,.45),undefined)
  }
})

test('Bootcamp: the main yard keeps a real open centre and an unfilled southeast notch',()=>{
  const {mainPad,greenNotch,courtyard}=exteriorBootcampLayout()
  assert.ok(mainPad.length>5&&greenNotch.length>=4)
  const centre={x:courtyard.reduce((a,p)=>a+p.x,0)/courtyard.length,
    z:courtyard.reduce((a,p)=>a+p.z,0)/courtyard.length}
  const {go}=walking(centre,60,false)
  go({x:centre.x+7,z:centre.z},'outdoor walk across the open courtyard')
  go(centre,'return across the courtyard',ground(centre))
})
