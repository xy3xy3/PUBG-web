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
    const x=241,z=index?-60:-3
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

function contacts(){
  const s=createGame({mode:'br',bots:false,difficulty:'normal',teamSize:1,seed:71},[
    {id:'observer-bot',team:0,name:'Observer bot'},
    {id:'left',team:1,name:'Left'},
    {id:'right',team:2,name:'Right'}
  ])
  s.phase='playing'
  s.time=0
  s.loot=[]
  const [p,a,b]=s.players
  Object.assign(p,{x:0,y:30,z:0,motion:'ground',yaw:0,pitch:0,slot:1,bag:{}})
  p.slots[1]=weapon('pulse')
  Object.assign(a,{x:-5,y:30,z:-22,motion:'ground'})
  Object.assign(b,{x:5,y:30,z:-24,motion:'ground'})
  assert.ok(canSee(s,p,a)&&canSee(s,p,b))
  return {s,p,a,b}
}

test('multi-contact view stays committed during one-scan distance swaps then accepts a sustained closer threat',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {s,p,b}=contacts()
  const scan=()=>{const result=botInput(s,p,dt);s.time+=.17;return result}
  assert.ok(scan().yaw<0)
  let reversals=0
  for(let n=0;n<10;n++){
    b.z=n%2?-24:-13
    if(scan().yaw>0)reversals++
  }
  assert.equal(reversals,0)
  b.z=-13
  assert.ok(scan().yaw<0)
  assert.ok(scan().yaw>0)
})

test('a new close threat or a downed previous opponent never waits for a second scan',t=>{
  t.mock.method(Math,'random',()=>.5)
  for(const reason of ['close','downed','eliminated']){
    const {s,p,a,b}=contacts()
    assert.ok(botInput(s,p,dt).yaw<0)
    s.time=.17
    if(reason==='close')Object.assign(b,{x:2,z:-5})
    else if(reason==='downed')a.down=true
    else a.alive=false
    const input=botInput(s,p,dt)
    assert.ok(input.yaw>0,reason)
    assert.equal(input.fire,false,reason)
  }
})

test('a one-tick obscuration neither snaps the view to another contact nor permits a stale shot',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {s,p,a,b}=contacts()
  s.time=.34
  assert.ok(botInput(s,p,dt).yaw<0)
  p.pitch=.37
  p.aim='ads'
  s.areas.push({x:-2.5,y:30,z:-11,kind:'smoke',owner:'left',time:4,radius:2})
  assert.equal(canSee(s,p,a),false)
  assert.equal(canSee(s,p,b),true)
  s.time+=dt
  const hidden=botInput(s,p,dt)
  assert.equal(hidden.yaw,p.yaw)
  assert.equal(hidden.pitch,p.pitch)
  assert.equal(hidden.aim,'ads')
  assert.equal(hidden.fire,false)
  s.areas=[]
  s.time=.51
  const again=botInput(s,p,dt)
  assert.ok(again.yaw<0)
  assert.equal(again.fire,false)
})
