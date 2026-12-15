import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorTatMok,exteriorTatMokArea,exteriorTatMokArrival,exteriorTatMokRoofHeight} from '../src/exteriorTatMok.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorTatMok(),{centre}=site,[barn,shed]=site.buildings,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(3),+(z-centre.z).toFixed(3)]
const ground=({x,z}:Point)=>exteriorHeight('sanhok',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const rates=[15,30,60,90,120] as const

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
const arrival=exteriorTatMokArrival()
const north=[at(76.504503,-120),at(86,-119),at(95,-114),arrival]
const south=[at(31.760317,-68),at(43,-67),at(53,-61),at(67,-61),at(83,-58),at(94,-54),at(102,-51)]
const outside=[south.at(-1)!,at(115,-50),at(124,-61),at(128,-75),at(129,-90),at(127,-106),
  at(121,-118),at(110,-118),arrival]

test('Tat Mok: north and south routes still leave the original road onto dry, unchanged soil',()=>{
  for(const [p] of [north,south])assert.ok(exteriorRoadDistance('sanhok',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorTatMokArea,site.bounds])
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'bounds include all roofs, footing and equipment volumes')
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++)
      assert.ok(exteriorRoadDistance('sanhok',b.x+(i/nx-.5)*b.w,b.z+(j/nz-.5)*b.d)>4.7,
        'built footprint remains beyond the 9m road shoulder')
  }
  for(const path of [north,south])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.092)
  }
})

test('Tat Mok: default yaw reaches the taller barn through its north opening without steering',()=>{
  const door=barn.doors[0],length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'default yaw reaches north opening x')
    near(s.z,door.inside.z,'default yaw reaches north opening z')
    near(s.y-eye,barn.base,'reach raised barn floor')
  }
})

test('Tat Mok: barn has two opposing openings and a transverse side gate, all passable off-centre',()=>{
  const [n,s,e]=barn.doors
  assert.deepEqual([n.side,s.side,e.side],['north','south','east'])
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
    const cross=(p:Point)=>({x:p.x+offset,z:p.z}),long=(p:Point)=>({x:p.x,z:p.z+offset})
    const a=cross(n.entry),b=cross(s.entry),u=cross(n.inside),v=cross(s.inside)
    const end=long(e.entry),inside=long(e.inside),corner={x:u.x,z:inside.z}
    const {to}=walker(a,fps,fast)
    to(u,barn.base);to(v,barn.base);to(b)
    to(v,barn.base);to(corner,barn.base);to(inside,barn.base);to(end)
    to(inside,barn.base);to(corner,barn.base);to(u,barn.base);to(a)
  }
})

test('Tat Mok: woodshed can be crossed east to west, including the offset middle opening',()=>{
  const [w,e]=shed.doors
  assert.deepEqual([w.side,e.side],['west','east'])
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
    const long=(p:Point)=>({x:p.x,z:p.z+offset})
    const a=long(w.entry),b=long(e.entry),u=long(w.inside),v=long(e.inside)
    const {to}=walker(a,fps,fast)
    to(u,shed.base);to(v,shed.base);to(b)
    to(v,shed.base);to(u,shed.base);to(a)
  }
})

test('Tat Mok: both exterior closed log stacks stop movement without making the walking route sticky',()=>{
  assert.equal(site.stacks.length,2)
  for(const {shell} of site.stacks){
    assert.ok(site.walls.includes(shell))
    for(const fps of rates)for(const fast of [false,true])for(const axis of ['x','z'] as const){
      for(const direction of [-1,1]){
        const half=(axis==='x'?shell.w:shell.d)/2
        const yaw=axis==='x'?direction*Math.PI/2:direction===1?Math.PI:0
        const start={x:shell.x,z:shell.z,[axis]:shell[axis]-direction*(half+1.7)}
        const {s,to}=walker(start,fps,fast)
        s.yaw=yaw
        for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
        assert.ok(s.grounded&&!s.flying)
        const clearance=direction*(shell[axis]-s[axis])-half
        assert.ok(clearance>=.30-1e-6&&clearance<.48,'stack shell stops the walker at its real surface')
        near(s.y-eye,ground(s),'blocked beside rather than raised onto the stack')
        to(start)
      }
    }
  }
})

test('Tat Mok: the two different pitched roof orientations support a flight landing only on Sanhok',()=>{
  assert.notEqual(barn.pitch.a,shed.pitch.a)
  assert.notEqual(barn.pitch.c,shed.pitch.c)
  for(const {roof} of [barn,shed]){
    const ridge=exteriorTatMokRoofHeight(roof,roof.x,roof.z)!
    for(const p of [roof,{x:roof.x+.23*roof.w,z:roof.z+.23*roof.d}]){
      const altitude=exteriorTatMokRoofHeight(roof,p.x,p.z)!
      if(p!==roof)assert.ok(altitude<ridge-.05)
      const s=createExplorer('sanhok')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,altitude,'land on the local geometry at '+local(p))
      assert.equal(walkBuilding(createExplorer('br'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Tat Mok: eastern perimeter stays ordinary terrain without an artificial path or bridge',()=>{
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(outside[0],fps,fast)
    for(const p of [...outside.slice(1),...outside.slice(0,-1).reverse()])to(p,ground(p),.034)
  }
})

test('Tat Mok: the older road reaches the yard, both sheds and a second old road approach in one walk',()=>{
  const junction=6,p=site.waypoints[junction]
  const link=[p,at(119.5,-54),at(114,-51),south.at(-1)!]
  const fork=[...link.slice(1),...south.slice(0,-1).reverse(),...south.slice(1),...link.slice(0,-1).reverse()]
  const through=site.waypoints.slice(1).flatMap((p,i)=>i===junction-1?[p,...fork]:[p])
  const trip=[...north,...through,...north.slice(0,-1).reverse()]
  for(const fps of rates)for(const fast of [false,true])for(const path of [trip,[...trip].reverse()]){
    const {to}=walker(path[0],fps,fast)
    for(const p of path.slice(1))to(p)
  }
})
