import test from 'node:test'
import assert from 'node:assert/strict'
import { botInput, canSee, createGame, ground, step, weapon, type Config } from '../src/index.js'

const dt=1/30
function duel(difficulty:Config['difficulty']='normal'){
  const s=createGame({mode:'br',bots:false,difficulty,teamSize:1,seed:17},[
    {id:'low',team:0,name:'Low'},{id:'high',team:1,name:'High'}
  ])
  s.phase='playing'
  s.time=0
  s.loot=[]
  // Both points are on the actual island terrain with an unobstructed view.
  s.players.forEach((p,index)=>{
    const x=77,z=index?72:102
    Object.assign(p,{x,y:ground('br',x,z),z,motion:'ground',bot:true,yaw:index?Math.PI:0,slot:1,bag:{cell:90}})
    p.slots[1]=weapon('pulse')
  })
  return s
}

test('both bots make first-shot contact from fixed positions on a steep slope',t=>{
  t.mock.method(Math,'random',()=>.5)
  const s=duel(),[low,high]=s.players
  assert.ok(high.y-low.y>30)
  assert.ok(canSee(s,low,high)&&canSee(s,high,low))
  // Feed the AI inputs through the regular controller without strafing or
  // changing stance. Give each actor one shot to isolate elevation alignment.
  for(const p of s.players){
    p.bot=false
    p.slots[1]!.ammo=1
  }
  for(let tick=0;tick<30;tick++){
    const inputs=Object.fromEntries(s.players.map(p=>[p.id,{
      ...botInput(s,p,dt),moveX:0,moveZ:0,lean:0,crouch:false
    }]))
    step(s,inputs,dt)
  }
  for(const p of s.players){
    assert.equal(s.events.filter(e=>e.kind==='shot'&&e.owner===p.id).length,1)
    assert.ok(s.events.some(e=>e.kind==='hit'&&e.owner===p.id&&e.target!==p.id),p.id)
  }
})

test('moving bots on the slope can still hit each other during sustained play',t=>{
  let seed=2
  t.mock.method(Math,'random',()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const s=duel()
  const starts=s.players.map(p=>p.z)
  for(const p of s.players)p.hp=2000
  for(let tick=0;tick<180;tick++)step(s,{},dt)
  for(const [index,p] of s.players.entries()){
    assert.ok(Math.abs(p.z-starts[index])>1,p.id)
    assert.ok(p.damage>0&&p.hp<2000,p.id)
  }
})

test('reaction alone cannot authorize a shot while the avatar is still looking away vertically',t=>{
  t.mock.method(Math,'random',()=>.5)
  const s=duel(),[low]=s.players
  botInput(s,low,dt)
  s.time=1
  const input=botInput(s,low,dt)
  assert.equal(input.aim,'ads')
  assert.ok(input.pitch>0)
  assert.equal(input.fire,false)
})

test('a missed scan delays acquisition and a moving contact is sampled, not followed every tick',t=>{
  const random=t.mock.method(Math,'random',()=>.5)
  const s=duel(),[low,high]=s.players
  random.mock.mockImplementation(()=>0)
  assert.equal(botInput(s,low,dt).aim,'hip')
  random.mock.mockImplementation(()=>.5)
  s.time=.22
  const seen=botInput(s,low,dt)
  assert.equal(seen.aim,'ads')
  assert.equal(seen.fire,false)
  high.x+=.4
  s.time+=dt
  assert.equal(botInput(s,low,dt).yaw,seen.yaw)
  s.time+=.18
  assert.ok(botInput(s,low,dt).yaw>seen.yaw)
})

test('seeded tracking leaves recovery gaps and misses across difficulty levels',t=>{
  let seed=341
  t.mock.method(Math,'random',()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const results=(['easy','normal','hard'] as const).map(level=>{
    seed=341
    let count=0,hits=0,delay=0
    for(let n=0;n<18;n++){
      const s=duel(level),[bot,player]=s.players
      Object.assign(bot,{x:0,y:14,z:12})
      // Keep the test target alive long enough to measure multiple volleys.
      Object.assign(player,{x:0,y:14,z:-3,bot:false,hp:2000})
      for(let tick=0;tick<90;tick++)step(s,{},dt)
      const shots=s.events.filter(e=>e.kind==='shot'&&e.owner===bot.id)
      assert.ok(shots.some((e,i)=>i&&e.time-shots[i-1].time>.3))
      delay+=shots[0].time
      count+=shots.length
      hits+=s.events.filter(e=>e.kind==='hit'&&e.target===player.id).length
    }
    assert.ok(hits>0&&hits<count,level)
    return {delay,accuracy:hits/count}
  })
  const [easy,normal,hard]=results
  assert.ok(easy.delay>normal.delay&&normal.delay>hard.delay)
  assert.ok(easy.accuracy<normal.accuracy&&normal.accuracy<hard.accuracy)
})
