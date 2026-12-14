import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,MeshBasicMaterial,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createGame,eye,type Player} from '@rift/game'
import {showFirstPersonLegs} from '../src/render.js'
import {Models,Pilot} from '../src/scene/pilot.js'

const state=createGame({mode:'training',seed:14,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
const p:Player={...state.players[0],x:60,y:3.5,z:65,slot:0,yaw:0,pitch:-1.49,stance:'stand'}
const view={fpp:true,pitch:p.pitch}
const material=new MeshBasicMaterial()
// Use the real high-detail clothing meshes and rig without loading GL textures.
const models={meshes:new Map(),material,textile:material,near:material,
  get:Models.prototype.get,gear:Models.prototype.gear,tailor:Models.prototype.tailor,
  tool:()=>new Mesh(),cell:()=>null} as unknown as Models
function pose(pilot:Pilot,player:Player,time=1,legsOnly=true){
  pilot.update(player,1/60,time,0,state,legsOnly)
  pilot.root.updateMatrixWorld(true)
  const meshes:Mesh[]=[]
  pilot.root.traverseVisible(o=>{if(o instanceof Mesh)meshes.push(o)})
  return meshes
}
function lens(player:Player,aspect:number,pitch:number,fov=76){
  const camera=new PerspectiveCamera(fov,aspect,.043,2800)
  camera.position.copy(eye(player))
  camera.rotation.set(pitch,0,0,'YXZ')
  camera.updateMatrixWorld()
  return camera
}

test('only a downward on-foot FPP look can render the local legs, never a second kick',()=>{
  assert.ok(showFirstPersonLegs(p,view,true))
  assert.ok(!showFirstPersonLegs(p,view,false))
  assert.ok(!showFirstPersonLegs(p,{...view,fpp:false},true))
  assert.ok(!showFirstPersonLegs(p,{...view,pitch:0},true))
  for(const patch of [{motion:'swim'},{motion:'drive'},{motion:'fall'},{motion:'chute'},
    {aim:'ads'},{alive:false},{melee:{id:'kick',duration:1,time:.5}}] as Partial<Player>[])
    assert.ok(!showFirstPersonLegs({...p,...patch},view,true))
  assert.equal(pose(new Pilot(models),{...p,stance:'prone'}).length,0)
})

test('both boot toes really project in front of the trousers and TPP restores the full pilot',()=>{
  const pilot=new Pilot(models)
  const legs=pose(pilot,p)
  assert.deepEqual(legs.map(m=>m.userData.garment).sort(),['boot','boot','lowerLeg','lowerLeg','thigh','thigh'])
  const boots=legs.filter(m=>m.userData.garment==='boot')
  const anchors=boots.map(m=>m.matrixWorld.clone())
  for(const aspect of [16/9,9/16])for(const m of boots){
    const camera=lens(p,aspect,p.pitch)
    const point=new Vector3(0,0,-.15).applyMatrix4(m.matrixWorld).project(camera)
    assert.ok(Math.abs(point.x)<1&&Math.abs(point.y)<1)
    const ray=new Raycaster()
    ray.setFromCamera(new Vector2(point.x,point.y),camera)
    assert.equal(ray.intersectObjects(legs)[0]?.object.id,m.id)
  }
  const full=pose(pilot,p,1,false)
  assert.ok(full.includes(pilot.helmet)&&full.length>legs.length)
  assert.ok(legs.every(m=>m.scale.y===1&&m.castShadow))
  assert.deepEqual(boots.map(m=>m.matrixWorld),anchors)
  assert.equal(pose(pilot,p).length,6)
})

test('the horizon gate occurs outside the frame and the planted boots animate with the stride',()=>{
  for(const stance of ['stand','crouch'] as const){
    const actor={...p,stance,vz:stance==='stand'?-6:-2}
    const pilot=new Pilot(models)
    const point=new Vector3()
    const stride=new Set<number>()
    for(let frame=0;frame<28;frame++){
      actor.z+=actor.vz/60
      const camera=lens(actor,16/9,-.001,104)
      const legs=pose(pilot,actor,1+frame/60)
      assert.equal(legs.length,6)
      stride.add(legs.find(m=>m.userData.garment==='boot')!.position.z)
      for(const mesh of legs){
        const vertices=mesh.geometry.getAttribute('position')
        for(let i=0;i<vertices.count;i+=3){
          point.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
          if(point.z< -camera.near)assert.ok(point.applyMatrix4(camera.projectionMatrix).y< -1)
        }
      }
    }
    assert.ok(stride.size>2)
  }
})
