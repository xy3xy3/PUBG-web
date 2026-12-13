import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three'
import {createGame,eye,trace,type Player,type State} from '@rift/game'
import {cameraReach,compressedView,coverMarker,followArm,type coverContact} from '../src/camera.js'
import {Renderer,type View} from '../src/render.js'
import {Models,Pilot} from '../src/scene/pilot.js'

const state=createGame({mode:'training',seed:14,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
const material=new MeshBasicMaterial()
// Real animated clothing and head meshes, but no GL textures or auxiliary props.
const models={meshes:new Map(),material,textile:material,near:material,
  get:Models.prototype.get,gear:Models.prototype.gear,tailor:Models.prototype.tailor,
  tool:()=>new Mesh(),cell:()=>null} as unknown as Models

function scene(width:number,height:number,overrides:Partial<Player>={},settings:Partial<View>={}){
  const camera=new PerspectiveCamera(65,width/height,.043,2800)
  // Exercise the production frame rather than duplicating FOV, convergence,
  // lean or collision math. Skip only the GPU constructor.
  const rig=Object.assign(Object.create(Renderer.prototype),{camera,stride:0,angle:0}) as {
    frame(s:State,p:Player,v:View,dt:number):{first:boolean;contact:ReturnType<typeof coverContact>}
  }
  const p={...state.players[0],yaw:0,pitch:0,...overrides}
  const v:View={fov:69,fpp:false,yaw:p.yaw,pitch:p.pitch,zoom:1,quality:'low',shadows:false,distance:200,scale:1,aa:false,post:false,...settings}
  const frame=()=>rig.frame(state,p,v,1/60)
  const initial=frame()
  const pilot=new Pilot(models)
  pilot.update(p,1/60,1,2,state)
  pilot.root.updateMatrixWorld(true)
  const head=pilot.helmet
  const center=head.getWorldPosition(new Vector3()).project(camera)
  const waist=head.parent!.getWorldPosition(new Vector3()).project(camera)
  const vtx=new Vector3()
  let top=1,minX=1,maxX=0
  head.traverseVisible(m=>{
    if(!(m instanceof Mesh))return
    const points=m.geometry.getAttribute('position')
    for(let i=0;i<points.count;i++){
      vtx.fromBufferAttribute(points,i).applyMatrix4(m.matrixWorld).project(camera)
      minX=Math.min(minX,.5+vtx.x*.5)
      maxX=Math.max(maxX,.5+vtx.x*.5)
      top=Math.min(top,.5-vtx.y*.5)
    }
  })
  return {head,top,minX,maxX,x:.5+center.x*.5,hip:.5-waist.y*.5,initial,frame,camera,v,p}
}

test('the walking view keeps the hood below the horizon and the waist in frame',()=>{
  for(const pose of [{},{stance:'crouch'},{sprint:true,vz:-6}] as const){
    const shot=scene(1600,900,pose)
    assert.equal(shot.initial.first,false)
    assert.ok(shot.x>.41&&shot.x<.48)
    assert.ok(shot.top>.5&&shot.top<.66)
    assert.ok(shot.hip>.76&&shot.hip<1)
    assert.ok(shot.maxX<.5)
  }
})

test('portrait and landscape retain the whole hood on both shoulders, including custom FOV',()=>{
  for(const [w,h] of [[1600,900],[844,390],[390,844],[320,844]])for(const fov of [50,69,100]){
    for(const side of ['left','right'] as const)for(const pitch of [-.55,0,.35]){
      const shot=scene(w,h,{aim:'shoulder',pitch,helmet:{level:3,hp:100}},{cameraSide:side,fov})
      assert.equal(shot.initial.first,false)
      assert.ok(shot.minX>.01&&shot.maxX<.99,[w,h,fov,side,pitch,shot.minX,shot.maxX].join('/'))
      assert.ok(side==='left'?shot.x>.5:shot.x<.5)
    }
  }
})

test('both cover cues survive the actual shoulder pose, first-person toggle and return',()=>{
  for(const [w,h] of [[960,660],[844,390],[390,844]])for(const [lean,x] of [[-1,12.38],[1,13.51]]){
    const shot=scene(w,h,{aim:'shoulder',x,y:3.5,z:-7.52,lean})
    const {camera,head,frame,v}=shot
    for(const fpp of [false,true,false]){
      v.fpp=fpp
      for(let i=0;i<40;i++)frame()
      const {first,contact}=frame()
      assert.equal(first,fpp)
      if(fpp){assert.equal(contact,null);continue}
      const dot=contact&&coverMarker(state,camera,contact,head,h)
      assert.ok(dot&&(dot.x-.5)*lean<0)
    }
    const origin=eye(shot.p)
    assert.ok(camera.position.distanceTo(origin)>.77)
  }
})

test('new boom geometry clears a container and cannot chatter at the body transition',()=>{
  let compressed=false
  const samples=[.8,.67,.70,.66,.73,.78,.74].map(d=>compressed=compressedView(d,compressed))
  assert.deepEqual(samples,[false,true,true,true,true,false,false])
  for(const hz of [30,60,120])for(const left of [0,1]){
    const yaw=59*Math.PI/180
    const offset=followArm(16/9,69,0,1.66,0,left,0).applyAxisAngle(new Vector3(0,1,0),-yaw)
    let reach=Infinity,shortest=Infinity
    for(let frame=0;frame<=hz*4;frame++){
      const d=Math.abs(2-frame/hz)*3
      const center=new Vector3(-14.58+d*Math.sin(yaw),5.16,-16.34-d*Math.cos(yaw))
      const next=cameraReach(state,center,offset,reach,1/hz)
      assert.ok(next<=trace(state,center,center.clone().add(offset),.11))
      if(frame)assert.ok(Math.abs(next-reach)*hz<10)
      shortest=Math.min(next,shortest)
      reach=next
    }
    assert.ok(shortest<offset.length()-.15)
    assert.ok(reach>offset.length()-.13)
  }
})
