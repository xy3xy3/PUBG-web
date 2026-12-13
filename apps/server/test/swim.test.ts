import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,neutral,step,weapon} from '@rift/game'
import {parseInput} from '../src/validation.js'

test('server accepts dive, but cannot be told to use other inventory at the surface or underwater',()=>{
  const s=createGame({mode:'br',teamSize:1,bots:false,difficulty:'normal',seed:3},
    [{name:'Pilot',id:'p',team:0},{name:'Peer',id:'q',team:1}])
  s.phase='playing'
  s.time=1
  const p=s.players[0]
  Object.assign(p,{x:30,y:-1.22,z:390,motion:'swim',slot:1})
  const primary=p.slots[1]=weapon('pulse')
  const ammo=primary.ammo
  for(const dive of [false,true]){
    const input=parseInput({...neutral(),dive,aim:'ads',fire:true,actions:['slot4','reload'],
      commands:[{op:'drop',id:'pulse',slot:1},{op:'use',id:'bandage'}]})
    assert.ok(input)
    assert.equal(input.dive,dive)
    assert.equal(input.commands.length,2)
    step(s,{p:input},1/30)
    assert.equal(primary.ammo,ammo)
    assert.equal(p.slots[1],primary)
    assert.equal(p.slot,1)
    assert.equal(p.task,null)
    assert.equal(s.projectiles.length,0)
  }
  assert.ok(p.vy<0)
})
