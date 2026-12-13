import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,MEDICINE_IDS,step} from '@rift/game'
import {Controls,preferences,assign,parsePrefs,short} from '../src/controls.js'

function setup(){
  const state=createGame({mode:'training',seed:5,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
  const c=new Controls(preferences()),p=state.players[0]
  p.hp=50
  p.boost=0
  for(const id of MEDICINE_IDS)p.bag[id]=2
  c.player=()=>p
  const tap=(code:string,t=100)=>{c.route(code,true,t);c.route(code,false,t+50)}
  return {state,c,p,tap}
}

test('Backquote is rebindable and migration preserves existing key owners',()=>{
  const old=JSON.parse(JSON.stringify(preferences()))
  delete old.bind.healWheel
  assert.equal(parsePrefs(JSON.stringify(old),true).bind.healWheel.keys[0],'Backquote')
  assert.ok(short('Backquote').includes('~'))
  old.bind.map.keys[0]='Backquote'
  const prefs=parsePrefs(JSON.stringify(old),true)
  assert.equal(prefs.bind.map.keys[0],'Backquote')
  assert.equal(prefs.bind.healWheel.keys[0],'')
  assign(prefs,'healWheel',0,'KeyL')
  const {c,tap}=setup()
  c.prefs=parsePrefs(JSON.stringify(prefs))
  tap('KeyL')
  assert.equal(c.wheel?.kind,'healWheel')
})

test('tap latches without spending; scroll skips unavailable entries and click is consumed once',()=>{
  const {state,c,p,tap}=setup()
  p.hp=75
  p.bag.med=0
  c.route('KeyW',true)
  c.route('ShiftLeft',true)
  c.route('Backquote',true,100,'Shift+Backquote')
  c.route('Backquote',false,150,'Shift+Backquote')
  assert.ok(c.wheel?.latched)
  assert.deepEqual(c.sample().commands,[])
  tap('WheelDown',300)
  assert.equal(MEDICINE_IDS[c.wheel!.index],'drink')
  tap('Mouse0',400)
  const input=c.sample()
  assert.deepEqual(input.commands,[{op:'use',id:'drink'}])
  assert.deepEqual(input.actions,[])
  assert.equal(input.fire,false)
  assert.equal(input.moveZ,1)
  assert.equal(c.wheel,undefined)
  step(state,{p:input},1/30)
  assert.equal(p.task?.target,'drink')
  assert.deepEqual(c.sample().commands,[])
  c.look(18,7,1)
  assert.notEqual(c.yaw,0)
})

test('all six angles use the chosen item and leave view direction unchanged',()=>{
  MEDICINE_IDS.forEach((id,index)=>{
    const {c}=setup()
    c.route('Backquote',true,0)
    const angle=2*Math.PI*index/MEDICINE_IDS.length
    c.look(60*Math.sin(angle),-60*Math.cos(angle),1)
    assert.equal(c.wheel?.index,index)
    assert.deepEqual([c.yaw,c.pitch],[0,0])
    c.route('Backquote',false,300)
    assert.deepEqual(c.sample().commands,[{op:'use',id}])
  })
})

test('cancellation, lost availability and overlapping wheel releases do not submit',()=>{
  for(const action of ['Escape','Backspace','Mouse2','empty','unavailable','blur','idle','touch-cancel','inventory']){
    const {c,p,tap}=setup()
    const code=action==='touch-cancel'?'touch:healWheel':'Backquote'
    c.route(code,true,0)
    if(action!=='idle')c.look(0,-30,1)
    if(action==='empty')p.bag.med=0
    else if(action==='unavailable')p.hp=100
    else if(action==='blur')c.clear()
    else if(action==='touch-cancel')c.cancelTouch('healWheel')
    else if(action==='inventory')c.sample('inventory')
    else if(action!=='idle')tap(action)
    c.route(code,false,400)
    assert.equal(c.wheel,undefined,action)
    assert.deepEqual(c.sample().commands,[],action)
  }
  for(const [first,other] of [['Backquote','KeyG'],['KeyG','Backquote']]){
    const {c,tap}=setup()
    c.route(first,true,0)
    c.look(0,-40,1)
    tap(other)
    assert.equal(c.wheel?.code,first)
    tap('Escape',300)
    c.route(first,false,400)
    const input=c.sample()
    assert.deepEqual(input.commands,[])
    assert.deepEqual(input.actions,[])
  }
})

test('touch hold uses one item and a later short press never reapplies it',()=>{
  const {c,tap}=setup()
  c.prefs.bind.healWheel.behavior='double'
  c.route('touch:healWheel',true,10)
  c.look(0,-40,1)
  c.route('touch:healWheel',false,60)
  c.prefs.bind.healWheel.behavior='tap'
  assert.deepEqual(c.sample().commands,[{op:'use',id:'med'}])
  tap('Backquote')
  assert.ok(c.wheel?.latched)
  tap('Backquote',300)
  assert.equal(c.wheel,undefined)
  assert.deepEqual(c.sample().commands,[])
  tap('KeyH',500)
  tap('KeyU',600)
  assert.deepEqual(c.sample().actions,['heal','boost'])
})
