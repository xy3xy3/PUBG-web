import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,PerspectiveCamera,Vector3} from 'three'
import {createGame,eye} from '@rift/game'
import {Pilot,type Models} from '../src/scene/pilot.js'

// Use the world pilot, not the local camera's foreground arms.
function remote(){
  const p=createGame({mode:'training',seed:2,bots:false,difficulty:'normal',teamSize:1},[{id:'r',name:'Remote',team:0}]).players[0]
  p.helmet.level=p.armor.level=p.pack=0
  const parts:Record<string,Mesh[]>={}
  const get=(key:string)=>{
    const m=new Mesh()
    ;(parts[key]??=[]).push(m)
    return m
  }
  const pilot=new Pilot({get,tailor(){},tool:(w:{id:string})=>get(w.id)} as unknown as Models)
  let time=0
  const frame=(distance:number)=>{
    pilot.update(p,1/60,time+=1/60,distance)
    pilot.root.updateMatrixWorld()
    return parts[p.slots[p.slot]!.id][0].parent!
  }
  return {p,parts,frame}
}

test('remote Q/E keeps both sleeves bent and palms on the prop from all sides',()=>{
  const camera=new PerspectiveCamera(65,16/9,.05,100)
  for(const slot of [1,2])for(const lean of [-1,1])for(const stance of ['stand','crouch'] as const){
    const {p,parts,frame}=remote()
    Object.assign(p,{slot,lean,stance,yaw:.61,x:4,y:0,z:-8})
    for(const aim of ['hip','shoulder','ads'] as const)for(const vx of [0,-2,2])for(const pitch of [-.62,0,.62]){
      Object.assign(p,{aim,pitch,vx})
      const prop=frame(vx?18:6)
      for(const i of [0,1]){
        const shoulder=parts.sleeve[i].position,elbow=parts.arm[i].position,wrist=parts.glove[i].position
        assert.ok(Math.abs(shoulder.distanceTo(elbow)-.304)<1e-6)
        assert.ok(Math.abs(wrist.distanceTo(elbow)-.351)<1e-6)
        assert.ok(shoulder.distanceTo(wrist)<.615,'elbow cannot lock straight')
        const local=elbow.clone().sub(parts.jacket[0].position).applyQuaternion(parts.jacket[0].quaternion.clone().invert())
        assert.ok((i?1:-1)*local.x>.02,'elbow stays on its own side')
        const goal=prop.localToWorld(i?new Vector3(.017,-.084,.014):new Vector3(-.036,-.059,-.199))
        const palm=parts.glove[i].getWorldPosition(new Vector3())
        assert.ok(palm.distanceTo(goal)<1e-6)
        for(const bearing of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
          camera.position.set(p.x+5*Math.cos(bearing),1.6,p.z+5*Math.sin(bearing))
          camera.lookAt(p.x,1,p.z)
          camera.updateMatrixWorld()
          assert.ok(palm.clone().project(camera).distanceTo(goal.clone().project(camera))<1e-6)
        }
      }
    }
  }
})

test('a continuous lean reversal does not flip either elbow across the torso',()=>{
  for(const stance of ['stand','crouch'] as const)for(const aim of ['hip','ads'] as const){
    const {p,parts,frame}=remote()
    Object.assign(p,{stance,aim,lean:-1,yaw:0,pitch:.3})
    for(let i=0;i<32;i++)frame(12)
    for(let i=1;i<=80;i++){
      const before=parts.arm.map(m=>m.position.clone())
      p.lean=-1+i/40
      frame(12)
      for(const side of [0,1])assert.ok(parts.arm[side].position.distanceTo(before[side])<.035)
    }
  }
})

test('ground lean hinges the jacket from a planted pelvis to the shared eye at either LOD',()=>{
  for(const stance of ['stand','crouch'] as const)for(const distance of [3,42]){
    const {p,parts,frame}=remote()
    Object.assign(p,{stance,x:0,y:0,z:0,yaw:0,pitch:0,lean:0})
    frame(distance)
    const feet=parts.boot.map(m=>m.position.clone())
    for(const side of [-1,1]){
      let previous=0
      for(let i=1;i<=24;i++){
        p.lean=side*i/24
        const before=eye(p)
        frame(distance)
        const hips=parts.thigh[0].position.clone().lerp(parts.thigh[1].position,.5)
        const collar=parts.jacket[0].localToWorld(new Vector3(0,.535,0))
        const head=parts.hood[0].getWorldPosition(new Vector3())
        assert.ok(Math.abs(hips.x)<.026)
        assert.ok(side*(collar.x-hips.x)>previous)
        previous=side*(collar.x-hips.x)
        feet.forEach((foot,index)=>assert.ok(parts.boot[index].position.distanceTo(foot)<1e-6))
        assert.deepEqual(eye(p),before)
        if(i===24){
          const line=collar.sub(hips),span=head.clone().sub(hips)
          assert.ok(Math.abs(line.x*span.y-line.y*span.x)<.001)
          assert.ok(Math.abs(head.x-before.x)<1e-6&&Math.abs(head.y-before.y)<1e-6)
        }
      }
    }
  }
})

test('walking with either lean keeps the animated neck close to its resting length',()=>{
  for(const stance of ['stand','crouch'] as const)for(const lean of [-1,1])for(const aim of ['hip','shoulder','ads'] as const){
    const {p,parts,frame}=remote()
    Object.assign(p,{stance,lean,aim,yaw:0,vz:stance==='stand'?-2.7:-1.4})
    const eyeBefore=eye(p)
    const lengths:number[]=[]
    for(let i=0;i<110;i++){
      frame(8)
      if(i>60){
        lengths.push(parts.neck[0].scale.y)
        // The rendered hood stays on the shared eye even at the low point
        // of a walking stride; only the torso-to-neck link can move.
        const hood=parts.hood[0].getWorldPosition(new Vector3())
        assert.ok(Math.abs(hood.x-eyeBefore.x)<.001&&Math.abs(hood.y-eyeBefore.y)<.001)
      }
    }
    assert.deepEqual(eye(p),eyeBefore)
    assert.ok(Math.max(...lengths)-Math.min(...lengths)<.045)
    assert.ok(Math.max(...lengths)<.215,`${stance} ${lean} ${aim}: ${Math.min(...lengths)}–${Math.max(...lengths)}`)
  }
})
