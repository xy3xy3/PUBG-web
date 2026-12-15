import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorMylta,exteriorMyltaArea,exteriorMyltaArrival,exteriorMyltaRoofHeight} from '../src/exteriorMylta.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorMylta(),{centre}=site,[shops,house]=site.buildings,eye=1.65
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
const arrival=exteriorMyltaArrival()
const west=[at(-21,-52.183635),at(-23,-47),at(-20,-45),arrival]
const east=[at(52,-57.79902),at(53,-46),at(50,-37),at(43,-33),at(40,-30.5)]
const perimeter=[east.at(-1)!,at(57,-30),at(64,-8),at(68,25),at(58,47),at(34,63),at(6,69),
  at(-18,67),at(-42,49),at(-46,23),at(-47,-2),at(-42,-27),at(-33,-38),arrival]

test('Mylta town: both older road entrances remain original ground and outside the new footprint',()=>{
  for(const [p] of [west,east])assert.ok(exteriorRoadDistance('br',p.x,p.z)<.01)
  for(const b of [...site.floors,...site.walls,...site.stairs]){
    for(const p of [exteriorMyltaArea,site.bounds])
      assert.ok(Math.abs(b.x-p.x)+b.w/2<=p.w/2+1e-6&&Math.abs(b.z-p.z)+b.d/2<=p.d/2+1e-6,
        'every stair, post and ledge remains within physical coverage')
    const nx=Math.ceil(b.w),nz=Math.ceil(b.d)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++)
      assert.ok(exteriorRoadDistance('br',b.x+(i/nx-.5)*b.w,b.z+(j/nz-.5)*b.d)>5.6,
        'local footprint clears the original road shoulder')
  }
  for(const path of [west,east])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])to(p,ground(p),.08)
  }
})

test('Mylta town: forward from the default waypoint enters the west shop door under the continuous awning',()=>{
  const door=shops.doors[0],length=Math.hypot(door.inside.x-arrival.x,door.inside.z-arrival.z)
  assert.equal(door.side,'north')
  for(const fps of rates)for(const fast of [false,true]){
    const {s}=walker(arrival,fps,fast),dt=length/(fast?7.5:4.5)
    s.yaw=arrival.yaw
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying)
    }
    near(s.x,door.inside.x,'correct shop-opening x')
    near(s.z,door.inside.z,'correct shop-opening z')
    near(s.y-eye,shops.base,'reach the built shop floor')
  }
})

test('Mylta town: both buildings admit offset crossings through their opposing north and south doors',()=>{
  for(const [building,n,s] of [[shops,shops.doors[0],shops.doors[1]],[house,house.doors[0],house.doors[1]]] as const){
    assert.equal(n.side,'north');assert.equal(s.side,'south')
    for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
      const shift=(p:Point)=>({x:p.x+offset,z:p.z})
      const a=shift(n.entry),b=shift(s.entry),u=shift(n.inside),v=shift(s.inside)
      const {to}=walker(a,fps,fast)
      to(u,building.base);to(v,building.base);to(b)
      to(v,building.base);to(u,building.base);to(a)
    }
  }
})

test('Mylta town: the second shop entrance and sheltered lower side portal also lead outside and back',()=>{
  const [,,portal,second]=shops.doors
  assert.equal(portal.side,'east');assert.equal(second.side,'north')
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.5,0,.5]){
    const long=(p:Point)=>({x:p.x,z:p.z+offset}),cross=(p:Point)=>({x:p.x+offset,z:p.z})
    const p=cross(second.entry),q=cross(second.inside),u=long(portal.inside),v=long(portal.entry)
    const {to}=walker(p,fps,fast),corner={x:q.x,z:u.z}
    to(q,shops.base);to(corner,shops.base);to(u,shops.base);to(v)
    to(u,shops.base);to(corner,shops.base);to(q,shops.base);to(p)
  }
})

test('Mylta town: stair and upper eastern door function, with a real gallery guard and retreat',()=>{
  assert.ok(shops.upper!==undefined)
  const guard=shops.walls.find(b=>b.kind==='rail'&&b.x>centre.x+10&&b.d>4)!
  assert.ok(guard)
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.42,0,.42]){
    const {s,to}=walker(arrival,fps,fast),x=-3.275+offset
    const lower=at(x,-20.15),head=at(x,-31.35),corner=at(1,-31.35)
    const interior=at(1,-20.4+offset),edge=at(9.2,-20.4+offset)
    to(at(-17,-20.15),shops.base);to(lower,shops.base);to(head,shops.upper)
    to(corner,shops.upper);to(interior,shops.upper);to(edge,shops.upper)
    s.yaw=Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&!s.flying)
    near(s.z,edge.z,'preserve lateral gallery coordinate')
    const clearance=guard.x-guard.w/2-s.x
    assert.ok(clearance>=.30-1e-6&&clearance<.48,'physically stop before the gallery railing')
    near(s.y-eye,shops.upper,'do not slip through railing or down through the deck')
    to(edge,shops.upper);to(interior,shops.upper);to(corner,shops.upper);to(head,shops.upper)
    to(lower,shops.base);to(at(-17,-20.15),shops.base);to(arrival)
  }
})

test('Mylta town: flat shop roof, shop awning and pitched cottage roof support real landing, Erangel only',()=>{
  const canopy=shops.floors.find(b=>b.kind==='roof'&&b!==shops.roof)!
  assert.ok(canopy)
  for(const roof of [shops.roof,house.roof,canopy]){
    const ridge=exteriorMyltaRoofHeight(roof,roof.x,roof.z)
    for(const p of [roof,{x:roof.x+.21*roof.w,z:roof.z-.20*roof.d}]){
      const altitude=exteriorMyltaRoofHeight(roof,p.x,p.z)??roof.y+roof.h/2
      if(p!==roof&&ridge!==undefined)assert.ok(altitude<ridge-.05)
      const s=createExplorer('br')
      placeExplorer(s,p.x,p.z,45)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,altitude,'land on roof support at '+local(p))
      assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
    }
  }
})

test('Mylta town: high outside route remains original ground, not a rebuilt seafront',()=>{
  for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(perimeter[0],fps,fast)
    for(const p of [...perimeter.slice(1),...perimeter.slice(0,-1).reverse()])to(p,ground(p),.10)
  }
})

test('Mylta town: old roads connect the west shop, two-sided cottage and south courtyard in one continuous walk',()=>{
  const junction=5
  assert.ok(site.waypoints[junction])
  const gap=[east.at(-1)!,...east.slice(0,-1).reverse(),...east.slice(1),site.waypoints[junction]]
  const loop=site.waypoints.slice(1).flatMap((p,i)=>i===junction-1?[p,...gap]:[p])
  const trip=[...west,...loop,...west.slice(0,-1).reverse()]
  for(const fps of rates)for(const fast of [false,true])for(const path of [trip,[...trip].reverse()]){
    const {to}=walker(path[0],fps,fast)
    for(const p of path.slice(1))to(p)
  }
})
