import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Mesh,MeshBasicMaterial,Vector3} from 'three'
import {createGame,eye,world,type Box,type Player} from '@rift/game'
import {clearLean} from '../../../packages/game/src/collision.js'
import {windowTrim} from '../src/scene/windowTrim.js'
import {hood} from '../src/scene/gear.js'
import {Models,Pilot} from '../src/scene/pilot.js'

const state=createGame({mode:'training',seed:14,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
const boxes=world('training').boxes
const sill=boxes.find(b=>b.kind==='sill'&&b.w>2)!
const jamb=boxes.find(b=>b.kind==='wall'&&b.z===sill.z&&b.y===sill.y&&Math.abs(b.x-sill.x)<sill.w)!
const walls=boxes.filter(b=>b.kind==='fence'&&b.h<=1.3&&b.d>b.w)
const material=new MeshBasicMaterial()
const hoodMesh=hood().mesh(material)
// Exercise the real head, equipment placement, animation and transforms;
// skip unrelated clothes and canvas textures in the Node test environment.
const models={
  get:(key:string)=>key==='hood'?hoodMesh.clone():new Mesh(),
  meshes:new Map(),material,textile:material,gear:Models.prototype.gear,tailor(){}
} as unknown as Models

function helper(obstacle:Box,stance:Player['stance'],lean:number,pitch:number,level:number,gap=.325){
  const {x,y,z,w,d}=obstacle
  const alongZ=w>d
  const actor:Player={...state.players[0],stance,motion:'ground',pitch,slot:0,slots:[],pack:0,
    x:alongZ?x:x-w/2-gap,y,z:alongZ?z+d/2+gap:z,yaw:alongZ?0:Math.PI/2,
    helmet:{level,hp:100},armor:{level:0,hp:0}}
  actor.lean=clearLean(state,actor,lean)
  assert.equal(actor.lean,lean)
  return actor
}

function pose(p:Player,distance:number,guard=true){
  const pilot=new Pilot(models)
  pilot.update(p,1/60,1,distance,guard?state:undefined)
  pilot.root.updateMatrixWorld(true)
  return pilot.helmet
}

function penetrates(head:Mesh,b:Box){
  const box=new Box3(new Vector3(b.x-b.w/2,b.y,b.z-b.d/2),new Vector3(b.x+b.w/2,b.y+b.h,b.z+b.d/2))
  const v=new Vector3()
  let inside=false
  head.traverseVisible(m=>{
    if(!(m instanceof Mesh))return
    const pos=m.geometry.getAttribute('position')
    for(let i=0;i<pos.count;i++)if(box.containsPoint(v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld))){
      inside=true
      return
    }
  })
  return inside
}

test('both lean directions keep actual animated hoods and shells clear of the jamb, sill and low walls',()=>{
  assert.ok(walls.length>=2)
  for(const b of [sill,jamb,...walls]){
    const repro=helper(b,'crouch',1,-.65,3)
    assert.ok(penetrates(pose(repro,2,false),b),'the original animation should intersect the fixture')
    for(const stance of ['stand','crouch'] as const)for(const side of [-1,1])for(const pitch of [-.65,0,.65])for(const level of [0,1,2,3]){
      const p=helper(b,stance,side,pitch,level)
      const before=eye(p)
      const local=pose(p,2),remote=pose(structuredClone(p),42)
      assert.equal(penetrates(local,b),false,[b.id,stance,side,pitch,level].join('/'))
      if(b===sill||b===jamb)for(const trim of windowTrim(sill))assert.equal(penetrates(local,trim),false)
      assert.deepEqual(remote.matrixWorld.elements,local.matrixWorld.elements)
      assert.deepEqual(eye(p),before)
      const center=local.getWorldPosition(new Vector3())
      assert.ok(Math.abs(center.y-before.y)<1e-6)
      assert.ok(Math.abs(b.w>b.d?center.x-before.x:center.z-before.z)<1e-6)
    }
  }
})

test('nothing is hidden or pulled back when the head clears the sill or moves away',()=>{
  for(const side of [-1,1])for(const p of [helper(sill,'stand',side,0,3),helper(jamb,'crouch',side,0,3,1.2)]){
    const head=pose(p,2)
    assert.equal(head.visible,true)
    assert.deepEqual(head.matrixWorld.elements,pose(p,2,false).matrixWorld.elements)
  }
})

test('the extended window lip and jambs also clear head equipment when looking along the opening',()=>{
  const other=boxes.find(b=>b.kind==='sill'&&b.d>b.w)!
  for(const window of [sill,other])for(const side of [-1,1])for(const pitch of [-.4,0,.4]){
    const p=helper(window,'crouch',side,pitch,3)
    const axis=window.w>window.d?'x':'z'
    const edge=window[axis]+side*Math.max(window.w,window.d)/2
    p[axis]+=edge-eye(p)[axis]
    const head=pose(p,2)
    for(const trim of windowTrim(window))assert.equal(penetrates(head,trim),false)
  }
})
