import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame, landingHeight, step, NETWORK_HZ} from '@rift/game'
import {LocalFrames} from '../src/frames.js'
import {Controls,preferences,parsePrefs} from '../src/controls.js'

const game=()=>createGame({mode:'training',bots:true,difficulty:'normal',teamSize:1,seed:19},[{id:'pilot',name:'Pilot',team:0}])
const tick=1/NETWORK_HZ

test('suspension interpolates without mutating prediction; touchdown keeps the last heading once',()=>{
  const s=game(),frames=new LocalFrames(),p=s.players[0],c=new Controls(preferences())
  p.motion='chute'
  p.deploy=.3
  p.wing={turn:.6,bank:.3,swing:.2,rate:.3,trim:0}
  frames.capture(s)
  s.time+=tick
  p.wing.bank=.7
  p.wing.turn=.8
  p.deploy=.4
  c.yaw=1
  c.followWing(p)
  const mid=frames.sample(s,tick*.5,p.id).players[0]
  assert.equal(mid.deploy,.35)
  assert.equal(mid.wing!.bank,.5)
  assert.equal(p.wing.bank,.7)
  assert.equal(c.yaw,1)
  p.motion='ground'
  delete p.wing
  delete p.deploy
  c.followWing(p)
  c.followWing(p)
  assert.equal(c.sample().yaw,1.8)
})

test('60/120 Hz presentation leaves simulation untouched and local look current',()=>{
  const s=game(), frames=new LocalFrames()
  const [me,bot]=s.players
  const x=me.x
  bot.yaw=Math.PI-.06
  frames.capture(s)
  s.time+=tick
  me.x+=.24
  me.lean=-.3
  me.yaw=.52
  bot.yaw=-Math.PI+.06
  const original=structuredClone(s)
  for(const alpha of [.25,.5,.75]){
    const render=frames.sample(s,tick*alpha,me.id)
    assert.ok(Math.abs(render.players[0].x-x-.24*alpha)<1e-7)
    assert.equal(render.players[0].lean,-.3*alpha)
    assert.equal(render.players[0].yaw,me.yaw)
    assert.ok(Math.abs(render.players[1].yaw-Math.PI)<.05)
    assert.equal(render.time,tick*alpha)
  }
  assert.deepEqual(s,original)
  me.lean=-1
  frames.capture(s)
  s.time+=tick
  me.lean=0
  assert.equal(frames.sample(s,tick*.5,me.id).players[0].lean,0)
})

test('presentation never blends death, spawn, seat swaps or large corrections',()=>{
  const s=game(),frames=new LocalFrames()
  const p=s.players[0]
  for(const change of [{alive:false},{alive:true},{deaths:1},{car:'car0'},{seat:2},{x:34}]){
    frames.capture(s)
    Object.assign(p,change)
    p.z+=.02
    s.time+=tick
    assert.strictEqual(frames.sample(s,tick*.5,p.id).players[0],p)
  }
  frames.capture(s)
  s.time+=tick*2
  assert.strictEqual(frames.sample(s,0,p.id),s)
})

test('vehicle motion, plane and passengers share an interpolation clock',()=>{
  const s=game(),frames=new LocalFrames()
  const car=s.cars[0],p=s.players[0]
  p.car=car.id
  p.x=car.x+.4
  const start=car.x,plane=s.plane.x
  frames.capture(s)
  car.x+=.5
  p.x+=.5
  car.roll=.22
  s.plane.x+=1
  s.time+=tick
  const v=frames.sample(s,tick*.5,p.id)
  assert.equal(v.cars[0].roll,.11)
  assert.equal(v.cars[0].x,start+.25)
  assert.equal(v.plane.x,plane+.5)
  assert.equal(v.players[0].x,start+.65)
})

test('shadow settings survive independent preset overrides and migrate old profiles',()=>{
  const prefs=preferences()
  prefs.quality='high'
  prefs.shadows='low'
  assert.equal(parsePrefs(JSON.stringify(prefs)).shadows,'low')
  assert.equal(parsePrefs(JSON.stringify({...prefs,shadows:false})).shadows,'off')
  assert.equal(parsePrefs(JSON.stringify({...prefs,shadows:true})).shadows,'high')
})


test('touchdown keeps the heading from a pulse on the last frame even with zero stored turn',()=>{
  const state=createGame({mode:'br',bots:false,difficulty:'normal',teamSize:1,seed:31},
    [{id:'p',name:'Pilot',team:0}])
  state.phase='playing'
  state.time=0
  const p=state.players[0],c=new Controls(preferences())
  Object.assign(p,{motion:'chute',x:0,z:0,y:landingHeight(state,0,0)+.02,vy:-4.9,deploy:1,
    wing:{turn:0,bank:0,swing:0,rate:0,trim:0}})
  c.player=()=>p
  c.yaw=.8
  c.followWing(p)
  c.route('KeyD',true,1)
  c.route('KeyD',false,12)
  const i=c.sample(false,33)
  step(state,{p:i},tick)
  assert.equal(p.motion,'ground')
  assert.ok(p.yaw>i.yaw+.04)
  c.landWing(p.yaw-i.yaw)
  c.followWing(p)
  step(state,{p:c.sample(false,66)},tick)
  assert.ok(Math.abs(c.yaw-p.yaw)<1e-8&&p.yaw>i.yaw+.04)
})
