import test from 'node:test'
import assert from 'node:assert/strict'
import {command} from '../src/inventory.js'
import {createGame,drawTime,guns,magSize,neutral,predict,reloadTime,step,stowTime,weapon,type Input} from '../src/index.js'

const dt=1/30
function fixture(id:string,ammo:number,mods:string[]=[],reserve=100,mode:'training'|'ffa'='training'){
  const s=createGame({mode,difficulty:'normal',seed:42,teamSize:1,bots:false},[{name:'Pilot',id:'pilot',team:0}])
  s.phase='playing'
  s.time=0
  const p=s.players[0]
  p.slot=guns[id].slot
  const w=p.slots[p.slot]=weapon(id,mods)
  w.ammo=ammo
  p.bag={[guns[id].ammo]:reserve}
  const tick=(opts:Partial<Input>={})=>{
    const i={...neutral(),...opts}
    const local=structuredClone(p)
    predict(s,local,i,dt)
    step(s,{pilot:i},dt)
    for(const k of ['task','slot','holsteredSlot','slots','cooldown','bag','scopeHold','aim'] as const)assert.deepEqual(local[k],p[k],k)
  }
  const advance=(n:number)=>{for(let j=0;j<n;j++)tick()}
  return {s,p,w,tick,advance}
}

for(const id of ['surge','zenith'])test(id+' holds the view until release, then cycles exactly once before the next shot',()=>{
  for(const held of [0,100]){
    const {p,w,tick,s}=fixture(id,5,['scope'])
    tick({aim:'ads',fire:true})
    for(let n=0;n<held;n++)tick({fire:true})
    assert.equal(p.scopeHold,true)
    assert.equal(p.aim,'ads')
    assert.equal(p.cooldown,guns[id].interval)
    assert.equal(w.ammo,4)
    assert.ok(!s.events.some(e=>e.kind==='cycle'))
    tick({aim:'ads'})
    assert.equal(p.aim,'hip')
    assert.ok(!p.scopeHold)
    assert.equal(s.events.filter(e=>e.kind==='cycle').length,1)
    const total=Math.round(guns[id].interval/dt)
    for(let n=1;n<total;n++)tick({aim:'ads',fire:n%2===1})
    assert.equal(w.ammo,4)
    assert.ok(p.cooldown>0)
    tick()
    assert.equal(p.cooldown,0)
    tick({fire:true,aim:'ads'})
    assert.equal(w.ammo,3)
  }
})

test('other single-shot kits keep their view, and switching slots ends scope hold',()=>{
  const other=fixture('arc',4,['scope'])
  other.tick({aim:'ads',fire:true})
  other.tick({aim:'ads'})
  assert.equal(other.p.aim,'ads')
  assert.ok(!other.p.scopeHold)
  const {p,w,tick,advance}=fixture('surge',5,['scope'])
  p.slots[2]=weapon('pulse')
  tick({aim:'ads',fire:true})
  tick({fire:true,actions:['slot2']})
  assert.equal(p.slot,2)
  assert.ok(!p.scopeHold)
  assert.ok(w.stowedCooldown)
  advance(50)
  tick({fire:true})
  assert.equal(p.slots[2].ammo,29)
})

test('empty and partial reference times finish on the first eligible tick for every ranged kit',()=>{
  const expected:Record<string,number>={pulse:2.1,helix:3.66,echo:3.66,forge:2.9,flux:2.65,
    drift:3.1,vectora:2.2,prism:3.6,relay:3.5,arc:3.68,dragon:3.8,surge:4.2,zenith:4,
    frost:3,twin:3,scatter:5,storm:5.96,atlas:5.2,bolt:1.8,nova:2.2}
  for(const [id,duration] of Object.entries(expected))for(const ammo of [0,1]){
    const {p,w,tick,advance}=fixture(id,ammo)
    tick({actions:['reload']})
    const t=reloadTime(w)
    if(!ammo)assert.equal(t,duration,id)
    else if(id==='zenith')assert.ok(t>duration)
    else assert.ok(t<duration,id)
    assert.equal(p.task?.empty,!ammo)
    assert.equal(p.task?.duration,t)
    advance(Math.ceil(t/dt-1e-6)-1)
    assert.equal(p.task?.kind,'reload',id)
    assert.ok(w.ammo<magSize(w),id)
    tick()
    assert.equal(p.task,null,id)
    assert.equal(w.ammo,magSize(w),id)
    assert.equal(w.ammo+p.bag[guns[id].ammo],100+ammo,id)
  }
})

test('kit modifiers have distinct durations regardless of class suffix',()=>{
  for(const [id,suffix] of [['pulse',''],['vectora','SMG'],['surge','SR']]){
    const base=guns[id].reload
    for(const [key,multiplier] of [['quick',.4],['combo',.76],['extended',1]] as const){
      const {w,p,tick}=fixture(id,0,[key+suffix])
      tick({actions:['reload']})
      assert.equal(p.task?.duration,base*multiplier)
      assert.equal(reloadTime(w),base*multiplier)
    }
  }
  for(const id of ['scatter','zenith','twin']){
    const {p,tick}=fixture(id,0,['loops'])
    tick({actions:['reload']})
    assert.equal(p.task?.duration,guns[id].reload*.7)
  }
})

test('progressive refills keep only completed units on cancel, fire or switching',()=>{
  for(const id of ['zenith','scatter'])for(const stop of ['cancel','fire','switch']){
    const {p,w,tick,advance}=fixture(id,1,['loops'])
    tick({actions:['reload']})
    assert.equal(p.task?.rounds,4)
    const each=p.task.duration/4
    advance(Math.ceil(each*2/dt))
    assert.equal(w.ammo,3)
    tick(stop==='fire'?{fire:true}:{actions:[stop==='switch'?'slot2':'cancel']})
    assert.equal(p.task?.kind,stop==='switch'?'switch':undefined)
    assert.equal(w.ammo,stop==='fire'?2:3)
    assert.equal(p.bag[guns[id].ammo],98)
  }
})

test('empty zenith uses a single task for a full supply and individual steps when short',()=>{
  const full=fixture('zenith',0)
  full.tick({actions:['reload']})
  full.advance(100)
  assert.equal(full.w.ammo,0)
  full.tick({actions:['cancel']})
  assert.equal(full.p.bag.core,100)
  // Breakwater now supplies the deficit; finite reserves belong to matches.
  const short=fixture('zenith',0,[],2,'ffa')
  short.tick({actions:['reload']})
  assert.equal(short.p.task?.rounds,2)
  short.advance(33)
  assert.equal(short.w.ammo,1)
  short.advance(32)
  assert.equal(short.w.ammo,2)
  assert.equal(short.p.task,null)
  assert.equal(short.p.bag.core,undefined)
})

test('slot 2 draws 15 percent sooner, with stow added only when switching from another slot',()=>{
  for(const [id,g] of Object.entries(guns)){
    if(g.slot!==1)continue
    const {p,w,tick,advance}=fixture(id,g.mag)
    p.slots[2]=weapon(id)
    p.slot=0
    const draw=drawTime(w,1)
    assert.ok(draw>=.6&&draw<=1)
    tick({actions:['slot1']})
    assert.equal(p.task?.duration,draw)
    advance(Math.ceil(draw/dt))
    tick({actions:['slot2']})
    assert.equal(p.task?.fromSlot,1)
    assert.equal(p.task?.stow,stowTime(w))
    const total=stowTime(w)+draw*.85
    assert.equal(p.task?.duration,total)
    advance(Math.ceil(total/dt-1e-6)-1)
    assert.equal(p.task?.kind,'switch')
    tick()
    assert.equal(p.task,null)
  }
})

test('holster toggles the same item during or after stowing and respects slot swaps',()=>{
  for(const wait of [0,3,24]){
    const {p,s,tick,advance}=fixture('pulse',11,['heavy'])
    const second=p.slots[2]!
    p.slot=2
    tick({actions:['holster']})
    assert.equal(p.slot,0)
    advance(wait)
    if(wait===24)command(s,p,{op:'swap',id:'2',slot:1})
    tick({actions:['holster']})
    assert.equal(p.slot,wait===24?1:2)
    assert.equal(p.slots[p.slot],second)
    assert.ok(p.task&&p.task.time>0)
    advance(45)
    assert.equal(p.task,null)
    assert.equal(p.holsteredSlot,undefined)
  }
})
test('dropping a stowed item clears recall instead of drawing another item',()=>{
  const {s,p,tick,advance}=fixture('pulse',12)
  tick({actions:['holster']})
  advance(14)
  command(s,p,{op:'drop',id:'pulse',slot:1})
  assert.equal(p.holsteredSlot,undefined)
  tick({actions:['holster']})
  assert.equal(p.slot,0)
  assert.equal(p.task,null)
})
test('a draw command during stow continues the clock and leaves the previous cooldown on its own slot',()=>{
  const {p,w,tick,advance}=fixture('surge',5)
  p.slots[2]=weapon('pulse')
  tick({fire:true})
  tick({actions:['holster']})
  advance(3)
  tick({actions:['slot2']})
  const total=stowTime(w)+drawTime(p.slots[2],2)
  assert.equal(p.task?.duration,total)
  assert.ok(Math.abs(p.task.time-(total-4*dt))<1e-6)
  advance(Math.ceil(total/dt)-4)
  assert.equal(p.task,null)
  assert.ok(w.stowedCooldown!>0)
  tick({fire:true})
  assert.equal(p.slots[2].ammo,29)
})
