import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defaultKit,maxZoom} from '@rift/game'
import {Controls,preferences} from '../src/controls.js'
import {turnPreview} from '../src/mouseCalibration.js'

test('the same physical sweep previews all three live yaw gains without changing preferences',()=>{
  const p=preferences()
  p.invertX=true
  Object.assign(p.values,{general:119,vertical:151,ads:72,shoulder:82,zoom6:42,zoom3:97})
  const state=createGame({mode:'training',seed:3,bots:false,difficulty:'normal',teamSize:1},
    [{id:'p',name:'Test',team:0,kit:{...defaultKit(),primary:'pulse.scope'}}])
  const player=state.players[0]
  assert.equal(player.zoom,6)
  const before=structuredClone(p)
  for(const lens of [{zoom:maxZoom(),player:undefined},{zoom:1.6,player:undefined},{zoom:3,player}]){
    const result=turnPreview(p,'general',lens,-3000,3000)
    assert.equal(result.valid,true)
    assert.equal(result.limit,null)
    for(const row of result.rows){
      const live=new Controls(p)
      live.player=()=>lens.player
      if(row.key!=='general')live.active.add(row.key)
      for(const dx of [-700,-1000,-1300])live.look(dx,130,lens.zoom)
      assert.ok(Math.abs(live.yaw*180/Math.PI-row.angle)<1e-9)
      assert.ok(Math.abs(row.angle*row.units/3000-360)<.15)
      assert.ok(Math.abs(row.angle*result.next/p.values.general-row.after)<1e-8)
    }
    assert.ok(Math.abs(result.rows[0].after-360)<2)
  }
  assert.deepEqual(p,before)
})

test('a single secondary adjustment leaves the other two modes unchanged',()=>{
  const p=preferences()
  for(const mode of ['shoulder','ads'] as const){
    const result=turnPreview(p,mode,{zoom:1.6},4000,4010)
    assert.equal(result.valid,true)
    assert.equal(result.limit,null)
    for(const row of result.rows){
      if(row.key===mode)assert.ok(Math.abs(row.after-360)<3)
      else assert.equal(row.after,row.angle)
    }
  }
})

test('calibration rejects reversals and empty sweeps and reports impossible slider targets',()=>{
  const p=preferences(),lens={zoom:maxZoom()}
  for(const [net,path] of [[0,0],[0,500],[42,180],[NaN,2],[4,Infinity]]){
    const result=turnPreview(p,'general',lens,net,path)
    assert.equal(result.valid,false)
    assert.equal(result.current,result.next)
  }
  assert.equal(turnPreview(p,'general',lens,80,80).limit,'longer')
  assert.equal(turnPreview(p,'ads',{zoom:8},3000,3000).limit,'longer')
  assert.equal(turnPreview(p,'shoulder',lens,100000,100000).limit,'shorter')
})
