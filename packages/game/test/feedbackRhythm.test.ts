import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createGame, guns, neutral, predict, recover, response, step, viewPulse, weapon, type Player
} from '../src/index.js'
import {fire} from '../src/combat.js'

const ids=['pulse','forge','prism']
const pose={aim:'ads',stance:'stand',motion:'ground',vx:0,vz:0} as const
const range=()=>createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:9},
  [{id:'pilot',name:'Pilot',team:0}])

test('opening, sustained and lateral responses have distinct normalized rhythms',()=>{
  const rises=new Set<number>(),swings=new Set<number>()
  for(const id of ids){
    const w=weapon(id)
    const samples=Array.from({length:30},(_,chain)=>response(w,{...pose,chain}))
    assert.ok(samples[0].kick>samples[1].kick&&samples[1].kick>samples[2].kick)
    assert.equal(samples[2].kick,samples[4].kick)
    assert.ok(samples[4].kick<samples[12].kick&&samples[12].kick<samples[19].kick)
    assert.equal(samples[19].kick,samples[29].kick)
    assert.ok(samples.some(v=>v.side<0)&&samples.some(v=>v.side>0))
    assert.deepEqual(samples,Array.from({length:30},(_,chain)=>response(w,{...pose,chain})))
    rises.add(samples[0].kick/samples[2].kick)
    swings.add(samples[0].side/samples[2].kick)
  }
  // A per-kit scalar applied to one shared track would fail this check.
  assert.equal(rises.size,ids.length)
  assert.equal(swings.size,ids.length)
})

test('recovery integrates across the hold boundary regardless of preview step and resets each chain separately',()=>{
  function decay(id:string,time:number,parts:number){
    const w=weapon(id)
    const state={chain:8,recoil:.12,drift:-.025,sinceShot:0}
    for(let i=0;i<parts;i++)recover(state,w,time/parts)
    return state
  }
  for(const id of ids){
    const all=decay(id,.5,1)
    for(const hz of [30,60,144]){
      const frames=decay(id,.5,hz/2)
      assert.equal(frames.chain,0)
      assert.ok(Math.abs(frames.recoil-all.recoil)<1e-12)
      assert.ok(Math.abs(frames.drift-all.drift)<1e-12)
    }
    assert.ok(all.recoil>0&&all.drift<0)
    assert.ok(Math.abs(all.drift)/.025<all.recoil/.12)
    const settled=decay(id,2,60)
    assert.equal(settled.recoil,0)
    assert.equal(settled.drift,0)
  }
  assert.deepEqual(ids.map(id=>decay(id,.29,1).chain),[8,8,0])
  assert.deepEqual(ids.map(id=>decay(id,.34,1).chain),[0,8,0])
  const [pulse,forge,prism]=ids.map(id=>decay(id,.3,9).recoil)
  assert.ok(prism<pulse&&pulse<forge)
})

test('view feedback ends independently and the current event samples only the prior simulated offset',ctx=>{
  ctx.mock.method(Math,'random',()=>0)
  const pulses=new Set<number>()
  for(const id of ids){
    const s=range(),p=s.players[0]
    p.slots[p.slot]=weapon(id)
    Object.assign(p,{aim:'ads',yaw:.2,pitch:.1,recoil:.07,drift:-.02,chain:3,sinceShot:.025})
    const before=structuredClone(p)
    pulses.add(viewPulse(id,p.sinceShot))
    assert.equal(viewPulse(id,0),0)
    assert.equal(viewPulse(id,.15),0)
    assert.deepEqual(p,before)
    const input={...neutral(),fire:true,aim:p.aim}
    const local=structuredClone(p)
    fire(s,local,input,true)
    assert.equal(s.projectiles.length,0)
    fire(s,p,input)
    const sample=s.events.find(e=>e.kind==='shot')!
    assert.equal(sample.aimX,before.yaw+before.drift)
    assert.equal(sample.aimY,before.pitch+before.recoil)
    assert.equal(p.recoil,local.recoil)
    assert.equal(p.drift,local.drift)
    assert.equal(p.chain,4)
  }
  assert.equal(pulses.size,ids.length)
})

test('prediction and authority stay in lockstep through sustained or tapped input and release',()=>{
  const state=(p:Player)=>[p.chain,p.recoil,p.drift,p.cooldown,p.sinceShot,p.slots[p.slot]?.ammo]
  for(const id of ids){
    const s=range(),p=s.players[0],w=p.slots[1]=weapon(id)
    const local=structuredClone(p)
    const ticks=w.mode==='single'?120:54
    for(let frame=0;frame<ticks+65;frame++){
      const input={...neutral(),aim:pose.aim,fire:frame<ticks&&(w.mode==='auto'||frame%6===0)}
      predict(s,local,input,1/30)
      step(s,{pilot:input},1/30)
      assert.deepEqual(state(local),state(p),id+' frame '+frame)
      if(frame===ticks-1)assert.ok(p.chain>=20)
    }
    assert.ok(w.ammo<=guns[id].mag-20)
    assert.deepEqual([p.chain,p.recoil,p.drift],[0,0,0])
  }
})

test('Storm stays even while Atlas has a more pronounced opening and camera pulse',()=>{
  const profile=(id:string)=>{
    const w=weapon(id)
    const sample=(chain:number)=>response(w,{...pose,chain}).kick
    return {opening:sample(0)/sample(2),growth:sample(20)/sample(4),view:viewPulse(id,.025)}
  }
  const steady=profile('storm'),heavy=profile('atlas')
  assert.ok(steady.opening<heavy.opening)
  assert.ok(steady.growth<heavy.growth)
  assert.ok(steady.view<heavy.view)
  for(const id of ['storm','atlas']){
    const s=range(),p=s.players[0]
    p.slots[1]=weapon(id)
    const local=structuredClone(p)
    for(let frame=0;frame<90;frame++){
      const input={...neutral(),aim:pose.aim,fire:frame<72}
      predict(s,local,input,1/30)
      step(s,{pilot:input},1/30)
      assert.deepEqual([local.chain,local.recoil,local.drift],[p.chain,p.recoil,p.drift])
      if(frame===71)assert.ok(p.chain>=20)
    }
    assert.equal(p.chain,0)
  }
})

test('held auto builds vertical feedback after the opening without changing spread or the lateral track',()=>{
  for(const id of ['pulse','helix','echo','forge']){
    const auto=weapon(id),single={...auto,mode:'single'}
    assert.equal(auto.mode,'auto')
    for(let chain=0;chain<30;chain++){
      const held=response(auto,{...pose,chain}),tap=response(single,{...pose,chain})
      assert.equal(held.side,tap.side)
      assert.equal(held.spread,tap.spread)
      if(chain<7)assert.equal(held.kick,tap.kick)
      else assert.ok(held.kick>tap.kick)
    }
  }
})

test('a fixed-view 30-mark sequence keeps rising below the standing view cap, then releases',ctx=>{
  ctx.mock.method(Math,'random',()=>0)
  for(const id of ['pulse','helix','echo','forge']){
    const s=range(),p=s.players[0]
    p.slots[1]=weapon(id)
    const local=structuredClone(p)
    const input={...neutral(),aim:pose.aim,fire:true}
    const y:number[]=[]
    for(let tick=0;tick<100&&y.length<30;tick++){
      predict(s,local,input,1/30)
      step(s,{pilot:input},1/30)
      assert.equal(p.recoil,local.recoil)
      assert.equal(p.drift,local.drift)
      assert.ok(p.recoil<.58,id+' hit the cap before release')
      if(p.chain>y.length){
        const shot=s.events.findLast(e=>e.owner===p.id&&e.kind==='shot')!
        assert.ok(Number.isFinite(shot.aimY))
        y.push(shot.aimY!)
      }
    }
    assert.equal(y.length,30)
    const share=(y[9]-y[0])/(y[29]-y[0])
    assert.ok(share>.24&&share<.36,id+' first ten share: '+share)
    assert.ok(y[29]-y[19]>(y[9]-y[0])*.86,id+' stalled late')
    input.fire=false
    for(let tick=0;tick<75;tick++)step(s,{pilot:input},1/30)
    assert.deepEqual([p.recoil,p.drift,p.chain],[0,0,0])
  }
})
