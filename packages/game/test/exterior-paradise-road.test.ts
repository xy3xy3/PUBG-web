import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorAnchors} from '../src/exteriorAnchors.js'
import {exteriorBootcampActiveRoads} from '../src/exteriorBootcampRoads.js'
import {exteriorParadiseRoadArea,exteriorParadiseRoadSections} from '../src/exteriorParadiseRoads.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {exteriorActiveBridges,exteriorActiveRoads,exteriorRoads} from '../src/exteriorRoads.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

type P=Readonly<{x:number;z:number}>
const map='sanhok',base=exteriorNetwork(map),active=exteriorActiveRoads(map)
const sections=exteriorParadiseRoadSections(base.roads,base.height)
const [north,south]=sections,[w,e,s]=[north.points[0],north.points.at(-1)!,south.points.at(-1)!]
const names=['sanhok-route-4','sanhok-route-6']
const anchor=exteriorAnchors(map).find(p=>p.name==='Paradise Resort')!
const at=(x:number,z:number):P=>({x:anchor.east+x,z:anchor.south+z})
const old=(id:string)=>exteriorRoads(map).find(r=>r.id===id)!
const road=(id:string)=>active.find(r=>r.id===id)!
const near=(a:number,b:number,msg:string)=>assert.ok(Math.abs(a-b)<.003,msg+': '+a+' vs '+b)
const ground=(p:P)=>exteriorHeight(map,p.x,p.z),native=(p:P)=>base.height(p.x,p.z)
const rates=[15,30,60,90,120] as const

test('Paradise: both explorer roads have exact ties and keep their original remote branches',()=>{
  assert.equal(exteriorActiveRoads(map),active,'the chart and ground use stable active road records')
  assert.equal(exteriorActiveRoads('br'),exteriorRoads('br'))
  const before=exteriorBootcampActiveRoads(base.roads,base.height)
  for(const r of before)if(!names.includes(r.id))assert.equal(road(r.id),r)
  const [first,second]=names.map(old),[after,afterBranch]=names.map(road)
  assert.equal(after.points[0],first.points[0])
  assert.equal(after.points[1],w)
  assert.equal(afterBranch.points[0],w)
  assert.equal(after.points[after.points.indexOf(e)+1],first.points[2])
  assert.equal(afterBranch.points[afterBranch.points.indexOf(s)+1],second.points[1])
  assert.ok(!after.points.includes(first.points[1])&&!afterBranch.points.includes(second.points[0]))
  for(const [p,x,z] of [[w,-112,29.524770546516336],[e,113,-27.690531475748358],[s,-32.17156862745123,117]] as const){
    near(p.x,at(x,z).x,'tie x');near(p.z,at(x,z).z,'tie z')
    assert.equal(ground(p),native(p),'fixed tie changed elevation')
  }
  for(const [a,b] of [[first.points[0],w],[e,first.points[2]],[s,second.points[1]]]){
    const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)
    for(let i=0;i<=32;i++)for(const offset of [-5,-2.25,0,2.25,5]){
      const p={x:a.x+dx*i/32-dz*offset/l,z:a.z+dz*i/32+dx*offset/l}
      assert.equal(ground(p),native(p),'a kept outer approach received new grading')
    }
  }
  assert.ok(exteriorActiveBridges(map).every(b=>Math.hypot(b.x-anchor.east,b.z-anchor.south)>490))
})

test('Paradise: grading stays in a finite dry window and the road does not cross the resort footprint',()=>{
  const area=exteriorParadiseRoadArea,lo=at(-82.85,-102.46),hi=at(76.81,74.79)
  for(const r of sections)for(const p of r.points){
    const x=Math.max(lo.x-p.x,p.x-hi.x,0),z=Math.max(lo.z-p.z,p.z-hi.z,0)
    assert.ok(Math.hypot(x,z)>r.width*.5+5,r.id+' cuts the registered property instead of passing outside')
  }
  let changed=0
  for(let x=area.x-area.w/2-22;x<=area.x+area.w/2+22;x+=1.25)
    for(let z=area.z-area.d/2-22;z<=area.z+area.d/2+22;z+=1.25){
      const p={x,z},h=ground(p),original=native(p)
      if(Math.abs(x-area.x)>area.w/2||Math.abs(z-area.z)>area.d/2||original<=0)assert.equal(h,original)
      if(h!==original){assert.ok(h>0&&original>0);changed++}
    }
  assert.ok(changed>1800)
})

test('Paradise: the new north and southwest roads have continuous and modest road grades',()=>{
  for(const r of sections)for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),n=Math.ceil(length/.25)
    for(const side of [-r.width*.5,0,r.width*.5]){
      const head={x:a.x-dz*side/length,z:a.z+dx*side/length}
      let prior=ground(head)
      for(let k=1;k<=n;k++){
        const p={x:head.x+dx*k/n,z:head.z+dz*k/n},y=ground(p)
        assert.ok(y>6&&Math.abs(y-native(p))<1.55,r.id+' requires a deep excavation or water fill')
        assert.ok(Math.abs(prior-y)*n/length<(side===0 ? .128 : .29),r.id+' paved surface has a sharp lip')
        prior=y
      }
    }
  }
})

function navigate(path:readonly P[],hz:number,fast:boolean){
  const s=createExplorer(map),speed=fast?7.5:4.5
  placeExplorer(s,path[0].x,path[0].z,0)
  for(const p of path.slice(1)){
    const dx=p.x-s.x,dz=p.z-s.z,t=Math.hypot(dx,dz)/speed
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<t*hz-1e-8;i++){
      const y=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/hz,t-i/hz))
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-y)<.36,'lost road support at '+s.x+','+s.z)
    }
    near(s.x,p.x,'path x');near(s.z,p.z,'path z')
  }
}

test('Paradise: both lanes are walked and run in either direction, including their side tracks',()=>{
  for(const r of sections)for(const reverse of [false,true])for(const hz of rates)for(const fast of [false,true])
    for(const offset of [-.33,0,.33]){
      const source=reverse?[...r.points].reverse():r.points
      const path=source.map((p,i)=>{
        const a=source[Math.max(0,i-1)],b=source[Math.min(source.length-1,i+1)]
        const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
        return {x:p.x-dz/d*offset*r.width,z:p.z+dx/d*offset*r.width}
      })
      navigate(path,hz,fast)
    }
})

test('Paradise: the two short site approaches from the new roads use existing dry grounded terrain',()=>{
  const upper=north.points.reduce((best,p)=>Math.hypot(p.x-at(15,-136).x,p.z-at(15,-136).z)<
    Math.hypot(best.x-at(15,-136).x,best.z-at(15,-136).z)?p:best)
  const paths=[[upper,at(13,-123),at(13,-113),at(11,-102),at(11.72,-100.2)],
    [s,at(-25,104),at(-18,92),at(-14,78),at(-5.2,78)]]
  for(const p of paths)for(const hz of rates)for(const fast of [false,true]){
    navigate(p,hz,fast);navigate([...p].reverse(),hz,fast)
  }
})
