import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorPrison,exteriorTileSize as side} from '@rift/game'
import {FieldHall} from '../src/exteriorHall.js'
import {prisonGeometry,prisonSite} from '../src/exteriorPrison.js'
import {schoolSite} from '../src/exteriorSchool.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}

test('the hill pavilion stays in one batch and keeps windows, entries, caps and seats tied to shared geometry',()=>{
  const walk=exteriorPrison(),site=prisonSite(walk),stone=new T.Texture(),{mesh,shell}=prisonGeometry(site,light,stone)
  const g=mesh.geometry
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<1500&&shell/3<1300)
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,g.attributes.position.count)
    assert.ok(a.array.every(Number.isFinite))
  }
  const cast=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObject(mesh)
  for(const count of [Infinity,shell]){
    g.setDrawRange(0,count)
    for(const [i,b] of walk.buildings.entries()){
      for(const {entry,inside,width} of b.doors){
        const ux=inside.x-entry.x,uz=inside.z-entry.z,d=Math.hypot(ux,uz),dx=ux/d,dz=uz/d
        for(const sign of [-1,0,1]){
          const off=sign*(width*.5-.08)
          assert.equal(cast(entry.x-dz*off,b.base+1.58,entry.z+dx*off,dx,0,dz,d).length,0,b.id)
        }
      }
      for(const a of [...site.sections[i].steps,b.roof,...walk.benches.filter(v=>v.kind==='sill')]){
        const top=a.y+a.h*.5
        const hit=cast(a.x,top+.12,a.z,0,-1,0,.21)[0]
        assert.ok(hit&&Math.abs(hit.point.y-top)<.004,'same visible top face')
      }
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the court is terrain paint in the local chart, with no new sampler, road edits, or Sanhok path',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const school=schoolSite(),local=prisonSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('br',mask,depth,school)
  const after=islandSkin('br',mask,depth,school,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,
    undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  const chart=local.uniforms.sunHeight.value,{x,z}=local.uniforms.sunOrigin.value,size=local.uniforms.sunSize.value
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.equal(chart.image.width,384)
  let pages=0
  for(let a=-4000;a<4000;a+=side)for(let b=-4000;b<4000;b+=side){
    const selected=after.landAt({x:a,z:b})
    const intersects=x<a+side&&x+size>a&&z<b+side&&z+size>b
    if(intersects){
      assert.equal(selected.uniforms.sunHeight.value,chart)
      assert.equal(selected.uniforms.activity.value.x,local.activity.x)
      assert.deepEqual(Object.keys(selected.uniforms).filter(k=>selected.uniforms[k].value instanceof T.Texture),
        Object.keys(after.land.uniforms).filter(k=>after.land.uniforms[k].value instanceof T.Texture))
      pages++
    }else assert.equal(selected,after.land)
  }
  assert.ok(pages>0&&pages<=2)
  const defaultCover=landCover('br',school),localCover=landCover('br',school,local)
  const first=defaultCover.mask.image.data,second=localCover.mask.image.data
  for(let i=0;i<first.length;i+=2)assert.equal(first[i],second[i])
  const scene=new T.Scene(),eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z)
  const district=new FieldHall(local,light,prisonGeometry,true,{base:after.land.uniforms.stone.value,detail:after.land.uniforms.grit.value})
  district.update(scene,eye);assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(810));assert.equal(scene.children.length,0)
  district.dispose();after.dispose();before.dispose();mask.dispose();depth.dispose()
  defaultCover.mask.dispose();localCover.mask.dispose();school.uniforms.sunHeight.value.dispose()
})
