import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,neutral,step,world} from '../src/index.js'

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
