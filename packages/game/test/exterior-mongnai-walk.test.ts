import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorMongnai,exteriorMongnaiArea,exteriorMongnaiArrival,exteriorMongnaiRoofHeight} from '../src/exteriorMongnai.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorMongnai(),{centre}=site,eye=1.65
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

const arrival=exteriorMongnaiArrival()
const roadEnd=[at(26.470588235293917,25.67401960784332),at(60,-10),at(6,-34),at(-10,-25),arrival]
const roadBranch=[at(32.72058823529392,48.79901960784332),at(54,-8),at(6,-34),at(-10,-25),arrival]

test('Mongnai: both dry foot approaches from the original highway remain open',()=>{
  for(const [p] of [roadEnd,roadBranch])assert.ok(exteriorRoadDistance('sanhok',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorMongnaiArea,site.bounds]){
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'plot bounds include the complete doors, fence panels and trunks')
    }
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('sanhok',x,z)>5.1,'new structure clear of the original 9 m road')
    }
  }
  for(const path of [roadEnd,roadBranch])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.165)
  }
})

test('Mongnai: facing straight ahead at walking arrival goes beneath the awning and inside',()=>{
  const house=site.buildings[0],door=house.doors[0],under=at(-14,-32.0)
  const awning=house.floors.find(b=>b.kind==='roof'&&b!==house.roof)!
  assert.ok(Math.abs(under.x-awning.x)<=awning.w/2&&Math.abs(under.z-awning.z)<=awning.d/2)
  assert.ok(awning.y-awning.h/2>=house.base+2.4)
  const length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'straight launch reaches west house x')
    near(s.z,door.inside.z,'straight launch reaches west house z')
    near(s.y-eye,house.base,'straight launch stayed under the porch roof')
  }
})

test('Mongnai: both houses pass through their opposite doors at forgiving offsets',()=>{
  assert.equal(site.buildings.length,2)
  for(const house of site.buildings){
    const [a,b]=house.doors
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

test('Mongnai: both pitched roofs physically support a descent only in the Sanhok walk',()=>{
  for(const {roof} of site.buildings){
    const ridge=exteriorMongnaiRoofHeight(roof,roof.x,roof.z)
    assert.ok(ridge!==undefined)
    for(const p of [roof,{x:roof.x+.24*roof.w,z:roof.z-.24*roof.d}]){
      const height=exteriorMongnaiRoofHeight(roof,p.x,p.z)!
      if(p!==roof)assert.ok(height<ridge-.05,'the offset lies on the actual slope')
      const s=createExplorer('sanhok')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,height,'land on real roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('br'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Mongnai: all 15 trunks stop a walker without closing the space around the grove',()=>{
  assert.equal(site.palms.length,15)
  for(const {trunk} of site.palms)for(const fps of rates)for(const fast of [false,true]){
    const edge=trunk.z+trunk.d/2,start={x:trunk.x,z:edge+1.2}
    const {s,to}=walker(start,fps,fast)
    s.yaw=0
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.z<start.z&&s.z>=edge+.30-1e-6,'trunk physically stops movement at '+local(s))
    near(s.y-eye,ground(s),'trunk does not lift the walker')
    to({x:s.x+.65,z:s.z});to({x:start.x+.65,z:start.z});to(start)
  }
})

test('Mongnai: the stepped fence blocks its panels but all three wide gates work',()=>{
  const gates=[
    [at(-58.2,-69.2),at(-54.35,-69.2)],[at(-23.95,-84.35),at(-23.95,-80.5)],
    [at(-39.55,-42.3),at(-39.55,-46.0)]
  ] as const
  const panels=[[-56.3,-62,-1,0],[-40,-82.4,0,-1],[-49,-44.1,0,1]]
  for(const fps of rates)for(const fast of [false,true])for(const [a,b] of gates){
    const {to}=walker(a,fps,fast)
    to(b);to(a)
  }
  for(const [x,z,dx,dz] of panels)for(const fps of rates)for(const fast of [false,true]){
    const target=at(x,z),start={x:target.x+dx*1.6,z:target.z+dz*1.6}
    const b=site.fences.find(b=>Math.abs(b.x-target.x)<=b.w/2+1e-6&&Math.abs(b.z-target.z)<=b.d/2+1e-6)
    assert.ok(b&&b.y+b.h/2-ground(target)>.9)
    const {s,to}=walker(start,fps,fast)
    s.yaw=Math.atan2(-dx,dz)
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    const d=(s.x-target.x)*dx+(s.z-target.z)*dz
    assert.ok(s.grounded&&d>.37&&d<.54,'solid part remains a barrier at '+local(s))
    near(s.y-eye,ground(s),'no invisible lift at the low fence')
    to(start)
  }
})

test('Mongnai: an unbroken round trip starts at the old road and crosses both farmhouses',()=>{
  const path=[...roadEnd,...site.waypoints.slice(1),...roadEnd.slice(0,-1).reverse()]
  for(const fps of rates)for(const fast of [false,true])for(const points of [path,[...path].reverse()]){
    const {to}=walker(points[0],fps,fast)
    for(const p of points.slice(1))to(p)
  }
})
