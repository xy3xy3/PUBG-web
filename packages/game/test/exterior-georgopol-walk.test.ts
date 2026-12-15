import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer,type ExplorerState} from '../src/explorer.js'
import {exteriorAnchors} from '../src/exteriorAnchors.js'
import {exteriorHeight,exteriorNetwork,exteriorSurface} from '../src/exteriorElevation.js'
import {exteriorGeorgopol,exteriorGeorgopolArrival} from '../src/exteriorGeorgopol.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point={x:number;z:number}
const harbor=exteriorGeorgopol(),eye=1.65
const marker=exteriorAnchors('br').find(a=>a.name==='Georgopol')!
const centre={x:marker.east,z:marker.south}
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const ground=({x,z}:Point)=>exteriorHeight('br',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)

function march(s:ExplorerState,goal:Point,fps:number,fast:boolean){
  const dx=goal.x-s.x,dz=goal.z-s.z
  s.yaw=Math.atan2(dx,-dz)
  const time=Math.hypot(dx,dz)/(fast?7.5:4.5)
  for(let i=0;i<time*fps-1e-8;i++){
    const prev=s.y
    stepExplorer(s,{forward:1,fast},Math.min(1/fps,time-i/fps))
    assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-prev)<.45,
      'lost dry support at '+[s.x-centre.x,s.z-centre.z,s.y-eye])
  }
  near(Math.hypot(s.x-goal.x,s.z-goal.z),0,'arrive at '+[goal.x-centre.x,goal.z-centre.z])
}

test('Georgopol: the existing western bridge still carries a continuous walk from the north road to the south depot',()=>{
  const net=exteriorNetwork('br'),b=net.bridges.find(b=>b.id==='br-span-2')
  assert.ok(b)
  for(const footprint of [...harbor.floors,...harbor.walls,...harbor.stairs]){
    const nx=Math.ceil(footprint.w),nz=Math.ceil(footprint.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const x=footprint.x+(i/nx-.5)*footprint.w,z=footprint.z+(j/nz-.5)*footprint.d
      assert.ok(net.roadDistance(x,z)>6,'new cargo footprint stays outside the 11 m paved roads')
    }
  }
  const along=(d:number)=>({x:b.x+b.dx*d,z:b.z+b.dz*d})
  const route=[along(-b.length/2-8),along(0),along(b.length/2),at(-161,83),exteriorGeorgopolArrival(),
    at(45.5,91.5),at(45.5,101)]
  assert.ok(ground(route[1])< -6,'genuine water stays open below the span')
  near(exteriorSurface('br',route[1].x,route[1].z),b.y,'bridge still uses the original elevation')
  for(const fps of [15,30,60,90])for(const fast of [false,true]){
    const s=createExplorer('br')
    placeExplorer(s,route[0].x,route[0].z,0)
    for(const p of route.slice(1)){
      march(s,p,fps,fast)
      if(p===route[1])near(s.y-eye,b.y,'walked across the channel on the existing deck')
    }
    near(s.y-eye,harbor.base,'warehouse reached from the existing bridge')
    for(const p of route.slice(0,-1).reverse())march(s,p,fps,fast)
  }
})

test('Georgopol: a loading ramp reaches the warehouse, with usable west, south and east exits and an open crate lane',()=>{
  const arrival=exteriorGeorgopolArrival()
  const deck=(x:number,z:number)=>{
    const p=at(x,z)
    const boards=harbor.floors.filter(b=>b.kind!=='roof'&&Math.abs(b.x-p.x)<b.w/2&&Math.abs(b.z-p.z)<b.d/2)
    assert.ok(boards.length)
    return Math.max(...boards.map(b=>b.y+b.h/2))
  }
  const route=[
    [45.5,91.5,deck(45.5,91.5)],
    [45.5,105,harbor.base],
    [22.5,105,ground(at(22.5,105))],
    [45.5,105,harbor.base],
    [45.5,118,ground(at(45.5,118))],
    [45.5,106,harbor.base],
    [64.8,106,harbor.yard.level],
    [64.8,104.6,harbor.yard.level],
    [72,104.6,harbor.yard.level],
    [72,112.25,harbor.yard.level],
    [77.5,112.25,harbor.yard.level],
    [77.5,106.4,harbor.yard.level],
    [77.5,112.25,harbor.yard.level],
    [72,112.25,harbor.yard.level],
    [72,91.2,harbor.apron.level],
    [45.5,91.2,harbor.apron.level],
  ]
  for(const fps of [15,30,60,90,120])for(const fast of [false,true]){
    const s=createExplorer('br')
    placeExplorer(s,arrival.x,arrival.z,0)
    for(const [x,z,y] of route){
      march(s,at(x,z),fps,fast)
      near(s.y-eye,y,'floor reached at '+[x,z])
    }
    march(s,arrival,fps,fast)
    near(s.y-eye,ground(arrival),'return to the bare approach')
  }
})

test('Georgopol: the open crate has enough space for varied turns, not just a single exact line',()=>{
  const open=harbor.containers.find(c=>c.open==='south')
  assert.ok(open)
  const lip=open.z+open.d/2,edge=harbor.yard.z+harbor.yard.d/2,turn=(lip+edge)/2
  assert.ok(edge-lip>1.7,'leave turning clearance between container and rail')
  const yard=at(72,104.6)
  for(const dx of [-.43,0,.43])for(const dz of [-.4,0,.4])for(const fps of [15,90]){
    const s=createExplorer('br')
    placeExplorer(s,yard.x,yard.z,0)
    const turnA={x:yard.x,z:turn+dz},turnB={x:open.x+dx,z:turn+dz},interior={x:open.x+dx,z:open.z}
    assert.ok(s.grounded)
    for(const p of [turnA,turnB,interior,turnB,turnA,yard]){
      march(s,p,fps,true)
      near(s.y-eye,harbor.yard.level,'stays on the raised pad around the turn')
    }
  }
})

test('Georgopol: a closed crate stops a sprint without wedging the player in its aisle',()=>{
  const bin=harbor.containers.find(c=>c.id==='east-forward')
  assert.ok(bin&&!bin.open)
  const arrival=exteriorGeorgopolArrival(),s=createExplorer('br')
  placeExplorer(s,arrival.x,arrival.z,0)
  for(const p of [at(45.5,91.2),at(72,91.2),{x:centre.x+72,z:bin.z}])march(s,p,15,true)
  s.yaw=Math.PI/2
  for(let i=0;i<15;i++)stepExplorer(s,{forward:1,fast:true},1/15)
  const edge=bin.x-bin.w/2-.30
  assert.ok(s.x>edge-.125-1e-6&&s.x<=edge,'stopped at the real metal wall')
  for(let i=0;i<6;i++)stepExplorer(s,{forward:-1,fast:true},1/15)
  assert.ok(s.x<edge-2.5&&s.grounded,'could immediately back away')
  near(s.y-eye,harbor.yard.level,'unchanged cargo support')
})

test('Georgopol: fall onto the real warehouse roof on Erangel but not on Sanhok',()=>{
  const p=at(45.5,104),roof=harbor.floors.filter(b=>b.kind==='roof'&&
    Math.abs(b.x-p.x)<b.w/2&&Math.abs(b.z-p.z)<b.d/2)
  assert.ok(roof.length)
  for(const map of ['br','sanhok'] as const){
    const s=createExplorer(map)
    placeExplorer(s,p.x,p.z,50)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
    assert.ok(!s.flying)
    if(map==='br'){
      assert.ok(s.grounded)
      near(s.y-eye,Math.max(...roof.map(b=>b.y+b.h/2)),'stable cargo roof landing')
    }else assert.equal(walkBuilding(s,p.x,p.z,eye,.45),undefined)
  }
})
