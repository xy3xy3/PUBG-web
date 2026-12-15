import test from 'node:test'
import assert from 'node:assert/strict'
import {MapCamera} from '../src/mapCamera.js'
import {mapRaster} from '../src/mapRaster.js'

test('atlas retains the exact existing island, training and arena sample grids',()=>{
  for(const map of ['br','sanhok'] as const)
    assert.deepEqual(mapRaster(map,450),{size:900,pixelsPerMetre:1,roadRadius:2})
  assert.deepEqual(mapRaster('training',240),{size:960,pixelsPerMetre:2,roadRadius:2})
  for(const map of ['tdm','foundry'] as const)
    assert.deepEqual(mapRaster(map,60),{size:480,pixelsPerMetre:4,roadRadius:2})
})

test('a capped overview neither clips large islands nor moves cursor anchors on zoom',()=>{
  for(const radius of [2000,4000,3171.25]){
    const {size,pixelsPerMetre:f,roadRadius}=mapRaster('br',radius)
    assert.equal(size,960)
    assert.ok(roadRadius*f>=Math.SQRT1_2-1e-12)
    const camera=new MapCamera(radius)
    const raster=(n:number)=>n*f+size/2
    assert.ok(Math.abs(raster(-radius))<1e-9)
    assert.ok(Math.abs(raster(radius)-size)<1e-9)
    assert.equal(raster(0),size/2)
    const anchor=camera.position(.3,.65)
    camera.zoom(6,.3,.65)
    const point=camera.position(.3,.65)
    assert.ok(Math.abs(raster(point.x)-size*.3)<1e-9)
    assert.ok(Math.abs(raster(point.z)-size*.65)<1e-9)
    assert.ok(Math.hypot(point.x-anchor.x,point.z-anchor.z)<1e-9)
  }
})
