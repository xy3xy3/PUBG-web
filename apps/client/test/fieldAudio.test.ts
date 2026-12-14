import test from 'node:test'
import assert from 'node:assert/strict'
import {architecture,createGame,ground,inletBridge,sanhokBridges} from '@rift/game'
import {fakePinCues,footMaterial,hitCues,reloadCues,stepCues,toolDrawCues} from '../src/fieldAudio.js'

function island(){
  return createGame({mode:'br',seed:321,difficulty:'normal',bots:false,teamSize:1},[{id:'p',team:0,name:'Pilot'}])
}

test('audio classifies the actual foot elevation and distinct indoor, road, natural and water surfaces',()=>{
  const s=island(),p=s.players[0],b=inletBridge
  const at=(x:number,z:number,y=ground('br',x,z))=>footMaterial(s,{...p,x,y,z,motion:'ground'})
  assert.equal(at(85,0),'concrete')
  assert.equal(at(60,90),'grass')
  assert.equal(at(b.x,b.z,b.y),'metal')
  assert.notEqual(at(b.x,b.z,b.y-5),'metal')
  for(const [type,material] of [['warehouse','concrete'],['cottage','wood'],['townhouse','wood']] as const){
    const home=architecture('br').find(v=>v.home===type)!
    assert.equal(at(home.x,home.z,home.y),material)
  }
  assert.equal(footMaterial(s,{...p,motion:'swim'}),'water')
  assert.equal(new Set(Object.values(stepCues).map(v=>JSON.stringify(v))).size,6)
})

test('Monsoon footsteps follow the selected decks and not the old island crossing',()=>{
  const s=createGame({mode:'br',brMap:'sanhok',seed:321,difficulty:'normal',bots:false,teamSize:1},
    [{id:'p',team:0,name:'Pilot'}])
  const at=(x:number,z:number,y:number)=>footMaterial(s,{...s.players[0],x,z,y,motion:'ground'})
  for(const b of sanhokBridges){
    assert.equal(at(b.x,b.z,b.y),'metal')
    assert.notEqual(at(b.x,b.z,b.y-3),'metal')
  }
  assert.notEqual(at(inletBridge.x,inletBridge.z,inletBridge.y),'metal')
})

test('short, bounded Foley profiles distinguish families, armor, unarmed pin reset and item draw',()=>{
  const families=['bolt','pulse','surge','storm','scatter']
  assert.equal(new Set(families.map(item=>JSON.stringify(reloadCues(item)))).size,5)
  assert.equal(new Set(families.map(item=>JSON.stringify(hitCues({item,zone:'chest'})))).size,5)
  assert.notDeepEqual(hitCues({item:'pulse',zone:'chest'}),hitCues({item:'forge',zone:'chest'}))
  assert.notDeepEqual(hitCues({item:'surge',zone:'chest',surface:'armor'}),hitCues({item:'bolt',zone:'chest',surface:'armor'}))
  assert.notDeepEqual(hitCues({item:'surge',zone:'head'}),hitCues({item:'surge',zone:'chest'}))
  assert.notDeepEqual(fakePinCues,toolDrawCues)
  for(const cues of [...Object.values(stepCues),fakePinCues,toolDrawCues,...families.map(reloadCues)]){
    assert.ok(cues.length<=3)
    for(const cue of cues)assert.ok(cue.gain>0&&cue.gain<=1&&cue.seconds>0&&cue.at+cue.seconds<=.5)
  }
})
