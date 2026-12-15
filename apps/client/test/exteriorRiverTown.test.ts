import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {exteriorBridgeHeight,exteriorBridges,exteriorPaiNan} from '@rift/game'
import {hallGeometry,hallSite,hallTreeOverlap} from '../src/exteriorHall.js'
import {riverTownSite} from '../src/exteriorRiverTown.js'
import {bridges,landCover,treeWidth} from '../src/exteriorSkin.js'

test('the river district has one indexed batch, open window centres and real plank faces',()=>{
  const site=riverTownSite()!
  assert.deepEqual(new Set(exteriorPaiNan().map(b=>b.bank)),new Set(['west','east']))
  assert.equal(site.sections.length,exteriorPaiNan().length)
  assert.ok(site.uniforms.sunHeight.value.image.width<=768)
  const light={density:{value:.001},fogTint:{value:new T.Color()}}
  const rock=new T.Texture(),wood=new T.Texture()
  const {mesh,shell}=hallGeometry(site,light,rock,wood)
  const {geometry:g}=mesh
  assert.ok(g.index!.count>shell&&g.index!.count/3<10500)
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  assert.ok(g.attributes.surface.array.some(n=>n===3)&&g.attributes.surface.array.some(n=>n===4))
  const ray=new T.Raycaster()
  for(const {model:{walls}} of site.sections)for(const b of walls.filter(w=>w.kind==='lintel')){
    const head=b.y-b.h/2
    const sill=walls.find(w=>w.kind==='sill'&&w.x===b.x&&w.z===b.z&&w.y+w.h/2<head&&w.y+w.h/2>head-3.2)
    const mid=sill?(head+sill.y+sill.h/2)/2:head-.61
    const direction=new T.Vector3(b.w>b.d?0:1,0,b.w>b.d?1:0)
    ray.set(new T.Vector3(b.x,mid,b.z).addScaledVector(direction,-.36),direction)
    ray.far=.72
    assert.equal(ray.intersectObject(mesh).length,0,JSON.stringify(b))
  }
  rock.dispose();wood.dispose();g.dispose();mesh.material.dispose()
  site.uniforms.sunHeight.value.dispose()
})

test('street clearing for the second site does not reroll distant trees',()=>{
  const camp=hallSite(),town=riverTownSite()!
  const before=landCover('sanhok',camp),after=landCover('sanhok',camp,town)
  const kept=before.forest.flat().filter(t=>!hallTreeOverlap(town.cleared,t.x,t.z,treeWidth('sanhok',t.h)*.5+1))
  assert.deepEqual(after.forest.flat(),kept)
  before.mask.dispose();after.mask.dispose()
  camp.uniforms.sunHeight.value.dispose();town.uniforms.sunHeight.value.dispose()
})

test('the timber deck follows the same arch as the walker under a vertical ray',()=>{
  const deck=exteriorBridges('sanhok').find(b=>b.lift)!
  assert.ok(deck)
  const mesh=bridges('sanhok'),ray=new T.Raycaster()
  const {x,y,z,dx,dz,length}=deck
  for(let i=0;i<41;i++){
    const s=(i/40-.5)*(length-.14)
    ray.set(new T.Vector3(x+s*dx,y+4,z+s*dz),new T.Vector3(0,-1,0))
    const hit=ray.intersectObject(mesh)[0]
    assert.ok(hit,'bridge must be solid at '+s)
    assert.ok(Math.abs(hit.point.y-exteriorBridgeHeight(deck,s))<.008,JSON.stringify(hit.point))
  }
  mesh.geometry.dispose();mesh.material.dispose()
})
