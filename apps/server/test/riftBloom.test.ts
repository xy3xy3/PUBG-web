import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,neutral,step,weapon,type Input} from '@rift/game'
import {parseInput} from '../src/validation.js'

test('a client can request a tier change but cannot supply an effect, origin, points or charge count',()=>{
  const raw={...neutral(),actions:['mode','mode','orbBloom'],orb:{kind:'orb',tier:3,count:5},origin:{x:1,y:1,z:1},value:999}
  const i=parseInput(raw as Input)!
  assert.deepEqual(i,{...neutral(),actions:['mode']})
  const s=createGame({mode:'training',seed:7,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
  const p=s.players[0]
  p.slots[1]=weapon('orb')
  step(s,{p:i},1/30)
  assert.equal(p.slots[1].mode,'far')
  const fire=parseInput({...raw,actions:[],fire:true} as Input)!
  for(let n=0;n<4;n++)step(s,{p:fire},1/30)
  assert.equal(s.projectiles.length,1)
  assert.equal(s.projectiles[0].owner,p.id)
  assert.equal(p.slots[1],null)
  assert.equal(s.events.filter(e=>e.kind==='orbEcho').length,1)
})
