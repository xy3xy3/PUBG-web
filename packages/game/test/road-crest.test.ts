import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,ground,neutral,predict,previewMotion,step,type Car,type Input} from '../src/index.js'
import {ride} from '../src/movement.js'

const dt=1/30
function runAt(x:number,z:number,yaw:number){
  const s=createGame({mode:'training',seed:3,bots:false,difficulty:'normal',teamSize:1},
    [{id:'p',name:'Pilot',team:0}])
  const p=s.players[0]
  const c:Car={id:'motor',x,y:ground('training',x,z),z,yaw,speed:24,hp:375,kind:'sedan',fuel:75}
  s.cars=[c]
  s.players=[p]
  assert.ok(ride(s,p,c,0))
  function tick(moveZ=0){
    const i:Input={...neutral(),moveZ}
    const before=structuredClone(c)
    const replay=predict(s,structuredClone(p),i,dt)
    const preview=previewMotion(s,p,i,dt,c)
    assert.deepEqual(c,before)
    step(s,{p:i},dt)
    assert.deepEqual(c,preview.car)
    assert.deepEqual(c,replay)
  }
  return {s,c,tick}
}

test('a brief S input settles the small training berm through the crest and descent',()=>{
  function traverse(brakeTicks:number){
    // Approach the cycling berm from the clear side; stop sampling before
    // the solid divider on its far side.
    const {c,tick}=runAt(41,16,-Math.PI/2)
    let peak=0,rate=0
    for(let frame=0;frame<16;frame++){
      const before=c.pitch??0
      tick(frame<brakeTicks?-1:1)
      peak=Math.max(peak,c.pitch!)
      rate=Math.max(rate,Math.abs(c.pitch!-before))
      assert.ok(c.speed>0&&!c.flip&&c.hp===375)
    }
    assert.ok(c.x<30&&c.pitch!<-.1)
    return {peak,rate}
  }
  const unbraked=traverse(0),tap=traverse(3)
  assert.ok(tap.peak<unbraked.peak*.85&&tap.rate<unbraked.rate)
})

test('the brake window survives release but expires across the east rollers',()=>{
  const {c,tick}=runAt(96,26,0)
  tick(-1)
  for(let k=0;k<12;k++)tick(1)
  assert.ok(c.crestBrake&&c.pitch!>0)
  for(let k=0;k<24;k++)tick(1)
  assert.equal(c.crestBrake,undefined)
  assert.ok(c.z<0&&c.hp===375&&!c.flip)
})

test('a deliberate mid-tip cut unwinds either side gradually and leaves the engine off',()=>{
  for(const side of [-1,1]){
    const {c,tick}=runAt(96,26,0)
    Object.assign(c,{flip:side*1.47,tiltTime:.3,speed:0,engineOff:true,recovering:true})
    for(let k=0;k<45&&c.flip;k++){
      const angle=side*c.flip
      tick()
      assert.ok(side*c.flip>=0&&side*c.flip<angle&&angle-side*c.flip<.11)
    }
    assert.equal(c.flip,0)
    assert.equal(c.recovering,undefined)
    assert.equal(c.tiltTime,0)
    assert.ok(c.engineOff&&!c.speed&&c.hp===375)
  }
})

test('coasting before a tip, restarting, and cutting too late never give free recovery',()=>{
  for(const data of [
    {flip:-.6,engineOff:true},
    {flip:.7,engineOff:false,recovering:true},
    {flip:Math.PI/2,engineOff:true,recovering:true},
    {flip:-Math.PI,engineOff:true,recovering:true}
  ]){
    const {c,tick}=runAt(96,26,0)
    Object.assign(c,data,{speed:0})
    for(let k=0;k<30;k++)tick()
    assert.equal(c.flip,Math.sign(data.flip)*Math.PI)
    assert.equal(c.recovering,undefined)
  }
})

test('the actual ignition input starts early recovery, but only for the driver',()=>{
  const {s,c}=runAt(96,26,0)
  const driver=s.players[0]
  Object.assign(c,{flip:1.1,speed:0})
  const input:Input={...neutral(),actions:['engine']}
  const predicted=predict(s,structuredClone(driver),input,dt)
  step(s,{p:input},dt)
  assert.ok(c.engineOff&&c.recovering&&c.flip!>0&&c.flip!<1.1)
  assert.deepEqual(c,predicted)
  for(let n=0;n<30&&c.flip;n++)step(s,{p:neutral()},dt)
  assert.equal(c.flip,0)
  assert.equal(c.recovering,undefined)
  assert.equal(c.engineOff,true)

  const passenger=runAt(96,26,0)
  assert.ok(ride(passenger.s,passenger.s.players[0],passenger.c,1))
  Object.assign(passenger.c,{flip:1.1,speed:0})
  step(passenger.s,{p:input},dt)
  assert.equal(passenger.c.recovering,undefined)
  assert.equal(passenger.c.engineOff,undefined)
  assert.ok(passenger.c.flip!>1.1)
})
