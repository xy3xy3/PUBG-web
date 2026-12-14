import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,createGame,forfeit,items,makeDelta,weapon} from '@rift/game'
import {canWatchPack,Observer} from '../src/standings.js'
import {packContents} from '../src/watchPack.js'

function match(){
  return createGame({mode:'br',teamSize:2,bots:true,difficulty:'normal',seed:121},[
    {id:'me',team:0,name:'Viewer'},
    {id:'ally',team:0,name:'Ally'},
    {id:'enemy',team:1,name:'Enemy'}
  ])
}

test('watch packs follow the active squad lock, never a human opponent or their AI replacement',()=>{
  const s=match(), [me,ally,enemy]=s.players
  const bot=s.players.find(p=>p.bot&&p.team!==0)!
  const observer=new Observer()
  assert.equal(canWatchPack(s,me,ally),false)
  forfeit(s,me)
  assert.equal(observer.follow(s,me),ally)
  assert.ok(canWatchPack(s,me,ally))
  assert.equal(canWatchPack(s,me,bot),false)
  forfeit(s,ally)
  assert.equal(canWatchPack(s,me,ally),false)
  assert.equal(canWatchPack(s,me,enemy),false)
  enemy.bot=true
  assert.equal(canWatchPack(s,me,enemy),false)
  assert.ok(canWatchPack(s,me,bot))
  s.phase='over'
  assert.equal(canWatchPack(s,me,bot),false)
})

test('updated stacks and worn gear come from normal snapshots without any inventory actions',()=>{
  const before=match(),current=structuredClone(before)
  const ally=current.players[1]
  ally.bag={bandage:7,bike:1,med:0}
  ally.slots[1]=weapon('pulse',['scope'])
  ally.pack=2
  const updated=applyDelta(before,makeDelta(before,current)).players[1]
  const unchanged=structuredClone(updated)
  const markup=packContents(updated)
  assert.ok(markup.includes(items.bandage.name)&&markup.includes('× 7'))
  assert.ok(markup.includes(items.bike.name)&&markup.includes(items.pack2.name))
  assert.ok(markup.includes(items.scope.name))
  assert.ok(!markup.includes('× 0'))
  assert.doesNotMatch(markup,/<button|data-do=|data-target=|data-loot=|data-trunk=|data-portable=|draggable="true"|id="nearby"/)
  assert.deepEqual(updated,unchanged)
  updated.bag={}
  assert.match(packContents(updated),/Empty/)
})
