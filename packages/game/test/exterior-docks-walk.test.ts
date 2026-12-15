import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer,type ExplorerState} from '../src/explorer.js'
import {exteriorDocksLayout,exteriorDocksParts} from '../src/exteriorDocks.js'
import {exteriorHeight} from '../src/exteriorElevation.js'

const map='sanhok',site=exteriorDocksLayout(),parts=exteriorDocksParts()
const rates=[15,30,60,90,120],eye=1.65,sea=.65
type Point=Readonly<{x:number;z:number}>
const at=(x:number,z:number):Point=>({x:site.centre.x+x,z:site.centre.z+z})
const floor=(s:ExplorerState)=>s.y-eye
const native=(q:Point)=>exteriorHeight(map,q.x,q.z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
function start(q:Point,height=0){
  const s=createExplorer(map)
  placeExplorer(s,q.x,q.z,height)
  return s
}
function move(s:ExplorerState,q:Point,hz:number,fast:boolean,
  watch?:(previousHeight:number,previousGrounded:boolean)=>void){
  const maxSpeed=fast?7.5:4.5
  for(let i=0;i<80*hz;i++){
    const dx=q.x-s.x,dz=q.z-s.z,distance=Math.hypot(dx,dz)
    if(distance<.0002)return
    s.yaw=Math.atan2(dx,-dz)
    const {y,grounded}=s
    stepExplorer(s,{forward:1,fast},Math.min(1/hz,distance/maxSpeed))
    assert.ok(!s.flying&&s.y>=sea&&Math.abs(y-s.y)<.45,'invalid support at '+[s.x,s.y,s.z])
    watch?.(y,grounded)
  }
  assert.fail('Blocked at '+[s.x,s.y,s.z]+' while crossing to '+[q.x,q.z])
}
function across(s:ExplorerState,route:readonly Point[],hz:number,fast:boolean){
  for(const q of route)move(s,q,hz,fast,()=>assert.ok(s.grounded,'left the walking surface'))
}
function walkRoundTrip(s:ExplorerState,route:readonly Point[],hz:number,fast:boolean){
  across(s,route.slice(1),hz,fast)
  across(s,route.slice(0,-1).reverse(),hz,fast)
}

test('Docks: an ordinary walker can take either independent berth from the old road and return dry',()=>{
  const routes=[site.paths.northShore,site.paths.southShore]
  for(const [i,b] of site.berths.entries()){
    const route=[...routes[i],b.shoreHead,b.inside]
    for(const hz of rates)for(const fast of [false,true]){
      const s=start(route[0])
      across(s,route.slice(1),hz,fast)
      near(floor(s),b.deck,'actual raised deck')
      across(s,route.slice(0,-1).reverse(),hz,fast)
      near(floor(s),native(route[0]),'original road')
    }
  }
})

test('Docks: the external apron, nine warehouse doors and the split southern floor are walkable',()=>{
  for(const hz of rates)for(const fast of [false,true]){
    const apron=site.paths.apron
    walkRoundTrip(start(apron[0]),apron,hz,fast)
    for(const p of parts.filter(p=>p.group==='warehouse')){
      for(const d of p.doors){
        const s=start(d.entry)
        across(s,[d.inside],hz,fast)
        near(floor(s),d.level,p.id+' threshold')
        across(s,[d.entry],hz,fast)
        near(floor(s),native(d.entry),p.id+' dry exit')
      }
      if(p.tier){
        const {tier}=p,s=start(tier.walk[0])
        near(floor(s),tier.north,'upper bay')
        across(s,tier.walk.slice(1),hz,fast)
        near(floor(s),tier.south,'lower bay')
        across(s,tier.walk.slice(0,-1).reverse(),hz,fast)
        near(floor(s),tier.north,'return through real tier change')
      }
    }
  }
})

test('Docks: both real sea stairs transition from swimming to their decks and back',()=>{
  for(const b of site.berths)for(const hz of rates)for(const fast of [false,true]){
    const [wet,deck]=b.wetJourney,s=start(wet)
    assert.ok(!s.grounded)
    near(s.y,sea,'sea surface')
    let rises=0,falls=0
    const watch=(_y:number,grounded:boolean)=>{
      if(!grounded&&s.grounded)rises++
      if(grounded&&!s.grounded)falls++
    }
    move(s,deck,hz,fast,watch)
    assert.ok(s.grounded)
    near(floor(s),b.deck,'arrived on the berth')
    move(s,wet,hz,fast,watch)
    assert.ok(!s.grounded)
    near(s.y,sea,'returned to open water')
    assert.deepEqual([rises,falls],[1,1])
  }
})

test('Docks: both raised decks and the open gap leave working swim lanes at the real sea level',()=>{
  const paths=[
    [at(60,-46),at(82,-46)],
    [at(16,29),at(31,29)],
    [at(36,-15),at(48,-15),at(62,-15),at(78,-15)],
  ]
  for(const path of paths)for(const hz of rates)for(const fast of [false,true]){
    const s=start(path[0])
    for(const q of [...path.slice(1),...path.slice(0,-1).reverse()]){
      move(s,q,hz,fast,()=>{
        assert.ok(!s.grounded)
        near(s.y,sea,'swimming below a deck must never snap to it')
      })
    }
  }
})

test('Docks: aerial landings find either physical pier but not a phantom deck across the water gap',()=>{
  for(const [p,top] of [...site.berths.map(b=>[b.inside,b.deck] as const),[at(56,-15),null] as const]){
    const s=start(p,50)
    stepExplorer(s,{toggleFlight:true},1/60)
    for(let i=0;i<180;i++)stepExplorer(s,{},1/30)
    assert.equal(s.grounded,top!==null)
    if(top===null)near(s.y,sea,'there is no support in the gap')
    else near(floor(s),top,'landed on raised platform')
  }
})
