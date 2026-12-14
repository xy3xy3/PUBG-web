import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,neutral,predict,standingSill,step,world} from '../src/index.js'

const center=-254,loft=center-28
function island(){
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,seed:79,difficulty:'normal',teamSize:1},
    [{id:'visitor',name:'Visitor',team:0},{id:'host',name:'Host',team:1}])
  s.phase='playing'
  s.time=0
  return s
}

test('North village: both blocks have a mix of shops and homes, with supplies and a road exit',()=>{
  const map=world('sanhok')
  for(const side of [-1,1]){
    const block=({x,z}:{x:number;z:number})=>Math.hypot(x,z-center)<39&&(z-center)*side>0
    const houses=architecture('sanhok').filter(block)
    assert.ok(houses.some(h=>h.style==='store')&&houses.some(h=>h.style==='lodge'))
    assert.ok(houses.some(h=>h.levels===2)&&houses.some(h=>h.levels===1))
    assert.ok(map.loot.filter(block).length>=12)
  }
  const local=({x,z}:{x:number;z:number})=>Math.hypot(x,z-center)<39
  assert.equal(map.vehicles.filter(local).length,1)
  assert.equal(map.spawns.filter(local).length,2)
})

test('North village: walk the drying loft in either direction or pass beneath it at street level',()=>{
  const base=ground('sanhok',0,loft)
  for(const sign of [-1,1]){
    const s=island(),p=s.players[0],yaw=sign*Math.PI/2
    Object.assign(p,{x:-sign*18,z:loft,y:base,yaw,motion:'ground'})
    const input={...neutral(),yaw,moveZ:1}
    for(let i=0;i<420&&p.x*sign<18;i++){
      step(s,{visitor:input},1/30)
      if(Math.abs(p.x)<9)assert.equal(p.y,base+3)
    }
    assert.ok(p.x*sign>=18)
    assert.equal(p.y,base)
  }
  const s=island(),p=s.players[0]
  Object.assign(p,{x:0,z:loft+7,y:base,yaw:0,motion:'ground'})
  for(let i=0;i<180&&p.z>loft-7;i++){
    step(s,{visitor:{...neutral(),yaw:0,moveZ:1}},1/30)
    assert.equal(p.y,base)
  }
  assert.ok(p.z<=loft-7)
})

test('Southwest shophouses: climb both arcades, cross the balcony and vault through each second-floor low window',()=>{
  const x=-214,z=219
  for(const side of [-1,1]){
    const s=island(),p=s.players[0],yaw=-side*Math.PI/2
    Object.assign(p,{x:x+side*36.25,y:ground('sanhok',x+side*36.25,z-8.3),z:z-8.3,yaw,motion:'ground'})
    const upper=ground('sanhok',x,z)+3.5
    for(let i=0;i<300&&(p.x-x)*side>7.5;i++){
      predict(s,p,{...neutral(),yaw,moveZ:1},1/30)
      if((p.x-x)*side<28)assert.equal(p.y,upper)
    }
    assert.ok((p.x-x)*side<=7.5)
    const shops=architecture('sanhok').filter(h=>h.z===z-15&&(h.x-x)*side>0&&Math.abs(h.x-x)<30)
    assert.equal(shops.length,2)
    for(const h of shops){
      const sill=h.parts.find(b=>b.y===upper&&b.z===z-10&&standingSill(b))!
      for(const dir of [1,-1]){
        const facing=dir===1?0:Math.PI
        Object.assign(p,{x:sill.x,z:sill.z+dir*1.15,y:upper,yaw:facing,vx:0,vy:0,vz:0})
        predict(s,p,{...neutral(),yaw:facing,moveZ:1,actions:['vault']},1/30)
        assert.equal(p.motion,'vault',sill.id)
        for(let i=0;i<24&&p.mantle;i++)predict(s,p,{...neutral(),yaw:facing},1/30)
        assert.equal(p.motion,'ground')
        assert.equal(p.y,upper)
        assert.ok((p.z-sill.z)*dir<-.45)
      }
    }
  }
})
