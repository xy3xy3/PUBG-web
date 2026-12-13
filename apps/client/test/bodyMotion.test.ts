import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,type Player} from '@rift/game'
import {BodyMotion} from '../src/scene/bodyMotion.js'

function rig(props:Partial<Player>={}){
  const state=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:2},[{name:'Pilot',id:'p',team:0}])
  const p=Object.assign(state.players[0],props)
  const root=new T.Group(),chest=new T.Mesh(),head=new T.Mesh()
  const boots:T.Mesh[]=[]
  const models={get(id:string){
    const mesh=new T.Mesh()
    if(id==='boot')boots.push(mesh)
    return mesh
  }}
  const body=new BodyMotion(models,root,'training')
  let time=0
  const tick=(dt=1/60)=>{
    p.x+=p.vx*dt
    p.z+=p.vz*dt
    time+=dt
    body.update(p,dt,time,chest,head,false)
    return body
  }
  return {p,chest,head,boots,tick,body}
}

test('the moving collar stays anchored inside both jacket and hood throughout a lean',()=>{
  for(const stance of ['stand','crouch'] as const){
    const {p,chest,head,tick}=rig({stance,vx:2})
    for(let i=0;i<120;i++){
      p.lean=Math.sin(i*Math.PI/30)
      p.pitch=Math.cos(i*Math.PI/20)*.85
      tick()
      const neck=chest.children[0]
      neck.updateMatrix()
      const end=new T.Vector3(0,1,0).applyMatrix4(neck.matrix)
      assert.ok(end.distanceTo(head.position)<.06)
      assert.ok(neck.position.distanceTo(new T.Vector3(0,.535,0))<.001)
      assert.ok(neck.scale.y>.02&&neck.scale.y<.55)
    }
  }
})

test('the left collar follows the head through standing and crouched strafes',()=>{
  for(const stance of ['stand','crouch'] as const)for(const vx of [0,-2.4,2.4]){
    const {chest,tick}=rig({stance,vx,lean:-1,aim:'shoulder'})
    for(let i=0;i<120;i++){
      tick()
      const span=chest.children[0].scale.y
      assert.ok(span>.09&&span<.19,`${stance} ${vx}: ${span}`)
    }
  }
})

test('faster ground travel lengthens steps and lifts the heel, strafing keeps the ankles apart',()=>{
  const maxima=[]
  for(const speed of [1.65,3.5,6.3]){
    const {tick,body,boots}=rig({vz:-speed})
    let high=0
    for(let i=0;i<90;i++){
      tick()
      high=Math.max(high,boots[0].position.y)
    }
    maxima.push([high,body.pace])
  }
  for(const index of [0,1])assert.ok(maxima[0][index]<maxima[1][index]&&maxima[1][index]<maxima[2][index])
  for(const vx of [3.5,-3.5]){
    const {tick,boots}=rig({vx})
    for(let i=0;i<90;i++){
      tick()
      assert.ok(boots[1].position.x>boots[0].position.x+.12)
    }
  }
})

test('step cadence survives frame-rate changes and a reversal settles gradually',()=>{
  for(const hz of [30,60,120]){
    const {p,body,tick}=rig({vz:-3.5})
    for(let i=0;i<hz;i++)tick(1/hz)
    assert.ok(Math.abs(body.phase-(3.5/body.pace)%1)<1e-6)
    p.vz=3.5
    tick(1/hz)
    assert.ok(Math.abs(body.front)<1)
    for(let i=0;i<hz;i++)tick(1/hz)
    assert.ok(body.front<-.99)
  }
})

test('crouch transitions keep stepping with no forced low pose, airborne knockback stays distinct',()=>{
  const {p,body,tick,boots,chest}=rig({stance:'crouch',stanceShift:1,vz:-2.7})
  tick()
  const phase=body.phase
  assert.ok(chest.position.y>.4&&chest.position.y<.62)
  assert.ok(body.walk>.9)
  p.stance='stand'
  tick()
  assert.ok(body.phase>phase)
  assert.ok(body.crouch>0&&body.crouch<1)
  for(let i=0;i<35;i++)tick()
  assert.ok(body.crouch<.001&&chest.position.y>.72)
  p.motion='air'
  p.launched=.7
  for(let i=0;i<18;i++)tick()
  assert.ok(body.launched>.98&&boots[1].position.y>.55)
})

test('Shift changes the flight posture independently of a ground sprint',()=>{
  const dive=rig({motion:'fall',pitch:0,sprint:true,vz:-9})
  const flat=rig({motion:'fall',pitch:0,sprint:false,vz:-9})
  dive.tick()
  flat.tick()
  assert.ok(dive.chest.rotation.x<flat.chest.rotation.x)
  assert.equal(dive.body.sprint,0)
  const wing={trim:1,bank:0,turn:0,swing:0,rate:0}
  const push=rig({motion:'chute',wing})
  const pull=rig({motion:'chute',wing:{...wing,trim:-1}})
  push.tick()
  pull.tick()
  assert.ok(push.chest.rotation.x<pull.chest.rotation.x)
  assert.ok(push.boots[0].position.z>pull.boots[0].position.z)
})

test('the legs tuck at the apex and stretch for landing, independent of playback age',()=>{
  const poses=[5,0,-5].map(vy=>{
    const {tick,boots}=rig({motion:'air',vy})
    tick()
    return boots.map(boot=>boot.position.clone())
  })
  const [rise,apex,descent]=poses
  assert.ok(rise[1].y>rise[0].y+.14)
  assert.ok(apex[0].y>rise[0].y+.12)
  assert.ok(descent[1].y<apex[1].y-.18)
  assert.ok(Math.abs(descent[0].z-descent[1].z)<Math.abs(rise[0].z-rise[1].z))
})
