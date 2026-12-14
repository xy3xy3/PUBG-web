import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defaultKit,step,type Appearance,type Config} from '../src/index.js'

const person={id:'human',name:'Pilot',team:0}
const game=(mode:Config['mode'],appearance?:Appearance)=>{
  const config:Config={mode,teamSize:mode==='tdm'?5:1,bots:true,difficulty:'normal',seed:94}
  return createGame(config,[{...person,kit:{...defaultKit(),appearance}}])
}

test('appearance changes no game state beyond cosmetics, including seeded bot layouts and survival loot',()=>{
  for(const mode of ['training','tdm','ffa','br'] as const){
    const a=game(mode,'female'),b=game(mode)
    assert.equal(a.players[0].appearance,'female')
    assert.equal(b.players[0].appearance,'male')
    assert.deepEqual(new Set(a.players.filter(p=>p.bot).map(p=>p.appearance)),new Set(['female','male']))
    a.players[0].appearance='male'
    a.matchId=b.matchId
    assert.deepEqual(a,b)
    if(mode==='br'){
      assert.equal(a.players[0].pack,0)
      assert.equal(a.players[0].slots[1],null)
    }
  }
})

test('appearance remains after respawn; unsupported lobby selections always use a safe default',()=>{
  const s=game('tdm','female')
  const p=s.players[0]
  const bot=s.players.find(p=>p.bot&&p.appearance==='female')!
  s.phase='playing'
  s.time=1
  for(const actor of [p,bot]){
    actor.alive=false
    actor.respawn=.01
  }
  step(s,{},1/30)
  for(const actor of [p,bot]){
    assert.ok(actor.alive)
    assert.equal(actor.appearance,'female')
  }
  for(const bad of [null,'unknown',[],{},1])assert.equal(game('tdm',bad as Appearance).players[0].appearance,'male')
})
