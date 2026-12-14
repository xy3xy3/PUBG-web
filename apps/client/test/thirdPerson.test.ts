import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three'
import {createGame,eye,neutral,stanceBlend,step,terrainHeight,trace,type Player,type State} from '@rift/game'
import {LocalFrames} from '../src/frames.js'
import {cameraReach,compressedView,coverMarker,followArm,type coverContact} from '../src/camera.js'
import {AerialCamera} from '../src/aerialCamera.js'
import {Renderer,type View} from '../src/render.js'
import {Models,Pilot} from '../src/scene/pilot.js'
import {fabric,Parafoil} from '../src/scene/parafoil.js'

const state=createGame({mode:'training',seed:14,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
const material=new MeshBasicMaterial()
// Real animated clothing and head meshes, but no GL textures or auxiliary props.
const models={meshes:new Map(),material,textile:material,near:material,
  get:Models.prototype.get,gear:Models.prototype.gear,tailor:Models.prototype.tailor,
  tool:()=>new Mesh(),wing:()=>new Mesh(),cell:()=>null} as unknown as Models

function scene(width:number,height:number,overrides:Partial<Player>={},settings:Partial<View>={}){
  const camera=new PerspectiveCamera(65,width/height,.043,2800)
  // Exercise the production frame rather than duplicating FOV, convergence,
  // lean or collision math. Skip only the GPU constructor.
  const rig=Object.assign(Object.create(Renderer.prototype),{camera,stride:0,angle:0,aerialCamera:new AerialCamera()}) as {
    frame(s:State,p:Player,v:View,dt:number):{first:boolean;contact:ReturnType<typeof coverContact>}
  }
  const p={...state.players[0],yaw:0,pitch:0,...overrides}
  const v:View={fov:69,fpp:false,yaw:p.yaw,pitch:p.pitch,zoom:1,quality:'low',shadows:false,distance:200,scale:1,aa:false,post:false,...settings}
  const frame=(actor=p,dt=1/60)=>rig.frame(state,actor,v,dt)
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
  return {pilot,head,top,minX,maxX,x:.5+center.x*.5,hip:.5-waist.y*.5,initial,frame,camera,v,p}
}

test('first-person stays at the eye and keeps the same look direction through both leans',()=>{
  const yaw=.71,pitch=-.26
  const forward=new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
  for(const lean of [-1,0,1])for(const aim of ['hip','shoulder'] as const){
    const {camera,initial,p}=scene(1600,900,{yaw,pitch,lean,aim},{fpp:true})
    assert.ok(initial.first&&!initial.contact)
    assert.ok(camera.position.distanceTo(eye(p))<1e-6)
    assert.ok(camera.getWorldDirection(new Vector3()).distanceTo(forward)<1e-6)
  }
})

test('wide, ready, active hip and shoulder views progressively tighten the composition',()=>{
  const wide=scene(1600,900,{slot:0})
  const ready=scene(1600,900)
  const active=scene(1600,900,{trigger:true})
  const shoulder=scene(1600,900,{aim:'shoulder'})
  const shots=[wide,ready,active,shoulder]
  for(const [i,shot] of shots.entries()){
    assert.ok(!shot.initial.first&&shot.minX>0&&shot.maxX<.5)
    if(!i)continue
    const previous=shots[i-1]
    assert.ok(shot.camera.position.z<previous.camera.position.z-.03)
    assert.ok(shot.x<previous.x-.005)
    assert.ok(shot.maxX-shot.minX>previous.maxX-previous.minX)
  }
  active.p.trigger=false
  for(let i=0;i<60;i++)active.frame()
  assert.ok(active.camera.position.distanceTo(ready.camera.position)<.001)
  assert.ok(Math.abs(active.camera.fov-ready.camera.fov)<.01)
})

test('follow mirrors Q/E from the posed eye, with and without shoulder, even in portrait',()=>{
  for(const [w,h] of [[1600,900],[844,390],[390,844],[320,844]]){
    for(const aim of ['hip','shoulder'] as const){
      const left=scene(w,h,{lean:-1,aim}),right=scene(w,h,{lean:1,aim})
      assert.ok(left.minX>.5&&left.maxX<.99&&right.minX>.01&&right.maxX<.5)
      assert.ok(Math.abs(left.x+right.x-1)<.01)
      // The physical lean is asymmetric, so only compare the local camera arms.
      const a=left.camera.position.clone().sub(eye(left.p))
      const b=right.camera.position.clone().sub(eye(right.p))
      a.x*=-1
      assert.ok(a.x>0&&a.distanceTo(b)<.01)
      assert.ok(!left.initial.first&&!right.initial.first)
    }
  }
})

test('hip and both lean views retract immediately against cover and recover in open space',()=>{
  for(const lean of [-1,0,1])for(const aim of ['hip','shoulder'] as const){
    const {camera,frame,p}=scene(390,844,{x:-13,z:-22,lean,aim,trigger:true})
    const clear=camera.position.clone()
    p.z=-16.5
    const blocked=frame(),origin=eye(p)
    assert.ok(blocked.first&&!blocked.contact)
    assert.ok(camera.position.distanceTo(origin)<=trace(state,origin,camera.position,.11)+1e-6)
    p.z=-22
    for(let i=0;i<60;i++)frame()
    assert.ok(!frame().first)
    assert.ok(camera.position.distanceTo(clear)<.001)
  }
})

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

test('first-person follows the interpolated body pose on a 30 Hz simulation at all refresh rates',()=>{
  for(const hz of [30,60,120]){
    const s=structuredClone(state),frames=new LocalFrames(),player=s.players[0]
    const {camera,frame}=scene(1600,900,{}, {fpp:true})
    const height=(p:Player)=>{
      const b=stanceBlend(p)
      return p.y+1.66*b.stand+1.1*b.crouch+.49*b.prone
    }
    for(const to of ['crouch','prone','stand']){
      const input={...neutral(),crouch:to==='crouch',prone:to==='prone'}
      for(let n=0;n<30;n++){
        frames.capture(s)
        const start=height(player)
        step(s,{p:input},1/30)
        const end=height(player)
        for(let i=1;i<=hz/30;i++){
          const actor=frames.sample(s,i/hz,player.id).players[0]
          assert.ok(frame(actor,1/hz).first)
          const expected=start+(end-start)*i*30/hz
          assert.ok(Math.abs(camera.position.y-expected)<1e-5,hz+' Hz '+to+' @ '+n)
        }
        assert.equal(player.stanceVisual,undefined)
      }
      assert.ok(Math.abs(camera.position.y-eye(player).y)<1e-5)
    }
  }
})

test('a lower third-person stance frames the crouch more closely and pulls back for prone',()=>{
  const [standing,crouched,prone]=(['stand','crouch','prone'] as const).map(stance=>
    scene(1600,900,{stance}).camera.position)
  assert.ok(standing.y>crouched.y&&crouched.y>prone.y)
  assert.ok(crouched.z<standing.z&&standing.z<prone.z)
})

test('the visual eye stays under low ceilings during the first frames of a stance change',()=>{
  for(const [stance,z,ceiling] of [['crouch',5,1.47],['prone',-7,.88]] as const){
    for(const fpp of [true,false]){
      const {camera,p}=scene(1600,900,{x:-52,z,stance,
        stanceTransition:{crouch:0,prone:0,elapsed:.01,duration:.5}},{fpp})
      assert.ok(camera.position.y<=p.y+ceiling-.1)
      assert.ok(camera.position.y>p.y)
    }
  }
})

test('portrait and landscape retain the whole hood on both shoulders, including custom FOV',()=>{
  for(const [w,h] of [[1600,900],[844,390],[390,844],[320,844]])for(const fov of [50,69,100]){
    for(const stance of ['stand','crouch','prone'] as const){
      for(const side of ['left','right'] as const)for(const pitch of [-.55,0,.35]){
        const shot=scene(w,h,{aim:'shoulder',stance,pitch,helmet:{level:3,hp:100}},{cameraSide:side,fov})
        const view=[w,h,fov,stance,side,pitch,shot.minX,shot.maxX].join('/')
        assert.equal(shot.initial.first,false)
        assert.ok(shot.minX>.01&&shot.maxX<.99,view)
        assert.ok(shot.minX>.5||shot.maxX<.5||shot.top>.5,view)
        assert.ok(side==='left'?shot.x>.5:shot.x<.5)
      }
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


test('a pilot can look up under the canopy close to landing without sinking the camera into terrain',()=>{
  const x=0,z=21
  const y=terrainHeight(state,x,z)+1
  const {p,camera}=scene(1440,900,{x,y,z,motion:'chute',deploy:1,pitch:0},
    {pitch:1.4,aerialLookPitch:1.4})
  assert.equal(p.pitch,0)
  assert.ok(camera.rotation.x>1)
  assert.ok(camera.position.y>terrainHeight(state,camera.position.x,camera.position.z)+.04)
})

test('a local canopy camera follows the latest simulated heading without changing a remote pilot',()=>{
  const ground={x:0,z:21}
  const p:Partial<Player>={...ground,y:100,motion:'chute',deploy:1,
    wing:{turn:.04,bank:0,swing:0,rate:0,trim:0}}
  const heading=(camera:PerspectiveCamera)=>{
    const dir=camera.getWorldDirection(new Vector3())
    return Math.atan2(dir.x,-dir.z)
  }
  const remote=scene(1440,900,p).camera
  const local=scene(1440,900,p,{aerialTurn:.25}).camera
  assert.ok(Math.abs(heading(remote)-.04)<1e-6)
  assert.ok(Math.abs(heading(local)-.25)<1e-6)
  const falling=scene(1440,900,{...p,motion:'fall',wing:undefined},{aerialTurn:.25}).camera
  assert.ok(Math.abs(heading(falling))<1e-6)
})

test('freefall shows the horizon in a glide and a centred back below mid-frame in a steep dive',()=>{
  const actor:Partial<Player>={motion:'fall',x:0,y:100,z:21}
  for(const [w,h] of [[1600,900],[390,844]]){
    const glide=scene(w,h,actor)
    const dive=scene(w,h,{...actor,pitch:-1.5,sprint:true})
    assert.ok(glide.camera.rotation.x>-glide.camera.fov*Math.PI/360)
    assert.ok(dive.camera.rotation.x<-1.3)
    for(const {camera,p} of [glide,dive]){
      const back=new Vector3(p.x,p.y+1,p.z+.18).project(camera)
      assert.ok(Math.abs(back.x)<1e-5)
      const y=.5-.5*back.y
      assert.ok(y>.59&&y<.65)
      assert.ok(camera.position.z>p.z)
    }
  }
})

test('banked canopy keeps the horizon level; the approach reveals the landing surface and feet',()=>{
  const x=0,z=21
  for(const bank of [-1,1]){
    const wing={turn:0,bank,swing:bank,rate:0,trim:0}
    const actor:Partial<Player>={motion:'chute',deploy:1,x,y:100,z,wing}
    const high=scene(1600,900,actor)
    const low=scene(1600,900,{...actor,y:terrainHeight(state,x,z)+1})
    for(const {camera,p,frame} of [high,low]){
      for(let i=0;i<20;i++)frame()
      assert.equal(camera.rotation.z,0)
      const screenY=(height:number)=>.5-.5*new Vector3(p.x,p.y+height,p.z).project(camera).y
      assert.ok(screenY(1)>.6&&screenY(1)<.67)
      assert.ok(screenY(0)<.8)
      if(p.y===100)assert.ok(screenY(6.23)>.05&&screenY(6.23)<.2)
      else assert.ok(screenY(-1)<.95)
    }
    assert.ok(low.camera.rotation.x<high.camera.rotation.x-.1)
    assert.ok(low.camera.position.z<high.camera.position.z)
  }
})

test('narrow views retain the outer wing tip during a deep bank',()=>{
  const sail=new Mesh(fabric()),points=sail.geometry.getAttribute('position')
  const foil=new Parafoil({wing:()=>sail} as unknown as Models,[new Vector3(),new Vector3()])
  const tip=new Vector3(),axis=new Vector3(0,0,1)
  for(const [w,h] of [[390,844],[800,800],[880,800],[920,800]]){
    const wing={turn:0,bank:1,swing:1,rate:0,trim:-.55}
    const {camera,p}=scene(w,h,{motion:'chute',x:0,y:100,z:21,deploy:1,pitch:-.28,wing})
    foil.update(p)
    // Rotate the inflated wing around the harness in heading space.
    for(let i=0;i<points.count;i++){
      tip.fromBufferAttribute(points,i).applyMatrix4(sail.matrix)
      tip.y-=.92
      tip.applyAxisAngle(axis,-42*Math.PI/180).add(p)
      tip.y+=.92
      tip.project(camera)
      assert.ok(Math.abs(tip.x)<1&&Math.abs(tip.y)<1)
    }
  }
})

test('a running crouch pair dips the chase camera before the body, without rolling or pulsing the lens',()=>{
  for(const hz of [30,60,90]){
    const s=structuredClone(state),frames=new LocalFrames()
    const {pilot,frame,camera}=scene(1280,720,{pitch:-.16})
    const ys:number[]=[],heights:number[]=[]
    // Let go of W, press C, resume W and press C again two ticks later.
    for(let n=-30;n<18;n++){
      const input={...neutral(),sprint:true,pitch:-.16,moveZ:n===-1||n===0?0:1,crouch:n===0||n===1}
      if(n===0||n===2)input.actions.push('crouchPress')
      frames.capture(s)
      step(s,{p:input},1/30)
      for(let i=1;i<=hz/30;i++){
        const view=frames.sample(s,i/hz,'p'),p=view.players[0]
        frame(p,1/hz)
        pilot.update(p,1/hz,view.time,2,view)
        if(n< -1)continue
        const head=pilot.helmet.getWorldPosition(new Vector3()).project(camera)
        ys.push(.5-.5*head.y)
        heights.push(camera.position.y-p.y)
        assert.ok(Math.abs(camera.rotation.z)<.001&&Math.abs(camera.rotation.x+.16)<.015)
        assert.ok(Math.abs(camera.fov-73)<.25)
      }
    }
    const high=Math.min(...ys),low=Math.max(...ys)
    assert.ok(high>.39&&high<ys[0]-.04&&low>ys[0]+.02&&low<.8)
    assert.ok(ys.indexOf(high)<ys.indexOf(low))
    assert.ok(heights[0]-Math.min(...heights)>.25&&heights[0]-Math.min(...heights)<.56)
    assert.ok(Math.abs(heights[0]-heights.at(-1)!)<.05)
  }
})

test('chase-camera lead cannot lower a first-person eye or transfer to another pilot',()=>{
  const mover={stance:'crouch',stanceVisual:{crouch:.12,prone:0},vz:-4,crouchWindow:.19} as const
  for(const fpp of [true,false]){
    const shot=scene(1280,720,mover,{fpp}),control=scene(1280,720,{...mover,crouchWindow:undefined},{fpp})
    for(let i=0;i<4;i++){shot.frame();control.frame()}
    if(fpp)assert.ok(shot.camera.position.distanceTo(control.camera.position)<1e-5)
    else assert.ok(shot.camera.position.y<control.camera.position.y-.1)
    const next={...control.p,id:'next'}
    shot.frame(next)
    control.frame(next)
    assert.ok(shot.camera.position.distanceTo(control.camera.position)<1e-5)
  }
})

test('remembered shoulder changes render framing without inheriting another character’s preference',()=>{
  const view=scene(1280,720,{aim:'shoulder'},{cameraSide:'lastAim'})
  const {p,v,camera,frame}=view
  const settle=(actor=p)=>{for(let n=0;n<45;n++)frame(actor)}
  const baseRight=camera.position.x-p.x
  assert.ok(baseRight>.2)
  p.lean=-1
  settle()
  p.lean=0
  settle()
  assert.ok(camera.position.x-p.x<-.2)
  v.fpp=true
  p.lean=1
  settle()
  assert.ok(camera.position.distanceTo(eye(p))<.001)
  v.fpp=false
  p.lean=0
  settle()
  assert.ok(camera.position.x-p.x<-.2)
  settle({...p,id:'another-observer'})
  assert.ok(camera.position.x-p.x>.2)
})
