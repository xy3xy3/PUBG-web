import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame} from '@rift/game'
import {Models,Pilot,ViewModel} from '../src/scene/pilot.js'

// Use the production geometry, LOD selection and poses without DOM textures.
function setup(){
  const material=new T.MeshBasicMaterial()
  const library={meshes:new Map(),material,textile:material,near:material,
    get:Models.prototype.get,tailor:Models.prototype.tailor} as unknown as Models
  const state=createGame({mode:'training',seed:14,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
  const p=state.players[0]
  Object.assign(p,{slot:0,slots:[],pack:0,armor:{level:0,hp:0},helmet:{level:0,hp:0}})
  return {library,p,state}
}

test('both fitted outfits preserve pose sockets, head envelope and draw budget at both LODs',()=>{
  const {library,p,state}=setup()
  for(const distance of [2,36]){
    const poses=[new Pilot(library),new Pilot(library)]
    const transforms=poses.map((pilot,i)=>{
      p.appearance=i?'female':'male'
      pilot.update(p,1/60,0,distance,state)
      pilot.root.updateMatrixWorld(true)
      const matrices:number[][]=[]
      let triangles=0
      pilot.root.traverseVisible(m=>{
        if(!(m instanceof T.Mesh))return
        matrices.push(m.matrixWorld.toArray())
        triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3
      })
      assert.ok(matrices.length<=15)
      assert.ok(triangles<=(distance<13?57824:19676))
      const position=pilot.helmet.geometry.attributes.position
      const v=new T.Vector3()
      for(let n=0;n<position.count;n++)assert.ok(v.fromBufferAttribute(position,n).length()<.165)
      return matrices
    })
    assert.deepEqual(transforms[0],transforms[1])
    assert.notEqual(poses[0].helmet.geometry,poses[1].helmet.geometry)
  }
})

test('spectator changes pick up the right cut and reuse cached meshes in both views',()=>{
  const {library,p,state}=setup()
  const pilot=new Pilot(library),view=new ViewModel(library)
  const renderer={clearDepth(){},render(){}}
  function sample(appearance:typeof p.appearance,distance:number){
    p.appearance=appearance
    pilot.update(p,1/60,0,distance,state)
    view.render(renderer,p,16/9,0,1/60,0)
    const sleeve=view.scene.children.find(m=>m.userData.garment==='arm') as T.Mesh
    return {head:pilot.helmet.geometry,arm:sleeve.geometry}
  }
  const original=sample(undefined,2),alternate=sample('female',2)
  assert.notEqual(original.head,alternate.head)
  assert.notEqual(original.arm,alternate.arm)
  assert.equal(sample('female',14).head,alternate.head)
  assert.notEqual(sample('female',20).head,alternate.head)
  assert.equal(sample('female',2).head,alternate.head)
  assert.equal(sample('male',2).head,original.head)
  assert.equal(sample('male',2).arm,original.arm)
})
