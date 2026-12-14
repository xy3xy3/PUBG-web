import test from 'node:test'
import assert from 'node:assert/strict'
import {guns,items,validSetup,validTrainingKit} from '@rift/game'
import {assign,Controls,parsePrefs,preferences,short} from '../src/controls.js'
import {pubgKeyboardPreset} from '../src/pubgKeyPreset.js'
import {changeMount,kitSlots,mounts,optionsFor,readTrainingSet,saveTrainingSet,suggestedSetup,trainingModels} from '../src/trainingSet.js'

const kit={primary:'echo.dot',secondary:'surge.scope',sidearm:'bolt',helmet:3,armor:2,pack:1}

test('training selections and suggestions always match the requested slot and game rules',()=>{
  for(const slot of kitSlots){
    const models=trainingModels(slot)
    assert.ok(models.length)
    assert.ok(models.includes(slot==='sidearm'?'bolt':'aurora'))
    for(const id of models){
      assert.equal(guns[id].slot,slot==='sidearm'?3:1)
      const value=suggestedSetup(id)
      assert.ok(validTrainingKit({...kit,[slot]:value}))
      const mods=value.split('.').slice(1)
      for(const mount of mounts){
        const options=optionsFor(id,mount)
        assert.equal(mods.filter(m=>items[m].socket===mount).length,Number(!!options.length))
        for(const choice of options){
          const next=changeMount(value,mount,choice)
          assert.ok(next.split('.').includes(choice))
          assert.ok(validTrainingKit({...kit,[slot]:next}))
          const stripped=changeMount(next,mount,'')
          assert.ok(!stripped.split('.').includes(choice))
          assert.ok(validSetup(id,stripped.split('.').slice(1)))
        }
      }
    }
  }
  assert.equal(suggestedSetup(''),'')
  assert.deepEqual(optionsFor('constructor','optic'),[])
  assert.equal(changeMount('storm','optic','dot'),'storm')
  assert.equal(changeMount('pulse.dot','grip','holo'),'pulse.dot')
})

test('training saves stay independent of lobby preferences, tolerate corruption and unavailable storage',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const entries=new Map<string,string>([['riftfall.armory.starting','lobby-only']])
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else Reflect.deleteProperty(globalThis,'localStorage')
  })
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>entries.get(key)??null,
    setItem:(key:string,value:string)=>entries.set(key,value)
  }})
  assert.equal(readTrainingSet(),undefined)
  assert.ok(saveTrainingSet(kit))
  assert.deepEqual(readTrainingSet(),kit)
  assert.equal(saveTrainingSet({...kit,primary:'bolt'}),false)
  assert.deepEqual(readTrainingSet(),kit)
  assert.equal(entries.get('riftfall.armory.starting'),'lobby-only')
  entries.set('riftfall.training.gear.v1','bad json')
  assert.equal(readTrainingSet(),undefined)
  entries.set('riftfall.training.gear.v1',JSON.stringify({...kit,helmet:0}))
  assert.equal(readTrainingSet(),undefined)
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('storage disabled')}})
  assert.equal(readTrainingSet(),undefined)
  assert.equal(saveTrainingSet(kit),false)
})

test('helper shortcut is independent of bench, map and scores, customizable, and always one tap on touch',()=>{
  const prefs=preferences()
  assert.equal(short(prefs.bind.trainingHelper.keys[0]),',')
  assert.equal(pubgKeyboardPreset(prefs).bind.trainingHelper.keys[0],'Comma')
  const input=new Controls(prefs),events:string[]=[]
  input.ui=k=>events.push(k)
  function tap(code:string,t:number){input.route(code,true,t);input.route(code,false,t+1)}
  tap('Comma',0)
  tap('KeyI',1000)
  tap('KeyM',2000)
  tap('KeyP',3000)
  assert.deepEqual(events,['trainingHelper','bench','map','scores'])
  events.length=0
  assign(prefs,'trainingHelper',0,'KeyL')
  prefs.bind.trainingHelper.behavior='double'
  tap('Comma',4000)
  tap('KeyL',5000)
  assert.deepEqual(events,[])
  tap('KeyL',5100)
  tap('touch:trainingHelper',6000)
  assert.deepEqual(events,['trainingHelper','trainingHelper'])
  const legacy=preferences()
  Reflect.deleteProperty(legacy.bind,'trainingHelper')
  legacy.bind.seat.keys[0]='Comma'
  const restored=parsePrefs(JSON.stringify(legacy),true)
  assert.equal(restored.bind.seat.keys[0],'Comma')
  assert.ok(!restored.bind.trainingHelper.keys.includes('Comma'))
})
