import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorDocks} from '@rift/game'
import {docksGeometry,docksSite} from '../src/exteriorDocks.js'
import {islandSkin} from '../src/exteriorSkin.js'
import {FieldHall} from '../src/exteriorHall.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('both pier LODs keep the swimmer lane, berth water, warehouse doors and wet stair clear',()=>{
  const site=docksSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=docksGeometry(site,light,stone,grit)
  const g=mesh.geometry,ray=new T.Raycaster(),{centre,base,lower,berths}=exteriorDocks()
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  assert.equal(g.attributes.position.count,g.attributes.surface.count)
  assert.ok(g.index!.count>shell&&g.index!.count/3<11000&&shell/3<6200)
  assert.equal(g.groups.length,0)
  const cast=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>{
    ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz))
    ray.far=far
    return ray.intersectObject(mesh)
  }
  const {x,z}=centre
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const b of berths)assert.equal(cast(b.x,12,b.z,0,-1,0,17).length,0)
    assert.equal(cast(x+31,.65,z+4,0,0,1,19).length,0)
    assert.equal(cast(x+23.8,base+1.65,z-14,0,0,-1,7).length,0)
    assert.equal(cast(x+6.7,base+1.65,z-22,0,0,1,5).length,0)
    assert.ok(cast(x+52,lower+.9,z+14,0,0,1,5).length>0)
    for(const b of site.sections[0].steps){
      const y=b.y+b.h/2
      const hit=cast(b.x,y+.18,b.z,0,-1,0,.28)[0]
      assert.ok(hit&&Math.abs(hit.point.y-y)<.001,JSON.stringify({b,actual:hit?.point.y}))
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the pier borrows terrain maps and shares its chart with water alone, never touching the other island',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const site=docksSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('sanhok',mask,depth,undefined,undefined,undefined,site)
  const blank=islandSkin('sanhok',mask,depth),other=islandSkin('br',mask,depth)
  assert.equal(skin.land.fragmentShader,blank.land.fragmentShader)
  assert.equal(skin.sea.material.uniforms.sunHeight.value,site.uniforms.sunHeight.value)
  for(const island of [blank,other])assert.equal(island.sea.material.uniforms.sunHeight,undefined)
  const count=loaded,scene=new T.Scene()
  const docks=new FieldHall(site,light,docksGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  const eye=new T.Vector3(site.bounds.x,4,site.bounds.z)
  docks.update(scene,eye)
  assert.equal(scene.children.length,1)
  docks.update(scene,eye.setY(700))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  docks.dispose()
  assert.equal(freed,0)
  skin.dispose();blank.dispose();other.dispose();mask.dispose();depth.dispose()
  assert.equal(freed,count)
})
