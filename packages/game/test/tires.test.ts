import assert from 'node:assert/strict'
import test from 'node:test'
import {Ray} from 'three'
import {applyDelta,carPoint,createGame,hubs,hubHeight,makeDelta,neutral,newTires,predict,step,tireMax,tireScale,type Car,type State} from '../src/index.js'
import {hurtTire,vehicleContact} from '../src/tires.js'
import {hasRoadTires} from '../src/vehicles.js'
import {ride} from '../src/movement.js'
import {ordnance} from '../src/combat.js'

const dt=1/30
function setup(){
  const s=createGame({mode:'training',seed:21,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'One',team:0}])
  const c=s.cars[0],p=s.players[0]
  return {s,c,p}
}
function crossing(s:State,c:Car,i:number){
  const {x,z}=hubs[i],up=hubHeight(s,c,i)
  const from=carPoint(c,Math.sign(x)*2.3,up,-z)
  const to=carPoint(c,0,up,-z)
  return new Ray(from,to.sub(from).normalize())
}
function apply(s:State,ray:Ray){
  const {x,y,z}=ray.origin,v=ray.direction
  s.projectiles.push({x,y,z,kind:'pulse',time:1,owner:'p',vx:v.x*90,vy:v.y*90,vz:v.z*90})
  ordnance(s,dt)
  assert.equal(s.projectiles.length,0)
}

test('independent tire volumes follow yaw, suspension, steering and rollover on every body',()=>{
  const {s}=setup()
  const road=s.cars.filter(hasRoadTires)
  assert.deepEqual(road.map(tireMax),[104,80,80,86])
  for(const c of road){
    assert.deepEqual(c.tires,newTires(c))
    for(const flip of [0,Math.PI]){
      Object.assign(c,{yaw:1.1,pitch:.17,roll:-.2,steer:.46,flip})
      for(let i=0;i<4;i++){
        const ray=crossing(s,c,i)
        assert.equal(vehicleContact(s,c,ray,3)?.tire,i)
        assert.equal(vehicleContact(s,c,ray,.5),undefined)
      }
      const from=carPoint(c,2,.4,0),throughDoor=new Ray(from,carPoint(c,0,.4,0).sub(from).normalize())
      assert.equal(vehicleContact(s,c,throughDoor,3)?.tire,-1)
      const start=carPoint(c,-.85,.43,3)
      const throughBody=new Ray(start,carPoint(c,-.85,.43,0).sub(start).normalize())
      assert.equal(vehicleContact(s,c,throughBody,4)?.tire,-1)
    }
  }
})

test('a contact damages one wheel or the hull, never both; previous snapshots stay immutable',()=>{
  const {s,c}=setup()
  const hp=c.hp,tires=c.tires,before=structuredClone(s)
  for(let i=0;i<4;i++){
    const previous=c.tires!
    apply(s,crossing(s,c,i))
    assert.equal(c.hp,hp)
    assert.ok(c.tires![i]<previous[i])
    assert.deepEqual(c.tires!.filter((_,n)=>n!==i),previous.filter((_,n)=>n!==i))
  }
  assert.deepEqual(tires,newTires(c))
  for(let j=0;j<3;j++)apply(s,crossing(s,c,1))
  assert.equal(c.tires![1],0)
  assert.ok(tireScale(c,1)<1&&hubHeight(s,c,1)<hubHeight(s,c,0))
  assert.equal(c.hp,hp)
  const worn=[...c.tires!]
  const from=carPoint(c,2,.4,0)
  apply(s,new Ray(from,carPoint(c,0,.4,0).sub(from).normalize()))
  assert.ok(c.hp<hp)
  assert.deepEqual(c.tires,worn)
  assert.deepEqual(applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s)))).cars,s.cars)
})

test('a flat pulls toward its side, symmetric losses slow without steering, prediction is pure',()=>{
  function run(...flat:number[]){
    const {s,p,c}=setup()
    assert.ok(ride(s,p,c,0))
    for(const i of flat)hurtTire(c,i,tireMax(c))
    const cmd={...neutral(),moveZ:1}
    for(let k=0;k<35;k++){
      const snapshot=structuredClone(c)
      const predicted=predict(s,structuredClone(p),cmd,dt)
      assert.deepEqual(c,snapshot)
      step(s,{p:cmd},dt)
      assert.deepEqual(c,predicted)
    }
    return c
  }
  const intact=run(),left=run(0),right=run(1),rear=run(2),both=run(0,1),all=run(0,1,2,3)
  assert.equal(intact.yaw,0)
  assert.ok(left.yaw<rear.yaw&&rear.yaw<0&&right.yaw>0)
  assert.ok(Math.abs(left.yaw+right.yaw)<1e-7)
  assert.equal(both.yaw,0)
  assert.ok(intact.speed>left.speed&&left.speed>both.speed&&both.speed>all.speed)
})
