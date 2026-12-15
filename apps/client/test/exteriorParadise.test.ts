import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorParadise,exteriorParadiseRoofHeight} from '@rift/game'
import {FieldHall,hallSite,hallTreeOverlap} from '../src/exteriorHall.js'
import {landCover,treeWidth} from '../src/exteriorSkin.js'
import {riverTownSite} from '../src/exteriorRiverTown.js'
import {paradiseGeometry,paradiseSite} from '../src/exteriorParadise.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('terracotta roofs agree with flight landings and archways remain open at both LODs',()=>{
  const site=paradiseSite(),plaster=new T.Texture(),wood=new T.Texture()
  const {mesh,shell}=paradiseGeometry(site,light,plaster,wood)
  const g=mesh.geometry,ray=new T.Raycaster(),{floors,walls}=exteriorParadise()
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  assert.equal(g.attributes.position.count,g.attributes.surface.count)
  assert.ok(g.index!.count>shell&&g.index!.count/3<22000)
  assert.equal(g.groups.length,0)
  assert.ok(site.uniforms.sunHeight.value.image.width<=768)
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const b of floors.filter(b=>b.kind==='roof')){
      for(const [u,v] of [[0,0],[.18,.18],[.4,.04],[-.22,-.3],[.2,.45],[-.46,.4]]){
        const x=b.x+u*b.w,z=b.z+v*b.d
        ray.set(new T.Vector3(x,b.y+8,z),new T.Vector3(0,-1,0))
        ray.far=10
        const hit=ray.intersectObject(mesh)[0]
        assert.ok(hit&&Math.abs(hit.point.y-exteriorParadiseRoofHeight(b,x,z))<.001,JSON.stringify({b,u,v}))
      }
    }
    for(const b of walls.filter(b=>b.kind==='lintel'&&b.h>.5)){
      const dir=b.w>b.d?new T.Vector3(0,0,1):new T.Vector3(1,0,0)
      ray.set(new T.Vector3(b.x,b.y-b.h/2-.53,b.z).addScaledVector(dir,-.38),dir)
      ray.far=.76
      assert.equal(ray.intersectObject(mesh).length,0,JSON.stringify(b))
    }
  }
  g.dispose();mesh.material.dispose();plaster.dispose();wood.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the garden removes only encroaching tropical trees, preserving the two other districts',()=>{
  const camp=hallSite(),town=riverTownSite()!,resort=paradiseSite()
  const before=landCover('sanhok',camp,town),after=landCover('sanhok',camp,town,resort)
  const kept=before.forest.flat().filter(t=>!hallTreeOverlap(resort.cleared,t.x,t.z,treeWidth('sanhok',t.h)*.5+1))
  assert.deepEqual(after.forest.flat(),kept)
  before.mask.dispose();after.mask.dispose()
  for(const s of [camp,town,resort])s.uniforms.sunHeight.value.dispose()
})

test('the resort is a single streamed mesh; its edge band avoids texture churn and disposes on exit',t=>{
  let loaded=0,released=0
  t.mock.method(T.TextureLoader.prototype,'load',(url:string)=>{
    assert.match(url,/^\/art\/(rough_plaster_broken|old_wooden_floor_01)_diff_1k\.jpg$/)
    loaded++
    const texture=new T.Texture()
    texture.addEventListener('dispose',()=>released++)
    return texture
  })
  const site=paradiseSite(),hall=new FieldHall(site,light,paradiseGeometry,true),scene=new T.Scene()
  const move=(distance:number)=>hall.update(scene,new T.Vector3(site.bounds.x+distance,site.grade,site.bounds.z))
  move(630)
  assert.equal(loaded,0)
  move(540)
  const mesh=scene.children[0] as T.Mesh
  assert.equal(scene.children.length,1)
  assert.ok(mesh.geometry.drawRange.count<mesh.geometry.index!.count)
  move(35)
  assert.equal(mesh.geometry.drawRange.count,Infinity)
  move(638)
  assert.equal(scene.children[0],mesh)
  assert.equal(loaded,2)
  move(652)
  assert.equal(scene.children.length,0)
  assert.equal(released,2)
  move(0);hall.dispose()
  assert.equal(scene.children.length,0)
  assert.equal(released,4)
})
