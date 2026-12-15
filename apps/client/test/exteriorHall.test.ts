import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {exteriorCampHall,exteriorCampOutworks} from '@rift/game'
import {hallGeometry,hallSite,hallTreads,hallTreeOverlap} from '../src/exteriorHall.js'
import {landCover,treeWidth} from '../src/exteriorSkin.js'

test('all stair meshes span the walker ramp and stay within half a riser of it',()=>{
  for(const s of [exteriorCampHall(),...exteriorCampOutworks()].flatMap(m=>m.stairs)){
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
  const solids=site.sections.reduce((n,s)=>n+s.model.walls.length+s.model.floors.length+s.steps.length,0)
  assert.equal(site.sections.length,1+exteriorCampOutworks().length)
  assert.equal(shell,solids*36)
  assert.ok(g.index!.count>shell&&g.index!.count/3<18500)
  assert.ok(site.uniforms.sunHeight.value.image.width<=768)
  assert.equal(g.attributes.position.count,g.attributes.surface.count)
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  const ray=new T.Raycaster()
  for(const {model:{walls}} of site.sections)for(const b of walls.filter(b=>b.kind==='lintel')){
    const direction=b.w>b.d?new T.Vector3(0,0,1):new T.Vector3(1,0,0)
    const top=b.y-b.h/2
    const sill=walls.find(a=>a.kind==='sill'&&a.x===b.x&&a.z===b.z&&a.y+a.h/2<top&&a.y+a.h/2>top-2)
    const centre=sill?(top+sill.y+sill.h/2)/2:top-.65
    const point=new T.Vector3(b.x,centre,b.z)
    ray.set(point.addScaledVector(direction,-.42),direction)
    ray.far=.84
    assert.equal(ray.intersectObject(mesh).length,0,JSON.stringify(b))
  }
  g.dispose();mesh.material.dispose();plaster.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the training court clears canopies without relocating unrelated trees',()=>{
  const site=hallSite()
  const before=landCover('sanhok'),after=landCover('sanhok',site)
  const kept=before.forest.flat().filter(t=>{
    const margin=treeWidth('sanhok',t.h)*.5+1
    return !hallTreeOverlap(site.cleared,t.x,t.z,margin)
  })
  assert.deepEqual(after.forest.flat(),kept)
  before.mask.dispose();after.mask.dispose();site.uniforms.sunHeight.value.dispose()
})


test('roof shadows and canopy clearance stay local to the original structures',()=>{
  const site=hallSite()
  const {x,z,d,w}=site.bounds
  assert.ok(hallTreeOverlap(site.cleared,x,z,0))
  assert.ok(!hallTreeOverlap(site.cleared,x+w/2+800,z+d/2+800,8))
  // Each footprint has the same metric extents as its source collision boxes.
  for(const s of site.sections)for(const b of [...s.model.walls,...s.model.floors,...s.model.stairs]){
    assert.ok(Math.abs(b.x-s.bounds.x)+b.w/2<=s.bounds.w/2+1e-8)
    assert.ok(Math.abs(b.z-s.bounds.z)+b.d/2<=s.bounds.d/2+1e-8)
  }
  site.uniforms.sunHeight.value.dispose()
})
