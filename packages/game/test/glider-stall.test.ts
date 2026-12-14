import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,neutral,promptFor,step,terrainRoadHeight} from '../src/index.js'
import {touchesCar} from '../src/collision.js'
import {ride} from '../src/movement.js'

test('a low glider stopped by a standing actor continues down to the runway',()=>{
  const s=createGame({mode:'training',seed:42,bots:false,difficulty:'normal',teamSize:1},
    ['pilot','blocker'].map((id,team)=>({id,name:id,team})))
  s.phase='playing'
  s.time=0
  const [pilot,blocker]=s.players
  const car=s.cars.find(c=>c.kind==='glider')!
  const floor=terrainRoadHeight(s,car.x,car.z)
  assert.ok(ride(s,pilot,car,0))
  Object.assign(car,{y:floor+1.7,speed:13,power:.5,airborne:true,climb:-.6})
  Object.assign(blocker,{x:car.x+2.8,y:floor,z:car.z,stance:'stand',motion:'ground',vx:0,vy:0,vz:0})
  assert.ok(!touchesCar(car,blocker))
  let stopped=false, ticks=0
  for(;ticks<90;ticks++){
    step(s,{pilot:neutral(),blocker:neutral()},1/30)
    if(!stopped&&car.airborne&&car.speed===0){
      stopped=true
      // The actor can step under the leading edge while the engine stalls.
      Object.assign(blocker,{x:car.x+.3,z:car.z,y:floor})
    }
    if(stopped&&!car.airborne)break
  }
  assert.ok(stopped,'the moving hull encountered the actor before landing')
  assert.ok(ticks<90,'the stationary hull must not hang in the air')
  assert.ok(!car.airborne)
  assert.equal(car.y,terrainRoadHeight(s,car.x,car.z))
  assert.ok(promptFor(s,pilot)!=='Land to exit')
})
