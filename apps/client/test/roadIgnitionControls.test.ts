import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,NETWORK_HZ,step} from '@rift/game'
import {ride} from '../../../packages/game/src/movement.js'
import {parseInput} from '../../server/src/validation.js'
import {assign,Controls,preferences} from '../src/controls.js'

test('a physical W tap switches to the driver seat without starting; holding W+Space starts without rolling',()=>{
  const s=createGame({mode:'training',seed:42,bots:false,difficulty:'normal',teamSize:1},[{id:'a',name:'Driver',team:0}])
  const p=s.players[0],c=s.cars[0],dt=1/NETWORK_HZ
  assert.ok(ride(s,p,c,1))
  c.speed=0;c.fuel=45;c.engineOff=true
  const cfg=preferences()
  assert.deepEqual(assign(cfg,'seat1',1,'KeyW'),[])
  const controls=new Controls(cfg)
  controls.player=()=>p
  controls.vehicle=()=>c
  const input=(key:string,down=true)=>controls.route(key,down,s.time*1000)
  const tick=()=>{
    controls.follow(c,dt,p.seat)
    const wire=parseInput(JSON.parse(JSON.stringify(controls.sample(false,s.time*1000))))
    assert.ok(wire)
    step(s,{a:wire},dt)
    return wire
  }
  tick()
  input('KeyW')
  assert.equal(tick().seatRequest,0)
  assert.equal(p.seat,0)
  input('KeyW',false)
  for(let n=0;n<30;n++)tick()
  assert.equal(c.engineOff,true)
  input('Space');input('KeyW')
  for(let n=0;n<Math.ceil(.25*NETWORK_HZ);n++)assert.equal(tick().brake,true)
  assert.equal(c.engineOff,undefined)
  assert.equal(c.speed,0)
  input('Space',false)
  tick()
  assert.ok(c.speed>0)
})

test('Space already held by the passenger stays active when W moves them to the driver seat',()=>{
  const s=createGame({mode:'training',seed:42,bots:false,difficulty:'normal',teamSize:1},[{id:'a',name:'Driver',team:0}])
  const p=s.players[0],c=s.cars[0],dt=1/NETWORK_HZ
  assert.ok(ride(s,p,c,1))
  c.engineOff=true;c.fuel=45;c.speed=0
  const cfg=preferences()
  assign(cfg,'seat1',1,'KeyW')
  const controls=new Controls(cfg)
  controls.player=()=>p
  controls.vehicle=()=>c
  const tick=()=>{
    controls.follow(c,dt,p.seat)
    const wire=parseInput(JSON.parse(JSON.stringify(controls.sample(false,s.time*1000))))
    assert.ok(wire)
    step(s,{a:wire},dt)
    return wire
  }
  tick()
  controls.route('Space',true)
  assert.ok(!tick().brake)
  controls.route('KeyW',true)
  assert.equal(tick().brake,true)
  assert.equal(p.seat,0)
  for(let i=0;i<25;i++)assert.equal(tick().brake,true)
  assert.equal(c.engineOff,undefined)
  assert.equal(c.speed,0)
  controls.route('Space',false)
  assert.ok(!tick().brake)
  assert.ok(c.speed>0)
})
