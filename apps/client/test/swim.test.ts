import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,weapon} from '@rift/game'
import {Controls,preferences,assign,parsePrefs} from '../src/controls.js'
import {focusHud,oxygenHud} from '../src/focusHud.js'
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

test('Ctrl is shared by context, stays rebindable and does not leak a dive after leaving water',()=>{
  const c=new Controls(preferences())
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:4},[{id:'p',name:'A',team:0}])
  const p=s.players[0]
  c.player=()=>p
  const axes=()=>{const i=c.sample();return [i.walk,i.dive,i.crouch]}
  c.route('ControlLeft',true)
  assert.deepEqual(axes(),[true,false,false])
  c.route('ControlLeft',false)
  p.motion='swim'
  c.route('ControlLeft',true)
  c.route('ShiftLeft',true)
  assert.deepEqual(axes(),[false,true,false])
  assert.ok(c.movement().sprint)
  c.route('ControlLeft',false)
  c.route('ShiftLeft',false)
  assign(c.prefs,'dive',0,'KeyJ')
  c.route('ControlLeft',true)
  assert.deepEqual(axes(),[false,false,false])
  c.route('ControlLeft',false)
  c.prefs.bind.dive.behavior='toggle'
  c.route('KeyJ',true)
  c.route('KeyJ',false)
  assert.ok(c.sample().dive)
  p.motion='ground'
  assert.ok(!c.sample().dive)
  p.motion='swim'
  assert.ok(!c.sample().dive)
  p.motion='drive'
  c.follow(s.cars[0],.1,0)
  c.route('ControlLeft',true)
  c.route('Digit2',true)
  assert.equal(c.sample().seatRequest,1)
  assert.ok(!c.sample().dive)
})

test('only migrate old local stock dive, not a custom binding, imports or an explicit new J',()=>{
  const {diveVersion,...old}=preferences()
  old.bind.dive.keys[0]='KeyJ'
  assert.equal(parsePrefs(JSON.stringify(old),true).bind.dive.keys[0],'ControlLeft')
  assert.equal(parsePrefs(JSON.stringify(old)).bind.dive.keys[0],'KeyJ')
  assert.equal(parsePrefs(JSON.stringify({...old,diveVersion}),true).bind.dive.keys[0],'KeyJ')
  old.bind.dive.keys[0]='KeyL'
  assert.equal(parsePrefs(JSON.stringify(old),true).bind.dive.keys[0],'KeyL')
})

test('water lungs display only oxygen, not the independent focus reserve',()=>{
  const p=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:4},[{id:'p',name:'A',team:0}]).players[0]
  p.focus={holding:false,locked:true,time:0,left:0,blend:0}
  assert.equal(oxygenHud(p),'')
  p.motion='swim'
  p.air=7.5
  assert.equal(focusHud(p,'ShiftLeft'),'')
  assert.match(oxygenHud(p),/class="focusGauge oxygen".+aria-valuenow="50"/)
  p.air=0
  assert.match(oxygenHud(p),/oxygen spent".+aria-valuenow="0"/)
  p.air=15
  assert.match(oxygenHud(p),/oxygen".+aria-valuenow="100"/)
  p.alive=false
  assert.equal(oxygenHud(p),'')
})

test('symmetric breaststroke and frog kick become alternating freestyle only in third person',()=>{
  for(const sprint of [false,true])for(const aspect of [320/844,16/9]){
    const p=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:4},[{id:'p',name:'A',team:0}]).players[0]
    Object.assign(p,{motion:'swim',sprint,slot:0,y:-1.22,vz:sprint?-4.375:-3.5})
    const parts:Record<string,T.Mesh[]>={}
    const lib={get(key:string){const mesh=new T.Mesh();(parts[key]??=[]).push(mesh);return mesh},
      tailor(){},tool:()=>new T.Mesh(),cell:()=>null} as unknown as Models
    const body=new BodyMotion(lib,new T.Group(),'training')
    const chest=new T.Mesh(),head=new T.Mesh(),prop=new T.Group(),aid=new T.Group()
    const view=new ViewModel(lib),renderer={clearDepth(){},render(){}}
    let divergence=0,kick=0,width=0,cycles=0
    let last=-1
    for(let j=0;j<240;j++){
      const time=1+j/60
      body.update(p,1/60,time,chest,head,false)
      body.reach(p,chest,prop,aid,false,0)
      view.render(renderer,p,aspect,0,1/60,time)
      const [a,b,left,right]=parts.glove,[l,r]=parts.boot
      divergence=Math.max(divergence,Math.abs(a.position.y-b.position.y))
      kick=Math.max(kick,Math.abs(l.position.y-r.position.y))
      width=Math.max(width,b.position.x-a.position.x)
      assert.ok(left.visible&&right.visible)
      assert.ok(Math.abs(left.position.x+right.position.x)<1e-6)
      assert.equal(left.position.z,right.position.z)
      assert.equal(left.position.y,right.position.y)
      assert.ok(right.position.x-left.position.x>.15)
      const v=right.position.clone().project(view.camera)
      assert.ok(v.x>0&&v.x<1&&v.y<0&&v.y> -1,JSON.stringify({v,j,aspect}))
      if(v.y>-.48&&last<=-.48)cycles++
      last=v.y
    }
    if(sprint)assert.ok(divergence>.5&&kick>.25&&cycles===5)
    else assert.ok(divergence<1e-5&&kick<1e-5&&width>1&&cycles===4)
  }
})
