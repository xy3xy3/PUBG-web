import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '@rift/game'
import {teamSignals,routeLength} from '../src/mapSignals.js'
import {setLanguage} from '../src/i18n.js'
import {MapCamera} from '../src/mapCamera.js'
import {mapGesture} from '../src/mapGesture.js'

test('map markers, world callouts and items use the same team and expiry filters',()=>{
  const s=createGame({mode:'br',bots:false,difficulty:'normal',seed:8,teamSize:2},[
    {id:'a',name:'One',team:0},{id:'b',name:'Ally',team:0},{id:'c',name:'Other',team:1}
  ])
  const [p,b,c]=s.players
  s.markers.a={x:15,z:3}
  s.markers.c={x:12,z:4}
  s.tactics.b={path:[],ping:{x:1,y:4,z:2,kind:'enemy',expiresAt:9},loot:{x:3,y:2,z:1,kind:'loot',item:'aid',expiresAt:17}}
  s.tactics.c={path:[],ping:{x:9,y:7,z:7,kind:'location',expiresAt:10}}
  s.time=2
  const shown=teamSignals(s,p)
  assert.deepEqual(shown.map(v=>v.kind),['marker','enemy','loot'])
  assert.equal(shown[1].owner,b)
  assert.equal(shown[2].seconds,15)
  c.x=17
  assert.equal(shown[1].point.x,1)
  assert.ok(teamSignals(s,c).every(m=>m.owner===c))
  s.time=9
  assert.deepEqual(teamSignals(s,p).map(v=>v.kind),['marker','loot'])
  s.time=17
  assert.deepEqual(teamSignals(s,p).map(v=>v.kind),['marker'])
})

test('path distance is a polyline, not distance from the viewer or to the last stop',()=>{
  assert.equal(routeLength([]),0)
  assert.equal(routeLength([{x:1,z:3}]),0)
  assert.equal(routeLength([{x:1,z:3},{x:4,z:7},{x:1,z:3}]),10)
})

test('unknown loot falls back to a translated category instead of untrusted content',()=>{
  const s=createGame({mode:'training',bots:false,difficulty:'normal',seed:8,teamSize:1},[{id:'a',name:'A',team:0}])
  s.tactics.a={path:[],loot:{kind:'loot',item:'toString',x:2,y:1,z:3,expiresAt:9}}
  setLanguage('zh-CN')
  try{assert.equal(teamSignals(s,s.players[0])[0].label,'物资')}finally{setLanguage('en')}
})

test('map gestures keep click intent separate from dragging, pinching or cancellation',()=>{
  const camera=new MapCamera(100)
  const canvas={focus(){},setPointerCapture(){},getBoundingClientRect:()=>({left:20,top:20,width:200,height:200})} as unknown as HTMLCanvasElement
  const marks:unknown[]=[]
  let route=false
  mapGesture(canvas,camera,()=>route,(point,append)=>marks.push({point,append}))
  const event=(pointerId:number,clientX:number,button=0,altKey=false)=>({
    pointerId,clientX,clientY:120,button,altKey,preventDefault(){},stopPropagation(){}
  }) as PointerEvent
  canvas.onpointerdown!(event(1,170,2))
  canvas.onpointerup!(event(1,170,2))
  canvas.onpointerdown!(event(1,70,2,true))
  canvas.onpointerup!(event(1,70,2))
  route=true
  canvas.onpointerdown!(event(1,120))
  canvas.onpointerup!(event(1,120))
  assert.deepEqual(marks,[
    {point:{x:50,z:0},append:false},{point:{x:-50,z:0},append:true},{point:{x:0,z:0},append:true}
  ])
  canvas.onpointerdown!(event(1,100))
  canvas.onpointerdown!(event(2,140))
  canvas.onpointermove!(event(2,180))
  canvas.onpointerup!(event(2,180))
  canvas.onpointerup!(event(1,100))
  assert.equal(camera.factor,2)
  canvas.onpointerdown!(event(1,120))
  canvas.onpointermove!(event(1,110))
  canvas.onpointerup!(event(1,120))
  canvas.onpointerdown!(event(1,100))
  canvas.onpointercancel!(event(1,100))
  canvas.onpointerup!(event(1,100))
  assert.equal(marks.length,3)
})
