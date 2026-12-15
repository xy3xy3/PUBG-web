import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorRozhokTerraces,exteriorRozhokTerraceAreas,exteriorRozhokTerraceRoofHeight} from '../src/exteriorRozhokTerraces.js'
import {exteriorRozhok} from '../src/exteriorRozhok.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorBridges,exteriorRoadDistance} from '../src/exteriorRoads.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const map='br',eye=1.65,site=exteriorRozhokTerraces(),rates=[15,30,60,90,120] as const
const native=({x,z}:Point)=>exteriorHeight(map,x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.008,`${why}: ${a} vs ${b}`)
const id=({x,z}:Point)=>(x-site.centre.x).toFixed(2)+','+(z-site.centre.z).toFixed(2)
function walking(start:Point,hz:number,fast:boolean){
  const s=createExplorer(map),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  return (end:Point,feet?:number)=>{
    const dx=end.x-s.x,dz=end.z-s.z,t=Math.hypot(dx,dz)/speed
    if(t<1e-8){if(feet!==undefined)near(s.y-eye,feet,'height at '+id(end));return}
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<t*hz-1e-8;i++){
      const y=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/hz,t-i/hz))
      assert.ok(s.grounded&&!s.flying&&s.y-eye>=native(s)-.008&&Math.abs(s.y-y)<.45,'footing '+id(s))
    }
    near(Math.hypot(s.x-end.x,s.z-end.z),0,'reached '+id(end)+' from '+id(s))
    if(feet!==undefined)near(s.y-eye,feet,'height at '+id(end))
  }
}

test('Rozhok terraces: four native dry roofs share one terrain page, outside the old roads and bridge',()=>{
  assert.equal(exteriorRozhok().buildings.length,3)
  assert.equal(site.groups.length,2)
  assert.equal(site.houses.length,4)
  assert.deepEqual(site.groups.map(p=>p.houses.length),[2,2])
  const span=exteriorBridges(map).find(p=>p.id==='br-span-5')!
  assert.deepEqual([span.length,span.width,span.y],[146,11,8])
  for(const [idx,p] of site.groups.entries()){
    // Same one 200 metre chart with a little native shoulder beyond the
    // actual pads; no physical or painted geometry clipped by a page edge.
    assert.ok(p.bounds.x-p.bounds.w/2-4>=-200&&p.bounds.x+p.bounds.w/2+4<=0)
    assert.ok(p.bounds.z-p.bounds.d/2-4>=-1200&&p.bounds.z+p.bounds.d/2+4<=-1000)
    const a=exteriorRozhokTerraceAreas[idx]
    for(const b of [...p.floors,...p.walls,...p.stairs]){
      assert.ok(Math.abs(a.x-b.x)+b.w/2<=a.w/2&&Math.abs(a.z-b.z)+b.d/2<=a.d/2)
      for(let u=0,n=Math.max(1,Math.ceil(b.w));u<=n;u++)
        for(let v=0,m=Math.max(1,Math.ceil(b.d));v<=m;v++){
          const x=b.x+b.w*(u/n-.5),z=b.z+b.d*(v/m-.5)
          assert.ok(exteriorRoadDistance(map,x,z)>16,'keep old roadway clear')
          assert.ok(native({x,z})>11,'keep every visible support on dry ground')
        }
    }
  }
})

test('Rozhok terraces: both old approach routes and both new group loops remain walkable both ways',()=>{
  for(const path of Object.values(site.paths))for(const hz of rates)for(const fast of [false,true]){
    const to=walking(path[0],hz,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,native(p))
  }
  for(const group of site.groups)for(const hz of rates)for(const fast of [false,true])
    for(const reverse of [false,true]){
      const route=reverse?group.tour.slice().reverse():group.tour
      const to=walking(route[0],hz,fast)
      for(const p of route.slice(1))to(p)
      to(group.entry,native(group.entry))
    }
})

test('Rozhok terraces: eight true offset doors, four through routes and one genuine upper floor',()=>{
  for(const h of site.houses)for(const hz of rates)for(const fast of [false,true]){
    assert.equal(h.doors.length,2)
    for(const d of h.doors)for(const offset of [-.5,0,.5]){
      const shift=({x,z}:Point)=>d.side==='north'||d.side==='south'?{x:x+offset,z}:{x,z:z+offset}
      const from=shift(d.entry),to=walking(from,hz,fast)
      to(shift(d.inside),h.base);to(from,native(from))
    }
    const [a,b]=h.doors,to=walking(a.entry,hz,fast)
    for(const p of [a.inside,...h.passage,b.inside,b.entry,b.inside,...h.passage.slice().reverse(),a.inside,a.entry])
      to(p,p===a.entry||p===b.entry?native(p):h.base)
    if(h.upper){
      const q=h.upper,to=walking(a.entry,hz,fast)
      to(a.inside,h.base);to(q.start,h.base);to(q.landing,q.y)
      to(q.start,h.base);to(a.inside,h.base);to(a.entry,native(a.entry))
    }
  }
  assert.equal(site.houses.filter(h=>h.upper).length,1)
})

test('Rozhok terraces: pitched and level roof supports match real drops only on Erangel',()=>{
  assert.equal(site.houses.filter(h=>h.pitch).length,3)
  for(const {roof} of site.houses)for(const hz of rates)
    for(const [u,v] of [[0,0],[.23,.25],[-.25,-.23]]){
      const x=roof.x+u*roof.w,z=roof.z+v*roof.d,s=createExplorer(map)
      const target=exteriorRozhokTerraceRoofHeight(roof,x,z)??roof.y+roof.h/2
      placeExplorer(s,x,z,50);stepExplorer(s,{toggleFlight:true},1/hz)
      for(let i=0;i<4*hz;i++)stepExplorer(s,{},1/hz)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,target,'actual shared roof '+id(s))
      assert.equal(walkBuilding(createExplorer('sanhok'),x,z,eye,.45),undefined)
    }
})
