import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '@rift/game'
import {assign,Controls,mapRouteModifier,parsePrefs,preferences} from '../src/controls.js'
const game=()=>createGame({mode:'training',teamSize:1,difficulty:'normal',seed:6,bots:false},[{id:'me',team:0,name:'Me'}])
const press=(c:Controls,key:string)=>{c.route(key,true,1);c.route(key,false,2)}

test('old profiles retain both custom slots, unbound keys and new safe defaults',()=>{
  const p=preferences()
  const old=JSON.parse(JSON.stringify(p))
  for(const k of ['focus','mapModifier','autoRun','useBandage','mapClear','throttleUp'])delete old.bind[k]
  old.bind.forward.keys=['Equal','KeyI']
  old.bind.bench.keys=['','']
  old.bind.sprint.keys=['KeyL','ShiftRight']
  const c=parsePrefs(JSON.stringify(old))
  assert.deepEqual(c.bind.forward.keys,['Equal','KeyI'])
  assert.deepEqual(c.bind.bench.keys,['',''])
  assert.deepEqual(c.bind.sprint.keys,['KeyL','ShiftRight'])
  assert.deepEqual(c.bind.autoRun.keys,['',''])
  assert.deepEqual(c.bind.mapClear.keys,['Delete',''])
})

test('separate focus follows physical press, not sprint or stuck toggle',()=>{
  const s=game(),p=s.players[0],c=new Controls(preferences())
  c.player=()=>p
  assign(c.prefs,'focus',0,'KeyO')
  press(c,'Mouse2')
  c.route('ShiftLeft',true)
  assert.equal(c.sample().focusKey,false)
  c.route('ShiftLeft',false)
  c.route('KeyO',true)
  step(s,{me:c.sample()},1/30)
  assert.equal(p.focus?.holding,true)
  c.route('KeyO',false)
  step(s,{me:c.sample()},1/30)
  assert.equal(p.focus?.holding,false)
})

test('independent action binding emits existing commands and autorun cancels on manual or overlay input',()=>{
  const s=game(),p=s.players[0],c=new Controls(preferences())
  c.player=()=>p
  p.hp=50;p.bag.bandage=2
  assign(c.prefs,'useBandage',0,'Digit7')
  assign(c.prefs,'kick',0,'KeyO')
  assign(c.prefs,'selectSmoke',0,'Digit8')
  p.bag.smoke=1
  press(c,'Digit8')
  assert.deepEqual(c.sample().commands,[{op:'equip',id:'smoke'}])
  press(c,'Digit7')
  assert.deepEqual(c.sample().commands,[{op:'use',id:'bandage'}])
  press(c,'KeyO')
  assert.deepEqual(c.sample().actions,['kick'])
  press(c,'Equal')
  assert.equal(c.sample().moveZ,1)
  c.route('KeyS',true)
  assert.equal(c.sample().moveZ,-1)
  c.route('KeyS',false)
  assert.equal(c.sample().moveZ,0)
  press(c,'Equal')
  c.clear(true,'map')
  assert.equal(c.sample('map').moveZ,0)
})

test('map route modifier is configurable without stealing on-foot movement',()=>{
  const p=preferences()
  assert.equal(mapRouteModifier(p,{altKey:true,ctrlKey:false,shiftKey:false,metaKey:false}),true)
  assert.deepEqual(assign(p,'mapModifier',0,'ControlLeft'),[])
  assert.equal(p.bind.walk.keys[0],'ControlLeft')
  assert.equal(mapRouteModifier(p,{altKey:true,ctrlKey:false,shiftKey:false,metaKey:false}),false)
  assert.equal(mapRouteModifier(p,{altKey:false,ctrlKey:true,shiftKey:false,metaKey:false}),true)
})

test('independent glider throttle respects its release and falls back per control',()=>{
  const s=game(),p=s.players[0],c=new Controls(preferences())
  c.player=()=>p
  assign(c.prefs,'throttleUp',0,'KeyO')
  const glider=s.cars.find(v=>v.kind==='glider')
  assert.ok(glider)
  c.follow(glider,.1)
  c.route('ShiftLeft',true)
  assert.equal(c.movement().sprint,false)
  c.route('KeyO',true)
  assert.equal(c.movement().sprint,true)
  c.route('KeyO',false)
  assert.equal(c.movement().sprint,false)
  c.route('ControlLeft',true)
  assert.equal(c.movement().walk,true)
})
