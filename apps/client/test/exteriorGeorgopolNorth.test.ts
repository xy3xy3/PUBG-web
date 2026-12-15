import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorGeorgopolNorth,exteriorGeorgopolNorthRoofHeight} from '@rift/game'
import {northBankGeometry,northBankSite} from '../src/exteriorGeorgopolNorth.js'
import {FieldHall} from '../src/exteriorHall.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('north street has clear doors and balcony, real steps and the same roof planes at both LODs',()=>{
  const site=northBankSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=northBankGeometry(site,light,stone,grit),g=mesh.geometry
  const {houses,centre}=exteriorGeorgopolNorth()
  assert.equal(site.sections.length,houses.length)
  for(const attr of Object.values(g.attributes)){
    assert.equal(attr.count,g.attributes.position.count)
    assert.ok(attr.array.every(Number.isFinite))
  }
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<8000&&shell/3<4300)
  function hit(x:number,y:number,z:number,dy:number,dz:number,far:number){
    return new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,dy,dz),0,far).intersectObject(mesh)[0]
  }
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const [index,h] of houses.entries()){
      for(const {entry,inside,width} of h.doors){
        const dz=inside.z-entry.z
        for(const offset of [0,width/2-.08,.08-width/2])
          assert.ok(!hit(entry.x+offset,h.base+1.60,entry.z,0,Math.sign(dz),Math.abs(dz)),h.id)
      }
      const roof=h.roof
      for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const x=roof.x+roof.w*i/7,z=roof.z+roof.d*j/7
        const top=exteriorGeorgopolNorthRoofHeight(roof,x,z)??roof.y+roof.h/2
        const cast=hit(x,25,z,-1,0,16)
        assert.ok(cast&&Math.abs(cast.point.y-top)<.001,h.id+' roof')
      }
      for(const b of site.sections[index].steps){
        const top=b.y+b.h/2
        const cast=hit(b.x,top+.17,b.z,-1,0,.27)
        assert.ok(cast&&Math.abs(cast.point.y-top)<.001,h.id+' tread')
      }
    }
    const flat=houses.find(h=>h.upper!==undefined)!
    const y=flat.upper!
    assert.ok(!hit(centre.x+70,y+1.5,centre.z-163.8,0,1,3.65))
    assert.ok(hit(centre.x+70,y+.944,centre.z-161,0,1,2))
  }
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('a separate ground-only chart follows the north lane and the homes do not retain scene textures',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const site=northBankSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('br',mask,depth,undefined,undefined,undefined,undefined,undefined,site)
  const {street:s,uniforms:u}=site,tex=u.sunHeight.value
  assert.deepEqual(skin.land.uniforms.northLane.value.toArray(),[s.x,s.z,s.w/2,s.d/2])
  assert.equal(skin.land.uniforms.sunHeightNorth.value,tex)
  assert.equal(skin.land.uniforms.sunHeightRiver,undefined)
  assert.equal(skin.sea.material.uniforms.sunHeightNorth,undefined)
  assert.ok(tex.image.width<=512)
  const count=loaded,scene=new T.Scene()
  const block=new FieldHall(site,light,northBankGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  const eye=new T.Vector3(site.bounds.x,site.grade,site.bounds.z)
  block.update(scene,eye)
  assert.equal(scene.children.length,1)
  block.update(scene,eye.setY(700))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  block.dispose()
  assert.equal(freed,0)
  skin.dispose();mask.dispose();depth.dispose()
  assert.equal(freed,count)
})
