import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,eye,neutral,predict,step,throwOrigin,trajectory,world,type Input} from '../src/index.js'

function setup(id='frag'){
  const s=createGame({mode:'training',bots:false,difficulty:'normal',teamSize:1,seed:9},[{id:'p',team:0,name:'Pilot'}])
  const p=s.players[0]
  p.slot=5
  p.throwable=id
  function tick(input:Partial<Input>={},count=1){
    for(let n=0;n<count;n++)step(s,{p:{...neutral(),...input}},1/30)
  }
  return {s,p,tick}
}

test('a release during a C transition uses the same cleared hand as the preview and prediction',()=>{
  for(const descending of [false,true])for(const low of [false,true])for(const lean of [-1,0,1]){
    const {s,p,tick}=setup('smoke')
    p.stance=descending?'stand':'crouch'
    p.lowToss=low
    p.lean=lean
    const predicted=structuredClone(p)
    const initial=throwOrigin(s,p).y
    for(let n=0;n<4;n++){
      const input={...neutral(),crouch:descending,fire:n<3,lean}
      predict(s,predicted,input,1/30)
      tick(input)
      assert.ok(p.stanceTransition)
      const origin=throwOrigin(s,p)
      assert.deepEqual(throwOrigin(s,predicted),origin)
      if(input.fire)assert.deepEqual(trajectory(s,p)[0],origin)
      if(n===0)assert.ok(Math.abs(origin.y-initial)<.04)
      if(!input.fire){
        const endpoint=throwOrigin(s,{...p,stanceTransition:undefined})
        assert.ok(Math.abs(origin.y-initial)>.08&&Math.abs(origin.y-endpoint.y)>.08)
        const event=s.events.find(e=>e.kind==='throw')!
        assert.deepEqual({x:event.x,y:event.y,z:event.z},origin)
      }
    }
    assert.equal(s.projectiles.length,1)
  }
})

test('crouching at a lintel folds the hand under it and a nearby door still shortens the reach',()=>{
  const {s,p,tick}=setup('smoke')
  Object.assign(p,{x:-52,z:6.58,vz:-3})
  tick({crouch:true,fire:true,moveZ:1})
  assert.ok(p.stanceTransition)
  assert.deepEqual(throwOrigin(s,p),throwOrigin(s,{...p,stanceTransition:undefined}))
  const door=world('training').boxes.find(b=>b.kind==='door')!
  const edge=door.z+door.d/2
  Object.assign(p,{x:door.x,y:door.y,z:edge+.4,vz:0})
  tick({crouch:true,fire:true})
  assert.ok(p.stanceTransition)
  const start=throwOrigin(s,p)
  assert.ok(start.z>=edge+.1&&start.z<p.z)
  assert.ok(start.y>eye(p).y)
})

test('holding before starting a timer makes one sound and can be cancelled at no cost',()=>{
  const {s,p,tick}=setup()
  tick({fire:true},160)
  assert.equal(p.task?.time,5)
  assert.equal(s.events.filter(e=>e.kind==='pin_pull').length,1)
  assert.equal(s.events.some(e=>e.kind==='spoon_release'),false)
  tick({fire:true,actions:['cancel']})
  tick({fire:true},5)
  assert.equal(p.task,null)
  assert.equal(s.events.filter(e=>e.kind==='pin_reset').length,1)
  assert.equal(s.projectiles.length,0)
  assert.equal(p.bag.frag,2)
  tick()
  tick({fire:true})
  tick({fire:true,actions:['slot1']})
  assert.equal(p.slot,1)
  assert.equal(p.bag.frag,2)
})

test('fast input across the draw animation fires once, or waits when only the timer was requested',()=>{
  const click=setup()
  click.p.slot=1
  click.tick({actions:['cycle']})
  click.tick({fire:true})
  click.tick({},10)
  assert.equal(click.s.projectiles.length,1)
  assert.equal(click.s.projectiles[0].kind,'frag')
  const timer=setup()
  timer.p.slot=1
  timer.tick({commands:[{op:'equip',id:'flash'}],actions:['reload']})
  timer.tick({},10)
  assert.equal(timer.p.task?.kind,'cook')
  assert.equal(timer.p.task?.armed,true)
  timer.tick({commands:[{op:'use',id:timer.p.slots[1]!.id}]})
  assert.equal(timer.p.slot,1)
  assert.equal(timer.s.projectiles.length,1)
  assert.equal(timer.s.projectiles[0].kind,'flash')
})

test('timer can start before the primary button, ignores restarts and transfers remaining time',()=>{
  const {s,p,tick}=setup('smoke')
  tick({actions:['reload']})
  tick({},30)
  assert.equal(s.projectiles.length,0)
  assert.ok(Math.abs(p.task!.time-2)<1e-5)
  tick({fire:true,actions:['reload','toss']})
  assert.equal(p.lowToss,true)
  assert.equal(s.events.filter(e=>e.kind==='spoon_release').length,1)
  tick()
  assert.equal(p.bag.smoke,1)
  assert.equal(s.projectiles[0].kind,'smoke')
  assert.ok(s.projectiles[0].time>1.8&&s.projectiles[0].time<2)
})

test('switching drops a running item once, a normal release starts a full timer',()=>{
  const {s,p,tick}=setup('flash')
  tick({fire:true},8)
  tick()
  assert.ok(Math.abs(s.projectiles[0].time-2.5)<=.034)
  tick({},15)
  tick({fire:true,actions:['reload']})
  tick({fire:true},10)
  tick({fire:true,actions:['slot2']})
  assert.equal(p.slot,2)
  assert.equal(p.bag.flash,undefined)
  assert.equal(s.events.some(e=>e.kind==='pin_reset'),false)
  assert.equal(s.projectiles.length,2)
  assert.equal(Math.hypot(s.projectiles[1].vx,s.projectiles[1].vz),0)
  assert.ok(s.projectiles[1].time<2.2)
})

test('an expired timer activates in hand and a fire bottle never starts one',()=>{
  const {s,p,tick}=setup('flash')
  tick({actions:['reload']})
  tick({},75)
  assert.ok(s.events.some(e=>e.kind==='blast'&&e.item==='flash'))
  assert.equal(p.bag.flash,1)
  const bottle=setup('fire')
  bottle.tick({actions:['reload']})
  assert.equal(bottle.p.task,null)
  bottle.tick({fire:true,actions:['reload']},160)
  assert.equal(bottle.p.bag.fire,2)
  assert.equal(bottle.s.events.some(e=>e.kind==='spoon_release'),false)
})

test('wheel selection, running and jumping retain the same countdown in prediction',()=>{
  const {s,p,tick}=setup()
  const predicted=structuredClone(p)
  function both(input:Partial<Input>){
    predict(s,predicted,{...neutral(),...input},1/30)
    tick(input)
    assert.equal(predicted.throwable,p.throwable)
    assert.deepEqual(predicted.task,p.task)
    assert.deepEqual(predicted.bag,p.bag)
  }
  both({commands:[{op:'equip',id:'rift'}]})
  both({fire:true,actions:['reload']})
  assert.equal(p.task?.time,4)
  both({fire:true,actions:['jump','vault'],sprint:true,moveZ:1})
  assert.equal(p.motion,'air')
  assert.equal(p.task?.armed,true)
  both({sprint:true,moveZ:1})
  assert.equal(s.projectiles.length,1)
  assert.equal(s.projectiles[0].kind,'rift')
})
