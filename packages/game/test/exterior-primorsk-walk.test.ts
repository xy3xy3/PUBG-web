import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorPrimorsk,exteriorPrimorskArea,exteriorPrimorskArrival,exteriorPrimorskRoofHeight} from '../src/exteriorPrimorsk.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorPrimorsk(),{centre}=site,eye=1.65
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

const westRoute=[at(-108,-138.45817),at(-108,-123),exteriorPrimorskArrival()]
const eastRoute=[at(-73,-136.12484),at(-73,-115),at(-68,-104),at(-66,-96)]

test('Primorsk: the original 11 metre road still feeds two dry approaches',()=>{
  for(const [p] of [westRoute,eastRoute])assert.ok(exteriorRoadDistance('br',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorPrimorskArea,site.bounds]){
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'district bounds include all steps and all overhangs')
    }
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('br',x,z)>6,'local structure clear of the original travel lane')
    }
  }
  for(const path of [westRoute,eastRoute])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.045)
  }
})

test('Primorsk: straight from arrival reaches the main house north entrance',()=>{
  const arrival=exteriorPrimorskArrival(),house=site.buildings[0],door=house.doors.find(d=>d.side==='north')!
  assert.ok(door)
  const length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'straight launch reaches the north door x')
    near(s.z,door.inside.z,'straight launch reaches the north door z')
    near(s.y-eye,house.base,'straight launch enters the ground floor')
  }
})

test('Primorsk: north/south doors in each building admit slight offsets and have no one-way steps',()=>{
  assert.equal(site.buildings.length,2)
  for(const house of site.buildings){
    const a=house.doors.find(d=>d.side==='north')!,b=house.doors.find(d=>d.side==='south')!
    assert.ok(a&&b)
    for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      const shift=(p:Point)=>({x:p.x+offset,z:p.z})
      const start=shift(a.entry),end=shift(b.entry),u=shift(a.inside),v=shift(b.inside)
      const {to}=walker(start,fps,fast)
      to(u,house.base);to(v,house.base);to(end)
      to(v,house.base);to(u,house.base);to(start)
    }
  }
})

test('Primorsk: flying survey landings use the actual roof silhouettes only on Erangel',()=>{
  for(const {roof} of site.buildings){
    const ridge=exteriorPrimorskRoofHeight(roof,roof.x,roof.z)
    assert.ok(ridge!==undefined)
    for(const p of [roof,{x:roof.x+.24*roof.w,z:roof.z-.24*roof.d}]){
      const height=exteriorPrimorskRoofHeight(roof,p.x,p.z)!
      if(p!==roof)assert.ok(height<ridge-.05,'the offset lies on the actual slope')
      const s=createExplorer('br')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,height,'land on real roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Primorsk: the dry optional vista uses old terrain, not a dock or beach',()=>{
  const path=site.vistaRoute
  const overlook=path.at(-1)!
  assert.ok(ground(overlook)>9&&ground(overlook)<11)
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.15)
  }
})

test('Primorsk: rise to the upstairs east gallery, with a physical rail and an escape route',()=>{
  const home=site.buildings.find(b=>b.upper!==undefined)!
  const n=home.doors.find(d=>d.side==='north')!,stair=home.stairs.find(r=>r.low===home.base&&r.high===home.upper)!
  assert.ok(n&&stair)
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.45,0,.45]){
    const {s,to}=walker(n.entry,fps,fast)
    const lower=at(-104,-90.8),foot={x:stair.x+offset,z:centre.z-90.8}
    const mid={x:foot.x,z:stair.z},top={x:foot.x,z:centre.z-101.25}
    const elbow=[at(-94.7,-101.25),at(-94.7,-89.35),at(-91.4,-89.35)]
    to(n.inside,home.base);to(lower,home.base);to(foot,home.base)
    to(mid,(stair.low+stair.high)/2);to(top,stair.high)
    for(const p of elbow)to(p,stair.high)
    s.yaw=Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.x>elbow[2].x&&s.x<=centre.x-91.058+1e-6,'east rail blocks the drop')
    near(s.y-eye,stair.high,'upper gallery floor')
    for(const p of elbow.slice(0,2).reverse())to(p,stair.high)
    to(top,stair.high);to(mid,(stair.low+stair.high)/2);to(foot,home.base)
    to(lower,home.base);to(n.inside,home.base);to(n.entry)
  }
})

test('Primorsk: under the gallery stays on the old grade and the lower window blocks entry',()=>{
  const home=site.buildings.find(b=>b.upper!==undefined)!
  const under=at(-91.4,-89.35),start=at(-88.6,-89.35)
  const slab=home.floors.find(b=>b.kind==='floor'&&Math.abs(under.x-b.x)<b.w/2&&Math.abs(under.z-b.z)<b.d/2)!
  assert.ok(slab&&slab.y-slab.h/2-ground(under)>2.2)
  for(const fps of rates)for(const fast of [false,true]){
    const {s,to}=walker(start,fps,fast)
    to(under)
    s.yaw=-Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.x<under.x&&s.x>=centre.x-92.70-1e-6,'lower window stays closed at ground level')
    near(s.y-eye,ground(s),'no snap up to the usable balcony above')
    to(start)
  }
})

test('Primorsk: a yard-edge opening remains clear while its solid border stops a runner',()=>{
  const gap=[at(-104,-74.5),at(-104,-69.7)],start=at(-94,-74.5),target=at(-94,-72.2)
  const edge=site.edging.find(b=>Math.abs(target.x-b.x)<=b.w/2+1e-6&&Math.abs(target.z-b.z)<=b.d/2+1e-6)!
  assert.ok(edge&&edge.y+edge.h/2-ground(target)>.55)
  for(const fps of rates)for(const fast of [false,true]){
    const open=walker(gap[0],fps,fast)
    open.to(gap[1]);open.to(gap[0])
    const {s,to}=walker(start,fps,fast)
    s.yaw=Math.PI
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.z>start.z&&s.z<=target.z-edge.d/2-.30+1e-6)
    to(start)
  }
})

test('Primorsk: a continuous trip along the old road crosses both houses and returns',()=>{
  const path=[...westRoute,...site.waypoints.slice(1),...westRoute.slice(0,-1).reverse()]
  for(const fps of rates)for(const fast of [false,true])for(const points of [path,[...path].reverse()]){
    const {to}=walker(points[0],fps,fast)
    for(const p of points.slice(1))to(p)
  }
})
