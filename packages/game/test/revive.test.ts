import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,createGame,makeDelta,neutral,predict,promptFor,reviverFor,step,type State} from '../src/index.js'
import {damage} from '../src/combat.js'

const dt=1/30
const interact={...neutral(),actions:['interact'] as ['interact']}
const cancel={...neutral(),actions:['cancel'] as ['cancel']}

function squad(water=false){
  const s=createGame({mode:'br',teamSize:4,difficulty:'normal',seed:7,bots:false},
    ['helper','far','near','peer','rival'].map((id,n)=>({id,name:id,team:n===4?1:0})))
  s.time=1
  s.phase='playing'
  for(const [n,p] of s.players.entries()){
    const x=[0,2,1,-.4,5][n]
    Object.assign(p,water?{x:30+x,y:-1.22,z:390,motion:'swim'}:{x,y:14,z:0,motion:'ground'})
  }
  damage(s,s.players[2],150,'rival','pulse')
  if(water)s.players[2].motion='swim'
  return s
}

function advance(s:State,ticks:number){
  for(let n=0;n<ticks;n++)step(s,{},dt)
}

test('rescue picks nearest available teammate and assigns one helper per downed player',()=>{
  const s=squad(),[helper,far,near,peer]=s.players
  damage(s,far,150,'rival','pulse')
  assert.equal(promptFor(s,helper),'Revive near')
  const before=structuredClone(s)
  step(s,{helper:interact,peer:interact},dt)
  assert.equal(helper.task?.target,near.id)
  assert.equal(peer.task?.target,far.id)
  const next=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.equal(reviverFor(next,next.players[2])?.task?.time,helper.task?.time)
  assert.equal(reviverFor(next,next.players[1])?.id,peer.id)
  advance(s,121)
  assert.equal(helper.revives,1)
  assert.equal(peer.revives,1)
  assert.equal(near.down||far.down,false)
  assert.equal(s.events.filter(e=>e.kind==='revive').length,2)
})

test('rescuer cancellation releases ownership and a second helper starts from zero',()=>{
  const s=squad(),[helper,,near,peer]=s.players
  step(s,{helper:interact,peer:interact},dt)
  assert.notEqual(peer.task?.kind,'revive')
  advance(s,60)
  assert.equal(reviverFor(s,near),helper)
  assert.notEqual(promptFor(s,peer),'Revive near')
  step(s,{helper:cancel},dt)
  assert.equal(reviverFor(s,near),undefined)
  assert.equal(promptFor(s,peer),'Revive near')
  step(s,{peer:interact},dt)
  assert.equal(peer.task?.time,peer.task?.duration)
  advance(s,65)
  assert.equal(near.down,true)
  advance(s,56)
  assert.equal(helper.revives,0)
  assert.equal(peer.revives,1)
  assert.equal(s.events.filter(e=>e.kind==='revive').length,1)
})

test('active help stabilizes passive drain only, then losing contact resumes it',()=>{
  const s=squad(),[helper,,near]=s.players
  near.hp=2
  near.boost=55
  step(s,{helper:interact},dt)
  const saved=near.hp
  advance(s,45)
  assert.equal(near.hp,saved)
  damage(s,near,.5,'','zone')
  assert.equal(near.hp,saved-.5)
  near.x=4
  step(s,{},dt)
  assert.equal(helper.task,null)
  assert.ok(near.hp<saved-.5)
  advance(s,30)
  assert.equal(near.alive,false)
  assert.equal(helper.revives,0)
})

test('retreating, interruption or a team change cannot finish a stale rescue',()=>{
  for(const reason of ['move','hurt','team']){
    const s=squad(),[helper,,near]=s.players
    step(s,{helper:interact},dt)
    advance(s,119)
    if(reason==='hurt')damage(s,helper,5,'','zone')
    if(reason==='team')near.team=1
    step(s,{helper:{...neutral(),moveX:reason==='move'?1:0}},dt)
    assert.equal(helper.task,null,reason)
    assert.equal(helper.revives,0,reason)
    assert.ok(near.down,reason)
  }
})

test('surface rescue works for swimmers and stays authoritative in prediction',()=>{
  const s=squad(true),[helper,,near]=s.players
  assert.equal(promptFor(s,helper),'Revive near')
  step(s,{helper:interact},dt)
  assert.equal(reviverFor(s,near),helper)
  advance(s,119)
  const copy=structuredClone(helper)
  predict(s,copy,neutral(),dt)
  assert.ok(near.down)
  assert.equal(helper.revives,0)
  step(s,{},dt)
  assert.equal(helper.revives,1)
  assert.equal(near.down,false)
  assert.equal(near.motion,'swim')
  assert.equal(near.hp,33)
})

test('diving on either side interrupts rescue and does not enable other actions in water',()=>{
  for(const diver of [0,2]){
    const s=squad(true),[helper,,near]=s.players
    step(s,{helper:interact},dt)
    for(let n=0;n<14;n++)step(s,{[s.players[diver].id]:{...neutral(),dive:true}},dt)
    assert.equal(helper.task,null)
    assert.equal(reviverFor(s,near),undefined)
    assert.equal(promptFor(s,helper),'')
    const slot=helper.slot
    step(s,{helper:{...neutral(),actions:['interact','holster','heal']}},dt)
    assert.equal(helper.slot,slot)
    assert.equal(helper.task,null)
  }
})
