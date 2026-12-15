import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorPochinki,exteriorPochinkiRoofHeight,exteriorPochinkiSouth,exteriorPochinkiSouthRoofHeight,exteriorTileSize} from '@rift/game'
import {pochinkiGeometry,pochinkiSite,pochinkiSouthSite} from '../src/exteriorPochinki.js'
import {FieldHall} from '../src/exteriorHall.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'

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


test('south pair of yards adds one indexed mesh with real cap, cover and supported walk openings in both LODs',()=>{
  const site=pochinkiSouthSite(),town=exteriorPochinkiSouth(),stone=new T.Texture()
  const {mesh,shell}=pochinkiGeometry(site,light,stone),g=mesh.geometry,ray=new T.Raycaster()
  assert.equal(site.houses,town.houses)
  assert.equal(site.sections.length,town.houses.length+1)
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<8500&&shell/3<5200)
  assert.ok(site.uniforms.sunHeight.value.image.width<=512)
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const h of town.houses){
      for(const {entry,inside,width} of h.doors){
        const direction=new T.Vector3(inside.x-entry.x,0,inside.z-entry.z),length=direction.length()
        direction.normalize()
        const lateral=new T.Vector3(-direction.z,0,direction.x)
        for(const pad of [0,width/2-.11,-width/2+.11]){
          ray.set(new T.Vector3(entry.x,h.base+1.56,entry.z).addScaledVector(lateral,pad),direction)
          ray.far=length
          assert.equal(ray.intersectObject(mesh).length,0,h.id+' solid doorway')
        }
      }
      for(const b of h.floors.filter(p=>p.kind==='roof')){
        for(const u of [-.38,0,.37])for(const v of [-.36,0,.34]){
          const x=b.x+u*b.w,z=b.z+v*b.d
          const y=exteriorPochinkiSouthRoofHeight(b,x,z)??b.y+b.h/2
          ray.set(new T.Vector3(x,y+.021,z),new T.Vector3(0,-1,0));ray.far=.043
          assert.ok(ray.intersectObject(mesh).some(p=>Math.abs(p.point.y-y)<.003),h.id+' roof or porch')
        }
      }
    }
    for(const b of site.sections.flatMap(p=>p.steps)){
      const y=b.y+b.h*.5
      ray.set(new T.Vector3(b.x,y+.037,b.z),new T.Vector3(0,-1,0));ray.far=.076
      assert.ok(ray.intersectObject(mesh).some(p=>Math.abs(p.point.y-y)<.003))
    }
  }
  site.uniforms.sunHeight.value.dispose();mesh.material.dispose();g.dispose();stone.dispose()
})

test('southern paint stays in touched chart pages and cannot replace the northern map road or island shader',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const north=pochinkiSite(),south=pochinkiSouthSite(),before=landCover('br',north),after=landCover('br',north,south),depth=new T.DataTexture()
  const args:Parameters<typeof islandSkin>=['br',before.mask,depth]
  args[9]=north
  const base=islandSkin(...args)
  args[29]=south
  const both=islandSkin(...args)
  const tex=south.uniforms.sunHeight.value
  assert.equal(base.land.fragmentShader,both.land.fragmentShader)
  assert.equal(base.sea.material.fragmentShader,both.sea.material.fragmentShader)
  assert.equal(base.land.uniforms.sunHeightPochinki.value,both.land.uniforms.sunHeightPochinki.value)
  assert.equal(both.land.uniforms.sunHeight,undefined)
  for(const group of exteriorPochinkiSouth().groups){
    const {x,z}=group.bounds
    const origin={x:Math.floor(x/exteriorTileSize)*exteriorTileSize,z:Math.floor(z/exteriorTileSize)*exteriorTileSize}
    const local=both.landAt(origin)
    assert.notEqual(local,both.land)
    assert.equal(local.uniforms.sunHeight.value,tex)
    assert.equal(local.uniforms.sunHeightPochinki.value,north.uniforms.sunHeight.value)
    assert.match(local.fragmentShader,/clearRoad=1.-smoothstep/)
  }
  assert.equal(both.landAt({x:2000,z:2000}),both.land)
  assert.equal(both.sea.material.uniforms.sunHeight,undefined)
  for(let k=0;k<before.mask.image.data.length;k+=2)assert.equal(before.mask.image.data[k],after.mask.image.data[k])
  base.dispose();both.dispose();north.uniforms.sunHeight.value.dispose();tex.dispose();depth.dispose();before.mask.dispose();after.mask.dispose()
})
