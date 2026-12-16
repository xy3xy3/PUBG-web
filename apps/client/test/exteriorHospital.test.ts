import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorHospital,exteriorTileSize as side} from '@rift/game'
import {hospitalSite,hospitalGeometry} from '../src/exteriorHospital.js'
import {FieldHall} from '../src/exteriorHall.js'
import {schoolSite} from '../src/exteriorSchool.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Hospital stairs, roofs, main wing openings and court edging retain visible support in both appearance ranges',()=>{
  const site=hospitalSite(),stone=new T.Texture(),{mesh,shell}=hospitalGeometry(site,light,stone),g=mesh.geometry
  const town=exteriorHospital()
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
        const y=r.y+r.h*.5
        const hit=cast(x,y+.16,z,0,-1,0,.31)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.003,b.id+' roof')
      }
    }
    for(const t of site.sections[2].steps){
      const top=t.y+t.h*.5,hit=cast(t.x,top+.12,t.z,0,-1,0,.21)[0]
      assert.ok(hit&&Math.abs(hit.point.y-top)<.004,'connector tread')
    }
    const r=town.connector.roof,top=r.y+r.h*.5
    assert.ok(cast(r.x,top+.14,r.z,0,-1,0,.22).some(hit=>Math.abs(hit.point.y-top)<.004),'connector cap')
    const wing=town.buildings[1],join=r.x+r.w/2
    assert.ok(wing.upper!==undefined)
    for(const z of [r.z-.7,r.z-.2,r.z+.3]){
      // The old 28 cm eave is now the upper floor lip. Sample either
      // side of its edge and inside the wall, not just the roof centres.
      for(const [x,y] of [[join-.36,top],[join-.18,wing.upper],[join+.65,wing.upper]]){
        const hit=cast(x,wing.upper+.3,z,0,-1,0,.7)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.003,'support at the wing seam')
      }
      assert.equal(cast(join-1,wing.base+1.6,z,1,0,0,2).length,0,'original ground opening')
      const face=cast(join-1,wing.upper+1.6,z,1,0,0,2)[0]
      assert.ok(face&&Math.abs(face.point.x-join)<.003,'no upper opening into the wing')
    }
    for(const b of town.edging){
      const y=b.y+b.h*.5,hit=cast(b.x,y+.14,b.z,0,-1,0,.23)[0]
      assert.ok(hit&&Math.abs(hit.point.y-y)<.004,'visible shared rim')
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the Hospital chart touches only the hillside pages without changing island-wide road or sea shading',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const local=hospitalSite(),school=schoolSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('br',mask,depth,school)
  const after=islandSkin('br',mask,depth,school,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  const chart=local.uniforms.sunHeight.value,{x,z}=local.uniforms.sunOrigin.value,size=local.uniforms.sunSize.value
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.ok(chart.image.width<=640)
  let pages=0
  for(let a=-4000;a<4000;a+=side)for(let b=-4000;b<4000;b+=side){
    const selected=after.landAt({x:a,z:b})
    const intersects=x<a+side&&x+size>a&&z<b+side&&z+size>b
    if(intersects){
      assert.equal(selected.uniforms.sunHeight.value,chart)
      assert.equal(Object.keys(selected.uniforms).length,Object.keys(after.land.uniforms).length)
      pages++
    }else assert.equal(selected,after.land)
  }
  assert.ok(pages>0&&pages<=2)
  const original=landCover('br',school),withHouse=landCover('br',school,local)
  const first=original.mask.image.data,second=withHouse.mask.image.data
  for(let i=0;i<first.length;i+=2)assert.equal(first[i],second[i])
  original.mask.dispose();withHouse.mask.dispose()
  const scene=new T.Scene(),eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z)
  const district=new FieldHall(local,light,hospitalGeometry,true,{base:after.land.uniforms.stone.value,detail:after.land.uniforms.grit.value})
  district.update(scene,eye);assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(810));assert.equal(scene.children.length,0)
  district.dispose();before.dispose();after.dispose();mask.dispose();depth.dispose();school.uniforms.sunHeight.value.dispose()
})
