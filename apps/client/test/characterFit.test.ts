import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,eye,type Player} from '@rift/game'
import {Models,Pilot,ViewModel} from '../src/scene/pilot.js'

// Production meshes and pose solvers, no browser textures or graphics context.
const material=new T.MeshBasicMaterial()
const library={meshes:new Map(),material,textile:material,near:material,
  get:Models.prototype.get,tailor:Models.prototype.tailor,gear:Models.prototype.gear} as unknown as Models
const state=createGame({mode:'training',seed:14,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
function actor(appearance:Player['appearance'],level=0):Player{
  return {...state.players[0],appearance,x:60,y:3.5,z:65,vz:-1.8,yaw:0,slot:0,slots:[],
    motion:'ground',pack:level,helmet:{level,hp:100},armor:{level,hp:100}}
}
function visible(root:T.Object3D){
  const meshes:T.Mesh[]=[]
  root.updateMatrixWorld(true)
  root.traverseVisible(m=>{if(m instanceof T.Mesh)meshes.push(m)})
  return meshes
}

// Intersect the rendered triangles perpendicular to each bone. Whole-mesh
// bounds would include belt pouches, collar, elbow pads and other protrusions.
function probe(frame:T.Mesh,y:number,side:number,axis:'x'|'z',x=0){
  const from=new T.Vector3(x,y,0).setComponent(axis==='x'?0:2,side)
  const dir=new T.Vector3().setComponent(axis==='x'?0:2,-side)
  return new T.Raycaster(from.applyMatrix4(frame.matrixWorld),dir.transformDirection(frame.matrixWorld))
}
function surface(frame:T.Mesh,y:number,side:number,axis:'x'|'z',target=frame,x=0){
  const hit=probe(frame,y,side,axis,x).intersectObject(target,false)[0]
  assert.ok(hit,'missing surface: '+(target.name||target.userData.garment))
  return side*frame.worldToLocal(hit.point)[axis]
}
function span(mesh:T.Mesh,y:number,axis:'x'|'z',target=mesh){
  return surface(mesh,y,-1,axis,target)+surface(mesh,y,1,axis,target)
}

test('both jacket cuts keep the slimmer chest and substantial limbs across detail changes',()=>{
  for(const cut of ['male','female'] as const){
    const pilot=new Pilot(library),p=actor(cut)
    const samples=[2,36].map(distance=>{
      pilot.update(p,1/60,1,distance,state)
      const parts=visible(pilot.root)
      const garment=(name:string)=>parts.find(m=>m.userData.garment===name)!
      const chest=garment('jacket'),width=span(chest,.427,'x'),depth=span(chest,.427,'z')
      const arm=span(garment('sleeve'),-.066,'x'),forearm=span(garment('arm'),-.125,'x')
      const thigh=span(garment('thigh'),-.075,'x'),calf=span(garment('lowerLeg'),-.12,'x')
      // Regression limits for this rig, not universal anatomical measurements.
      assert.ok(depth<.30 && width<.4 && width>depth)
      assert.ok(width<2.65*arm && width<3*forearm)
      assert.ok(width<2.05*thigh && width<2.45*calf)
      return [width,depth,arm,forearm,thigh,calf,span(pilot.helmet,0,'x')]
    })
    samples[0].forEach((v,i)=>assert.ok(Math.abs(v-samples[1][i])<.025,'visible LOD silhouette jump'))
  }
})

test('worn chest panels cover the shirt without doubling its thickness at either LOD',()=>{
  for(const cut of ['male','female'] as const)for(const level of [2,3]){
    const pilot=new Pilot(library),p=actor(cut,level)
    for(const distance of [2,36]){
      pilot.update(p,1/60,1,distance,state)
      const parts=visible(pilot.root)
      const chest=parts.find(m=>m.userData.garment==='jacket')!
      const armor=parts.find(m=>m.name==='armor'+level)!
      const triangles=parts.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)
      assert.ok(parts.length<=18 && triangles<=(distance===2?55000:19500))
      assert.ok(span(chest,.427,'z',armor)<.38)
      for(const side of [-1,1])for(const y of [.33,.4,.46])for(const x of [-.075,0,.075]){
        const clearance=surface(chest,y,side,'z',armor,x)-surface(chest,y,side,'z',chest,x)
        assert.ok(clearance>.001 && clearance<.08,`panel fit: ${[cut,level,distance,side,x,y,clearance]}`)
      }
    }
  }
})

test('helmet shells cover the hair but only the full visor occludes the face',()=>{
  for(const cut of ['male','female'] as const)for(const level of [1,2,3]){
    const pilot=new Pilot(library),p=actor(cut,level)
    for(const distance of [2,36]){
      pilot.update(p,1/60,1,distance,state)
      const parts=visible(pilot.root),head=pilot.helmet
      const shell=parts.find(m=>m.name==='helmet'+level)!
      for(const side of [-1,1])for(const x of [-.04,0,.04]){
        assert.ok(surface(head,.075,side,'z',shell,x)>surface(head,.075,side,'z',head,x))
      }
      const front=probe(head,-.033,-1,'z').intersectObjects([head,shell],false)[0]
      assert.equal(front?.object.id,level===3?shell.id:head.id)
    }
  }
})

test('leaning and crouching keep sleeve caps joined and both cuts on the same camera and sockets',()=>{
  for(const stance of ['stand','crouch'] as const)for(const lean of [-1,1]){
    const sockets=(['male','female'] as const).map(cut=>{
      const p={...actor(cut,3),stance,lean},before=structuredClone(p)
      const view=new ViewModel(library)
      const poses=[2,36].map(distance=>{
        const pilot=new Pilot(library)
        pilot.update(p,1/60,1,distance,state)
        const parts=visible(pilot.root)
        const chest=parts.find(m=>m.userData.garment==='jacket')!
        const sleeves=parts.filter(m=>m.userData.garment==='sleeve')
        assert.equal(sleeves.length,2)
        for(const sleeve of sleeves){
          const side=Math.sign(chest.worldToLocal(sleeve.getWorldPosition(new T.Vector3())).x)
          assert.ok(surface(chest,.485,side,'x')+surface(chest,.485,-side,'x',sleeve)>.005)
        }
        const head=pilot.helmet.getWorldPosition(new T.Vector3())
        assert.ok(Math.abs(head.x-eye(p).x)<1e-6 && Math.abs(head.y-eye(p).y)<1e-6)
        return parts.filter(m=>m.userData.garment).map(m=>m.matrixWorld.toArray())
      })
      assert.deepEqual(poses[0],poses[1])
      view.render({clearDepth(){},render(){}},p,16/9,0,1/60,1,state)
      const foreground=visible(view.scene)
      assert.equal(foreground.filter(m=>m.userData.garment==='glove').length,2)
      const ray=new T.Raycaster()
      ray.setFromCamera(new T.Vector2(0,0),view.camera)
      assert.equal(ray.intersectObjects(foreground,false).length,0)
      assert.deepEqual(p,before)
      return [eye(p),poses[0],foreground.map(m=>m.matrixWorld.toArray())]
    })
    assert.deepEqual(sockets[0],sockets[1])
  }
})
