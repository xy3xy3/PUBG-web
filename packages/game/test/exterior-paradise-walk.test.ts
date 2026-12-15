import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorParadise,exteriorParadiseArrival,exteriorParadiseRoofShape} from '../src/exteriorParadise.js'

const {centre,base,upper}=exteriorParadise(),eye=1.65
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.002,a+' expected '+b)
const ground=(x:number,z:number)=>exteriorHeight('sanhok',centre.x+x,centre.z+z)
const arrival=exteriorParadiseArrival()

// Only place once on bare ground. Turn and move by ordinary explorer input;
// no teleports, height corrections or jump assists at the stairs or doors.
function walk(hz:number,fast:boolean){
  const s=createExplorer('sanhok'),speed=fast?7.5:4.5
  placeExplorer(s,arrival.x,arrival.z,0)
  s.yaw=arrival.yaw
  near(s.y-eye,ground(s.x-centre.x,s.z-centre.z))
  const to=(x:number,z:number,level:number,straight=false)=>{
    const dx=centre.x+x-s.x,dz=centre.z+z-s.z
    if(!straight)s.yaw=Math.atan2(dx,-dz)
    const time=Math.hypot(dx,dz)/speed
    for(let i=0;i<time*hz-1e-8;i++){
      const prev=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/hz,time-i/hz))
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-prev)<.45,
        'lost footing at '+[s.x-centre.x,s.z-centre.z,s.y-eye])
    }
    near(s.x,centre.x+x);near(s.z,centre.z+z);near(s.y-eye,level)
  }
  return {s,to}
}

test('Paradise: north approach, open court, both stairs, connecting gallery and south exit in both directions',()=>{
  const mid=(base+upper)/2
  const route:[number,number,number][]=[
    [0,-8,base],[-13,-8,base],[-13,0,mid],[-13,8,upper],[-16,8,upper],
    [-16,15,upper],[16,15,upper],[16,-8,upper],[13,-8,upper],[13,0,mid],
    [13,8,base],[0,8,base],[0,29,ground(0,29)],
  ]
  for(const hz of [15,30,60,90])for(const fast of [false,true]){
    const {to}=walk(hz,fast)
    to(...route[0],true)
    for(const p of route.slice(1))to(...p)
    for(const p of route.slice(0,-1).reverse())to(...p)
    to(0,-34,ground(0,-34))
  }
})

test('Paradise: the guest-room wall and the high gallery rail stop a sprint, not the open west doorway',()=>{
  const {s,to}=walk(15,true)
  to(0,-8,base,true);to(-16,-8,base)
  s.yaw=-Math.PI/2
  for(let i=0;i<12;i++)stepExplorer(s,{forward:1,fast:true},1/15)
  assert.ok(s.x-centre.x>=-17.53&&s.x-centre.x< -17.4)
  to(-13,-8,base);to(-13,8,upper)
  s.yaw=Math.PI/2
  for(let i=0;i<12;i++)stepExplorer(s,{forward:1,fast:true},1/15)
  assert.ok(s.x-centre.x<=-10.72&&s.x-centre.x> -10.85)
  near(s.y-eye,upper)
  to(-13,8,upper);to(-13,-8,base);to(0,-8,base)
  to(0,8,base);to(-35,8,ground(-35,8));to(0,8,base)
})

const roofs=exteriorParadise().floors.filter(b=>b.kind==='roof')
test('Paradise: leaving flight lands on the open court or the ridge of each pitched roof',()=>{
  const s=createExplorer('sanhok')
  assert.equal(roofs.length,4)
  const points=roofs.map(b=>({x:b.x,z:b.z,feet:b.y+b.h/2+exteriorParadiseRoofShape(b).h}))
  for(const {x,z,feet} of [{...centre,feet:base},...points]){
    placeExplorer(s,x,z,45)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
    assert.ok(s.grounded&&!s.flying)
    near(s.y-eye,feet)
  }
})

test('Paradise: escape a low flight inside the roof cap, follow its slope and fall beyond the eave',()=>{
  const s=createExplorer('sanhok'),west=roofs.find(b=>b.x<centre.x)!
  const slab=west.y+west.h/2,rise=exteriorParadiseRoofShape(west).h
  placeExplorer(s,west.x,west.z,slab+eye+.6-exteriorHeight('sanhok',west.x,west.z))
  stepExplorer(s,{toggleFlight:true},1/30)
  near(s.y-eye,slab+rise)
  s.yaw=-Math.PI/2
  for(let i=0;i<20;i++){
    stepExplorer(s,{forward:1,fast:true},1/15)
    const dx=west.x-s.x
    if(dx<west.w/2){
      assert.ok(s.grounded)
      near(s.y-eye,slab+rise*(1-2*dx/west.w))
    }
  }
  assert.ok(!s.grounded&&s.vy<0)
  for(let i=0;i<30;i++)stepExplorer(s,{},1/15)
  assert.ok(s.grounded)
  near(s.y-eye,exteriorHeight('sanhok',s.x,s.z))
})
