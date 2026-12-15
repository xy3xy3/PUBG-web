import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorRozhok,exteriorRozhokRoofHeight,exteriorRozhokTerraces,exteriorRozhokTerraceRoofHeight,exteriorTileSize} from '@rift/game'
import {rozhokGeometry,rozhokSite,rozhokTerracesSite} from '../src/exteriorRozhok.js'
import {FieldHall} from '../src/exteriorHall.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'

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


test('new terraces use the shared axis, curb and access geometry in one limited batch',()=>{
  const town=exteriorRozhokTerraces(),site=rozhokTerracesSite(),texture=new T.Texture()
  const {mesh,shell}=rozhokGeometry(site,light,texture),g=mesh.geometry,ray=new T.Raycaster()
  assert.equal(site.buildings,town.houses)
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<9200&&shell/3<5400)
  assert.ok(site.uniforms.sunHeight.value.image.width<=512)
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const h of town.houses){
      for(const {entry,inside,width} of h.doors){
        const heading=new T.Vector3(inside.x-entry.x,0,inside.z-entry.z),length=heading.length()
        heading.normalize()
        const tangent=new T.Vector3(-heading.z,0,heading.x)
        for(const inset of [0,width/2-.12,-width/2+.12]){
          ray.set(new T.Vector3(entry.x,h.base+1.57,entry.z).addScaledVector(tangent,inset),heading)
          ray.far=length
          assert.equal(ray.intersectObject(mesh).length,0,h.id+' entrance at '+inset)
        }
      }
      for(const b of h.floors.filter(p=>p.kind==='roof')){
        for(const u of [-.41,-.11,.14,.40])for(const v of [-.42,.0,.41]){
          const x=b.x+b.w*u,z=b.z+b.d*v
          const y=exteriorRozhokTerraceRoofHeight(b,x,z)??b.y+b.h*.5
          ray.set(new T.Vector3(x,y+.027,z),new T.Vector3(0,-1,0));ray.far=.058
          assert.ok(ray.intersectObject(mesh).some(p=>Math.abs(p.point.y-y)<.003),h.id+' roof or shade '+u+' '+v)
        }
      }
    }
    for(const b of [...site.sections.flatMap(s=>s.steps),...town.groups.flatMap(g=>g.verges)]){
      const y=b.y+b.h*.5
      ray.set(new T.Vector3(b.x,y+.025,b.z),new T.Vector3(0,-1,0));ray.far=.057
      assert.ok(ray.intersectObject(mesh).some(p=>Math.abs(p.point.y-y)<.003),'actual verge or step')
    }
  }
  site.uniforms.sunHeight.value.dispose();mesh.material.dispose();g.dispose();texture.dispose()
})

test('terrace materials use only local terrain pages and preserve the old road and sea',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const old=rozhokSite(),terraces=rozhokTerracesSite(),before=landCover('br',old),after=landCover('br',old,terraces),depth=new T.DataTexture()
  const args:Parameters<typeof islandSkin>=['br',before.mask,depth]
  const bare=islandSkin(...args)
  args[30]=terraces
  const dressed=islandSkin(...args)
  assert.equal(bare.land.fragmentShader,dressed.land.fragmentShader)
  assert.equal(bare.sea.material.fragmentShader,dressed.sea.material.fragmentShader)
  assert.equal(dressed.land.uniforms.sunHeight,undefined)
  assert.equal(dressed.sea.material.uniforms.sunHeight,undefined)
  for(const group of exteriorRozhokTerraces().groups){
    const {x,z}=group.bounds
    const origin={x:Math.floor(x/exteriorTileSize)*exteriorTileSize,z:Math.floor(z/exteriorTileSize)*exteriorTileSize}
    const local=dressed.landAt(origin)
    assert.notEqual(local,dressed.land)
    assert.equal(local.uniforms.sunHeight.value,terraces.uniforms.sunHeight.value)
    assert.match(local.fragmentShader,/oldRoad=1.-smoothstep/)
    assert.match(local.fragmentShader,/amountSlope/)
  }
  assert.equal(dressed.landAt({x:1800,z:1800}),dressed.land)
  for(let k=0;k<before.mask.image.data.length;k+=2)assert.equal(before.mask.image.data[k],after.mask.image.data[k])
  bare.dispose();dressed.dispose();old.uniforms.sunHeight.value.dispose();terraces.uniforms.sunHeight.value.dispose()
  depth.dispose();before.mask.dispose();after.mask.dispose()
})
