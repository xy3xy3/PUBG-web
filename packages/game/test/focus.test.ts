import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,createGame,FOCUS_SECONDS,focusSway,makeDelta,neutral,predict,previewMotion,step,weapon,type Input} from '../src/index.js'

const dt=1/30
const ads={...neutral(),aim:'ads'} as const
const held={...ads,sprint:true}
function range(){
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:5},
    [{id:'me',name:'Pilot',team:0}])
  const p=s.players[0]
  const tick=(input:Input,n=1)=>{for(let j=0;j<n;j++)step(s,{me:input},dt)}
  return {s,p,tick}
}

test('ADS uses the same fixed clock on server, prediction, preview and packet replay',()=>{
  const {s,p,tick}=range()
  const local=structuredClone(p)
  const before=structuredClone(s)
  for(let i=0;i<32;i++){
    const input={...held,moveZ:1}
    const old=structuredClone(local)
    const preview=previewMotion(s,local,input,dt).actor
    assert.deepEqual(local,old)
    predict(s,local,input,dt)
    tick(input)
    assert.equal(p.aim,'ads')
    assert.equal(p.sprint,false)
    assert.deepEqual(local.focus,p.focus)
    assert.deepEqual(focusSway(local),focusSway(p))
    if(i>0)assert.deepEqual(preview.focus,p.focus)
  }
  const replay=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.deepEqual(replay.players[0].focus,p.focus)
  assert.ok(p.focus?.holding)
  tick({...neutral(),sprint:true,moveZ:1})
  assert.equal(p.sprint,true)
  assert.equal(p.focus?.holding,false)
  assert.deepEqual(focusSway(p),{yaw:0,pitch:0})
  tick(neutral(),40)
  assert.equal(p.focus,undefined)
  assert.equal(applyDelta(replay,JSON.parse(JSON.stringify(makeDelta(replay,s)))).players[0].focus,undefined)
})

test('running out releases the sight stabilizer until recovery AND key release, independent of water oxygen',()=>{
  const {p,tick}=range()
  tick(ads)
  const air=p.air
  tick(held,FOCUS_SECONDS*30)
  assert.equal(p.focus?.left,0)
  assert.ok(p.focus?.locked&&!p.focus.holding)
  tick(ads)
  assert.ok(p.focus?.locked)
  tick(held,FOCUS_SECONDS*30)
  assert.ok(p.focus?.locked&&!p.focus.holding)
  assert.equal(p.focus.left,FOCUS_SECONDS)
  tick(ads)
  assert.equal(p.focus.locked,false)
  tick(held)
  assert.ok(p.focus.holding)
  assert.equal(p.air,air)
  tick({...held,actions:['slot2']})
  assert.equal(p.task?.kind,'switch')
  assert.equal(p.focus?.holding??false,false)
  assert.deepEqual(focusSway(p),{yaw:0,pitch:0})
})

test('game sway responds to supported game modifiers, is not raw aim drift and agrees with the rendered sight direction',ctx=>{
  const {s,p,tick}=range(),still=range()
  p.slot=2
  still.p.slot=2
  tick(ads,30)
  still.tick(held,30)
  const magnitude=({yaw,pitch}:ReturnType<typeof focusSway>)=>Math.hypot(yaw,pitch)
  const ordinary=magnitude(focusSway(p))
  assert.ok(ordinary>.0001&&magnitude(focusSway(still.p))<ordinary*.25)
  p.slots[2]=weapon('surge',['scope','cheek'])
  assert.ok(magnitude(focusSway(p))<ordinary)
  p.slots[2]=weapon('pulse',['thumb'])
  assert.ok(magnitude(focusSway(p))<ordinary)
  ctx.mock.method(Math,'random',()=>0)
  tick({...ads,fire:true})
  const sample=s.events.find(e=>e.kind==='shot')!
  const offset=focusSway(p)
  assert.equal(sample.aimX,offset.yaw)
  assert.equal(sample.aimY,offset.pitch)
  assert.equal(p.yaw,0)
  assert.equal(p.pitch,0)
  for(const motion of ['air','swim','drive','plane','fall','chute','vault'] as const)
    assert.deepEqual(focusSway({...p,motion}),{yaw:0,pitch:0})
  for(const lock of [{down:true},{alive:false},{wallPose:1},{aim:'shoulder'},{aim:'hip'}] as const)
    assert.deepEqual(focusSway({...p,...lock}),{yaw:0,pitch:0})
})
