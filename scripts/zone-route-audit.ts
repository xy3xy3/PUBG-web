// node --import tsx scripts/zone-route-audit.ts
// Static cross-module regression check, not a pathfinding or movement benchmark.
// One-metre cells, edge midpoint samples, closed doors, stock vehicles and dry
// ground (including bridge decks). No swimming, jumping, or destructible paths.
import assert from 'node:assert/strict'
import {BLUE_ZONE_CLOSE_TIME,createGame,ground,NETWORK_HZ,roadHeight,step,world,zonePlan} from '@rift/game'
import {clear} from '../packages/game/src/collision.js'

const game=createGame({mode:'br',seed:42,bots:false,difficulty:'normal',teamSize:1},[])
const radius=world('br').radius
const width=2*radius+1
const index=(x:number,z:number)=>(z+radius)*width+x+radius
const height=(x:number,z:number)=>roadHeight('br',x,z)
const open=(x:number,z:number,y:number)=>y>.1&&clear(game,x,y,z,1.82)
function linked(x:number,z:number,y:number,u:number,v:number,h:number){
  const a=(x+u)/2,b=(z+v)/2,m=height(a,b)
  return Math.abs(m-y)<.48&&Math.abs(m-h)<.48&&open(a,b,m)
}

// Flood the central road's connected component once, not once per seed.
const heights=new Float64Array(width*width).fill(NaN)
for(let z=-radius;z<=radius;z++)for(let x=-radius;x<=radius;x++){
  const y=height(x,z)
  if(open(x,z,y))heights[index(x,z)]=y
}
const seen=new Uint8Array(heights.length)
const queue=new Int32Array(heights.length)
const start=index(0,0)
assert.ok(Number.isFinite(heights[start]),'Central road is blocked')
queue[0]=start
seen[start]=1
let count=1
const edges=[[1,0],[-1,0],[0,1],[0,-1]]
for(let head=0;head<count;head++){
  const i=queue[head],x=i%width-radius,z=Math.floor(i/width)-radius
  for(const [dx,dz] of edges){
    const u=x+dx,v=z+dz,j=index(u,v)
    if(Math.abs(u)>radius||Math.abs(v)>radius||seen[j]||!Number.isFinite(heights[j]))continue
    if(!linked(x,z,heights[i],u,v,heights[j]))continue
    queue[count++]=j
    seen[j]=1
  }
}

const samples=4096,dt=1/NETWORK_HZ
let drops=0
for(let k=0;k<samples;k++){
  // Dense low seeds and a multiplicative spread across the uint32 domain.
  const seed=k<samples/2?k:Math.imul(k,0x9e3779b1)>>>0
  const {x,z}=zonePlan(seed,BLUE_ZONE_CLOSE_TIME).current
  const y=height(x,z),u=Math.round(x),v=Math.round(z),j=index(u,v)
  assert.ok(open(x,z,y)&&seen[j]&&linked(x,z,y,u,v,heights[j]),
    'No sampled ground route to final center '+JSON.stringify({seed,x,z}))

  // Exercise the real trigger without simulating an entire round per seed.
  game.config.seed=seed
  for(const mark of [60,135,200]){
    game.phase='playing'
    game.time=mark-dt
    game.loot=[]
    game.events=[]
    step(game,{},dt)
    const crate=game.loot.find(l=>l.container==='drop'+mark)
    assert.ok(crate,'Missing drop '+JSON.stringify({seed,mark}))
    const h=ground('br',crate.x,crate.z)
    assert.ok(h>=1&&clear(game,crate.x,h,crate.z,100-h,.85)&&
      Math.hypot(game.zone.x-crate.x,game.zone.z-crate.z)<game.zone.radius,
      'Unsafe drop column '+JSON.stringify({seed,mark,x:crate.x,z:crate.z}))
    drops++
  }
}
console.log(JSON.stringify({reachableCells:count,reachableFinalCenters:samples,checkedDrops:drops}))
