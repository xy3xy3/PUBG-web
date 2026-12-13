import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,fleet,hasRoadTires,makeDelta,neutral,predict,previewMotion,
  promptFor,refuelTarget,step,terrainHeight,trunkCapacity,type Mode} from '../src/index.js'
import {obstructed} from '../src/collision.js'
import {flyGlider} from '../src/glider.js'
import {exitPoint,ride} from '../src/movement.js'

const dt=1/30
function scene(mode:Mode='training',seed=42){
  const s=createGame({mode,seed,bots:false,difficulty:'normal',teamSize:1},
    ['a','b'].map((id,team)=>({id,name:id,team})))
  s.phase='playing'
  s.time=0
  const craft=s.cars.filter(c=>c.kind==='glider')
  return {s,craft,c:craft[0],p:s.players[0],q:s.players[1]}
}

test('one practice glider, none in arenas, two clear island strips away from the flight path',()=>{
  assert.equal(scene().craft.length,1)
  for(const mode of ['ffa','tdm'] as const)assert.equal(scene(mode).craft.length,0)
  for(const seed of [1,2,3,12,42,2026,12013]){
    const {s,craft}=scene('br',seed)
    assert.equal(craft.length,2)
    const {start,yaw}=s.flight
    for(const c of craft){
      assert.ok(c.fuel!>=25&&c.fuel!<=85)
      assert.equal(hasRoadTires(c),false)
      assert.equal(trunkCapacity(c),0)
      for(let k=0;k<=44;k++){
        const x=c.x+Math.sin(c.yaw)*k,z=c.z
        assert.ok(Math.abs((x-start.x)*Math.cos(yaw)+(z-start.z)*Math.sin(yaw))>=52)
        assert.ok(c.y>2&&Math.abs(terrainHeight(s,x,z)-c.y)<.25)
        assert.ok(!obstructed(s,{...c,x,z}))
      }
    }
  }
})

test('pilot and pillion share takeoff, banking, approach and landing; preview, prediction and deltas agree',()=>{
  const {s,c,p,q}=scene()
  Object.assign(p,{x:c.x,y:c.y,z:c.z+1.85})
  const boarding={...neutral(),actions:['interact' as const]}
  const local=structuredClone(p),boarded=predict(s,local,boarding,dt)
  step(s,{a:boarding},dt)
  assert.equal(p.car,c.id)
  assert.deepEqual(c,boarded)
  assert.ok(!ride(s,q,c,0)&&!ride(s,q,c,2)&&ride(s,q,c,1))
  assert.ok(p.x>q.x)
  const before=structuredClone(s),fuel=c.fuel!
  p.bag.gasCan=1
  assert.equal(refuelTarget(s,p),c)
  for(let k=0;k<108;k++){
    const i={...neutral(),sprint:k<30,walk:k>=60&&k<78,brake:k>=78,moveX:k>=54&&k<60?1:0,
      moveZ:k<30?0:k<54?-1:k<60?0:1}
    const old={...c},predicted=predict(s,local,i,dt),frame=previewMotion(s,p,i,dt,c)
    assert.deepEqual(c,old)
    step(s,{a:i,b:{...neutral(),sprint:true,moveX:-1}},dt)
    assert.deepEqual(c,predicted)
    assert.deepEqual(c,frame.car)
    assert.equal(q.vy,c.climb)
    if(k===29)assert.ok(c.speed>8&&!c.airborne)
    if(k===59){
      assert.ok(c.airborne&&c.roll!<-.1&&c.y>5&&c.yaw>Math.PI/2)
      assert.equal(promptFor(s,p),'Land to exit')
      assert.equal(exitPoint(s,p,c),undefined)
      assert.equal(refuelTarget(s,p),undefined)
    }
  }
  assert.ok(c.fuel!<fuel&&!c.airborne&&c.speed===0&&c.power===0)
  assert.equal(c.y,terrainHeight(s,c.x,c.z))
  const after=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.deepEqual(after.cars,JSON.parse(JSON.stringify(s.cars)))
  step(s,{a:boarding,b:boarding},dt)
  assert.equal(p.car,'')
  assert.equal(q.car,'')
})

test('power is bounded; empty, unattended or boundary-blocked craft descend instead of hovering',()=>{
  for(const reason of ['empty','unattended','blocked']){
    const {s,c}=scene()
    Object.assign(c,{y:c.y+4,power:1,speed:reason==='blocked'?0:14,airborne:true,climb:1})
    if(reason==='empty')c.fuel=0
    for(let n=0;n<150;n++){
      flyGlider(s,c,reason==='unattended'?undefined:{...neutral(),sprint:true,moveZ:-1},dt)
      assert.ok(c.speed<=fleet.glider.max&&c.power!<=1)
      if(!c.airborne)break
    }
    assert.ok(!c.airborne&&c.power===0)
    assert.equal(c.y,terrainHeight(s,c.x,c.z))
  }
})
