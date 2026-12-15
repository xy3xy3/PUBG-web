import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorKhao,exteriorKhaoArea,exteriorKhaoArrival,exteriorKhaoRoofHeight} from '../src/exteriorKhao.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorKhao(),{centre}=site,eye=1.65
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

const southRoute=[at(22,56.688),at(18,45),at(11,39),at(4,35),at(-9,30),exteriorKhaoArrival()]
const eastRoute=[at(53,5.958779),at(43,-5),at(24,-7),at(10,3),at(-2,8),exteriorKhaoArrival()]

test('Khao: the original road and both dry approaches survive the new skirting and homes',()=>{
  for(const [p] of [southRoute,eastRoute])assert.ok(exteriorRoadDistance('sanhok',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorKhaoArea,site.bounds]){
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'the site bounds include full stairs and stilt posts')
    }
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('sanhok',x,z)>5.1,'new shell clear of original 9 m road')
    }
  }
  for(const path of [southRoute,eastRoute])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.125)
  }
})

test('Khao: walk straight from the arrival marker into the north house',()=>{
  const arrival=exteriorKhaoArrival(),house=site.buildings[0],door=house.doors.find(d=>d.side==='south')!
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
    near(s.y-eye,house.base,'straight launch enters the north house')
  }
})

test('Khao: door pairs and the cross-hall turn allow arrival walks off the exact centreline',()=>{
  for(const house of site.buildings){
    const [a,...others]=house.doors
    assert.ok(a&&others.length)
    for(const b of others)for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      const shift=(p:Point,side:typeof a.side)=>side==='east'||side==='west'?{x:p.x,z:p.z+offset}:{x:p.x+offset,z:p.z}
      const start=shift(a.entry,a.side),end=shift(b.entry,b.side),u=shift(a.inside,a.side),v=shift(b.inside,b.side)
      const turn=b.side==='east'?at(-12.1+offset,-31.7+offset):undefined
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

test('Khao: roof support matches the actual sloping construction and is Sanhok only',()=>{
  let pitched=0
  for(const {roof} of site.buildings){
    const ridge=exteriorKhaoRoofHeight(roof,roof.x,roof.z)
    if(ridge!==undefined)pitched++
    for(const p of [roof,{x:roof.x+.24*roof.w,z:roof.z-.24*roof.d}]){
      const height=exteriorKhaoRoofHeight(roof,p.x,p.z)??roof.y+roof.h/2
      if(p!==roof&&ridge!==undefined)assert.ok(height<ridge-.05)
      const s=createExplorer('sanhok')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,height,'land on actual roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('br'),p.x,p.z,eye,.45),undefined)
    }
  }
  assert.ok(pitched>0)
})

test('Khao: a dry trail under the raised house reaches the west view then the old beach',()=>{
  const arrival=exteriorKhaoArrival()
  const under=at(-31.5,26.2)
  const ceiling=site.floors.find(b=>b.kind==='floor'&&Math.abs(b.x-under.x)<b.w/2&&Math.abs(b.z-under.z)<b.d/2)
  assert.ok(ceiling&&ceiling.y-ceiling.h/2-ground(under)>1.82,'real clearance underneath the house')
  const path=[arrival,at(-20,25),at(-22,26.2),under,at(-46,26.2),at(-48,35),
    at(-76,35),at(-94,37),at(-104,27),at(-102,25)]
  assert.ok(ground(path.at(-1)!)>0&&ground(path.at(-1)!)<1,'dry beach near sea level')
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.165)
  }
})

test('Khao: the stilt house climbs from the yard to the west veranda, whose rail stops a fall',()=>{
  const house=site.buildings[1],north=house.doors.find(d=>d.side==='north')!
  assert.ok(north)
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.45,0,.45]){
    const {s,to}=walker({x:north.entry.x+offset,z:north.entry.z},fps,fast)
    const inside={x:north.inside.x+offset,z:north.inside.z},turn=at(-32.1+offset,26.85+offset),deck=at(-43.6,26.85+offset)
    to(inside,house.base);to(turn,house.base);to(deck,house.base)
    s.yaw=-Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.x<deck.x&&s.x>=centre.x-44.23-1e-6,'veranda rail prevents a fall')
    near(s.y-eye,house.base,'platform remains at the raised floor')
    assert.ok(s.grounded&&!s.flying&&s.y-eye-ground(s)>1.85)
    to(turn,house.base);to(inside,house.base);to({x:north.entry.x+offset,z:north.entry.z})
  }
})

test('Khao: the original south road connects both houses and the west lookout in one continuous trip',()=>{
  const [warehouse,stilt]=site.buildings
  const w=warehouse.doors.find(d=>d.side==='south')!,e=warehouse.doors.find(d=>d.side==='east')!
  const n=stilt.doors.find(d=>d.side==='north')!,s=stilt.doors.find(d=>d.side==='south')!
  assert.ok(w&&e&&n&&s)
  const signed=[
    ...southRoute.slice(1).map(p=>[p] as [Point]),[w.entry],[w.inside,warehouse.base],
    [at(-12.1,-31.7),warehouse.base],[e.inside,warehouse.base],[e.entry],
    [at(2,-23)],[at(2,3)],[at(-13,10)],[at(-25,10)],[n.entry],
    [n.inside,stilt.base],[s.inside,stilt.base],[s.entry],
    [at(-37,44)],[at(-48,35)],
  ] satisfies [Point,number?][]
  const start=southRoute[0]
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(start,fps,fast)
    for(const [p,y] of signed)to(p,y)
    for(const [p,y] of signed.slice(0,-1).reverse())to(p,y)
    to(start)
  }
})
