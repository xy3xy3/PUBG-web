import test from 'node:test'
import assert from 'node:assert/strict'
import {attachmentFor,fits,items,primarySetup,tuning,validSetup,weapon} from '../src/index.js'

const models=['pulse','forge','prism']
const stats=(id:string,...mods:string[])=>tuning(weapon(id,mods))

test('the three item profiles have independent slots and retain existing saved kit IDs',()=>{
  const sizes={pulse:1440,forge:480,prism:224}
  for(const [id,expected] of Object.entries(sizes)){
    const base=weapon(id)
    const slots=new Map<string,string[]>()
    for(const [key,item] of Object.entries(items)){
      if(!fits(base,key))continue
      const slot=item.socket!
      assert.ok(slot)
      if(!slots.has(slot))slots.set(slot,[])
      slots.get(slot)!.push(key)
    }
    assert.equal(slots.size,id==='pulse'?5:id==='forge'?4:3)
    assert.equal(slots.has('grip'),id!=='prism')
    assert.equal(slots.has('stock'),id==='pulse')
    let presets:string[][]=[[]]
    for(const choices of slots.values()){
      presets=presets.flatMap(p=>[p,...choices.map(k=>[...p,k])])
    }
    assert.equal(presets.length,expected)
    for(const mods of presets){
      const encoded=id+'.'+(mods.join('.')||'none')
      assert.deepEqual(primarySetup(encoded),{id,mods},encoded)
    }
  }
  assert.equal(validSetup('pulse',['stock','heavy']),false)
  assert.equal(validSetup('forge',['stock']),false)
  assert.equal(validSetup('prism',['grip']),false)
  assert.equal(validSetup('prism',['combo','comboSR']),false)
  assert.equal(validSetup('prism',['shroud','compensatorSR']),false)
})

test('new catalog entries need explicit opt-in; unprofiled models still use their family rules',()=>{
  const key='testMod'
  items[key]={...items.thumb}
  try{
    for(const id of models)assert.equal(fits(weapon(id),key),false)
    assert.ok(fits(weapon('echo'),key))
  }finally{delete items[key]}
})

test('a training substitute is resolved before validation, not by normalizing saved IDs',()=>{
  for(const id of models){
    const w=weapon(id)
    assert.equal(attachmentFor(w,'comboSMG',false),undefined)
    assert.equal(attachmentFor(w,'comboSMG',true),'combo')
    assert.equal(attachmentFor(w,'comboSR',false),id==='prism'?'comboSR':undefined)
    assert.equal(attachmentFor(w,'comboSR',true),id==='prism'?'comboSR':'combo')
    assert.equal(validSetup(id,['comboSMG']),false)
    assert.deepEqual(stats(id,'compensatorSMG'),stats(id))
  }
  assert.deepEqual(stats('prism','compensatorSR'),stats('prism','compensator'))
  assert.deepEqual(stats('prism','thumb','heavy'),stats('prism'))
})

test('motion, camera shake and animation sway compose on separate axes for profiled kits only',()=>{
  for(const id of models){
    const base=stats(id)
    assert.deepEqual(stats(id,'brake'),{...base,vertical:.9,horizontal:.92,shake:.65})
    if(id==='prism')continue
    assert.deepEqual(stats(id,'thumb'),{...base,vertical:.9,ads:1.4,recovery:1.1,sway:.8})
    assert.deepEqual(stats(id,'light'),{...base,first:.7,recovery:1.2,sway:.8})
    assert.deepEqual(stats(id,'grip'),{...base,vertical:.85})
    assert.deepEqual(stats(id,'tilted','brake'),{...base,vertical:.88*.9,horizontal:.94*.92,shake:.75*.65})
    assert.deepEqual(stats(id,'half','brake'),{...base,vertical:.92*.9,horizontal:.84*.92,shake:.65,recovery:1.1,sway:1.1})
  }
  for(const id of ['echo','relay']){
    assert.deepEqual(stats(id,'brake'),{...stats(id),vertical:.87,horizontal:.95,shake:.65})
    for(const mod of ['thumb','half','light'])assert.equal(stats(id,mod).sway,1)
  }
})
