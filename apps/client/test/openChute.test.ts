import test from 'node:test'
import assert from 'node:assert/strict'
import {LineSegments,Mesh,Vector3} from 'three'
import {createGame,neutral,steerFlight,type Player} from '@rift/game'
import {Pilot,type Models} from '../src/scene/pilot.js'

const scene=createGame({mode:'training',teamSize:1,seed:6,bots:false,difficulty:'normal'},
  [{name:'Pilot',id:'pilot',team:0}])
const initial=scene.players[0]

// Use the live rig, including its two-bone IK, without a WebGL context.
function rig(){
  const parts:Mesh[]=[],hands:Mesh[]=[],sail=new Mesh()
  const models={
    get(id:string){
      const mesh=new Mesh()
      parts.push(mesh)
      if(id==='glove')hands.push(mesh)
      return mesh
    },
    wing:()=>sail,tool:()=>new Mesh(),tailor:()=>{}
  } as unknown as Models
  const pilot=new Pilot(models)
  const p:Player={...initial,motion:'chute',slot:0,yaw:.41,helmet:{...initial.helmet,level:0},
    armor:{...initial.armor,level:0},pack:0}
  function pose(deploy:number,bank:number,trim:number,time:number){
    p.deploy=deploy
    p.wing={bank,turn:bank*.9,rate:bank*2,swing:-.87*bank,trim}
    pilot.update(p,1/60,time)
    pilot.root.updateMatrixWorld(true)
    assert.equal(pilot.root.rotation.y,-p.yaw-p.wing.turn)
    const lines=sail.parent!.children.find(o=>o instanceof LineSegments)!
    const points=lines.geometry.getAttribute('position')
    return {lines,points,local:[...parts,sail].map(m=>m.matrix.toArray())}
  }
  return {pilot,p,sail,hands,pose}
}

test('turning under canopy rotates the pilot and sail together without pulling either side',()=>{
  const straight=rig(),left=rig(),right=rig()
  for(let frame=0;frame<=72;frame++){
    const deploy=Math.min(1,frame/48),time=frame/60,trim=Math.sin(frame/19)
    const neutral=straight.pose(deploy,0,trim,time)
    for(const [index,model] of [left,right].entries()){
      const pose=model.pose(deploy,index?1:-1,trim,time)
      assert.deepEqual(pose.local,neutral.local)
      assert.deepEqual(pose.points.array,neutral.points.array)
    }
  }
})

test('bank sweeps the canopy toward the turn around a fixed harness; both wrists stay attached in world space',()=>{
  for(const side of [-1,1]){
    const {pilot,p,sail,hands,pose}=rig()
    const {points,lines}=pose(1,side,.85,1)
    const span=new Vector3(1,0,0).transformDirection(sail.matrixWorld)
    const degrees=-Math.asin(span.y)*180/Math.PI
    assert.ok(side*degrees>35&&side*degrees<50)
    const pivot=new Vector3(0,.92,0).applyMatrix4(pilot.root.matrixWorld)
    assert.ok(pivot.distanceTo(new Vector3(p.x,p.y+.92,p.z))<1e-6)
    const centre=sail.getWorldPosition(new Vector3()).sub(pivot)
    const yaw=p.yaw+p.wing!.turn
    assert.ok(side*centre.dot(new Vector3(Math.cos(yaw),0,Math.sin(yaw)))>2.5)
    for(let i=0;i<points.count;i+=2){
      const grip=new Vector3().fromBufferAttribute(points,i).applyMatrix4(lines.matrixWorld)
      const wrist=hands[i<points.count/2?0:1].getWorldPosition(new Vector3())
      assert.ok(grip.distanceTo(wrist)<1e-6)
    }
    p.motion='ground'
    pilot.update(p,1/60,1.1)
    assert.equal(pilot.root.rotation.z,0)
    assert.equal(pilot.root.position.distanceTo(p),0)
  }
})

test('live steering banks during inflation, settles on release and levels before touchdown',()=>{
  const {p,pilot}=rig()
  p.y=initial.y+80
  p.deploy=0
  const input=neutral(),dt=1/30
  let time=0
  function tick(axis:number){
    input.moveX=axis
    steerFlight(scene,p,input,dt,false)
    const before={...p.wing}
    pilot.update(p,dt,time+=dt,0,scene)
    assert.deepEqual(p.wing,before)
    return -pilot.root.rotation.z*180/Math.PI
  }
  for(let i=0;i<19;i++)tick(1)
  assert.ok(tick(1)>30&&p.deploy<1)
  for(let i=0;i<12;i++)tick(1)
  assert.ok(tick(1)>40)
  const release=tick(0)
  assert.ok(release>30&&release<42)
  for(let i=0;i<30;i++)tick(0)
  assert.ok(Math.abs(tick(0))<1)
  for(let i=0;i<30;i++)tick(-1)
  assert.ok(tick(-1)<-40)
  for(let i=0;i<=45;i++){
    p.y=initial.y+6-i*.13
    tick(-1)
  }
  assert.ok(Math.abs(tick(-1))<1)
})

test('opening retains inflation and pitch, with each visible riser attached to its solved hand',()=>{
  const {hands,sail,pose,pilot,p}=rig()
  let width=0
  for(let frame=0;frame<=60;frame++){
    const deploy=Math.min(1,frame/48)
    const {lines,points}=pose(deploy,1,0,frame/60)
    assert.equal(sail.parent!.visible,deploy>.035)
    if(!sail.parent!.visible)continue
    assert.ok(sail.scale.x>=width)
    width=sail.scale.x
    assert.equal(lines.visible,deploy>.14)
    if(!lines.visible)continue
    assert.equal(points.count,56)
    for(let i=0;i<points.count;i+=2){
      const grip=new Vector3().fromBufferAttribute(points,i)
      const end=new Vector3().fromBufferAttribute(points,i+1)
      const hand=hands[grip.x<0?0:1]
      assert.ok(grip.distanceTo(hand.position)<1e-6)
      assert.ok(end.y>grip.y&&end.x*grip.x>0)
    }
  }
  assert.equal(width,1)
  pose(1,-1,1,1.1)
  const forward=sail.position.z
  pose(1,1,-1,1.2)
  assert.ok(sail.position.z>forward)
  p.motion='ground'
  pilot.update(p,1/60,1.3)
  assert.ok(!sail.parent!.visible)
})
