import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorCampBravo,exteriorTileSize as side} from '@rift/game'
import {campBravoGeometry,campBravoSite} from '../src/exteriorCampBravo.js'
import {FieldHall,hallSite} from '../src/exteriorHall.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('both Bravo LODs leave the full doorways, gallery stairwell and balcony entrance open',()=>{
  const site=campBravoSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=campBravoGeometry(site,light,stone,grit),g=mesh.geometry
  const {buildings,centre}=exteriorCampBravo()
  assert.equal(site.sections.length,4)
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<7600&&shell/3<4700)
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,g.attributes.position.count)
    assert.ok(a.array.every(Number.isFinite))
  }
  const cast=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObject(mesh)
  for(const count of [Infinity,shell]){
    g.setDrawRange(0,count)
    for(const [i,b] of buildings.entries()){
      for(const {entry,inside,width} of b.doors){
        const ux=inside.x-entry.x,uz=inside.z-entry.z,d=Math.hypot(ux,uz),dx=ux/d,dz=uz/d
        for(const sign of [-1,0,1]){
          const off=sign*(width/2-.035)
          assert.equal(cast(entry.x-dz*off,b.base+1.55,entry.z+dx*off,dx,0,dz,d).length,0,b.id)
        }
      }
      for(const slab of [...site.sections[i].steps,b.roof]){
        const y=slab.y+slab.h/2
        const hit=cast(slab.x,y+.15,slab.z,0,-1,0,.25)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.001,'contact at '+JSON.stringify(slab))
      }
    }
    const top=buildings[0].upper!
    assert.equal(cast(centre.x+81,top+.23,centre.z-7.5,0,-1,0,.92).length,0,'stairwell')
    assert.equal(cast(centre.x+73,top+1.6,centre.z-1,0,0,1,3.65).length,0,'above rail')
    assert.ok(cast(centre.x+73,top+.92,centre.z-1,0,0,1,3.65).length>0,'railing')
    for(const floor of [top,buildings[0].base]){
      assert.equal(cast(centre.x+67.6,floor+1.6,centre.z+1,0,0,-1,1.55).length,0,'window')
      assert.ok(cast(centre.x+67.6,floor+.55,centre.z+1,0,0,-1,1.55).length>0,'sill')
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the clay yard and its shadows reuse one terrain slot on one streamed page; other districts, water and overview retain their material',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const site=campBravoSite(),hall=hallSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('sanhok',mask,depth,hall,undefined,undefined,undefined,undefined,undefined,undefined,site)
  const tex=site.uniforms.sunHeight.value
  assert.ok(tex.image.width<=480)
  const yard=skin.landAt({x:1400,z:-600})
  assert.equal(yard.uniforms.sunHeight.value,tex)
  assert.equal(skin.land.uniforms.sunHeight.value,hall.uniforms.sunHeight.value)
  assert.equal(skin.sea.material.uniforms.sunHeight,undefined)
  for(let x=-2000;x<2000;x+=side)for(let z=-2000;z<2000;z+=side)
    assert.equal(skin.landAt({x,z}),x===1400&&z===-600?yard:skin.land)
  const textures=(m:T.ShaderMaterial)=>Object.values(m.uniforms).filter(u=>u.value instanceof T.Texture).length
  assert.equal(textures(yard),textures(skin.land))
  for(const key of ['grit','turf','mask','stone'])assert.equal(yard.uniforms[key].value,skin.land.uniforms[key].value)
  const {sunOrigin,sunSize}=site.uniforms
  for(const p of exteriorCampBravo().paving){
    // Check even the three-metre transition band does not clip at a tile edge.
    assert.ok(p.x-p.w/2-3>1400&&p.x+p.w/2+3<1600&&p.z-p.d/2-3>-600&&p.z+p.d/2+3<-400)
    const pixel=(a:number)=>Math.floor(a*tex.image.width/sunSize.value)
    const i=pixel(p.x-sunOrigin.value.x),j=pixel(p.z-sunOrigin.value.z)
    assert.equal(tex.image.data[2*(j*tex.image.width+i)+1],255)
  }
  const scene=new T.Scene(),eye=new T.Vector3(site.bounds.x,site.grade,site.bounds.z),count=loaded
  const district=new FieldHall(site,light,campBravoGeometry,true,
    {base:yard.uniforms.stone.value,detail:yard.uniforms.grit.value})
  district.update(scene,eye)
  assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(710))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  let disposed=0
  yard.addEventListener('dispose',()=>disposed++)
  district.dispose()
  assert.equal(freed,0)
  skin.dispose();mask.dispose();depth.dispose();hall.uniforms.sunHeight.value.dispose()
  assert.equal(freed,count)
  assert.equal(disposed,1)
})
