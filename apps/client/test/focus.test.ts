import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '@rift/game'
import {assign,Controls,preferences} from '../src/controls.js'
import {focusHud} from '../src/focusHud.js'

test('focus follows the physical sprint binding without latching run or using touch auto-run',()=>{
  for(const behavior of ['hold','toggle','double','tap'] as const){
    const s=createGame({mode:'training',seed:8,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'A',team:0}])
    const c=new Controls(preferences()),p=s.players[0]
    c.player=()=>p
    c.prefs.bind.sprint.behavior=behavior
    const key=behavior==='hold'?'ShiftLeft':'KeyL'
    assign(c.prefs,'sprint',0,key)
    const tick=()=>step(s,{p:c.sample()},1/30)
    c.route('Mouse2',true,10)
    c.route('Mouse2',false,40)
    tick()
    assert.match(focusHud(p,key),/Hold breath/)
    c.route(key,true)
    tick()
    assert.ok(p.focus?.holding)
    assert.match(focusHud(p,key),/Holding breath/)
    c.route(key,false)
    tick()
    assert.equal(p.focus?.holding,false)
    assert.ok(!c.on('sprint'))
    c.route('touch:sprint',true)
    tick()
    assert.equal(p.focus?.holding,false)
    c.clear()
    tick()
    assert.equal(focusHud(p,key),'')
  }
})

test('leaving and reentering ADS while still holding the key never rearms an exhausted meter',()=>{
  for(const behavior of ['hold','toggle','double','tap'] as const){
    const s=createGame({mode:'training',seed:8,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'A',team:0}])
    const c=new Controls(preferences()),p=s.players[0]
    c.player=()=>p
    c.prefs.bind.sprint.behavior=behavior
    const toggle=()=>{c.route('Mouse2',true,10);c.route('Mouse2',false,40)}
    const tick=(n=1)=>{for(let j=0;j<n;j++)step(s,{p:c.sample()},1/30)}
    toggle()
    c.route('ShiftLeft',true)
    tick(240)
    assert.ok(p.focus?.locked)
    toggle()
    assert.equal(c.sample().focusKey,true)
    tick(220)
    assert.ok(p.focus.locked)
    toggle()
    tick()
    assert.ok(p.focus.locked&&!p.focus.holding)
    c.route('ShiftLeft',false)
    tick()
    c.route('ShiftLeft',true)
    tick()
    assert.ok(p.focus.holding)
  }
})

test('only the lung silhouette fills and recovers, with no separate bar or timer',()=>{
  const s=createGame({mode:'training',seed:8,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'A',team:0}])
  const c=new Controls(preferences()),p=s.players[0]
  c.player=()=>p
  const tick=(n:number)=>{for(let i=0;i<n;i++)step(s,{p:c.sample()},1/30)}
  const toggle=()=>{c.route('Mouse2',true,0);c.route('Mouse2',false,30)}
  const draw=()=>focusHud(p,'ShiftLeft')
  toggle()
  c.route('ShiftLeft',true)
  tick(120)
  assert.match(draw(),/^<svg class="focusGauge held"/)
  assert.match(draw(),/offset="50%"/)
  assert.doesNotMatch(draw(),/<(i|b|span|rect|progress|kbd)\b/)
  tick(120)
  assert.match(draw(),/class="focusGauge spent"/)
  assert.match(draw(),/offset="0%"/)
  c.route('ShiftLeft',false)
  toggle()
  tick(96)
  assert.match(draw(),/offset="50%"/)
  assert.equal(focusHud({...p,motion:'swim'},'ShiftLeft'),'')
  tick(96)
  assert.equal(draw(),'')
})
