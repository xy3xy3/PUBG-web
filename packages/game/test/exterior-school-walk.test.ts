import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer,type ExplorerState} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorAnchors} from '../src/exteriorAnchors.js'
import {exteriorSchool,exteriorSchoolArrival,exteriorSchoolEastArrival,exteriorSchoolLayout,
  exteriorSchoolParts} from '../src/exteriorSchool.js'
import {walkBuilding} from '../src/exteriorWalk.js'

type Point=Readonly<{x:number;z:number}>
const eye=1.65,layout=exteriorSchoolLayout(),parts=exteriorSchoolParts(),main=parts[0]
const annex=exteriorSchool().annex,basin=annex.basin!
const at=(x:number,z:number)=>({x:layout.centre.x+x,z:layout.centre.z+z})
const ground=(p:Point)=>exteriorHeight('br',p.x,p.z)
const near=(a:number,b:number,tol=.002)=>assert.ok(Math.abs(a-b)<tol,a+' expected '+b)
const locate=(p:Point)=>[p.x-layout.centre.x,p.z-layout.centre.z].map(n=>n.toFixed(3)).join(',')
const rates=[15,30,60,90,120]
function onGround({x,z}:Point){
  const s=createExplorer('br')
  placeExplorer(s,x,z,0)
  assert.ok(s.grounded&&!s.flying)
  return s
}
function go(s:ExplorerState,target:Point,hz:number,fast:boolean){
  const speed=fast?7.5:4.5
  let n=Math.ceil((Math.hypot(s.x-target.x,s.z-target.z)+8)*hz/speed)
  for(;n>0;n--){
    const dx=target.x-s.x,dz=target.z-s.z,d=Math.hypot(dx,dz)
    if(d<.065)return true
    s.yaw=Math.atan2(dx,-dz)
    stepExplorer(s,{forward:Math.min(1,d*hz/speed),fast},1/hz)
  }
  return false
}
function follow(s:ExplorerState,target:Point,hz:number,fast:boolean,level?:number){
  assert.ok(go(s,target,hz,fast),'blocked at '+locate(s)+' toward '+locate(target))
  assert.ok(s.grounded&&!s.flying)
  if(level!==undefined)near(s.y-eye,level)
}
function drop(s:ExplorerState,hz:number){
  stepExplorer(s,{toggleFlight:true},1/hz)
  for(let i=0;i<hz*7&&!s.grounded;i++)stepExplorer(s,{},1/hz)
  assert.ok(s.grounded&&!s.flying)
}

test('School: keep the original Erangel pin and admit the north walk through the actual door',()=>{
  const pin=exteriorAnchors('br').find(a=>a.name==='School')!
  assert.deepEqual(layout.centre,{x:pin.east,z:pin.south})
  for(const hz of rates)for(const fast of [false,true]){
    const arrival=exteriorSchoolArrival(),s=onGround(arrival),speed=fast?7.5:4.5
    s.yaw=arrival.yaw
    for(let i=0;i<Math.ceil(28.8*hz/speed);i++)stepExplorer(s,{forward:1,fast},1/hz)
    assert.ok(s.z>main.doors[0].inside.z+.8,'straight walk missed the campus gate')
    near(s.y-eye,main.base)
    const [north,south]=main.doors
    follow(s,south.inside,hz,fast,main.base)
    follow(s,south.entry,hz,fast)
    follow(s,south.inside,hz,fast,main.base)
    follow(s,north.inside,hz,fast,main.base)
    follow(s,north.entry,hz,fast)
    follow(s,arrival,hz,fast)
    near(s.y-eye,ground(s))
  }
  const p=main.doors[0].inside
  const other=createExplorer('sanhok')
  placeExplorer(other,p.x,p.z,0)
  assert.equal(walkBuilding(other,p.x,p.z,eye,.45),undefined)
  near(walkBuilding(onGround(p),p.x,p.z,eye,.45)!.floor,main.base+eye)
})

test('School: the north canopy supports landings without blocking the ramp beneath it',()=>{
  const c=main.entryCanopy!,door=main.doors[0]
  assert.equal(parts.filter(p=>p.entryCanopy).length,1)
  assert.equal(door.side,'north')
  near(c.x,door.inside.x)
  near(c.z+c.d/2,main.roof.z-main.roof.d/2)
  assert.ok(c.w>door.width&&c.d>2&&c.y-c.h/2>main.base+2.71)
  for(const hz of rates){
    const s=onGround(door.entry)
    follow(s,c,hz,true)
    assert.ok(s.y-eye<=main.base+.002)
    follow(s,door.inside,hz,true,main.base)
    follow(s,door.entry,hz,false)
    placeExplorer(s,c.x,c.z,38);drop(s,hz)
    near(s.y-eye,c.y+c.h/2)
  }
})

test('School: all actual teaching, empty annex, and apartment doors admit offset return walks',()=>{
  assert.equal(parts.filter(p=>p.group==='apartments').length,6)
  for(const part of parts)for(const door of part.doors){
    const dx=door.inside.x-door.entry.x,dz=door.inside.z-door.entry.z,L=Math.hypot(dx,dz)
    for(const offset of [0,-.42,.42])for(const hz of [15,60,120])for(const fast of [false,true]){
      const p={x:door.entry.x+offset*dz/L,z:door.entry.z-offset*dx/L}
      const q={x:door.inside.x+offset*dz/L,z:door.inside.z-offset*dx/L}
      const s=onGround(p)
      assert.ok(go(s,q,hz,fast),part.id+' '+door.side+' entry at '+locate(s))
      assert.ok(s.grounded);near(s.y-eye,part.base)
      assert.ok(go(s,p,hz,fast),part.id+' '+door.side+' exit at '+locate(s))
    }
  }
})

test('School: opposite stair flights join a real upper gallery without cutting across its wells',()=>{
  const [north,south]=main.doors,g=main.gallery!,upper=g.y,[a,b]=g.stairs
  assert.equal(a.up,'z');assert.equal(b.up,'-z')
  const first=g.landings[0],second=g.landings[1],walkwayX=(first.x+second.x)*.5,walkwayZ=second.z-1.55
  const chain:[Point,number?][]=[[north.entry],[north.inside,main.base],
    [{x:a.x,z:a.z-a.d*.5-1.19},main.base],[first,upper],
    [{x:walkwayX,z:first.z},upper],[{x:walkwayX,z:walkwayZ},upper],[{x:second.x,z:walkwayZ},upper],
    [second,upper],[{x:b.x,z:b.z+b.d*.5+1.17},main.base],[south.inside,main.base],[south.entry]]
  for(const hz of rates)for(const fast of [false,true])for(const reverse of [false,true]){
    const p=reverse?[...chain].reverse():chain,s=onGround(p[0][0])
    for(const [target,floor] of p)follow(s,target,hz,fast,floor)
  }
  const s=onGround(north.entry)
  for(const [p,y] of chain.slice(0,4))follow(s,p,60,false,y)
  const fence={x:a.x-a.w*.5-1.33,z:a.z+.43}
  follow(s,{x:fence.x,z:first.z},60,false,upper)
  follow(s,fence,60,false,upper)
  assert.ok(!go(s,{x:a.x,z:fence.z},60,true),'walked through a real stair rail')
  near(s.y-eye,upper)
  follow(s,fence,60,false,upper)
})

test('School: the separate annex has a genuinely drained lower floor and two real deck flights',()=>{
  const [north,south]=annex.doors
  assert.ok(basin.deck-basin.bed>1.3)
  assert.equal(basin.steps.length,2)
  assert.ok(!('water' in basin))
  const chain:[Point,number?][]=[[north.entry],[north.inside,basin.deck],[basin.entries[0],basin.deck],
    [basin.landings[0],basin.bed],[basin.landings[1],basin.bed],[basin.entries[1],basin.deck],
    [south.inside,basin.deck],[south.entry]]
  for(const hz of rates)for(const fast of [false,true])for(const reverse of [false,true]){
    const q=reverse?[...chain].reverse():chain,p=onGround(q[0][0])
    for(const [target,y] of q)follow(p,target,hz,fast,y)
  }
  const [a,b,c]=basin.interior,out={x:b.x+1.24,z:(b.z+c.z)*.5},inner={x:b.x-1.45,z:out.z}
  const s=onGround(north.entry)
  follow(s,north.inside,60,false,basin.deck)
  follow(s,{x:out.x,z:north.inside.z},60,false,basin.deck)
  follow(s,out,60,false,basin.deck)
  assert.ok(!go(s,inner,60,true))
  near(s.y-eye,basin.deck)
  follow(s,out,60,false,basin.deck)
  assert.ok(a.x<b.x)
})

test('School: both outer areas connect on native terrain and preserve their dry loops',()=>{
  const east=exteriorSchoolEastArrival()
  near(east.x,layout.paths.eastNorth.at(-1)!.x)
  near(east.z,layout.paths.eastNorth.at(-1)!.z)
  for(const p of Object.values(layout.paths))
    for(const hz of [15,60,120])for(const fast of [false,true])for(const reverse of [false,true]){
      const q=reverse?[...p].reverse():p,s=onGround(q[0])
      for(const target of q)follow(s,target,hz,fast)
      near(s.y-eye,ground(s))
    }
})

test('School: all roof slabs including the lower setback support flight landing; the yards remain native',()=>{
  const s=createExplorer('br')
  assert.equal(main.roofPieces.length,4)
  assert.ok(new Set(main.roofPieces.map(p=>p.y+p.h*.5)).size>1)
  for(const {roofPieces} of parts)for(const b of roofPieces)
    for(const [u,v] of [[0,0],[.25,0],[-.25,0],[0,.25],[0,-.25]]){
      placeExplorer(s,b.x+b.w*u,b.z+b.d*v,38);drop(s,30)
      near(s.y-eye,b.y+b.h*.5)
    }
  const slab=main.roofPieces.at(-1)!,top=slab.y+slab.h*.5
  placeExplorer(s,slab.x,slab.z,top+eye-slab.h*.5-ground(slab))
  stepExplorer(s,{toggleFlight:true},1/60)
  near(s.y-eye,top)
  for(const p of [layout.arrival,layout.eastArrival]){
    placeExplorer(s,p.x,p.z,38);drop(s,60);near(s.y-eye,ground(p))
  }
})

test('School: the spectator rows are solid, step by step, while the side hall stays passable',()=>{
  const p=parts.find(p=>p.id==='west-teaching-wing')!
  const rows=p.spectatorTreads!
  assert.equal(rows.length,3)
  for(const hz of rates)for(const fast of [false,true]){
    const start=at(-99.1,-57),state=onGround(start)
    near(state.y-eye,p.base)
    for(let i=0;i<rows.length;i++)follow(state,rows[i],hz,fast,p.base+.16*(i+1))
    for(let i=rows.length-2;i>=0;i--)follow(state,rows[i],hz,fast,p.base+.16*(i+1))
    follow(state,start,hz,fast,p.base)
    follow(state,p.doors[2].inside,hz,fast,p.base)
    follow(state,p.doors[2].entry,hz,fast)
  }
})

test('School pool: one walkable upper gallery, protected window edge and clear lower deck',()=>{
  const q=annex.poolGallery!,top=q.deck.y+q.deck.h/2
  const north=annex.doors[0],mid=at(-101.16,-13.85),lower=at(-102.68,-15.30)
  assert.ok(q.deck.y-q.deck.h/2-basin.deck>2.3)
  for(const hz of rates)for(const fast of [false,true]){
    const s=onGround(north.entry)
    follow(s,north.inside,hz,fast,basin.deck)
    for(const p of [at(-101.16,-29.32),q.foot])follow(s,p,hz,fast,basin.deck)
    follow(s,q.landing,hz,fast,top)
    follow(s,mid,hz,fast,top)
    // The upper bank faces real high-window holes; neither side is an exit.
    assert.ok(!go(s,at(-98.8,-13.85),hz,fast),'window-side guard leaked')
    near(s.y-eye,top)
    follow(s,mid,hz,fast,top)
    assert.ok(!go(s,at(-102.98-1.8,-13.85),hz,fast),'pool-side guard leaked')
    near(s.y-eye,top)
    for(const [p,y] of [[mid,top],[q.landing,top],[q.foot,basin.deck],[at(-102.68,-28.95),basin.deck],[lower,basin.deck]] as const)
      follow(s,p,hz,fast,y)
    assert.ok(!go(s,at(-104.7,-15.30),hz,fast),'old lower pool guard leaked')
    near(s.y-eye,basin.deck)
    follow(s,lower,hz,fast,basin.deck)
    follow(s,at(-102.68,-29.32),hz,fast,basin.deck)
    follow(s,north.inside,hz,fast,basin.deck)
    follow(s,north.entry,hz,fast)
  }
})

test('School: roof service blocks are solid and the split guard leaves a path to the lower bay',()=>{
  const {blocks,rails}=main.rooftop!,top=main.roof.y+main.roof.h*.5,low=main.roofPieces.at(-1)!
  assert.equal(blocks.length,2);assert.equal(rails.length,2)
  for(const hz of [15,60,120])for(const fast of [false,true]){
    const s=createExplorer('br')
    for(const {body,cap} of blocks){
      near(body.y-body.h*.5,top)
      near(cap.y-cap.h*.5,body.y+body.h*.5)
      placeExplorer(s,cap.x,cap.z,38);drop(s,hz)
      near(s.y-eye,cap.y+cap.h*.5)
      placeExplorer(s,body.x,layout.centre.z-58,38);drop(s,hz)
      near(s.y-eye,top)
      assert.ok(!go(s,body,hz,fast),'walked through a rooftop block')
      assert.ok(s.z>body.z+body.d*.5)
      near(s.y-eye,top)
    }
    const start=at(-86,-71.6),gap=at(-63.35,-52)
    placeExplorer(s,start.x,start.z,38);drop(s,hz)
    for(const p of [at(-48,-71.6),at(-48,-58),at(-63.35,-58),gap])follow(s,p,hz,fast,top)
    for(const rail of rails){
      const approach={x:rail.x,z:gap.z}
      follow(s,approach,hz,fast,top)
      assert.ok(!go(s,{x:rail.x,z:low.z},hz,fast),'crossed a roof guard')
      assert.ok(s.z<rail.z)
      follow(s,approach,hz,fast,top)
      follow(s,gap,hz,fast,top)
    }
    follow(s,low,hz,fast,low.y+low.h*.5)
  }
})
