import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorRozhok,exteriorRozhokRoofHeight} from '@rift/game'
import {rozhokGeometry,rozhokSite} from '../src/exteriorRozhok.js'
import {FieldHall} from '../src/exteriorHall.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Rozhok has the same split floors and roof contact at both detail distances',()=>{
  const site=rozhokSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=rozhokGeometry(site,light,stone,grit),g=mesh.geometry
  const {centre,buildings}=exteriorRozhok()
  assert.equal(site.sections.length,3)
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<7500&&shell/3<4100)
  for(const attr of Object.values(g.attributes)){
    assert.equal(attr.count,g.attributes.position.count)
    assert.ok(attr.array.every(Number.isFinite))
  }
  const cast=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObject(mesh)
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const [i,b] of buildings.entries()){
      for(const {entry,inside,width} of b.doors){
        const ux=inside.x-entry.x,uz=inside.z-entry.z,d=Math.hypot(ux,uz),dx=ux/d,dz=uz/d
        for(const sign of [-1,0,1]){
          const s=sign*(width*.5-.083)
          assert.equal(cast(entry.x-dz*s,b.base+1.55,entry.z+dx*s,dx,0,dz,d).length,0,b.id)
        }
      }
      const roof=b.roof
      for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++){
        const px=roof.x+x*roof.w/7,pz=roof.z+z*roof.d/7
        const y=exteriorRozhokRoofHeight(roof,px,pz)??roof.y+roof.h*.5
        const hit=cast(px,27,pz,0,-1,0,16)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.001,b.id+' roof')
      }
      for(const t of site.sections[i].steps){
        const y=t.y+t.h/2
        assert.ok(cast(t.x,y+.15,t.z,0,-1,0,.25).some(h=>Math.abs(h.point.y-y)<.001),b.id+' stairs')
      }
    }
    const upper=buildings.find(b=>b.upper!==undefined)!.upper!
    assert.equal(cast(centre.x+29.35,upper+1.55,centre.z-25.1,1,0,0,2.25).length,0)
    assert.ok(cast(centre.x+31.35,upper+.91,centre.z-25.1,1,0,0,1.6).length>0)
  }
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the hillside uses only a local chart, then unloads without disposing the shared textures',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const site=rozhokSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('br',mask,depth)
  const tex=site.uniforms.sunHeight.value
  assert.ok(tex.image.width<=640)
  const has=(m:T.ShaderMaterial)=>Object.values(m.uniforms).some(u=>u.value===tex)
  assert.ok(!has(skin.land)&&!has(skin.sea.material))
  const count=loaded,scene=new T.Scene(),eye=new T.Vector3(site.bounds.x,site.grade,site.bounds.z)
  const hill=new FieldHall(site,light,rozhokGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  hill.update(scene,eye)
  assert.equal(scene.children.length,1)
  hill.update(scene,eye.setY(700))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  hill.dispose()
  assert.equal(freed,0)
  skin.dispose();mask.dispose();depth.dispose()
  assert.equal(freed,count)
})
