import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,createGame,drawTime,makeDelta,neutral,NETWORK_HZ,predict,reloadTime,step,weapon,type Input} from '../src/index.js'
import {damage} from '../src/combat.js'

const dt=1/NETWORK_HZ
function drawing(mode:'training'|'ffa'='training'){
  const s=createGame({mode,difficulty:'normal',seed:7,teamSize:1,bots:false},[{id:'p',name:'Pilot',team:0}])
  s.phase='playing'
  s.time=0
  const p=s.players[0]
  p.slot=0
  const w=p.slots[1]=weapon('pulse')
  w.ammo=1
  p.bag={cell:60}
  const tick=(input:Partial<Input>={})=>{
    const local=structuredClone(p),i={...neutral(),...input}
    predict(s,local,i,dt)
    step(s,{p:i},dt)
    assert.deepEqual(local.task,p.task)
    assert.deepEqual(local.slots,p.slots)
    assert.deepEqual(local.bag,p.bag)
  }
  tick({actions:['slot1']})
  const tap=()=>tick({actions:['reload']})
  const finishDraw=()=>{for(let k=0;k<30&&p.task?.kind==='switch';k++)tick()}
  return {s,p,w,tick,tap,finishDraw}
}

test('ordinary draw, swap and partial timings match the shared preview at 30 Hz',()=>{
  for(const [id,draw,swap,partial] of [
    ['echo',20,24,78],['pulse',20,24,44],['forge',20,24,60],['prism',21,27,77],['flux',18,23,64]
  ] as const){
    const {p,tick}=drawing()
    p.task=null
    p.slot=0
    p.slots[1]=weapon(id)
    const w=p.slots[2]=weapon(id)
    w.ammo=1
    p.bag={cell:60,core:60,spark:60}
    for(const [action,n] of [['slot1',draw],['slot2',swap],['reload',partial]] as const){
      tick({actions:[action]})
      const task=()=>p.task
      const duration=task()!.duration
      if(action==='slot1')assert.equal(duration,drawTime(w,1))
      if(action==='reload')assert.equal(duration,reloadTime(w))
      for(let k=1;k<n;k++)tick()
      assert.ok(task(),id+' '+action+' finished early')
      tick()
      assert.equal(task(),null,id+' '+action+' finished late')
    }
  }
})

test('last 150 ms include the final draw tick, but not earlier reload taps',()=>{
  for(const remaining of [.151,.15,dt/2]){
    const {p,s,tap,finishDraw}=drawing()
    p.task!.time=remaining
    tap()
    finishDraw()
    assert.equal(p.task?.kind,remaining>.15?undefined:'reload')
    assert.equal(s.events.filter(e=>e.kind==='reload').length,remaining>.15?0:1)
  }
})

test('a queued tap crosses the network and starts exactly one reload without charging early',()=>{
  const {s,p,w,tick,tap,finishDraw}=drawing()
  for(let k=0;k<16;k++)tick()
  const before=structuredClone(s)
  tap()
  const restored=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.deepEqual(restored.players[0].task?.queuedReload,{slot:1,id:'pulse'})
  tap()
  finishDraw()
  assert.equal(p.task?.kind,'reload')
  assert.equal(p.task?.time,reloadTime(w))
  assert.equal(p.bag.cell,60)
  for(let k=0;k<44;k++)tick()
  assert.equal(w.ammo,30)
  assert.equal(p.bag.cell,31)
  assert.equal(s.events.filter(e=>e.kind==='reload').length,1)
})

test('a superseded, invalid or interrupted request never carries over to another item',()=>{
  for(const stop of ['cancel','holster','slot2','replaced','same-id','full','empty-bag','down'] as const){
    const {s,p,w,tick,tap,finishDraw}=drawing(stop==='empty-bag'?'ffa':'training')
    for(let k=0;k<16;k++)tick()
    tap()
    assert.ok(p.task?.queuedReload)
    if(stop==='replaced')p.slots[1]={...weapon('helix'),ammo:1}
    else if(stop==='same-id'){p.slots[2]={...w};p.slot=2}
    else if(stop==='full')w.ammo=30
    else if(stop==='empty-bag')p.bag={}
    else if(stop==='down'){
      s.config.mode='br'
      s.players[1].team=p.team
      damage(s,p,200,'','zone')
      assert.ok(p.down)
    }else tick({actions:[stop]})
    finishDraw()
    assert.equal(p.task,null,stop)
    assert.ok(!s.events.some(e=>e.kind==='reload'),stop)
  }
})
