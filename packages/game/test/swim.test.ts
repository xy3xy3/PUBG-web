import test from 'node:test'
import assert from 'node:assert/strict'
import {MAX_AIR,applyDelta,createGame,makeDelta,neutral,predict,previewMotion,step,submerged,surfaceSidearm,weapon,type Input} from '../src/index.js'

const dt=1/30

function pool(){
  const s=createGame({mode:'br',teamSize:2,difficulty:'normal',seed:7,bots:false},
    ['me','ally','other'].map((id,n)=>({id,name:id,team:n===2?1:0})))
  s.time=1
  s.phase='playing'
  const [p,ally]=s.players
  Object.assign(p,{motion:'swim',x:30,y:-1.22,z:390,air:MAX_AIR})
  p.slots[1]=weapon('pulse')
  p.bag.frag=2
  const tick=(input:Partial<Input>={},count=1)=>{
    for(let n=0;n<count;n++)step(s,{me:{...neutral(),...input}},dt)
  }
  return {s,p,ally,w:p.slots[3]!,tick}
}

test('surface sidearm runs in both prediction and simulation, not shoulder aim',()=>{
  for(const aim of ['hip','shoulder','ads'] as const){
    const {s,p,w,tick}=pool()
    const before=structuredClone(s),copy=structuredClone(p)
    const ammo=w.ammo
    predict(s,copy,{...neutral(),aim,fire:true},dt)
    assert.equal(w.ammo,ammo)
    assert.equal(s.projectiles.length,0)
    tick({aim,fire:true})
    assert.equal(p.aim,aim==='ads'?'ads':'hip')
    assert.equal(w.ammo,ammo-1)
    assert.equal(copy.slots[3]!.ammo,w.ammo)
    assert.equal(copy.aim,p.aim)
    const next=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
    assert.ok(surfaceSidearm(next.players[0]))
    assert.equal(next.players[0].slots[3]!.ammo,w.ammo)
  }
})

test('free swimming stows the item; aimed swimming travels slower and survives render preview',()=>{
  const fast=pool(),slow=pool()
  const ammo=fast.w.ammo
  fast.tick({moveZ:1,fire:true},15)
  slow.tick({moveZ:1,aim:'ads',fire:true},15)
  assert.ok(fast.p.z<slow.p.z && slow.p.z<390)
  assert.equal(fast.w.ammo,ammo)
  assert.equal(slow.w.ammo,ammo-1)
  assert.equal(surfaceSidearm(fast.p),false)
  assert.equal(surfaceSidearm(slow.p),true)
  const preview=previewMotion(slow.s,slow.p,{...neutral(),moveZ:1},dt)
  assert.equal(preview.actor.aim,'ads')
  assert.equal(surfaceSidearm(preview.actor),true)
  fast.tick({},10)
  assert.ok(surfaceSidearm(fast.p))
})

test('slot and inventory shortcuts never grant other items while swimming',()=>{
  const {p,s,tick}=pool()
  p.slot=1
  p.hp=50
  const primary=p.slots[1]!,ammo=primary.ammo
  tick({aim:'ads',fire:true,actions:['slot5','cycle','reload','heal'],commands:[
    {op:'equip',id:'frag'},{op:'drop',id:'pulse',slot:1},{op:'use',id:'bandage'}]})
  assert.equal(p.slot,1)
  assert.equal(primary.ammo,ammo)
  assert.equal(p.slots[1],primary)
  assert.equal(p.task?.kind,undefined)
  assert.equal(s.projectiles.length,0)
  assert.equal(p.aim,'hip')
  tick({actions:['slot3']})
  assert.equal(p.slot,3)
  assert.equal(p.task?.kind,'switch')
  tick({},32)
  assert.equal(p.task?.kind,undefined)
  assert.equal(surfaceSidearm(p),true)
  tick({actions:['slot1','slot4','toss','cycle','heal'],commands:[{op:'equip',id:'pulse',slot:1}]})
  assert.equal(p.slot,3)
  assert.equal(p.task?.kind,undefined)
  p.slots[3]=null
  tick({actions:['slot3'],fire:true})
  assert.equal(surfaceSidearm(p),false)
  assert.equal(p.slots[3],null)
})

test('dive interrupts a pending action before immersion, then drains and gradually restores breath',()=>{
  const {p,w,tick}=pool()
  w.ammo=2
  tick({actions:['reload']})
  assert.equal(p.task?.kind,'reload')
  tick({dive:true,aim:'ads',fire:true})
  assert.equal(surfaceSidearm(p),false)
  assert.equal(submerged(p),false)
  assert.equal(p.task?.kind,undefined)
  tick({dive:true,aim:'ads',fire:true,actions:['reload','slot1']},35)
  assert.ok(submerged(p))
  assert.ok(p.air!<MAX_AIR && p.air!>0)
  assert.equal(w.ammo,2)
  assert.equal(p.slot,3)
  assert.equal(p.aim,'hip')
  p.air=.01
  tick({dive:true},2)
  assert.equal(p.air,0)
  assert.ok(p.hp<100)
  for(let n=0;n<60&&submerged(p);n++)tick({actions:['jump']})
  assert.equal(submerged(p),false)
  tick()
  assert.ok(p.air!>0 && p.air!<MAX_AIR)
  assert.ok(surfaceSidearm(p))
  tick({},100)
  assert.equal(p.air,MAX_AIR)
  tick({actions:['reload']})
  tick({},75)
  assert.ok(w.ammo>2)
})

test('surface rescue takes precedence, but a landing press cannot trigger it',()=>{
  const {p,w,ally,tick}=pool()
  Object.assign(ally,{motion:'swim',x:31,y:-1.22,z:390,down:true,hp:80})
  const ammo=w.ammo
  Object.assign(p,{motion:'fall',y:.01,vy:-10})
  tick({actions:['interact']})
  assert.equal(p.motion,'swim')
  assert.equal(p.task?.kind,undefined)
  tick({actions:['interact','slot3'],aim:'ads',fire:true})
  assert.equal(p.task?.kind,'revive')
  assert.equal(p.aim,'hip')
  assert.equal(surfaceSidearm(p),false)
  assert.equal(w.ammo,ammo)
  tick({},121)
  assert.equal(ally.down,false)
  assert.equal(p.revives,1)
  assert.equal(surfaceSidearm(p),true)
})
