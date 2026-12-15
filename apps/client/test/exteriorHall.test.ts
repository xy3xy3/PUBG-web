import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {exteriorCampHall} from '@rift/game'
import {hallGeometry,hallSite,hallTreads} from '../src/exteriorHall.js'
import {landCover,treeWidth} from '../src/exteriorSkin.js'

test('all stair meshes span the walker ramp and stay within half a riser of it',()=>{
  for(const s of exteriorCampHall().stairs){
    const alongX=s.up.endsWith('x'),sign=s.up.startsWith('-')?-1:1
    const middle=alongX?s.x:s.z,length=alongX?s.w:s.d
    let u=0
    for(const step of hallTreads(s)){
      const stride=alongX?step.w:step.d
      const centre=((alongX?step.x:step.z)-middle)*sign+length/2
      assert.ok(Math.abs(centre-u-stride/2)<1e-6)
      for(const t of [u,u+stride]){
        const surface=s.low+(s.high-s.low)*t/length
        assert.ok(Math.abs(step.y+step.h/2-surface)<=.09001)
      }
      u+=stride
    }
    assert.ok(Math.abs(u-length)<1e-6)
  }
})

test('the single survey mesh leaves every window and doorway open',()=>{
  const site=hallSite(),plaster=new T.Texture()
  const {mesh,shell}=hallGeometry(site,{density:{value:.001},fogTint:{value:new T.Color()}},plaster)
  const g=mesh.geometry
  assert.ok(g.index!.count>shell&&g.index!.count/3<12500)
  assert.equal(g.attributes.position.count,g.attributes.surface.count)
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  const ray=new T.Raycaster()
  for(const b of site.hall.walls.filter(b=>b.kind==='lintel')){
    const direction=b.w>b.d?new T.Vector3(0,0,1):new T.Vector3(1,0,0)
    const point=new T.Vector3(b.x,b.y-b.h/2-.65,b.z)
    ray.set(point.addScaledVector(direction,-.42),direction)
    ray.far=.84
    assert.equal(ray.intersectObject(mesh).length,0,JSON.stringify(b))
  }
  g.dispose();mesh.material.dispose();plaster.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the training court clears canopies without relocating unrelated trees',()=>{
  const site=hallSite(),b=site.bounds
  const before=landCover('sanhok'),after=landCover('sanhok',site)
  const kept=before.forest.flat().filter(t=>{
    const margin=treeWidth('sanhok',t.h)*.5+1
    return Math.abs(t.x-b.x)>=b.w/2+margin||Math.abs(t.z-b.z)>=b.d/2+margin
  })
  assert.deepEqual(after.forest.flat(),kept)
  before.mask.dispose();after.mask.dispose();site.uniforms.sunHeight.value.dispose()
})
