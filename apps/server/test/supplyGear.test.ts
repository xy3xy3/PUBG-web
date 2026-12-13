import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,neutral,step,type Input} from '@rift/game'
import {parseInput} from '../src/validation.js'

test('requests cannot bypass the supply deck with loadout or training commands in public modes',()=>{
  for(const mode of ['br','ffa','tdm'] as const){
    const s=createGame({mode,seed:13,bots:false,difficulty:'normal',teamSize:1},[
      {id:'pilot',name:'Pilot',team:0},{id:'other',name:'Visitor',team:1}])
    const p=s.players[0],start=p.loadout
    s.phase='playing'
    for(const id of ['aurora','onyx','ember','iris']){
      const input=parseInput({...neutral(),commands:[{op:'loadout',id},{op:'practice',id:id+'.scope'}]} as Input)!
      step(s,{pilot:input},1/30)
      assert.equal(p.loadout,start)
      assert.ok(!p.slots.some(w=>w?.id===id))
    }
  }
})
