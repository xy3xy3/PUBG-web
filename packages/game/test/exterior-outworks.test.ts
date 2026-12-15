import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorBootcampArea} from '../src/exteriorCampHall.js'
import {exteriorCampOutworks,exteriorCampOutworkRoofHeight} from '../src/exteriorCampOutworks.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorActiveRoads} from '../src/exteriorRoads.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

type Point=Readonly<{x:number;z:number}>
type Portal=Readonly<{entry:Point;inside:Point;via?:readonly Point[]}>
const map='sanhok',eye=1.65,rates=[15,30,60,90,120] as const
const near=(a:number,b:number,message:string)=>assert.ok(Math.abs(a-b)<.004,message+': '+a+' vs '+b)
const ground=(p:Point)=>exteriorHeight(map,p.x,p.z)
function walking(start:Point,hz:number,fast:boolean){
  const s=createExplorer(map),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  const go=(p:Point,label:string,feet?:number)=>{
    const dx=p.x-s.x,dz=p.z-s.z,dt=Math.hypot(dx,dz)/speed
    if(dt<1e-8)return
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<dt*hz-1e-8;i++){
      const y=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/hz,dt-i/hz))
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-y)<.45,label+' lost ordinary support')
      assert.ok(s.y-eye>=ground(s)-.002,label+' below the terrain')
    }
    near(s.x,p.x,label+' x');near(s.z,p.z,label+' z')
    if(feet!==undefined)near(s.y-eye,feet,label+' elevation')
  }
  const portal=(d:Portal,id:string,feet:number)=>{
    for(const p of [...(d.via??[]),d.inside])go(p,id,p===d.inside?feet:undefined)
    for(const p of [...(d.via??[])].reverse())go(p,id+' return')
    go(d.entry,id+' outside',ground(d.entry))
  }
  return {s,go,portal}
}

const plan=exteriorCampOutworks(),named=(id:string)=>plan.find(b=>b.id===id)!

function roadClearance(p:Point){
  let minimum=Infinity
  for(const r of exteriorActiveRoads(map))for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz
    if(!d)continue
    const x=p.x-a.x,z=p.z-a.z,k=Math.max(0,Math.min(1,(x*dx+z*dz)/d))
    minimum=Math.min(minimum,Math.hypot(x-k*dx,z-k*dz)-r.width*.5)
  }
  return minimum
}

test('Bootcamp: three staggered north warehouses and two east halls are separate from the peripheral houses',()=>{
  const n=plan.filter(p=>p.district==='north-pad'),e=plan.filter(p=>p.district==='east-halls')
  const next=plan.filter(p=>p.district==='perimeter')
  assert.equal(n.length,3);assert.equal(e.length,2)
  assert.ok(next.length>=8)
  const [a,b,c]=['north-freight','north-dispatch','north-west-store'].map(id=>named(id).roof)
  assert.ok(a.z<b.z-20&&Math.abs(a.x-b.x)<5&&c.x<b.x-45&&Math.abs(c.z-b.z)<6)
  const [l,r]=e.map(b=>b.roof)
  assert.ok(l.d>l.w*1.6&&r.d>r.w*1.6&&Math.abs(l.z-r.z)>65)
  for(const home of [...n,...e,...next]){
    const {roof}=home,scope=exteriorBootcampArea
    assert.ok(Math.abs(roof.x-scope.x)+roof.w*.5<scope.w*.5&&Math.abs(roof.z-scope.z)+roof.d*.5<scope.d*.5)
    for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
      const p={x:roof.x+roof.w*(i/8-.5),z:roof.z+roof.d*(j/8-.5)}
      assert.ok(roadClearance(p)>.08,home.id+' encroaches on the active road')
    }
  }
})

test('Bootcamp: every rendered outwork portal has a real ordinary walking entry and return',()=>{
  let count=0
  for(const home of plan){
    const base=home.floors[0].y+home.floors[0].h*.5
    for(const [i,door] of home.doors.entries()){
      count++
      for(const hz of rates)for(const fast of [false,true])
        walking(door.entry,hz,fast).portal(door,home.id+' portal '+i,base)
    }
  }
  assert.ok(count>=25)
})

test('Bootcamp: the original north control house retains an actual accessible roof terrace',()=>{
  const home=named('north-control'),door=home.doors[0],ramp=home.stairs.at(-1)!
  const base=home.floors[0].y+home.floors[0].h*.5
  const low={x:ramp.x,z:ramp.z+ramp.d*.5+.6},high={x:ramp.x,z:ramp.z-ramp.d*.5-.58}
  for(const hz of rates)for(const fast of [false,true]){
    const {go}=walking(door.entry,hz,fast)
    go(door.inside,'control entry',base);go(low,'bottom of control stairs',base)
    go(high,'north roof terrace',ramp.high)
    go(low,'descend from control terrace',base)
    go(door.inside,'control exit floor',base)
    go(door.entry,'back in the open',ground(door.entry))
  }
})

test('Bootcamp: the far small houses land on their actual pitched surfaces rather than flat invisible caps',()=>{
  const pitched=plan.filter(b=>b.pitch)
  assert.ok(pitched.length>=8)
  for(const {id,roof} of pitched)for(const p of [roof,{x:roof.x+roof.w*.22,z:roof.z+roof.d*.22}]){
    const s=createExplorer(map),height=exteriorCampOutworkRoofHeight(roof,p.x,p.z)!
    assert.ok(height>roof.y+roof.h/2,id+' missing slope')
    placeExplorer(s,p.x,p.z,40)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<100;i++)stepExplorer(s,{},1/15)
    assert.ok(s.grounded&&!s.flying)
    near(s.y-eye,height,id+' pitched floor for survey landing')
  }
})
