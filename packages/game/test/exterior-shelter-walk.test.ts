import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight,exteriorSurface} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorShelter,exteriorShelterArea,exteriorShelterArrival,exteriorShelterRoofHeight} from '../src/exteriorShelter.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorShelter(),{centre}=site,[hut]=site.buildings,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(3),+(z-centre.z).toFixed(3)]
const ground=({x,z}:Point)=>exteriorHeight('br',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const rates=[15,30,60,90,120] as const

function walker(start:Point,fps:number,fast:boolean){
  const s=createExplorer('br'),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  assert.ok(s.grounded&&!s.flying)
  const to=(goal:Point,feet=ground(goal),grade?:number)=>{
    const dx=goal.x-s.x,dz=goal.z-s.z,dt=Math.hypot(dx,dz)/speed
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<dt*fps-1e-8;i++){
      const before=s.y,t=Math.min(1/fps,dt-i/fps)
      stepExplorer(s,{forward:1,fast},t)
      const rise=Math.abs(s.y-before)
      if(!s.grounded||s.flying||rise>=.45)assert.fail('lost support at '+local(s))
      if(grade!==undefined&&rise>speed*t*grade+1e-6)assert.fail('steep approach at '+local(s))
    }
    near(Math.hypot(s.x-goal.x,s.z-goal.z),0,'reach '+local(goal)+' from '+local(s))
    near(s.y-eye,feet,'feet at '+local(goal))
  }
  return {s,to}
}
const arrival=exteriorShelterArrival()
const east=[at(52,71.75337),at(51,64),at(51,53),arrival]
const west=[at(38,79.62837),at(36,68),at(39,61),at(44,54),arrival]

test('Shelter marker: both dry footpaths remain based on the same original road',()=>{
  for(const [p] of [east,west])assert.ok(exteriorRoadDistance('br',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorShelterArea,site.bounds])
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'all local volumes use the actual inspection footprint')
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++)
      assert.ok(exteriorRoadDistance('br',b.x+(i/nx-.5)*b.w,b.z+(j/nz-.5)*b.d)>5.6,
        'ordinary road shoulder remains unobstructed')
  }
  for(const path of [east,west,[east[0],west[0]]])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.026)
  }
})

test('Shelter marker: walking forward from the arrival enters the raised hut without steering',()=>{
  const d=hut.doors[0],length=Math.hypot(d.inside.x-arrival.x,d.inside.z-arrival.z)
  assert.equal(d.side,'south')
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,d.inside.x,'arrive through south door x')
    near(s.z,d.inside.z,'arrive through south door z')
    near(s.y-eye,hut.base,'arrive on actual hut flooring')
  }
})

test('Shelter marker: the south and east entries allow an offset L-shaped indoor walk and return',()=>{
  const [south,east]=hut.doors
  assert.deepEqual([south.side,east.side],['south','east'])
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.50,0,.50]){
    const shiftX=(p:Point)=>({x:p.x+offset,z:p.z}),shiftZ=(p:Point)=>({x:p.x,z:p.z+offset})
    const a=shiftX(south.entry),b=shiftZ(east.entry),u=shiftX(south.inside),v=shiftZ(east.inside)
    const turn={x:u.x,z:v.z},f=hut.base,{to}=walker(a,fps,fast)
    to(u,f);to(turn,f);to(v,f);to(b)
    to(v,f);to(turn,f);to(u,f);to(a)
  }
})

test('Shelter marker: the low western canopy is open at ground level with genuine headroom',()=>{
  const canopy=hut.floors.find(b=>b.kind==='roof'&&b!==hut.roof)!
  assert.ok(canopy)
  const start=at(39.15,24.7),mid=at(39.15,30.2),end=at(39.15,35.2)
  assert.ok(canopy.y-canopy.h*.5-ground(mid)>2)
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(start,fps,fast)
    to(mid);to(end);to(mid);to(start)
  }
})

test('Shelter marker: the east side of the real sloped roof sits higher and the low canopy remains flat',()=>{
  const {roof}=hut,a={x:roof.x-.32*roof.w,z:roof.z},b={x:roof.x+.32*roof.w,z:roof.z}
  const lo=exteriorShelterRoofHeight(roof,a.x,a.z)!,hi=exteriorShelterRoofHeight(roof,b.x,b.z)!
  assert.ok(hi-lo>.7)
  near(hi-lo,hut.pitch.rise*.64,'landing height follows west-to-east rise')
  const canopy=hut.floors.find(b=>b.kind==='roof'&&b!==roof)!
  for(const [p,h] of [[a,lo],[b,hi],[canopy,canopy.y+canopy.h/2]] as const){
    const s=createExplorer('br')
    placeExplorer(s,p.x,p.z,45)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
    assert.ok(s.grounded&&!s.flying)
    near(s.y-eye,h,'settle at actual cap height')
    assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
  }
})

test('Shelter marker: the small visible rocks stop walkers locally and still allow retreat',()=>{
  assert.equal(site.rocks.length,2)
  for(const {shell} of site.rocks){
    assert.ok(site.walls.includes(shell))
    for(const fps of rates)for(const fast of [false,true])for(const axis of ['x','z'] as const){
      for(const direction of [-1,1]){
        const half=(axis==='x'?shell.w:shell.d)/2
        const start={x:shell.x,z:shell.z,[axis]:shell[axis]-direction*(half+1.65)}
        const {s,to}=walker(start,fps,fast)
        s.yaw=axis==='x'?direction*Math.PI/2:direction===1?Math.PI:0
        for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
        const clearance=direction*(shell[axis]-s[axis])-half
        assert.ok(s.grounded&&!s.flying&&clearance>=.30-1e-6&&clearance<.48,'hit the obstacle, not an invisible fence')
        near(s.y-eye,ground(s),'stay on native hillside near the rock')
        to(start)
      }
    }
  }
})

test('Shelter marker: the hillside to the lookout remains old sloped terrain rather than a platform',()=>{
  const p=site.overlook
  assert.ok(ground(p)>8.9&&ground(p)<9.1)
  near(exteriorSurface('br',p.x,p.z),ground(p),'the viewpoint is actual terrain')
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(arrival,fps,fast)
    const path=site.trail
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.108)
  }
})

test('Shelter marker: the old road, hut and natural lookout connect in a continuous walk',()=>{
  const local=site.waypoints.map((p,i)=>({p,h:i===1?hut.base:ground(p)}))
  const loop=[...east.map(p=>({p,h:ground(p)})),...local.slice(1),
    ...west.slice(0,-1).reverse().map(p=>({p,h:ground(p)}))]
  for(const fps of rates)for(const fast of [false,true])for(const route of [loop,[...loop].reverse()]){
    const {to}=walker(route[0].p,fps,fast)
    for(const {p,h} of route.slice(1))to(p,h)
  }
})
