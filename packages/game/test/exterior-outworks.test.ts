import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorAnchors} from '../src/exteriorAnchors.js'
import {exteriorCampHall} from '../src/exteriorCampHall.js'
import {exteriorCampOutworks} from '../src/exteriorCampOutworks.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

const eye=1.65
const plan=exteriorCampOutworks()
const named=(id:string)=>plan.find(b=>b.id===id)!
type Point={x:number;z:number}
const anchor=exteriorAnchors('sanhok').find(a=>a.name==='Bootcamp')!
const local=(x:number,z:number)=>({x:anchor.east-30+x,z:anchor.south-40+z})
const same=(a:number,b:number,label:string)=>assert.ok(Math.abs(a-b)<.002,label+': '+a+' vs '+b)

function walk(start:Point,hz:number,fast=false){
  const s=createExplorer('sanhok'),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  const to=(p:Point,label:string)=>{
    const dx=p.x-s.x,dz=p.z-s.z,t=Math.hypot(dx,dz)/speed
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<t*hz-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/hz,t-i/hz))
      assert.ok(s.y-eye+.002>=exteriorHeight('sanhok',s.x,s.z),label+' floor below grade')
    }
    same(s.x,p.x,label);same(s.z,p.z,label)
  }
  return {s,to}
}

test('all inhabited courtyards preserve the roadway and northern freight cluster pattern',()=>{
  assert.equal(plan.length,9)
  const [a,b,c]=['north-freight','north-dispatch','north-west-store'].map(id=>named(id).floors[0])
  const road=local(9,-51.5)
  assert.ok(a.z<b.z-20&&Math.abs(a.x-b.x)<2&&c.x<b.x-30&&Math.abs(c.z-b.z)<4)
  assert.ok(b.z+b.d/2<road.z-8)
  const network=exteriorNetwork('sanhok')
  assert.ok(network.roadDistance(road.x,road.z)<1)
  for(const building of plan){
    const {x,z,w,d}=building.floors[0]
    // Half-width is 4.5 m; retain at least half a metre of shoulder
    // even beside the tightest service warehouse.
    for(let n=0;n<=32;n++)for(const k of [-1,1]){
      const q=n/16-1
      assert.ok(network.roadDistance(x+w*.5*q,z+d*.5*k)>5,building.id)
      assert.ok(network.roadDistance(x+w*.5*k,z+d*.5*q)>5,building.id)
    }
  }
})

test('every ground portal can be entered and left on foot, without jumping or teleporting',()=>{
  for(const home of plan){
    const base=home.floors[0].y+home.floors[0].h/2
    for(const [i,door] of home.doors.entries())for(const hz of [15,30,60,90])for(const fast of [false,true]){
      const {s,to}=walk(door.entry,hz,fast),label=home.id+' portal '+i+' at '+hz+' Hz'
      to(door.inside,label)
      same(s.y-eye,base,label)
      assert.ok(s.grounded)
      to(door.entry,label+' exit')
      same(s.y-eye,exteriorHeight('sanhok',s.x,s.z),label+' outdoors')
    }
  }
})

test('walk from the hall through the east lanes, then cross the local road to the north storehouse',()=>{
  const east=named('east-motor-pool'),north=named('north-dispatch')
  const {s,to}=walk(exteriorCampHall().entry,30)
  for(const point of [
    local(4,19),local(20,19),local(23.6,16),local(23.6,-13.2),
    east.doors[2].entry,east.doors[2].inside,local(31.3,-13.2),east.doors[1].entry,
    local(30,-46),local(28,-56),local(9,-56),north.doors[0].inside,
  ])to(point,'hall to freight')
  same(s.y-eye,north.floors[0].y+north.floors[0].h/2,'inside the north warehouse')
})

test('the north control stair reaches a setback roof room, and its outer wall blocks the short-cut',()=>{
  const control=named('north-control'),{s,to}=walk(control.entry,60)
  const stair=control.stairs.at(-1)!
  to(control.doors[0].inside,'control entrance')
  to(local(-36.7,-37.4),'up inside the north house')
  same(s.y-eye,stair.high,'upper level')
  to(local(-34.55,-37.4),'upper walkway')
  // This west wall is solid; use the terrace and the south doorway instead.
  const z=s.z
  s.yaw=Math.PI/2
  for(let i=0;i<60;i++)stepExplorer(s,{forward:1},1/60)
  assert.ok(s.x<local(-33.65,0).x&&s.z===z)
  for(const point of [local(-34.55,-37.4),local(-34.55,-30.95),local(-32.3,-30.95),
    local(-32.3,-33.75),local(-32.3,-30.95),local(-34.55,-30.95),local(-34.55,-37.4),
    local(-36.7,-37.4),control.entry])to(point,'terrace loop')
  same(s.y-eye,exteriorHeight('sanhok',s.x,s.z),'return outdoors')
})
