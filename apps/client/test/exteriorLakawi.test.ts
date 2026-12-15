import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorHeight,exteriorLakawi,exteriorLakawiRoofHeight,exteriorTileSize as side} from '@rift/game'
import {lakawiSite,lakawiGeometry} from '../src/exteriorLakawi.js'
import {FieldHall,hallSite} from '../src/exteriorHall.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Lakawi stairs, roofs, both building corridors and the continuous sheltered deck retain visible support in both appearance ranges',()=>{
  const site=lakawiSite(),stone=new T.Texture(),{mesh,shell}=lakawiGeometry(site,light,stone),g=mesh.geometry
  const town=exteriorLakawi()
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<7200&&shell/3<5000)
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
        const y=exteriorLakawiRoofHeight(r,x,z)??r.y+r.h*.5
        const hit=cast(x,y+.16,z,0,-1,0,.31)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.003,b.id+' roof')
      }
    }
    const ramp=town.boardwalk.grade,along=ramp.up.endsWith('x'),sign=ramp.up.startsWith('-')?-1:1
    for(const t of [.02,.17,.49,.77,.98])for(const across of [-.30,0,.30]){
      const x=ramp.x+(along?sign*ramp.w*(t-.5):ramp.w*across),z=ramp.z+(along?ramp.d*across:sign*ramp.d*(t-.5))
      const y=ramp.low+(ramp.high-ramp.low)*t,hit=cast(x,y+.14,z,0,-1,0,.23)[0]
      assert.ok(hit&&Math.abs(hit.point.y-y)<.002,'deck must match ramp at '+t)
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the Lakawi chart touches only the coastal pages without changing island-wide road or sea shading',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const local=lakawiSite(),school=hallSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('sanhok',mask,depth,school)
  const after=islandSkin('sanhok',mask,depth,school,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  const chart=local.uniforms.sunHeight.value,{x,z}=local.uniforms.sunOrigin.value,size=local.uniforms.sunSize.value
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.ok(chart.image.width<=512)
  for(const q of exteriorLakawi().plots){
    const u=Math.floor((q.x-x)/local.uniforms.sunStep.value),v=Math.floor((q.z-z)/local.uniforms.sunStep.value)
    assert.ok(chart.image.data[2*(v*chart.image.width+u)+1]>165,'mineral coverage')
    for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
      assert.ok(exteriorHeight('sanhok',q.x+u*q.w,q.z+v*q.d)>3.3,'plot on dry terrain')
    }
  }
  let pages=0
  for(let a=-2000;a<2000;a+=side)for(let b=-2000;b<2000;b+=side){
    const selected=after.landAt({x:a,z:b})
    const intersects=x<a+side&&x+size>a&&z<b+side&&z+size>b
    if(intersects){
      assert.equal(selected.uniforms.sunHeight.value,chart)
      assert.equal(Object.keys(selected.uniforms).length,Object.keys(after.land.uniforms).length)
      pages++
    }else assert.equal(selected,after.land)
  }
  assert.equal(pages,1)
  const original=landCover('sanhok',school),withHouse=landCover('sanhok',school,local)
  const first=original.mask.image.data,second=withHouse.mask.image.data
  for(let i=0;i<first.length;i+=2)assert.equal(first[i],second[i])
  original.mask.dispose();withHouse.mask.dispose()
  const scene=new T.Scene(),eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z)
  const district=new FieldHall(local,light,lakawiGeometry,true,{base:after.land.uniforms.stone.value,detail:after.land.uniforms.grit.value})
  district.update(scene,eye);assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(810));assert.equal(scene.children.length,0)
  district.dispose();before.dispose();after.dispose();mask.dispose();depth.dispose();school.uniforms.sunHeight.value.dispose()
})
