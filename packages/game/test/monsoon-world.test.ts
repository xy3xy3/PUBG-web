import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,neutral,roadDistance,roadHeight,sanhokBridges,
  sanhokRoads,sanhokBoatSpawns,sanhokBikeSpawns,sanhokGliderSpawn,world,step} from '../src/index.js'
import {clear,solids,atCar} from '../src/collision.js'
import {ride} from '../src/movement.js'

const layout='sanhok'
function island(){
  const s=createGame({mode:'br',brMap:layout,bots:false,seed:71,difficulty:'normal',teamSize:1},
    [{id:'a',name:'A',team:0},{id:'b',name:'B',team:1}])
  s.phase='playing'
  s.time=0
  return s
}

test('Monsoon Isle: all districts have dry streets, loot, usable foundations and transport',()=>{
  const s=island(), map=world(layout)
  assert.notEqual(map,world('br'))
  assert.equal(map.radius,450)
  assert.equal(new Set(map.places.map(p=>p.name)).size,12)
  for(const {x,z} of map.places){
    assert.ok(map.loot.filter(l=>Math.hypot(l.x-x,l.z-z)<35).length>=12)
    for(let t=-20;t<=20;t+=2){
      for(const [u,v] of [[x+t,z],[x,z+t]]){
        assert.ok(clear(s,u,ground(layout,u,v),v,2,1.6),'final street: '+u+','+v)
      }
    }
  }
  for(const {x,z} of [...map.loot,...map.spawns]){
    const y=ground(layout,x,z)
    assert.ok(y>1&&clear(s,x,y,z,1.82,.22),'loot or spawn: '+x+','+z)
  }
  for(const b of architecture(layout)){
    for(const dx of [-1,1])for(const dz of [-1,1])
      assert.equal(ground(layout,b.x+dx*b.w/2,b.z+dz*b.d/2),b.y)
    const door=b.parts.find(part=>part.kind==='door')!
    assert.ok(clear(s,door.x,b.y,door.z+b.front*1.5,1.82,.32),'entrance: '+door.x+','+door.z)
  }
  for(const {x,z} of [...map.vehicles,...sanhokBikeSpawns])
    assert.ok(ground(layout,x,z)>0&&!solids(s,x,z,2.3).length,'vehicle: '+x+','+z)
  const strip=sanhokGliderSpawn
  for(let t=0;t<=44;t++){
    assert.equal(ground(layout,strip.x+t,strip.z),ground(layout,strip.x,strip.z))
    assert.equal(solids(s,strip.x+t,strip.z,4).length,0)
  }
  for(const {x,z} of sanhokBoatSpawns){
    for(const u of [-3,0,3])for(const v of [-3,0,3])assert.ok(ground(layout,x+u,z+v)<-1)
  }
})

test('Monsoon Isle: paved network keeps both traffic lanes clear and grades gentle',()=>{
  const s=island()
  for(const line of sanhokRoads)for(let n=1;n<line.length;n++){
    const [x,z]=line[n-1],[u,v]=line[n]
    const length=Math.hypot(u-x,v-z),samples=Math.ceil(length)
    for(const side of [-2,0,2]){
      let last=0
      for(let i=0;i<=samples;i++){
        const a=x+(u-x)*i/samples+side*(v-z)/length,b=z+(v-z)*i/samples-side*(u-x)/length
        const h=roadHeight(layout,a,b)
        assert.ok(roadDistance(layout,a,b)<=2.001&&h>=2,'flooded road: '+a+','+b)
        if(i)assert.ok(Math.abs(h-last)<.31,'grade: '+a+','+b)
        assert.ok(solids(s,a,b,1.3).every(box=>box.y+box.h<=h+.01),'obstacle: '+a+','+b)
        if(!side)assert.ok(!s.cars.some(c=>Math.abs(c.y-h)<1&&atCar(c,a,b,2.75)),'parked in lane: '+a+','+b)
        last=h
      }
    }
  }
})

test('Monsoon Isle: each bridge supports cars both ways and leaves a navigable channel',()=>{
  for(const b of sanhokBridges)for(const sign of [-1,1]){
    const s=island(),c=s.cars[0],p=s.players[0],yaw=sign*Math.PI/2
    const finish=b.x+sign*(b.length/2+2)
    Object.assign(c,{x:b.x-sign*(b.length/2+3),z:b.z,y:b.y,yaw})
    ride(s,p,c,0)
    const input={...neutral(),yaw,sprint:true,moveZ:1}
    for(let k=0;k<210&&sign*(c.x-finish)<0;k++)step(s,{a:input},1/30)
    assert.ok(sign*(c.x-finish)>=0&&!c.flooded)
    for(let t=-14;t<=14;t++){
      assert.ok(ground(layout,b.x,b.z+t)<-1)
      assert.ok(clear(s,b.x,-.21,b.z+t,2.1,2.2))
    }
  }
})

test('Monsoon Isle: the glider can leave the verge and take off without hitting roadside trees',()=>{
  const s=island(),c=s.cars.find(c=>c.kind==='glider')!
  assert.ok(c)
  ride(s,s.players[0],c,0)
  const input={...neutral(),sprint:true,moveZ:-1,yaw:Math.PI/2}
  for(let k=0;k<130;k++)step(s,{a:input},1/30)
  assert.ok(c.airborne&&c.x>sanhokGliderSpawn.x+44&&c.y>ground(layout,c.x,c.z)+5)
})
