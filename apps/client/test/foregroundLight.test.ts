import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {createGame,weapon} from '@rift/game'
import {ViewModel,type Models} from '../src/scene/pilot.js'

function fixture(){
  const p=createGame({mode:'training',teamSize:1,difficulty:'normal',bots:false,seed:44},
    [{id:'p',name:'Pilot',team:0}]).players[0]
  p.slot=1
  p.slots[1]=weapon('pulse',['dot'])
  const view=new ViewModel({
    get:()=>new T.Mesh(),tool:()=>new T.Mesh(),cell:()=>null,tailor(){}
  } as unknown as Models)
  const world=new T.Scene(),camera=new T.PerspectiveCamera(),sun=new T.DirectionalLight(0xffedce,3)
  sun.position.set(-28,51,22)
  sun.target.position.set(5,4,-3)
  function draw(){
    view.render({clearDepth(){},render(){
      assert.equal(view.scene.environment,world.environment)
    }},p,16/9,0,1/60,1,undefined,camera,world,sun)
    assert.equal(view.scene.environment,null)
  }
  const lamps=view.scene.children.filter((o):o is T.DirectionalLight=>o instanceof T.DirectionalLight)
  return {view,p,camera,sun,world,draw,lamps}
}

test('foreground shares the sky and turns with daylight without altering the world camera or player',()=>{
  const {view,p,camera,sun,world,draw,lamps}=fixture()
  world.environment=new T.Texture()
  const direction=sun.position.clone().sub(sun.target.position).normalize()
  const saved=structuredClone(p)
  for(const yaw of [0,.67,-1.2]){
    camera.rotation.set(-.28,yaw,.13,'YXZ')
    camera.updateMatrixWorld()
    const transform=camera.matrixWorld.clone()
    draw()
    assert.equal(lamps.length,2)
    assert.ok(lamps.some(light=>light.position.clone().transformDirection(transform).distanceTo(direction)<1e-6))
    assert.deepEqual(camera.matrixWorld.elements,transform.elements)
    assert.deepEqual(p,saved)
  }
  world.environment=null
  draw()
})

test('local event tint decays in place without adding lights or carrying through a muted event',()=>{
  const {p,draw,lamps}=fixture()
  const light=()=>lamps.map(l=>[l.intensity,l.color.getHex()])
  draw()
  const idle=light()
  p.chain=1
  p.sinceShot=.005
  draw()
  assert.notDeepEqual(light(),idle)
  p.sinceShot=.15
  draw()
  assert.deepEqual(light(),idle)
  p.slots[1]=weapon('pulse',['shroud'])
  p.sinceShot=.005
  draw()
  assert.deepEqual(light(),idle)
})
