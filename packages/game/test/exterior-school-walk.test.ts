import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorSchool,exteriorSchoolArrival} from '../src/exteriorSchool.js'
import {walkBuilding} from '../src/exteriorWalk.js'

const {centre,base,upper,gym,floors,waypoints}=exteriorSchool(),eye=1.65
const ground=(x:number,z:number)=>exteriorHeight('br',centre.x+x,centre.z+z)
const near=(a:number,b:number,why:string)=>assert.ok(Math.abs(a-b)<.002,why+': '+a+' vs '+b)

function walk(x:number,z:number,fps:number,fast:boolean){
  const s=createExplorer('br'),speed=fast?7.5:4.5
  placeExplorer(s,centre.x+x,centre.z+z,0)
  assert.ok(s.grounded&&!s.flying)
  const to=(x:number,z:number,feet:number,straight=false)=>{
    const dx=centre.x+x-s.x,dz=centre.z+z-s.z
    if(!straight)s.yaw=Math.atan2(dx,-dz)
    const time=Math.hypot(dx,dz)/speed
    for(let i=0;i<time*fps-1e-8;i++){
      const prev=s.y
      stepExplorer(s,{forward:1,fast},Math.min(1/fps,time-i/fps))
      assert.ok(s.grounded&&!s.flying&&Math.abs(s.y-prev)<.45,
        'lost school footing at '+[s.x-centre.x,s.z-centre.z,s.y-eye])
    }
    near(s.x-centre.x,x,'reached x');near(s.z-centre.z,z,'reached z');near(s.y-eye,feet,'feet at '+[x,z])
  }
  return {s,to}
}

test('School: enter the teaching block, cross both stairwells and the gym link, then return through the south doors',()=>{
  const points=waypoints.map(p=>[p.x-centre.x,p.z-centre.z] as const)
  const arrival=exteriorSchoolArrival()
  const expected=[undefined,base,base,upper,upper,upper,upper,base,base,base,gym.level,undefined,undefined,base]
  assert.equal(points.length,expected.length)
  for(const fps of [15,30,60,90,120])for(const fast of [false,true]){
    const {s,to}=walk(...points[0],fps,fast);s.yaw=arrival.yaw
    points.slice(1).forEach(([x,z],i)=>to(x,z,expected[i+1]??ground(x,z),i===0))
    to(...points[0],ground(...points[0]))
    const [lastX,lastZ]=points.at(-1)!
    to(lastX,lastZ,base)
    for(let i=points.length-2;i>=0;i--){
      const [x,z]=points[i]
      to(x,z,expected[i]??ground(x,z))
    }
  }
})

test('School: the same survey coordinates on Sanhok never see the Erangel building shell',()=>{
  const p={x:centre.x-28,z:centre.z-9}
  for(const map of ['br','sanhok'] as const){
    const s=createExplorer(map)
    placeExplorer(s,p.x,p.z,0)
    const space=walkBuilding(s,p.x,p.z,eye,.45)
    if(map==='br'){
      assert.ok(space)
      near(space.floor,base+eye,'classroom floor support')
    }else assert.equal(space,undefined)
  }
})

test('School: the separate west school and north/south gym entrances both open at ground level',()=>{
  for(const fps of [15,30,60,90])for(const fast of [false,true]){
    const west=walk(-46,3,fps,fast)
    west.to(-34,3,base);west.to(-46,3,ground(-46,3))
    const hall=walk(31.6,-13,fps,fast)
    hall.to(31.6,-5,gym.level);hall.to(29,-5,gym.level);hall.to(29,19.4,ground(29,19.4))
    hall.to(29,-5,gym.level);hall.to(31.6,-5,gym.level);hall.to(31.6,-13,ground(31.6,-13))
  }
})

test('School: fly down to the classroom roof and gym roof, but through the opening to the lower corridor',()=>{
  const s=createExplorer('br')
  for(const [x,z,opening] of [[-22,-7,false],[28,4,false],[-9,0,true]] as const){
    placeExplorer(s,centre.x+x,centre.z+z,50)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
    const caps=floors.filter(b=>b.kind==='roof'&&Math.abs(b.x-s.x)<b.w*.5&&Math.abs(b.z-s.z)<b.d*.5)
    assert.ok(s.grounded&&!s.flying)
    assert.equal(caps.length===0,opening)
    near(s.y-eye,opening?base:Math.max(...caps.map(b=>b.y+b.h/2)),'flight landing at '+[x,z])
  }
})
