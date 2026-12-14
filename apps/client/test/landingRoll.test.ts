import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,Vector3} from 'three'
import {createGame,inletBridge,neutral,step,type Player} from '@rift/game'
import {Pilot,type Models} from '../src/scene/pilot.js'

function touchdown(clearance:number,parachute=true){
  const s=createGame({mode:'br',bots:false,difficulty:'normal',seed:31,teamSize:1},
    [{id:'a',team:0,name:'Pilot'},{id:'b',team:1,name:'Rival'}])
  const p=s.players[0]
  s.phase='playing'
  s.time=0
  Object.assign(p,{...inletBridge,y:inletBridge.y+clearance,vy:-3,slot:0,
    motion:parachute?'chute':'air',deploy:parachute?1:undefined})
  for(let n=0;n<40&&p.motion!=='ground';n++)
    step(s,{a:{...neutral(),yaw:.48,actions:parachute&&!n?['interact']:[]}},1/30)
  assert.equal(p.task?.kind,'land')
  return p
}

function rig(){
  const pieces:Mesh[]=[]
  const models={get(id:string){
    const mesh=new Mesh()
    if(id==='boot'||id==='lowerLeg'||id==='thigh'||id==='glove'||id==='arm')pieces.push(mesh)
    return mesh
  },tailor(){},tool:()=>new Mesh()} as unknown as Models
  const pilot=new Pilot(models,'br')
  const position=(m:Mesh)=>m.getWorldPosition(new Vector3())
  function pose(p:Player,t:number,first=false){
    const pose=structuredClone(p)
    if(pose.task)pose.task.time=pose.task.duration*(1-t)
    pilot.update(pose,1/60,3+t*.7,0,undefined,first)
    pilot.root.updateMatrixWorld(true)
    return {head:position(pilot.helmet),points:pieces.map(position),
      up:new Vector3(0,1,0).applyQuaternion(pilot.root.quaternion)}
  }
  return pose
}

test('a hard canopy release tucks and rolls once on the landing clock, with support above the bridge',()=>{
  const p=touchdown(3),pose=rig()
  assert.equal(p.task?.target,'chute')
  let angle=0,previous=pose(p,0)
  for(let n=1;n<=48;n++){
    const current=pose(p,n/48)
    angle+=previous.up.angleTo(current.up)
    assert.ok(current.head.distanceTo(previous.head)<.25)
    const low=Math.min(...[current.head,...current.points].map(v=>v.y-p.y))
    assert.ok(low>.065&&low<.25)
    if(n===24){
      assert.ok(current.up.y<-.99&&current.head.y<p.y+.45)
      assert.ok(rig()(p,.5).up.distanceTo(current.up)<1e-6)
    }
    previous=current
  }
  assert.ok(Math.abs(angle-2*Math.PI)<1e-6)
  assert.ok(previous.head.y>p.y+1.4)
})

test('gentle release, ordinary ledge fall and first-person legs stay upright',()=>{
  const soft=touchdown(.02),hard=touchdown(3),ledge=touchdown(3,false)
  assert.ok(soft.task!.duration<hard.task!.duration)
  assert.equal(ledge.task!.target,undefined)
  assert.equal(ledge.task!.duration,hard.task!.duration)
  for(const p of [soft,ledge,hard])assert.equal(rig()(p,.5,p===hard).up.y,1)
})
