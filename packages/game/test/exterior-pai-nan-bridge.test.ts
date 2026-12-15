import assert from 'node:assert/strict'
import test from 'node:test'
import {exteriorHeight,exteriorNetwork,exteriorSurface} from '../src/exteriorElevation.js'
import {paiNanToWorld,paiNanToLocal} from '../src/exteriorPaiNanFrame.js'
import {exteriorActiveBridges,exteriorActiveDeckHeight,exteriorBridges,exteriorRoads} from '../src/exteriorRoads.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

const map='sanhok',eye=1.65
const baseline=exteriorBridges(map)
const active=exteriorActiveBridges(map)
const replacement=active.slice(6)
const ground=(u:number,v:number)=>{const p=paiNanToWorld(u,v);return exteriorHeight(map,p.x,p.z)}
const near=(a:number,b:number,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b)

test('the authored Sanhok network and six original highway spans remain separate from the Pai Nan replacement',()=>{
  assert.deepEqual(baseline.slice(0,6).map(b=>[b.id,b.length,b.y]),[137,157,152,171,183,180]
    .map((length,i)=>['sanhok-span-'+i,length,6]))
  assert.equal(baseline.length,7)
  for(const [a,b] of baseline.slice(0,6).map((b,i)=>[active[i],b] as const)){
    assert.equal(a,b)
    const network=exteriorNetwork(map)
    near(exteriorHeight(map,b.x,b.z),network.height(b.x,b.z))
    near(exteriorSurface(map,b.x,b.z),b.y)
  }
  const old=baseline[6]
  assert.equal(old.id,'sanhok-walk-0')
  assert.equal(old.length,147)
  near(exteriorNetwork(map).deck(old.x,old.z)!,old.y+old.lift!)
  assert.equal(exteriorActiveDeckHeight(map,old.x,old.z),undefined,'retired deck is not an invisible floor')
  assert.deepEqual(replacement.map(b=>b.id),['sanhok-painan-north','sanhok-painan-south'])
  for(const r of exteriorRoads(map).filter(r=>r.id.startsWith('sanhok-walk-0-')||['sanhok-route-19','sanhok-route-20'].includes(r.id))){
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],length=Math.hypot(a.x-b.x,a.z-b.z)
      for(let n=0;n<=Math.ceil(length);n++){
        const t=n/Math.ceil(length),x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
        near(exteriorHeight(map,x,z),exteriorNetwork(map).height(x,z))
      }
    }
  }
})

test('the visible water under each 33 metre bridge is about 22 metres wide, with dry and level joints',()=>{
  for(const b of replacement){
    const local=paiNanToLocal(b.x,b.z),v=local.z
    near(Math.abs(v),37);near(b.length,33);near(b.width,4.2)
    let wet=0,ranges=0,inWater=false
    for(let u=-20;u<=20;u+=.10){
      const water=ground(u,v)<0
      if(water&&!inWater)ranges++
      if(water)wet+=.10
      inWater=water
    }
    assert.equal(ranges,1)
    assert.ok(wet>=20&&wet<=24,'short water crossing, not the old 104 metre river')
    assert.ok(ground(0,v)<-1.4)
    near(exteriorSurface(map,b.x,b.z),b.y+b.lift!)
    for(const sign of [-1,1])for(const side of [-1.60,0,1.60]){
      const at=paiNanToWorld(sign*16.5,v+side),outside=paiNanToWorld(sign*16.52,v+side)
      near(exteriorActiveDeckHeight(map,at.x,at.z)!,b.y)
      near(exteriorSurface(map,outside.x,outside.z),b.y,.005)
    }
  }
})

test('both short bridges carry ordinary walkers in both directions at ordinary speed',()=>{
  for(const b of replacement){
    const {z:v}=paiNanToLocal(b.x,b.z),distance=b.length+8,speed=4.5
    for(const sign of [-1,1])for(const side of [-1.45,0,1.45])for(const rate of [15,30,60,90,120]){
      const start=paiNanToWorld(-sign*distance/2,v+side),end=paiNanToWorld(sign*distance/2,v+side)
      const s=createExplorer(map)
      placeExplorer(s,start.x,start.z,0)
      s.yaw=Math.atan2(sign*b.dx,-sign*b.dz)
      const time=distance/speed
      for(let i=0;i<time*rate-1e-8;i++){
        stepExplorer(s,{forward:1},Math.min(1/rate,time-i/rate))
        assert.ok(s.grounded&&!s.flying)
        near(s.y-eye,exteriorSurface(map,s.x,s.z),.003)
      }
      near(s.x,end.x,.002);near(s.z,end.z,.002)
    }
  }
})

test('the channel tapers back into one continuous original river and remains swimmable beneath both bridges',()=>{
  for(let v=-143;v<=143;v+=1.25){
    let runs=0,seam=false
    for(let u=-110;u<=130;u+=.25){
      const wet=ground(u,v)<0
      if(wet&&!seam)runs++
      seam=wet
    }
    assert.equal(runs,1,'detached pond near local v='+v)
  }
  const begin=paiNanToWorld(0,-58),end=paiNanToWorld(0,58),s=createExplorer(map)
  placeExplorer(s,begin.x,begin.z,0)
  s.yaw=Math.atan2(end.x-begin.x,begin.z-end.z)
  const time=116/2.8
  for(let i=0;i<time*60-1e-8;i++){
    stepExplorer(s,{forward:1},Math.min(1/60,time-i/60))
    near(s.y,.65,.001);assert.ok(!s.grounded)
  }
  near(s.x,end.x,.004);near(s.z,end.z,.004)
})

test('the two bends open independently with a wider southeast mouth and a feathered natural seam',()=>{
  const wet=(v:number)=>{
    const points=[]
    for(let u=-100;u<=105;u+=.25)if(ground(u,v)<0)points.push(u)
    assert.ok(points.length>0)
    return {width:points.length*.25,west:points[0],east:points.at(-1)!}
  }
  for(const v of [90,95,100,105]){
    const north=wet(-v),south=wet(v)
    assert.ok(south.width>north.width*1.35,'mouths opening like mirror images')
    assert.ok(south.east>Math.abs(south.west)*1.6,'southeast bank lost its outward sweep')
  }
  for(const direction of [-1,1]){
    for(let u=-92;u<=128;u+=1.25){
      const pos=paiNanToWorld(u,direction*141.8),native=exteriorNetwork(map).height(pos.x,pos.z)
      near(exteriorHeight(map,pos.x,pos.z),native,.003)
      for(const v of [142,142.1,148]){
        const off=paiNanToWorld(u,direction*v)
        near(exteriorHeight(map,off.x,off.z),exteriorNetwork(map).height(off.x,off.z))
      }
    }
  }
})
