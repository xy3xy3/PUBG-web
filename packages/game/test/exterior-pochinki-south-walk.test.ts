import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {exteriorPochinki} from '../src/exteriorPochinki.js'
import {exteriorPochinkiSouth,exteriorPochinkiSouthRoofHeight} from '../src/exteriorPochinkiSouth.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const site=exteriorPochinkiSouth(),{centre}=site,eye=1.65
const rates=[15,30,60,90,120] as const
const at=(x:number,z:number)=>({x:x+centre.x,z:z+centre.z})
const local=(p:Point)=>[(p.x-centre.x).toFixed(3),(p.z-centre.z).toFixed(3)].join(',')
const ground=(p:Point)=>exteriorHeight('br',p.x,p.z)
const near=(a:number,b:number,description:string)=>assert.ok(Math.abs(a-b)<.002,description+': '+a+' vs '+b)
function walker(start:Point,fps:number,fast:boolean){
  const s=createExplorer('br'),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  assert.ok(s.grounded&&!s.flying)
  const to=(goal:Point,feet?:number,native=false)=>{
    const from=local(s),dx=goal.x-s.x,dz=goal.z-s.z,dt=Math.hypot(dx,dz)/speed
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<dt*fps-1e-8;i++){
      const before=s.y,t=Math.min(1/fps,dt-i/fps)
      stepExplorer(s,{forward:1,fast},t)
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-before)<.45,'stable step '+local(s)+' to '+local(goal))
      if(native)near(s.y-eye,ground(s),'native foot '+local(s))
    }
    near(Math.hypot(s.x-goal.x,s.z-goal.z),0,'reach '+local(goal)+' from '+from+' blocked at '+local(s))
    if(feet!==undefined)near(s.y-eye,feet,'feet at '+local(goal))
  }
  return {s,to}
}

test('Pochinki south: native approaches, actual old road and both independently bounded additions',()=>{
  const old=exteriorPochinki()
  assert.equal(old.houses.length,4)
  assert.equal(site.groups.length,2)
  assert.ok(site.groups[0].bounds.x+site.groups[0].bounds.w/2<site.groups[1].bounds.x-site.groups[1].bounds.w/2)
  for(const p of [site.paths.west[0],site.paths.east[0]])assert.ok(exteriorRoadDistance('br',p.x,p.z)<.025)
  for(const g of site.groups)for(const b of [...g.walls,...g.floors,...g.stairs]){
    assert.ok(Math.abs(b.x-site.bounds.x)+b.w/2<=site.bounds.w/2+1e-7&&Math.abs(b.z-site.bounds.z)+b.d/2<=site.bounds.d/2+1e-7)
    for(let i=0;i<=Math.ceil(b.w);i++)for(let j=0;j<=Math.ceil(b.d);j++){
      const p={x:b.x+(i/Math.ceil(b.w)-.5)*b.w,z:b.z+(j/Math.ceil(b.d)-.5)*b.d}
      assert.ok(ground(p)>2&&exteriorRoadDistance('br',p.x,p.z)>5.65,'model excludes active road shoulders')
    }
  }
  const p=[...site.paths.west,...site.paths.circuit.slice(1),...site.paths.east.slice(0,-1).reverse()]
  for(const path of [p,[...p].reverse()])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const q of path.slice(1))to(q,ground(q),true)
  }
})

test('Pochinki south: real independent ground-floor doors offer through trips for all four homes',()=>{
  function side(p:Point,s:'x'|'z',v:number){return {...p,[s]:p[s]+v}}
  const axes=[['x','x'],['z','x'],['x','x'],['x','z']] as const
  for(const [i,h] of site.houses.entries()){
    const [d1,d2]=h.doors
    for(const fps of rates)for(const fast of [false,true])for(const offset of [-.35,0,.35]){
      const a=side(d1.entry,axes[i][0],offset),u=side(d1.inside,axes[i][0],offset)
      const v=side(d2.inside,axes[i][1],offset),z=side(d2.entry,axes[i][1],offset)
      const {to}=walker(a,fps,fast)
      to(u,h.base)
      for(const p of h.passage)to(p,h.base)
      to(v,h.base);to(z,ground(z))
      to(v,h.base)
      for(const p of [...h.passage].reverse())to(p,h.base)
      to(u,h.base);to(a,ground(a))
    }
  }
})

test('Pochinki south: walk upstairs and retreat without crossing the low-end stair guard',()=>{
  const h=site.houses.find(p=>p.loftPath)!
  assert.ok(h.upper!==undefined&&h.loftPath)
  const [d]=h.doors
  const [q0,q1,q2,q3]=h.loftPath
  for(const fps of rates)for(const fast of [false,true])for(const offset of [-.29,0,.29]){
    const shifted=(q:Point)=>({x:q.x+offset,z:q.z})
    const {to,s}=walker(d.entry,fps,fast)
    to(d.inside,h.base);to(q0,h.base);to(shifted(q1),h.base);to(shifted(q2),h.upper)
    to(q3,h.upper);to(at(34.25,51.9),h.upper);to(at(34.25,56.4),h.upper)
    s.yaw=-Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    assert.ok(s.grounded&&s.x>=centre.x+33.30-1e-7&&s.x<centre.x+33.50,'actual upper rail blocks the stair cut')
    near(s.y-eye,h.upper,'upper floor remains supported beside the stair')
    to(at(34.25,56.4),h.upper);to(at(34.25,51.9),h.upper);to(q3,h.upper)
    to(shifted(q2),h.upper);to(shifted(q1),h.base);to(q0,h.base)
    to(d.inside,h.base);to(d.entry,ground(d.entry))
    assert.ok(s.grounded)
  }
})

test('Pochinki south: geometric roofs support landings on Erangel only',()=>{
  for(const h of site.houses)for(const p of [h.roof,{x:h.roof.x+h.roof.w*.25,z:h.roof.z+h.roof.d*.25}]){
    const roof=h.roof,foot=exteriorPochinkiSouthRoofHeight(roof,p.x,p.z)??roof.y+roof.h/2
    if(h.pitch&&p!==roof)assert.ok(foot<roof.y+roof.h/2+h.pitch.h-.05)
    const s=createExplorer('br')
    placeExplorer(s,p.x,p.z,48);stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<120;i++)stepExplorer(s,{},1/20)
    assert.ok(s.grounded&&!s.flying)
    near(s.y-eye,foot,'visible roof support at '+local(s))
    assert.equal(walkBuilding(createExplorer('sanhok'),p.x,p.z,eye,.45),undefined)
  }
})
