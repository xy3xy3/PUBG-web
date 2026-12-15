import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorPaiNan,exteriorPaiNanArrival,exteriorPaiNanArea} from '../src/exteriorPaiNan.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

type Point={x:number;z:number}
const village=exteriorPaiNan(),eye=1.65
const ground=(x:number,z:number)=>exteriorHeight('sanhok',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.003,why+': '+a+' vs '+b)
const grade=(s:typeof village[number]['stairs'][number])=>(s.high-s.low)/(s.up.endsWith('x')?s.w:s.d)
function walk(start:Point,hz:number,fast=false){
  const s=createExplorer('sanhok'),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  const to=(end:Point,label:string)=>{
    const dx=end.x-s.x,dz=end.z-s.z,t=Math.hypot(dx,dz)/speed
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<t*hz-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/hz,t-i/hz))
      assert.ok(s.y-eye>=ground(s.x,s.z)-.002,label+' below terrain')
      assert.ok(s.y>.65,label+' entered water')
    }
    near(s.x,end.x,label);near(s.z,end.z,label)
  }
  return {s,to}
}

test('Pai Nan houses and market shelters are on dry land, apart from the channel and road',()=>{
  const network=exteriorNetwork('sanhok')
  for(const bank of ['west','east']){
    const group=village.filter(b=>b.bank===bank)
    assert.deepEqual([...new Set(group.map(b=>b.style))].sort(),['market','masonry','stilt'])
    for(const b of group){
      const {x,z,w,d}=b.floors[0]
      for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){
        const xx=x+w*(i*.1-.5),zz=z+d*(j*.1-.5)
        assert.ok(ground(xx,zz)>1,b.id+' building in water')
        assert.ok(network.roadDistance(xx,zz)>4.8,b.id+' building on the road')
      }
      const box=b.bounds,area=exteriorPaiNanArea
      assert.ok(Math.abs(box.x-area.x)+box.w/2+1<area.w/2)
      assert.ok(Math.abs(box.z-area.z)+box.d/2+1<area.d/2)
      for(const ramp of b.stairs.slice(0,b.doors.length))assert.ok(grade(ramp)<.51,b.id+' porch too steep')
    }
  }
  assert.ok(ground(exteriorPaiNanArea.x,exteriorPaiNanArea.z)<-5,'river still open')
})

test('all 12 village doors and market portals are walkable from both directions',()=>{
  for(const b of village){
    const f=b.floors[0],level=f.y+f.h/2
    for(const [j,d] of b.doors.entries())for(const hz of [15,30,60,90])for(const fast of [false,true]){
      const label=b.id+' portal '+j+' at '+hz+' Hz'
      const {s,to}=walk(d.entry,hz,fast)
      to(d.inside,label)
      near(s.y-eye,level,label)
      assert.ok(s.grounded)
      to(d.entry,label+' exit')
      near(s.y-eye,ground(s.x,s.z),label+' outdoors')
    }
  }
})

test('the north bank under the west stilt house blocks low headroom without trapping the return',()=>{
  const foundation=village.find(b=>b.id==='west-landing-house')!.floors[0]
  const soffit=foundation.y-foundation.h*.5
  for(const fps of [15,30,60,90]){
    const s=createExplorer('sanhok'),start=foundation.z-foundation.d/2-2.47
    placeExplorer(s,foundation.x-1.65,start,0);s.yaw=Math.PI
    const step=(forward:number)=>{
      stepExplorer(s,{forward,fast:true},1/fps)
      if(Math.abs(s.z-foundation.z)<=foundation.d*.5+.30)
        assert.ok(s.y+.17<=soffit+1e-6,'head inside the stilt floor')
    }
    for(let i=0;i<2*fps;i++)step(1)
    assert.ok(s.grounded&&s.z>start+2&&s.z<foundation.z-3,'reached the bank under the house')
    for(let i=0;i<fps&&s.z>start;i++)step(-1)
    assert.ok(s.z<=start,'reversing returns to the dry approach')
  }
})

test('both two-storey houses have a genuine internal stairs loop',()=>{
  for(const b of village.filter(b=>b.style==='masonry')){
    const ramp=b.stairs.at(-1)!,door=b.doors[0]
    const toTop={x:ramp.x,z:ramp.z-ramp.d/2-.65}
    const {s,to}=walk(door.entry,60)
    to(door.inside,b.id+' entrance')
    to(toTop,b.id+' upstairs')
    near(s.y-eye,ramp.high,b.id+' upper level')
    to({x:s.x+2.04,z:s.z},b.id+' upper landing')
    to(toTop,b.id+' return to stairs')
    to(door.inside,b.id+' downstairs')
    near(s.y-eye,ramp.low,b.id+' ground level')
    to(door.entry,b.id+' exit')
  }
})

test('the marked walking arrival faces an accessible timber porch, not soil, wall or water',()=>{
  const arrival=exteriorPaiNanArrival(),door=village[0].doors[0],s=createExplorer('sanhok')
  placeExplorer(s,arrival.x,arrival.z,0);s.yaw=arrival.yaw
  assert.ok(s.grounded&&!s.flying&&s.y>3)
  const t=Math.hypot(door.inside.x-s.x,door.inside.z-s.z)/4.5
  for(let i=0;i<t*60-1e-8;i++)stepExplorer(s,{forward:1},Math.min(1/60,t-i/60))
  near(s.x,door.inside.x,'arrival passes timber door')
  near(s.z,door.inside.z,'arrival points to its exact centre')
})

test('continuous dry house-to-house walking route across the town footbridge and back',()=>{
  const roads=exteriorNetwork('sanhok').roads,bridge=exteriorNetwork('sanhok').bridges.find(b=>b.id==='sanhok-walk-0')
  assert.ok(bridge,'Pai Nan footbridge')
  const west=roads.find(r=>r.id===bridge.id+'-in')?.points,east=roads.find(r=>r.id===bridge.id+'-out')?.points
  assert.ok(west&&east,'both footbridge approaches')
  const arrival=exteriorPaiNanArrival()
  const from=village.find(b=>b.id==='west-landing-house')!,across=village.find(b=>b.id==='east-river-cottage')!
  const points=[
    from.doors[0].inside,from.doors[1].inside,from.doors[1].entry,west[0],west[1],east[1],east[0],
    {x:east[0].x+26.875,z:east[0].z+3.46},across.doors[1].entry,across.doors[1].inside,
    across.doors[0].inside,across.doors[0].entry,
  ]
  for(const hz of [18,30,60,90]){
    const {to}=walk(arrival,hz)
    for(const p of [...points,...points.slice(0,-1).reverse(),arrival])to(p,'cross-bank walking loop')
  }
})
