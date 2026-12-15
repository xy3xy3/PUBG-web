import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorAnchors} from '../src/exteriorAnchors.js'
import {exteriorDocksLayout,exteriorDocksParts} from '../src/exteriorDocks.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {exteriorRoads,exteriorActiveRoads} from '../src/exteriorRoads.js'

const map='sanhok',site=exteriorDocksLayout()
const c=exteriorAnchors(map).find(a=>a.name==='Docks')!
const at=(x:number,z:number)=>({x:c.east+x,z:c.south+z})
const height=(p:{x:number;z:number})=>exteriorHeight(map,p.x,p.z)
const near=(v:number,e:number)=>assert.ok(Math.abs(v-e)<.015,v+' instead of '+e)
type Footprint=Readonly<{x:number;z:number;w:number;d:number}>
function samples(q:Footprint,check:(y:number)=>void){
  for(let v=0;v<=6;v++)for(let u=0;u<=6;u++){
    check(height({x:q.x+q.w*(u/6-.5),z:q.z+q.d*(v/6-.5)}))
  }
}

test('Docks scope: the old approach line, chart pin and dry/wet native terrain are not rebuilt',()=>{
  const n=exteriorNetwork(map)
  const road=exteriorRoads(map).find(r=>r.id==='sanhok-route-4')!
  const shown=exteriorActiveRoads(map).find(r=>r.id===road.id)!
  assert.equal(shown.width,9)
  const active=shown.points.slice(-12),canonical=road.points.slice(-12)
  assert.equal(active.length,canonical.length)
  for(let i=0;i<canonical.length;i++)assert.deepEqual(active[i],canonical[i])
  near(site.centre.x,1208.823529);near(site.centre.z,1424.509804)
  const end=active.at(-1)!
  near(end.x-c.east,9.926471);near(end.z-c.south,-39.093137);near(height(end),5.025734)
  // Keep exact continuity against the unchanged authored ground; use
  // metre tolerances for pinned sentinels rather than host float hashes.
  for(let z=-120;z<=70;z+=2)for(let x=-96;x<=100;x+=2){
    const p=at(x,z)
    assert.equal(height(p),n.height(p.x,p.z))
  }
  for(const [x,z,y] of [
    [-40,-86,9.696927],[-34,-46,8.946019],[-52,-3,10.664601],
    [17,0,.099618],[18,0,-.150161],[0,25,.096677],[0,26,-.156044],
    [68,-51,-5.102082],[24,21,-4.833845],[49,-15,-5.748037],
  ])near(height(at(x,z)),y)
})

test('Docks scope: three warehouse masses stay over land; two non-touching raised strips stay over the sea',()=>{
  const parts=exteriorDocksParts(),warehouses=parts.filter(p=>p.group==='warehouse')
  assert.equal(warehouses.length,3)
  for(const p of warehouses){
    assert.ok(p.roofPieces.length>0,p.id+' needs a visible roof')
    for(const roof of p.roofPieces)samples(roof,y=>assert.ok(y>1,p.id+' projected seaward'))
  }
  assert.equal(site.berths.length,2)
  const [north,south]=[...site.berths].sort((a,b)=>a.bounds.z-b.bounds.z)
  assert.ok(north.bounds.z+north.bounds.d*.5<south.bounds.z-south.bounds.d*.5)
  for(const b of [north,south]){
    const q=b.deckPieces[0]
    assert.equal(q.kind,'floor')
    assert.deepEqual([q.x,q.z,q.w,q.d],[b.bounds.x,b.bounds.z,b.bounds.w,b.bounds.d])
    assert.ok(q.y-q.h*.5>2.7,'real clearance above open water')
    samples(b.bounds,y=>assert.ok(y<-.9,b.id+' is not fully offshore'))
    assert.ok(height(b.dryFoot)>1,'foot passage starts on existing land')
    assert.ok(height(b.wetJourney[0])< -1,'seaward stair starts in actual swimming water')
  }
})
