import test from 'node:test'
import assert from 'node:assert/strict'
import {capacity,createGame,defaultKit,defaultMods,neutral,step,validKit,validSetup,weapon,weight,type Command,type Input} from '../src/index.js'
import {spawnLoot} from '../src/inventory.js'

const dt=1/30
for(const mode of ['tdm','ffa','training'] as const)test(mode+' grants both slots and restores the saved gear on respawn',()=>{
  const cfg={mode,teamSize:1,seed:8,bots:false,difficulty:'normal'} as const
  const local={id:'a',team:0,name:'A'}
  const base=createGame(cfg,[local]).players[0]
  assert.deepEqual(base.slots.slice(1,3),[weapon('echo',['dot']),weapon('surge',['scope'])])
  if(mode==='training'){
    assert.ok(base.bag.core>=35&&base.bag.core<=105)
    assert.ok(capacity(base)-weight(base)>=14-1e-6)
    assert.equal(base.bag.extended,1)
  }else assert.equal(base.bag.core,105)
  assert.deepEqual([base.helmet.level,base.armor.level,base.pack],[2,2,2])
  for(const k of ['frag','smoke','fire','flash','rift'])assert.equal(base.bag[k],2)
  const kit={primary:'helix.half',secondary:'arc.scope.cheek',helmet:3,armor:1,pack:2,
    throwables:{frag:0,smoke:4,flash:1,fire:0,rift:2}}
  const state=createGame(cfg,[{...local,kit}])
  const p=state.players[0]
  const check=()=>{
    assert.deepEqual(p.slots.slice(1,3),[weapon('helix',['half']),weapon('arc',['scope','cheek'])])
    assert.deepEqual([p.helmet.hp,p.armor.hp,p.pack],[150,50,2])
    assert.equal(p.bag.cell,90)
    assert.equal(p.bag.core,30)
    assert.equal(p.throwable,'smoke')
    assert.equal(p.bag.frag,undefined)
    assert.equal(p.bag.smoke,4)
    assert.ok(weight(p)<=capacity(p))
  }
  check()
  p.slots[2]!.mods=[]
  p.bag.smoke=1
  p.armor.hp=0
  state.phase='playing'
  state.time=1
  p.alive=false
  p.respawn=dt
  step(state,{},dt)
  check()
})

test('kit validation rejects malformed and overweight supplies and leaves survival unchanged',()=>{
  const kit=defaultKit()
  for(const bad of [null,{}, {...kit,primary:'bolt'},{...kit,secondary:'surge.heavy'},{...kit,pack:4},
    ...[-1,1.1,9999].map(frag=>({...kit,throwables:{...kit.throwables,frag}}))])assert.equal(validKit(bad),false)
  const p=createGame({mode:'br',teamSize:1,seed:1,bots:false,difficulty:'easy'},[{name:'A',id:'a',team:0,kit}]).players[0]
  assert.equal(p.pack,0)
  assert.equal(p.slots[1],null)
  assert.equal(p.slots[2],null)
  assert.equal(p.bag.frag,undefined)
})

function match(mode:'tdm'|'training'='tdm'){
  const s=createGame({mode,bots:false,teamSize:1,difficulty:'normal',seed:8},[{id:'local',name:'Pilot',team:0}])
  const p=s.players[0]
  const tick=(commands:Command[]=[],opts:Partial<Input>={})=>step(s,{local:{...neutral(),commands,...opts}},dt)
  const choose=(id:string)=>tick([{op:mode==='tdm'?'loadout':'practice',id}])
  const respawn=()=>{
    p.alive=false
    p.respawn=dt
    tick()
  }
  return {s,p,tick,choose,respawn}
}

test('TDM spawn and respawn use an independent copy of the chosen setup',()=>{
  const {s,p,tick,choose,respawn}=match()
  const mods=['scope','shroud','half','heavy','combo']
  choose(['pulse',...mods].join('.'))
  assert.equal(p.loadout,'pulse')
  assert.deepEqual(p.loadoutMods,mods)
  assert.deepEqual(p.slots[1],weapon('pulse',mods))
  assert.notEqual(p.slots[1]!.mods,p.loadoutMods)
  assert.equal(p.slots[1]?.ammo,40)
  assert.equal(p.zoom,6)
  while(s.phase==='countdown')tick()
  tick([{op:'detach',slot:1,id:'heavy'}])
  assert.ok(!p.slots[1]?.mods.includes('heavy'))
  assert.deepEqual(p.loadoutMods,mods)
  respawn()
  assert.deepEqual(p.slots[1],weapon('pulse',mods))
  choose('vectora.dot.half.stock.comboSMG')
  assert.equal(p.slots[1]?.id,'pulse')
  respawn()
  assert.deepEqual(p.slots[1],weapon('vectora',['dot','half','stock','comboSMG']))
})

test('empty presets survive respawn, legacy IDs restore defaults and invalid setups leave state unchanged',()=>{
  const {s,p,tick,choose,respawn}=match()
  choose('surge.none')
  assert.deepEqual(p.slots[1]?.mods,[])
  for(const bad of ['bolt.dot','__proto__','pulse.','pulse.none.dot','pulse.stock.heavy','pulse.med','vectora.combo','pulse.scope.scope','pulse.nonsense']){
    choose(bad)
    assert.equal(p.loadout,'surge',bad)
    assert.deepEqual(p.loadoutMods,[],bad)
  }
  while(s.phase==='countdown')tick()
  respawn()
  assert.deepEqual(p.slots[1]?.mods,[])
  choose('surge')
  assert.equal(p.loadoutMods,undefined)
  respawn()
  assert.deepEqual(p.slots[1]?.mods,['scope'])
  assert.deepEqual(defaultMods('pulse'),['dot'])
  assert.deepEqual(defaultMods('twin'),[])
  assert.deepEqual(defaultMods('bolt'),[])
  for(const mods of [null,'dot',[['dot']],[{}],[null],['constructor']])assert.ok(!validSetup('pulse',mods))
})

test('range swaps interrupt safe tasks, never interrupt locked actions or apply invalid kits',()=>{
  const {p,choose}=match('training')
  for(const kind of ['switch','reload','heal','boost']){
    p.task={kind,time:1,duration:1}
    const old=p.slots[1]
    choose('pulse.stock.heavy')
    assert.equal(p.slots[1],old)
    assert.equal(p.task.kind,kind)
    choose('pulse.heavy')
    assert.equal(p.task.kind,'switch')
    assert.deepEqual(p.slots[1],weapon('pulse',['heavy']))
  }
  choose('surge.cheek')
  assert.deepEqual(p.slots[1],weapon('surge',['cheek']))
  for(const kind of ['land','throw','cook']){
    p.task={kind,time:1,duration:1}
    choose('pulse.heavy')
    assert.equal(p.slots[1]?.id,'surge')
  }
})

test('pack attachments fall back to other slots, while an explicit drop stays on its target',()=>{
  const {p,tick}=match('training')
  p.slot=2
  tick([{op:'use',id:'stock'}])
  assert.ok(p.slots[1]!.mods.includes('stock'))
  tick([{op:'use',id:'heavy',slot:2}])
  assert.equal(p.bag.heavy,1)
  assert.ok(!p.slots[2]!.mods.includes('heavy'))
  p.slot=0
  tick([{op:'use',id:'heavy'}])
  assert.ok(p.slots[1]!.mods.includes('heavy'))
  assert.equal(p.bag.stock,1)
  assert.equal(p.bag.heavy,undefined)
})

test('practice supplies match class variants without relaxing live match restrictions',()=>{
  const {p,s,tick}=match('training')
  p.slots[1]=weapon('vectora')
  tick([{op:'use',id:'extended',slot:1},{op:'use',id:'compensator'}])
  assert.deepEqual(p.slots[1].mods,['extendedSMG','compensatorSMG'])
  assert.equal(p.bag.extended,undefined)
  tick([{op:'transfer',id:'extendedSMG',from:1,slot:2}])
  assert.ok(p.slots[2]?.mods.includes('extendedSR'))
  assert.ok(!p.slots[1].mods.includes('extendedSMG'))
  s.config.mode='tdm'
  tick([{op:'use',id:'suppressor',slot:1}])
  assert.equal(p.bag.suppressor,1)
  assert.deepEqual(p.slots[1].mods,['compensatorSMG'])
})

test('mod pickup, swap, transfer and detach preserve switch and reload timers',()=>{
  for(const kind of ['switch','reload']){
    const {s,p,tick}=match('training')
    const item=spawnLoot(s,p,'heavy')
    const w=p.slots[1]!
    w.ammo=0
    p.task={kind,time:1,duration:1,target:w.id}
    tick([{op:'take',id:item.id,slot:1},{op:'use',id:'grip',slot:1}])
    assert.ok(w.mods.includes('heavy')&&w.mods.includes('grip'))
    tick([{op:'transfer',id:'scope',slot:1,from:2},{op:'detach',id:'heavy',slot:1},{op:'equip',id:'extended',slot:1}])
    assert.deepEqual(w.mods,['grip','scope','extended'])
    assert.equal(p.task?.kind,kind)
    assert.ok(Math.abs(p.task.time-(1-2*dt))<1e-8)
    for(let i=0;i<28;i++)tick()
    assert.equal(p.task,null)
    assert.equal(w.ammo,kind==='reload'?40:0)
  }
})

test('an explicit detach reserves space for the mod before returning overflow and preserves other actions',()=>{
  const {s,p,tick}=match('training')
  const w=p.slots[1]=weapon('pulse',['extended'])
  p.pack=3
  p.bag={bandage:150}
  p.task={kind:'boost',duration:2,time:2,target:'drink'}
  const before=s.loot.length
  tick([{op:'detach',id:'extended',slot:1}])
  assert.deepEqual(w.mods,[])
  assert.equal(p.bag.extended,1)
  assert.equal(w.ammo,30)
  assert.equal(s.loot.length,before+1)
  assert.equal(s.loot.at(-1)?.item,'cell')
  assert.equal(s.loot.at(-1)?.count,10)
  assert.equal(p.task?.kind,'boost')
  assert.equal(p.task?.time,2-dt)
})
