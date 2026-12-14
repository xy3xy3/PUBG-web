import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame, step, neutral, predict, previewMotion, promptFor, landingHeight, world, inletBridge, makeDelta, applyDelta, type Input, type Player} from '../src/index.js'

const dt=1/30
function flight() {
  const s=createGame({mode:'br',bots:false,difficulty:'normal',seed:31,teamSize:1},
    [{id:'a',team:0,name:'Pilot'}, {id:'b',team:1,name:'Rival'}])
  s.time=0
  s.phase='playing'
  const p=s.players[0]
  Object.assign(p,{motion:'fall',x:0,z:0,y:120})
  const tick=(i:Partial<Input>={})=>step(s,{a:{...neutral(),...i}},dt)
  return {s,p,tick}
}

test('flight: manual opening preserves momentum and authoritative and predicted motion agree',()=>{
  const {s,p,tick}=flight()
  const q=structuredClone(p)
  const sample=(v:Player)=>[v.motion,v.deploy,v.x,v.y,v.z,v.vx,v.vy,v.vz]
  for(let frame=0;frame<720;frame++){
    const i=neutral()
    i.moveZ=frame<150?1:0
    i.yaw=frame<80?Math.PI/2:0
    i.sprint=frame<48
    i.walk=frame>=110&&frame<145
    if(frame===48)i.actions.push('interact')
    predict(s,q,i,dt)
    tick(i)
    assert.deepEqual(sample(q),sample(p))
    if(frame===48){
      assert.equal(p.motion,'chute')
      assert.ok(p.deploy!>0&&p.deploy!<.05)
      assert.ok(p.vy<-30)
    }
    if(frame===75){
      assert.equal(p.deploy,1)
      assert.ok(Math.abs(p.vy+9.15)<.4)
      assert.ok(p.vx>9)
    }
    if(frame===141){
      assert.ok(p.vz<-3 && p.vz>-4.7)
      assert.ok(p.vx<.2)
    }
    if(p.motion==='ground') break
  }
  assert.equal(p.motion,'ground')
  assert.equal(p.deploy,undefined)
  assert.equal(p.hp,100)
})

test('flight: sprint dives vertically at any pitch; ordinary glide and braking keep forward speed',()=>{
  function speed(input:Partial<Input>){
    const {p,tick}=flight()
    p.y=180
    for(let j=0;j<52;j++)tick({moveZ:1,...input})
    assert.equal(p.motion,'fall')
    return {horizontal:-p.vz,sink:-p.vy}
  }
  const base=speed({}),fast=speed({sprint:true}),dive=speed({sprint:true,pitch:-1.3}),brake=speed({walk:true})
  assert.deepEqual(fast,dive)
  assert.ok(fast.sink>base.sink && base.sink>brake.sink)
  assert.ok(base.horizontal>brake.horizontal && brake.horizontal>0)
  assert.ok(Math.abs(fast.horizontal)<1e-6)
})

test('pitch trades descent speed for horizontal range before opening',()=>{
  function glide(pitch:number){
    const {p,tick}=flight()
    p.y=180
    for(let frame=0;frame<60;frame++)tick({moveZ:1,pitch})
    assert.equal(p.motion,'fall')
    return {distance:-p.z,speed:-p.vy}
  }
  const flat=glide(.85),normal=glide(0),steep=glide(-1.4)
  assert.ok(flat.distance>normal.distance*1.35 && steep.distance<normal.distance*.25)
  assert.ok(flat.speed<normal.speed*.7 && steep.speed>normal.speed*1.4)
})

test('Shift damps inherited drift without turning it, then releases back to camera-directed glide',()=>{
  for(const pitch of [1.45,0,-.325,-1.49]){
    const {s,p,tick}=flight()
    Object.assign(p,{y:220,vx:12,vz:-16})
    const speed=()=>Math.hypot(p.vx,p.vz)
    for(let n=0;n<60;n++){
      const input={...neutral(),pitch,yaw:n/10,sprint:true,moveZ:n<10?0:1,moveX:n<30?0:-1}
      const before=speed()
      const q=structuredClone(p),preview=previewMotion(s,p,input,dt).actor
      predict(s,q,input,dt)
      tick(input)
      for(const other of [q,preview])assert.deepEqual([other.vx,other.vy,other.vz],[p.vx,p.vy,p.vz])
      assert.ok(speed()<before&&speed()>before*.8)
      assert.ok(Math.abs(p.vx*4+p.vz*3)<1e-8)
      assert.equal(p.pitch,pitch)
      assert.equal(p.yaw,input.yaw)
    }
    assert.equal(p.motion,'fall')
    assert.equal(-p.vy*3.6,234)
    assert.ok(speed()<.03)
    tick({moveZ:1,pitch:0,yaw:Math.PI/2})
    assert.ok(!p.sprint&&p.vx>0&&p.vx<3&&p.vy> -65&&p.vy< -63)
    for(let n=0;n<22;n++)tick({moveZ:1,pitch:0,yaw:Math.PI/2})
    assert.ok(p.motion==='fall'&&p.vx>17&&Math.abs(p.vz)<.01)
  }
})

test('under an open wing Shift still trades horizontal range for sink across the pitch sweep',()=>{
  let previous={sink:0,forward:Infinity,trim:-1}
  for(const pitch of [1.45,.8,0,-.45,-.85,-1.35,-1.49]){
    const {p,tick}=flight()
    Object.assign(p,{motion:'chute',y:180})
    for(let frame=0;frame<60;frame++)tick({pitch,moveZ:1,sprint:true})
    assert.equal(p.motion,'chute')
    assert.ok(p.sprint)
    const current={sink:-p.vy,forward:-p.vz,trim:p.wing!.trim}
    assert.ok(current.sink>previous.sink&&current.forward<previous.forward&&current.trim>previous.trim)
    previous=current
  }
})

test('canopy responds to Shift without forward input and recovers smoothly into a long glide',()=>{
  const {p,tick}=flight()
  Object.assign(p,{motion:'chute',deploy:1,vy:-4.9})
  for(let frame=0;frame<45;frame++)tick({sprint:true,pitch:-1.35})
  assert.ok(p.vy<-11&&p.wing!.trim>.55)
  const trim=p.wing!.trim
  tick({moveZ:1,walk:true})
  assert.equal(p.sprint,false)
  assert.ok(p.vy<-5&&p.wing!.trim>0&&p.wing!.trim<trim)
  for(let frame=0;frame<40;frame++)tick({moveZ:1,walk:true})
  assert.ok(p.wing!.trim<0&&-p.vz/-p.vy>10/4.9)
})

test('a full steep dive transitions into a flare and releases the aerial sprint state on landing',()=>{
  const {s,p,tick}=flight()
  p.y=180
  const q=structuredClone(p)
  const i={...neutral(),sprint:true,pitch:-1.4,moveZ:1}
  let beforeLanding=0,fullDive=false
  for(let frame=0;frame<300;frame++){
    predict(s,q,i,dt)
    tick(i)
    assert.deepEqual(q.wing,p.wing)
    assert.equal(p.sprint,q.sprint)
    assert.equal(p.y,q.y)
    if(p.motion==='ground')break
    if(p.deploy===1&&p.vy<-11)fullDive=true
    beforeLanding=-p.vy
  }
  assert.ok(fullDive)
  assert.equal(p.motion,'ground')
  assert.ok(beforeLanding<4)
  assert.equal(p.sprint,false)
  assert.equal(p.wing,undefined)
})

test('canopy steering crosses a full turn in both directions and coasts only a few degrees',()=>{
  for(const side of [-1,1])for(const walk of [false,true]){
    const {s,p,tick}=flight()
    Object.assign(p,{motion:'chute',deploy:1,vy:-4.9})
    const q=structuredClone(p)
    const heading=()=>side*(p.wing?.turn??0)*180/Math.PI
    const ticks=walk?150:90
    for(let frame=1;frame<=ticks+30;frame++){
      const i={...neutral(),walk,moveX:side,moveZ:1,yaw:Math.sin(frame/20)}
      const before=heading()
      const preview=previewMotion(s,q,i,dt).actor
      predict(s,q,i,dt)
      tick(i)
      for(const other of [q,preview]){
        assert.deepEqual(other.wing,p.wing)
        assert.deepEqual([other.x,other.y,other.z],[p.x,p.y,p.z])
      }
      assert.equal(p.yaw,i.yaw)
      const change=heading()-before
      assert.ok(change>0&&change<=(walk?72:120)*dt+1e-6)
      if(frame===ticks/2)assert.ok(heading()>172&&heading()<180)
      if(frame===ticks/2+3)assert.ok(heading()>180)
      if(frame===ticks)assert.ok(heading()>352&&heading()<360)
      if(frame===ticks+3)assert.ok(heading()>360)
    }
    const held=heading()
    for(let frame=0;frame<45;frame++)tick({walk})
    assert.ok(heading()>held&&heading()-held<(walk?1.1:1.8))
    const steady=heading()
    tick({moveX:-side,walk})
    assert.ok(heading()<steady)
  }
})

test('the canopy follows mouse heading with W and retains reduced steering during inflation and flare',()=>{
  const {p,tick}=flight()
  Object.assign(p,{motion:'chute',deploy:1,vy:-4.9})
  for(let n=0;n<45;n++)tick({moveZ:1,yaw:Math.PI/2})
  assert.equal(p.wing!.turn,0)
  assert.ok(p.vx>9&&Math.abs(p.vz)<.1)
  const firstTurn=(deploy:number,altitude:number)=>{
    const {p,s,tick}=flight()
    Object.assign(p,{motion:'chute',deploy,vy:-2,y:landingHeight(s,p.x,p.z)+altitude})
    tick({moveX:1})
    return p.wing!.turn
  }
  const high=firstTurn(1,90)
  const opening=firstTurn(0,90)
  assert.ok(opening>high*.1&&opening<high*.25)
  const flare=firstTurn(1,.5)
  assert.ok(flare>high*.75&&flare<high*.9)
})

test('a short steering tap or immediate reversal takes effect before the canopy banks',()=>{
  for(const side of [-1,1])for(const walk of [false,true]){
    const {s,p,tick}=flight()
    Object.assign(p,{motion:'chute',deploy:1,vy:-4.9})
    const q=structuredClone(p)
    const pull=(moveX:number,n:number)=>{
      const i={...neutral(),moveX,walk}
      const start=p.wing?.turn??0
      for(let k=0;k<n;k++){
        const preview=previewMotion(s,q,i,dt).actor
        predict(s,q,i,dt)
        tick(i)
        assert.deepEqual(p.wing,q.wing)
        assert.deepEqual(p.wing,preview.wing)
      }
      return side*(p.wing!.turn-start)*180/Math.PI
    }
    const limit=walk?2.4:4
    for(let i=0;i<3;i++)assert.ok(pull(side,1)>limit*.9)
    assert.ok(pull(0,30)<limit*.2)
    pull(side,60)
    assert.ok(p.wing!.bank*side>.99)
    assert.ok(pull(-side,1)<-limit*.85)
    assert.ok(p.wing!.bank*side>0,'side momentum has not flipped instantly')
    assert.ok(pull(-side,2)<-limit*1.7)
  }
})

test('a pilot can adjust heading while the wing fills and during a normal or fast flare',()=>{
  for(const [deploy,altitude,sprint,ticks,minDegrees,maxDegrees] of [
    [0,80,false,9,16,22],[1,.4,false,3,8,10],[1,2,true,3,9,11]
  ] as const){
    const {s,p,tick}=flight()
    Object.assign(p,{motion:'chute',deploy,vy:-2,y:landingHeight(s,p.x,p.z)+altitude})
    const q=structuredClone(p)
    for(let frame=0;frame<ticks;frame++){
      const i={...neutral(),moveX:1,sprint}
      predict(s,q,i,dt)
      tick(i)
      assert.deepEqual([p.y,p.vy,p.wing],[q.y,q.vy,q.wing])
    }
    const degrees=p.wing!.turn*180/Math.PI
    assert.ok(degrees>minDegrees&&degrees<maxDegrees)
  }
})

test('alternating canopy pulls turn the flight path, rebound and damp out deterministically',()=>{
  for(const side of [-1,1]){
    const {s,p,tick}=flight()
    Object.assign(p,{motion:'chute',deploy:1,vy:-4.9})
    const q=structuredClone(p)
    const pull=(moveX:number,n:number)=>{
      const input={...neutral(),moveZ:1,moveX}
      for(let k=0;k<n;k++){
        predict(s,q,input,dt)
        tick(input)
        assert.deepEqual(q.wing,p.wing)
        assert.equal(q.x,p.x)
        assert.equal(q.z,p.z)
      }
    }
    pull(side,30)
    assert.ok(p.x*side>3 && p.wing!.turn*side>1 && p.wing!.swing*side>.9)
    const previous=structuredClone(s)
    pull(0,24)
    assert.ok(p.wing!.swing*side<-.1,'harness goes past centre on release')
    assert.deepEqual(applyDelta(previous,JSON.parse(JSON.stringify(makeDelta(previous,s)))).players[0].wing,p.wing)
    pull(-side,52)
    assert.ok(p.wing!.turn*side<-.5 && p.wing!.bank*side<-.98 && p.vx*side<0)
    pull(0,90)
    assert.ok(Math.abs(p.wing!.swing)<.01 && Math.abs(p.wing!.rate)<.04)
  }
})

for(const where of ['roof','pine','bridge','water'] as const) test('flight: automatic deployment and flare above '+where,()=>{
  const {s,p,tick}=flight()
  const site=where==='water'?{x:410,z:0}:where==='bridge'?inletBridge:world('br').boxes.find(v=>v.kind===where)!
  const y=landingHeight(s,site.x,site.z)
  if(where==='water')assert.equal(y,0)
  else if(where==='bridge')assert.equal(y,inletBridge.y)
  else assert.ok('h' in site && y>=site.y+site.h)
  Object.assign(p,{x:site.x,z:site.z,y:y+45,vy:-42})
  let landingSpeed=0
  let opened=false
  for(let frame=0;frame<300;frame++){
    tick()
    if(p.motion==='chute'){
      opened=true
      landingSpeed=-p.vy
      if(p.y-y<.25)break
    }
  }
  assert.ok(opened && landingSpeed<3.7)
  const before=structuredClone(s)
  for(let i=0;i<6;i++)tick()
  assert.equal(p.motion,where==='water'?'swim':'ground')
  assert.equal(p.deploy,undefined)
  assert.equal(p.hp,100)
  assert.equal(applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s)))).players[0].deploy,undefined)
  assert.equal(s.events.filter(e=>e.owner===p.id&&e.kind==='land').length,1)
})

test('the release prompt uses the surface below the pilot, not an overhead bridge',()=>{
  const {s,p,tick}=flight()
  const {x,y,z}=inletBridge
  Object.assign(p,{x,y:y+5.6,z,vy:-3,motion:'chute',deploy:1})
  assert.equal(promptFor(s,p),'')
  tick({actions:['interact']})
  assert.equal(p.motion,'chute')
  p.y=y+5.5
  p.deploy=.94
  assert.equal(promptFor(s,p),'')
  tick({actions:['interact']})
  assert.equal(p.motion,'chute')
  p.deploy=1
  assert.equal(promptFor(s,p),'Cut chute')
  tick({actions:['jump']})
  assert.equal(p.motion,'chute','jump must not detach the wing')
  p.y=6
  assert.equal(promptFor(s,p),'','deck above the pilot is not a landing surface')
})

test('cutting once near a bridge conserves heading and agrees with prediction until touchdown',()=>{
  const {s,p,tick}=flight()
  const {x,y,z}=inletBridge
  const wing={turn:.5,trim:.1,swing:.2,bank:.3,rate:.4}
  Object.assign(p,{x,y:y+5,z,vx:2,vy:-3,motion:'chute',deploy:1,wing})
  const before=structuredClone(s),q=structuredClone(p)
  for(let n=0;n<40;n++){
    const i=neutral()
    i.yaw=n===0?0:.5
    if(n<=1)i.actions.push('interact')
    predict(s,q,i,dt)
    tick(i)
    const sample=(v:Player)=>[v.motion,v.yaw,v.vx,v.vy,v.x,v.y,v.z,v.chuteReleased,v.task]
    assert.deepEqual(sample(p),sample(q))
    assert.equal(p.wing,undefined)
    assert.equal(p.deploy,undefined)
    if(n===0){
      assert.equal(p.yaw,.5)
      assert.ok(p.vx>1.5)
      assert.equal(p.chuteReleased,true)
      assert.equal(promptFor(s,p),'')
      assert.equal(applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s)))).players[0].chuteReleased,true)
    }
    if(p.motion==='ground')break
    assert.equal(p.motion,'air','no automatic redeployment')
  }
  assert.equal(p.y,y)
  assert.equal(p.motion,'ground')
  assert.equal(p.chuteReleased,undefined)
  assert.ok(p.hp<100)
  assert.equal(s.events.filter(e=>e.kind==='land'&&e.owner===p.id).length,1)
})

test('a gentle release and a hard drop have distinct recovery; a same-tick release never picks up loot',()=>{
  const land=(clearance:number)=>{
    const {s,p,tick}=flight()
    const {x,y,z}=inletBridge
    Object.assign(p,{x,y:y+clearance,z,motion:'chute',deploy:1,vy:-3})
    s.loot=[{x,y,z,id:'test',item:'bandage',count:1}]
    tick({actions:['interact']})
    for(let i=0;i<25&&p.motion==='air';i++)tick()
    assert.equal(p.motion,'ground')
    assert.equal(p.task?.kind,'land')
    assert.equal(s.loot.length,1)
    assert.equal(p.chuteReleased,undefined)
    assert.equal(s.events.filter(e=>e.kind==='land'&&e.owner===p.id).length,1)
    return p.task!.duration
  }
  assert.ok(land(.02)<land(3))
})

test('a released pilot enters deep water once and clears all wing state',()=>{
  const {s,p,tick}=flight()
  Object.assign(p,{x:410,y:4,z:0,vy:-3,motion:'chute',deploy:1})
  tick({actions:['interact']})
  const mid=structuredClone(s)
  for(let i=0;i<30;i++)tick()
  assert.equal(p.motion,'swim')
  assert.equal(p.hp,100)
  assert.equal(p.chuteReleased,undefined)
  assert.equal(applyDelta(mid,JSON.parse(JSON.stringify(makeDelta(mid,s)))).players[0].chuteReleased,undefined)
  assert.equal(s.events.filter(e=>e.kind==='land'&&e.item==='water'&&e.owner===p.id).length,1)
})


test('freefall accelerates through the observed speed range; open-wing speeds remain distinct',()=>{
  function pace(motion:Player['motion'],input:Partial<Input>,frames=52){
    const {p,tick}=flight()
    Object.assign(p,{motion,y:220,deploy:motion==='chute'?1:undefined})
    for(let frame=0;frame<frames;frame++)tick(input)
    assert.equal(p.motion,motion)
    return {vertical:-p.vy*3.6,horizontal:Math.hypot(p.vx,p.vz)*3.6}
  }
  const entering=pace('fall',{pitch:-.325,moveZ:1,sprint:true},45)
  const dive=pace('fall',{pitch:-1.49,moveZ:1,sprint:true})
  const coast=pace('chute',{})
  const forward=pace('chute',{moveZ:1})
  const fast=pace('chute',{pitch:-1.49,moveZ:1,sprint:true})
  for(const [actual,lo,hi] of [[entering.vertical,177,194],[dive.vertical,218,235],
    [coast.vertical,22,24],[forward.vertical,32,34],[fast.vertical,50,52]]){
    assert.ok(actual>=lo&&actual<=hi,`${actual.toFixed(2)} not in [${lo},${hi}]`)
  }
  assert.equal(dive.horizontal,0)
  assert.ok(fast.horizontal<forward.horizontal)
  assert.equal(coast.horizontal,0)
})

test('a high manual opening follows the measured slowdown and matches online prediction',()=>{
  const {s,p,tick}=flight()
  const base=landingHeight(s,p.x,p.z)
  Object.assign(p,{y:base+129,vy:-204/3.6})
  const remote=structuredClone(p)
  const expected:Record<number,number>={24:141,30:129,48:105,60:46,72:22}
  for(let frame=1;frame<=72;frame++){
    const input={...neutral(),actions:frame===1?['interact'] as const:[]}
    predict(s,remote,{...input,actions:[...input.actions]},dt)
    tick({...input,actions:[...input.actions]})
    assert.equal(remote.y,p.y)
    assert.equal(remote.vy,p.vy)
    assert.deepEqual(remote.wing,p.wing)
    if(expected[frame]){
      const speed=-p.vy*3.6
      assert.ok(Math.abs(speed-expected[frame])<6,`frame ${frame}: ${speed.toFixed(1)} km/h`)
    }
    if(frame===24)assert.ok(p.deploy!>.999)
    if(frame===60)assert.ok(Math.abs(129-(p.y-base)-73)<4)
  }

  const low=flight()
  Object.assign(low.p,{y:landingHeight(low.s,low.p.x,low.p.z)+64,vy:-204/3.6})
  for(let n=0;n<24;n++)low.tick(n===0?{actions:['interact'],moveZ:1}:{moveZ:1})
  assert.ok(-low.p.vy*3.6<60,(-low.p.vy*3.6).toFixed(1))
})
