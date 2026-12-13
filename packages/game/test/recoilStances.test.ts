import test from 'node:test'
import assert from 'node:assert/strict'
import {guns,weapon} from '../src/index.js'
import {response} from '../src/balance.js'

type Position='drive'|'stand'|'crouch'|'prone'
function pattern(id:string,position:Position){
  const w=weapon(id,[])
  const pose={aim:'ads' as const,stance:position==='drive'?'stand' as const:position,
    motion:position==='drive'?'drive' as const:'ground' as const,vx:0,vz:0}
  return Array.from({length:20},(_,chain)=>response(w,{...pose,chain}))
}
function mean(id:string,position:Position){
  return pattern(id,position).reduce((sum,r)=>sum+r.kick,0)/20
}
test('each ranged game weapon has the same ordered recoil positions for a fixed 20-round comparison',()=>{
  for(const [id,g] of Object.entries(guns)){
    if(!g.mag||g.category==='Utility')continue
    const [drive,stand,crouch,prone]=(['drive','stand','crouch','prone'] as const).map(p=>mean(id,p))
    assert.ok(drive>stand&&stand>crouch&&crouch>prone,id)
    const lateral=(p:Position)=>pattern(id,p).reduce((n,r)=>n+Math.abs(r.side),0)
    assert.ok(lateral('drive')>lateral('stand')&&lateral('stand')>lateral('crouch')&&lateral('crouch')>lateral('prone'),id)
  }
})
test('SMGs, assault rifles and LMGs retain distinct standing response and support gains',()=>{
  const families=Object.entries(guns).filter(([,g])=>g.mag&&['Assault','SMG','LMG'].includes(g.category))
  const base=(family:string)=>{
    const models=families.filter(([,g])=>g.category===family)
    return models.reduce((sum,[id])=>sum+mean(id,'stand'),0)/models.length
  }
  assert.ok(base('LMG')>base('Assault')&&base('Assault')>base('SMG'))
  for(const mg of ['storm','atlas'])for(const ar of ['pulse','echo','forge']){
    assert.ok(mean(mg,'crouch')/mean(mg,'stand')<mean(ar,'crouch')/mean(ar,'stand'))
    assert.ok(mean(mg,'prone')/mean(mg,'stand')<mean(ar,'prone')/mean(ar,'stand'))
  }
})
