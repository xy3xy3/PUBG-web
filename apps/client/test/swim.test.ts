import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,weapon} from '@rift/game'
import {Controls,preferences} from '../src/controls.js'
import {BodyMotion} from '../src/scene/bodyMotion.js'
import {ViewModel,type Models} from '../src/scene/pilot.js'

test('surface draw, dive and resurfacing update both avatar and foreground',()=>{
  const s=createGame({mode:'br',teamSize:1,bots:false,difficulty:'normal',seed:3},[{name:'Pilot',id:'p',team:0}])
  const p=Object.assign(s.players[0],{x:30,y:-1.22,z:390,motion:'swim' as const})
  const tool=new T.Mesh()
  const lib={get:()=>new T.Mesh(),tailor(){},cell:()=>null,tool:()=>tool} as unknown as Models
  const view=new ViewModel(lib),body=new BodyMotion(lib,new T.Group(),'br')
  const chest=new T.Mesh(),head=new T.Mesh()
  const renderer={clearDepth(){},render(){}}
  const check=(visible:boolean)=>{
    s.time++
    view.render(renderer,p,1.5,0,1/30,s.time)
    body.update(p,1/30,s.time,chest,head,true)
    assert.equal(tool.parent?.visible,visible)
    assert.equal(body.armed>.5,visible)
    assert.equal(body.swimming,1)
  }
  check(true)
  p.vy=-2
  check(false)
  p.vy=2
  p.y=-2.5
  check(false)
  p.y=-1.22
  check(true)
  p.slots[1]=weapon('pulse')
  p.slot=1
  check(false)
})

test('touch dive is a hold and release or pointer cancellation lets the swimmer surface',()=>{
  const c=new Controls(preferences())
  c.route('touch:dive',true)
  assert.ok(c.sample().dive)
  c.route('touch:dive',false)
  assert.equal(c.sample().dive,false)
  c.route('touch:dive',true)
  c.cancelTouch('dive')
  assert.equal(c.sample().dive,false)
  assert.equal(c.sample().crouch,false)
})
