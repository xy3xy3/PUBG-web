import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,eye,panBowl,panCover,weapon} from '@rift/game'
import {type Models,Pilot,ViewModel} from '../src/scene/pilot.js'
import {handProp} from '../src/scene/handProps.js'

function fixture(){
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:7},[{id:'a',name:'Pilot',team:0}])
  const p=s.players[0]
  p.helmet.level=p.armor.level=p.pack=0
  p.slot=4
  p.slots[4]=weapon('pan')
  const glove:T.Mesh[]=[]
  const lib={get(key:string){
    const m=new T.Mesh()
    if(key==='glove')glove.push(m)
    return m
  },tailor(){},tool(w:string|{id:string}){
    const id=typeof w==='string'?w:w.id
    const m=id==='pan'?handProp(id)!.mesh(new T.MeshBasicMaterial()):new T.Mesh()
    m.name=id
    return m
  },cell:()=>null} as unknown as Models
  const pilot=new Pilot(lib)
  const view=new ViewModel(lib),camera=new T.PerspectiveCamera(70,1,.02,500)
  const renderer={clearDepth(){},render(){view.scene.updateMatrixWorld()}}
  function draw(aspect=1.7){
    camera.aspect=aspect
    camera.fov=aspect<1?89:71
    camera.position.copy(eye(p))
    camera.rotation.set(p.pitch,-p.yaw,0,'YXZ')
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    pilot.update(p,1/60,8,0,s)
    pilot.root.updateMatrixWorld()
    view.render(renderer,p,aspect,0,1/60,8,s,camera)
  }
  const pans=(scene:T.Object3D)=>{
    const pans:T.Object3D[]=[]
    scene.traverseVisible(o=>{if(o.name==='pan')pans.push(o)})
    return pans
  }
  return {s,p,pilot,glove,view,camera,draw,pans}
}

test('world mount and foreground pass project the same shell and stay attached to the right palm',()=>{
  const {s,p,pilot,glove,view,camera,draw,pans}=fixture()
  const bowl=panBowl().getAttribute('position')
  const loc=new T.Vector3(),up=new T.Vector3(0,1,0)
  for(const aspect of [9/16,16/9])for(const stance of ['stand','crouch','prone'] as const){
    for(const pose of ['idle','swing','prepare']){
      p.stance=stance
      p.yaw+=.43
      p.pitch=pose==='prepare'?-.16:.12
      p.lean=stance==='crouch'?.47:0
      p.melee=pose==='swing'?{id:'pan',time:.62,duration:1}:undefined
      p.task=pose==='prepare'?{kind:'meleeThrow',time:1,duration:1,target:'pan',held:true}:null
      draw(aspect)
      const [a]=pans(pilot.root),[b]=pans(view.scene)
      assert.ok(a&&b,pose+' '+stance)
      const pan=panCover(p,s)!
      assert.ok(a.getWorldPosition(loc).distanceTo(glove[1].getWorldPosition(new T.Vector3()))<1e-7)
      assert.ok(b.getWorldPosition(loc).distanceTo(glove[3].getWorldPosition(new T.Vector3()))<1e-7)
      for(let n=0;n<bowl.count;n++){
        loc.fromBufferAttribute(bowl,n)
        const expected=loc.clone().applyQuaternion(pan.rotation).add(pan.grip).applyAxisAngle(up,-p.yaw).add(p)
        const world=a.localToWorld(loc.clone())
        assert.ok(world.distanceTo(expected)<1e-6)
        const ndc=world.project(camera),overlay=b.localToWorld(loc.clone()).project(view.camera)
        assert.ok(Math.hypot(ndc.x-overlay.x,ndc.y-overlay.y)<1e-6)
      }
    }
  }
})

test('one pan switches between the palm and belt; no residual mesh or transform on the next item',()=>{
  const {s,p,pilot,view,draw,pans}=fixture()
  for(const slot of [4,0,1,4]){
    p.slot=slot
    draw()
    const list=pans(pilot.root),pan=panCover(p,s)!
    assert.equal(list.length,1)
    assert.equal(pans(view.scene).length,Number(slot===4))
    const actual=pilot.root.worldToLocal(list[0].getWorldPosition(new T.Vector3()))
    assert.ok(actual.distanceTo(pan.grip)<1e-7)
  }
  p.slots[4]=weapon('crowbar')
  draw()
  assert.equal(pans(pilot.root).length+pans(view.scene).length,0)
  assert.equal(view.scene.getObjectByName('crowbar')!.parent!.matrixAutoUpdate,true)
})
