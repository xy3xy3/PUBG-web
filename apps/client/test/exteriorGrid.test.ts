import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorBlueprint,exteriorBridges,exteriorTile,exteriorTileSize} from '@rift/game'
import {DistantIsland,makeTerrainPage,pageHeight,planTiles,stitchPage,type Detail} from '../src/exteriorGrid.js'
import {bridges,landCover,stemRatio,stemTouchesDeck,treeWidth} from '../src/exteriorSkin.js'

test('the refinement budget is local and independent of all-island area',()=>{
  for(const name of ['br','sanhok'] as const){
    const r=exteriorBlueprint[name].extent/2,n=r*2/exteriorTileSize
    let resident=new Map<number,{lod:Detail}>()
    for(let z=-r;z<=r;z+=83)for(let x=-r;x<=r;x+=103){
      const cells=planTiles(name,x,z,resident)
      assert.ok(cells.length>0&&cells.length<=92)
      assert.equal(cells[0].lod,0)
      assert.ok(cells.every(t=>t.column>=0&&t.row>=0&&t.column<n&&t.row<n))
      resident=new Map(cells.map(t=>[t.key,t]))
      assert.equal(cells.length,resident.size)
    }
  }
})

test('coarse/fine edges meet exactly in all four directions and re-promote cleanly',()=>{
  for(const lod of [0,1,2] as const){
    const page=exteriorTile('sanhok',6,8,lod)
    const g=makeTerrainPage(page)
    const n=page.stride-1,a=g.getAttribute('position')
    for(let level=3;level>=lod;level--){
      stitchPage(g,page,lod,[level,level,level,level])
      const span=1<<(level-lod)
      for(const [origin,inc] of [[0,1],[n,n+1],[n*(n+1),1],[0,n+1]]){
        for(let k=0;k<n;k++){
          const t=k%span/span,j=origin+(k-k%span)*inc
          const y=(1-t)*page.heights[j]+t*page.heights[j+span*inc]
          assert.ok(Math.abs(a.getY(origin+k*inc)-y)<1e-5)
        }
      }
    }
    assert.ok(page.heights.every((y,i)=>a.getY(i)===y))
    g.dispose()
  }
})

test('arbitrary page loads and evictions never leave duplicate or missing fallback squares',()=>{
  const distant=new DistantIsland('sanhok')
  const total=distant.count**2,range=8*8*6
  const active=new Set(Array.from({length:total},(_,i)=>i))
  const calls=[[0,true],[399,true],[1,true],[2,true],[399,false],[123,true],[0,false],[0,false],[1,false],[123,false],[2,false]] as const
  for(const [key,detail] of calls){
    distant.cover(key,detail)
    if(detail)active.delete(key)
    else active.add(key)
    const indices=distant.geometry.getIndex()!
    assert.equal(distant.geometry.drawRange.count,active.size*range)
    const actual=new Set<number>()
    for(let i=0;i<active.size;i++){
      const j=indices.getX(i*range)
      actual.add((Math.floor(j/distant.width)*distant.count+j%distant.width)/8)
    }
    assert.deepEqual(actual,active)
  }
  distant.dispose()
})

test('metric bridge decks and daylight islands build without a WebGL context',()=>{
  for(const map of ['br','sanhok'] as const){
    const spans=bridges(map)
    const g=spans.geometry
    g.computeBoundingBox()
    assert.ok(g.boundingBox&&!g.boundingBox.isEmpty())
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    g.dispose();spans.material.dispose()
    const {mask,forest}=landCover(map)
    const all=forest.flat()
    assert.ok(all.length>2000)
    assert.ok(all.every(t=>t.y>=2.4&&Number.isFinite(t.y)))
    const decks=exteriorBridges(map)
    assert.ok(all.every(t=>!decks.some(b=>stemTouchesDeck(b,t.x,t.z,treeWidth(map,t.h)*stemRatio))))
    assert.ok(mask.image.width<=2048&&mask.image.width===mask.image.height)
    mask.dispose()
  }
})

test('camera clearance samples the same NE–SW triangles as the mesh, including the last edge',()=>{
  const tile={origin:{x:0,z:0},stride:2,delta:1,heights:new Float32Array([1,3,5,12])}
  const g=makeTerrainPage(tile)
  assert.equal(pageHeight(tile,g,.25,.25),2.5)
  assert.equal(pageHeight(tile,g,.5,.5),4)
  assert.equal(pageHeight(tile,g,.75,.75),8)
  assert.equal(pageHeight(tile,g,1,1),12)
  g.dispose()
})

test('diagonal deck clearance uses the trunk radius even at corners',()=>{
  const deck={id:'diagonal',x:100,z:100,y:5,dx:.6,dz:.8,axis:'z' as const,length:40,width:8}
  const hits=(along:number,across:number,r=.25)=>
    stemTouchesDeck(deck,100+along*.6+across*.8,100+along*.8-across*.6,r)
  assert.ok(hits(18,4.2))
  assert.ok(hits(-20.2,-3))
  assert.ok(!hits(20.2,4.2))
  assert.ok(hits(20.2,4.2,.3))
})
