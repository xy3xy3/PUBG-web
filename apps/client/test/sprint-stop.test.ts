import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,NETWORK_HZ,predict,sprintCarry,step} from '@rift/game'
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
  return {p,local,keys,key,tap,tick}
}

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
    if(!sprint)assert.ok(start-p.z>.2&&start-p.z<.32)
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
