import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,type Player,weapon} from '@rift/game'
import {BodyMotion,pickupPose} from '../src/scene/bodyMotion.js'
import {type Models,ViewModel} from '../src/scene/pilot.js'
import type {Batch} from '../src/scene/geometry.js'

function pilot():Player{
  const s=createGame({mode:'training',seed:11,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
  return {...s.players[0],motion:'ground',slot:0,slots:[],pickupAt:0}
}

test('a confirmed pickup is sampled once from simulation time, not the render delta',()=>{
  const p=pilot()
  assert.equal(pickupPose({...p,pickupAt:undefined},.16),0)
  for(const time of [-.1,0,.32,.9,2])assert.equal(pickupPose(p,time),0)
  const early=pickupPose(p,.06)
  assert.ok(early>0&&early<1)
  assert.equal(pickupPose(p,.16),1)
  assert.equal(pickupPose(p,.16),1)
  assert.ok(Math.abs(pickupPose(p,.26)-early)<1e-6)
  const task={kind:'switch',duration:.5,time:.34}
  assert.equal(pickupPose({...p,task},.16),1)
  for(const kind of ['revive','heal','reload','boost','cook','throw','land']){
    assert.equal(pickupPose({...p,task:{...task,kind}},.16),0)
  }
  for(const change of [{down:true},{alive:false},{aim:'ads'},{motion:'drive'},{motion:'air'},{flash:1},{scopeHold:true}] as const){
    assert.equal(pickupPose({...p,...change},.16),0)
  }
})

test('the world reach changes only the left arm, preserving gait and head position',()=>{
  function sample(p:Player){
    const root=new T.Group(),chest=new T.Mesh(),head=new T.Mesh(),tool=new T.Group()
    const limbs:Record<string,T.Mesh[]>={}
    const rig=new BodyMotion({get(key:string){
      const mesh=new T.Mesh()
      const list=limbs[key]??=[]
      list.push(mesh)
      return mesh
    }},root,'training')
    const original=structuredClone(p)
    rig.update(p,1/60,.16,chest,head,false)
    rig.reach(p,chest,tool,new T.Group(),false,0)
    assert.deepEqual(p,original)
    return {hand:limbs.glove[0].position,other:limbs.glove[1].position,feet:limbs.boot.map(b=>b.position),head:head.position}
  }
  for(const stance of ['stand','crouch','prone'] as const){
    const p={...pilot(),stance,vz:-2.2}
    const atRest=sample({...p,pickupAt:undefined}),taking=sample(p)
    assert.ok(taking.hand.distanceTo(atRest.hand)>.16)
    assert.deepEqual(taking.other,atRest.other)
    assert.deepEqual(taking.feet,atRest.feet)
    assert.deepEqual(taking.head,atRest.head)
  }
})

test('the first-person reach stays below center and clears when the event expires',()=>{
  const mat=new T.MeshBasicMaterial()
  for(const aspect of [.45,1,16/9])for(const loaded of [false,true]){
    const p=pilot()
    if(loaded)p.slots[p.slot=1]=weapon('pulse')
    const original=structuredClone(p)
    const hands:T.Mesh[]=[]
    const model=new ViewModel({
      get(key:string,make:()=>Batch){
        if(key!=='glove'&&key!=='arm')return new T.Mesh()
        const mesh=make().mesh(mat)
        if(key==='glove')hands.push(mesh)
        return mesh
      },tailor(){},cell:()=>null,tool:()=>new T.Mesh()
    } as unknown as Models)
    const renderer={clearDepth(){},render(){model.scene.updateMatrixWorld()}}
    model.render(renderer,p,aspect,0,1/60,.16)
    assert.ok(hands[0].visible)
    const ndc=hands[0].position.clone().project(model.camera)
    assert.ok(ndc.x<0&&ndc.x>-1&&ndc.y<-.25&&ndc.y>-1)
    assert.equal(hands[1].visible,loaded)
    const ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2(0,0),model.camera)
    assert.equal(ray.intersectObjects(model.scene.children.filter(m=>m.visible)).length,0)
    const target=hands[0].position.clone()
    model.render(renderer,p,aspect,0,1/30,.4)
    assert.equal(hands[0].visible,loaded)
    if(loaded)assert.ok(hands[0].position.distanceTo(target)>.09)
    assert.deepEqual(p,original)
  }
})
