import test from 'node:test'
import assert from 'node:assert/strict'
import {Ray,Vector3 as V} from 'three'
import {applyDelta,bowlOffset,createGame,ground,makeDelta,neutral,panCover,predict,step,weapon,world,type Player,type State} from '../src/index.js'
import {ordnance,remember} from '../src/combat.js'
import {panDistance} from '../src/panCover.js'

const up=new V(0,1,0)
function fixture(){
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:51},[{id:'a',team:0,name:'Pilot'}])
  const p=s.players[0]
  s.players=[p]
  Object.assign(p,{yaw:0,pitch:0,slot:0,protection:0,x:0,y:ground('training',0,18),z:18})
  p.slots[4]=weapon('pan')
  return {s,p}
}
function sample(s:State,p:Player,x=.017,offset=0){
  const pan=panCover(p,s)!
  const at=new V(x,bowlOffset+offset,0).applyQuaternion(pan.rotation).add(pan.grip)
  const normal=new V(0,0,1).applyQuaternion(pan.rotation)
  return {at:at.applyAxisAngle(up,-p.yaw).add(p),normal:normal.applyAxisAngle(up,-p.yaw)}
}
function cross(s:State,at:V,normal:V,lag=0){
  const start=at.clone().addScaledVector(normal,1.6)
  s.projectiles.push({x:start.x,y:start.y,z:start.z,owner:'observer',kind:'pulse',time:1,lag,
    vx:-normal.x*90,vy:-normal.y*90,vz:-normal.z*90})
  ordnance(s,1/30)
  return s.events.findLast(e=>e.kind==='impact')
}

test('the two-sided original shell is smaller than its enclosing box and excludes the handle',()=>{
  const {p,s}=fixture()
  for(const slot of [0,4]){
    p.slot=slot
    const pan=panCover(p,s)!
    for(const sign of [-1,1]){
      const ray=(x:number,y:number)=>new Ray(new V(x,y,sign).applyQuaternion(pan.rotation).add(pan.grip),
        new V(0,0,-sign).applyQuaternion(pan.rotation))
      for(const x of [0,.083,-.104,.122]){
        const a=ray(x,bowlOffset)
        assert.ok(Math.abs(panDistance(a,pan)-1)<.03)
        assert.equal(panDistance(a,pan,.9),Infinity)
      }
      assert.equal(panDistance(ray(.1,bowlOffset+.1),pan),Infinity)
      assert.equal(panDistance(ray(0,0),pan),Infinity)
    }
  }
})

test('both mounts, a moving swing and a prepared throw stop one game hit at the shell; no body damage',()=>{
  for(const pose of ['hip','hand','swing','ready'])for(const stance of ['stand','crouch','prone'] as const){
    const {s,p}=fixture()
    p.stance=stance
    p.yaw=1.17
    p.slot=pose==='hip'?0:4
    if(pose==='swing')p.melee={id:'pan',duration:1,time:.61}
    if(pose==='ready')p.task={kind:'meleeThrow',time:1,duration:1,target:'pan',held:true}
    const {at}=sample(s,p)
    const direction=(pose==='hip'&&stance==='prone'?new V(0,1,0):new V(0,0,pose==='hip'?1:-1))
      .applyAxisAngle(up,-p.yaw)
    const hp=p.hp,armor=p.armor.hp
    const hit=cross(s,at,direction)
    assert.equal(hit?.surface,'pan',pose+' '+stance)
    assert.equal(hit?.target,undefined)
    assert.ok(at.distanceTo(hit!)<.092)
    assert.equal(s.projectiles.length,0)
    assert.equal(p.hp,hp)
    assert.equal(p.armor.hp,armor)
    assert.equal(s.events.some(e=>e.kind==='hit'),false)
  }
})

test('nearer bodies, the opposite side and the garage door win before a rear mount',()=>{
  for(const order of [true,false]){
    const {s,p}=fixture()
    const {at}=sample(s,p)
    const other=structuredClone(p)
    other.id='b'
    other.slots[4]=null
    other.z+=.92
    s.players=order?[p,other]:[other,p]
    const hit=cross(s,at,new V(0,0,1))
    assert.equal(hit?.target,other.id)
    assert.ok(other.hp<100&&p.hp===100)
  }
  const {s,p}=fixture()
  const {at}=sample(s,p)
  assert.equal(cross(s,at,new V(0,0,-1))?.target,p.id)
  const garage=fixture()
  Object.assign(garage.p,{x:-23,y:ground('training',-23,8),z:8})
  const barrier=cross(garage.s,sample(garage.s,garage.p).at,new V(0,0,1))
  assert.equal(world('training').boxes.find(b=>b.id===barrier?.surface)?.kind,'door')
  assert.equal(garage.p.hp,100)
  const behind=fixture()
  Object.assign(behind.p,{x:-23,y:ground('training',-23,9.45),z:9.45,slot:4})
  const clipped=sample(behind.s,behind.p).at
  assert.ok(clipped.z<9)
  const blocked=cross(behind.s,clipped,new V(0,0,-1))
  assert.equal(blocked?.surface,barrier?.surface)
})

test('a glancing miss or a different fourth-slot item gives no protection; no stale cover after a drop',()=>{
  for(const id of ['pan','crowbar','pickaxe',null]){
    const {s,p}=fixture()
    const {at}=sample(s,p,id==='pan'?-.164:.017)
    p.slots[4]=id?weapon(id):null
    assert.equal(cross(s,at,new V(0,0,1))?.target,p.id)
    assert.ok(p.hp<100)
  }
  for(const edit of [{alive:false},{car:'car'},{motion:'swim'},{motion:'vault'},{motion:'chute'},{launched:.4}] as Partial<Player>[]){
    const {s,p}=fixture()
    assert.equal(panCover({...p,...edit},s),undefined)
  }
})

test('rewind remembers which equipment occupied the contact point; it never borrows a new pan',()=>{
  for(const had of [true,false]){
    const {s,p}=fixture(),{at}=sample(s,p)
    if(!had)p.slots[4]=null
    remember(s)
    s.time+=.1
    p.slots[4]=had?null:weapon('pan')
    const before=structuredClone(s)
    const hit=cross(s,at,new V(0,0,1),.1)
    assert.equal(hit?.surface==='pan',had)
    assert.equal(hit?.target,had?undefined:p.id)
    const replay=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
    assert.deepEqual(replay.events,s.events.map(e=>JSON.parse(JSON.stringify(e))))
  }
})

test('predicted grip and authoritative grip agree during a switch, and throwing releases the cover',()=>{
  const {s,p}=fixture()
  const dt=1/30
  for(let k=0;k<32;k++){
    const input=neutral()
    input.yaw=.31
    if(!k)input.actions=['slot4']
    const next=structuredClone(p)
    predict(s,next,input,dt)
    step(s,{a:input},dt)
    assert.deepEqual(panCover(next,s),panCover(p,s))
  }
  assert.ok(panCover(p,s)?.held)
  step(s,{a:{...neutral(),actions:['readyThrow'],fire:true}},dt)
  assert.equal(p.task?.kind,'meleeThrow')
  step(s,{a:neutral()},dt)
  assert.equal(panCover(p,s),undefined)
})
