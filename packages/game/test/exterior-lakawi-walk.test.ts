import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight,exteriorNetwork} from '../src/exteriorElevation.js'
import {exteriorRoadDistance} from '../src/exteriorRoads.js'
import {
  exteriorLakawi,exteriorLakawiArea,exteriorLakawiArrival,exteriorLakawiRoofHeight,
  type LakawiBoardwalk,
} from '../src/exteriorLakawi.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const map='sanhok',site=exteriorLakawi(),{centre,boardwalks}=site,eye=1.65
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const local=({x,z}:Point)=>[+(x-centre.x).toFixed(3),+(z-centre.z).toFixed(3)]
const ground=({x,z}:Point)=>exteriorHeight(map,x,z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.004,why+': '+a+' vs '+b)
const rates=[15,30,60,90,120] as const

function walker(start:Point,fps:number,fast:boolean,foot?:number){
  const s=createExplorer(map),speed=fast?7.5:4.5
  placeExplorer(s,start.x,start.z,0)
  // Unit checks can start on a supported plateau that is above reach
  // from the terrain. Full approaches below always start on real ground.
  if(foot!==undefined){s.y=foot+eye;s.grounded=true}
  assert.ok(s.grounded&&!s.flying)
  const to=(goal:Point,label:string,feet?:number,onStep?:(p:Point,y:number)=>void)=>{
    const dx=goal.x-s.x,dz=goal.z-s.z,dt=Math.hypot(dx,dz)/speed
    if(dt<1e-8)return
    s.yaw=Math.atan2(dx,-dz)
    for(let i=0;i<dt*fps-1e-8;i++){
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,dt-i/fps))
      assert.ok(s.grounded&&!s.flying,label+' left support at '+local(s))
      assert.ok(s.y-eye>=ground(s)-.002,label+' sank below the ground')
      onStep?.(s,s.y-eye)
    }
    near(Math.hypot(s.x-goal.x,s.z-goal.z),0,label+' reaches '+local(goal)+' from '+local(s))
    if(feet!==undefined)near(s.y-eye,feet,label+' feet at '+local(goal))
  }
  return {s,to}
}
const arr=exteriorLakawiArrival()
const north=[at(-83.704806,32),at(-80,42),at(-79,48),at(-75,55),at(-68,56.8),at(-55,57.2),
  at(-45,54),at(-37,48),at(-34,39),arr]
const south=[at(-77.412123,75),at(-68,75),at(-58,76),at(-46,80),at(-28,81),at(-24,79),at(-20,68),
  at(-22,53),at(-28,39),arr]
const shoreView=[arr,at(-34,33),at(-33,44),at(-26,46),at(-2,47.5),at(10,46),at(22,49),at(29,55),site.shoreView]
function projected(p:Point&{yaw?:number},u:number,v:number){
  const a=p.yaw??0,c=Math.cos(a),s=Math.sin(a)
  return {x:p.x+u*c+v*s,z:p.z-u*s+v*c}
}
function deck(b:LakawiBoardwalk,t:number){
  const {high,low,up}=b.grade
  return up.startsWith('-')?high+(low-high)*t:low+(high-low)*t
}
function levelAt(b:LakawiBoardwalk,p:Point){
  const dx=b.to.x-b.from.x,dz=b.to.z-b.from.z
  return deck(b,Math.max(0,Math.min(1,((p.x-b.from.x)*dx+(p.z-b.from.z)*dz)/(dx*dx+dz*dz))))
}
function along(b:LakawiBoardwalk,t:number){
  return {x:b.from.x+t*(b.to.x-b.from.x),z:b.from.z+t*(b.to.z-b.from.z)}
}

test('Lakawi: both native road forks and the shore overlook stay reachable on dry ground',()=>{
  for(const [p] of [north,south])assert.ok(exteriorRoadDistance(map,p.x,p.z)<.01)
  near(arr.x,centre.x-34,'walking arrival x');near(arr.z,centre.z+25,'walking arrival z')
  for(const path of [north,south,shoreView])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(path[0],fps,fast)
    for(const p of [...path.slice(1),...path.slice(0,-1).reverse()])
      to(p,'dry approach',p===path[0]?ground(p):undefined,point=>assert.ok(ground(point)>0))
  }
})

test('Lakawi: the rotated bodies and grades remain inside the local collision area',()=>{
  const shapes:readonly (Point&{w:number;d:number;yaw?:number})[]=[...site.floors,...site.walls,...site.stairs]
  assert.ok(shapes.length>200)
  for(const b of shapes)for(const u of [-.5,.5])for(const v of [-.5,.5]){
    const p=projected(b,b.w*u,b.d*v)
    for(const area of [exteriorLakawiArea,site.bounds]){
      assert.ok(Math.abs(p.x-area.x)<=area.w*.5+1e-6&&Math.abs(p.z-area.z)<=area.d*.5+1e-6,
        'collision cutoff would clip '+local(p))
    }
  }
})

test('Lakawi: the main hall and staggered shoreward houses keep real walking entrances',()=>{
  for(const b of site.buildings.filter(b=>b.style!=='shore'))for(const d of b.doors)
    for(const fps of rates)for(const fast of [false,true])for(const offset of [-.38,0,.38]){
      const xAxis=d.side==='north'||d.side==='south'
      const pt=(p:Point)=>({x:p.x+(xAxis?offset:0),z:p.z+(xAxis?0:offset)})
      const entry=pt(d.entry),inside=pt(d.inside),{to}=walker(entry,fps,fast)
      to(inside,b.id+' '+d.side,b.base)
      to(entry,b.id+' '+d.side+' exit',ground(entry))
    }
  const points=site.waypoints
  for(const r of [points,[...points].reverse()])for(const fps of rates)for(const fast of [false,true]){
    const {to}=walker(r[0],fps,fast)
    for(const p of r.slice(1))to(p,'public main hall circuit')
  }
})

test('Lakawi: both boardwalk networks have actual tilted narrow surfaces above their pan rims',()=>{
  const paths=boardwalks.filter(b=>b.zone.endsWith('pond'))
  assert.ok(paths.length>=25)
  for(const b of paths){
    const g=b.grade
    assert.ok(Math.abs(g.yaw??0)>.1&&g.w>=2&&g.w<3)
    for(let i=0;i<=10;i++)for(const u of [-.40,0,.40]){
      const p=projected(g,g.w*u,g.d*(i/10-.5))
      assert.ok(deck(b,i/10)>ground(p)+.008,b.id+' part of the visible deck is buried')
    }
    for(const fps of rates)for(const fast of [false,true])for(const forward of [false,true]){
      const {to}=walker(forward?b.from:b.to,fps,fast,deck(b,forward?0:1))
      const check=(p:Point,y:number)=>assert.ok(y>=levelAt(b,p)-.012,b.id+' lost oriented plank support')
      to(along(b,.5),b.id,undefined,check)
      to(forward?b.to:b.from,b.id,undefined,check)
    }
  }
})

test('Lakawi: the longer diagonal strips support their true footprints rather than world-axis boxes',()=>{
  const strips=boardwalks.filter(b=>b.zone.endsWith('pond')&&b.grade.d>5)
  let diagonal=0
  for(const b of strips){
    for(const t of [.13,.87]){
      const p=along(b,t),{grade:g}=b
      if(Math.abs(p.x-g.x)<=g.w*.5+.34)continue
      const state=walker(p,60,false,deck(b,t)).s
      const support=walkBuilding(state,p.x,p.z,eye,.45)
      assert.ok(support?.floor!==undefined,b.id+' rejected a real diagonal deck point')
      assert.ok(support.floor-eye>=deck(b,t)-.01)
      diagonal++
    }
  }
  assert.ok(diagonal>=8)
})

test('Lakawi: higher pan branches have ordinary dry terminal access in both directions',()=>{
  const feet=boardwalks.filter(b=>b.id.endsWith('-foot'))
  assert.ok(feet.length>=4)
  for(const b of feet){
    const g=b.grade,out=along(b,1+.60/g.d)
    for(const fps of rates)for(const fast of [false,true]){
      const {to}=walker(out,fps,fast)
      to(b.to,b.id);to(along(b,.5),b.id,deck(b,.5));to(b.from,b.id,deck(b,0))
      to(b.to,b.id+' descending');to(out,b.id+' back to land',ground(out))
    }
  }
})

test('Lakawi: each independent shore walk reaches its own real offshore shelter',()=>{
  for(const [zone,id] of [['north-shore','northeast-coast-shelter'],['south-shore','southeast-coast-shelter']] as const){
    const [neck,span]=boardwalks.filter(b=>b.zone===zone),b=site.buildings.find(b=>b.id===id)!
    assert.ok(neck&&span&&span.grade.w<3&&span.walls.some(w=>w.kind==='rail')&&b)
    near(Math.hypot(neck.to.x-span.from.x,neck.to.z-span.from.z),0,zone+' seamless slope joint')
    assert.ok(ground(neck.from)>0&&ground(span.to)<0,zone+' no longer reaches actual sea')
    assert.equal(ground(span.to),exteriorNetwork(map).height(span.to.x,span.to.z))
    const door=b.doors[0],inside={x:door.inside.x+8,z:door.inside.z}
    for(const fps of rates)for(const fast of [false,true]){
      const {s,to}=walker(neck.from,fps,fast)
      to(neck.to,zone,deck(span,0))
      to(along(span,.55),zone,deck(span,.55))
      // A lateral key test meets a real rail, not an arbitrary stop.
      const mid=along(span,.55)
      s.yaw=Math.PI
      for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
      assert.ok(s.grounded&&s.z-mid.z>span.grade.w*.5-.60&&s.z-mid.z<span.grade.w*.5-.26)
      near(s.y-eye,b.base,zone+' still on the rails')
      to(mid,zone,b.base);to(span.to,zone,b.base);to(door.inside,zone,b.base);to(inside,zone,b.base)
      to(span.to,zone,b.base);to(neck.to,zone,b.base);to(neck.from,zone)
    }
  }
})

test('Lakawi: the village paths lead out and back to each separate sea shelter without teleporting',()=>{
  const nn=[arr,at(-26,21),at(-13,15),at(2,11),at(22,7),at(41,6),at(52.8,3.5),at(58.35,3.5),at(77.3,3.5),at(84,3.5)]
  const ss=[...shoreView.slice(0,-1),at(31,54.2),at(37.48,54.2),at(53.9,54.2),at(61,54.2)]
  for(const route of [nn,ss])for(const hz of rates)for(const fast of [false,true]){
    const {to}=walker(arr,hz,fast)
    for(const p of [...route.slice(1),...route.slice(0,-1).reverse()])to(p,'continuous coast walk')
  }
})

test('Lakawi: the sea still passes under the separate raised boardwalks',()=>{
  for(const [x,z] of [[77.1,3.5],[51.0,54.2]]){
    const p=at(x,z)
    assert.ok(ground(p)<-1)
    for(const fps of rates)for(const fast of [false,true]){
      const s=createExplorer(map)
      placeExplorer(s,p.x,p.z,0)
      assert.ok(!s.grounded&&!s.flying)
      near(s.y,.65,'native sea under deck')
      s.yaw=Math.PI
      for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
      near(s.z-p.z,fast?4.5:2.8,'native swim speed under deck')
      near(s.y,.65,'not lifted to board level')
    }
  }
})

test('Lakawi: the pitched roofs support valid survey landings and do not exist on the other island',()=>{
  for(const {roof} of site.buildings){
    const ridge=exteriorLakawiRoofHeight(roof,roof.x,roof.z)!
    for(const p of [roof,{x:roof.x+.24*roof.w,z:roof.z+.24*roof.d}]){
      const h=exteriorLakawiRoofHeight(roof,p.x,p.z)!
      if(p!==roof)assert.ok(h<ridge-.035)
      const s=createExplorer(map)
      placeExplorer(s,p.x,p.z,42)
      stepExplorer(s,{toggleFlight:true},1/30)
      for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
      assert.ok(s.grounded&&!s.flying)
      near(s.y-eye,h,'land on the selected roof support')
      assert.equal(walkBuilding(createExplorer('br'),p.x,p.z,eye,.45),undefined)
    }
  }
})
