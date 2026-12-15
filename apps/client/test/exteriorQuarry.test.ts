import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorQuarryBounds,exteriorQuarryPonds,exteriorQuarryRockMask,exteriorQuarryWater} from '@rift/game'
import {quarrySurface,quarryWaterGeometry} from '../src/exteriorQuarry.js'

test('only the two supported quarry ponds feed one bounded water mesh',()=>{
  const dense=quarryWaterGeometry('sanhok',true),coarse=quarryWaterGeometry('sanhok',false)
  const empty=quarryWaterGeometry('br',true)
  const pos=dense.attributes.position,bed=dense.attributes.bedDepth
  assert.ok(dense.index!.count/3<5000)
  assert.ok(coarse.index!.count<dense.index!.count/4)
  assert.equal(empty.index!.count,0)
  const levels=new Set()
  let shallows=0,deep=0
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i)
    assert.ok(Number.isFinite(x+y+z+bed.getX(i)))
    const p=exteriorQuarryPonds.find(p=>Math.abs(p.water-y)<1e-5)!
    assert.ok(p)
    levels.add(p.water)
    const u=x-p.x,v=z-p.z,c=Math.cos(p.angle),s=Math.sin(p.angle)
    assert.ok(Math.hypot((u*c+v*s)/p.rx,(v*c-u*s)/p.rz)<1.00001)
    if(bed.getX(i)>.07){
      assert.equal(exteriorQuarryWater('sanhok',x,z),p.water)
      if(bed.getX(i)>.75)deep++
      else shallows++
    }
  }
  assert.deepEqual([...levels],exteriorQuarryPonds.map(p=>p.water))
  assert.ok(shallows>20&&deep>20)
  dense.dispose();coarse.dispose();empty.dispose()
})

test('an excavated texture matches the profile and only covers the local quarry',()=>{
  const {mask,rect}=quarrySurface(),{data,width,height}=mask.image
  const b=exteriorQuarryBounds
  assert.deepEqual(rect.toArray(),[b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ])
  assert.equal(width,256);assert.equal(height,256)
  const probes=[[0,0],[255,255],[92,65],[164,192],[147,125],[98,218]]
  for(const [i,j] of probes){
    const x=rect.x+(i+.5)/width*rect.z,z=rect.y+(j+.5)/height*rect.w
    assert.ok(Math.abs(data[j*width+i]/255-exteriorQuarryRockMask(x,z))<=1/255)
  }
  assert.equal(exteriorQuarryRockMask(b.minX-1,b.minZ+10),0)
  assert.equal(exteriorQuarryWater('br',exteriorQuarryPonds[0].x,exteriorQuarryPonds[0].z),undefined)
  mask.dispose()
})
