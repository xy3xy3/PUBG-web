import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground} from '@rift/game'
import {monsoonAmbience,monsoonShelter,monsoonWater} from '../src/monsoonAudio.js'

const sample=monsoonAmbience
const clear={active:true,cover:false,water:{near:0,open:0},y:4,rain:0,immersed:false,insideVehicle:false}

test('Monsoon: a high bluff never plays loud beach ambience; streams and beaches have separate layers',()=>{
  const pond={near:1,open:0},openSea={near:1,open:1}
  assert.equal(sample(clear).surf,0)
  assert.equal(sample({...clear,water:pond}).surf,0)
  assert.ok(sample({...clear,water:pond}).stream>0)
  assert.ok(sample({...clear,water:openSea}).surf>0)
  assert.equal(sample({...clear,water:openSea,y:21}).surf,0)
  assert.equal(monsoonWater(120,-109).near,0)
  assert.ok(monsoonWater(359,43).near>0)
})
test('Monsoon: a roof or vehicle muffles rain without adding louder fake footfall-like cues',()=>{
  const outside=sample({...clear,rain:1}),inside=sample({...clear,rain:1,cover:true})
  const vehicle=sample({...clear,rain:1,insideVehicle:true})
  assert.ok(outside.rain>inside.rain&&outside.rain>vehicle.rain)
  assert.ok(outside.rainCutoff>vehicle.rainCutoff&&vehicle.rainCutoff>inside.rainCutoff)
  assert.equal(inside.chirps,0)
  assert.ok(outside.chirps<sample(clear).chirps)
  const underwater=sample({...clear,immersed:true})
  assert.equal(underwater.chirps+underwater.forest+underwater.rain,0)
  assert.ok(underwater.surf>0)
  for(const variant of [sample({...clear,active:false,water:{near:1,open:1}}),sample({...clear,active:false,rain:1})])
    assert.equal(variant.forest+variant.stream+variant.surf+variant.rain+variant.chirps,0)
})
test('Monsoon: shelter respects the volume over the listener, including named and unnamed locations',()=>{
  const mode='sanhok'
  const s=createGame({mode:'br',brMap:mode,bots:false,difficulty:'normal',teamSize:1,seed:8},[])
  const homes=architecture(mode)
  assert.ok(homes.some(b=>b.x>275&&b.z>75))
  for(const b of [homes[0],homes.find(b=>b.x>275&&b.z>75)!]){
    assert.ok(monsoonShelter(s,{x:b.x,y:b.y+1.6,z:b.z}))
    assert.equal(monsoonShelter(s,{x:b.x,y:b.y+b.h*b.levels+1.5,z:b.z}),false)
  }
  assert.equal(monsoonShelter(s,{x:0,z:0,y:ground(mode,0,0)+1.6}),false)
})
