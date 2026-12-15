import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,ground,neutral,terrainHeight,terrainRoadHeight,type Car,type State} from '../src/index.js'
import {obstructed} from '../src/collision.js'
import {ride,previewMotion,settleVehicles} from '../src/movement.js'

function pose(s:State,c:Car){
  const wheels=[[-1,1],[1,1],[-1,-1],[1,-1]].map(([r,f])=>{
    const dx=.85*r*Math.cos(c.yaw)+1.31*f*Math.sin(c.yaw)
    const dz=.85*r*Math.sin(c.yaw)-1.31*f*Math.cos(c.yaw)
    const y=terrainRoadHeight(s,c.x+dx,c.z+dz)
    return y>c.y+.85?terrainHeight(s,c.x+dx,c.z+dz):y
  })
  const [fl,fr,bl,br]=wheels
  c.y=(fl+fr+bl+br)*.25
  c.pitch=Math.atan2(fl+fr-bl-br,5.24)
  c.roll=Math.atan2(fr+br-fl-bl,3.4)
  return Math.min(...wheels)
}

// Keep three true upland descents, plus the original southeast coordinates:
// the latter are now a shore shoulder rather than a 36 m spur off the wharf.
for(const [x,z,yaw,minY] of [[-87,-225,0,30],[239,-78,0,30],[-252,-255,Math.PI,30],[236,262,Math.PI,8]]){
  test('BR slope without a solid continues without a false crash at '+x+','+z,()=>{
    const s=createGame({mode:'br',seed:47,bots:false,teamSize:1,difficulty:'normal'},[{id:'driver',name:'Driver',team:0}])
    const car={...s.cars[0],kind:'rover',x,y:ground('br',x,z),z,yaw,speed:16,hp:1000} as Car
    s.cars=[car]
    s.phase='playing'
    assert.ok(pose(s,car)>minY)
    assert.equal(obstructed(s,car),false)
    assert.ok(ride(s,s.players[0],car,0))
    const input={...neutral(),yaw,moveZ:1}
    for(let tick=0;tick<10;tick++){
      const next=previewMotion(s,s.players[0],input,1/30,car).car!
      settleVehicles(s,{driver:input},1/30)
      assert.equal(car.hp,1000)
      assert.equal(car.flip,undefined)
      assert.equal(s.events.some(e=>e.kind==='crash'),false)
      assert.equal(car.speed>=0,true)
      assert.equal(next.x,car.x)
      assert.equal(next.z,car.z)
    }
    assert.ok(Math.hypot(car.x-x,car.z-z)>3)
  })
}

test('diagonal climbs reduce the effective uphill pitch but trade height gain for pace',()=>{
  function climb(yaw:number){
    const s=createGame({mode:'br',seed:47,bots:false,teamSize:1,difficulty:'normal'},[{id:'driver',name:'Driver',team:0}])
    const x=-265,z=-255
    const car:Car={id:'jeep',kind:'rover',x,y:ground('br',x,z),z,yaw,speed:4,hp:420,fuel:100}
    s.cars=[car]
    s.phase='playing'
    pose(s,car)
    const {pitch,roll,y}=car
    assert.ok(!obstructed(s,car)&&ride(s,s.players[0],car,0))
    const input={...neutral(),yaw,moveZ:1}
    for(let frame=0;frame<20;frame++){
      const preview=previewMotion(s,s.players[0],input,1/30,car).car
      settleVehicles(s,{driver:input},1/30)
      assert.deepEqual(preview,car)
      assert.ok(car.hp===420&&!car.flip&&car.speed>0)
    }
    return {pitch:pitch!,bank:Math.abs(roll!),gain:car.y-y,speed:car.speed}
  }
  const direct=climb(Math.PI/2)
  for(const diagonal of [climb(Math.PI/4),climb(Math.PI*3/4)]){
    assert.ok(diagonal.pitch>0&&diagonal.pitch<direct.pitch*.85)
    assert.ok(diagonal.bank>direct.bank&&diagonal.speed>direct.speed+.4)
    assert.ok(diagonal.gain>0&&diagonal.gain<direct.gain)
  }
})
