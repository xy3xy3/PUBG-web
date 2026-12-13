import test,{afterEach,beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {lastModel,loadPreset,rememberModel,savePreset,tdmKit,matchKit,loadStartingKit,saveStartingKit,limitedMedicineDefaults} from '../src/presets.js'

const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
beforeEach(()=>{
  const entries=new Map<string,string>()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>entries.get(key)??null,
    setItem:(key:string,value:string)=>entries.set(key,value)
  }})
})
afterEach(()=>{
  if(original)Object.defineProperty(globalThis,'localStorage',original)
  else Reflect.deleteProperty(globalThis,'localStorage')
})

test('the two starting slots resolve their current saved attachments without replacing one another',()=>{
  const kit=loadStartingKit()
  assert.equal(kit.primary,'echo')
  assert.equal(kit.secondary,'surge')
  kit.secondary='zenith'
  kit.helmet=3
  kit.throwables.frag=0
  assert.ok(saveStartingKit(kit))
  assert.ok(savePreset('echo',['half','heavy']))
  assert.ok(savePreset('zenith',[]))
  assert.deepEqual(matchKit(loadStartingKit()),{...kit,primary:'echo.half.heavy',secondary:'zenith.none'})
  assert.equal(saveStartingKit({...kit,pack:999}),false)
  assert.deepEqual(loadStartingKit(),kit)
  localStorage.setItem('riftfall.armory.starting','{}')
  localStorage.setItem('starting-kit','helix')
  assert.equal(loadStartingKit().primary,'helix')
})

test('supply bench selections never become arena starters, including through legacy storage',()=>{
  for(const id of ['aurora','onyx','ember','iris']){
    const base=loadStartingKit()
    localStorage.setItem('starting-kit',id)
    assert.equal(loadStartingKit().primary,base.primary)
    assert.ok(savePreset(id,['scope']))
    assert.deepEqual(loadPreset(id),['scope'])
    assert.ok(!saveStartingKit({...base,secondary:id}))
    assert.equal(tdmKit(id),'pulse')
  }
})

test('each model remembers its own setup and distinguishes no mods from no preset',()=>{
  assert.equal(tdmKit('pulse'),'pulse')
  assert.ok(savePreset('pulse',['dot','grip','heavy','combo']))
  assert.ok(savePreset('vectora',['holo','half','stock','comboSMG']))
  assert.equal(tdmKit('pulse'),'pulse.dot.grip.heavy.combo')
  assert.equal(tdmKit('vectora'),'vectora.holo.half.stock.comboSMG')
  assert.ok(savePreset('pulse',[]))
  assert.deepEqual(loadPreset('pulse'),[])
  assert.equal(tdmKit('pulse'),'pulse.none')
  assert.equal(tdmKit('vectora'),'vectora.holo.half.stock.comboSMG')
})

test('invalid selections and stale storage cannot send incompatible setups',()=>{
  assert.ok(savePreset('echo',['heavy']))
  for(const bad of [['stock','heavy'],['scope','dot'],['unknown'],['comboSMG']]){
    assert.equal(savePreset('echo',bad),false)
    assert.equal(tdmKit('echo'),'echo.heavy')
  }
  for(const raw of ['[','{}','[null]','[["dot"]]','["stock","heavy"]','["comboSR"]']){
    localStorage.setItem('riftfall.armory.echo',raw)
    assert.equal(loadPreset('echo'),undefined)
    assert.equal(tdmKit('echo'),'echo')
  }
  assert.equal(savePreset('__proto__',[]),false)
  assert.equal(tdmKit('pulse.stock'),'pulse')
  assert.equal(tdmKit('pan'),'pulse')
  assert.equal(tdmKit('blade'),'pulse') // stale selection from an earlier save
})

test('browsing a different model does not replace the selected team kit',()=>{
  assert.equal(lastModel('echo'),'echo')
  rememberModel('bolt')
  assert.equal(lastModel('echo'),'bolt')
  assert.equal(savePreset('bolt',['dot']),true)
  assert.equal(tdmKit('echo'),'echo')
  assert.equal(tdmKit('bolt'),'pulse')
  rememberModel('not-a-model')
  assert.equal(lastModel('echo'),'bolt')
  localStorage.setItem('riftfall.armory.model','constructor')
  assert.equal(lastModel('echo'),'echo')
})

test('storage denial is reported without disabling the armory defaults',()=>{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('blocked')}})
  assert.equal(savePreset('echo',['stock']),false)
  assert.equal(loadPreset('echo'),undefined)
  assert.equal(tdmKit('echo'),'echo')
  rememberModel('pulse')
  assert.equal(lastModel('echo'),'echo')
})

test('the two narrowed kits migrate known retired items without dropping the compatible selection',()=>{
  for(const id of ['storm','atlas']){
    const key='riftfall.armory.'+id
    localStorage.setItem(key,'["scope","brake","half","heavy"]')
    assert.equal(tdmKit(id),id+'.heavy')
    assert.equal(localStorage.getItem(key),'["scope","brake","half","heavy"]')
    localStorage.setItem(key,'["dot","grip"]')
    assert.equal(tdmKit(id),id+'.none')
    assert.ok(savePreset(id,['stock','combo']))
    assert.equal(savePreset(id,['stock','scope']),false)
    assert.equal(tdmKit(id),id+'.stock.combo')
    for(const bad of ['["dot","quick"]','["scope","unknown"]','["dot","scope"]','["stock","heavy"]','[null]']){
      localStorage.setItem(key,bad)
      assert.equal(loadPreset(id),undefined)
      assert.equal(localStorage.getItem(key),bad)
    }
  }
})

test('reading older starting supplies preserves local storage until an explicit save',()=>{
  const key='riftfall.armory.starting'
  const {medicines,...legacy}=loadStartingKit()
  legacy.primary='helix'
  localStorage.setItem(key,JSON.stringify(legacy))
  assert.deepEqual(loadStartingKit().medicines,medicines)
  assert.equal(limitedMedicineDefaults,false)
  legacy.pack=1
  const raw=JSON.stringify(legacy)
  localStorage.setItem(key,raw)
  const next=loadStartingKit()
  assert.equal(next.primary,'helix')
  assert.deepEqual(next.throwables,legacy.throwables)
  assert.equal(limitedMedicineDefaults,true)
  assert.equal(localStorage.getItem(key),raw)
  next.medicines.bandage=0
  assert.ok(saveStartingKit(next))
  assert.deepEqual(loadStartingKit(),next)
  assert.equal(limitedMedicineDefaults,false)
  assert.equal(saveStartingKit({...next,medicines:{...next.medicines,med:100}}),false)
  assert.deepEqual(loadStartingKit(),next)
})
