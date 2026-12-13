import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '@rift/game'
import {damage} from '../../../packages/game/src/combat.js'
import {effect} from '../../../packages/game/src/events.js'
import {PersonalNotices} from '../src/combatNotice.js'

function setup(){
  const s=createGame({mode:'br',bots:false,difficulty:'normal',seed:31,teamSize:2},
    [{id:'a',name:'Local',team:0},{id:'b',name:'Ally',team:0},
     {id:'c',name:'Other',team:1},{id:'d',name:'<em>Rival</em>',team:1}])
  s.time=1
  const [me,ally,c,d]=s.players
  for(const p of s.players)p.protection=0
  return {s,me,ally,c,d,feed:new PersonalNotices()}
}

test('local knock is replaced by its own team-wipe credit; distinct simultaneous victims survive',()=>{
  const {s,me,c,d,feed}=setup()
  damage(s,c,120,me.id,'test')
  assert.deepEqual(feed.read(s,me).map(row=>row.kind),['down'])
  assert.equal(me.kills,0)
  damage(s,d,120,me.id,'test')
  assert.equal(me.kills,2)
  assert.deepEqual(feed.read(s,me).map(row=>[row.kind,row.name]),[['kill',d.name],['kill',c.name]])
  assert.deepEqual(feed.read(structuredClone(s),me).map(row=>row.target),[d.id,c.id])
})

test('no credit from damage, environmental, team, self, unknown or other player events',()=>{
  const {s,me,ally,c,d,feed}=setup()
  damage(s,c,10,me.id,'test')
  for(const [owner,target] of [[me.id,me.id],[me.id,ally.id],['',c.id],[me.id,'?'],[ally.id,c.id],[c.id,d.id]]){
    for(const kind of ['down','kill'])effect(s,kind,owner,c,{target})
  }
  assert.deepEqual(feed.read(s,me),[])
  assert.equal(feed.read(s,ally).length,1)
  assert.deepEqual(feed.read(s,me),[])
})

test('replayed snapshots never extend the original lifetime; a fresh match reuses event IDs safely',()=>{
  const {s,me,c,feed}=setup()
  damage(s,c,120,me.id,'test')
  const original=structuredClone(s)
  const [knock]=feed.read(s,me)
  s.events=[]
  s.time+=2.99
  assert.equal(feed.read(s,me)[0],knock)
  s.time+=.02
  assert.deepEqual(feed.read(s,me),[])
  assert.deepEqual(feed.read(original,me),[])
  original.matchId='new'
  assert.equal(feed.read(original,me).length,1)
  original.matchId='stale'
  original.time+=4
  assert.deepEqual(feed.read(original,me),[])
})
