import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,type Car} from '@rift/game'
import {vehicleMix} from '../src/vehicleAudio.js'

const state=createGame({mode:'br',seed:321,difficulty:'normal',bots:false,teamSize:1},[{id:'a',name:'Pilot',team:0}])
const listener={...state.players[0],x:0,y:0,z:0,car:'',motion:'ground' as const}
const base:Car={id:'sedan',kind:'sedan',x:10,y:0,z:0,yaw:0,speed:16,hp:375}
const hear=(...cars:Car[])=>vehicleMix({...state,cars},listener,0).outside
const at=(x:number,engineOff=false)=>hear({...base,x,engineOff})

test('ignition cut removes only the engine; speed and road contact still drive the rolling layer',()=>{
  const on=at(10),off=at(10,true)
  assert.ok(on.engine>0&&off.engine===0&&off.rolling>0)
  assert.equal(on.rolling,off.rolling)
  assert.equal(on.cutoff,off.cutoff)
  assert.deepEqual(hear({...base,fuel:0}),off)
  assert.deepEqual(hear({...base,speed:-16,engineOff:true}),off)
  const slow=hear({...base,speed:2,engineOff:true})
  assert.ok(slow.rolling>0&&slow.rolling<off.rolling&&slow.cutoff<off.cutoff)
  const parked=hear({...base,speed:0})
  assert.equal(parked.rolling+parked.engine,0)
})

test('the short road sound fades past 50 game metres, separately from the longer running motor',()=>{
  assert.ok(at(10,true).rolling>at(42,true).rolling)
  assert.ok(at(42,true).rolling>at(50,true).rolling&&at(50,true).rolling>.01)
  assert.ok(at(50,true).rolling>at(59,true).rolling&&at(59,true).rolling>0)
  assert.equal(at(65,true).rolling,0)
  assert.ok(at(65).engine>at(200).engine&&at(200).engine>0)
  assert.equal(at(250).engine,0)
  assert.equal(at(100,true).engine,0)
})

test('the focused rider hears their own wheels centred, not a distant driver’s motor direction',()=>{
  const coast={...base,x:1,engineOff:true},passing={...base,x:-82,id:'passing'}
  const s={...state,cars:[coast,passing]}
  const rider={...listener,car:coast.id,motion:'drive' as const}
  const {cabin,outside}=vehicleMix(s,rider,0)
  assert.ok(cabin.rolling>0&&cabin.engine===0&&cabin.roadPan===0)
  assert.ok(outside.engine>0&&outside.rolling===0&&outside.enginePan<0)
  const other=vehicleMix(s,listener,0).outside
  assert.ok(other.enginePan<0&&other.roadPan>0)
  const turn=vehicleMix(s,listener,Math.PI).outside
  assert.ok(turn.enginePan>0&&turn.roadPan<0)
  const stopped=vehicleMix({...s,cars:[{...coast,engineOff:false,speed:0}]},rider,0).cabin
  assert.ok(stopped.engine>0&&stopped.rolling===0)
})

test('tire timbre follows the source surface and damage; other vehicles keep their own profiles',()=>{
  const sample=(car:Car)=>vehicleMix({...state,cars:[car]},{...listener,car:car.id,motion:'drive'},0).cabin
  const road=sample({...base,x:85,z:0}),field=sample({...base,x:60,z:90})
  assert.ok(field.cutoff>road.cutoff)
  assert.ok(sample({...base,x:85,z:0,tires:[80,80,0,80]}).cutoff>road.cutoff)
  for(const kind of ['glider','boat'] as const){
    const v=sample({...base,kind})
    assert.ok(v.rolling===0&&v.engine>0)
  }
  for(const kind of ['bike','motorcycle'] as const){
    const v=sample({...base,kind})
    assert.ok(v.rolling>0)
    assert.equal(v.engine>0,kind==='motorcycle')
  }
  for(const car of [{...base,kind:'raft' as const},{...base,flooded:true}]){
    const voice=sample(car)
    assert.equal(voice.engine+voice.rolling,0)
  }
  const wreck=sample({...base,flip:1})
  assert.ok(wreck.engine===0&&wreck.rolling>0&&wreck.cutoff<road.cutoff)
})
