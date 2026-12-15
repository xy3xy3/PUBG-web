import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorSchool} from '@rift/game'
import {schoolGeometry,schoolSite} from '../src/exteriorSchool.js'
import {FieldHall,hallTreeOverlap} from '../src/exteriorHall.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}

test('school keeps the two storeys, open light well, classroom doors and gym apertures in both LODs',()=>{
  const site=schoolSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=schoolGeometry(site,light,stone,grit)
  const {centre:{x,z},gym,base,upper}=exteriorSchool(),g=mesh.geometry
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  assert.equal(g.attributes.position.count,g.attributes.surface.count)
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<12000&&shell/3<6000)
  const cast=(u:number,y:number,v:number,dx:number,dy:number,dz:number,far:number)=>{
    const ray=new T.Raycaster(new T.Vector3(x+u,y,z+v),new T.Vector3(dx,dy,dz),0,far)
    return ray.intersectObject(mesh)
  }
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const [u,v,y] of [[-9,0,base],[-18,2,18.96],[29,3,18.57],[29,12,18.31]]){
      const hit=cast(u,24,v,0,-1,0,15)[0]
      assert.ok(hit&&Math.abs(hit.point.y-y)<.001,JSON.stringify({u,v,y,hit:hit?.point.y}))
    }
    assert.equal(cast(-13,base+1.58,-18,0,0,1,35).length,0)
    for(const y of [base,upper]){
      assert.equal(cast(-32.8,y+1.62,-5,0,0,-1,4).length,0)
      assert.equal(cast(-34.1,y+1.52,-15,0,0,1,4).length,0)
      assert.ok(cast(-34.1,y+.78,-15,0,0,1,4).length>0)
    }
    assert.equal(cast(6,base+1.6,0,1,0,0,22).length,0)
    assert.equal(cast(37.7,gym.level+3.48,-9,0,0,1,4).length,0)
    assert.ok(cast(37.7,gym.level+1.55,-9,0,0,1,4).length>0)
    for(const b of site.sections[0].steps){
      const y=b.y+b.h/2
      const hit=cast(b.x-x,y+.17,b.z-z,0,-1,0,.26)[0]
      assert.ok(hit&&Math.abs(hit.point.y-y)<.001,JSON.stringify({b,hit:hit?.point.y}))
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('school uses one local schoolyard chart, unloads its batch and leaves terrain textures with the island',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const site=schoolSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('br',mask,depth,site)
  assert.equal(skin.land.uniforms.sunHeight.value,site.uniforms.sunHeight.value)
  assert.equal(skin.sea.material.uniforms.sunHeight,undefined)
  assert.ok(site.uniforms.sunHeight.value.image.width<=512)
  for(const p of exteriorSchool().waypoints)assert.ok(hallTreeOverlap(site.cleared,p.x,p.z,.01))
  const count=loaded,scene=new T.Scene()
  const school=new FieldHall(site,light,schoolGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  const eye=new T.Vector3(site.bounds.x,site.grade,site.bounds.z)
  school.update(scene,eye)
  assert.equal(scene.children.length,1)
  school.update(scene,eye.setY(700))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  school.dispose()
  assert.equal(freed,0)
  skin.dispose();mask.dispose();depth.dispose()
  assert.equal(freed,count)
})
