import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorRuins} from '@rift/game'
import {FieldHall,hallSite,hallTreeOverlap} from '../src/exteriorHall.js'
import {landCover,treeWidth} from '../src/exteriorSkin.js'
import {riverTownSite} from '../src/exteriorRiverTown.js'
import {paradiseSite} from '../src/exteriorParadise.js'
import {ruinsGeometry,ruinsSite} from '../src/exteriorRuins.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('both stone-court LODs keep the three roofs, skylight, western gate and stairs open to the walker',()=>{
  const site=ruinsSite(),stone=new T.Texture(),turf=new T.Texture()
  const {mesh,shell}=ruinsGeometry(site,light,stone,turf)
  const g=mesh.geometry,ray=new T.Raycaster(),{centre,base,upper,floors}=exteriorRuins()
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  assert.equal(g.attributes.position.count,g.attributes.surface.count)
  assert.ok(g.index!.count>shell&&g.index!.count/3<12000&&shell/3<4500)
  assert.equal(g.groups.length,0)
  assert.ok(site.uniforms.sunHeight.value.image.width<=512)
  const down=(x:number,y:number,z:number,height:number)=>{
    ray.set(new T.Vector3(x,y,z),new T.Vector3(0,-1,0))
    ray.far=y-height+.1
    const hit=ray.intersectObject(mesh)[0]
    assert.ok(hit&&Math.abs(hit.point.y-height)<.001,JSON.stringify({x,y,z,height,actual:hit?.point.y}))
  }
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const b of floors.filter(b=>b.kind==='roof'))down(b.x,24,b.z,b.y+b.h/2)
    down(centre.x,24,centre.z,base)
    down(centre.x,24,centre.z+11,upper)
    for(const b of site.sections[0].steps)down(b.x,b.y+b.h/2+.15,b.z,b.y+b.h/2)
    ray.set(new T.Vector3(centre.x-31,base+1.65,centre.z),new T.Vector3(1,0,0))
    ray.far=51
    assert.equal(ray.intersectObject(mesh).length,0)
  }
  g.dispose();mesh.material.dispose();stone.dispose();turf.dispose();site.uniforms.sunHeight.value.dispose()
})

test('only trees encroaching on the stone court are removed from the existing island',()=>{
  const sites=[hallSite(),riverTownSite()!,paradiseSite()],ruins=ruinsSite()
  const before=landCover('sanhok',...sites),after=landCover('sanhok',...sites,ruins)
  const kept=before.forest.flat().filter(t=>!hallTreeOverlap(ruins.cleared,t.x,t.z,treeWidth('sanhok',t.h)*.5+1))
  assert.deepEqual(after.forest.flat(),kept)
  before.mask.dispose();after.mask.dispose()
  for(const s of [...sites,ruins])s.uniforms.sunHeight.value.dispose()
})

test('the stone court never loads or disposes the two borrowed island maps',()=>{
  const site=ruinsSite(),base=new T.Texture(),detail=new T.Texture(),scene=new T.Scene()
  const court=new FieldHall(site,light,ruinsGeometry,true,{base,detail})
  let freed=0,charts=0
  for(const t of [base,detail])t.addEventListener('dispose',()=>freed++)
  site.uniforms.sunHeight.value.addEventListener('dispose',()=>charts++)
  const move=(d:number)=>court.update(scene,new T.Vector3(site.bounds.x+d,site.grade,site.bounds.z))
  for(let i=0;i<2;i++){
    move(100)
    assert.equal(scene.children.length,1)
    const mesh=scene.children[0] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
    assert.equal(mesh.material.uniforms.stone.value,base)
    assert.equal(mesh.material.uniforms.lichen.value,detail)
    assert.equal(mesh.geometry.drawRange.count,Infinity)
    move(633)
    assert.equal(scene.children[0],mesh)
    assert.ok(mesh.geometry.drawRange.count<mesh.geometry.index!.count)
    move(655)
    assert.equal(scene.children.length,0)
  }
  assert.equal(charts,0)
  court.dispose()
  assert.equal(freed,0)
  assert.equal(charts,1)
  base.dispose();detail.dispose()
})
