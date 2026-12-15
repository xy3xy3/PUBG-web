import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorHeight,exteriorTambang,exteriorTambangRoofHeight,exteriorTileSize as side} from '@rift/game'
import {tambangSite,tambangGeometry} from '../src/exteriorTambang.js'
import {FieldHall,hallSite} from '../src/exteriorHall.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Tambang two crossed roof ridges, porch stairs, and public passages stay aligned in both appearance ranges',()=>{
  const site=tambangSite(),stone=new T.Texture(),{mesh,shell}=tambangGeometry(site,light,stone),g=mesh.geometry
  const town=exteriorTambang()
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<4000&&shell/3<2500)
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,g.attributes.position.count)
    assert.ok(a.array.every(Number.isFinite))
  }
  const cast=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObject(mesh)
  for(const count of [Infinity,shell]){
    g.setDrawRange(0,count)
    for(const [i,b] of town.buildings.entries()){
      for(const {entry,inside,width} of b.doors){
        const ux=inside.x-entry.x,uz=inside.z-entry.z,d=Math.hypot(ux,uz),dx=ux/d,dz=uz/d
        for(const sign of [-1,0,1]){
          const off=sign*(width*.5-.08)
          assert.equal(cast(entry.x-dz*off,b.base+1.58,entry.z+dx*off,dx,0,dz,d).length,0,b.id)
        }
      }
      for(const t of site.sections[i].steps){
        const y=t.y+t.h*.5,hit=cast(t.x,y+.13,t.z,0,-1,0,.21)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.004,b.id+' tread')
      }
      const r=b.roof
      for(const u of [-.31,0,.31])for(const v of [-.31,0,.31]){
        const x=r.x+r.w*u,z=r.z+r.d*v
        const y=exteriorTambangRoofHeight(r,x,z)??r.y+r.h*.5
        const hit=cast(x,y+.16,z,0,-1,0,.31)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.003,b.id+' roof')
      }
    }
    const b=town.buildings[0],r=b.roof
    const deck=b.floors.find(q=>q.kind==='floor'&&q!==r&&q.z>b.bounds.z+b.bounds.d*.5)
    assert.ok(deck)
    const y=deck.y+deck.h*.5
    const hit=cast(deck.x,y+.13,deck.z,0,-1,0,.19)[0]
    assert.ok(hit&&Math.abs(hit.point.y-y)<.004,'raised porch deck')
  }
  g.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the Tambang chart touches only the isolated dry page without changing previous road and sea shading',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const local=tambangSite(),school=hallSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('sanhok',mask,depth,school)
  const after=islandSkin('sanhok',mask,depth,school,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  const chart=local.uniforms.sunHeight.value,{x,z}=local.uniforms.sunOrigin.value,size=local.uniforms.sunSize.value
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.ok(chart.image.width<=512)
  assert.ok(x>=-1200&&x+size<=-1000&&z>=800&&z+size<=1000,'one chart stays on the intended page')
  // The adjacent existing road descends below the site's masonry.
  // A zero-height blank chart texel must not darken any of these surfaces.
  for(let u=0;u<=1;u+=.05)for(let v=0;v<=1;v+=.05){
    const y=exteriorHeight('sanhok',x+size*u,z+size*v)
    if(y>0)assert.ok(y-local.uniforms.sunOrigin.value.y>.28,'no void shadow near lower shoulders')
  }
  for(const q of exteriorTambang().courts){
    const u=Math.floor((q.x-x)/local.uniforms.sunStep.value),v=Math.floor((q.z-z)/local.uniforms.sunStep.value)
    assert.ok(chart.image.data[2*(v*chart.image.width+u)+1]>170,'court coverage')
    for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
      assert.ok(exteriorHeight('sanhok',q.x+u*q.w,q.z+v*q.d)>3.3,'yard on dry terrain')
    }
  }
  let pages=0
  for(let a=-2000;a<2000;a+=side)for(let b=-2000;b<2000;b+=side){
    const selected=after.landAt({x:a,z:b})
    const intersects=x<a+side&&x+size>a&&z<b+side&&z+size>b
    if(intersects){
      assert.equal(selected.uniforms.sunHeight.value,chart)
      assert.equal(Object.keys(selected.uniforms).length,Object.keys(after.land.uniforms).length)
      assert.equal(a,-1200);assert.equal(b,800);pages++
    }else assert.equal(selected,after.land)
  }
  assert.equal(pages,1)
  const original=landCover('sanhok',school),withHouse=landCover('sanhok',school,local)
  const first=original.mask.image.data,second=withHouse.mask.image.data
  for(let i=0;i<first.length;i+=2)assert.equal(first[i],second[i])
  original.mask.dispose();withHouse.mask.dispose()
  const scene=new T.Scene(),eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z)
  const district=new FieldHall(local,light,tambangGeometry,true,{base:after.land.uniforms.stone.value,detail:after.land.uniforms.grit.value})
  district.update(scene,eye);assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(810));assert.equal(scene.children.length,0)
  district.dispose();before.dispose();after.dispose();mask.dispose();depth.dispose();school.uniforms.sunHeight.value.dispose()
})
