import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assign,Controls,parsePrefs,preferences} from '../src/controls.js'
import {createGame,step} from '@rift/game'

test('cancelled touch holds and taps release independently of keyboard input',()=>{
  const c=new Controls(preferences())
  c.route('ShiftLeft',true)
  c.route('touch:sprint',true)
  c.route('ShiftLeft',false)
  assert.ok(c.on('sprint'))
  c.cancelTouch('sprint')
  assert.ok(!c.on('sprint'))
  c.route('ShiftLeft',true)
  c.route('touch:sprint',true)
  c.cancelTouch('sprint')
  assert.ok(c.on('sprint'))
  c.route('ShiftLeft',false)
  assert.ok(!c.on('sprint'))
  c.prefs.bind.ads.behavior='tap'
  c.route('touch:ads',true,0)
  c.cancelTouch('ads')
  c.route('touch:ads',false,20)
  assert.ok(!c.on('ads'))
  c.route('touch:ads',true,100)
  c.route('touch:ads',false,120)
  assert.ok(c.on('ads'))
})

test('direct seat bindings load from old settings and share keys with on-foot actions',()=>{
  const prefs=preferences()
  const legacy=JSON.parse(JSON.stringify(prefs))
  delete legacy.bind.seat4
  assert.equal(parsePrefs(JSON.stringify(legacy)).bind.seat4.keys[0],'Ctrl+Digit4')
  assert.deepEqual(assign(prefs,'seat3',1,'KeyQ'),[])
  assert.deepEqual(assign(prefs,'seat1',1,'Digit1'),[])
  assert.deepEqual(assign(prefs,'seat2',0,'Alt+Shift+KeyK'),[])
  const controls=new Controls(parsePrefs(JSON.stringify(prefs)))
  const s=createGame({mode:'training',seed:1,bots:false,difficulty:'easy',teamSize:1},[{id:'p',name:'P',team:0}])
  controls.follow(s.cars[0],.1,1)
  controls.route('Digit1',true)
  const seat=controls.sample()
  assert.equal(seat.seatRequest,0)
  assert.ok(!seat.actions.includes('slot1'))
  controls.route('Digit1',false)
  controls.route('KeyQ',true)
  assert.equal(controls.sample().seatRequest,2)
  controls.route('KeyQ',false)
  controls.route('AltLeft',true)
  controls.route('ShiftRight',true)
  controls.route('KeyK',true)
  assert.equal(controls.sample().seatRequest,1)
  controls.clear()
  controls.follow(undefined,.1)
  controls.route('Digit1',true)
  controls.route('KeyQ',true)
  const foot=controls.sample()
  assert.ok(foot.actions.includes('slot1'))
  assert.equal(foot.lean,-1)
  assert.equal(foot.seatRequest,undefined)
  assert.deepEqual(assign(prefs,'seat4',1,'KeyQ'),['seat3'])
  assert.equal(prefs.bind.leanL.keys[0],'KeyQ')
})

test('releasing a scoped shot clears tap ADS until the next deliberate tap',()=>{
  const c=new Controls(preferences())
  const s=createGame({mode:'training',bots:false,difficulty:'normal',teamSize:1,seed:8},[{id:'p',name:'A',team:0}])
  const p=s.players[0]
  p.slot=2
  c.player=()=>p
  const tick=()=>step(s,{p:c.sample()},1/30)
  const tap=()=>{c.route('Mouse2',true,0);c.route('Mouse2',false,40)}
  tap()
  c.route('Mouse0',true)
  tick()
  tick()
  assert.equal(p.scopeHold,true)
  assert.equal(p.aim,'ads')
  c.route('Mouse0',false)
  for(let i=0;i<70;i++)tick()
  assert.equal(p.aim,'hip')
  assert.ok(!c.on('ads'))
  tap()
  tick()
  assert.equal(p.aim,'ads')
})

test('throwable wheel consumes relative look and scroll while keeping movement',()=>{
  const c=new Controls(preferences())
  const p=createGame({mode:'training',bots:false,difficulty:'normal',teamSize:1,seed:5},[{id:'a',name:'A',team:0}]).players[0]
  c.player=()=>p
  c.route('KeyW',true)
  c.route('KeyG',true,0)
  c.look(0,-60,1)
  assert.equal(c.wheel?.index,0)
  assert.equal(c.pitch,0)
  c.route('WheelDown',true,300)
  c.route('WheelDown',false,301)
  assert.equal(c.wheel?.index,1)
  assert.equal(c.sample().moveZ,1)
  c.route('KeyG',false,400)
  assert.deepEqual(c.sample().commands,[{op:'equip',id:'smoke'}])
  assert.equal(c.wheel,undefined)
  c.route('KeyG',true,600)
  c.route('KeyG',false,630)
  assert.deepEqual(c.sample().actions,['cycle'])
  c.route('KeyG',true,800)
  c.look(0,-40,1)
  c.route('Escape',true,900)
  c.route('KeyG',false,920)
  assert.deepEqual(c.sample().commands,[])
})

test('right mouse toggles toss style only in slot five and never leaves ADS active',()=>{
  const c=new Controls(preferences())
  const p=createGame({mode:'training',bots:false,difficulty:'normal',teamSize:1,seed:5},[{id:'a',name:'A',team:0}]).players[0]
  c.player=()=>p
  p.slot=5
  c.route('Mouse2',true,0)
  assert.deepEqual(c.sample(false,330).actions,['toss'])
  c.route('Mouse2',false,370)
  c.route('Mouse2',true,410)
  c.route('Mouse2',false,430)
  assert.deepEqual(c.sample().actions,['toss'])
  p.slot=1
  assert.equal(c.sample().aim,'hip')
  c.route('Mouse2',true,500)
  c.route('Mouse2',false,550)
  assert.equal(c.sample().aim,'ads')
})

test('persistent conflict resolution preserves shared vault key, validates imports',()=>{
  const p=preferences()
  assert.deepEqual(assign(p,'prone',1,'KeyC'),['crouch'])
  assert.equal(p.bind.crouch.keys[0],'')
  assign(p,'fire',1,'WheelDown')
  assert.equal(p.bind.zoomOut.keys[0],'')
  assert.deepEqual(parsePrefs(JSON.stringify(p)),p)
  assert.throws(()=>parsePrefs('{"bind":{"fire":{"keys":["<x>",""]}}}'))
})
test('independent vault/jump and double tap, quick clicks, stance exclusivity and release',()=>{
  const c=new Controls(preferences())
  c.route('Space',true)
  assert.deepEqual(c.sample().actions,['jump','vault'])
  c.route('Space',false)
  assign(c.prefs,'vault',0,'KeyL')
  c.route('Space',true)
  assert.deepEqual(c.sample().actions,['jump'])
  c.prefs.bind.sprint.behavior='double'
  c.route('ShiftLeft',true,0)
  c.route('ShiftLeft',false,42)
  assert.equal(c.sample().sprint,false)
  c.route('ShiftLeft',true,150)
  assert(c.sample().sprint)
  c.route('Mouse0',true)
  c.route('Mouse0',false)
  assert(c.sample().fire)
  assert(!c.sample().fire)
  c.route('KeyC',true)
  c.route('KeyZ',true)
  assert(c.sample().prone)
  assert(!c.sample().crouch)
  c.clear()
  assert(!c.sample().prone)
})
test('driver brake, parking and ignition do not trigger jump or prone and survive binding reload',()=>{
  const c=new Controls(parsePrefs(JSON.stringify(preferences())))
  const car={id:'test',x:0,y:0,z:0,yaw:0,speed:5,hp:420}
  c.follow(car,.03)
  c.route('Space',true)
  c.route('KeyZ',true)
  c.route('KeyJ',true)
  const press=c.sample()
  assert.equal(press.brake,true)
  assert.deepEqual(press.actions,['engine','handbrake'])
  assert.equal(press.prone,false)
  const held=c.sample()
  assert.equal(held.brake,true)
  assert.deepEqual(held.actions,[])
  c.route('Space',false)
  c.route('KeyJ',false)
  c.route('KeyZ',false)
  assert.ok(!c.sample().brake)
  c.follow(car,.03,1)
  c.route('KeyZ',true)
  assert.deepEqual(c.sample().actions,[])
  c.route('KeyZ',false)
  c.follow(undefined,.03)
  c.route('Space',true)
  c.route('KeyZ',true)
  const onFoot=c.sample()
  assert.equal(onFoot.prone,true)
  assert.deepEqual(onFoot.actions,['jump','vault'])
  assert.ok(!onFoot.brake)
})
test('remapped crouch edges survive a slow frame, holding crouch emits only once',()=>{
  const c=new Controls(preferences())
  assign(c.prefs,'crouch',0,'KeyK')
  c.route('KeyK',true)
  c.route('KeyK',false)
  c.route('KeyW',true)
  c.route('KeyW',false)
  c.route('KeyK',true)
  const first=c.sample()
  assert.equal(first.moveZ,1)
  assert.equal(first.crouch,true)
  assert.deepEqual(first.actions,['crouchPress'])
  const second=c.sample()
  assert.equal(second.crouch,false)
  assert.deepEqual(second.actions,['crouchPress'])
  assert.equal(c.sample().moveZ,0)
  assert.deepEqual(c.sample().actions,[])
  c.clear()
  c.prefs.bind.crouch.behavior='hold'
  c.route('KeyK',true)
  assert.deepEqual(c.sample().actions,['crouchPress'])
  assert.deepEqual(c.sample().actions,[])
  c.route('KeyK',false)
  assert.equal(c.sample().crouch,false)
})
test('inventory preserves held movement and loot commands without forwarding combat input',()=>{
  const c=new Controls(preferences())
  assign(c.prefs,'forward',0,'KeyL')
  assert.ok(c.inventoryKey('KeyL')&&!c.inventoryKey('KeyW'))
  c.route('KeyL',true)
  c.route('ShiftLeft',true)
  c.route('Mouse0',true)
  c.route('Mouse2',true,0)
  c.route('KeyR',true)
  c.clear(true,true)
  c.commands.push({op:'take',id:'l4'})
  const i=c.sample('inventory',400)
  assert.equal(i.moveZ,1)
  assert.equal(i.sprint,true)
  assert.equal(i.fire,false)
  assert.equal(i.aim,'hip')
  assert.deepEqual(i.actions,[])
  assert.deepEqual(i.commands,[{op:'take',id:'l4'}])
  c.route('KeyL',false)
  c.route('ShiftLeft',false)
  c.route('KeyD',true)
  assert.equal(c.sample('inventory').moveZ,0)
  assert.equal(c.sample('inventory').moveX,1)
  assert.equal(c.sample(true).moveX,0)
  assert.equal(c.sample().moveX,1)
  c.route('KeyD',false)
  assert.equal(c.sample().moveX,0)
})
test('two quick holster taps produce two distinct commands on a slow frame',()=>{
  const c=new Controls(preferences())
  for(let n=0;n<2;n++){
    c.route('KeyX',true)
    c.route('KeyX',false)
  }
  assert.deepEqual(c.sample().actions,['holster'])
  assert.deepEqual(c.sample().actions,['holster'])
  assert.deepEqual(c.sample().actions,[])
})
test('aiming scales by individual zoom, inversion and free look stays independent',()=>{
  const c=new Controls(preferences())
  c.look(30,10,1)
  const y=c.yaw
  c.prefs.invertY=true
  c.prefs.values.zoom3=50
  c.route('Mouse2',true,0)
  c.route('Mouse2',false,72)
  c.look(30,10,3)
  assert(Math.abs(c.yaw-1.1*y)<1e-8)
  assert(c.pitch<0)
  const before=c.yaw
  c.route('AltLeft',true)
  c.look(90,90,1)
  assert.equal(c.sample().yaw,before)
  assert(c.offsetX>0)
})
test('quick stance taps persist through inventory, long presses and sprint do not',()=>{
  const c=new Controls(preferences())
  c.prefs.bind.prone.behavior='tap'
  c.route('KeyZ',true,0)
  c.route('KeyZ',false,400)
  assert(!c.sample().prone)
  c.route('KeyZ',true,500)
  c.route('KeyZ',false,580)
  c.route('ShiftLeft',true,600)
  assert(c.sample().prone)
  c.clear(true)
  assert(c.sample(true).prone)
  assert(!c.sample().sprint)
  c.route('KeyC',true,710)
  assert(!c.sample().prone)
  c.clear()
  assert(!c.sample().crouch)
})
test('default right button taps toggle ADS and holding switches to shoulder until release',()=>{
  const c=new Controls(preferences())
  c.route('Mouse2',true,0)
  assert.equal(c.sample(false,100).aim,'hip')
  c.route('Mouse2',false,110)
  assert.equal(c.sample(false,115).aim,'ads')
  c.route('Mouse2',true,300)
  assert.equal(c.sample(false,490).aim,'shoulder')
  c.route('Mouse2',false,600)
  assert.equal(c.sample(false,601).aim,'hip')
  assert.equal(c.sample().fire,false)
})

test('legacy defaults migrate without overriding rebindings, imports or explicit separate mode',()=>{
  const {aimVersion,...legacy}=preferences()
  legacy.aimStyle='separate'
  assert.equal(parsePrefs(JSON.stringify(legacy),true).aimStyle,'tapADS')
  assert.equal(parsePrefs(JSON.stringify(legacy)).aimStyle,'separate')
  assert.equal(parsePrefs(JSON.stringify({...legacy,aimVersion}),true).aimStyle,'separate')
  legacy.bind.ads.keys[0]='KeyI'
  assert.equal(parsePrefs(JSON.stringify(legacy),true).aimStyle,'separate')
})

test('combined aim resolves tap and hold independently, persists, and cancels when focus is lost',()=>{
  for(const style of ['tapADS','tapShoulder'] as const){
    const profile=preferences()
    profile.aimStyle=style
    const c=new Controls(parsePrefs(JSON.stringify(profile)))
    const tap=style==='tapADS'?'ads':'shoulder',hold=tap==='ads'?'shoulder':'ads'
    c.route('Mouse2',true,0)
    c.route('Mouse2',false,110)
    assert.equal(c.sample(false,150).aim,tap)
    c.route('Mouse2',true,180)
    c.route('Mouse2',false,210)
    assert.equal(c.sample(false,220).aim,'hip')
    c.route('Mouse2',true,250)
    assert.equal(c.sample(false,470).aim,hold)
    c.route('Mouse2',false,510)
    assert.equal(c.sample(false,520).aim,'hip')
    c.route('Mouse2',true,550)
    c.clear()
    assert.equal(c.sample(false,890).aim,'hip')
  }
})
test('passenger aim crosses the vehicle center line in either direction',()=>{
  const c=new Controls(preferences())
  const car={x:0,y:0,z:0,id:'ride',yaw:.66,speed:11,hp:420}
  c.route('Mouse2',true,0)
  c.route('Mouse2',false,100)
  for(const seat of [1,2,3]){
    c.follow(car,.1,seat)
    for(const relative of [-Math.PI*.75,Math.PI*.75,Math.PI*1.1]){
      c.yaw=car.yaw+relative
      c.follow(car,.1,seat)
      assert.equal(c.yaw,car.yaw+relative)
    }
  }
})
test('chase camera crosses north, allows free look, then eases back to the driver heading',()=>{
  const c=new Controls(preferences())
  const car={x:0,y:0,z:0,id:'ride',yaw:Math.PI-.2,speed:11,hp:420}
  c.follow(car,.01)
  car.yaw=-Math.PI+.15
  c.follow(car,.01)
  assert(Math.abs(c.yaw-Math.PI-.15)<1e-6)
  c.look(180,0,1)
  const angle=c.yaw
  c.follow(car,1)
  assert.equal(c.yaw,angle)
  c.route('AltLeft',true)
  c.look(80,0,1)
  c.follow(car,1)
  assert.equal(c.yaw,angle)
  assert(c.offsetX>0)
  c.route('AltLeft',false)
  c.follow(car,1)
  assert(Math.abs(Math.sin(c.yaw-car.yaw))<.01)
})

test('buggy seat switches recenter just once and preserve a passenger head turn across north',()=>{
  const c=new Controls(preferences())
  const car={id:'tandem',kind:'buggy' as const,x:0,y:0,z:0,hp:275,yaw:Math.PI-.13,speed:9}
  c.follow(car,.1,0)
  assert.equal(c.yaw,car.yaw)
  c.follow(car,.1,1)
  assert.equal(c.yaw,car.yaw+Math.PI)
  c.look(90,-25,1)
  const {pitch,yaw}=c
  assert.notEqual(yaw,car.yaw+Math.PI)
  c.follow(car,2,1)
  assert.equal(c.yaw,yaw)
  assert.equal(c.pitch,pitch)
  car.yaw=-Math.PI+.08
  c.follow(car,.1,1)
  assert.ok(Math.abs(c.yaw-yaw-.21)<1e-6)
  c.follow(car,.1,0)
  assert.equal(c.yaw,car.yaw)
  assert.equal(c.pitch,0)
})


test('touch free-look drag never changes steering pitch or yaw, and never owns keyboard Alt',()=>{
  const c=new Controls(preferences())
  const p=createGame({mode:'br',seed:1,bots:false,difficulty:'normal',teamSize:1},
    [{id:'pilot',name:'Pilot',team:0}]).players[0]
  p.motion='chute'
  c.player=()=>p
  c.yaw=.8
  c.pitch=-.3
  c.stick={x:.7,z:.6}
  c.touchFreeLook=true
  c.look(200,-200,1)
  const flight=c.movement()
  assert.equal(flight.yaw,.8)
  assert.equal(flight.pitch,-.3)
  assert.equal(flight.moveX,.7)
  assert.ok(c.offsetX>0&&c.offsetY>0)
  c.route('AltLeft',true)
  c.touchFreeLook=false
  assert.ok(c.on('free'))
  c.route('AltLeft',false)
  assert.ok(!c.on('free'))
  c.touchFreeLook=true
  c.clear()
  assert.ok(!c.on('free'))
})


test('a canopy tap between samples is delivered once and a quick countersteer wins the next sample',()=>{
  const c=new Controls(preferences())
  const p=createGame({mode:'br',seed:1,bots:false,difficulty:'normal',teamSize:1},
    [{id:'pilot',name:'Pilot',team:0}]).players[0]
  p.motion='chute'
  c.player=()=>p
  c.route('KeyA',true,1)
  c.route('KeyA',false,12)
  assert.equal(c.movement().moveX,0)
  assert.equal(c.sample(false,33).moveX,-1)
  assert.equal(c.sample(false,66).moveX,0)
  c.route('KeyA',true,70)
  assert.equal(c.sample(false,100).moveX,-1)
  c.route('KeyD',true,101)
  c.route('KeyD',false,112)
  assert.equal(c.sample(false,133).moveX,1)
  assert.equal(c.sample(false,166).moveX,-1)
  c.clear()
  assert.equal(c.sample(false,200).moveX,0)
})

test('canopy pulse does not leak to freefall, landing, through pause or override a live stick',()=>{
  const c=new Controls(preferences())
  const p=createGame({mode:'br',seed:2,bots:false,difficulty:'normal',teamSize:1},
    [{id:'pilot',name:'Pilot',team:0}]).players[0]
  c.player=()=>p
  const tap=(t:number)=>{c.route('KeyD',true,t);c.route('KeyD',false,t+10)}
  p.motion='fall'
  tap(1)
  assert.equal(c.sample(false,33).moveX,0)
  p.motion='chute'
  tap(34)
  assert.equal(c.sample(true,66).moveX,0)
  assert.equal(c.sample(false,99).moveX,0)
  tap(100)
  c.stick.x=-.6
  assert.equal(c.sample(false,132).moveX,-.6)
  c.stick.x=0
  tap(133)
  p.motion='ground'
  assert.equal(c.sample(false,165).moveX,0)
})

test('medicine wheel and per-item key respect the vehicle seat, speed and steering input',()=>{
  const c=new Controls(preferences())
  const s=createGame({mode:'training',seed:1,bots:false,difficulty:'easy',teamSize:1},[{id:'p',name:'P',team:0}])
  const p=s.players[0],car=s.cars[0]
  Object.assign(p,{motion:'drive',car:car.id,seat:0,hp:40,bag:{aid:1,bandage:1,pain:1}})
  c.player=()=>p
  c.vehicle=()=>car
  c.prefs.bind.usePain.keys[0]='KeyK'
  car.speed=5
  c.route('KeyA',true,0)
  c.route('KeyK',true,1)
  assert.deepEqual(c.sample().commands,[])
  c.route('KeyK',false,2)
  c.route('KeyA',false,3)
  c.route('KeyK',true,4)
  assert.deepEqual(c.sample().commands,[{op:'use',id:'pain'}])
  c.route('KeyK',false,5)
  c.route('Backquote',true,10)
  c.route('Backquote',false,30)
  assert.ok(c.wheel?.latched)
  assert.equal(c.wheelAvailable(p,'healWheel','aid'),false)
  c.route('WheelDown',true,40)
  c.route('WheelDown',false,41)
  c.route('Mouse0',true,50)
  c.route('Mouse0',false,51)
  assert.deepEqual(c.sample().commands,[{op:'use',id:'bandage'}])
  assert.ok(!c.on('fire'))
  p.seat=1
  c.route('KeyA',true,60)
  assert.equal(c.wheelAvailable(p,'healWheel','pain'),true)
  car.speed=0
  c.route('touch:healWheel',true,70)
  assert.equal(c.wheel?.kind,'healWheel')
  c.route('WheelDown',true,80)
  c.route('WheelDown',false,81)
  c.route('touch:healWheel',false,500)
  assert.deepEqual(c.sample().commands,[{op:'use',id:'aid'}])
  c.route('KeyG',true,600)
  assert.equal(c.wheel,undefined,'no throwable wheel regression for vehicles')
})

test('legacy local parking presets migrate Z to ignition without taking custom bindings',()=>{
  const legacy=preferences()
  const old:Record<string,unknown>={...legacy.bind,handbrake:{keys:['KeyZ',''],behavior:'tap'}}
  delete old.engine
  const migrated=parsePrefs(JSON.stringify({...legacy,bind:old}),true)
  assert.equal(migrated.bind.engine.keys[0],'KeyZ')
  assert.equal(migrated.bind.prone.keys[0],'KeyZ')
  assert.equal(migrated.bind.handbrake.keys[0],'KeyJ')
  old.handbrake={keys:['KeyO',''],behavior:'tap'}
  const remapped=parsePrefs(JSON.stringify({...legacy,bind:old}),true)
  assert.equal(remapped.bind.handbrake.keys[0],'KeyO')
  assert.equal(remapped.bind.engine.keys[0],'KeyZ')
  old.handbrake={keys:['KeyZ',''],behavior:'tap'}
  old.interact={keys:['KeyJ',''],behavior:'tap'}
  const occupied=parsePrefs(JSON.stringify({...legacy,bind:old}),true)
  assert.equal(occupied.bind.interact.keys[0],'KeyJ')
  assert.equal(occupied.bind.engine.keys[0],'KeyZ')
  assert.equal(occupied.bind.handbrake.keys[0],'')
})
