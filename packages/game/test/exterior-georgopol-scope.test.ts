import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorHeight,exteriorSurface} from '../src/exteriorElevation.js'
import {exteriorActiveBridges,exteriorActiveRoads,exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorGeorgopolNorth} from '../src/exteriorGeorgopolNorth.js'

const near=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<.002,actual+' vs '+expected)

test('Georgopol: the 188 m crossing still joins the same roads and spans the open channel at full width',()=>{
  const span=exteriorActiveBridges('br').find(b=>b.id==='br-span-2')
  assert.ok(span)
  assert.deepEqual([span.length,span.width,span.y],[188,11,8])
  const at=(d:number,u=0)=>({x:span.x+span.dx*d-span.dz*u,z:span.z+span.dz*d+span.dx*u})
  for(const [side,d,x,z] of [['in',-94,-2375.814,-1613.455],['out',94,-2431.662,-1433.942]] as const){
    const road=exteriorActiveRoads('br').find(r=>r.id===span.id+'-'+side)
    assert.ok(road&&road.width===11)
    const joint=road.points.at(side==='in'?-1:0)!
    near(joint.x,x);near(joint.z,z)
    near(at(d).x,joint.x);near(at(d).z,joint.z)
    near(exteriorHeight('br',joint.x,joint.z),span.y)
  }
  // Sample across the slanted deck, not just along its walkable centre.
  for(const d of [-35,0,35])for(const u of [-5.6,-5.4,0,5.4,5.6]){
    const {x,z}=at(d,u),bed=exteriorHeight('br',x,z)
    assert.ok(bed< -10)
    near(exteriorRoadDistance('br',x,z),Math.abs(u))
    near(exteriorSurface('br',x,z),Math.abs(u)<5.5?8:bed)
  }
})

test('Georgopol: additions leave the original frontages and a body-width approach clear at every door',()=>{
  const {houses,centre}=exteriorGeorgopolNorth()
  // Walk tests derive destinations from the site. Keep independent anchors
  // here so moving the original entrances along with their routes fails.
  for(const [id,x,z] of [['brick-porch',50.5,-157.82],['court-flats',70,-158.63],
    ['short-stoop',96,-158.77],['garden-house',70.8,-149.37]] as const){
    const h=houses.find(h=>h.id===id)
    assert.ok(h)
    near(h.entry.x-centre.x,x);near(h.entry.z-centre.z,z)
  }
  for(const h of houses)for(const other of houses){
    if(h===other)continue
    const b=other.bounds
    for(const {entry,inside} of h.doors){
      const dx=Math.abs(b.x-(entry.x+inside.x)/2)-Math.abs(entry.x-inside.x)/2-b.w/2
      const dz=Math.abs(b.z-(entry.z+inside.z)/2)-Math.abs(entry.z-inside.z)/2-b.d/2
      assert.ok(dx>.30||dz>.30,other.id+' crowds '+h.id+' approach')
    }
  }
})
