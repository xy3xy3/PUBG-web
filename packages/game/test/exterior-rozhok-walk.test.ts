import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance,exteriorBridges} from '../src/exteriorRoads.js'
import {exteriorRozhok,exteriorRozhokArrival,exteriorRozhokRoofHeight} from '../src/exteriorRozhok.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorRozhok(),{centre}=site,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(4),+(z-centre.z).toFixed(4)]
const ground=({x,z}:Point)=>exteriorHeight('br',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const rates=[15,30,60,90,120] as const

function walker(start:Point,fps:number,fast:boolean){
  const s=createExplorer('br'),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  assert.ok(s.grounded&&!s.flying,'start grounded at '+local(start))
  const to=(goal:Point,feet?:number)=>{
    const dx=goal.x-s.x,dz=goal.z-s.z,dt=Math.hypot(dx,dz)/speed
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<dt*fps-1e-8;i++){
      const y=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-y)<.45,'lost footing at '+local(s))
    }
    near(Math.hypot(s.x-goal.x,s.z-goal.z),0,'reached '+local(goal)+' from '+local(s))
    if(feet!==undefined)near(s.y-eye,feet,'feet at '+local(goal))
  }
  return {s,to}
}

test('Rozhok: the two old roadheads remain open and the 146 m river bridge is unchanged',()=>{
  const arrival=exteriorRozhokArrival(),east=at(111.6421568627448,-44),south=at(62,61.483)
  const ePath=[east,at(97,-42),at(77,-39),arrival]
  const sPath=[south,at(56,51),at(46,32),at(38,22),at(49,-23),arrival]
  assert.ok(exteriorRoadDistance('br',east.x,east.z)<.03&&exteriorRoadDistance('br',south.x,south.z)<.03)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=b.x+(i/nx-.5)*b.w,z=b.z+(j/nz-.5)*b.d
      assert.ok(exteriorRoadDistance('br',x,z)>6,'original 11 m carriageway plus clearance')
    }
  }
  for(const path of [ePath,sPath])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p))
  }
  const bridge=exteriorBridges('br').find(b=>b.id==='br-span-5')!
  assert.ok(bridge&&bridge.length===146&&bridge.width===11&&bridge.y===8)
  for(const u of [-4.2,0,4.2]){
    const end=(d:number)=>({x:bridge.x+d*bridge.dx-u*bridge.dz,z:bridge.z+d*bridge.dz+u*bridge.dx})
    const a=end(-bridge.length/2),b=end(bridge.length/2)
    const {to}=walker(a,30,true)
    to(b,bridge.y);to(a,bridge.y)
  }
})

test('Rozhok: flight lands on the shared flat and pitched roof surfaces only on Erangel',()=>{
  let pitched=0,flat=0
  for(const {roof} of site.buildings){
    const roofHeight=exteriorRozhokRoofHeight(roof,roof.x,roof.z)
    if(roofHeight===undefined)flat++;else pitched++
    for(const p of [roof,{x:roof.x+roof.w*.24,z:roof.z+roof.d*.24}]){
      const cap=roof.y+roof.h/2
      const height=exteriorRozhokRoofHeight(roof,p.x,p.z)??cap
      if(p!==roof&&roofHeight!==undefined)assert.ok(height<roofHeight-.05,'the slope is physical')
      const s=createExplorer('br')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,height,'roof at '+local(p))
      assert.equal(walkBuilding(createExplorer('sanhok'),s.x,s.z,eye,.45),undefined)
    }
  }
  assert.ok(pitched>0&&flat>0)
})

test('Rozhok: three houses connect their north and south doors with forgiving approaches',()=>{
  assert.equal(site.buildings.length,3)
  for(const house of site.buildings){
    const [south,north]=house.doors
    assert.equal(south.side,'south');assert.equal(north.side,'north')
    for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      const shifted=(p:Point)=>({x:p.x+offset,z:p.z})
      const start=shifted(south.entry),end=shifted(north.entry)
      const a=shifted(south.inside),b=shifted(north.inside)
      const {to}=walker(start,fps,fast)
      to(a,house.base);to(b,house.base);to(end,ground(end))
      to(b,house.base);to(a,house.base);to(start,ground(start))
    }
  }
})

test('Rozhok: the apartment crosses its internal stairs, upstairs divided room and balcony in both directions',()=>{
  const flat=site.buildings.find(b=>b.id==='bent-street-flats')
  assert.ok(flat&&flat.upper!==undefined)
  const [south,north]=flat.doors
  const {base,upper}=flat
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.45,0,.45]){
    const {to}=walker(south.entry,fps,fast)
    const corridor=[at(16.8,-26.1),at(22.1,-26.1),at(22.1,-19.85),at(25.65+offset,-19.85)]
    const landing=at(25.65+offset,-31.8+offset),room=at(17.2,-31.8+offset)
    const gallery=[at(28.65,-31.8+offset),at(28.65,-25.10+offset),at(31.3,-25.10+offset)]
    to(south.inside,base)
    for(const p of corridor)to(p,base)
    to(landing,upper);to(room,upper);to(landing,upper)
    for(const p of [...gallery,...gallery.slice(0,-1).reverse()])to(p,upper)
    to(landing,upper)
    for(const p of [...corridor].reverse())to(p,base)
    to(south.inside,base);to(north.inside,base);to(north.entry,ground(north.entry))
  }
})

test('Rozhok: walking underneath the apartment balcony preserves dry ground and an escape route',()=>{
  const start=at(34.1,-25.10),under=at(30.5,-25.10),flat=site.buildings[0]
  const balcony=flat.floors.find(b=>b.kind==='floor'&&Math.abs(b.x-under.x)<b.w/2&&Math.abs(b.z-under.z)<b.d/2)
  assert.ok(balcony&&balcony.y-balcony.h/2-ground(under)>2.08)
  for(const fps of rates)for(const fast of [false,true]){
    const {s,to}=walker(start,fps,fast)
    to(under,ground(under))
    s.yaw=-Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.x>=centre.x+30.30-1e-5&&s.x<=under.x)
    near(s.y-eye,ground(s),'floor under balcony')
    to(start,ground(start))
  }
})

test('Rozhok: the west yard has a ground-level opening and intact low borders',()=>{
  const house=site.buildings.find(b=>b.id==='blue-verge')!
  for(const fps of rates)for(const fast of [false,true]){
    const entry=at(-51.6,5.4),yard=at(-51.6,1.6)
    const {to}=walker(entry,fps,fast)
    to(yard,ground(yard));to(house.doors[0].entry,ground(house.doors[0].entry))
    to(house.doors[0].inside,house.base)
    to(house.doors[0].entry,ground(house.doors[0].entry));to(yard,ground(yard));to(entry,ground(entry))
    const outside=at(-58.2,5.4),curb=at(-58.2,3.7)
    const probe=walker(outside,fps,fast)
    probe.s.yaw=0
    for(let i=0;i<fps;i++)stepExplorer(probe.s,{forward:1,fast},1/fps)
    assert.ok(probe.s.z>curb.z+.30&&probe.s.z<curb.z+.60,'intact border blocks the shortcut')
    probe.to(outside,ground(outside))
  }
})
