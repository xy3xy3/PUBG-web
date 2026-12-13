import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,weapon,type Weapon} from '@rift/game'
import {ViewModel,type Models} from '../src/scene/pilot.js'
import {kitModel,kitCell} from '../src/scene/kitModels.js'
import {detail} from '../src/scene/expedition.js'

function fixture(){
  const p=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:2},[{name:'Pilot',id:'p',team:0}]).players[0]
  p.slot=1
  p.slots[1]=weapon('pulse',['dot'])
  p.zoom=1.6
  p.yaw=0
  const material=new T.MeshBasicMaterial()
  let prop:T.Mesh
  const view=new ViewModel({
    get:(key:string)=>detail[key]?.().mesh(material)??new T.Mesh(),tailor(){},
    cell:(w:Weapon)=>kitCell(w.id,w.mods)?.mesh(material)??null,
    tool:(w:Weapon|string)=>prop=typeof w==='string'?new T.Mesh():kitModel(w.id,w.mods,true).mesh(material)
  } as unknown as Models)
  const renderer={clearDepth(){},render(){view.scene.updateMatrixWorld()}}
  function frame(time:number,aspect=16/9){
    view.render(renderer,p,aspect,p.aim==='ads'?1:0,1/60,time)
    // Visual center of the fixture's open ring, in normalized screen coordinates.
    const point=new T.Vector3(0,.136,-.08).applyMatrix4(prop.matrixWorld).project(view.camera)
    return {x:(point.x+1)/2,y:(1-point.y)/2}
  }
  return {p,view,frame}
}

test('foreground: three distinct compositions, no center obstruction at wide or narrow aspect ratios',()=>{
  const {p,view,frame}=fixture()
  const ray=new T.Raycaster()
  let time=0
  for(const aspect of [21/9,16/9,1,9/16]){
    const pose=(aim:typeof p.aim)=>{
      p.aim=aim
      const point=frame(++time,aspect)
      ray.setFromCamera(new T.Vector2(),view.camera)
      assert.equal(ray.intersectObjects(view.scene.children.filter(o=>o.visible)).length,0,aim+' '+aspect)
      return point
    }
    const hip=pose('hip'),shoulder=pose('shoulder'),ads=pose('ads')
    assert.ok(hip.x>shoulder.x&&shoulder.x>.5&&hip.x<.85)
    assert.ok(hip.y>shoulder.y&&shoulder.y>.53&&hip.y<.76)
    assert.ok(Math.abs(ads.x-.5)<1e-6&&Math.abs(ads.y-.5)<1e-6)
    for(const fraction of [.05,.17,.4,.72,.88,.97]){
      p.task={kind:'reload',duration:3,time:(1-fraction)*3,empty:true}
      pose('hip')
    }
    p.task=null
  }
})

test('foreground: shoulder eases once per tick and resets across hidden passes and slot changes',()=>{
  const {p,frame,view}=fixture()
  p.aim='hip'
  const hip=frame(1)
  p.aim='shoulder'
  const start=frame(1+1/60)
  assert.deepEqual(frame(1+1/60),start)
  assert.ok(hip.x>start.x&&start.x>frame(1+2/60).x)
  p.aim='hip'
  assert.equal(frame(4).x,hip.x)
  p.aim='shoulder'
  frame(5)
  p.slot=5
  p.throwable='frag'
  frame(5.01,9/16)
  assert.equal(view.camera.zoom,1)
  p.slot=1
  p.aim='hip'
  assert.equal(frame(5.02).x,hip.x)
  p.aim='shoulder'
  frame(6)
  p.id='next-observer'
  p.aim='hip'
  assert.equal(frame(6.01).x,hip.x)
  p.aim='shoulder'
  frame(7)
  p.aim='ads'
  p.zoom=3
  frame(7.01)
  p.aim='hip'
  p.zoom=1.6
  assert.equal(frame(7.02).x,hip.x)
})

test('foreground: tall base models also leave the center visible without an added ring',()=>{
  const {p,frame,view}=fixture()
  const ray=new T.Raycaster()
  p.slots[1]=weapon('storm')
  p.zoom=1.25
  let time=0
  for(const aspect of [16/9,9/16]){
    for(const aim of ['hip','shoulder','ads'] as const){
      p.aim=aim
      frame(++time,aspect)
      for(const x of [-.01,0,.01])for(const y of [-.01,0,.01]){
        ray.setFromCamera(new T.Vector2(x,y),view.camera)
        assert.equal(ray.intersectObjects(view.scene.children.filter(o=>o.visible)).length,0)
      }
    }
  }
})
