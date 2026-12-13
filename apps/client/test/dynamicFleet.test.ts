import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {createGame,makeDelta,neutral,NETWORK_HZ,type Car,type ServerPacket} from '@rift/game'
import {LocalFrames} from '../src/frames.js'
import {Network} from '../src/network.js'
import {Rides} from '../src/scene/rides.js'
import type {Models} from '../src/scene/pilot.js'

const fixture=()=>createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:33},
  [{id:'viewer',name:'Viewer',team:0}])
const vehicle=(id:string,x:number):Car=>({kind:'rover',id,x,y:0,z:0,speed:0,hp:100,yaw:0,flip:0,pitch:0,roll:0})

test('local frames interpolate by ID across a removal and a new deployment',()=>{
  const s=fixture(),frames=new LocalFrames()
  s.cars=[vehicle('a',-20),vehicle('b',10)]
  frames.capture(s)
  s.time+=1/NETWORK_HZ
  s.cars=[vehicle('b',12),vehicle('c',-40)]
  const sampled=frames.sample(s,.5/NETWORK_HZ,'viewer')
  assert.deepEqual(sampled.cars.map(c=>[c.id,c.x]),[['b',11],['c',-40]])
  assert.equal(s.cars[0].x,12)
})

test('late join and resumed snapshots reconcile changed order without crossing identities',t=>{
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const state=fixture(),net=new Network()
  net.id='viewer'
  net.connected=true
  const receive=(packet:ServerPacket)=>(net as unknown as {receive:(msg:ServerPacket)=>void}).receive(
    JSON.parse(JSON.stringify(packet)))
  const full=()=>receive({type:'state',state,ack:0,ping:10})
  const deliver=(time:number,cars:Car[])=>{
    now=1000+time*1000
    Object.assign(state,{time,cars})
    receive({type:'delta',delta:makeDelta(net.state!,state),ack:0,ping:10})
  }
  const view=()=>net.sample(0,now,neutral())!.cars
  state.cars=[vehicle('a',-20),vehicle('b',100)]
  full()
  assert.deepEqual(view(),state.cars)
  deliver(.10,[vehicle('b',102),vehicle('a',-18)])
  deliver(.14,[vehicle('a',-16),vehicle('b',104),vehicle('c',23)])
  const [a,b,c]=view()
  assert.ok(Math.abs(a.x+19.2)<1e-6)
  assert.ok(Math.abs(b.x-100.8)<1e-6)
  assert.equal(c.x,23)
  deliver(.16,[vehicle('c',23),vehicle('b',106)])
  assert.deepEqual(view().map(v=>v.id),['c','b'])
  receive({type:'hello',id:'viewer',resumed:true,token:'local'})
  now+=450
  state.time+=.45
  state.cars=[vehicle('d',-6)]
  full()
  assert.deepEqual(view(),state.cars)
  deliver(.66,[])
  assert.deepEqual(view(),[])
})

test('Three scene detaches vanished models, including one-for-one replacements',t=>{
  // No GPU: use real groups and geometry with an inert texture paint surface.
  const ctx={fillRect(){},strokeRect(){},fillText(){},putImageData(){},
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData:()=>({data:[]})}
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>ctx})}})
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'document',previous)
    else Reflect.deleteProperty(globalThis,'document')})
  const s=fixture(),scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const rides=new Rides(scene,{} as Models)
  const update=(cars:Car[])=>{
    s.time+=1/NETWORK_HZ
    s.cars=cars
    rides.update(s,camera,1/NETWORK_HZ,'viewer',false)
    assert.equal(scene.children.length,cars.length)
  }
  update([vehicle('a',0),vehicle('b',5)])
  const [gone,retained]=scene.children
  let disposed=0
  gone.traverse(o=>{if(o instanceof T.Mesh&&o.geometry instanceof T.PlaneGeometry){
    for(const resource of [o.material,o.material.map,o.geometry])resource.addEventListener('dispose',()=>disposed++)
  }})
  update([vehicle('b',6),vehicle('a',1)])
  assert.equal(retained.position.x,6)
  update([vehicle('b',7),vehicle('c',-4)])
  assert.equal(gone.parent,null)
  assert.equal(disposed,3)
  assert.equal(retained.parent,scene)
  for(let n=0;n<20;n++)update([vehicle('new'+n,n)])
  assert.equal(retained.parent,null)
  update([])
})
