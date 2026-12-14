import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,neutral,step,world} from '../src/index.js'
import {clear} from '../src/collision.js'
import {insidePaiNan} from '../src/monsoonPaiNan.js'
import {afloat} from '../src/motorboat.js'

function island(){
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,seed:73,difficulty:'normal',teamSize:1},
    [{id:'visitor',name:'Visitor',team:0},{id:'host',name:'Host',team:1}])
  s.phase='playing'
  s.time=0
  return s
}

test('Pai Nan has accessible riverside homes, stalls and supplies on both banks',()=>{
  const s=island()
  for(const side of [-1,1]){
    const bank=({x,z}:{x:number;z:number})=>insidePaiNan(x,z)&&side*(x+69)>0
    const houses=architecture('sanhok').filter(bank)
    assert.ok(houses.length>=5&&houses.some(h=>h.levels>1)&&houses.some(h=>h.levels===1))
    assert.ok(world('sanhok').loot.filter(bank).length>=18)
    assert.ok(world('sanhok').boxes.some(b=>bank(b)&&(b.kind==='poi-cloth'||b.kind==='poi-awning')))
    for(const house of houses){
      const door=house.parts.find(p=>p.kind==='door')!
      s.doors[door.id]=true
      // Check every step through the threshold, not only the door centre.
      for(let offset=-1.5;offset<=1.5;offset+=.25){
        const z=door.z+offset
        const y=ground('sanhok',door.x,z)
        assert.ok(Math.abs(y-house.y)<.2&&clear(s,door.x,y,z,1.82),door.id)
      }
    }
  }
})

test('Pai Nan footbridge can be crossed on foot both ways without entering the water',()=>{
  for(const sign of [-1,1]){
    const s=island(),p=s.players[0]
    const yaw=sign*Math.PI/2,x=-69-sign*36
    Object.assign(p,{x,y:ground('sanhok',x,66),z:66,yaw,motion:'ground'})
    const input={...neutral(),yaw,sprint:true,moveZ:1}
    for(let i=0;i<420&&sign*(p.x+69)<36;i++){
      step(s,{visitor:input},1/30)
      assert.equal(p.motion,'ground')
      assert.ok(p.y>=5.9)
    }
    assert.ok(sign*(p.x+69)>=36)
  }
})

test('Pai Nan footbridge and road bridge retain a continuous motorboat channel',()=>{
  const s=island(),boat=s.cars.find(c=>c.kind==='boat'&&c.z===138)!
  assert.ok(boat)
  for(let z=52;z<=138;z++){
    // Navigate the bend from the narrower north opening to the south berth.
    const x=-74+14*(z-52)/86
    Object.assign(boat,{x,z,yaw:-Math.atan(14/86)})
    assert.ok(afloat(s,boat),'grounded near '+z)
  }
})
