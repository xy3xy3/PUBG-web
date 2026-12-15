import assert from 'node:assert/strict'
import test from 'node:test'
import {dryExteriorAnchor,exteriorAnchors} from '../src/exteriorAnchors.js'
import {exteriorBlueprint,exteriorHighways,exteriorMetres,type OverviewPoint} from '../src/exteriorBlueprint.js'
import {exteriorHeight} from '../src/exteriorElevation.js'

type Chart=keyof typeof exteriorBlueprint
type Point={x:number;z:number}

// Work on the bed, never the top surface: a bridge must not fuse two islands.
// Label both land and water so a flooded trench cut off from the sea also fails.
function components(map:Chart){
  const radius=exteriorBlueprint[map].extent/2,step=8,n=2*radius/step+1
  const labels=new Int32Array(n*n),queue=new Int32Array(n*n)
  for(let z=0;z<n;z++)for(let x=0;x<n;x++)
    labels[z*n+x]=exteriorHeight(map,x*step-radius,z*step-radius)>0?1:-1
  const islands=new Set<number>()
  let id=1
  for(let i=0;i<labels.length;i++){
    const kind=labels[i]
    if(Math.abs(kind)!==1)continue
    const tag=kind*++id
    let size=0
    const visit=(k:number)=>{if(labels[k]===kind){labels[k]=tag;queue[size++]=k}}
    visit(i)
    for(let j=0;j<size;j++){
      const k=queue[j]
      if(k%n)visit(k-1)
      if(k%n+1<n)visit(k+1)
      if(k>=n)visit(k-n)
      if(k+n<labels.length)visit(k+n)
    }
    if(tag>0&&size>=n*n*.003)islands.add(tag)
  }
  const at=({x,z}:Point)=>labels[Math.round((z+radius)/step)*n+Math.round((x+radius)/step)]
  return {islands,at,sea:labels[0]}
}

function distance(p:Point,a:Point,b:Point){
  const dx=b.x-a.x,dz=b.z-a.z
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)))
  return Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t)
}

for(const map of ['br','sanhok'] as const){
  const model=exteriorBlueprint[map],roads=exteriorHighways[map]
  const crossings=[...model.crossings,...(model.riverCrossings??[]),...(model.footCrossings??[]).map(b=>b.ends)]
  const point=(p:OverviewPoint)=>exteriorMetres(map,p)
  const height=(x:number,z:number)=>exteriorHeight(map,x,z)

  test(map+': roads have dry shoulders and form one graph through the bridge endpoints',()=>{
    // Require exact shared authoring vertices, not just near misses on a thumbnail.
    const graph=new Map<string,Set<string>>()
    function join(a:OverviewPoint,b:OverviewPoint){
      const key=a.join()
      if(!graph.has(key))graph.set(key,new Set())
      graph.get(key)!.add(b.join())
    }
    for(const line of roads)for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],p=point(a),q=point(b)
      join(a,b);join(b,a)
      const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz),count=Math.ceil(d/2)
      assert.ok(d>0,'empty road segment '+a)
      let min=Infinity
      for(let k=0;k<=count;k++)for(const offset of [-8,0,8])
        min=Math.min(min,height(p.x+dx*k/count-dz*offset/d,p.z+dz*k/count+dx*offset/d))
      assert.ok(min>0,'road enters water: '+a+' to '+b)
    }
    for(const [a,b] of crossings){
      assert.ok(graph.has(a.join())&&graph.has(b.join()),'detached approach: '+a+' to '+b)
      join(a,b);join(b,a)
      for(const [start,end] of [[point(a),point(b)],[point(b),point(a)]]){
        const dx=end.x-start.x,dz=end.z-start.z,d=Math.hypot(dx,dz)
        for(const side of [-10,0,10])for(let m=0;m<=15;m++){
          const x=start.x+(dx*m-dz*side)/d,z=start.z+(dz*m+dx*side)/d
          assert.ok(height(x,z)>0,'wet abutment: '+a+' to '+b)
        }
      }
    }
    const connected=new Set([roads[0][0].join()])
    for(const node of connected)for(const next of graph.get(node)!)connected.add(next)
    assert.equal(connected.size,graph.size,'detached highway component')
  })

  test(map+': named survey sites are on the intended islands and crossings retain open water',()=>{
    const {islands,at,sea}=components(map)
    assert.equal(islands.size,map==='br'?2:3)
    for(const [index,[a,b]] of crossings.entries()){
      const p=point(a),q=point(b)
      const different=index<model.crossings.length||index>=model.crossings.length+(model.riverCrossings?.length??0)
      assert.equal(at(p)!==at(q),different,'wrong banks: '+a+' to '+b)
      let open=false
      for(let i=1;i<100;i++){
        const x=p.x+(q.x-p.x)*i/100,z=p.z+(q.z-p.z)*i/100
        if(at({x,z})===sea&&height(x,z)<-2)open=true
      }
      assert.ok(open,'no open channel: '+a+' to '+b)
    }
    const groups=map==='br'?
      [['Sosnovka Military Base','Novorepnoye']]:
      [['Camp Alpha','Ha Tinh'],['Pai Nan','Ruins','Camp Charlie','Sahmee','Tambang','Na Kham','Ban Tai']]
    const labels=new Map<number,number>()
    for(const anchor of exteriorAnchors(map)){
      const site=dryExteriorAnchor(anchor,height)
      assert.ok(site,anchor.name)
      const p={x:site.east,z:site.south},tag=at(p)
      assert.ok(islands.has(tag),anchor.name+' on water or a minor islet')
      const group=groups.findIndex(names=>names.includes(anchor.name)) // -1: main island
      if(!labels.has(group))labels.set(group,tag)
      assert.equal(labels.get(group),tag,anchor.name+' on wrong island')
      const close=roads.some(line=>line.some((b,i)=>i>0&&at(point(b))===tag&&
        distance(p,point(line[i-1]),point(b))<=200))
      assert.ok(close,anchor.name+' over 200 m from any same-island highway')
    }
    assert.equal(new Set(labels.values()).size,islands.size,'two district groups share one island')
  })
}
