import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer,type ExplorerState} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorAnchors} from '../src/exteriorAnchors.js'
import {exteriorParadiseArrival,exteriorParadiseCourt,exteriorParadiseLayout,exteriorParadiseParts,
  exteriorParadiseRoofHeight,exteriorParadiseRoofShape} from '../src/exteriorParadise.js'

type Point=Readonly<{x:number;z:number}>
const eye=1.65,layout=exteriorParadiseLayout(),arrival=exteriorParadiseArrival()
const parts=exteriorParadiseParts(),court=exteriorParadiseCourt()
const at=(x:number,z:number)=>({x:layout.centre.x+x,z:layout.centre.z+z})
const ground=(p:Point)=>exteriorHeight('sanhok',p.x,p.z)
const near=(a:number,b:number,tol=.002)=>assert.ok(Math.abs(a-b)<tol,a+' expected '+b)
const locate=(p:Point)=>(p.x-layout.centre.x).toFixed(3)+','+(p.z-layout.centre.z).toFixed(3)
const part=(id:string)=>parts.find(p=>p.id===id)!
const routeRates=[15,30,60,120]

// Each route only places once before using real walker input.
// Stepping always has the same budget as a player walking or jogging.
function atGround({x,z}:Point){
  const s=createExplorer('sanhok')
  placeExplorer(s,x,z,0)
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
  assert.ok(go(s,target,hz,fast),'blocked approaching '+locate(target)+' from '+locate(s))
  assert.ok(s.grounded&&!s.flying)
  if(level!==undefined)near(s.y-eye,level)
}
function drop(s:ExplorerState,hz:number){
  stepExplorer(s,{toggleFlight:true},1/hz)
  for(let i=0;i<hz*7&&!s.grounded;i++)stepExplorer(s,{},1/hz)
  assert.ok(s.grounded&&!s.flying)
}

test('Paradise: unchanged map pin, walk straight in from the north gate, then round the dry court',()=>{
  const pin=exteriorAnchors('sanhok').find(a=>a.name==='Paradise Resort')!
  assert.deepEqual(layout.centre,{x:pin.east,z:pin.south})
  const hall=part('north-processional-hall'),north=hall.doors[0],south=hall.doors[1]
  for(const hz of routeRates)for(const fast of [false,true]){
    const s=atGround(arrival),speed=fast?7.5:4.5
    s.yaw=arrival.yaw
    // Stock W without correcting yaw reaches well inside the broad north hall.
    const ticks=Math.ceil(54.5*hz/speed)
    for(let i=0;i<ticks;i++)stepExplorer(s,{forward:1,fast},1/hz)
    assert.ok(s.z>north.inside.z+2&&s.z<south.inside.z-5,'north view misses the open threshold')
    near(s.y-eye,hall.base)
    follow(s,south.inside,hz,fast,hall.base)
    follow(s,south.entry,hz,fast)
    for(const reverse of [false,true]){
      const chain=reverse?[...layout.paths.court].reverse():layout.paths.court
      for(const p of chain)follow(s,p,hz,fast)
    }
    follow(s,south.entry,hz,fast)
    follow(s,south.inside,hz,fast,hall.base)
    follow(s,north.inside,hz,fast,hall.base)
    follow(s,north.entry,hz,fast)
    follow(s,arrival,hz,fast)
  }
})

test('Paradise: each authored doorway supports its real interior floor with lateral tolerance',()=>{
  for(const building of parts)for(const door of building.doors){
    const dx=door.inside.x-door.entry.x,dz=door.inside.z-door.entry.z,L=Math.hypot(dx,dz)
    for(const offset of [0,-.42,.42])for(const hz of [15,60,120])for(const fast of [false,true]){
      const p={x:door.entry.x+offset*dz/L,z:door.entry.z-offset*dx/L}
      const q={x:door.inside.x+offset*dz/L,z:door.inside.z-offset*dx/L}
      const s=atGround(p)
      assert.ok(go(s,q,hz,fast),building.id+' '+door.side+' entry at '+locate(s))
      assert.ok(s.grounded);near(s.y-eye,building.base)
      assert.ok(go(s,p,hz,fast),building.id+' '+door.side+' exit at '+locate(s))
    }
  }
})

test('Paradise: opposite stairs reach the true upper gallery together in both directions',()=>{
  const west=part('west-long-gallery'),gallery=west.gallery!
  const n=west.doors[0],s=west.doors[1]
  const [a,b]=gallery.stairs
  assert.equal(a.up,'z');assert.equal(b.up,'-z')
  const lowA={x:a.x,z:a.z-a.d*.5-1.05},lowB={x:b.x,z:b.z+b.d*.5+1.06}
  const highA=gallery.landings[0],highB=gallery.landings[1]
  const cross={x:highB.x,z:highA.z}
  const chain:[Point,number?][]=[[n.entry],[n.inside,west.base],[lowA,west.base],
    [highA,gallery.y],[cross,gallery.y],[highB,gallery.y],[lowB,west.base],
    [s.inside,west.base],[s.entry]]
  for(const hz of routeRates)for(const fast of [false,true])for(const rev of [false,true]){
    const path=rev?[...chain].reverse():chain,s=atGround(path[0][0])
    for(const [p,y] of path)follow(s,p,hz,fast,y)
  }
  // The opening has a real guard. Walking across the adjacent corridor is
  // fine; approaching the capped stair cut from the side cannot fall in.
  const state=atGround(n.entry)
  for(const [p,y] of chain.slice(0,4))follow(state,p,60,false,y)
  const railSide={x:a.x-a.w*.5-1.28,z:a.z+.8}
  follow(state,{x:railSide.x,z:highA.z},60,false,gallery.y)
  follow(state,railSide,60,false,gallery.y)
  assert.ok(!go(state,{x:a.x,z:railSide.z},60,true))
  assert.ok(state.x<a.x-a.w*.5)
  near(state.y-eye,gallery.y)
  follow(state,railSide,60,false,gallery.y)
})

test('Paradise: the low side of a closed plateau and all four basin edges block and release',()=>{
  const lower=at(-7.0,-84.2),north=part('north-processional-hall')
  for(const hz of routeRates){
    const state=atGround(lower)
    assert.ok(!go(state,at(-7,-35.4),hz,true),'entered the sealed north hall undercroft')
    assert.ok(state.z<north.roof.z-north.roof.d*.5+.01)
    follow(state,lower,hz,true)
    near(state.y-eye,ground(state))
  }
  const {basin}=court
  assert.ok(basin.bed<basin.water&&basin.water<basin.crest)
  assert.equal(basin.rims.length,4)
  for(const [i,wall] of basin.rims.entries()){
    near(wall.y+wall.h*.5,basin.crest)
    const p={x:wall.x+(i===2?-1.22:i===3?1.22:0),z:wall.z+(i===0?-1.22:i===1?1.22:0)}
    for(const hz of [15,60,120]){
      const s=atGround(p)
      assert.ok(!go(s,layout.courtyard.centre,hz,true))
      assert.ok(s.grounded&&s.y-eye<basin.crest)
      follow(s,p,hz,false)
      near(s.y-eye,ground(s))
    }
  }
})

test('Paradise: stable roof support uses the shared exact caps and the uncovered court stays native',()=>{
  assert.ok(parts.some(a=>exteriorParadiseRoofShape(a.roof).h===0))
  assert.ok(parts.some(a=>exteriorParadiseRoofShape(a.roof).h>4))
  const s=createExplorer('sanhok')
  for(const {roof} of parts)for(const [u,v] of [[0,0],[.22,0],[-.22,0],[0,.22],[0,-.22]]){
    const x=roof.x+roof.w*u,z=roof.z+roof.d*v
    placeExplorer(s,x,z,36)
    drop(s,30)
    near(s.y-eye,exteriorParadiseRoofHeight(roof,x,z))
  }
  const y=layout.paths.court[1]
  placeExplorer(s,y.x,y.z,36)
  drop(s,60)
  near(s.y-eye,ground(y))
})

test('Paradise: recover from inside a low pitched cap and descend beyond the true eave',()=>{
  const {roof}=part('west-long-gallery'),s=createExplorer('sanhok')
  const p={x:roof.x,z:roof.z+6}
  const eave=roof.y+roof.h/2
  placeExplorer(s,p.x,p.z,eave+eye+.58-ground(p))
  stepExplorer(s,{toggleFlight:true},1/30)
  near(s.y-eye,exteriorParadiseRoofHeight(roof,s.x,s.z))
  s.yaw=-Math.PI*.5
  for(let i=0;i<Math.ceil((roof.w*.5+1.35)/.5);i++){
    stepExplorer(s,{forward:1,fast:true},1/15)
    if(s.x>roof.x-roof.w*.5){
      assert.ok(s.grounded)
      near(s.y-eye,exteriorParadiseRoofHeight(roof,s.x,s.z))
    }
  }
  assert.ok(!s.grounded&&s.vy<0)
  for(let i=0;i<80&&!s.grounded;i++)stepExplorer(s,{},1/30)
  assert.ok(s.grounded)
  near(s.y-eye,ground(s))
})
