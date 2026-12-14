import test from 'node:test'
import assert from 'node:assert/strict'
import {botInput,canSee,createGame,ground,step,weapon,type Config} from '../src/index.js'
import {findCover} from '../src/botCover.js'
import {clear} from '../src/collision.js'

const dt=1/30
function duel(tall:boolean,difficulty:Config['difficulty']){
  const s=createGame({mode:'tdm',difficulty,teamSize:1,seed:17,bots:false},[
    {id:'a',team:0,name:'A'},{id:'b',team:1,name:'B'}
  ])
  s.phase='playing'
  s.time=5
  s.loot=[]
  const [p,t]=s.players
  const [x,z,tx,tz]=tall?[12,1,-5,1]:[2,2,2,-16]
  Object.assign(p,{x,z,y:ground('tdm',x,z),yaw:Math.atan2(tx-x,z-tz),slot:1,protection:0,bag:{cell:90}})
  p.slots[1]=weapon('pulse')
  p.slots[2]=null
  Object.assign(t,{x:tx,z:tz,y:ground('tdm',tx,tz),hp:5000,protection:0})
  return {s,p,t}
}

for(const tall of [false,true])for(const difficulty of ['easy','normal'] as const){
  test(difficulty+' bot uses '+(tall?'a cargo corner':'a low crate')+' before taking damage, then reacquires normally',ctx=>{
    ctx.mock.method(Math,'random',()=>.5)
    const {s,p,t}=duel(tall,difficulty)
    const plan=findCover(s,p,t)!
    assert.ok(plan&&canSee(s,p,t))
    assert.equal(plan.hide===plan.peek,!tall)
    let hidden=0,rest=0,seenAgain=-1,shot=-1
    for(let n=0;n<155;n++){
      const visible=canSee(s,p,t)
      const i=botInput(s,p,dt)
      if(!visible){
        hidden++
        if(i.crouch)rest++
        assert.equal(i.fire,false)
      }else if(hidden){
        if(seenAgain<0)seenAgain=n
        if(i.fire){shot=n;break}
      }
      step(s,{a:i},dt)
      assert.equal(p.hp,100)
      assert.ok(clear(s,p.x,p.y,p.z,1.26))
    }
    assert.ok(hidden>=12&&rest>=10)
    assert.ok(seenAgain>0&&shot-seenAgain>=(difficulty==='easy'?20:11))
    assert.ok(Math.hypot(p.x-plan.peek.x,p.z-plan.peek.z)<.4)
  })
}

test('unusable nearby positions do not attract the bot',ctx=>{
  ctx.mock.method(Math,'random',()=>.5)
  const {s,p,t}=duel(false,'normal')
  const spot=findCover(s,p,t)!
  assert.ok(spot)
  s.areas.push({...spot.hide,kind:'fire',owner:t.id,radius:8,time:4})
  assert.equal(findCover(s,p,t),undefined)
  const input=botInput(s,p,dt)
  assert.ok(Math.hypot(input.moveX,input.moveZ)>.1)
})

test('a wounded bot remains crouched behind the low crate throughout treatment',ctx=>{
  ctx.mock.method(Math,'random',()=>.5)
  const {s,p,t}=duel(false,'normal')
  p.hp=35
  p.bag.aid=1
  p.bot=true
  let healing=0
  for(let n=0;n<300&&p.hp===35;n++){
    step(s,{},dt)
    if(p.task?.kind==='heal'){
      healing++
      assert.equal(p.stance,'crouch')
      assert.equal(canSee(s,t,p),false)
    }
  }
  assert.ok(healing>90)
  assert.ok(p.hp>35)
})

test('a long reload may finish under cover but cannot extend the plan indefinitely',ctx=>{
  ctx.mock.method(Math,'random',()=>.5)
  const {s,p,t}=duel(false,'normal')
  p.bot=true
  p.slots[1]=weapon('storm')
  p.slots[3]=null
  let started=false,held=0,returned=false
  for(let n=0;n<300;n++){
    step(s,{},dt)
    if(!started&&p.stance==='crouch'&&!canSee(s,t,p)){
      p.slots[1]!.ammo=0
      started=true
    }
    if(p.task?.kind==='reload'){
      assert.equal(p.stance,'crouch')
      assert.equal(canSee(s,t,p),false)
      held++
    }else if(held&&canSee(s,t,p)){returned=true;break}
  }
  assert.ok(held>100&&returned)
})
