import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorAnchors} from '../src/exteriorAnchors.js'
import {exteriorBootcampActiveRoads,exteriorBootcampRoadArea,exteriorBootcampRoadSections} from '../src/exteriorBootcampRoads.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {exteriorActiveBridges,exteriorActiveRoads,exteriorBridges,exteriorRoads} from '../src/exteriorRoads.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

type P=Readonly<{x:number;z:number}>
const map='sanhok',base=exteriorNetwork(map),active=exteriorActiveRoads(map)
const sections=exteriorBootcampRoadSections(base.roads,base.height)
const anchor=exteriorAnchors(map).find(p=>p.name==='Bootcamp')!
const at=(x:number,z:number):P=>({x:x+anchor.east,z:z+anchor.south})
const orig=(id:string)=>exteriorRoads(map).find(r=>r.id===id)!
const near=(a:number,b:number,msg:string)=>assert.ok(Math.abs(a-b)<.003,msg+': '+a+' vs '+b)
const ground=(p:P)=>exteriorHeight(map,p.x,p.z)
const native=(p:P)=>base.height(p.x,p.z)
const tail=active.find(r=>r.id==='sanhok-span-4-out')!
const xy=(p:P)=>p.x+','+p.z

test('Bootcamp: nearby active approaches have exact joins while original roads and the long west bridge stay unchanged',()=>{
  const changed=new Set(['sanhok-route-3','sanhok-route-16','sanhok-route-18','sanhok-span-4-out'])
  const bootcamp=exteriorBootcampActiveRoads(base.roads,base.height)
  // Scope the old-network comparison to this overlay; another district
  // can replace its own local alignment in the composed chart.
  for(const road of exteriorRoads(map))if(!changed.has(road.id))assert.equal(bootcamp.find(p=>p.id===road.id),road)
  // A subsequent district still must reuse each Bootcamp replacement.
  for(const road of bootcamp)if(!base.roads.includes(road))assert.equal(active.find(p=>p.id===road.id),road)
  assert.equal(exteriorActiveRoads('br'),exteriorRoads('br'))
  assert.equal(orig('sanhok-route-16').points.length,2)
  const bridge=exteriorBridges(map).find(b=>b.id==='sanhok-span-4')!
  assert.equal(exteriorActiveBridges(map).find(b=>b.id===bridge.id),bridge)
  assert.equal(bridge.length,183)
  assert.equal(tail.points[0],orig(tail.id).points[0])
  const [a,w]=tail.points,dx=w.x-a.x,dz=w.z-a.z,l=Math.hypot(dx,dz)
  assert.ok(l>33&&l<34)
  for(let i=0;i<=64;i++)for(const offset of [-5,-4.5,-2.25,0,2.25,4.5,5]){
    const p={x:a.x+dx*i/64-dz*offset/l,z:a.z+dz*i/64+dx*offset/l}
    assert.equal(ground(p),native(p),'kept west-tail footprint received new fill')
  }
  const [nw,sw,ne,joint,e]=sections
  assert.deepEqual(sections.map(r=>r.width),[9,9,9,9,6])
  assert.equal(nw.points[0],w);assert.equal(sw.points[0],w)
  const north=active.find(r=>r.id==='sanhok-route-18')!,south=active.find(r=>r.id==='sanhok-route-3-south')!
  assert.equal(nw.points.at(-1),north.points[0])
  assert.deepEqual(north.points.at(-1),joint.points.at(-1))
  assert.equal(ne.points.at(-1),joint.points[0])
  assert.equal(e.points[0],joint.points[0])
  assert.equal(sw.points.at(-1),south.points[0])
  near(e.points.at(-1)!.x,at(99,131).x,'east terminal x')
  near(e.points.at(-1)!.z,at(99,131).z,'east terminal z')
  for(const road of sections)for(const p of [road.points[0],road.points.at(-1)!])assert.equal(ground(p),native(p))
  const graph=new Map<string,Set<string>>()
  function join(a:P,b:P){const id=xy(a),s=graph.get(id)??new Set<string>();s.add(xy(b));graph.set(id,s)}
  for(const r of [tail,nw,sw,ne,joint,e,north,south])for(let i=1;i<r.points.length;i++){
    join(r.points[i-1],r.points[i]);join(r.points[i],r.points[i-1])
  }
  const all=new Set([xy(tail.points[0])])
  for(const k of all)for(const q of graph.get(k)!)all.add(q)
  assert.equal(all.size,graph.size,'bridge, both old highway ports and the local trail are graph-disjoint')
})

test('Bootcamp: the active track never reclaims the old crossing between the buildings or grades the island outside',()=>{
  const noRoad=at(-5,30)
  const area=exteriorBootcampRoadArea
  for(const r of sections)for(const p of r.points){
    assert.ok(Math.hypot(p.x-noRoad.x,p.z-noRoad.z)>64)
    assert.ok(Math.abs(p.x-area.x)<area.w/2&&Math.abs(p.z-area.z)<area.d/2)
  }
  let touched=0
  for(let x=area.x-area.w/2-20;x<=area.x+area.w/2+20;x+=1.5)for(let z=area.z-area.d/2-20;z<=area.z+area.d/2+20;z+=1.5){
    const p={x,z},y=ground(p),b=native(p)
    if(Math.abs(x-area.x)>=area.w/2||Math.abs(z-area.z)>=area.d/2||b<=0)
      assert.equal(y,b,'road influence escaped the dry local window')
    if(y!==b)touched++
  }
  assert.ok(touched>1000)
})

test('Bootcamp: the curved routes have stable dry road grades, including their joints',()=>{
  for(const {id,width,points} of sections)for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),n=Math.ceil(length/.25)
    for(const side of [-width*.5,0,width*.5]){
      const head={x:a.x-dz*side/length,z:a.z+dx*side/length}
      let previous=ground(head)
      for(let k=1;k<=n;k++){
        const {x,z}=head,y=ground({x:x+dx*k/n,z:z+dz*k/n})
        const slope=Math.abs(y-previous)*n/length
        assert.ok(y>7,id+' crosses water')
        const limit=side===0 ? .181 : .43
        assert.ok(slope<=limit,id+' sharp join or shoulder: '+slope)
        previous=y
      }
    }
  }
})

test('Bootcamp: ordinary walk and run can use the full length of each real ground route',()=>{
  for(const {id,width,points} of sections)for(const dir of [false,true])for(const hz of [15,30,60,90,120])
    for(const fast of [false,true])for(const shift of [-.32,0,.32]){
      const source=dir?[...points].reverse():points
      const path=source.map((p,i)=>{
        const a=source[Math.max(0,i-1)],b=source[Math.min(source.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
        return {x:p.x-dz/d*shift*width,z:p.z+dx/d*shift*width}
      })
      const s=createExplorer(map),speed=fast?7.5:4.5
      placeExplorer(s,path[0].x,path[0].z,0)
      for(const p of path.slice(1)){
        const dx=p.x-s.x,dz=p.z-s.z,seconds=Math.hypot(dx,dz)/speed
        s.yaw=Math.atan2(dx,-dz)
        for(let i=0;i<seconds*hz-1e-8;i++){
          const last=s.y
          stepExplorer(s,{forward:1,fast},Math.min(1/hz,seconds-i/hz))
          assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-last)<.45,id+' lost support '+s.x+','+s.z)
        }
        near(s.x,p.x,id+' x');near(s.z,p.z,id+' z')
      }
    }
})
