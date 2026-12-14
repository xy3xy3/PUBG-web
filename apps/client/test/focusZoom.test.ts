import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {createGame,defaultKit,FOCUS_SECONDS,neutral,step,type Player,type State} from '@rift/game'
import {Controls,preferences} from '../src/controls.js'
import {focusZoom} from '../src/focusZoom.js'
import {AerialCamera} from '../src/aerialCamera.js'
import {Renderer,type View} from '../src/render.js'

function scene(optic:string,fpp=false){
  const s=createGame({mode:'training',seed:15,difficulty:'normal',teamSize:1,bots:false},
    [{id:'p',name:'Pilot',team:0,kit:{...defaultKit(),primary:(optic==='scope8'?'prism.':'pulse.')+optic}}])
  const p=s.players[0],c=new Controls(preferences())
  c.player=()=>p
  c.route('Mouse2',true,25)
  c.route('Mouse2',false,60)
  const camera=new PerspectiveCamera(65,16/9,.043,2800)
  // Use the runtime projection and input path, omitting only the GL constructor.
  const rig=Object.assign(Object.create(Renderer.prototype),{camera,stride:0,angle:0,aerialCamera:new AerialCamera()}) as {
    frame(s:State,p:Player,v:View,dt:number):unknown
  }
  const view:View={fpp,yaw:0,pitch:0,zoom:p.zoom,fov:fpp?76:69,quality:'low',shadows:false,distance:200,scale:1,aa:false,post:false}
  function tick(pressed:boolean,n=1){
    for(let j=0;j<n;j++)step(s,{p:{...neutral(),aim:'ads',focusKey:pressed}},1/30)
    rig.frame(s,p,view,1/30)
    c.yaw=c.pitch=0
    c.look(10,10,p.zoom)
    return {fov:camera.fov,scale:camera.projectionMatrix.elements[5],mouse:c.yaw}
  }
  return {p,tick}
}
const near=(a:number,b:number,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
test('red dot and holo ease in and out with matching screen-space mouse movement',()=>{
  for(const optic of ['dot','holo'])for(const fpp of [false,true]){
    const {p,tick}=scene(optic,fpp)
    const before=tick(false),first=tick(true),held=tick(true,39)
    assert.ok(before.fov>first.fov&&first.fov>held.fov)
    near(held.scale/before.scale,1.125)
    assert.ok(held.mouse<before.mouse)
    near(first.mouse*first.scale,before.mouse*before.scale)
    near(held.mouse*held.scale,before.mouse*before.scale)
    const release=tick(false),after=tick(false,59)
    assert.ok(held.fov<release.fov&&release.fov<after.fov)
    near(after.fov,before.fov)
    near(after.mouse,before.mouse)
    assert.equal(p.zoom,1.6)
    near(focusZoom({...p,aim:'hip'},p.zoom),p.zoom)
  }
})
test('exhausting focus while still holding returns to the regular projection and input gain',()=>{
  const {p,tick}=scene('holo')
  const initial=tick(false),held=tick(true,FOCUS_SECONDS*30-1),spent=tick(true)
  assert.ok(p.focus?.locked)
  assert.ok(held.fov<spent.fov&&spent.fov<initial.fov)
  const recovered=tick(true,90)
  near(recovered.fov,initial.fov)
  near(recovered.mouse,initial.mouse)
  assert.ok(p.focus.locked&&!p.focus.holding)
})
test('no extra crop for an unmodified view, magnified optics or interrupted ADS',()=>{
  for(const optic of ['none','scope2','scope3','scope4','scope','scope8']){
    const {p,tick}=scene(optic)
    const initial=tick(false)
    assert.deepEqual(tick(true,30),initial)
    assert.ok(p.focus?.holding)
  }
  const {p,tick}=scene('dot')
  tick(true,30)
  for(const stop of [{wallPose:1},{down:true},{aim:'hip'},{aim:'shoulder'},{motion:'air'}] as const)
    assert.equal(focusZoom({...p,...stop},p.zoom),p.zoom)
})
