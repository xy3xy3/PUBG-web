import assert from 'node:assert/strict'
import test from 'node:test'
import {exteriorMetres} from '../src/exteriorBlueprint.js'
import {exteriorAnchors} from '../src/exteriorAnchors.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoads,exteriorRoadDistance} from '../src/exteriorRoads.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

const point=(x:number,z:number)=>exteriorMetres('br',[x,z])
const bed=(x:number,z:number)=>exteriorHeight('br',x,z)
const start=point(258,524),end=point(271,546.5)

test('the mainland landing has a dry road to the water and a return path to the highway',()=>{
  const pier=exteriorAnchors('br').find(a=>a.name==='Ferry Pier')!
  assert.ok(exteriorRoadDistance('br',pier.east,pier.south)<12)
  const roads=exteriorRoads('br')
  const dock=roads.find(({points:[a]})=>a.x===start.x&&a.z===start.z)!
  assert.deepEqual(dock.points.at(-1),end)
  assert.ok(roads.some(r=>r!==dock&&r.points.some(p=>p.x===start.x&&p.z===start.z)))
  assert.ok(bed(end.x,end.z)>2&&bed(end.x,end.z+30)<-1)
  for(const points of [dock.points,[...dock.points].reverse()]){
    const s=createExplorer('br')
    placeExplorer(s,points[0].x,points[0].z,0)
    for(const p of points.slice(1)){
      const dx=p.x-s.x,dz=p.z-s.z,d=Math.hypot(dx,dz)
      s.yaw=Math.atan2(dx,-dz)
      const frames=Math.ceil(d/7.5*60)
      for(let n=0;n<frames;n++){
        const y=s.y
        stepExplorer(s,{forward:1,fast:true},d/(7.5*frames))
        assert.ok(s.grounded&&Math.abs(s.y-y)<.04)
      }
      assert.ok(Math.hypot(s.x-p.x,s.z-p.z)<.01)
    }
  }
})

test('a sheltered channel passes the breakwater and opens onto the southern sea',()=>{
  const left=point(271,537),right=point(282,537)
  assert.ok(bed(left.x,left.z)>1&&bed(right.x,right.z)>1)
  const path=[point(276.5,535),point(276.5,560),point(256,596),point(239,655),point(240,768)]
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z
    const length=Math.hypot(dx,dz),steps=Math.ceil(length/2)
    for(let n=0;n<=steps;n++)for(const t of [-9,0,9]){
      const x=a.x+dx*n/steps-dz*t/length,z=a.z+dz*n/steps+dx*t/length
      assert.ok(bed(x,z)<-2,`shoal at ${x}, ${z}`)
    }
  }
})
