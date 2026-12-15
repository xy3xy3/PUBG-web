import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorCampCharlie,exteriorCampCharlieArea,exteriorCampCharlieArrival} from '../src/exteriorCampCharlie.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorCampCharlie(),{centre}=site,eye=1.65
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


const westRoute=[at(-101.693962,-53),at(-90,-67),at(-85,-72),at(-76,-78),exteriorCampCharlieArrival()]
const northRoute=[at(-83.284871,-134),at(-66,-129),at(-55,-114),at(-49,-93),at(-49,-83),at(-55,-78)]

test('Camp Charlie: west and north approaches preserve the existing road and dry ground',()=>{
  for(const [head] of [westRoute,northRoute])assert.ok(exteriorRoadDistance('sanhok',head.x,head.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorCampCharlieArea,site.bounds]){
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'site visibility and collision bounds must not trim the approach')
    }
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('sanhok',x,z)>5.1,'local structure clear of the original 9 m road')
    }
  }
  for(const path of [westRoute,northRoute])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.125)
  }
})

test('Camp Charlie: arrival walks straight through the north door without steering',()=>{
  const arrival=exteriorCampCharlieArrival()
  const ridge=site.buildings.find(b=>b.id==='ridge-workroom')!
  const door=ridge.doors.find(d=>d.side==='north')!
  const length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'straight launch reaches north door x')
    near(s.z,door.inside.z,'straight launch reaches north door z')
    near(s.y-eye,ridge.base,'straight launch is inside lower storey')
  }
})

test('Camp Charlie: both pads are traversable through all five portals, without pixel-perfect alignment',()=>{
  for(const house of site.buildings){
    const [a,...others]=house.doors
    assert.ok(a&&others.length)
    for(const b of others)for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      const shift=(p:Point,side:typeof a.side)=>side==='east'||side==='west'?{x:p.x,z:p.z+offset}:{x:p.x+offset,z:p.z}
      const start=shift(a.entry,a.side),end=shift(b.entry,b.side)
      const u=shift(a.inside,a.side),v=shift(b.inside,b.side)
      const turn=a.side===b.side||house.doors.length===2||b.side!=='east'?undefined:at(-70.9+offset,-51.4+offset)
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

test('Camp Charlie: two fly-downs per roof settle against the real shells only in Sanhok survey',()=>{
  for(const {roof} of site.buildings){
    for(const p of [roof,{x:roof.x+.24*roof.w,z:roof.z-.24*roof.d}]){
      const s=createExplorer('sanhok')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,roof.y+roof.h/2,'land on roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('br'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Camp Charlie: the high loft connects to its physical balcony, and the rail stops a fall',()=>{
  const ridge=site.buildings.find(b=>b.id==='ridge-workroom')!
  const e=ridge.doors.find(d=>d.side==='east')!,stair=ridge.stairs.find(r=>r.low===ridge.base&&r.high===ridge.upper)!
  assert.ok(e&&stair)
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.45,0,.45]){
    const {s,to}=walker(e.entry,fps,fast)
    const bend=at(-59.2,-51.4),a=at(-59.2,-54.3+offset),b=at(-68.4,-54.3+offset),mid={x:stair.x,z:a.z}
    const landing=at(-68.4,-51.4),deck=at(-56,-51.4)
    to(e.inside,ridge.base);to(bend,ridge.base);to(a,ridge.base)
    to(mid,(stair.low+stair.high)/2);to(b,stair.high);to(landing,stair.high);to(deck,stair.high)
    s.yaw=Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.x>deck.x&&s.x<=centre.x-55.53+1e-6,'rail holds both walking and running')
    near(s.y-eye,stair.high,'feet stay on balcony')
    to(landing,stair.high);to(b,stair.high);to(mid,(stair.low+stair.high)/2);to(a,ridge.base)
    to(bend,ridge.base);to(e.inside,ridge.base);to(e.entry)
  }
})

test('Camp Charlie: the entrance beneath the balcony remains at ground level with working headroom',()=>{
  const ridge=site.buildings.find(b=>b.id==='ridge-workroom')!
  const e=ridge.doors.find(d=>d.side==='east')!
  const deck=ridge.floors.find(b=>b.kind==='floor'&&b.x>ridge.bounds.x+ridge.bounds.w/2)!
  assert.ok(e&&deck&&deck.y-deck.h/2-ridge.base>2.9)
  const lintel=ridge.walls.find(b=>b.kind==='lintel'&&b.y<ridge.upper!&&Math.abs(b.z-e.inside.z)<.01)!
  assert.ok(lintel)
  for(const fps of rates)for(const fast of [false,true]){
    const {s,to}=walker(e.entry,fps,fast)
    to(e.inside,ridge.base);to(lintel,ridge.base)
    let peak=s.y
    for(let i=0;i<fps;i++){
      stepExplorer(s,{jump:i===0},1/fps)
      peak=Math.max(peak,s.y)
    }
    assert.ok(peak>ridge.base+eye+.5&&peak+.17<=lintel.y-lintel.h/2+1e-6)
    assert.ok(s.grounded)
    to(e.entry)
  }
})

test('Camp Charlie: a single walk from the west road crosses both staggered pads and can return',()=>{
  const [ridge,store]=site.buildings
  const n=ridge.doors.find(d=>d.side==='north')!,e=ridge.doors.find(d=>d.side==='east')!
  const [west,east]=store.doors
  assert.ok(n&&e&&west&&east)
  const signed=[
    ...westRoute.slice(1).map(p=>[p] as [Point]),[n.entry],[n.inside,ridge.base],
    [at(-70.9,-51.4),ridge.base],[e.inside,ridge.base],[e.entry],
    [{x:e.entry.x,z:centre.z-62}],[at(-53,-65)],[at(-53,-72.55)],[west.entry],
    [west.inside,store.base],[east.inside,store.base],[east.entry],
  ] satisfies [Point,number?][]
  const start=westRoute[0]
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(start,fps,fast)
    for(const [p,y] of signed)to(p,y)
    for(const [p,y] of signed.slice(0,-1).reverse())to(p,y)
    to(start)
  }
})
