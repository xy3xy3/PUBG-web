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
    const island=(p:OverviewPoint)=>model.land.findIndex(poly=>inside(p,poly))
    for(const [a,b] of model.crossings){
      assert.ok(island(a)>=0&&island(b)>=0,'both approaches need land')
      assert.notEqual(island(a),island(b),'a crossing joins separate banks')
      assert.ok(Array.from({length:20},(_,i)=>
        island([a[0]+(b[0]-a[0])*i/20,a[1]+(b[1]-a[1])*i/20])).includes(-1),
      'a crossing should span water, not a continuous fill dam')
    }
  }
})

test('full-scale height prototype has dry bridge approaches and actual submerged channels',async()=>{
  const {exteriorHeight}=await import('../src/exteriorElevation.js')
  for(const map of ['br','sanhok'] as const){
    const sample=(p:OverviewPoint)=>{const {x,z}=exteriorMetres(map,p);return exteriorHeight(map,x,z)}
    assert.ok(sample([0,0])<-10)
    for(const [a,b] of exteriorBlueprint[map].crossings){
      assert.ok(sample(a)>0&&sample(b)>0)
      const h=Array.from({length:21},(_,i)=>sample([a[0]+(b[0]-a[0])*i/20,a[1]+(b[1]-a[1])*i/20]))
      assert.ok(h.some(y=>y<-2),map+' must retain depth beneath each span')
      assert.ok(h.every(Number.isFinite))
    }
  }
})

test('metric chunks query a bounded window with consistent seam heights across LODs',async()=>{
  const {exteriorTile}=await import('../src/exteriorElevation.js')
  for(const [map,index] of [['br',20],['sanhok',10]] as const){
    const fine=exteriorTile(map,index-1,index,0),coarse=exteriorTile(map,index,index,2)
    assert.equal(fine.origin.x+200,coarse.origin.x)
    assert.ok(fine.heights.byteLength<=17*1024)
    for(let z=0;z<coarse.stride;z++)
      assert.equal(fine.heights[(z*4+1)*fine.stride-1],coarse.heights[z*coarse.stride])
    assert.throws(()=>exteriorTile(map,-1,index,0),RangeError)
    assert.throws(()=>exteriorTile(map,index*2,index,0),RangeError)
  }
})

test('outlined terrain admits dry survey positions near every reference marker',async()=>{
  const {exteriorAnchors,dryExteriorAnchor}=await import('../src/exteriorAnchors.js')
  const {exteriorHeight}=await import('../src/exteriorElevation.js')
  for(const [map,count] of [['br',26],['sanhok',20]] as const){
    const anchors=exteriorAnchors(map)
    assert.equal(anchors.length,count)
    assert.equal(new Set(anchors.map(p=>p.name)).size,count)
    for(const a of anchors){
      const site=dryExteriorAnchor(a,(x,z)=>exteriorHeight(map,x,z))
      assert.ok(site?.y&&site.y>=1.25,map+': '+a.name)
      assert.ok(site.shift<=180,map+': '+a.name+' needs a finer survey')
    }
  }
})
