import test from 'node:test'
import assert from 'node:assert/strict'
import {attachmentFor,createGame,defaultMods,fits,items,magSize,primarySetup,validSetup,weapon} from '../src/index.js'
import {command,spawnLoot,take} from '../src/inventory.js'

for(const [id,base,max] of [['storm',75,150],['atlas',50,110]] as const){
  test(id+' exposes only two slots across the catalog, training and serialized setups',()=>{
    const w=weapon(id)
    const allowed=Object.keys(items).filter(key=>fits(w,key))
    assert.deepEqual(allowed.sort(),['combo','extended','heavy','quick','stock'])
    assert.deepEqual(defaultMods(id),[])
    assert.equal(magSize(w),base)
    for(const key of ['extended','combo'])assert.equal(magSize(weapon(id,[key])),max)
    assert.equal(attachmentFor(w,'scope',true),undefined)
    assert.equal(attachmentFor(w,'quickSR',false),undefined)
    assert.equal(attachmentFor(w,'quickSR',true),'quick')
    for(const key of ['dot','brake','grip','cheek','stock.heavy','combo.quick'])assert.equal(primarySetup(id+'.'+key),undefined)
    assert.ok(validSetup(id,['stock','combo']))
  })
  test(id+' cleans old world drops and forbids bypass through pack and practice commands',()=>{
    const s=createGame({mode:'training',bots:false,teamSize:1,difficulty:'normal',seed:7},[{id:'local',team:0,name:'A'}])
    const p=s.players[0]
    p.bag={grip:1,dot:1}
    const stale={...weapon(id),mods:['stock','scope','half','brake']}
    assert.ok(take(s,p,spawnLoot(s,p,id,1,'cache-x',stale),1,1))
    assert.deepEqual(p.slots[1]?.mods,['stock'])
    assert.equal(take(s,p,spawnLoot(s,p,'holo'),1,1),false)
    command(s,p,{op:'use',id:'dot',slot:1})
    command(s,p,{op:'practice',id:id+'.scope'})
    assert.deepEqual(p.slots[1]?.mods,['stock'])
    assert.equal(p.bag.dot,1)
  })
}
