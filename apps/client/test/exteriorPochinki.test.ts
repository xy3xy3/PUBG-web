import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorPochinki,exteriorPochinkiRoofHeight} from '@rift/game'
import {pochinkiGeometry,pochinkiSite} from '../src/exteriorPochinki.js'
import {FieldHall} from '../src/exteriorHall.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Pochinki uses the same through doors, real roof contact and stair treads at both LODs',()=>{
  const site=pochinkiSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=pochinkiGeometry(site,light,stone,grit),g=mesh.geometry
  const {houses,centre,walls,waypoints}=exteriorPochinki()
  assert.equal(site.sections.length,houses.length+1)
  for(const attr of Object.values(g.attributes)){
    assert.equal(attr.count,g.attributes.position.count)
    assert.ok(attr.array.every(Number.isFinite))
  }
  assert.ok(g.index!.count>shell&&g.index!.count/3<8800&&shell/3<4600)
  assert.equal(g.groups.length,0)
  const cast=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObject(mesh)
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const [i,h] of houses.entries()){
      for(const {entry,inside,width} of h.doors){
        const dz=inside.z-entry.z
        for(const offset of [0,width/2-.09,.09-width/2])
          assert.equal(cast(entry.x+offset,h.base+1.57,entry.z,0,0,Math.sign(dz),Math.abs(dz)).length,0,h.id)
      }
      const b=h.roof
      for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const x=b.x+b.w*i/7,z=b.z+b.d*j/7
        const y=exteriorPochinkiRoofHeight(b,x,z)??b.y+b.h/2
        const hit=cast(x,55,z,0,-1,0,13)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.001,h.id+' roof')
      }
      const treads=site.sections[i].steps
      assert.ok(treads.length>=2)
      for(const b of treads){
        const top=b.y+b.h/2
        assert.ok(cast(b.x,top+.14,b.z,0,-1,0,.24).some(p=>Math.abs(p.point.y-top)<.001),h.id+' tread')
      }
    }
    for(const b of site.sections.at(-1)!.model.walls){
      assert.ok(walls.includes(b))
      const top=b.y+b.h/2
      const hit=cast(b.x,top+.19,b.z,0,-1,0,.36)[0]
      assert.ok(hit&&Math.abs(hit.point.y-top)<.001)
    }
    const flat=houses.find(h=>h.upper!==undefined)!
    assert.equal(cast(centre.x-16.6,flat.upper!+1.59,centre.z-32.7,0,0,1,2.5).length,0)
  }
  const rp=waypoints.at(-2)!
  g.computeBoundingBox()
  assert.ok(g.boundingBox!.max.z<rp.z)
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('one local land chart dresses the new lane without adding a sea sampler or retaining shared textures',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const site=pochinkiSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('br',mask,depth,undefined,undefined,undefined,undefined,undefined,undefined,site)
  const {street:s,uniforms:u}=site,tex=u.sunHeight.value
  assert.deepEqual(skin.land.uniforms.pochinkiLane.value.toArray(),[s.x,s.z,s.w/2,s.d/2])
  assert.equal(skin.land.uniforms.sunHeightPochinki.value,tex)
  assert.equal(skin.land.uniforms.sunHeightRiver,undefined)
  assert.equal(skin.sea.material.uniforms.sunHeightPochinki,undefined)
  assert.ok(tex.image.width<=640)
  const count=loaded,scene=new T.Scene()
  const district=new FieldHall(site,light,pochinkiGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  const eye=new T.Vector3(site.bounds.x,site.grade,site.bounds.z)
  district.update(scene,eye)
  assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(700))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  district.dispose()
  assert.equal(freed,0)
  skin.dispose();mask.dispose();depth.dispose()
  assert.equal(freed,count)
})
