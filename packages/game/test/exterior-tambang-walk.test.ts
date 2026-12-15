import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight,exteriorSurface} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorTambang,exteriorTambangArea,exteriorTambangArrival,exteriorTambangRoofHeight} from '../src/exteriorTambang.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorTambang(),{centre}=site,[timber,cottage]=site.buildings,eye=1.65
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
const arrival=exteriorTambangArrival()
const west=[at(101,19.7085218703),at(100,11),at(100,3),arrival]
const east=[at(127,15.7085218703),at(124,10),at(116,6),at(108,5),at(100,3),arrival]

test('Tambang: both approach paths use the same original dry road spur',()=>{
  for(const [p] of [west,east])assert.ok(exteriorRoadDistance('sanhok',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorTambangArea,site.bounds])
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'all local volumes remain covered by the main collision area')
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++)
      assert.ok(exteriorRoadDistance('sanhok',b.x+(i/nx-.5)*b.w,b.z+(j/nz-.5)*b.d)>4.7,
        'only existing ground reaches the original carriageway')
  }
  for(const path of [west,east,[west[0],east[0]]])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.146)
  }
})

test('Tambang: default forward crosses the raised wooden porch and south door',()=>{
  const d=timber.doors[0],length=Math.hypot(d.inside.x-arrival.x,d.inside.z-arrival.z)
  assert.equal(d.side,'south')
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,d.inside.x,'walk straight through southern opening x')
    near(s.z,d.inside.z,'walk straight through southern opening z')
    near(s.y-eye,timber.base,'reach the wood flooring')
  }
})

test('Tambang: the timber room joins its staggered south and north doors through the interior partition',()=>{
  const [south,north]=timber.doors
  assert.deepEqual([south.side,north.side],['south','north'])
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.47,0,.47]){
    const shift=(p:Point)=>({x:p.x+offset,z:p.z})
    const a=shift(south.entry),b=shift(north.entry),u=shift(south.inside),v=shift(north.inside)
    const f=timber.base,{to}=walker(a,fps,fast)
    const turn={x:u.x,z:centre.z-8.86+offset},corner={x:v.x,z:turn.z}
    to(u,f);to(turn,f);to(corner,f);to(v,f);to(b)
    to(v,f);to(corner,f);to(turn,f);to(u,f);to(a)
  }
})

test('Tambang: the cottage south and transverse east doors also work off-centre and return to natural ground',()=>{
  const [south,east]=cottage.doors
  assert.deepEqual([south.side,east.side],['south','east'])
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.44,0,.44]){
    const across=(p:Point)=>({x:p.x+offset,z:p.z}),along=(p:Point)=>({x:p.x,z:p.z+offset})
    const a=across(south.entry),b=along(east.entry),u=across(south.inside),v=along(east.inside)
    const f=cottage.base,{to}=walker(a,fps,fast),turn={x:u.x,z:v.z}
    to(u,f);to(turn,f);to(v,f);to(b)
    to(v,f);to(turn,f);to(u,f);to(a)
  }
})

test('Tambang: the porch supports feet and its real post stops sideways walking without trapping',()=>{
  const post=timber.walls.find(b=>b.kind==='column'&&b.y>timber.base&&Math.abs(b.x-centre.x-89.37)<.01)!
  assert.ok(post)
  const p={x:arrival.x,z:post.z}
  for(const fps of rates)for(const fast of [false,true]){
    const {s,to}=walker(arrival,fps,fast)
    to(p,timber.base)
    s.yaw=-Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    const clearance=s.x-post.x-post.w/2
    assert.ok(s.grounded&&!s.flying&&clearance>=.30-1e-6&&clearance<.48,
      'body reaches the solid side post without crossing it')
    near(s.y-eye,timber.base,'remain on the original deck plane')
    to(p,timber.base);to(arrival)
  }
})

test('Tambang: the two perpendicular ridges support landings on their actual Sanhok roof shapes',()=>{
  assert.ok(timber.pitch.a>0&&timber.pitch.c===0)
  assert.ok(cottage.pitch.a===0&&cottage.pitch.c>0)
  for(const house of [timber,cottage]){
    const {roof}=house
    const ridge=exteriorTambangRoofHeight(roof,roof.x,roof.z)!
    const parallel=house===timber?{x:roof.x+1.2,z:roof.z}:{x:roof.x,z:roof.z+1.2}
    near(exteriorTambangRoofHeight(roof,parallel.x,parallel.z)!,ridge,'ridge runs in the proper direction')
    const cross=house===timber?{x:roof.x,z:roof.z+1.2}:{x:roof.x+1.2,z:roof.z}
    assert.ok(exteriorTambangRoofHeight(roof,cross.x,cross.z)!<ridge-.17)
    for(const p of [parallel,cross]){
      const h=exteriorTambangRoofHeight(roof,p.x,p.z)!
      const s=createExplorer('sanhok')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,h,'land on the actual shelter ridge or face')
      assert.equal(walkBuilding(createExplorer('br'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Tambang: the west-facing overlook can be reached on existing dry terrain, never a new dock or pool',()=>{
  const vista=site.vista
  assert.ok(vista.length>5)
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(vista[0],fps,fast)
    for(const p of [...vista.slice(1),...vista.slice(0,-1).reverse()]){
      const h=ground(p)
      assert.ok(h>7.9)
      near(exteriorSurface('sanhok',p.x,p.z),h,'the hillside point has no deck')
      to(p,h,.096)
    }
  }
})

test('Tambang: two houses, their open hillside lane and both original road starts connect as one walk',()=>{
  const local=site.waypoints.map((p,i)=>({p,h:i===1||i===2?timber.base:i===5?cottage.base:ground(p)}))
  const trip=[...west.map(p=>({p,h:ground(p)})),...local.slice(1),
    ...east.slice(0,-1).reverse().map(p=>({p,h:ground(p)}))]
  for(const fps of rates)for(const fast of [false,true])for(const route of [trip,[...trip].reverse()]){
    const {to}=walker(route[0].p,fps,fast)
    for(const {p,h} of route.slice(1))to(p,h)
  }
})
