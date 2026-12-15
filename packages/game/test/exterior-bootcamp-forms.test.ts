import test from 'node:test'
import assert from 'node:assert/strict'
import {bootcampAt as at,exteriorBootcampArrival,exteriorBootcampCoreParts,type CampHallBox} from '../src/exteriorCampHall.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

const parts=exteriorBootcampCoreParts(),west=parts.find(b=>b.id==='west-spine')!,origin=at(0,0)
const eye=1.65,top=(b:CampHallBox)=>b.y+b.h*.5
const near=(a:number,b:number,label:string)=>assert.ok(Math.abs(a-b)<.004,`${label}: ${a} vs ${b}`)
const norm=(a:number)=>Math.round(a*1000)/1000

function drop(x:number,z:number,hz:number){
  const w=createExplorer('sanhok')
  placeExplorer(w,x,z,45)
  stepExplorer(w,{toggleFlight:true},1/hz)
  for(let i=0;i<hz*4;i++)stepExplorer(w,{},1/hz)
  assert.ok(w.grounded&&!w.flying)
  return w.y-eye
}

test('Bootcamp roof: the two wings have different real caps and the high west cap leaves a lower terrace',()=>{
  const north=parts.filter(b=>b.id.startsWith('north-arm')),south=parts.filter(b=>b.id.startsWith('south-arm'))
  const profile=(shapes:typeof north,side:number)=>shapes.map(({roof,roofForm})=>({
    outline:roofForm!.pieces.map(b=>[norm(b.x-origin.x),norm(side*(b.z-origin.z-56)),norm(b.w),norm(b.d),norm(top(b))]),
    highEdges:roofForm!.parapets.filter(b=>top(b)>top(roof)+1).map(b=>[norm(b.w),norm(b.d)]),
  }))
  assert.notDeepEqual(profile(north,1),profile(south,-1))
  for(const group of [north,south]){
    const [inner,outer]=group
    assert.ok(top(inner.roof)>top(outer.roof)+1)
    for(const b of group){
      const form=b.roofForm!
      assert.ok(form.pieces.includes(b.roof)&&form.pieces.every(f=>b.floors.includes(f)))
      assert.ok(form.parapets.every(f=>b.walls.includes(f)))
      near(drop(b.roof.x,b.roof.z,30),top(b.roof),b.id+' highest actual support')
    }
  }
  const upper=west.roofAccess!.y,area=west.roofForm!.pieces.reduce((sum,b)=>sum+b.w*b.d,0)
  assert.ok(area>675&&area<770,'dominant full rectangular high cap returned')
  for(const [x,z] of [[-36.5,40.5],[-37.1,47.2],[-13.4,74.7],[-30.1,76.2]]){
    const b=at(x,z),y=drop(b.x,b.z,60)
    near(y,west.upper!.y,'setback terrace support')
    assert.ok(y<upper-2.7)
  }
})

test('Bootcamp roof: the two small recesses remain closed support, and the original stair is the only deep opening',()=>{
  const form=west.roofForm!,ceiling=west.roofAccess!.y
  const stairs=form.openings.filter(x=>x.kind==='stair'),recesses=form.openings.filter(x=>x.kind==='recess')
  assert.equal(stairs.length,1)
  const [{area}]=stairs,{stair}=west.roofAccess!
  assert.deepEqual(area,{x:stair.x,z:stair.z,w:stair.w,d:stair.d})
  assert.equal(recesses.length,2)
  for(const r of recesses){
    assert.ok(r.depth>=.10&&r.depth<.20)
    assert.ok(form.recessPanels.some(b=>top(b)<ceiling&&b.x===r.area.x))
    for(const hz of [15,30,60,90,120])for(const offset of [-.55,0,.55])
      near(drop(r.area.x+offset,r.area.z,hz),ceiling-r.depth,r.id+' closed depth')
  }
  // Physical separation from the flight and landing, not just non-overlap
  // with a drawn line on a roof.
  const dist=(a:{x:number;z:number;w:number;d:number},b:typeof a)=>Math.hypot(
    Math.max(0,Math.abs(a.x-b.x)-(a.w+b.w)*.5),Math.max(0,Math.abs(a.z-b.z)-(a.d+b.d)*.5))
  const land={...west.roofAccess!.landing,w:0,d:0}
  for(const rail of form.parapets.filter(b=>top(b)>ceiling+1)){
    assert.ok(dist(rail,stair)>3&&dist(rail,land)>3)
  }
})

test('Bootcamp roof: the established western lower and upper flights still take a walker to the same landing',()=>{
  const arrival=exteriorBootcampArrival(),gate=west.doors.find(d=>d.side==='west')!
  const upper=west.upper!,roof=west.roofAccess!
  for(const [p,x,z] of [[arrival,-41.87,57.55],[upper.landing,-30.84,55.32],[roof.landing,-23.47,71.01]] as const){
    const expected=at(x,z)
    assert.ok(Math.hypot(p.x-expected.x,p.z-expected.z)<.02)
  }
  const s=createExplorer('sanhok')
  placeExplorer(s,arrival.x,arrival.z,0)
  const route=[gate.inside,at(-34.75,57.55),at(-34.75,42.25),at(-30.84,42.25),upper.landing,at(-23.47,55.32),roof.landing]
  const follow=(p:{x:number;z:number},hz=60)=>{
    const dx=p.x-s.x,dz=p.z-s.z,t=Math.hypot(dx,dz)/4.5
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<t*hz-1e-8;i++){
      stepExplorer(s,{forward:1},Math.min(1/hz,t-i/hz))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,p.x,'route x');near(s.z,p.z,'route z')
  }
  near(upper.y,18.2747613,'original upper floor')
  near(roof.y,21.2547613,'original roof floor')
  for(const p of route){
    follow(p)
    if(p===upper.landing)near(s.y-eye,upper.y,'upper landing')
    if(p===roof.landing)near(s.y-eye,roof.y,'roof landing')
  }
  for(const p of [...route.slice(0,-1).reverse(),arrival])follow(p)
})
