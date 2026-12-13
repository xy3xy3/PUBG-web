import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '@rift/game'
import {Controls,preferences,aimStyles} from '../src/controls.js'

function setup(){
  const s=createGame({mode:'training',teamSize:1,difficulty:'normal',seed:1,bots:false},[{id:'p',team:0,name:'P'}])
  const p=s.players[0],c=new Controls(preferences())
  c.player=()=>p
  const tap=(code:string)=>{c.route(code,true,10);c.route(code,false,40);return c.sample(false,60)}
  return {c,p,tap}
}

test('secondary click chooses a single kick only with hands, not the sight or throw bindings',()=>{
  for(const style of aimStyles){
    const {c,p,tap}=setup()
    c.prefs.aimStyle=style
    p.slot=0
    const input=tap('Mouse2')
    assert.deepEqual(input.actions,['kick'])
    assert.equal(input.aim,'hip')
    assert.deepEqual(c.sample().actions,[])
    assert.deepEqual(tap('touch:ads').actions,['kick'])
    p.slot=4
    assert.deepEqual(tap('Mouse2').actions,[])
    p.slot=5
    assert.deepEqual(tap('Mouse2').actions,['toss'])
    p.slot=1
    assert.ok(!tap('Mouse2').actions.includes('kick'))
    p.slot=0
    for(const motion of ['drive','swim','chute','vault','fall','plane'] as const){
      p.motion=motion
      assert.deepEqual(tap('Mouse2').actions,[])
    }
  }
})

test('a held swing never becomes fire after drawing another item',()=>{
  const {c,p}=setup()
  p.slot=4
  c.route('Mouse0',true)
  assert.ok(c.sample().fire)
  p.slot=1
  assert.equal(c.sample().fire,false)
  c.route('Mouse0',false)
  c.sample()
  c.route('Mouse0',true)
  assert.ok(c.sample().fire)
})
