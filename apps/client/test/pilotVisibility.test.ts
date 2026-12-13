import test from 'node:test'
import assert from 'node:assert/strict'
import {DirectionalLight, Group, PerspectiveCamera, Vector3} from 'three'
import {PilotGroup,PilotVisibility} from '../src/scene/pilotVisibility.js'

const player=(x:number,z:number)=>({x,y:0,z,motion:'ground' as const})
function setup(){
  const view=new PilotVisibility()
  const camera=new PerspectiveCamera(68,16/9,.043,2800)
  camera.position.y=1.65
  camera.updateMatrixWorld()
  const sun=new DirectionalLight()
  sun.position.set(0,100,.01)
  Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:235})
  sun.shadow.camera.updateProjectionMatrix()
  return {view,camera,sun}
}

test('distant, partially visible and parachuting players remain visible at the view edge',()=>{
  const {view,camera,sun}=setup()
  for(const aspect of [16/9,9/16]){
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    view.begin(camera,sun,false)
    assert.ok(view.needed(player(0,-425)))
    const edge=25*aspect*Math.tan(camera.fov*Math.PI/360)
    assert.ok(view.needed(player(edge+1,-25)))
    assert.ok(!view.needed(player(edge+12,-25)))
    assert.ok(!view.needed(player(0,93)))
    assert.ok(view.needed({...player(0,93),motion:'chute'}))
  }
})

test('shadow-only pilots survive the first frame and the shadow map follows its current target',()=>{
  const {view,camera,sun}=setup()
  sun.castShadow=true
  view.begin(camera,sun,false)
  assert.ok(view.needed(player(0,25)))
  assert.ok(!view.needed(player(0,90)))
  sun.position.z+=100
  sun.target.position.z+=100
  view.begin(camera,sun,false)
  assert.ok(!view.needed(player(0,25)))
  assert.ok(view.needed(player(0,90)))
  sun.castShadow=false
  view.begin(camera,sun,false)
  assert.ok(!view.needed(player(0,90)))
})

test('a secondary reflection pass or a camera turn restores the remote pilot immediately',()=>{
  const {view,camera,sun}=setup()
  const behind=player(0,280)
  view.begin(camera,sun,true)
  assert.ok(view.needed(behind))
  view.begin(camera,sun,false)
  assert.ok(!view.needed(behind))
  camera.rotation.y=Math.PI
  camera.updateMatrixWorld()
  view.begin(camera,sun,false)
  assert.ok(view.needed(behind))
  assert.ok(!view.needed(player(0,-280)))
})

test('hidden skeletons do not walk the matrix tree; the first visible pass gets fresh transforms',()=>{
  const scene=new Group(),root=new PilotGroup(),hand=new Group(),object=new Group()
  scene.add(root);root.add(hand);hand.add(object)
  root.visible=false
  root.position.x=34
  hand.position.y=2
  object.position.z=-1
  scene.updateMatrixWorld(true)
  assert.deepEqual(new Vector3().setFromMatrixPosition(object.matrixWorld),new Vector3())
  root.visible=true
  scene.updateMatrixWorld()
  assert.deepEqual(new Vector3().setFromMatrixPosition(object.matrixWorld),new Vector3(34,2,-1))
})
