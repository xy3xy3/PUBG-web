import assert from 'node:assert/strict'
import test from 'node:test'
import {exteriorBlueprint,exteriorMetres,type OverviewPoint} from '../src/exteriorBlueprint.js'

function inside([x,z]:OverviewPoint,poly:readonly OverviewPoint[]){
  let yes=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [ax,az]=poly[i],[bx,bz]=poly[j]
    if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax)yes=!yes
  }
  return yes
}

test('exterior working maps preserve PC metre extents, with separately authored islands',()=>{
  for(const [map,extent,count] of [['br',8000,2],['sanhok',4000,3]] as const){
    const model=exteriorBlueprint[map]
    assert.equal(model.land.length,count)
    assert.equal(model.extent,extent)
    assert.deepEqual(exteriorMetres(map,[0,0]),{x:-extent/2,z:-extent/2})
    assert.deepEqual(exteriorMetres(map,[768,768]),{x:extent/2,z:extent/2})
    assert.deepEqual(exteriorMetres(map,[384,384]),{x:0,z:0})
    let overlaps=0
    for(let x=0;x<768;x+=3)for(let z=0;z<768;z+=3){
      if(model.land.filter(poly=>inside([x,z],poly)).length>1)overlaps++
    }
    assert.equal(overlaps,0)
  }
})
