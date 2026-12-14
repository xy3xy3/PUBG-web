import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Mesh,PerspectiveCamera,Vector3} from 'three'
import {createGame,eye,ground,trace,world,type Player} from '@rift/game'
import {cameraSides,parsePrefs,preferences} from '../src/controls.js'
import {cameraEye,cameraReach,coverContact,coverMarker,leftShoulderWeight,pivotHeight,rememberShoulder,type ShoulderHistory} from '../src/camera.js'

const s=createGame({mode:'training',seed:1,bots:false,difficulty:'normal',teamSize:1},[{id:'me',name:'Player',team:0}])

test('crossing the west container corner never snaps the camera or clips the box',()=>{
  for(const fps of [30,60,120])for(const angle of [57,59])for(const reverse of [false,true]){
    const yaw=angle*Math.PI/180
    const offset=new Vector3(.67,.315,2.55).applyAxisAngle(new Vector3(0,1,0),-yaw)
    let reach=Infinity,worst=0,nearest=Infinity
    for(let i=0;i<=2*fps;i++){
      const d=(reverse?2-i/fps:i/fps)*3
      const center=new Vector3(-14.58+d*Math.sin(yaw),5.16,-16.34-d*Math.cos(yaw))
      const next=cameraReach(s,center,offset,reach,1/fps)
      assert.ok(next<=trace(s,center,center.clone().add(offset),.11))
      if(i)worst=Math.max(worst,Math.abs(next-reach))
      nearest=Math.min(nearest,next)
      reach=next
    }
    assert.ok(nearest>.68&&nearest<1.45)
    assert.ok(worst*fps<15,`${fps} Hz: ${worst}m jump`)
  }
})

test('cover contact appears on the correct side only while the camera sees beyond the edge',()=>{
  for(const side of [-1,1]){
    const cam=new PerspectiveCamera(60,1.5,.043,2800)
    const forward=new Vector3(0,0,-1)
    const sample=(x:number)=>{
      const center=new Vector3(13+x*side,5.16,-7.52)
      cam.position.copy(center).add(new Vector3(.54*side,.094,1.73))
      cam.lookAt(center.clone().addScaledVector(forward,42))
      return coverContact(s,center,forward,cam)
    }
    assert.equal(sample(0),null)
    const point=sample(1)?.point
    assert.ok(point&&point.project(cam).x*side<0)
    let previous=1
    for(let i=0;i<40;i++){
      const cue=sample(.85+i*.01)?.point
      assert.ok(cue&&Math.abs(cue.x-13)<=1.25)
      const x=cue.project(cam).x
      if(i)assert.ok(Math.abs(x-previous)<.016)
      previous=x
    }
    assert.equal(sample(1.5),null)
  }
})

test('a close cover marker clears the animated helmet on both shoulders, or hides without space',()=>{
  const head=new Mesh(new BoxGeometry(.22,.27,.24))
  const helmet=new Mesh(new BoxGeometry(.402,.34,.42))
  head.add(helmet)
  for(const [width,height] of [[960,660],[844,390]])for(const side of [-1,1]){
    const cam=new PerspectiveCamera(60,width/height,.043,2800)
    const forward=new Vector3(0,0,-1)
    for(const offset of [.85,1,1.15,1.21,1.24]){
      const center=new Vector3(13+offset*side,5.16,-7.64)
      head.position.copy(center)
      head.rotation.z=-side*.25
      cam.position.copy(center).add(new Vector3(.54*side,.094,1.73))
      cam.lookAt(center.clone().addScaledVector(forward,42))
      const contact=coverContact(s,center,forward,cam)
      assert.ok(contact)
      const marker=coverMarker(s,cam,contact,head,height)
      assert.ok(marker)
      const vertices=helmet.geometry.getAttribute('position')
      for(let i=0;i<vertices.count;i++){
        const v=new Vector3().fromBufferAttribute(vertices,i).applyMatrix4(helmet.matrixWorld).project(cam)
        const dx=(marker.x-.5-v.x*.5)*side*width
        const dy=(.5-v.y*.5-marker.z)*height
        assert.ok(dx>8||dy>8)
      }
      helmet.scale.setScalar(4)
      assert.equal(coverMarker(s,cam,contact,head,height),null)
      helmet.scale.setScalar(1)
    }
  }
})

test('a clear view stays at its natural distance and a new obstruction stops it immediately',()=>{
  const offset=new Vector3(.67,.315,2.55)
  const full=cameraReach(s,new Vector3(-13,5.16,-7.5),offset,Infinity,1/60)
  assert.ok(Math.abs(full-offset.length()+.065)<.001)
  const blocked=cameraReach(s,new Vector3(-13,5.16,-16.5),offset,full,1/60)
  assert.ok(blocked>0&&blocked<.5)
})


test('a standing helper lowers the camera on land only and returns to the original stance',()=>{
  const p:Player={...s.players[0],stance:'stand',motion:'ground',task:null}
  const before=eye(p)
  const task={kind:'revive',time:1,duration:4}
  assert.deepEqual(cameraEye(p),before)
  p.task=task
  assert.deepEqual(cameraEye(p),eye({...p,stance:'crouch'}))
  assert.equal(p.stance,'stand')
  for(const pose of [{stance:'prone'},{stance:'crouch'},{motion:'swim'},{down:true}] as const){
    const helper={...p,...pose}
    assert.deepEqual(cameraEye(helper),eye(helper))
  }
  p.task=null
  assert.deepEqual(cameraEye(p),before)
})

test('when dropping under a stair tread the camera pivot never starts above it',()=>{
  const br=createGame({...s.config,mode:'br'},[{id:'p',name:'P',team:0}])
  const tread=world('br').boxes.find(b=>b.kind==='step'&&b.y-ground('br',b.x,b.z)>1.35)!
  const origin={x:tread.x,z:tread.z,y:tread.y-.25}
  const height=pivotHeight(br,origin,tread.y+.6)
  assert.ok(height>origin.y&&height<tread.y-.11)
  assert.equal(pivotHeight(br,origin,origin.y-.15),origin.y-.15)
  assert.equal(pivotHeight(s,{x:-13,y:5.16,z:-7.5},6.35),6.35)
})

test('third-person shoulder preference survives export and legacy settings follow lean',()=>{
  const prefs=preferences()
  for(const cameraSide of cameraSides){
    const raw=JSON.stringify({...prefs,cameraSide})
    assert.equal(parsePrefs(raw).cameraSide,cameraSide)
    assert.equal(parsePrefs(raw,true).cameraSide,cameraSide)
  }
  for(const cameraSide of [undefined,'unknown']){
    assert.equal(parsePrefs(JSON.stringify({...prefs,cameraSide}),true).cameraSide,'follow')
  }
  for(const lean of [-1,-.4,0,.4,1]){
    assert.equal(leftShoulderWeight('right',lean),0)
    assert.equal(leftShoulderWeight('left',lean),1)
    assert.equal(leftShoulderWeight('follow',lean),lean<0?-lean:0)
  }
})


test('third-person shoulder history preserves the selected side across neutral, scope and FPP',()=>{
  let history:ShoulderHistory={peek:0,aim:0}
  history=rememberShoulder(history,-1,true,'hip')
  assert.deepEqual(history,{peek:1,aim:0})
  assert.equal(leftShoulderWeight('lastPeek',0,history),1)
  assert.equal(leftShoulderWeight('lastAim',0,history),0)
  history=rememberShoulder(history,-.9,true,'shoulder')
  assert.deepEqual(history,{peek:1,aim:1})
  for(const [lean,thirdPerson,aim] of [[0,true,'hip'],[.03,true,'shoulder'],[1,true,'ads'],[1,false,'shoulder']] as const){
    assert.equal(rememberShoulder(history,lean,thirdPerson,aim),history)
  }
  history=rememberShoulder(history,1,true,'hip')
  assert.equal(leftShoulderWeight('lastPeek',0,history),0)
  assert.equal(leftShoulderWeight('lastAim',0,history),1)
  history=rememberShoulder(history,.8,true,'shoulder')
  assert.equal(leftShoulderWeight('lastAim',0,history),0)
})
