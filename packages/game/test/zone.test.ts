import assert from 'node:assert/strict'
import test from 'node:test'
import {zonePlan} from '../src/simulation.js'

test('the announced next ring matches the actual closure, including the final boundary',()=>{
  for(const seed of [0,31,96345]){
    for(let phase=0;phase<5;phase++){
      const t=phase*60
      const waiting=zonePlan(seed,t),closing=zonePlan(seed,t+18)
      assert.equal(waiting.seconds,18)
      assert.equal(waiting.phase,phase)
      assert.equal(waiting.closing,false)
      assert.equal(closing.seconds,42)
      assert.equal(closing.closing,true)
      assert.deepEqual(waiting.current,closing.current)
      assert.deepEqual(waiting.next,closing.next)
      assert.deepEqual(waiting.next,zonePlan(seed,t+60).current)
      const middle=zonePlan(seed,t+39)
      assert.equal(middle.seconds,21)
      assert.equal(middle.current.radius,(waiting.next.radius+waiting.current.radius)/2)
    }
    assert.equal(zonePlan(seed,460).current.radius,0)
    assert(zonePlan(seed,301).done)
    assert.equal(zonePlan(seed,-2).phase,0)
  }
})
