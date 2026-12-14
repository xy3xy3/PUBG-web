import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,weapon} from '@rift/game'
import {Controls,preferences,aimStyles} from '../src/controls.js'

function setup(){
  const s=createGame({mode:'training',teamSize:1,difficulty:'normal',seed:1,bots:false},[{id:'p',team:0,name:'P'}])
  const p=s.players[0],c=new Controls(preferences())
  p.slots[4]=weapon('pan')
  c.player=()=>p
  const tap=(code:string)=>{c.route(code,true,10);c.route(code,false,40);return c.sample(false,60)}
  return {c,p,s,tap}
}

test('short mouse and touch presses reach empty hands during a sprint jump without turning into a kick',()=>{
  for(const key of ['Mouse0','touch:fire']){
    const {c,p,s,tap}=setup()
    p.slot=0
    c.route('KeyW',true)
    c.route('ShiftLeft',true)
    step(s,{p:tap('Space')},1/30)
    assert.ok(p.jumping)
    step(s,{p:tap(key)},1/30)
    assert.equal(p.melee?.id,'punch')
    assert.equal(p.melee?.airborne,true)
    assert.equal(c.sample().fire,false)
  }
})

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
    assert.deepEqual(tap('Mouse2').actions,['readyThrow'])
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

test('readying a tool follows the secondary binding; overlay, blur and touch cancel never confirm a held throw',()=>{
  for(const style of aimStyles){
    const {c,p,tap}=setup()
    c.prefs.aimStyle=style
    p.slot=4
    c.prefs.bind.ads.keys=['KeyQ','']
    assert.deepEqual(tap('Mouse2').actions,[])
    assert.deepEqual(tap('KeyQ').actions,['readyThrow'])
    p.task={kind:'meleeThrow',target:'pan',held:true,time:1,duration:1}
    assert.deepEqual(tap('touch:ads').actions,['readyThrow'])
    for(const pause of [false,true,'inventory'] as const){
      c.route('Mouse0',true)
      assert.equal(c.sample().fire,true)
      c.clear()
      assert.deepEqual(c.sample(pause).actions,['cancel'])
      c.sample()
    }
    c.route('touch:fire',true)
    assert.ok(c.sample().fire)
    c.cancelTouch('fire')
    assert.deepEqual(c.sample().actions,['cancel'])
    p.task=null
    p.slots[4]=null
    assert.deepEqual(tap('KeyQ').actions,[])
  }
})

test('secondary binding stays out of ADS in a jump, on a forced launch and during a cut chute',()=>{
  const {p,tap}=setup()
  p.slot=0
  p.motion='air'
  assert.deepEqual(tap('Mouse2').actions,[])
  p.jumping=true
  const kick=tap('Mouse2')
  assert.equal(kick.aim,'hip')
  assert.deepEqual(kick.actions,['kick'])
  assert.deepEqual(tap('touch:ads').actions,['kick'])
  p.launched=.45
  assert.deepEqual(tap('Mouse2').actions,[])
  delete p.launched
  p.chuteReleased=true
  assert.deepEqual(tap('Mouse2').actions,[])
  delete p.chuteReleased
  p.slot=4
  assert.deepEqual(tap('Mouse2').actions,[])
})
