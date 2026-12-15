import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,stepExplorer,placeExplorer,exteriorHeight,exteriorBridgeHeight,exteriorActiveBridges,world,type ExplorerState,type ExplorerInput} from '../src/index.js'

function advance(s:ExplorerState,input:ExplorerInput,seconds:number,hz=60){
  for(let i=0;i<seconds*hz;i++)stepExplorer(s,input,1/hz)
}
function near(a:number,b:number){
  assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`)
}

function centralView(map:'br'|'sanhok'){
  const s=createExplorer(map)
  placeExplorer(s,0,120,125)
  s.yaw=0
  return s
}

for(const [map,radius] of [['br',4000],['sanhok',2000]] as const){
  test(map+' entry frames water and the opposite shore before the first movement',()=>{
    const s=createExplorer(map)
    assert.ok(s.flying&&s.y>exteriorHeight(map,s.x,s.z)&&s.pitch<0)
    const h=(d:number)=>exteriorHeight(map,s.x+d*Math.sin(s.yaw),s.z-d*Math.cos(s.yaw))
    const line=Array.from({length:90},(_,i)=>h(i*10))
    const water=line.findIndex(y=>y<-2)
    assert.ok(water>0&&line.slice(water+1).some(y=>y>2))
  })

  test(map+' explorer uses metric extents and local coordinates, without replacing the compact game',()=>{
    const s=centralView(map)
    assert.equal(s.radius,radius)
    assert.equal(s.flying,true)
    near(s.y,exteriorHeight(map,s.x,s.z)+125)
    assert.equal(world(map).radius,450)
    advance(s,{forward:1,fast:true},2)
    near(s.z,-120)
    near(s.x,0)
    s.yaw=Math.PI/2
    advance(s,{forward:1,fast:true},2)
    near(s.x,240)
    near(s.z,-120)
    advance(s,{right:1,up:1,fast:true},1)
    near(s.z,0)
    placeExplorer(s,radius+30,-radius-10,9000)
    assert.equal(s.x,radius)
    assert.equal(s.z,-radius)
    advance(s,{forward:1,right:-1,up:1,fast:true},2)
    assert.equal(s.x,radius)
    assert.equal(s.z,-radius)
    assert.equal(s.y,1200)
    assert.equal(world(map).radius,450)
  })

  test(map+' survey position is frame-rate invariant and does not jump on tab return',()=>{
    const input={forward:.9,right:.9,fast:true}
    for(const hz of [10,30,60,90,144]){
      const s=centralView(map)
      advance(s,input,3,hz)
      near(Math.hypot(s.x,s.z-120),360)
      const before={...s}
      stepExplorer(s,{toggleFlight:true},Number.NaN)
      placeExplorer(s,Infinity,8)
      assert.deepEqual(s,before)
      stepExplorer(s,{forward:1,fast:true},120)
      near(s.z,before.z-30)
      s.pitch=4
      stepExplorer(s,{forward:NaN,up:Infinity,right:NaN},.1)
      assert.ok(Number.isFinite(s.x+s.y+s.z))
      assert.ok(s.pitch<Math.PI/2)
    }
  })

  test(map+' walkers cross the raised deck, while swimmers can pass underneath',()=>{
    const s=createExplorer(map)
    for(const b of exteriorActiveBridges(map)){
      // Start on the graded approach and traverse both joints at walking speed.
      const run=b.length/2+3
      placeExplorer(s,b.x-b.dx*run,b.z-b.dz*run,0)
      s.yaw=Math.atan2(b.dx,-b.dz)
      let peak=0
      for(let i=0;i<Math.ceil(run*2*30/7.5);i++){
        const prev=s.y
        stepExplorer(s,{forward:1,fast:true},1/30)
        peak=Math.max(peak,Math.abs(s.y-prev))
        assert.ok(s.grounded,b.id+' lost support')
      }
      assert.ok(peak<.25,b.id+' vertical jump: '+peak)
      // Find an open channel along the span, including skewed crossings.
      const span=b.width/2+1
      let crossed=false
      for(let d=-b.length/2+8;d<b.length/2-8;d+=4){
        const x=b.x+b.dx*d,z=b.z+b.dz*d
        const at=(off:number)=>exteriorHeight(map,x-b.dz*off,z+b.dx*off)
        if([at(-span),at(0),at(span)].some(y=>y>-2))continue
        placeExplorer(s,x+b.dz*span,z-b.dx*span,0)
        s.yaw=Math.atan2(-b.dz,-b.dx)
        for(let j=0;j<Math.ceil(2*span/2.8*30);j++){
          stepExplorer(s,{forward:1},1/30)
          assert.ok(s.y<2,b.id+' swimmer moved onto the deck')
        }
        placeExplorer(s,x,z,0)
        const deck=exteriorBridgeHeight(b,d)
        near(s.y,deck+1.65)
        advance(s,{forward:1},2)
        assert.ok(s.y<deck+1.65,b.id+' edge failed to release walker')
        crossed=true
        break
      }
      assert.ok(crossed,b.id+' lacks a swimmable passage')
    }
  })

  test(map+' gravity, walking, jumping, water and flight use the survey surface in metres',()=>{
    const s=centralView(map)
    stepExplorer(s,{toggleFlight:true},1/60)
    assert.equal(s.flying,false)
    assert.equal(s.grounded,false)
    advance(s,{},6)
    assert.equal(s.grounded,true)
    near(s.y,exteriorHeight(map,s.x,s.z)+1.65)
    const base=s.y
    stepExplorer(s,{jump:true},1/60)
    advance(s,{},.25)
    assert.ok(s.y>base+.6)
    advance(s,{},1)
    near(s.y,base)
    advance(s,{right:1},2)
    near(s.x,9)
    near(s.y,exteriorHeight(map,s.x,s.z)+1.65)
    placeExplorer(s,-radius+60,-radius+60,0)
    assert.equal(s.grounded,false)
    assert.equal(s.flying,false)
    advance(s,{jump:true,forward:1},2)
    near(s.y,.65)
    near(s.z,-radius+60-5.6)
    stepExplorer(s,{toggleFlight:true,up:1},.1)
    assert.ok(s.y>2)
    assert.equal(s.flying,true)
    assert.equal(s.vy,0)
    advance(s,{up:-1},.5)
    near(s.y,.65)
  })
}
