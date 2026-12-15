import test from 'node:test'
import assert from 'node:assert/strict'
import {bootcampAt,exteriorBootcampLayout} from '../src/exteriorCampHall.js'
import {exteriorCampOutworks} from '../src/exteriorCampOutworks.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
type Point={x:number;z:number}
const rates=[15,30,60,90,120]
function walk(path:readonly Point[],hz:number,fast:boolean){
  const s=createExplorer('sanhok')
  placeExplorer(s,path[0].x,path[0].z,0)
  for(const p of path.slice(1)){
    const x=p.x-s.x,z=p.z-s.z,t=Math.hypot(x,z)/(fast?7.5:4.5)
    s.yaw=Math.atan2(x,-z)
    for(let i=0;i<t*hz-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/hz,t-i/hz))
      assert.ok(s.grounded)
    }
    assert.ok(Math.hypot(s.x-p.x,s.z-p.z)<.008, JSON.stringify([p,s.x,s.z]))
  }
  return s.y-1.65
}
const houses=exteriorCampOutworks().filter(q=>q.prefab)
test('four authored yard prefabs preserve the ordinary loop and have real exterior gates',()=>{
  assert.equal(houses.length,4)
  for(const hz of rates)for(const fast of [false,true]){
    const route=exteriorBootcampLayout().waypoints
    walk(route,hz,fast);walk(route.slice().reverse(),hz,fast)
    for(const h of houses)for(const d of h.doors)walk([d.entry,d.inside,d.entry],hz,fast)
  }
})
test('the west workshop reaches its real upper terrace and setback room',()=>{
  const b=houses.find(h=>h.id==='west-workshop')!,r=b.stairs.at(-1)!
  const [east,south]=b.doors
  const p=(x:number,z:number)=>bootcampAt(-67.5+x,77.2+z)
  const rise=[p(-2.7,4.12),p(-2.7,-4.6),p(-.6,-4.6),p(-.6,2.1),p(1.7,2.1),p(1.7,-.1)]
  for(const hz of rates)for(const fast of [false,true])for(const d of [east,south]){
    const route=[d.entry,d.inside,p(-2.7,4.64),...rise]
    assert.ok(Math.abs(walk(route,hz,fast)-r.high)<.008)
    walk([...route,...route.slice(0,-1).reverse()],hz,fast)
  }
})
