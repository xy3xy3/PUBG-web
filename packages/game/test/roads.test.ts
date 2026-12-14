import test from 'node:test'
import assert from 'node:assert/strict'
import {beltRadius,createGame,fleet,ground,localRoads,neutral,roadDistance,roadHeight,roadSteeringGain,world} from '../src/index.js'
import {obstructed} from '../src/collision.js'
import {ride,settleVehicles} from '../src/movement.js'

const game=()=>createGame({mode:'br',teamSize:1,bots:false,seed:11,difficulty:'normal'},[{id:'p',name:'Pilot',team:0}])
const tau=Math.PI*2

for(const dir of [-1,1]) test('Skeld: drive a full lap of the coastal bypass in lane '+dir,()=>{
  const s=game(),car=s.cars[0],p=s.players[0]
  const lane=(a:number)=>beltRadius(a)+dir*1.35
  const at=(a:number)=>({x:lane(a)*Math.cos(a),z:lane(a)*Math.sin(a)})
  const start=at(0)
  Object.assign(car,start,{yaw:dir===1?Math.PI:0,y:ground('br',start.x,start.z)})
  ride(s,p,car,0)
  let travel=0,angle=0
  for(let n=0;n<30*120&&travel<tau;n++){
    const target=at(angle+dir*10/lane(angle))
    const desired=Math.atan2(target.x-car.x,car.z-target.z)
    const turn=Math.atan2(Math.sin(desired-car.yaw),Math.cos(desired-car.yaw))
    const lock=fleet.rover.steer*roadSteeringGain(car.speed)
    const steer=Math.max(-1,Math.min(1,turn*.54/lock))
    settleVehicles(s,{p:{...neutral(),moveX:steer,moveZ:car.speed>21?0:1}},1/30)
    const next=Math.atan2(car.z,car.x)
    travel+=dir*Math.atan2(Math.sin(next-angle),Math.cos(next-angle))
    angle=next
    assert.ok(roadDistance('br',car.x,car.z)<2.8,'lost lane at '+car.x+', '+car.z)
    assert.equal(car.hp,420)
    assert.ok(car.y>4 && Math.abs(car.pitch!)<.29 && Math.abs(car.roll!)<.12)
  }
  assert.ok(travel>=tau)
})

test('Skeld: radial roads and village approaches leave both carriageways clear',()=>{
  const s=game(),car=s.cars[0]
  const check=(x:number,z:number,yaw:number)=>{
    const y=roadHeight('br',x,z)
    assert.ok(y>4 && roadDistance('br',x,z)<2)
    assert.ok(!obstructed(s,{...car,x,y,z,yaw}),'blocked at '+x+', '+z)
  }
  for(const offset of [-1.35,1.35]){
    for(let i=-345;i<=345;i+=.5){
      check(i,offset,Math.PI/2)
      check(offset,i,0)
    }
    for(const [z,start,end] of localRoads){
      for(let x=start;x<=end;x+=.5)check(x,z+offset,Math.PI/2)
    }
  }
  for(const place of world('br').places)assert.equal(roadDistance('br',place.x,place.z),0,place.name)
})
