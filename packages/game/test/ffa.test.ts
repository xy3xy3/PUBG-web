import test from 'node:test'
import assert from 'node:assert/strict'
import {arenaRanks,createGame,forfeit,mapId,neutral,SCORE_LIMIT,step,type Config} from '../src/index.js'
import {clear} from '../src/collision.js'
import {eliminatePlayer} from '../src/combat.js'

const config:Config={mode:'ffa',teamSize:1,seed:61,bots:false,difficulty:'normal'}
const people=['a','b','c'].map((id,team)=>({id,name:id,team}))

for(const arena of ['foundry','switchyard'] as const)test(arena+' free-for-all fills unique opponents on clear random ground',()=>{
  for(let seed=1;seed<=12;seed++){
    const s=createGame({...config,arena,bots:true,seed},people)
    assert.equal(s.players.length,10)
    assert.equal(new Set(s.players.map(p=>p.team)).size,10)
    assert.equal(mapId(s.config),arena==='foundry'?'foundry':'tdm')
    for(const p of s.players){
      assert.ok(clear(s,p.x,p.y,p.z,1.82,.32))
      assert.ok(!s.players.some(v=>v!==p&&Math.hypot(p.x-v.x,p.z-v.z)<5))
    }
  }
})

test('a loadout change preserves the initial spawn, then respawns move and keep individual scores',()=>{
  const s=createGame(config,people)
  const [p,k]=s.players
  const {x,z}=p
  step(s,{a:{...neutral(),commands:[{op:'loadout',id:'helix'}]}},1/30)
  assert.deepEqual([p.x,p.z],[x,z])
  assert.equal(p.slots[1]?.id,'helix')
  s.phase='playing'
  s.time=4
  eliminatePlayer(s,p,k.id,'pulse')
  assert.equal(k.kills,1)
  assert.equal(p.respawn,3)
  assert.equal(s.scores[k.team],1)
  for(let n=0;n<91;n++)step(s,{},1/30)
  assert.ok(p.alive&&p.protection>2.8&&p.deaths===1)
  assert.ok(Math.hypot(p.x-x,p.z-z)>5)
  assert.equal(p.slots[1]?.id,'helix')
  k.kills=SCORE_LIMIT-1
  eliminatePlayer(s,p,k.id,'pulse')
  step(s,{},1/30)
  assert.equal(s.endReason,'score')
  assert.equal(s.winner,k.team)
  assert.equal(k.placement,1)
})

test('time limit ranks individual players, excluding forfeits',()=>{
  const s=createGame(config,people)
  const [a,b,c]=s.players
  s.phase='playing'
  s.time=240
  a.kills=14
  b.kills=c.kills=4
  c.damage=800
  forfeit(s,a)
  assert.equal(s.phase,'playing')
  step(s,{},1/30)
  assert.equal(s.endReason,'time')
  assert.equal(s.winner,c.team)
  assert.deepEqual(arenaRanks(s).map(v=>v.id),['c','b','a'])
})
