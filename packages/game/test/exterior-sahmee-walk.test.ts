import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorSahmee,exteriorSahmeeArea,exteriorSahmeeArrival,exteriorSahmeeRoofHeight} from '../src/exteriorSahmee.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorSahmee(),{centre}=site,[main,cottage]=site.buildings,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(3),+(z-centre.z).toFixed(3)]
const ground=({x,z}:Point)=>exteriorHeight('sanhok',x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)
const rates=[15,30,60,90,120] as const

function walker(start:Point,fps:number,fast:boolean){
  const s=createExplorer('sanhok'),speed=fast?7.5:4.5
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
const arrival=exteriorSahmeeArrival()
const west=[at(-112,-26.002846),at(-120,-13),at(-121,4),arrival]
const east=[at(-63,6.415686),at(-76,13),at(-74,30),at(-72.5,47),at(-74,52),at(-85,53)]
const perimeter=[east.at(-1)!,at(-98,49),at(-110,48),at(-122,49),at(-133,43),at(-134,29),
  at(-134,17),at(-129,11),arrival]

test('Sahmee: the two dry approaches leave the original road, clear of the built footprint',()=>{
  for(const [p] of [west,east])assert.ok(exteriorRoadDistance('sanhok',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorSahmeeArea,site.bounds])
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'bounds contain the actual veranda, walls and stairs')
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++)
      assert.ok(exteriorRoadDistance('sanhok',b.x+(i/nx-.5)*b.w,b.z+(j/nz-.5)*b.d)>4.7,
        'local construction does not touch the older road shoulder')
  }
  for(const path of [west,east])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.16)
  }
})

test('Sahmee: holding forward from walking arrival reaches the house on the actual veranda',()=>{
  const door=main.doors.find(d=>d.side==='north')!
  const length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'default yaw reaches the open north door x')
    near(s.z,door.inside.z,'default yaw reaches the open north door z')
    near(s.y-eye,main.base,'default yaw reaches raised indoor planks')
  }
})

test('Sahmee: all four proper doors and the cottage partition allow an off-centre walk both ways',()=>{
  for(const house of [main,cottage]){
    const n=house.doors.find(d=>d.side==='north')!,s=house.doors.find(d=>d.side==='south')!
    for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      const shift=(p:Point)=>({x:p.x+offset,z:p.z})
      const a=shift(n.entry),b=shift(s.entry),u=shift(n.inside),v=shift(s.inside)
      const {to}=walker(a,fps,fast)
      to(u,house.base);to(v,house.base);to(b)
      to(v,house.base);to(u,house.base);to(a)
    }
  }
})

test('Sahmee: the shaded porch floor is supported but the pillar and guard block the walker',()=>{
  const centrePath=at(-120,16.30)
  const pillar=main.walls.find(b=>b.kind==='column'&&b.y>main.base&&Math.abs(b.x-centre.x+123.48)<.01)!
  assert.ok(pillar)
  for(const fps of rates)for(const fast of [false,true]){
    const {s,to}=walker(arrival,fps,fast)
    to(centrePath,main.base)
    for(const [x,insideZ] of [[-123.48,pillar.z+pillar.d/2],[-122.50,at(0,14.845).z]]){
      const check=at(x,16.30)
      to(check,main.base)
      s.yaw=0
      for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
      assert.ok(s.grounded&&!s.flying)
      near(s.x,check.x,'stay on the tested cross section')
      const clearance=s.z-insideZ
      assert.ok(clearance>=.30-1e-6&&clearance<.48,'the actual obstruction stops the movement')
      near(s.y-eye,main.base,'remain on the raised veranda')
      to(check,main.base)
    }
    to(centrePath,main.base);to(arrival)
  }
})

test('Sahmee: roof pitches and veranda canopy physically support a flight landing only on Sanhok',()=>{
  const canopy=main.floors.find(b=>b.kind==='roof'&&b!==main.roof)!
  assert.ok(canopy)
  for(const roof of [main.roof,cottage.roof,canopy]){
    const ridge=exteriorSahmeeRoofHeight(roof,roof.x,roof.z)
    for(const p of [roof,{x:roof.x+.23*roof.w,z:roof.z-.22*roof.d}]){
      const altitude=exteriorSahmeeRoofHeight(roof,p.x,p.z)??roof.y+roof.h/2
      if(p!==roof&&ridge!==undefined)assert.ok(altitude<ridge-.05,'the offset is on the pitched surface')
      const s=createExplorer('sanhok')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,altitude,'land on actual cap at '+local(p))
      assert.equal(walkBuilding(createExplorer('br'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Sahmee: the southwest perimeter remains untreated original open ground',()=>{
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(perimeter[0],fps,fast)
    for(const p of [...perimeter.slice(1),...perimeter.slice(0,-1).reverse()])to(p,ground(p),.09)
  }
})

test('Sahmee: old western road and both houses connect to the eastern road in one circuit',()=>{
  const index=4
  assert.ok(site.waypoints[index])
  const gap=[at(-85,53),...east.slice(0,-1).reverse(),...east.slice(1),site.waypoints[index]]
  const passing=site.waypoints.slice(1).flatMap((p,i)=>i===index-1?[p,...gap]:[p])
  const trip=[...west,...passing,...west.slice(0,-1).reverse()]
  for(const fps of rates)for(const fast of [false,true])for(const path of [trip,[...trip].reverse()]){
    const {to}=walker(path[0],fps,fast)
    for(const p of path.slice(1))to(p)
  }
})
