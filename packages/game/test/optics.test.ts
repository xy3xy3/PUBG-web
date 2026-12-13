import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,defaultKit,makeDelta,maxZoom,neutral,predict,primarySetup,step,validKit,weapon,zoomRange,type Input} from '../src/index.js'
import {command,practice} from '../src/inventory.js'

const catalog=[['scope2',2,2],['scope3',3,3],['scope4',4,4],['scope',3,6],['scope8',4,8]] as const
const game=(id:string,mode:'training'|'br'='training',seed=42)=>createGame(
  {mode,difficulty:'normal',bots:false,teamSize:1,seed},
  [{id:'p',team:0,name:'P',kit:{...defaultKit(),primary:'prism.'+id}}]
)

test('saved kit, live range swap and the world pool all expose the five lenses',()=>{
  const range=game('scope'),p=range.players[0]
  const loot=new Set([1,20,42].flatMap(seed=>game('scope','br',seed).loot.filter(l=>!l.container).map(l=>l.item)))
  for(const [id,min,max] of catalog){
    assert.ok(validKit({...defaultKit(),primary:'prism.'+id}))
    assert.deepEqual(zoomRange(weapon('prism',[id])),{min,max})
    assert.ok(loot.has(id))
    assert.ok(range.loot.some(l=>l.item===id))
    assert.ok(practice(range,p,'prism.'+id))
    assert.equal(p.zoom,max)
    assert.deepEqual(p.slots[1]?.mods,[id])
    assert.equal(primarySetup('prism.'+id+'.dot'),undefined)
    assert.equal(primarySetup('storm.'+id),undefined)
    assert.equal(primarySetup('atlas.'+id),undefined)
    assert.equal(!!primarySetup('pulse.'+id),max!==8)
  }
  assert.equal(maxZoom(weapon('surge',['scope'])),6)
  assert.equal(zoomRange(weapon('echo',['holo'])),undefined)
  assert.equal(maxZoom(weapon('echo',['dot'])),1.6)
})

test('fixed lenses ignore the wheel; variable lenses clamp equally in prediction, authority and snapshots',()=>{
  for(const [id,min,max] of catalog){
    const s=game(id),p=s.players[0]
    assert.equal(p.zoom,max)
    const before=structuredClone(s)
    const tick=(actions:Input['actions'],expected:number)=>{
      const local=structuredClone(p),i={...neutral(),aim:'ads' as const,actions}
      predict(s,local,i,1/30)
      step(s,{p:i},1/30)
      assert.equal(local.zoom,expected,id)
      assert.equal(p.zoom,expected,id)
    }
    for(let z=max;z>=min-1;z--)tick(['zoomOut'],Math.max(z-1,min))
    assert.equal(applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s)))).players[0].zoom,min)
    tick(['zoomOut','zoomIn'],min)
    for(let z=min;z<=max;z++)tick(['zoomIn'],Math.min(z+1,max))
    command(s,p,{op:'drop',slot:1,id})
    assert.equal(p.zoom,1.25)
    assert.equal(zoomRange(p.slots[1]),undefined)
  }
})
