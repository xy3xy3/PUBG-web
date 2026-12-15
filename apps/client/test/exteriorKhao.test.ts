import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorHeight,exteriorKhao,exteriorKhaoRoofHeight,exteriorTileSize as side} from '@rift/game'
import {khaoSite,khaoGeometry} from '../src/exteriorKhao.js'
import {FieldHall,hallSite} from '../src/exteriorHall.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('both Khao LODs leave the raised dwelling open below, doors clear, and both sloped roofs at walking height',()=>{
  const site=khaoSite(),stone=new T.Texture(),{mesh,shell}=khaoGeometry(site,light,stone),g=mesh.geometry
  const {buildings}=exteriorKhao()
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<6500&&shell/3<4500)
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
          const off=sign*(width/2-.055)
          assert.equal(cast(entry.x-dz*off,b.base+1.59,entry.z+dx*off,dx,0,dz,d).length,0,b.id)
        }
      }
      for(const t of site.sections[i].steps){
        const y=t.y+t.h/2,hit=cast(t.x,y+.15,t.z,0,-1,0,.247)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.002,b.id+' tread')
      }
      const r=b.roof
      for(const u of [-.3,0,.3])for(const v of [-.3,0,.3]){
        const x=r.x+r.w*u,z=r.z+r.d*v
        const y=exteriorKhaoRoofHeight(r,x,z)??r.y+r.h*.5
        const hit=cast(x,y+.24,z,0,-1,0,.39)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.002,b.id+' roof')
      }
    }
    const timber=buildings.find(b=>b.finish==='tide-timber')!,{bounds:a}=timber
    const h=exteriorHeight('sanhok',a.x,a.z)+1.55
    assert.ok([-.22,0,.22].some(n=>cast(a.x-a.w*.52,h,a.z+a.d*n,1,0,0,a.w*1.04).length===0),'under-stilt aisle')
  }
  g.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('all Khao soil and exterior shadows stay on its existing tile, with unchanged land and water shaders elsewhere',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const local=khaoSite(),hall=hallSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('sanhok',mask,depth,hall)
  const after=islandSkin('sanhok',mask,depth,hall,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  const chart=local.uniforms.sunHeight.value,page=after.landAt({x:200,z:-1400})
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.equal(page.uniforms.sunHeight.value,chart)
  assert.equal(after.land.uniforms.sunHeight.value,hall.uniforms.sunHeight.value)
  assert.ok(Object.values(after.sea.material.uniforms).every(v=>v.value!==chart))
  assert.ok(chart.image.width<=576)
  let pages=0
  for(let x=-2000;x<2000;x+=side)for(let z=-2000;z<2000;z+=side){
    const selected=after.landAt({x,z})
    if(selected===page)pages++
    else assert.equal(selected,after.land)
  }
  assert.equal(pages,1)
  const scene=new T.Scene(),eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z)
  const district=new FieldHall(local,light,khaoGeometry,true,{base:page.uniforms.stone.value,detail:page.uniforms.grit.value})
  district.update(scene,eye);assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(800));assert.equal(scene.children.length,0)
  district.dispose();before.dispose();after.dispose();mask.dispose();depth.dispose();hall.uniforms.sunHeight.value.dispose()
})
