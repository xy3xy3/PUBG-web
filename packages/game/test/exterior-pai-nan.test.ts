import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorPaiNan,exteriorPaiNanArrival,exteriorPaiNanLocalArea,exteriorPaiNanRoofHeight,exteriorPaiNanRoutes} from '../src/exteriorPaiNan.js'
import {paiNanToLocal,paiNanToWorld} from '../src/exteriorPaiNanFrame.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

type Point=Readonly<{x:number;z:number}>
const village=exteriorPaiNan(),eye=1.65
const ground=(x:number,z:number)=>exteriorHeight('sanhok',x,z)
const W=(p:Point)=>paiNanToWorld(p.x,p.z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.003,why+': '+a+' vs '+b)
function oldDryRoadDistance(p:Point){
  let smallest=Infinity
  // The frozen network roadDistance also counts the now-retired raised span.
  // Native road polylines are still protected; a former span is not a road corridor.
  for(const road of exteriorNetwork('sanhok').roads)for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dz=b.z-a.z,ll=dx*dx+dz*dz
    const along=ll?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/ll)):0
    smallest=Math.min(smallest,Math.hypot(p.x-a.x-dx*along,p.z-a.z-dz*along))
  }
  return smallest
}
function walk(start:Point,hz:number,fast=false){
  const s=createExplorer('sanhok'),speed=fast?7.5:4.5,a=W(start)
  placeExplorer(s,a.x,a.z,0)
  const to=(local:Point,label:string)=>{
    const p=W(local),dx=p.x-s.x,dz=p.z-s.z,time=Math.hypot(dx,dz)/speed
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<time*hz-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/hz,time-i/hz))
      assert.ok(s.y-eye>=ground(s.x,s.z)-.002,label+' below terrain')
      assert.ok(s.grounded&&s.y>.65,label+' unexpectedly airborne or wet')
    }
    near(s.x,p.x,label);near(s.z,p.z,label)
  }
  return {s,to}
}

test('Pai Nan has distinct frontage and a second row on both banks, without putting solid houses in the river',()=>{
  assert.ok(village.length>=20&&village.filter(b=>!b.closed).length>=16)
  for(const bank of ['west','east']){
    const group=village.filter(b=>b.bank===bank)
    assert.deepEqual([...new Set(group.map(b=>b.style))].sort(),['market','masonry','stilt'])
    assert.ok(group.some(b=>Math.abs(b.footprint.x)<30)&&group.some(b=>Math.abs(b.footprint.x)>42))
    for(const b of group){
      const {x,z,w,d}=b.footprint,p=b.bounds,a=exteriorPaiNanLocalArea
      for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){
        const q=W({x:x+w*(i/6-.5),z:z+d*(j/6-.5)})
        assert.ok(ground(q.x,q.z)>1.4,b.id+' house footprint under water')
        assert.ok(oldDryRoadDistance(q)>4.6,b.id+' on a protected old road')
      }
      assert.ok(Math.abs(p.x-a.x)+p.w/2<=a.w/2+1e-6,b.id+' clipped u bounds')
      assert.ok(Math.abs(p.z-a.z)+p.d/2<=a.d/2+1e-6,b.id+' clipped v bounds')
    }
  }
})

test('every walk-in portal and river-facing balcony works with rotated ordinary walking controls',()=>{
  let portals=0
  for(const b of village){
    const land=b.doors.filter(d=>d.kind==='ground')
    if(!land.length){assert.ok(b.closed);continue}
    for(const d of b.doors){
      portals++
      for(const hz of [15,30,60,90])for(const fast of [false,true]){
        const label=b.id+' '+d.side+' '+hz+' Hz'
        const start=d.kind==='ground'?d:land[0],{s,to}=walk(start.entry,hz,fast)
        to(start.inside,label+' land entrance')
        near(s.y-eye,b.base,label+' downstairs')
        if(d.kind==='gallery'){
          to(d.inside,label+' inside passage')
          to(d.entry,label+' real veranda')
          near(s.y-eye,b.base,label+' veranda plane')
          to(d.inside,label+' back from the veranda')
          to(start.inside,label+' back through house')
        }
        to(start.entry,label+' exit')
        near(s.y-eye,ground(s.x,s.z),label+' outdoors')
      }
    }
  }
  assert.ok(portals>=25)
})

test('wall sliding uses the rotated village axes rather than an oversized world AABB',()=>{
  const b=village.find(b=>b.id==='west-blue-house')!,{x,z,d}=b.footprint,northern=z-d/2
  for(const fps of [15,30,60,90,120]){
    const start={x:x-.65,z:northern-1.30},q=W(start),goal=W({x:start.x+.80,z:start.z+.60})
    const {s,to}=walk(start,fps)
    s.yaw=Math.atan2(goal.x-q.x,q.z-goal.z)
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1},1/fps)
    const final=paiNanToLocal(s.x,s.z)
    assert.ok(final.x>start.x+2.5&&final.z>start.z+.7&&final.z<=northern-.30+1e-5,
      'slide parallel to the real rotated north face')
    assert.ok(s.grounded)
    to(start,'return away from wall')
  }
})

test('the two taller houses keep their real stairs and walkable upper landings',()=>{
  const multi=village.filter(b=>b.upper)
  assert.equal(multi.length,2)
  for(const b of multi){
    const u=b.upper!,r=u.stair,d=b.doors.find(p=>p.kind==='ground')!
    const stepIn={x:r.x,z:r.z+r.d/2+.60},corner={x:d.inside.x,z:stepIn.z}
    for(const hz of [15,60,120])for(const fast of [false,true]){
      const {s,to}=walk(d.entry,hz,fast)
      to(d.inside,b.id+' entrance')
      to(corner,b.id+' bottom corridor')
      to(stepIn,b.id+' foot of stair')
      to(u.landing,b.id+' upstairs')
      near(s.y-eye,u.y,b.id+' upper floor')
      to({x:u.landing.x+2.02,z:u.landing.z},b.id+' upper landing')
      to(u.landing,b.id+' back to landing')
      to(stepIn,b.id+' returned downstairs')
      near(s.y-eye,b.base,b.id+' ground floor')
      to(corner,b.id+' back through corridor')
      to(d.inside,b.id+' at inside threshold')
      to(d.entry,b.id+' exit')
    }
  }
})

test('landing in the new district follows a pitched roof in its actual rotated frame',()=>{
  for(const b of [village[0],village.find(b=>b.id==='east-tile-house')!]){
    const {roof}=b
    for(const p of [roof,{x:roof.x+roof.w*.25,z:roof.z+roof.d*.19}]){
      const q=W(p),expected=exteriorPaiNanRoofHeight(roof,p.x,p.z)!
      const s=createExplorer('sanhok')
      placeExplorer(s,q.x,q.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,expected,b.id+' actual sloped roof')
    }
  }
})

test('the new exposed walking arrival faces the north bridge and a continuous loop uses both crossings',()=>{
  const route=exteriorPaiNanRoutes(),arrival=exteriorPaiNanArrival(),start=W(route.entry)
  near(start.x,arrival.x,'arrival x');near(start.z,arrival.z,'arrival z')
  const b=W({x:route.entry.x+1,z:route.entry.z})
  near(arrival.yaw,Math.atan2(b.x-start.x,start.z-b.z),'arrival faces bridge')
  for(const hz of [15,30,60,90,120]){
    for(const [path,fast] of [[route.waypoints,false],[[...route.waypoints].reverse(),true]] as const){
      const {to}=walk(path[0],hz,fast)
      for(const p of path.slice(1))to(p,'both-bank public walking loop')
    }
  }
})
