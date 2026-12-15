import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer,type ExplorerState} from '../src/explorer.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {exteriorDocks,exteriorDocksArrival} from '../src/exteriorDocks.js'

const {centre,base,lower}=exteriorDocks(),eye=1.65,float=.65
const ground=(x:number,z:number)=>exteriorHeight('sanhok',centre.x+x,centre.z+z)
const near=(actual:number,wanted:number,why:string)=>
  assert.ok(Math.abs(actual-wanted)<.002,why+': '+actual+' vs '+wanted)
function placed(x:number,z:number,height=0){
  const s=createExplorer('sanhok')
  placeExplorer(s,centre.x+x,centre.z+z,height)
  return s
}

// Only the first world position is placed. Move through the docks by normal
// input; never shift the character up to match a deck or reset between runs.
function walk(x:number,z:number,fps:number,fast:boolean){
  const s=placed(x,z),speed=fast?7.5:4.5
  assert.ok(s.grounded&&!s.flying)
  const to=(x:number,z:number,feet:number,straight=false)=>{
    const dx=centre.x+x-s.x,dz=centre.z+z-s.z
    if(!straight)s.yaw=Math.atan2(dx,-dz)
    const time=Math.hypot(dx,dz)/speed
    for(let i=0;i<time*fps-1e-8;i++){
      const prev=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,time-i/fps))
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-prev)<.45,
        'left dock support at '+[s.x-centre.x,s.z-centre.z,s.y-eye])
    }
    const why=[x,z,feet,fps,fast].join('/')
    near(s.x-centre.x,x,why+' x');near(s.z-centre.z,z,why+' z');near(s.y-eye,feet,why+' feet')
  }
  return {s,to}
}

test('Docks: a continuous road-to-yard-to-pier route reconnects to dry land through two deck heights',()=>{
  const arrival=exteriorDocksArrival()
  const startX=arrival.x-centre.x,startZ=arrival.z-centre.z
  const road=-39.1
  assert.ok(exteriorNetwork('sanhok').roadDistance(arrival.x,centre.z+road)<.1)
  for(const fps of [15,30,60,90,120])for(const fast of [false,true]){
    const {s,to}=walk(startX,road,fps,fast)
    s.yaw=arrival.yaw
    to(startX,startZ,ground(startX,startZ),true)
    to(10,-22,base,true)
    to(6.7,-22,base);to(6.7,-17,base);to(6.7,-22,base);to(10,-22,base)
    to(10,-14,base);to(23.8,-14,base);to(23.8,-20,base);to(23.8,-14,base)
    to(30,-14,base);to(40,-14,lower)
    to(52,-14,lower);to(52,14,lower);to(0,14,lower);to(-7,14,ground(-7,14))
    to(0,14,lower);to(52,14,lower);to(52,-14,lower)
    to(40,-14,lower);to(30,-14,base);to(10,-14,base);to(10,-23,base)
    to(startX,startZ,ground(startX,startZ))
    to(startX,road,ground(startX,road))
  }
})

function swimTo(s:ExplorerState,x:number,z:number,fps:number,fast:boolean){
  const speed=fast?4.5:2.8,dx=centre.x+x-s.x,dz=centre.z+z-s.z
  s.yaw=Math.atan2(dx,-dz)
  const time=Math.hypot(dx,dz)/speed
  for(let i=0;i<time*fps-1e-8;i++){
    stepExplorer(s,{forward:1,fast},Math.min(1/fps,time-i/fps))
    assert.ok(!s.grounded&&!s.flying)
    near(s.y,float,'swimming remains at the sea surface')
  }
  near(s.x-centre.x,x,'swim x');near(s.z-centre.z,z,'swim z')
}

test('Docks: swimming crosses below elevated pilings without snapping onto the deck',()=>{
  for(const fps of [15,30,60,90,120])for(const fast of [false,true]){
    const s=placed(31,4)
    swimTo(s,31,23,fps,fast)
    swimTo(s,31,4,fps,fast)
  }
})

function moveTo(s:ExplorerState,x:number,z:number,fps:number,watch:()=>void){
  x+=centre.x;z+=centre.z
  for(let i=0;i<50*fps;i++){
    const dx=x-s.x,dz=z-s.z,d=Math.hypot(dx,dz)
    if(d<.003)return
    s.yaw=Math.atan2(dx,-dz)
    stepExplorer(s,{forward:1},Math.min(1/fps,d/4.5))
    watch()
  }
  near(Math.hypot(x-s.x,z-s.z),0,'continuous transition reached the target')
}

test('Docks: leaving open water for the adjacent beach and swimming back needs neither flight nor jump',()=>{
  for(const fps of [15,30,60,90]){
    const s=placed(31,23)
    const watch=()=>assert.ok(!s.flying&&s.y>=float&&s.y-eye+.002>=ground(s.x-centre.x,s.z-centre.z))
    assert.ok(!s.grounded)
    moveTo(s,-10,23,fps,watch)
    assert.ok(s.grounded)
    near(s.y-eye,ground(-10,23),'standing on the beach')
    moveTo(s,31,23,fps,watch)
    assert.ok(!s.grounded)
    near(s.y,float,'back at the waterline')
  }
})

test('Docks: the wet stair climbs from the sea to the pier and returns to swimming',()=>{
  for(const fps of [15,30,60,90,120]){
    const s=placed(42.3,32)
    assert.ok(!s.grounded)
    const watch=()=>assert.ok(!s.flying&&s.y>=float)
    moveTo(s,42.3,14,fps,watch)
    assert.ok(s.grounded)
    near(s.y-eye,lower,'on the raised working pier')
    moveTo(s,42.3,32,fps,watch)
    assert.ok(!s.grounded)
    near(s.y,float,'at the waterline again')
  }
})

test('Docks: leave high flight on the outside pier and stop at the safety rail instead of crossing it',()=>{
  const s=placed(52,14,45)
  stepExplorer(s,{toggleFlight:true},1/30)
  for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
  assert.ok(s.grounded&&!s.flying)
  near(s.y-eye,lower,'airborne arrival is on the pier')
  s.yaw=Math.PI
  for(let i=0;i<20;i++)stepExplorer(s,{forward:1,fast:true},1/15)
  assert.ok(s.z-centre.z>17.39&&s.z-centre.z<=17.53,'held behind the seaward railing')
  near(s.y-eye,lower,'no unwanted swim after holding forward')
})

test('Docks: a rising beach stops the walker below the low cargo slab without trapping the return',()=>{
  const decks=exteriorDocks().floors.filter(b=>b.kind!=='roof')
  for(const x of [20.25,22.25])for(const fps of [15,30,60,90]){
    const s=placed(x,24),clear=()=>{
      for(const b of decks){
        const soffit=b.y-b.h/2
        if(Math.abs(s.x-b.x)>b.w/2+.30||Math.abs(s.z-b.z)>b.d/2+.30||s.y-eye>soffit)continue
        assert.ok(s.y+.17<=soffit+1e-6,'head inside dock slab at '+[x,fps,s.z-centre.z])
      }
    }
    s.yaw=0
    for(let i=0;i<10*fps;i++){stepExplorer(s,{forward:1,fast:true},1/fps);clear()}
    assert.ok(s.grounded&&s.z-centre.z< -22&&s.z-centre.z> -27,'approach reached the rising terrain under the cargo slab')
    s.yaw=Math.PI
    for(let i=0;i<16*fps&&s.z-centre.z<24;i++){stepExplorer(s,{forward:1,fast:true},1/fps);clear()}
    assert.ok(s.z-centre.z>=24&&!s.grounded,'can turn back and return through the low pier to water')
    near(s.y,float,'reached the open sea')
  }
})
