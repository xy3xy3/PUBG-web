import test,{type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,terrainHeight,MEDICINE_IDS,type Loot} from '@rift/game'
import {Effects} from '../src/scene/effects.js'
import type {Models} from '../src/scene/pilot.js'

function fixture(t:TestContext){
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
  const gradient=()=>({addColorStop(){}})
  const ctx={createLinearGradient:gradient,createRadialGradient:gradient,
    createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),
    fillRect(){},putImageData(){},moveTo(){},lineTo(){},beginPath(){},closePath(){},fill(){},rotate(){},translate(){}}
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>ctx})}})
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'document',previous)
    else Reflect.deleteProperty(globalThis,'document')
  })
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const get=()=>new T.Mesh(new T.BoxGeometry())
  const effects=new Effects(scene,{get,gear:get,tool:get} as unknown as Models)
  const s=createGame({mode:'br',teamSize:1,bots:false,difficulty:'normal',seed:42},[{id:'p',name:'Pilot',team:0}])
  s.loot=[]
  s.time=5
  const update=()=>{effects.update(s,camera,s.players[0]);scene.updateMatrixWorld()}
  const active=()=>scene.children.filter(o=>o.userData.type)
  const instances=()=>scene.children.filter((o):o is T.InstancedMesh=>o instanceof T.InstancedMesh&&o.visible&&o.count>0)
  return {s,camera,update,active,instances}
}

test('stack fan order and live positions survive snapshot replacement and all three distance thresholds',t=>{
  const {s,update,active}=fixture(t)
  const a:Loot={id:'a',x:0,y:0,z:-20,item:'drink',count:1},b={...a,id:'b',item:'bandage'}
  const c={...a,id:'c',container:'cache-squad',z:-54}
  s.loot=[a,b,c,{...c,id:'d'}]
  update()
  const [first,second,crate]=active()
  assert.equal(active().length,3)
  assert.equal(crate.userData.type,'crate')
  const center=first.matrixWorld.clone(),fan=second.matrixWorld.clone()
  assert.notDeepEqual(center.elements,fan.elements)
  s.loot.reverse()
  update()
  assert.deepEqual(second.matrixWorld.elements,center.elements)
  assert.deepEqual(first.matrixWorld.elements,fan.elements)
  s.loot=structuredClone([a,b,c])
  update()
  assert.deepEqual(first.matrixWorld.elements,center.elements)
  assert.deepEqual(second.matrixWorld.elements,fan.elements)
  s.loot[0].z=s.loot[1].z=-20.01
  s.loot[2].z=-54.01
  update()
  assert.deepEqual(active().map(o=>o.userData.type),['drink'])
  s.loot[0].z=s.loot[1].z=-34
  update()
  assert.equal(first.matrixWorld.elements[14],-34)
  s.loot[0].z=s.loot[1].z=-34.01
  update()
  assert.equal(active().length,0)
  s.loot=[b]
  update()
  assert.deepEqual(active()[0].matrixWorld.elements,center.elements)
})

test('changing a single pile preserves the specific medicine model, not just its category',t=>{
  const {s,update,active}=fixture(t)
  s.loot=[{id:'same',item:'med',count:1,x:1,y:0,z:-1}]
  for(const id of MEDICINE_IDS){
    s.loot[0].item=id
    update()
    assert.deepEqual(active().map(o=>o.userData.type),[id])
  }
})

test('a distant airdrop remains visible and transitions from canopy to signal on landing',t=>{
  const {s,active,update,instances}=fixture(t)
  const box={id:'one',item:'med',container:'drop60',count:1,x:95,y:120,z:-92}
  s.loot=[box,{...box,id:'two'}]
  update()
  assert.deepEqual(active().map(o=>o.userData.type),['air','canopy'])
  const floor=terrainHeight(s,box.x,box.z)
  for(const l of s.loot)l.y=floor
  update()
  assert.deepEqual(active().map(o=>o.userData.type),['air'])
  assert.equal(active()[0].position.y,floor+.015)
  assert.ok(instances().some(o=>o.count===24))
  s.loot=[]
  update()
  assert.equal(active().length,0)
  assert.equal(instances().length,0)
})

test('only live instance data is uploaded, including smoke owners after hiding and reshowing',t=>{
  const {s,instances,update}=fixture(t)
  const smoke={owner:'p',kind:'smoke',radius:7,x:0,y:0,z:-48,time:10}
  s.areas=[{...smoke,kind:'rift'},smoke]
  update()
  const plume=instances().find(o=>o.geometry.hasAttribute('smokeGroup'))!
  const group=plume.geometry.getAttribute('smokeGroup') as T.InstancedBufferAttribute
  assert.equal(plume.count,34)
  assert.equal(group.getX(33),1)
  for(const o of instances())assert.deepEqual(o.instanceMatrix.updateRanges,[{start:0,count:o.count*16}])
  // Shrink and grow without a renderer consuming the pending ranges.
  s.areas=[smoke]
  smoke.z=-180
  update()
  assert.equal(plume.count,18)
  assert.equal(group.getX(17),0)
  assert.deepEqual(group.updateRanges,[{start:0,count:18}])
  assert.deepEqual(plume.instanceMatrix.updateRanges,[{start:0,count:18*16}])
  const version=group.version
  smoke.z=-180.01
  update()
  assert.equal(group.version,version)
  assert.equal(plume.visible,false)
  smoke.z=-2
  update()
  assert.equal(plume.visible,true)
  assert.deepEqual(group.updateRanges,[{start:0,count:34}])
  assert.deepEqual(plume.instanceMatrix.updateRanges,[{start:0,count:34*16}])
})

test('the camera-facing spin and flat ground shadow match the original Object3D transforms',t=>{
  const {s,camera,instances,update}=fixture(t)
  const p=s.players[0]
  Object.assign(p,{motion:'ground',x:1,y:2,z:3})
  camera.rotation.set(.13,.91,-.22)
  s.events=[{kind:'orbBloom',owner:p.id,id:1,time:s.time,x:4,y:5,z:-6}]
  update()
  const bloom=instances().find(o=>o.count===7)!
  const shadow=instances().find(o=>o.count===1)!
  const expected=new T.Object3D()
  expected.position.set(4,5,-6)
  expected.quaternion.copy(camera.quaternion)
  expected.rotateZ(Math.PI/3)
  expected.scale.set(.26*.12,.12*2.8,.26*.12)
  expected.updateMatrix()
  assert.deepEqual(bloom.instanceMatrix.array.slice(32,48),Float32Array.from(expected.matrix.elements))
  expected.position.set(1,2.031,3)
  expected.rotation.set(-Math.PI/2,0,0)
  expected.scale.set(1.5,1.18,1.5)
  expected.updateMatrix()
  assert.deepEqual(shadow.instanceMatrix.array.slice(0,16),Float32Array.from(expected.matrix.elements))
})
