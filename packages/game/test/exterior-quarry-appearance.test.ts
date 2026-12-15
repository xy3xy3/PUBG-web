import assert from 'node:assert/strict'
import test from 'node:test'
import {exteriorNetwork} from '../src/exteriorElevation.js'
import {exteriorQuarryBounds,exteriorQuarryPondLevel,exteriorQuarryRockMask} from '../src/exteriorQuarryProfile.js'

test('only dry Quarry material changes, preserving shoulders, pond footprints and site boundaries',()=>{
  const {minX,maxX,minZ,maxZ}=exteriorQuarryBounds
  const network=exteriorNetwork('sanhok')
  const [north,south]=[[],[]] as number[][]
  let roads=0,ponds=0
  for(let z=minZ;z<=maxZ;z+=2)for(let x=minX;x<=maxX;x+=2){
    const d=network.roadDistance(x,z)
    const prior=exteriorQuarryRockMask(x,z),mask=exteriorQuarryRockMask(x,z,d)
    assert.ok(mask>=0&&mask<=1)
    if(d<=13.5){assert.equal(mask,prior);roads++}
    if(exteriorQuarryPondLevel(x,z)!==undefined){assert.equal(mask,prior);ponds++}
    if(x===minX||x===maxX||z===minZ||z===maxZ)assert.equal(mask,prior)
    if(d>=27&&Math.abs(mask-prior)>.05)(z<425?north:south).push(mask-prior)
  }
  for(const [x,z] of [[minX-1,minZ],[maxX+1,maxZ],[minX,minZ-1],[maxX,maxZ+1]])
    assert.equal(exteriorQuarryRockMask(x,z,Infinity),0)
  assert.ok(roads>100&&ponds>100,'sample both protected regions')
  assert.ok(north.length>20&&south.length>20,'both dry cuts have visible contour changes')
  assert.ok(north.some(delta=>delta>.10),'the northern wedge extends dry stone beyond the older outline')
  assert.ok(south.some(delta=>delta<-.10),'the southern outline gains a narrower band')
})
