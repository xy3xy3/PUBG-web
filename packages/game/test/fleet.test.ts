import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame, neutral, step, predict, promptFor, vehicleSpec, vehicleTypes,
  makeDelta, applyDelta, fleet, hasRoadTires, type VehicleType} from '../src/index.js'
import {obstructed} from '../src/collision.js'
import {ride} from '../src/movement.js'

const dt=1/30
const game=(mode:'training'|'br'='training')=>createGame(
  {mode,seed:3,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
// Seats, normal and boosted road speed (km/h).
const expected={rover:[4,95,107],coupe:[2,120,150],sedan:[4,105,130],buggy:[2,90,110],motorcycle:[2,115,141]}

test('every class spawns clear of scenery in the range and island; old snapshots are Jeeps',()=>{
  assert.equal(vehicleSpec({}),fleet.rover)
  for(const mode of ['training','br'] as const){
    const s=game(mode)
    assert.deepEqual(new Set(s.cars.filter(hasRoadTires).map(c=>c.kind)),new Set(vehicleTypes))
    for(const c of s.cars){
      assert.equal(c.hp,vehicleSpec(c).hp)
      assert.equal(obstructed(s,c),false,c.id)
    }
  }
})

test('boarding, cycling, direct seat selection and full cars honor actual capacity',()=>{
  for(const kind of vehicleTypes){
    const s=game(),p=s.players[0],c=s.cars.find(v=>v.kind===kind)!
    const [seats]=expected[kind]
    Object.assign(p,{x:c.x+1.85,y:c.y,z:c.z})
    const visitor={...structuredClone(p),id:'visitor'}
    assert.equal(promptFor(s,p),'Enter vehicle: '+fleet[kind].name+' (0/'+seats+')')
    step(s,{p:{...neutral(),actions:['interact']}},dt)
    assert.equal(p.car,c.id)
    assert.equal(promptFor(s,p),'Exit vehicle')
    for(let i=1;i<seats;i++){
      step(s,{p:{...neutral(),actions:['seat']}},dt)
      assert.equal(p.seat,i)
    }
    step(s,{p:{...neutral(),actions:['seat']}},dt)
    assert.equal(p.seat,seats-1,'all other seats were just vacated')
    for(let i=0;i<30;i++)step(s,{p:neutral()},dt)
    assert.equal(p.seat,seats-1,'a blocked cycle is not queued')
    step(s,{p:{...neutral(),actions:['seat']}},dt)
    assert.equal(p.seat,0)
    for(const seatRequest of [-1,1.25,seats,3,4]){
      if(seatRequest===3&&seats===4)continue
      assert.equal(ride(s,p,c,seatRequest),false)
      step(s,{p:{...neutral(),seatRequest}},dt)
      assert.equal(p.seat,0)
    }
    for(let i=1;i<seats;i++){
      const passenger={...structuredClone(visitor),id:'guest'+i}
      s.players.push(passenger)
      assert.ok(ride(s,passenger,c,i))
    }
    s.players.push(visitor)
    assert.ok(!promptFor(s,visitor)?.startsWith('Enter vehicle'))
    step(s,{visitor:{...neutral(),actions:['interact']}},dt)
    assert.equal(visitor.car,'')
    step(s,{p:{...neutral(),actions:['interact']}},dt)
    assert.equal(p.car,'')
    assert.equal(promptFor(s,visitor),'Enter vehicle: '+fleet[kind].name+' ('+(seats-1)+'/'+seats+')')
  }
})

test('from rest, each road motor vehicle reaches both speed limits on the bridge approach and replicates its state',()=>{
  for(const kind of [...vehicleTypes,'motorcycle'] as const)for(const sprint of [false,true]){
    const s=createGame({mode:'br',teamSize:1,bots:false,seed:3,difficulty:'normal'},[
      {id:'p',name:'Pilot',team:0},{id:'v',name:'Rival',team:1}
    ])
    s.phase='playing'
    s.time=0
    const p=s.players[0],c=s.cars.find(v=>v.kind===kind)!
    Object.assign(c,{x:20,z:168,y:8,yaw:Math.PI/2})
    assert.ok(ride(s,p,c,0))
    const input={...neutral(),moveZ:1,sprint,yaw:c.yaw}
    const snapshot=structuredClone(s),local=structuredClone(p)
    const cap=expected[kind][sprint?2:1]/3.6
    assert.equal(sprint?fleet[kind].max:fleet[kind].cruise,cap)
    // Measure the entire run on the same level road, including the last 10%.
    let sixty=0,near=0,elapsed=0
    for(let i=1;i<=300&&c.speed<cap;i++){
      const predicted=predict(s,local,input,dt)
      step(s,{p:input},dt)
      assert.deepEqual(c,predicted)
      elapsed=i*dt
      if(!sixty&&c.speed>=60/3.6)sixty=elapsed
      if(!near&&c.speed>=.9*cap)near=elapsed
    }
    assert.equal(c.speed,cap,kind)
    assert.ok(sixty>=(sprint?1.4:2.2)&&sixty<=(sprint?2.4:3.8),kind+' launch')
    assert.ok(near-sixty>=1.7&&near>=4.5,kind+' midrange')
    assert.ok(elapsed-near>=1.5&&elapsed-near<=3,kind+' approach')
    for(let i=0;i<3;i++){
      step(s,{p:input},dt)
      assert.equal(c.speed,cap,kind)
    }
    if(sprint){
      step(s,{p:{...input,sprint:false}},dt)
      assert.ok(c.speed<cap&&c.speed>fleet[kind].cruise,kind+' should ease off boost')
    }
    assert.equal(c.hp,fleet[kind].hp)
    const decoded=applyDelta(snapshot,JSON.parse(JSON.stringify(makeDelta(snapshot,s))))
    assert.deepEqual(decoded.cars,JSON.parse(JSON.stringify(s.cars)))
  }
})

function launch(kind:VehicleType,x:number){
  const s=game(),p=s.players[0],c=s.cars.find(v=>v.kind===kind)!
  Object.assign(c,{x,z:24.5})
  assert.equal(obstructed(s,c),false)
  assert.ok(ride(s,p,c,0))
  step(s,{p:{...neutral(),moveZ:1,sprint:true}},dt)
  return c.speed
}

test('a soft shoulder reduces coupe and sedan acceleration, not buggy or Jeep drive',()=>{
  for(const kind of vehicleTypes){
    const road=launch(kind,-9),verge=launch(kind,-13.5),field=launch(kind,-23)
    if(kind==='rover'||kind==='buggy')assert.equal(road,field)
    else assert.ok(road>verge&&verge>field&&field>0)
  }
})
