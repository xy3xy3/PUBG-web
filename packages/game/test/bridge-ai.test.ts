import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, step } from '../src/simulation.js'
import { inletBridge as bridge, roadHeight, sanhokBridges } from '../src/world.js'
import type { BrMap, Player } from '../src/types.js'

function place(p:Player,x:number,z:number,map:BrMap='br') {
  Object.assign(p,{x,z,y:roadHeight(map,x,z),motion:'ground'})
}

function squad(brMap:BrMap='br') {
  const state=createGame({mode:'br',brMap,teamSize:2,bots:false,seed:37,difficulty:'normal'},[
    {id:'lead',team:0,name:'Lead'},{id:'bot',team:0,name:'Partner'},{id:'other',team:1,name:'Distant'}
  ])
  state.time=0
  state.phase='playing'
  state.loot=[]
  const [lead,bot,rival]=state.players
  if(brMap==='sanhok')place(rival,249,182,brMap)
  else place(rival,-245,0)
  bot.bot=true
  return {state,lead,bot}
}

test('Skeld bots regroup over the inlet in both directions, including blocked approaches',t=>{
  let seed=22
  t.mock.method(Math,'random',()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const {x,y,z,length,width}=bridge
  for (const dir of [-1,1]) for (const offset of [0,10,-10,16,-16]) for (const parked of [false,true]) {
    const {state,lead,bot}=squad()
    const scenario='direction='+dir+' offset='+offset+' parked='+parked
    place(lead,x+dir*(length/2+26),z+offset)
    place(bot,x-dir*(length/2+22),z+offset)
    const entry=x-dir*(length/2+1)
    if (parked) state.cars.push({...state.cars[0],id:'parked',x:entry,y,z,yaw:0})
    let deckSteps=0
    // Include both approaches and a detour around the parked rover.
    const limit=30*((length+48)/6+6)
    for (let n=0;n<limit && Math.hypot(bot.x-lead.x,bot.z-lead.z)>9;n++) {
      step(state,{},1/30)
      assert.notEqual(bot.motion,'swim',scenario)
      if (parked && Math.abs(bot.x-entry)<1) assert(Math.abs(bot.z-z)>2.1,scenario)
      if (Math.abs(bot.x-x)<length/2-3) {
        assert(Math.abs(bot.z-z)<width/2 && Math.abs(bot.y-y)<.02,scenario)
        deckSteps++
      }
    }
    assert(deckSteps>200,'incomplete deck traversal: '+scenario)
    assert(Math.hypot(bot.x-lead.x,bot.z-lead.z)<=9,'failed to regroup: '+scenario)
  }
})

test('a bot already on the same bank does not detour to the bridge',()=>{
  const {state,lead,bot}=squad()
  const {x,z,length}=bridge
  place(lead,x-length/2-8,z)
  place(bot,x-length/2-52,z)
  for(let n=0;n<240;n++){
    step(state,{},1/30)
    assert(bot.x<x-length/2)
    if (Math.hypot(bot.x-lead.x,bot.z-lead.z)<9) return
  }
  assert.fail('failed to regroup on the west bank')
})

test('Monsoon squad members approach all four river crossings from either bank',t=>{
  let seed=51
  t.mock.method(Math,'random',()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(const {x,z,y,length,width,axis} of sanhokBridges)for(const dir of [-1,1]){
    const {state,lead,bot}=squad('sanhok')
    const offset=dir*(length/2+17)
    place(lead,x+(axis==='x'?offset:-9),z+(axis==='x'?-9:offset),'sanhok')
    place(bot,x+(axis==='x'?-offset:-9),z+(axis==='x'?-9:-offset),'sanhok')
    let crossed=false
    for(let n=0;n<30*25&&Math.hypot(bot.x-lead.x,bot.z-lead.z)>9;n++){
      step(state,{},1/30)
      assert.notEqual(bot.motion,'swim')
      const dx=Math.abs(bot.x-x),dz=Math.abs(bot.z-z)
      if((axis==='x'?dx:dz)<1){
        assert((axis==='x'?dz:dx)<width/2&&Math.abs(bot.y-y)<.02)
        crossed=true
      }
    }
    assert(crossed&&Math.hypot(bot.x-lead.x,bot.z-lead.z)<=9,'crossing '+x+','+z+' dir '+dir)
  }
})
