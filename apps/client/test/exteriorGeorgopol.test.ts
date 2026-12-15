import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorGeorgopol,exteriorHeight} from '@rift/game'
import {georgopolGeometry,georgopolSite} from '../src/exteriorGeorgopol.js'
import {FieldHall,hallSun} from '../src/exteriorHall.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('both cargo LODs preserve the loading door, high windows, container aisle and open southern end',()=>{
  const site=georgopolSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=georgopolGeometry(site,light,stone,grit)
  const {centre:{x,z},base,yard,containers}=exteriorGeorgopol(),g=mesh.geometry
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  assert.equal(g.attributes.position.count,g.attributes.surface.count)
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<8000&&shell/3<3200)
  const cast=(u:number,y:number,v:number,dx:number,dy:number,dz:number,far:number)=>{
    const ray=new T.Raycaster(new T.Vector3(x+u,y,z+v),new T.Vector3(dx,dy,dz),0,far)
    return ray.intersectObject(mesh)
  }
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    assert.equal(cast(45.5,base+1.65,92,0,0,1,23).length,0)
    assert.equal(cast(32.7,base+3.41,94,0,0,1,5).length,0)
    assert.ok(cast(32.7,base+1.65,94,0,0,1,5).length>0)
    assert.equal(cast(72,yard.level+1.65,94,0,0,1,23).length,0)
    assert.equal(cast(64.56,yard.level+1.65,104.27,1,0,0,9).length,0)
    assert.ok(Math.abs(cast(37,21,104,0,-1,0,6)[0].point.y-17.79)<.001)
    for(const c of containers){
      const hit=cast(c.x-x,20,c.z-z,0,-1,0,9)[0]
      assert.ok(hit&&Math.abs(hit.point.y-c.level-c.height)<.001)
      const end=c.z-z+c.d/2
      const ray=cast(c.x-x,c.level+1.57,end+.72,0,0,-1,c.d+.8)
      assert.ok(ray.length>0)
      if(c.open==='south')assert.ok(ray[0].distance>c.d+.5)
      else assert.ok(ray[0].distance<.88)
    }
    for(const b of site.sections[0].steps){
      const y=b.y+b.h/2
      const hit=cast(b.x-x,y+.17,b.z-z,0,-1,0,.26)[0]
      assert.ok(hit&&Math.abs(hit.point.y-y)<.001,JSON.stringify({b,hit:hit?.point.y}))
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the dry freight yard reuses the riverfront shadow slot, not the sea or school slots',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const site=georgopolSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('br',mask,depth,undefined,site)
  assert.equal(skin.land.uniforms.sunHeightRiver.value,site.uniforms.sunHeight.value)
  assert.equal(skin.land.uniforms.sunHeight,undefined)
  assert.equal(skin.sea.material.uniforms.sunHeight,undefined)
  const count=loaded,scene=new T.Scene()
  const yard=new FieldHall(site,light,georgopolGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  const eye=new T.Vector3(site.bounds.x,site.grade,site.bounds.z)
  yard.update(scene,eye)
  assert.equal(scene.children.length,1)
  yard.update(scene,eye.setY(700))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  yard.dispose()
  assert.equal(freed,0)
  skin.dispose();mask.dispose();depth.dispose()
  assert.equal(freed,count)
})

test('exposed shore sits above empty shadow texels without moving other charts',()=>{
  const {centre:{x,z}}=exteriorGeorgopol(),{uniforms:u}=georgopolSite()
  const origin=u.sunOrigin.value,step=u.sunStep.value,tex=u.sunHeight.value
  const {width,data}=tex.image
  for(let i=32;i<=72;i+=1){
    const east=x+i,south=z+77
    const h=exteriorHeight('br',east,south)-origin.y+step
    const col=Math.floor((east-origin.x+.74*h)/step)
    const row=Math.floor((south-origin.z+.47*h)/step)
    assert.equal(data[2*(row*width+col)],0)
    assert.ok(h>0)
  }
  assert.ok(width<=400)
  tex.dispose()
  const control=[{x:3,y:11,z:5,w:2,h:3,d:4}]
  const normal=hallSun(control),shore=hallSun(control,[],0)
  assert.equal(normal.origin.y,8.5)
  assert.equal(shore.origin.y,-1)
  normal.tex.dispose();shore.tex.dispose()
})
