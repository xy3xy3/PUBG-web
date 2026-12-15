import assert from 'node:assert/strict'
import test from 'node:test'
import {createExplorer,placeExplorer,stepExplorer,type ExplorerState} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorAnchors} from '../src/exteriorAnchors.js'
import {exteriorRuinsArrival,exteriorRuinsLayout,exteriorRuinsParts,exteriorRuinsReliefTop} from '../src/exteriorRuins.js'

type Point=Readonly<{x:number;z:number}>
const eye=1.65,layout=exteriorRuinsLayout(),parts=exteriorRuinsParts(),main=parts[0]
const ground=(p:Point)=>exteriorHeight('sanhok',p.x,p.z)
const near=(u:number,v:number)=>assert.ok(Math.abs(u-v)<.002,u+' expected '+v)
const at=(x:number,z:number)=>({x:layout.centre.x+x,z:layout.centre.z+z})
const loc=(p:Point)=>[(p.x-layout.centre.x).toFixed(2),(p.z-layout.centre.z).toFixed(2)].join(',')
const rates=[15,30,60,90,120]
function start({x,z}:Point){
  const p=createExplorer('sanhok')
  placeExplorer(p,x,z,0)
  assert.ok(p.grounded&&!p.flying)
  return p
}
function go(p:ExplorerState,target:Point,hz:number,fast:boolean){
  const speed=fast?7.5:4.5
  let n=Math.ceil((Math.hypot(p.x-target.x,p.z-target.z)+8)*hz/speed)
  for(;n>0;n--){
    const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)
    if(d<.065)return true
    p.yaw=Math.atan2(dx,-dz)
    stepExplorer(p,{forward:Math.min(1,d*hz/speed),fast},1/hz)
  }
  return false
}
function follow(p:ExplorerState,target:Point,hz:number,fast:boolean,floor?:number){
  assert.ok(go(p,target,hz,fast),'blocked at '+loc(p)+' toward '+loc(target))
  assert.ok(p.grounded&&!p.flying)
  if(floor!==undefined)near(p.y-eye,floor)
}
function drop(s:ExplorerState,hz:number){
  stepExplorer(s,{toggleFlight:true},1/hz)
  for(let i=0;i<hz*7&&!s.grounded;i++)stepExplorer(s,{},1/hz)
  assert.ok(s.grounded&&!s.flying)
}
function roundTrips(route:readonly (readonly [Point,number?])[]){
  for(const hz of rates)for(const fast of [false,true])for(const reverse of [false,true]){
    const chain=reverse?[...route].reverse():route,first=chain[0][0],s=start(first)
    for(const [q,y] of chain)follow(s,q,hz,fast,y)
  }
}

test('Ruins: keep the original marker and west walk, with two clear lower arcade connections',()=>{
  const pin=exteriorAnchors('sanhok').find(a=>a.name==='Ruins')!
  assert.deepEqual(layout.centre,{x:pin.east,z:pin.south})
  const arrival=exteriorRuinsArrival()
  assert.deepEqual({x:arrival.x,z:arrival.z},at(-4,8))
  const [W,N,E]=main.doors
  for(const hz of rates)for(const fast of [false,true]){
    const s=start(arrival),speed=fast?7.5:4.5
    s.yaw=arrival.yaw
    for(let i=0;i<Math.ceil(18.0*hz/speed);i++)stepExplorer(s,{forward:1,fast},1/hz)
    assert.ok(s.x>W.inside.x+.93)
    near(s.y-eye,main.base)
  }
  roundTrips([[arrival],[W.inside,main.base],[at(55.2,8),main.base],[E.inside,main.base],[E.entry]])
  roundTrips([[N.entry],[N.inside,main.base],[at(55.3,-3.5),main.base],[at(55.3,8),main.base],[E.inside,main.base],[E.entry]])
})

test('Ruins: all real arcade and detached thresholds support their actual level with offsets',()=>{
  assert.equal(parts.length,5)
  for(const part of parts)for(const door of part.doors){
    const dx=door.inside.x-door.entry.x,dz=door.inside.z-door.entry.z,L=Math.hypot(dx,dz)
    for(const offset of [0,-.42,.42])for(const hz of [15,60,120])for(const fast of [false,true]){
      const p={x:door.entry.x+offset*dz/L,z:door.entry.z-offset*dx/L}
      const q={x:door.inside.x+offset*dz/L,z:door.inside.z-offset*dx/L}
      const s=start(p)
      follow(s,q,hz,fast,part.base)
      follow(s,p,hz,fast)
    }
  }
})

test('Ruins: both stairs connect a continuous upper deck; its rail is a true obstacle',()=>{
  const [W,,E]=main.doors,g=main.gallery!,u=main.upper!,y=main.base
  const [a,b]=g.stairs,[A,B]=g.landings
  assert.equal(a.up,'z');assert.equal(b.up,'-z')
  const lowA={x:a.x,z:a.z-a.d*.5-1.32},lowB={x:b.x,z:b.z+b.d*.5+1.33}
  const path:[Point,number?][]=[[W.entry],[W.inside,y],[at(12.65,-5.60),y],[lowA,y],[A,u],
    [at(22.9,7.79),u],[at(22.9,-4.45),u],[at(49,-4.45),u],[at(49,7.94),u],[B,u],
    [lowB,y],[at(56.7,20.73),y],[E.inside,y],[E.entry]]
  roundTrips(path)
  const s=start(W.entry)
  for(const [p,f] of path.slice(0,5))follow(s,p,60,false,f)
  const side={x:a.x-a.w*.5-1.24,z:a.z+.58}
  follow(s,{x:side.x,z:A.z},60,false,u);follow(s,side,60,false,u)
  assert.ok(!go(s,{x:a.x,z:side.z},60,true),'crossed stair rail')
  near(s.y-eye,u);follow(s,side,60,false,u)
})

test('Ruins: lower earth cannot wedge under sealed plinth, and existing approaches stay dry',()=>{
  const stop=at(14.17,-18.9),goal=at(14.17,-6.5)
  for(const hz of rates){
    const s=start(stop)
    assert.ok(!go(s,goal,hz,true),'entered sealed podium undercroft')
    assert.ok(s.z<layout.centre.z-11.96)
    follow(s,stop,hz,true);near(s.y-eye,ground(s))
  }
  for(const path of Object.values(layout.paths))roundTrips(path.map(p=>[p]))
})

test('Ruins: mostly covered stone arcade has two actual daylight openings and a true deck',()=>{
  const area=main.roofPieces.reduce((sum,p)=>sum+p.w*p.d,0)
  assert.ok(area>=54*40*.83&&area<54*40*.86,area+'m² of slab')
  assert.equal(layout.daylight.length,2)
  const s=createExplorer('sanhok')
  // Some deck pieces continue below the central sculpture. Aim at an
  // actually exposed part of each sheet, not through a taller solid.
  for(const b of main.roofPieces){
    const y=b.y+b.h*.5
    const p=[0,-.32,.32].flatMap(u=>[0,-.32,.32].map(v=>({x:b.x+b.w*u,z:b.z+b.d*v})))
      .find(p=>[...main.walls,...main.floors].every(o=>o===b||o.y+o.h*.5<=y+.002||
        Math.abs(p.x-o.x)>o.w*.5+.32||Math.abs(p.z-o.z)>o.d*.5+.32))
    assert.ok(p,'roof sheet has no exposed test point')
    placeExplorer(s,p.x,p.z,36);drop(s,30);near(s.y-eye,y)
  }
  for(const b of layout.daylight){
    placeExplorer(s,b.x,b.z,36);drop(s,30);near(s.y-eye,main.base)
  }
})

test('Ruins: flat shoulders and rounded caps use the same exact height for real flight landings',()=>{
  const s=createExplorer('sanhok')
  assert.ok(parts.flatMap(a=>a.reliefs).length>=3)
  for(const {reliefs} of parts)for(const {box,rise} of reliefs){
    const y=box.y+box.h*.5
    near(exteriorRuinsReliefTop(box,box.x,box.z)!,y+rise)
    for(const [u,v] of [[0,0],[.24,0],[0,-.21],[.45,.45]]){
      const x=box.x+box.w*u,z=box.z+box.d*v
      for(const hz of [15,60,120]){
        placeExplorer(s,x,z,36);drop(s,hz)
        near(s.y-eye,exteriorRuinsReliefTop(box,x,z)!)
      }
    }
    placeExplorer(s,box.x,box.z,y+eye+.38-ground(box))
    stepExplorer(s,{toggleFlight:true},1/60)
    near(s.y-eye,y+rise)
  }
})
