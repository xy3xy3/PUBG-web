import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,weapon} from '@rift/game'
import {Controls,preferences,aimStyles} from '../src/controls.js'

test('the maintenance action follows secondary click and touch rather than aiming or striking',()=>{
  const p=createGame({mode:'training',teamSize:1,difficulty:'normal',seed:1,bots:false},[{id:'p',team:0,name:'P'}]).players[0]
  p.slots[3]=weapon('repairKit')
  p.slot=3
  for(const style of aimStyles){
    const c=new Controls(preferences())
    c.player=()=>p
    c.prefs.aimStyle=style
    for(const key of ['Mouse2','touch:ads']){
      c.route(key,true,10)
      const input=c.sample(false,60)
      assert.deepEqual(input.actions,['repair'])
      assert.equal(input.aim,'hip')
      assert.deepEqual(c.sample(false,80).actions,[])
      c.route(key,false,90)
      assert.deepEqual(c.sample(false,100).actions,[])
    }
  }
})

test('carrying a wheel changes secondary click from a throw into fitting it',()=>{
  const p=createGame({mode:'training',teamSize:1,difficulty:'normal',seed:1,bots:false},[{id:'p',team:0,name:'P'}]).players[0]
  p.slots[4]=weapon('spareTire')
  p.slot=4
  const c=new Controls(preferences())
  c.player=()=>p
  c.route('Mouse2',true,10)
  c.route('Mouse2',false,20)
  assert.deepEqual(c.sample(false,50).actions,['repair'])
})
