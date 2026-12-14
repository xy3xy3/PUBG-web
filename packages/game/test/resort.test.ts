import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,neutral,predict,world} from '../src/index.js'
import {clear,floor} from '../src/collision.js'
import {sanhokSites} from '../src/sanhok.js'

const {x,z,elevation}=sanhokSites.find(p=>p.kind==='resort')!
const gallery=world('sanhok').boxes.find(b=>b.kind==='resortEave')!
const room=()=>createGame({mode:'br',brMap:'sanhok',bots:false,seed:23,difficulty:'normal',teamSize:1},
  [{id:'visitor',name:'Visitor',team:0},{id:'other',name:'Other',team:1}])

test('Monsoon resort: garden lane, shaded porch and upper gallery form independent routes',()=>{
  const s=room(),top=gallery.y+gallery.h
  assert.equal(world('sanhok').boxes.filter(b=>b.kind==='resortBasin').length,3)
  for(let v=-27;v<=0;v+=.5)assert.ok(clear(s,x,elevation,z+v,1.82,.8))
  for(let u=-17;u<=17;u+=.5){
    assert.ok(clear(s,x+u,elevation,gallery.z,1.82,.6))
    assert.equal(floor(s,x+u,gallery.z,top),top)
    assert.ok(clear(s,x+u,top,gallery.z,1.82,.6))
  }
})

test('Monsoon resort: both wings and the hotel can vault onto the gallery and back',()=>{
  const s=room(),p=s.players[0],top=gallery.y+gallery.h
  s.phase='playing'
  s.time=0
  const windows=architecture('sanhok').flatMap(home=>home.parts).filter(b=>
    b.kind==='sill'&&b.y===top&&Math.abs(b.x-gallery.x)<=gallery.w/2+.16&&
    Math.abs(b.z-gallery.z)<=gallery.d/2+.16)
  assert.equal(windows.length,4)
  for(const sill of windows)for(const sign of [-1,1]){
    const axis=sill.w>sill.d?'z':'x'
    const yaw=axis==='x'?-Math.PI/2*sign:sign===1?0:Math.PI
    Object.assign(p,{x:sill.x,y:top,z:sill.z,vx:0,vy:0,vz:0,yaw,lean:0,sprint:false,
      motion:'ground',stance:'stand',task:null,mantle:undefined})
    p[axis]+=sign*1.15
    assert.ok(clear(s,p.x,p.y,p.z,1.82),sill.id)
    predict(s,p,{...neutral(),yaw,moveZ:1,actions:['vault']},1/30)
    assert.equal(p.motion,'vault',sill.id)
    for(let j=0;j<20&&p.mantle;j++)predict(s,p,{...neutral(),yaw},1/30)
    assert.equal(p.motion,'ground',sill.id)
    assert.ok(sign*(p[axis]-sill[axis])<-.45,sill.id)
    assert.equal(p.y,top)
  }
})

test('Monsoon resort: garden stones leave both wing approaches and the outer walks open',()=>{
  const s=room()
  for(const side of [-1,1]){
    const stones=world('sanhok').boxes.filter(b=>b.kind==='rock'&&
      (b.x-x)*side>24&&(b.x-x)*side<38&&b.z>z-18&&b.z<z-6.4)
    assert.equal(stones.length,1)
    const stone=stones[0]
    assert.ok(stone.y<elevation&&stone.y+stone.h>elevation+.8)
    assert.ok(!clear(s,stone.x,elevation,stone.z,1.82))
    for(let v=-16.5;v<=-8;v+=.5){
      assert.ok(clear(s,x+side*25,elevation,z+v,1.82,.6))
      assert.ok(clear(s,x+side*36,elevation,z+v,1.82,.6))
    }
  }
})
