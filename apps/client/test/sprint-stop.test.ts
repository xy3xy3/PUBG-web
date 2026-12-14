import assert from 'node:assert/strict'
import test from 'node:test'
import {canSprintFire,createGame,handling,NETWORK_HZ,predict,sprintCarry,step,weapon} from '@rift/game'
import {parseInput} from '../../server/src/validation.js'
import {assign,Controls,preferences} from '../src/controls.js'

function lane(){
  const s=createGame({mode:'training',seed:14,difficulty:'normal',teamSize:1,bots:false},
    [{id:'p',name:'Pilot',team:0}])
  const p=s.players[0],local=structuredClone(p),keys=new Controls(preferences())
  keys.player=()=>local
  const key=(code:string,down=true)=>keys.route(code,down,s.time*1000)
  const tap=(code:string)=>{key(code);key(code,false)}
  const tick=(count=1)=>{
    for(let n=0;n<count;n++){
      const input=keys.sample(false,s.time*1000)
      const wire=parseInput(JSON.parse(JSON.stringify(input)))
      assert.ok(wire)
      predict(s,local,input,1/NETWORK_HZ)
      step(s,{p:wire},1/NETWORK_HZ)
      for(const k of ['stance','x','z','vx','vz','sprint','sprintStop','crouchWindow','crouchCarry'] as const)
        assert.equal(local[k],p[k],k)
    }
  }
  return {s,p,local,keys,key,tap,tick}
}

test('a brief sprint release gets its own tick without letting go of W or stopping',()=>{
  for(const code of ['ShiftLeft','KeyJ']){
    const {p,keys,key,tick}=lane()
    if(code!=='ShiftLeft')assign(keys.prefs,'sprint',0,code)
    key('KeyW');key(code);tick(30)
    assert.ok(p.sprint)
    for(let n=0;n<3;n++){
      const start=p.z
      key(code,false);key(code) // release and re-press before the next simulation tick
      tick()
      assert.equal(p.sprint,false)
      assert.ok(p.z<start&&-p.vz>3&&sprintCarry(p))
      tick()
      assert.equal(p.sprint,true)
    }
    key(code,false);tick(12)
    assert.ok(!p.sprint&&!sprintCarry(p)&&-p.vz>=3)
  }
})

test('a sprinting hip action uses the widened game spread, including client prediction',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {s,p,local,key,tap,tick}=lane()
  key('KeyW');key('ShiftLeft');tick(30)
  const initial=p.slots[1]!.ammo
  tap('Mouse0');tick()
  assert.ok(p.sprint&&p.trigger&&canSprintFire(p)&&-p.vz>5)
  assert.equal(p.aim,'hip')
  assert.equal(p.slots[1]!.ammo,initial-1)
  assert.equal(local.slots[1]!.ammo,p.slots[1]!.ammo)
  assert.equal(local.cooldown,p.cooldown)
  const events=s.events.filter(e=>e.kind==='shot'&&e.owner===p.id)
  assert.equal(events.length,1)
  const spread=handling(p).spread
  assert.ok(spread>handling({...p,sprint:false}).spread)
  assert.ok(Math.abs(Math.hypot(events[0].aimX!,events[0].aimY!)-spread*Math.SQRT1_2)<1e-6)
})

test('sprint fire does not bypass reload, airborne or utility restrictions',()=>{
  for(const action of ['reload','jump','mist','orb']){
    const {s,p,local,key,tap,tick}=lane()
    for(const actor of [p,local]){
      if(action==='reload')actor.slots[1]!.ammo--
      if(action==='mist'||action==='orb'){
        actor.slot=action==='mist'?3:1
        actor.slots[actor.slot]=weapon(action)
      }
    }
    key('KeyW');key('ShiftLeft');tick(30)
    const ammo=p.slots[p.slot]!.ammo
    if(action==='jump')tap('Space')
    tap(action==='reload'?'KeyR':'Mouse0');tick()
    assert.equal(p.sprint,true)
    if(action==='jump')assert.equal(p.motion,'air')
    if(action!=='reload')assert.equal(canSprintFire(p),false)
    assert.equal(p.task,null)
    assert.equal(p.slots[p.slot]!.ammo,ammo)
    assert.equal(local.slots[local.slot]!.ammo,ammo)
    assert.equal(s.projectiles.length,0)
  }
})

test('sprint release retains momentum before and through a quick crouch pair, without adding speed',()=>{
  const {p,key,tap,tick}=lane()
  key('KeyW');key('ShiftLeft');tick(30)
  const speed=-p.vz
  key('KeyW',false);key('ShiftLeft',false);tick()
  assert.ok(-p.vz>5&&-p.vz<speed)
  tap('KeyC');tick()
  assert.equal(p.stance,'crouch')
  tap('KeyC');tick(4)
  assert.equal(p.stance,'stand')
  const carry=-p.vz
  assert.ok(carry>4&&carry<speed)
  key('KeyW');tick()
  assert.ok(-p.vz>4&&-p.vz<=carry)
})

test('releasing W coasts briefly after sprinting but braking after a normal step stays short',()=>{
  for(const sprint of [false,true]){
    const {p,key,tick}=lane()
    key('KeyW')
    if(sprint)key('ShiftLeft')
    tick(30)
    assert.equal(sprintCarry(p),sprint)
    const start=p.z
    key('KeyW',false) // even when Shift stays held
    let speed=-p.vz
    for(let n=0;n<24;n++){
      tick()
      assert.equal(p.sprint,false)
      if(n===0)assert.equal(sprintCarry(p),sprint)
      if(n>=6)assert.equal(sprintCarry(p),false)
      assert.ok(-p.vz>=0&&-p.vz<=speed)
      speed=-p.vz
    }
    assert.equal(p.vz,0)
    if(!sprint)assert.ok(start-p.z>.3&&start-p.z<.42)
  }
})

test('countersteering, strafing and aiming immediately cancel the on-foot sprint carry',()=>{
  for(const action of ['KeyS','KeyD','Mouse2']){
    const {p,key,tap,tick}=lane()
    key('KeyW');key('ShiftLeft');tick(30)
    key('KeyW',false);key('ShiftLeft',false);tick()
    assert.ok(sprintCarry(p))
    if(action==='Mouse2')tap(action)
    else key(action)
    tick()
    assert.ok(!sprintCarry(p))
    assert.equal(p.sprintStop,undefined)
    if(action==='Mouse2')assert.equal(p.aim,'ads')
    if(action==='KeyD')assert.ok(p.vx>0)
    if(action==='KeyS'){tick(10);assert.ok(p.vz>0)}
  }
})

test('W, double crouch, W preserves the two poses and existing speed, even within one keyboard sample',()=>{
  for(const sameTick of [false,true])for(const held of [false,true]){
    const {p,keys,key,tap,tick}=lane()
    const code=sameTick?'KeyJ':'KeyC'
    if(sameTick)assign(keys.prefs,'crouch',0,code)
    key('KeyW');tick(30)
    if(!held)key('KeyW',false)
    tap(code)
    if(sameTick)tap(code)
    tick()
    assert.equal(p.stance,'crouch')
    if(!sameTick)tap(code)
    tick()
    assert.equal(p.stance,'stand')
    assert.ok(p.crouchCarry)
    tick(3)
    assert.ok(-p.vz>2&&-p.vz<=3)
    const before=-p.vz
    if(!held)key('KeyW')
    tick()
    assert.ok(-p.vz>before&&-p.vz<=3)
    tick(10)
    assert.equal(p.crouchCarry,undefined)
  }
})

test('an attempted double crouch under a low roof cannot trigger a slide through a denied rise',()=>{
  const {p,local,key,tap,tick}=lane()
  key('KeyW');tick(30)
  for(const actor of [p,local])Object.assign(actor,{x:-52,z:6.58})
  key('KeyW',false);tap('KeyC');tick()
  tap('KeyC');tick()
  assert.equal(p.stance,'crouch')
  assert.equal(p.crouchCarry,undefined)
  // The denied rise consumes the first edge; a third press cannot reuse it.
  tap('KeyC');tick()
  assert.equal(p.stance,'crouch')
  assert.equal(p.crouchCarry,undefined)
  tick(22)
  assert.equal(p.vz,0)
  assert.equal(p.crouchWindow,undefined)
})

test('repeated crouch presses cannot generate speed, extend an active carry or launch from rest',()=>{
  const {p,key,tap,tick}=lane()
  for(let n=0;n<4;n++){tap('KeyC');tick()}
  assert.equal(p.crouchCarry,undefined)
  assert.equal(p.vz,0)
  key('KeyW');tick(30);key('KeyW',false)
  tap('KeyC');tick()
  tap('KeyC');tick()
  assert.ok(p.crouchCarry)
  for(let n=0;n<4;n++){
    const speed=-p.vz,remaining=p.crouchCarry
    tap('KeyC');tick()
    assert.ok(-p.vz>=0&&-p.vz<speed)
    assert.ok((p.crouchCarry??0)<remaining)
  }
  tick(30)
  assert.equal(p.crouchCarry,undefined)
  assert.equal(p.vz,0)
})

test('manual C-W-C changes stance twice without losing sprint momentum or creating a new impulse',()=>{
  for(const keepSprint of [false,true]){
    const {p,key,tap,tick}=lane()
    key('KeyW');key('ShiftLeft');tick(30)
    const entry=-p.vz
    key('KeyW',false)
    if(!keepSprint)key('ShiftLeft',false)
    tick()
    tap('KeyC');tick()
    assert.equal(p.stance,'crouch')
    key('KeyW');tick(2)
    assert.equal(p.stance,'crouch')
    tap('KeyC');tick()
    assert.equal(p.stance,'stand')
    assert.ok(p.crouchCarry)
    assert.ok(-p.vz>4)
    if(!keepSprint)assert.ok(-p.vz<=entry)
  }
})
