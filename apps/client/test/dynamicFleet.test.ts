import assert from 'node:assert/strict'
import test,{type TestContext} from 'node:test'
import * as T from 'three'
import {createGame,makeDelta,neutral,NETWORK_HZ,type Car,type ServerPacket} from '@rift/game'
import {LocalFrames} from '../src/frames.js'
import {Network} from '../src/network.js'
import {Rides} from '../src/scene/rides.js'
import {Models} from '../src/scene/pilot.js'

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

function inertSurface(t:TestContext){
  // No GPU: use real groups and geometry with an inert texture paint surface.
  const ctx={fillRect(){},strokeRect(){},fillText(){},putImageData(){},
    beginPath(){},moveTo(){},lineTo(){},stroke(){},
    createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData:()=>({data:[]})}
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>ctx})}})
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'document',previous)
    else Reflect.deleteProperty(globalThis,'document')})
}

test('Three scene detaches vanished models, including one-for-one replacements',t=>{
  inertSurface(t)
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

test('road detail swaps share wheel geometry, keep tyre state and avoid boundary chatter',t=>{
  inertSurface(t)
  const s=fixture(),scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const rides=new Rides(scene,{} as Models)
  const draw=(z:number)=>{
    camera.position.set(0,0,z)
    s.time+=1/NETWORK_HZ
    rides.update(s,camera,1/NETWORK_HZ,'viewer',false)
  }
  const dormant=new Set<T.BufferGeometry>()
  for(const kind of ['sedan','coupe','rover','buggy'] as const){
    const car:Car={...vehicle(kind,0),kind,tires:[0,80,80,80],missingTires:2}
    s.cars=[car]
    draw(10)
    const vehicleGroup=scene.children[0]
    const close=vehicleGroup.children[0]
    // Find the four independently sprung hubs, excluding the contact plane.
    const wheels=close.children.filter((o):o is T.Mesh=>o instanceof T.Mesh&&Math.abs(o.position.x)>.8)
    assert.equal(wheels.length,4,kind)
    const fine=wheels[0].geometry
    assert.ok(wheels.every(w=>w.geometry===fine))
    draw(23)
    assert.equal(wheels[0].geometry,fine)
    draw(30)
    const coarse=wheels[0].geometry
    dormant.add(coarse)
    assert.ok(coarse.index!.count<fine.index!.count*.25)
    assert.ok(wheels.every(w=>w.geometry===coarse))
    assert.equal(wheels[0].scale.y,.69)
    assert.ok(!wheels[1].visible&&wheels[2].visible)
    draw(23)
    assert.equal(wheels[0].geometry,coarse)
    draw(70)
    assert.ok(!close.visible)
    draw(19)
    assert.equal(wheels[0].geometry,fine)
    assert.ok(close.visible&&!wheels[1].visible)
    for(const g of [fine,coarse]){
      g.computeBoundingBox()
      assert.ok(g.boundingBox!.max.y<.45&&g.boundingBox!.max.y>.41)
      for(const k of ['position','normal','uv','color'])assert.ok(g.attributes[k].array.every(Number.isFinite))
    }
  }
  scene.traverse(o=>{
    if(o instanceof T.Mesh)assert.ok(!dormant.has(o.geometry))
  })
  assert.equal(dormant.size,4)
  rides.dispose(mesh=>dormant.delete(mesh.geometry))
  assert.equal(dormant.size,0)
  rides.dispose(()=>assert.fail('cache already emptied'))
})

test('a reused seat reflects its current occupant without rebuilding the rig',t=>{
  inertSurface(t)
  const s=fixture(),scene=new T.Scene(),camera=new T.PerspectiveCamera(),models=new Models()
  const rides=new Rides(scene,models)
  s.cars=[vehicle('test',0)]
  const p=s.players[0]
  p.car='test'
  p.seat=0
  const view=(appearance:typeof p.appearance)=>{
    p.appearance=appearance
    rides.update(s,camera,1/NETWORK_HZ,'viewer',false)
    const garments=new Map<string,T.Mesh>()
    scene.traverseVisible(o=>{
      if(o instanceof T.Mesh&&o.userData.garment)garments.set(o.userData.garment,o)
    })
    return ['hood','jacket'].map(key=>{
      const part=garments.get(key)!
      return {id:part.uuid,geo:part.geometry.uuid}
    })
  }
  const first=view('female'),second=view('male')
  for(let i=0;i<2;i++){
    assert.equal(first[i].id,second[i].id)
    assert.notEqual(first[i].geo,second[i].geo)
  }
  assert.deepEqual(view(undefined),second)
  assert.deepEqual(view('female'),first)
  models.dispose()
})

test('vehicle reflections borrow the scene sky and release the dormant fallback once',t=>{
  inertSurface(t)
  const s=fixture(),scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const rides=new Rides(scene,{} as Models)
  s.cars=[vehicle('parked',0)]
  const update=(sky:T.Texture|null)=>{
    scene.environment=sky
    s.time+=1/NETWORK_HZ
    rides.update(s,camera,1/NETWORK_HZ,'viewer',false)
    assert.equal(scene.environment,sky)
  }
  update(null)
  const coated=new Set<T.MeshStandardMaterial>()
  scene.traverse(o=>{
    if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial&&o.material.envMap)coated.add(o.material)
  })
  const paint=[...coated].find(m=>!m.transparent)
  const glass=[...coated].find(m=>m.transparent)
  assert.ok(paint&&glass&&glass.forceSinglePass&&!glass.depthWrite)
  const fallback=paint.envMap!,world=new T.Texture()
  assert.equal(glass.envMap,fallback)
  let localReleases=0,worldReleases=0
  fallback.addEventListener('dispose',()=>localReleases++)
  world.addEventListener('dispose',()=>worldReleases++)
  const versions=[...coated].map(m=>m.version)
  for(const sky of [world,null,world]){
    update(sky)
    for(const m of coated)assert.equal(m.envMap,sky?null:fallback)
    update(sky)
    assert.deepEqual([...coated].map(m=>m.version),versions)
    assert.deepEqual([localReleases,worldReleases],[0,0])
  }
  // At teardown no vehicle material still references the local fallback.
  rides.dispose(()=>{})
  rides.dispose(()=>assert.fail('fleet cache already detached'))
  assert.deepEqual([localReleases,worldReleases],[1,0])
  world.dispose()
})
