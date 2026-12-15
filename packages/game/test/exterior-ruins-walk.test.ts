import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorRuins,exteriorRuinsArrival} from '../src/exteriorRuins.js'

const {centre,base,upper,floors}=exteriorRuins()
const eye=1.65
const ground=(x:number,z:number)=>exteriorHeight('sanhok',centre.x+x,centre.z+z)
const near=(actual:number,wanted:number,why:string)=>
  assert.ok(Math.abs(actual-wanted)<.002,why+': '+actual+' vs '+wanted)

function walk(x:number,z:number,fps:number,fast:boolean){
  const s=createExplorer('sanhok'),speed=fast?7.5:4.5
  placeExplorer(s,centre.x+x,centre.z+z,0)
  near(s.y-eye,ground(x,z),'first placed on bare terrain')
  const to=(x:number,z:number,feet:number,straight=false)=>{
    const dx=centre.x+x-s.x,dz=centre.z+z-s.z
    if(!straight)s.yaw=Math.atan2(dx,-dz)
    const time=Math.hypot(dx,dz)/speed
    for(let i=0;i<time*fps-1e-8;i++){
      const prev=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,time-i/fps))
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-prev)<.45,'lost footing at '+[s.x-centre.x,s.z-centre.z,s.y-eye])
    }
    const why=[x,z,feet,fps,fast].join('/')
    near(s.x-centre.x,x,why+' x');near(s.z-centre.z,z,why+' z');near(s.y-eye,feet,why+' feet')
  }
  return {s,to}
}

type Point=[number,number,number]
test('Ruins: three outdoor approaches and the lower and upper circuits link in both directions',()=>{
  const upperSouth:Point[]=[[-34,0,ground(-34,0)],[-13,0,base],[-13,-13,upper],[-16,-13,upper],
    [-16,11,upper],[0,11,upper],[10,11,upper],[10,13,upper],[13,13,upper],[13,0,base],[0,0,base],[0,-27,ground(0,-27)]]
  const upperNorth:Point[]=[[0,-27,ground(0,-27)],[0,0,base],[13,0,base],[13,13,upper],
    [16,13,upper],[16,-11,upper],[-10,-11,upper],[-10,-13,upper],[-13,-13,upper],
    [-13,0,base],[-20.6,0,base],[-20.6,-16,base],[0,-16,base],[0,-27,ground(0,-27)]]
  const outer:Point[]=[[31,-4,ground(31,-4)],[20.6,-4,base],[20.6,16,base],[-20.6,16,base],
    [-20.6,-16,base],[20.6,-16,base],[20.6,0,base],[0,0,base],[-34,0,ground(-34,0)]]
  for(const fps of [15,30,60,90,120])for(const fast of [false,true]){
    for(const path of [upperSouth,upperNorth,outer])for(const route of [path,path.slice().reverse()]){
      const {to}=walk(route[0][0],route[0][1],fps,fast)
      for(const p of route.slice(1))to(...p)
    }
  }
})

test('Ruins: arrival faces the open arch and the raised wall stops a sprint below the cloister',()=>{
  const arrival=exteriorRuinsArrival()
  const {s,to}=walk(arrival.x-centre.x,arrival.z-centre.z,15,true)
  s.yaw=arrival.yaw
  to(-13,0,base,true);to(-16,0,base);to(-16,-12,base)
  s.yaw=-Math.PI/2
  for(let i=0;i<12;i++)stepExplorer(s,{forward:1,fast:true},1/15)
  const x=s.x-centre.x
  assert.ok(x>=-17.69&&x< -17.56,'solid western wall at '+x)
  near(s.y-eye,base,'do not lift to upper gallery below the gallery')
  to(-16,-12,base);to(-16,0,base);to(-34,0,ground(-34,0))
})

test('Ruins: falling reaches the upper walk and surviving canopies, but central and broken bays are open',()=>{
  const s=createExplorer('sanhok')
  const centres=floors.filter(b=>b.kind==='roof').map(b=>({x:b.x,z:b.z,feet:b.y+b.h/2}))
  assert.equal(centres.length,3)
  for(const {x,z,feet} of [...centres,{...centre,feet:base},
    {x:centre.x,z:centre.z+11,feet:upper},{x:centre.x-16,z:centre.z-4,feet:upper},
    {x:centre.x-13,z:centre.z-7.5,feet:(base+upper)/2}]){
    placeExplorer(s,x,z,45)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
    assert.ok(s.grounded&&!s.flying)
    near(s.y-eye,feet,'landing at '+[x-centre.x,z-centre.z])
  }
})
