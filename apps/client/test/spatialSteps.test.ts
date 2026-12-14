import test from 'node:test'
import assert from 'node:assert/strict'
import {architecture,createGame,ground,world} from '@rift/game'
import {footMaterial,stepCues} from '../src/fieldAudio.js'
import {stepLayer,stepTransmission} from '../src/spatialSteps.js'
import {Sound} from '../src/audio.js'

function training(){
  const s=createGame({mode:'training',seed:43,difficulty:'normal',bots:false,teamSize:1},
    [{id:'a',team:0,name:'A'},{id:'b',team:0,name:'B'}])
  const b=architecture('training').find(site=>site.levels===3)!
  const at=(x:number,y:number,z:number)=>({...s.players[0],x,y,z,motion:'ground' as const})
  const inside=at(b.x,b.y,b.z+1)
  const outside=at(b.x,b.y,b.z+b.d/2+1)
  return {s,b,at,inside,outside}
}

test('the same wooden steps sound through a shut door, an open door and a thin floor',()=>{
  const {s,b,inside,outside}=training()
  const upstairs={...inside,y:b.y+b.h}
  assert.equal(footMaterial(s,inside),'wood')
  assert.equal(footMaterial(s,upstairs),'wood')
  assert.equal(stepLayer(s,outside,inside),'wall')
  s.doors[b.parts.find(o=>o.kind==='door')!.id]=true
  assert.equal(stepLayer(s,outside,inside),'clear')
  // Within 2 m of the listener's ear and less than 30 cm from the sole.
  assert.equal(stepLayer(s,inside,upstairs),'above')
  assert.equal(stepLayer(s,upstairs,inside),'below')
  assert.equal(stepLayer(s,inside,{...upstairs,y:b.y+2*b.h}),'above')
  assert.equal(stepLayer(s,inside,{...upstairs,x:b.x+1}),'above')
})

test('treads are supported contacts, not small changes in altitude or signals through walls',()=>{
  const {s,b,inside,outside,at}=training()
  const treads=b.parts.filter(o=>o.kind==='step').slice(0,14)
  assert.equal(treads.length,14)
  for(const part of treads){
    const source=at(part.x,part.y+part.h,part.z)
    assert.equal(footMaterial(s,source),'wood')
    assert.equal(stepLayer(s,inside,source),'stairs')
  }
  const mid=treads[5],source=at(mid.x,mid.y+mid.h,mid.z)
  assert.equal(stepLayer(s,outside,source),'wall')
  assert.notEqual(stepLayer(s,inside,{...source,y:source.y+.75}),'stairs')
  const track=(z:number)=>at(96,ground('training',96,z),z)
  assert.ok(track(-21).y-track(-39).y>2)
  assert.ok(['clear','wall'].includes(stepLayer(s,track(-39),track(-21))))
})

test('North Array separates the upper crossing from the pedestrian underpass',()=>{
  const s=createGame({mode:'br',seed:3,difficulty:'normal',bots:false,teamSize:1},
    [{id:'p',name:'Player',team:0}])
  const deck=world('br').boxes.find(b=>b.kind==='gantry')!
  const low={...s.players[0],motion:'ground' as const,x:deck.x,z:deck.z,y:ground('br',deck.x,deck.z)}
  const top={...low,y:deck.y+deck.h}
  assert.equal(stepLayer(s,low,top),'above')
  assert.equal(stepLayer(s,top,low),'below')
  assert.equal(stepLayer(s,low,{...low,z:deck.z+3}),'clear')
})

test('transmission attenuates without increasing the material envelope or adding full steps',()=>{
  const {clear,wall,above,below,stairs}=stepTransmission
  assert.deepEqual(clear,{gain:1,cutoff:0})
  assert.ok(stairs.cutoff>wall.cutoff&&wall.cutoff>above.cutoff&&above.cutoff>below.cutoff)
  assert.ok(stairs.resonance&&stairs.resonance.at>.04)
  assert.ok(above.resonance&&above.resonance.hz<150)
  for(const path of Object.values(stepTransmission)){
    for(const cues of Object.values(stepCues)){
      const original=cues.reduce((total,cue)=>total+cue.gain,0)
      assert.ok(original*path.gain+(path.resonance?.gain??0)<=original)
    }
    if(path.resonance)assert.ok(path.resonance.at+path.resonance.seconds<.24)
  }
})

test('muted and unsupported previews do not count silent playback as success',async()=>{
  const {s,inside,outside}=training()
  const sound=new Sound()
  await assert.rejects(sound.previewFootsteps(s,inside,outside,0),/muted/)
  await assert.rejects(sound.previewFootsteps(s,inside,outside,1),/Web Audio unavailable/)
  sound.stop()
})
