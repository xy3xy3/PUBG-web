import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame} from '@rift/game'
import {BodyMotion} from '../src/scene/bodyMotion.js'
import {detail} from '../src/scene/expedition.js'
import * as suit from '../src/scene/flightSuit.js'
import type {Batch} from '../src/scene/geometry.js'

function rig(near:boolean){
  const p=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:7},[{id:'a',name:'Pilot',team:0}]).players[0]
  Object.assign(p,{x:0,y:0,z:0,stance:'crouch',yaw:0})
  const root=new T.Group(),chest=new T.Mesh(),head=new T.Mesh()
  const limbs:Record<string,T.Mesh[]>={}
  const material=new T.MeshBasicMaterial()
  const body=new BodyMotion({get(key:string,make:()=>Batch){
    const mesh=(near&&detail[key]?detail[key]:make)().mesh(material)
    const list=limbs[key]??=[]
    list.push(mesh)
    return mesh
  }},root,'training')
  let time=0
  const tick=()=>{
    p.z+=p.vz/60
    body.update(p,1/60,time+=1/60,chest,head,true)
  }
  return {p,tick,limbs,body}
}

test('crouched boots and rear pad stay grounded while leaning at both LODs',()=>{
  for(const near of [true,false]){
    const {p,tick,limbs}=rig(near)
    assert.deepEqual(limbs.thigh.map(m=>m.scale.x),[-1,1])
    assert.deepEqual(limbs.sleeve.map(m=>m.scale.x),[-1,1])
    for(const lean of [-1,-.5,0,.5,1]){
      p.lean=lean
      tick()
      const [front,rear]=limbs.lowerLeg
      assert.ok(front.position.y>rear.position.y+.23)
      for(const mesh of [rear,...limbs.boot]){
        const floor=new T.Box3().setFromObject(mesh,true).min.y
        assert.ok(Math.abs(floor)<.025,`near=${near}, lean=${lean}, floor=${floor}`)
      }
    }
  }
})

test('a crouched step releases the rear knee, keeps leg lengths and settles at rest',()=>{
  const {p,tick,limbs,body}=rig(false)
  tick()
  p.vz=-2.3
  let high=0
  for(let i=0;i<120;i++){
    if(i===60)p.vz=0
    tick()
    if(body.walk>.9)high=Math.max(high,limbs.lowerLeg[1].position.y)
    for(const side of [0,1]){
      const hip=limbs.thigh[side].position,knee=limbs.lowerLeg[side].position,ankle=limbs.boot[side].position
      assert.ok(Math.abs(knee.distanceTo(hip)-.437)<1e-5)
      assert.ok(Math.abs(knee.distanceTo(ankle)-.421)<1e-5)
    }
  }
  assert.ok(high>.29)
  assert.ok(limbs.lowerLeg[1].position.y<.16)
})

test('shared patterns preserve garment extents between world LODs',()=>{
  const material=new T.MeshBasicMaterial()
  for(const [key,make] of Object.entries({sleeve:suit.sleeve,thigh:suit.thigh,lowerLeg:suit.shin})){
    const boxes=[make,detail[key]].map(build=>new T.Box3().setFromObject(build().mesh(material),true))
    for(const side of ['min','max'] as const)assert.ok(boxes[0][side].distanceTo(boxes[1][side])<.032,key)
  }
})
