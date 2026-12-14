import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Mesh,Vector3} from 'three'
import {createGame,step,NETWORK_HZ,type Player} from '@rift/game'
import {Controls,preferences} from '../src/controls.js'
import {thumbstick} from '../src/mobileInput.js'
import {BodyMotion} from '../src/scene/bodyMotion.js'

function flyer(){
  const p:Player={...createGame({mode:'training',seed:14,bots:false,difficulty:'normal',teamSize:1},
    [{id:'p',name:'Pilot',team:0}]).players[0],motion:'fall',pitch:0,yaw:0,vz:-18,vy:-32,slot:0}
  const root=new Group(), chest=new Mesh(),head=new Mesh(),tool=new Group(),aid=new Group()
  const parts=new Map<string,Mesh[]>()
  const body=new BodyMotion({get(key){
    const mesh=new Mesh()
    if(!parts.has(key))parts.set(key,[])
    parts.get(key)!.push(mesh)
    return mesh
  }},root,'br')
  const tick=(t:number,dt=1/60)=>{
    body.update(p,dt,t,chest,head,false)
    body.reach(p,chest,tool,aid,false,0)
  }
  return {p,chest,parts,tick}
}

test('spread freefall keeps a symmetric silhouette and deep dive tucks both legs and arms',()=>{
  const {p,chest,parts,tick}=flyer()
  tick(0)
  const span=(key:string)=>{
    const [l,r]=parts.get(key)!
    return Math.abs(r.position.x-l.position.x)
  }
  const boots=span('boot'),hands=span('glove')
  assert.ok(boots>.55&&hands>1.25)
  assert.ok(chest.rotation.x< -1.2&&chest.rotation.x> -1.5)
  for(let i=1;i<=24;i++){
    tick(i/60)
    for(const key of ['boot','glove']){
      const [l,r]=parts.get(key)!
      assert.ok(Math.abs(l.position.x+r.position.x)<1e-6)
      assert.ok(Math.abs(l.position.y-r.position.y)<1e-6)
      assert.ok(Math.abs(l.position.z-r.position.z)<1e-6)
    }
  }
  Object.assign(p,{pitch:-1.49,sprint:true,vy:-53})
  for(let i=25;i<=90;i++)tick(i/60)
  assert.ok(chest.rotation.x< -2.65)
  assert.ok(span('boot')<boots*.42&&span('glove')<hands*.6)
  for(let side=0;side<2;side++){
    const at=(key:string)=>parts.get(key)![side].position
    for(const [a,b,length] of [['thigh','lowerLeg',.437],['lowerLeg','boot',.421],['sleeve','arm',.304],['arm','glove',.351]] as const)
      assert.ok(Math.abs(at(a).distanceTo(at(b))-length)<1e-6)
  }
})

test('shallow sprint closes the arms without forcing the belly into a deep dive',()=>{
  const {p,chest,parts,tick}=flyer()
  const spread=(key:string)=>{
    const [a,b]=parts.get(key)!
    return a.position.distanceTo(b.position)
  }
  Object.assign(p,{pitch:-.325,sprint:true,vy:-52})
  tick(0)
  const nose=()=>new Vector3(0,1,0).applyQuaternion(chest.quaternion)
  assert.ok(Math.abs(nose().y)<.1&&nose().z<-.98)
  assert.ok(spread('glove')<.93&&spread('boot')>.6)
  p.pitch=-1.45
  p.vy=-64
  for(let i=1;i<=60;i++){
    const prev=chest.quaternion.clone()
    tick(i/60)
    assert.ok(prev.angleTo(chest.quaternion)<.2)
  }
  const down=Math.asin(-nose().y)*180/Math.PI
  assert.ok(down>62&&down<69)
  assert.ok(spread('boot')<.3)
  const hip=parts.get('thigh')![0].position,ankle=parts.get('boot')![0].position
  assert.ok(hip.distanceTo(ankle)<.82) // still bent, not locked straight
})

test('a diagonal dive banks toward local drift, carrying the hips and soles through reversals',()=>{
  const {p,chest,parts,tick}=flyer()
  Object.assign(p,{yaw:Math.PI/2,pitch:-1.45,sprint:true,vx:1,vy:-64,vz:1})
  const axis=()=>new Vector3(0,1,0).applyQuaternion(chest.quaternion)
  const boot=parts.get('boot')![1]
  tick(0)
  assert.ok(axis().x>.22)
  const sole=chest.quaternion.clone().invert().multiply(boot.quaternion)
  p.vz=-1
  for(let i=1;i<=60;i++){
    const prev=chest.quaternion.clone()
    tick(i/60)
    assert.ok(prev.angleTo(chest.quaternion)<.19)
    const localHip=parts.get('thigh')![1].position.clone().sub(chest.position)
      .applyQuaternion(chest.quaternion.clone().invert())
    assert.ok(localHip.distanceTo(new Vector3(.094,0,0))<1e-6)
    assert.ok(sole.angleTo(chest.quaternion.clone().invert().multiply(boot.quaternion))<1e-6)
  }
  assert.ok(axis().x<-.22)
  p.vx=0
  p.vz=-.12
  for(let i=61;i<=120;i++)tick(i/60)
  assert.ok(Math.abs(axis().x)<.001)
})

test('Shift separates arm poses at the same pitch and the hands reopen smoothly',()=>{
  const {p,parts,tick}=flyer()
  p.pitch=-.32
  tick(0)
  const span=()=>parts.get('glove')![0].position.distanceTo(parts.get('glove')![1].position)
  const open=span()
  assert.ok(open>1.23)
  p.sprint=true
  tick(1/60)
  assert.ok(span()>1.12) // a held sprint is a transition, not a hard snap
  for(let n=2;n<=22;n++)tick(n/60)
  const closed=span()
  assert.ok(closed<open*.68,closed.toFixed(3))
  p.sprint=false
  tick(23/60)
  assert.ok(span()<open*.91&&span()-closed<.28,JSON.stringify({open,closed,released:span()}))
  for(let n=24;n<=55;n++)tick(n/60)
  assert.ok(span()>open*.97)
})

test('a sustained vertical dive tucks the legs even when the pilot looks up, then recovers into a glide',()=>{
  const {p,chest,parts,tick}=flyer()
  const soles=()=>parts.get('boot')![0].position.distanceTo(parts.get('boot')![1].position)
  tick(0)
  Object.assign(p,{pitch:.85,sprint:true})
  for(let n=1;n<=60;n++){
    p.vz=-18*Math.exp(-3.3*n/60)
    p.vy=Math.max(-65,p.vy-35/60)
    const before=chest.quaternion.clone()
    tick(n/60)
    assert.ok(before.angleTo(chest.quaternion)<.2)
  }
  assert.ok(chest.rotation.x< -2.65&&soles()<.3)
  p.sprint=false
  for(let n=61;n<=90;n++)tick(n/60)
  assert.ok(chest.rotation.x> -1.3&&soles()>.6)
})

test('keyboard and touch sprint dive at a level view; easing the stick resumes a forward glide',()=>{
  for(const touch of [true,false]){
    const s=createGame({mode:'br',seed:14,teamSize:1,difficulty:'normal',bots:false},
      [{id:'p',name:'Pilot',team:0},{id:'q',name:'Rival',team:1}])
    s.phase='playing'
    const p=s.players[0],controls=new Controls(preferences())
    Object.assign(p,{motion:'fall',x:0,y:220,z:0,vx:0,vy:0,vz:0})
    controls.player=()=>p
    controls.yaw=controls.pitch=0
    const set=(sprint:boolean)=>{
      if(touch){
        const stick=thumbstick(0,sprint?-60:-40,100)
        controls.stick={x:stick.x,z:stick.z}
        controls.route('touch:sprint',stick.sprint)
      }else{
        controls.route('KeyW',true)
        controls.route('ShiftLeft',sprint)
      }
    }
    const advance=(n:number)=>{
      for(let frame=0;frame<n;frame++)step(s,{p:controls.sample(false,s.time*1000)},1/NETWORK_HZ)
    }
    set(true)
    advance(2*NETWORK_HZ)
    assert.ok(p.sprint&&p.motion==='fall'&&p.vy===-65&&p.vz===0)
    set(false)
    advance(15)
    assert.ok(!p.sprint&&p.motion==='fall'&&p.vz< -14&&p.vy> -50)
  }
})
