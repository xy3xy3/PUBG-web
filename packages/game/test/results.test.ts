import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame, applyDelta, makeDelta, neutral, forfeit, step, type State} from '../src/index.js'
import {damage} from '../src/combat.js'

function session(mode:'tdm'|'br',teams:number[]) {
  const s=createGame({mode,bots:false,seed:7,difficulty:'normal',teamSize:2},teams.map((team,n)=>({team,id:'p'+n,name:'Player '+n})))
  s.time=2
  s.phase='playing'
  for(const [i,p] of s.players.entries()) {
    if(mode==='br') Object.assign(p,{x:i,y:14,z:0,motion:'ground'})
    p.protection=0
  }
  return s
}
function snapshot(before:State,after:State) {
  return applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,after))))
}
test('squad placement finalizes together, including previously eliminated teammates',()=>{
  const s=session('br',[0,0,2,2,5])
  const [a,b,c,d,e]=s.players
  const original=structuredClone(s)
  assert.notEqual(s.matchId,session('br',[0,0,2,2,5]).matchId)
  damage(s,a,200,c.id,'pulse')
  assert.equal(a.eliminatedAt,undefined)
  damage(s,a,200,c.id,'pulse')
  assert.equal(a.placement,undefined)
  assert.equal(a.eliminatedAt,2)
  assert.equal(a.eliminatedBy,c.id)
  damage(s,e,200,b.id,'pulse')
  assert.equal(e.placement,3)
  damage(s,c,200,b.id,'pulse')
  damage(s,c,200,b.id,'pulse')
  step(s,{},1/30)
  assert.equal(c.placement,undefined)
  damage(s,d,200,b.id,'pulse')
  step(s,{},1/30)
  assert.deepEqual(s.players.map(p=>p.placement),[1,1,2,2,3])
  const next=snapshot(original,s)
  assert.equal(next.matchId,original.matchId)
  assert.equal(next.players[0].eliminatedBy,c.id)
  assert.deepEqual(next.players.map(p=>p.placement),[1,1,2,2,3])
  assert.equal(next.winner,0)
})
test('forfeit resolves stranded downed allies, credits the knock and never duplicates eliminations',()=>{
  const s=session('br',[0,0,1])
  const [a,b,rival]=s.players
  damage(s,a,200,rival.id,'pulse')
  forfeit(s,b)
  assert.equal(s.phase,'over')
  assert.equal(a.alive,false)
  assert.equal(a.down,false)
  assert.equal(a.eliminatedBy,rival.id)
  assert.equal(b.eliminatedBy,undefined)
  assert.equal(rival.kills,1)
  assert.deepEqual(s.players.map(p=>p.placement),[2,2,1])
  const result=structuredClone(s)
  forfeit(s,b)
  assert.deepEqual(s,result)
})
test('only a completed revive increments stats',()=>{
  const s=session('br',[0,0,1])
  const [a,b,rival]=s.players
  damage(s,a,200,rival.id,'pulse')
  const interact={...neutral(),actions:['interact'] as ['interact']}
  step(s,{[b.id]:interact},1/30)
  step(s,{[b.id]:{...neutral(),moveZ:1}},1/30)
  assert.equal(b.revives,0)
  const before=structuredClone(s)
  step(s,{[b.id]:interact},1/30)
  for(let i=0;i<125;i++)step(s,{},1/30)
  assert.equal(b.revives,1)
  assert.equal(a.down,false)
  assert.equal(snapshot(before,s).players[1].revives,1)
})
test('TDM deltas clear last elimination on respawn and forfeits do not change team scores',()=>{
  const s=session('tdm',[0,0,1])
  const [a,b,rival]=s.players
  damage(s,a,200,rival.id,'pulse')
  const dead=structuredClone(s)
  assert.equal(a.eliminatedBy,rival.id)
  for(let n=0;n<95;n++)step(s,{},1/30)
  const next=snapshot(dead,s)
  assert.equal(next.players[0].eliminatedAt,undefined)
  assert.equal(next.players[0].eliminatedBy,undefined)
  assert.equal(next.players[0].deaths,1)
  forfeit(s,a)
  assert.equal(s.phase,'playing')
  forfeit(s,b)
  assert.equal(s.winner,1)
  assert.deepEqual(s.scores,[0,1])
  assert.equal(rival.kills,1)
})
