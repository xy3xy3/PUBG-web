import test from 'node:test'
import assert from 'node:assert/strict'
import {fireSeconds,flameRadius,fragDamage,fragRadius,throwableZoneRadius,zoneSeconds} from '../src/throwableArea.js'
import {SMOKE_RADIUS,SMOKE_SECONDS} from '../src/smoke.js'
test('game frag fades smoothly through the weak edge and leaves damage zero beyond it',()=>{
  assert.equal(fragDamage(2),150)
  assert.ok(fragDamage(4)>fragDamage(7))
  assert.ok(fragDamage(8.49)>fragDamage(8.5))
  assert.ok(fragDamage(8.5)>fragDamage(9.75))
  assert.equal(fragDamage(fragRadius),0)
  assert.equal(fragDamage(fragRadius+1),0)
})
test('the thrown blue zone grows, holds, then shrinks through three equal phases',()=>{
  assert.deepEqual([15,13,10,8,5,2.5,0].map(throwableZoneRadius),[0,4,10,10,10,5,0])
  assert.equal(zoneSeconds,15)
})
test('open and timber surfaces keep different fire extent and smoke keeps its own lifetime',()=>{
  assert.equal(flameRadius(fireSeconds,false),2.5)
  assert.equal(flameRadius(fireSeconds-1.5,false),4)
  assert.equal(flameRadius(fireSeconds-1.5,true),5)
  assert.equal(SMOKE_RADIUS,7)
  assert.equal(SMOKE_SECONDS,40)
})
