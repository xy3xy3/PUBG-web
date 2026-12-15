import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,ground,items,MELEE_IDS,nearby,world,type Mode} from '../src/index.js'
import {clear} from '../src/collision.js'

const game=(seed:number,mode:Mode='br')=>createGame(
  {mode,seed,difficulty:'normal',teamSize:1,bots:false},[{id:'p',name:'Pilot',team:0}]
)
// Each group of 12 anchors rolls 24 general items, eight gear pairs and
// eight common supplements. The new districts each contribute one group.
const anchors=216+12*12
const baseCount=anchors/12*40
const supplementCount=anchors/12*8
const seeds=[1,12,42,2026,12013]

test('BR supplements are seeded, limited to common supplies and spread over the island loot anchors',()=>{
  const map=world('br')
  for(const seed of seeds){
    const s=game(seed)
    assert.deepEqual(s.loot,game(seed).loot)
    assert.equal(new Set(s.loot.map(l=>l.id)).size,s.loot.length)
    const extra=s.loot.slice(baseCount,baseCount+supplementCount)
    const regular=s.loot.filter(l=>items[l.item].kind!=='portable'&&l.item!=='repairKit'&&l.item!=='orb')
    const mist=regular.slice(baseCount+supplementCount+18,baseCount+supplementCount+18+12)
    assert.equal(mist.filter(l=>l.item==='mist').length,6)
    assert.equal(mist.filter(l=>l.item==='mistPod').length,6)
    assert.equal(regular.length,baseCount+supplementCount+18+12+map.places.length)
    assert.ok(regular.slice(baseCount+supplementCount+18+12).every(l=>l.item==='gasCan'))
    assert.equal(extra.length,supplementCount)
    assert.equal(extra.filter(l=>items[l.item].kind==='mod').length,anchors/12*6)
    assert.equal(extra.filter(l=>['bandage','aid'].includes(l.item)).length,anchors/12)
    assert.equal(extra.filter(l=>['drink','pain'].includes(l.item)).length,anchors/12)
    assert.equal(new Set(extra.map(l=>l.x+','+l.z)).size,extra.length)
    for(const place of [...map.places,...(map.landmarks??[])]){
      const local=extra.filter(l=>Math.hypot(l.x-place.x,l.z-place.z)<64)
      for(const kind of ['heal','boost','mod'])
        assert.ok(local.some(l=>items[l.item].kind===kind),place.name+' lacks '+kind+' for seed '+seed)
    }
  }
})

test('new BR drops are visible to ground pickup without a container',()=>{
  const s=game(42),p=s.players[0]
  p.motion='ground'
  for(const loot of s.loot.slice(baseCount)){
    const {x,y,z}=loot
    assert.equal(loot.container,undefined)
    assert.equal(y,ground('br',x,z))
    // Folded vehicles have separate roadside and shoreline anchors.
    if(items[loot.item].kind!=='portable')assert.ok(world('br').loot.some(pos=>pos.x===x&&pos.z===z))
    assert.ok(clear(s,x,y,z,1.82,.22))
    Object.assign(p,{x,y,z})
    assert.ok(nearby(s,p).includes(loot))
  }
})

test('arena and training retain their regular supplies alongside the available tool drops',()=>{
  for(const mode of ['tdm','ffa'] as const)assert.equal(game(42,mode).loot.length,world('tdm').loot.length*2+MELEE_IDS.length)
  const range=game(42,'training')
  for(const [id,item] of Object.entries(items)){
    if(item.kind==='mod'||item.kind==='heal'||item.kind==='boost')
      assert.equal(range.loot.filter(l=>l.item===id).length,1,id)
  }
})
