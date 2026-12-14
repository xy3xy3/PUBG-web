import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,eye,MELEE_IDS,throwOrigin,trajectory,weapon,type Player} from '@rift/game'
import {type Models,Pilot,ViewModel} from '../src/scene/pilot.js'
import {foregroundGrip,preparingThrow,throwPose} from '../src/scene/throwVisual.js'

function fixture(){
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:2},[{id:'a',name:'A',team:0}])
  const p=s.players[0]
  p.helmet.level=p.armor.level=p.pack=0
  const parts:Record<string,T.Mesh[]>={}
  const lib={get(key:string){
    const m=new T.Mesh()
    ;(parts[key]??=[]).push(m)
    return m
  },tailor(){},tool(w:string|{id:string}){return this.get(typeof w==='string'?w:w.id)},cell:()=>null}
  const camera=new T.PerspectiveCamera(87,1,.02,500)
  function ready(id:string){
    const tool=MELEE_IDS.some(i=>i===id)
    p.slot=tool?4:5
    if(tool)p.slots[4]=weapon(id)
    else p.throwable=id
    p.task={kind:tool?'meleeThrow':'cook',target:id,time:1,duration:1}
    camera.position.copy(eye(p))
    camera.rotation.set(p.pitch,-p.yaw,0,'YXZ')
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    assert.ok(preparingThrow(p))
    return new T.Vector3().copy(trajectory(s,p)[0])
  }
  return {p,s,camera,ready,parts,lib:lib as unknown as Models}
}

test('the world palm, prop and first arc point coincide while turning and changing stance',()=>{
  const {p,s,ready,parts,lib}=fixture()
  const pilot=new Pilot(lib)
  for(const id of [...MELEE_IDS,'smoke'])for(const stance of ['stand','crouch','prone'] as const){
    p.stance=stance
    p.yaw+=.49
    p.pitch=stance==='stand'?.4:-.52
    p.lowToss=stance==='crouch'
    const point=ready(id)
    pilot.update(p,1/60,4,0,s)
    pilot.root.updateMatrixWorld()
    const model=parts[id].at(-1)!
    assert.ok(model.parent!.visible)
    for(const part of [model,parts.glove[1]]){
      assert.ok(part.getWorldPosition(new T.Vector3()).distanceTo(point)<1e-7,id+' '+stance)
    }
  }
})

test('a ready throw keeps the elbow out and the wrist on the arc through A/D, W and stops',()=>{
  for(const hz of [30,60,90])for(const stance of ['stand','crouch'] as const){
    const {p,s,ready,parts,lib}=fixture()
    const pilot=new Pilot(lib)
    p.stance=stance
    p.pitch=0
    ready('smoke')
    let time=3,footTravel=0
    const frame=()=>pilot.update(p,1/hz,time+=1/hz,0,s)
    frame()
    const elbow=parts.arm[1],hand=parts.glove[1],model=parts.smoke[0]
    const boot=parts.boot[0].position.clone()
    for(const [x,z] of [[0,0],[-1,0],[1,0],[-1,0],[1,0],[0,0],[0,-1],[0,0]]){
      for(let i=0;i<hz*.3;i++){
        p.vx=3.4*x
        p.vz=3.8*z
        p.x+=p.vx/hz
        p.z+=p.vz/hz
        const last=elbow.position.clone()
        frame()
        const point=new T.Vector3().copy(throwOrigin(s,p))
        assert.ok(model.getWorldPosition(new T.Vector3()).distanceTo(point)<1e-7)
        assert.ok(hand.getWorldPosition(new T.Vector3()).distanceTo(point)<1e-7)
        assert.ok(elbow.position.x>parts.sleeve[1].position.x)
        assert.ok(last.distanceTo(elbow.position)*hz<1.4,stance+' at '+hz+' Hz')
        assert.ok(Math.abs(hand.position.distanceTo(elbow.position)-.351)<1e-6)
        footTravel=Math.max(footTravel,boot.distanceTo(parts.boot[0].position))
      }
    }
    assert.ok(footTravel>.12)
  }
})

test('ready wrist turns in place, releases once and gives the normal carry its stride back',()=>{
  const {p,s,ready,parts,lib}=fixture()
  const pilot=new Pilot(lib)
  let time=3
  const frame=()=>pilot.update(p,1/60,time+=1/60,0,s)
  ready('smoke')
  frame()
  const hand=parts.glove[1],start=hand.position.clone(),rot=hand.quaternion.clone()
  p.task!.held=true
  frame()
  assert.ok(hand.position.distanceTo(start)<1e-7&&rot.angleTo(hand.quaternion)>.1)
  const last=parts.arm[1].position.clone()
  p.task={kind:'throw',target:'smoke',time:.44,duration:.44}
  frame()
  assert.ok(!parts.smoke[0].parent!.visible)
  assert.ok(last.distanceTo(parts.arm[1].position)<.005&&hand.position.distanceTo(start)<1e-7)
  p.task.time=.22
  frame()
  assert.ok(hand.position.distanceTo(start)>.07)
  p.task=null
  p.vz=-3.6
  const depths=[]
  for(let i=0;i<120;i++){
    frame()
    if(i>60)depths.push(parts.glove[0].position.z)
  }
  assert.ok(parts.smoke[0].parent!.visible)
  assert.ok(Math.max(...depths)-Math.min(...depths)>.45)
})

test('the foreground release projects to the arc at different FOVs, then the empty hand returns',()=>{
  for(const aspect of [9/16,16/9])for(const id of [...MELEE_IDS,'flash']){
    const {p,s,camera,ready,parts,lib}=fixture()
    const view=new ViewModel(lib)
    const renderer={clearDepth(){},render(){view.scene.updateMatrixWorld()}}
    const draw=()=>view.render(renderer,p,aspect,0,1/60,6,s,camera)
    camera.aspect=aspect
    camera.fov=aspect>1?73:94
    p.yaw=-.57
    p.pitch=-.18
    const ndc=ready(id).project(camera)
    draw()
    const prop=parts[id][0].parent!,hand=parts.glove[1]
    assert.ok(hand.visible&&prop.visible)
    for(const part of [prop,hand]){
      const uv=part.position.clone().project(view.camera)
      assert.ok(Math.hypot(uv.x-ndc.x,uv.y-ndc.y)<1e-7)
    }
    const start=hand.position.clone()
    p.task={kind:'throw',target:id,time:1,duration:1}
    if(p.slot===4){p.slot=0;p.slots[4]=null}
    draw()
    assert.equal(preparingThrow(p),false)
    assert.equal(prop.visible,false)
    assert.ok(start.distanceTo(hand.position)<1e-7)
    p.task.time=.5
    draw()
    assert.ok(hand.position.distanceTo(start)>.07)
    p.task=null
    draw()
    assert.equal(hand.visible,p.slot===5)
  }
})

test('ineligible or cancelled throws never draw an arc, nor a hand through a surface',()=>{
  const {p,s,ready,camera}=fixture()
  ready('pan')
  for(const edit of [{down:true},{task:null},{car:'car'},{alive:false},{slot:1},{motion:'swim'}] as Partial<Player>[]){
    assert.equal(preparingThrow({...p,...edit}),false)
    assert.equal(throwPose(s,{...p,...edit}),undefined)
  }
  const view=new T.PerspectiveCamera()
  camera.rotation.x=-1.3
  camera.updateMatrixWorld()
  assert.equal(foregroundGrip(s,{x:p.x,y:p.y-1,z:p.z-.3},camera,view),undefined)
  camera.rotation.set(0,Math.PI,0)
  camera.updateMatrixWorld()
  assert.equal(foregroundGrip(s,throwOrigin(s,p),camera,view),undefined)
})
