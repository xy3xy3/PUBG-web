import assert from 'node:assert/strict'
import test from 'node:test'
import {stationId,world} from '@rift/game'
import {setLanguage,t} from '../src/i18n.js'
import {trainingDirectory,trainingMarkers} from '../src/trainingMap.js'
import {mownPracticeAreas} from '../src/scene/trainingPaint.js'

const map=world('training')

test('six localised training sections expose every pad once using its actual floor number',()=>{
  for(const lang of ['en','zh-CN'] as const){
    setLanguage(lang)
    const groups=trainingDirectory(),entries=groups.flatMap(g=>g.entries)
    assert.equal(groups.length,6)
    assert.equal(entries.length,map.places.length)
    if(lang==='zh-CN')for(const g of groups)assert.match(t(g.title),/\p{Script=Han}/u)
    for(const [i,{name}] of map.places.entries()){
      const e=entries.find(c=>c.id==='station:'+stationId(name))
      assert.equal(e?.n,i+1)
      assert.equal(e?.name,t(name))
    }
    assert.deepEqual(entries.map(e=>e.distance).filter(Boolean),['25–100 m','150–300 m'])
  }
  setLanguage('en')
})

test('the central training stations stay separate at phone size and hide when panned out',()=>{
  for(const edge of [240,266,336,560,740]){
    for(const p of map.places){
      const markers=trainingMarkers({x:0,z:0},map.radius,2*map.radius/edge,p)
      assert.equal(markers.length,map.places.length,String(edge)+' '+p.name)
      for(const a of markers){
        for(const b of markers)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>18)
        assert.ok(Math.max(Math.abs(a.x),Math.abs(a.y))<edge/2-8)
      }
    }
  }
  const p=map.places.find(p=>p.name==='Coastal Range')!
  assert.deepEqual(trainingMarkers(p,40,.4,p).map(m=>m.label),[p.name])
})

test('the coastal number plates and entire duel floor are clear of foliage',()=>{
  for(const [x,z] of [[-177,148.55],[-153,148.55],[141,-22],[191,22],[166,0]]){
    assert.equal(mownPracticeAreas(x,z)?.(x,z),true)
  }
})
