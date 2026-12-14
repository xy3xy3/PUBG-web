import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,LineSegments,Mesh,Vector3} from 'three'
import {createGame,neutral,steerFlight,type Player} from '@rift/game'
import {Pilot,retireSandboxPilots,type Models} from '../src/scene/pilot.js'
import {fabric} from '../src/scene/parafoil.js'
import {AerialCamera} from '../src/aerialCamera.js'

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
    assert.ok(Math.abs(pilot.root.rotation.y+p.yaw+p.wing.turn)<.130001)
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
    assert.equal(sail.parent!.visible,deploy>.16)
    if(!sail.parent!.visible)continue
    assert.ok(sail.scale.x>=width)
    width=sail.scale.x
    assert.equal(lines.visible,deploy>.27)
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

test('the lines load before the cells spread; the body swings beneath the steady wing only after an observed deployment',()=>{
  const {pilot,p,sail,pose}=rig()
  pose(.58,0,0,.58*.8)
  assert.ok(sail.scale.x<=.21)
  assert.ok(sail.getWorldPosition(new Vector3()).y>p.y+5.4)
  pose(.82,0,0,.82*.8)
  assert.equal(sail.scale.x,1)
  const fixed=sail.matrixWorld.clone()
  for(const time of [.8,1.38,2.4]){
    pose(1,0,0,time)
    if(time===.8)assert.ok(pilot.root.rotation.x<-.15)
    if(time===1.38)assert.ok(pilot.root.rotation.x>.35)
    if(time===2.4)assert.ok(Math.abs(pilot.root.rotation.x)<1e-6)
    const matrix=sail.matrixWorld.elements
    assert.ok(matrix.every((v,i)=>Math.abs(v-fixed.elements[i])<1e-6))
  }
  const spectator=rig()
  spectator.pose(1,0,0,1.38)
  assert.equal(spectator.pilot.root.rotation.x,0)
})

test('full A/D reversal sweeps across centre without snapping, the chase yaw follows the rig and release never rebounds',()=>{
  for(const hz of [30,60,90]){
    const {pilot,p}=rig(),camera=new AerialCamera(),input=neutral(),dt=1/hz
    p.y=initial.y+80
    p.deploy=1
    let last=0,peak=0,cross=0
    for(let i=0;i<4*hz;i++){
      input.moveX=i<hz?1:i<2*hz?-1:0
      steerFlight(scene,p,input,dt,false)
      pilot.update(p,dt,i*dt,0,scene)
      const {turn}=camera.sample(true,p.wing!.turn,80,1,dt)
      assert.ok(Math.abs(turn+p.yaw+pilot.root.rotation.y)<1e-6)
      assert.ok(Math.abs(turn-p.wing!.turn)<=.130001)
      const degrees=-pilot.root.rotation.z*180/Math.PI
      if(i===hz-1)assert.ok(degrees>40)
      if(i>=hz&&i<2*hz){
        peak=Math.max(peak,Math.abs(degrees-last)*hz)
        if(!cross&&degrees<=0)cross=(i-hz+1)*dt
      }
      if(i===2*hz-1)assert.ok(degrees<-40)
      if(i>=2*hz)assert.ok(degrees>=last&&degrees<=0)
      last=degrees
    }
    assert.ok(cross>.28&&cross<.38)
    assert.ok(peak<=152)
    assert.ok(Math.abs(last)<.01)
  }
})

test('a low turning canopy clears the landing plane across trim extremes and levels only on final approach',()=>{
  const points=fabric().getAttribute('position'),vertex=new Vector3()
  for(const side of [-1,1])for(const trim of [-1,0,1]){
    const {p,pilot,sail}=rig()
    p.wing={bank:side,trim,turn:1,rate:0,swing:side}
    p.deploy=1
    for(let i=0;i<=60;i++){
      p.y=initial.y+6-i*.1
      pilot.update(p,1/60,i/60,0,scene)
      pilot.root.updateMatrixWorld(true)
      if(i===25)assert.ok(Math.abs(pilot.root.rotation.z)>.7)
      for(let j=0;j<points.count;j++){
        vertex.fromBufferAttribute(points,j).applyMatrix4(sail.matrixWorld)
        assert.ok(vertex.y>initial.y+.5)
      }
    }
    assert.ok(Math.abs(pilot.root.rotation.z)<.01)
  }
})

test('sandbox replacement drops old rigs and their private cords, not the shared model library',()=>{
  const world=new Group(),human=rig(),roster:string[]=[]
  const people=new Map([['owner',human.pilot]])
  world.add(human.pilot.root)
  human.pilot.root.visible=false
  let disposedLines=0,disposedSails=0
  for(let n=0;n<32;n++){
    const id='npc'+n
    const bot=rig(),{lines}=bot.pose(1,0,0,1)
    lines.geometry.addEventListener('dispose',()=>disposedLines++)
    bot.sail.geometry.addEventListener('dispose',()=>disposedSails++)
    people.set(id,bot.pilot)
    world.add(bot.pilot.root)
    const current=[{id:'owner'},{id}]
    retireSandboxPilots(people,roster,current)
    retireSandboxPilots(people,roster,current)
    assert.equal(people.size,2)
    assert.equal(world.children.length,2)
    assert.equal(disposedLines,n)
    assert.equal(disposedSails,0)
  }
  retireSandboxPilots(people,roster,[{id:'owner'}])
  assert.equal(disposedLines,32)
  assert.equal(disposedSails,0)
  assert.equal(world.children.length,1)
  assert.equal(world.children[0],human.pilot.root)
})
