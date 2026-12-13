import test from 'node:test'
import assert from 'node:assert/strict'
import { architecture, botInput, createGame, step, world, type Config } from '@rift/game'

const config: Config = { mode:'tdm', teamSize:5, difficulty:'normal', bots:false, seed:17 }
const dt=1/30

test('reaction delay scales with difficulty and sight is lost to smoke', t=>{
  t.mock.method(Math,'random',()=>.5)
  for (const difficulty of ['hard','easy'] as const) {
    const s=createGame({ ...config, difficulty },[{id:'a',name:'A',team:0},{id:'b',name:'B',team:1}])
    s.time=0
    const [p,v]=s.players
    Object.assign(p,{x:-42,z:-4,yaw:0})
    Object.assign(v,{x:-42,z:-13})
    assert.equal(botInput(s,p,dt).fire,false)
    s.time=.32
    assert.equal(botInput(s,p,dt).fire,difficulty==='hard')
    s.time=.91
    assert.equal(botInput(s,p,dt).fire,true)
    s.areas.push({ x:-42,y:3.5,z:-8,kind:'smoke',radius:3,time:6,owner:'b' })
    s.time+=dt
    const hidden=botInput(s,p,dt)
    assert.equal(hidden.fire,false)
    assert.equal(hidden.aim,'hip','tracking must stop even before the next scan')
    v.x=-39
    assert.equal(botInput(s,p,dt).yaw,hidden.yaw,'motion behind smoke cannot update a contact')
    s.time=1.21
    assert.equal(botInput(s,p,dt).fire,false)
    s.areas.length=0
    v.z=10
    s.time=1.6
    assert.equal(botInput(s,p,dt).fire,false)
  }
})

test('a silent opponent behind the player is not visible, even up close', t=>{
  t.mock.method(Math,'random',()=>.5)
  const s=createGame(config,[{id:'a',name:'A',team:0},{id:'b',name:'B',team:1}])
  const [p,v]=s.players
  Object.assign(p,{x:-42,z:-4,yaw:0})
  Object.assign(v,{x:-42,z:-2})
  s.time=0
  const first=botInput(s,p,dt)
  assert.equal(first.aim,'hip')
  assert(!first.fire)
  s.time=1
  assert.equal(botInput(s,p,dt).aim,'hip')
})

test('the Foundry center patrol crosses the gantry and descends from either spawn',t=>{
  t.mock.method(Math,'random',()=>.5)
  const deck=world('foundry').boxes.find(b=>b.kind==='gantry')!
  for (const team of [0,1]) {
    const s=createGame({...config,arena:'foundry'},Array.from({length:3},(_,i)=>({
      id:String(i),team,name:'Pilot '+i
    })))
    s.time=0
    s.phase='playing'
    const pilot=s.players[2]
    const side=team===0?1:-1
    pilot.bot=true
    let crossed=false
    for(let n=0;n<18/dt;n++) {
      step(s,{},dt)
      if (pilot.x*side>3 && Math.abs(pilot.y-deck.y-deck.h)<.1) crossed=true
      if (crossed && pilot.x*side>16 && pilot.y<deck.y-2) break
    }
    assert(crossed,'center patrol must reach the raised deck')
    assert(pilot.x*side>16 && pilot.y<deck.y-2,'patrol must clear the rail on the far side')
  }
})

test('island rescues can reach the top floor and return via each stairwell', t=>{
  let seed=6312
  t.mock.method(Math,'random',()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const buildings=architecture('br').filter(b=>b.levels>1)
  assert(buildings.some(b=>b.levels>=4))
  for (const b of buildings) for (const up of [true,false]) {
    const s=createGame({ ...config, mode:'br', teamSize:2 },[
      {id:'a',name:'A',team:0},{id:'b',name:'B',team:0},{id:'c',name:'C',team:1}
    ])
    s.loot=[]
    s.phase='playing'
    s.time=0
    const [pilot,ally,rival]=s.players
    const outside={x:b.x,y:b.y,z:b.z+b.front*(b.d/2+2)}
    const upper={x:b.x,y:b.y+b.h*(b.levels-1),z:b.z}
    Object.assign(pilot,{bot:true,motion:'ground',yaw:b.front===1?0:Math.PI},up?outside:upper)
    Object.assign(ally,{down:true,hp:80,motion:'ground'},up?upper:outside)
    Object.assign(rival,{x:400,y:12,z:0,motion:'ground'})
    for(let n=0;n<27/dt && ally.down;n++) step(s,{},dt)
    const label=b.style+' '+b.x+','+b.z+(up?' up':' down')
    assert(s.events.some(e=>e.kind==='revive' && e.target===ally.id),label)
    assert(ally.alive && !ally.down,label)
  }
})

test('squad regroups with the human and leaves one teammate to finish the revive', t=>{
  t.mock.method(Math,'random',()=>.5)
  const s=createGame({ ...config, mode:'br', teamSize:4 },[
    {id:'a',name:'A',team:0},{id:'b',name:'B',team:0},
    {id:'c',name:'C',team:0},{id:'d',name:'D',team:1}
  ])
  s.loot=[]
  s.phase='playing'
  s.time=0
  const [pilot,one,two,rival]=s.players
  Object.assign(pilot,{x:0,z:0,y:14,motion:'ground'})
  Object.assign(one,{x:-33,z:0,y:14,motion:'ground',bot:true})
  Object.assign(two,{x:33,z:0,y:14,motion:'ground',bot:true})
  Object.assign(rival,{x:296,z:0,y:6,motion:'ground'})
  for(let n=0;n<180;n++) step(s,{},dt)
  for(const v of [one,two]) assert(Math.hypot(v.x,v.z)<15)
  Object.assign(pilot,{hp:75,down:true})
  for(let n=0;n<210 && pilot.down;n++) {
    step(s,{},dt)
    assert(s.players.filter(v=>v.task?.kind==='revive').length<=1)
  }
  assert(s.events.some(e=>e.kind==='revive' && e.target===pilot.id))
})

test('an ally can route through a closed entrance and complete a revive', t=>{
  t.mock.method(Math,'random',()=>.5)
  const s=createGame({ ...config, mode:'br', teamSize:2 },[
    {id:'a',name:'A',team:0},{id:'b',name:'B',team:0},{id:'c',name:'C',team:1}
  ])
  s.time=0
  s.phase='playing'
  s.loot=[]
  const [pilot,ally,rival]=s.players
  Object.assign(pilot,{x:-17,z:-7,y:14,yaw:0,motion:'ground',bot:true})
  Object.assign(ally,{x:-17,z:-15,y:14,motion:'ground',down:true,hp:70})
  Object.assign(rival,{x:296,z:0,y:6,motion:'ground'})
  for(let n=0;n<240 && ally.down;n++) step(s,{},dt)
  assert(s.events.some(e=>e.kind==='door' && e.owner===pilot.id))
  assert(s.events.some(e=>e.kind==='revive' && e.target===ally.id))
  assert.equal(ally.down,false)
  assert.equal(ally.alive,true)
})

test('a bot takes supplies and heals when no contact is visible',()=>{
  const s=createGame(config,[{id:'a',name:'A',team:0}])
  const p=s.players[0]
  // This fixture switches a human to a bot after spawn. Give it the bot's
  // single first aid and no med kit, independent of the lobby preset.
  Object.assign(p,{bot:true,hp:31})
  p.bag.aid=1
  delete p.bag.med
  p.slots[2]=null
  s.phase='playing'
  s.time=0
  s.loot=[{id:'kit',item:'med',count:1,x:p.x,y:p.y,z:p.z}]
  for(let n=0;n<150;n++) step(s,{},dt)
  assert.equal(p.bag.med,1)
  assert.equal(p.hp,75)
  assert.equal(p.bag.aid,undefined)
})
