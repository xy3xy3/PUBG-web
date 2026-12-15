import test from 'node:test'
import assert from 'node:assert/strict'
import {bootcampAt as at,exteriorBootcampCoreParts,exteriorBootcampLowOpening,type CampHallBox} from '../src/exteriorCampHall.js'
import {exteriorCampOutworks} from '../src/exteriorCampOutworks.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

type Point=Readonly<{x:number;z:number}>
type Footprint=Readonly<Point&{w:number;d:number}>
const parts=exteriorBootcampCoreParts()
const [annex,...red]=parts,eye=1.65,rates=[15,30,60,90,120] as const
const y=(b:CampHallBox)=>b.y+b.h*.5
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.007,`${why}: ${a} vs ${b}`)
const range=(b:Footprint)=>[b.x-b.w*.5,b.x+b.w*.5,b.z-b.d*.5,b.z+b.d*.5] as const
const away=(a:Footprint,b:Footprint)=>Math.hypot(Math.max(0,Math.abs(a.x-b.x)-(a.w+b.w)*.5),
  Math.max(0,Math.abs(a.z-b.z)-(a.d+b.d)*.5))
function drop(p:Point,hz:number){
  const w=createExplorer('sanhok')
  placeExplorer(w,p.x,p.z,51);stepExplorer(w,{toggleFlight:true},1/hz)
  for(let i=0;i<4*hz;i++)stepExplorer(w,{},1/hz)
  assert.ok(w.grounded&&!w.flying)
  return w
}

test('Bootcamp plan: the red U opens east, with three physically connected coplanar roof plates',()=>{
  assert.equal(annex.role,'low-annex')
  const [spine,north,south]=red
  assert.equal(red.length,3)
  for(const p of red){
    assert.equal(p.role,'red-core');assert.ok(p.roofForm.pieces.includes(p.roof))
    assert.equal(p.roofForm.openings.length,p===south?1:0)
    for(const plate of p.roofForm.pieces)near(y(plate),y(spine.roof),'coplanar roof infill')
    near(y(p.roof),y(spine.roof),'shared level')
    assert.ok(p.floors.includes(p.roof))
  }
  const [sx1,sx2,sz1,sz2]=range(spine.roof),[nx1,nx2,nz1,nz2]=range(north.roof),[tx1,,tz1,tz2]=range(south.roof)
  const tx2=Math.max(...south.roofForm.pieces.map(b=>range(b)[1]))
  near(sx2,nx1,'north shares west spine edge');near(sx2,tx1,'south shares west spine edge')
  assert.ok(sz1<=nz1+.01&&sz2>=tz2-.01&&nx2>sx2+22&&tx2>sx2+22&&nz2+17<tz1)
  assert.notEqual(north.roof.w,south.roof.w)
  near(annex.roofForm.pieces[0].x+annex.roofForm.pieces[0].w*.5,sx1,'only annex connects to west edge')
  assert.ok(y(annex.roof)+3.3<y(spine.roof))
  const floor=y(spine.roof)
  for(const z of [38.83,72.25])for(const hz of rates)for(const fast of [false,true]){
    const a=at(-4.2,z),b=at(20.6,z),w=drop(a,hz),speed=fast?7.5:4.5
    for(const p of [b,a]){
      const dx=p.x-w.x,dz=p.z-w.z,t=Math.hypot(dx,dz)/speed
      w.yaw=Math.atan2(dx,-dz)
      for(let i=0;i<t*hz-1e-8;i++){
        stepExplorer(w,{forward:1,fast},Math.min(1/hz,t-i/hz))
        assert.ok(w.grounded)
        near(w.y-eye,floor,'no sill or step where the roofs join')
      }
      near(w.x,p.x,'roof traversal x');near(w.z,p.z,'roof traversal z')
    }
  }
  const court=drop(at(15,55.4),60)
  assert.ok(court.y-eye<floor-8,'the U court is open to ground, not drawn on a solid cap')
})

test('Bootcamp plan: the only irregular break is a genuine open column in the lower west annex',()=>{
  const {drop:hole,base,roof,area,cuts,kind}=exteriorBootcampLowOpening()
  assert.equal(kind,'opening');assert.equal(cuts.length,5)
  const [l,r,n,s]=range(area),w=r-l,d=s-n
  assert.ok(w>=5&&d>=6&&roof-base>=2.8)
  assert.ok(annex.roofForm.openings.length===1&&red.slice(0,2).every(x=>!x.roofForm.openings.length)
    &&red[2].roofForm.openings.every(o=>o.kind==='stair'))
  for(const hz of rates){
    near(drop(hole,hz).y-eye,base,'can descend from air through the physical roof break')
    for(const p of [at(-29.2,56.2),at(-22.2,56.2),at(-25.6,52),at(-25.6,60.25)])
      near(drop(p,hz).y-eye,roof,'unbroken low roof next to break')
    for(const p of red)for(const [u,v] of [[0,0],[.24,-.2],[-.24,.2]]){
      const b=p.roof,where={x:b.x+u*b.w,z:b.z+v*b.d}
      near(drop(where,hz).y-eye,y(b),'supported red roof')
    }
  }
  assert.ok(!annex.roofForm.pieces.some(b=>away(b,{...hole,w:.6,d:.6})<.001),'absent cap in low opening')
})

test('Bootcamp plan: grey surrounding outworks still stand apart from the red U and its annex',()=>{
  const detached=exteriorCampOutworks().filter(p=>p.district==='inner'||p.district==='east-halls')
  assert.ok(detached.length>=9)
  for(const out of detached)for(const body of parts){
    const air=away(out.bounds,body.bounds)
    assert.ok(air>2.5,`physical gap not separating ${out.id} and ${body.id}: ${air}`)
  }
})

test('the south red flight rises east through one physically open stairwell',()=>{
  const south=red.find(p=>p.id==='south-arm')!,access=south.roofAccess!
  const [hole]=south.roofForm.openings
  assert.ok(access&&hole.kind==='stair')
  assert.equal(access.stair.up,'x')
  assert.ok(access.landing.x>hole.area.x+hole.area.w/2)
  assert.ok(south.roofForm.pieces.every(b=>away(b,{...hole.area,w:1,d:1})>.3))
  for(const hz of rates){
    const stair=access.stair
    const fraction=(hole.area.x-stair.x)/stair.w+.5
    near(drop(hole.area,hz).y-eye,stair.low+fraction*(stair.high-stair.low),'stair beneath genuine roof opening')
    near(drop(access.landing,hz).y-eye,access.y,'east landing')
  }
})
